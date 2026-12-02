import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  LIMITES_CONTACTO,
  TIPO_CONTACTO,
  TIPOS_CONTACTO,
  problemaDeContacto,
  type Contacto,
  type TipoContacto,
} from '@cirsub/shared';
import { PanelService } from '../../../../core/servicios/panel.service';
import { IconIllustration } from '../../../../shared/components/icon-illustration/icon-illustration';
import type { IconoServicio } from '../../../../core/models';
import { ICONOS_SERVICIO } from '../servicios/iconos';

interface FilaMedio {
  tipo: TipoContacto;
  valor: string;
  etiqueta: string;
}

/*
  Los dibujos de los servicios más los de sectores que solo tienen sentido acá.
  Si se suma un sector con un dibujo nuevo en `app-icon-illustration`, va en
  esta lista para poder elegirlo.
*/
const ICONOS_CONTACTO: readonly { readonly id: IconoServicio; readonly nombre: string }[] = [
  ...ICONOS_SERVICIO,
  { id: 'bienestar', nombre: 'Bienestar' },
  { id: 'presidencia', nombre: 'Presidencia' },
  { id: 'protocolo', nombre: 'Protocolo' },
  { id: 'rrhh', nombre: 'Recursos humanos' },
  { id: 'electoral', nombre: 'Junta electoral' },
  { id: 'fiscalizadora', nombre: 'Junta fiscalizadora' },
];

/**
 * Los sectores de la página de contacto. A diferencia de las fichas de filial,
 * lo que se guarda acá se publica en el momento: así lo pidió la Mutual, y cada
 * cambio queda en la auditoría.
 */
@Component({
  selector: 'app-contactos',
  standalone: true,
  imports: [CommonModule, FormsModule, IconIllustration],
  templateUrl: './contactos.html',
  styleUrls: ['../../componentes/panel.css', './contactos.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Contactos implements OnInit {
  private readonly panel = inject(PanelService);

  readonly tipos = TIPOS_CONTACTO;
  readonly iconos = ICONOS_CONTACTO;
  readonly limites = LIMITES_CONTACTO;

  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);
  readonly exito = signal<string | null>(null);
  readonly contactos = signal<readonly Contacto[]>([]);

  /** Lo que se está editando: `undefined` cerrado, `null` uno nuevo. */
  readonly editando = signal<string | null | undefined>(undefined);
  readonly nombre = signal('');
  readonly icono = signal<IconoServicio>('institucional');
  readonly eligiendoIcono = signal(false);
  readonly medios = signal<FilaMedio[]>([]);

  readonly nombreIcono = computed(
    () => this.iconos.find((i) => i.id === this.icono())?.nombre ?? this.icono(),
  );

  readonly problemas = computed(() => {
    const lista: string[] = [];
    if (this.nombre().trim().length < 2) lista.push('Falta el nombre del sector.');
    if (this.medios().length === 0) lista.push('Cargá al menos un teléfono, WhatsApp o correo.');
    for (const m of this.medios()) {
      const p = problemaDeContacto(m.tipo, m.valor);
      if (p) lista.push(`${this.nombreTipo(m.tipo)}: ${p}`);
    }
    return [...new Set(lista)];
  });

  ngOnInit(): void {
    this.panel.contactosSede().subscribe({
      next: (l) => {
        this.contactos.set(l);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No pudimos cargar los contactos.');
        this.cargando.set(false);
      },
    });
  }

  nombreTipo(tipo: string): string {
    return TIPOS_CONTACTO.find((t) => t.id === tipo)?.nombre ?? tipo;
  }

  ejemploTipo(tipo: string): string {
    // El ejemplo del catálogo habla de filiales; acá son sectores de la sede.
    if (tipo === TIPO_CONTACTO.EMAIL) return 'sector@cirsubgn.org';
    return TIPOS_CONTACTO.find((t) => t.id === tipo)?.ejemplo ?? '';
  }

  iconoDe(c: Contacto): IconoServicio {
    return c.icono as IconoServicio;
  }

  nuevo(): void {
    this.abrir(null, '', 'institucional', [{ tipo: TIPO_CONTACTO.EMAIL, valor: '', etiqueta: '' }]);
  }

  editar(c: Contacto): void {
    this.abrir(
      c.id,
      c.nombre,
      c.icono as IconoServicio,
      c.medios.map((m) => ({ tipo: m.tipo, valor: m.valor, etiqueta: m.etiqueta ?? '' })),
    );
  }

  cerrar(): void {
    this.editando.set(undefined);
    this.eligiendoIcono.set(false);
  }

  elegirIcono(id: IconoServicio): void {
    this.icono.set(id);
    this.eligiendoIcono.set(false);
  }

  agregarMedio(): void {
    this.medios.update((l) => [...l, { tipo: TIPO_CONTACTO.TELEFONO, valor: '', etiqueta: '' }]);
  }

  quitarMedio(i: number): void {
    this.medios.update((l) => l.filter((_, x) => x !== i));
  }

  cambiarMedio(i: number, campo: keyof FilaMedio, valor: string): void {
    this.medios.update((l) => l.map((f, x) => (x === i ? { ...f, [campo]: valor } : f)));
  }

  async guardar(): Promise<void> {
    const id = this.editando();
    if (id === undefined || this.guardando() || this.problemas().length > 0) return;
    await this.ejecutar(async () => {
      const guardado = await firstValueFrom(
        this.panel.guardarContactoSede(id, {
          nombre: this.nombre().trim(),
          icono: this.icono(),
          medios: this.medios().map((m) => ({
            tipo: m.tipo,
            valor: m.valor.trim(),
            etiqueta: m.etiqueta.trim() || null,
          })),
        }),
      );
      this.contactos.update((l) =>
        id ? l.map((c) => (c.id === id ? guardado : c)) : [...l, guardado],
      );
      this.cerrar();
      this.exito.set(`Listo: «${guardado.nombre}» ya se ve en la página.`);
    }, 'No pudimos guardar el contacto.');
  }

  async eliminar(c: Contacto): Promise<void> {
    if (!confirm(`¿Quitar «${c.nombre}» de la página de contacto? No se puede deshacer.`)) return;
    await this.ejecutar(async () => {
      await firstValueFrom(this.panel.eliminarContactoSede(c.id));
      this.contactos.update((l) => l.filter((x) => x.id !== c.id));
      if (this.editando() === c.id) this.cerrar();
      this.exito.set(`Se quitó «${c.nombre}» de la página.`);
    }, 'No pudimos quitar el contacto.');
  }

  async mover(i: number, paso: -1 | 1): Promise<void> {
    const destino = i + paso;
    const lista = [...this.contactos()];
    if (destino < 0 || destino >= lista.length) return;
    [lista[i], lista[destino]] = [lista[destino], lista[i]];
    const anterior = this.contactos();
    // Se mueve en pantalla enseguida; si la API falla, vuelve a como estaba.
    this.contactos.set(lista);
    await this.ejecutar(async () => {
      this.contactos.set(await firstValueFrom(this.panel.ordenarContactosSede(lista.map((c) => c.id))));
    }, 'No pudimos cambiar el orden.', () => this.contactos.set(anterior));
  }

  private abrir(id: string | null, nombre: string, icono: IconoServicio, medios: FilaMedio[]): void {
    this.error.set(null);
    this.exito.set(null);
    this.editando.set(id);
    this.nombre.set(nombre);
    this.icono.set(icono);
    this.medios.set(medios);
    this.eligiendoIcono.set(false);
  }

  private async ejecutar(
    accion: () => Promise<void>,
    falla: string,
    deshacer?: () => void,
  ): Promise<void> {
    this.guardando.set(true);
    this.error.set(null);
    this.exito.set(null);
    try {
      await accion();
    } catch (e) {
      deshacer?.();
      const m = (e as { error?: { message?: string | string[] } }).error?.message;
      this.error.set(Array.isArray(m) ? m.join(' ') : (m ?? falla));
    } finally {
      this.guardando.set(false);
    }
  }
}
