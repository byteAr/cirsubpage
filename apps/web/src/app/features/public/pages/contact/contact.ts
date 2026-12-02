import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { enlaceDeContacto, TIPO_CONTACTO, type Contacto, type ContactoFilial } from '@cirsub/shared';
import { ContenidoService } from '../../../../core/servicios/contenido.service';
import { IconIllustration } from '../../../../shared/components/icon-illustration/icon-illustration';
import { CabeceraPagina } from '../../../../shared/components/cabecera-pagina/cabecera-pagina';
import { RevelarDirectiva } from '../../../../shared/directivas/revelar.directiva';
import type { IconoServicio } from '../../../../core/models';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, FormsModule, IconIllustration, RevelarDirectiva, CabeceraPagina],
  templateUrl: './contact.html',
  styleUrl: './contact.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Contact implements OnInit {
  private readonly contenido = inject(ContenidoService);

  readonly departamentos = signal<readonly Contacto[]>([]);
  readonly busqueda = signal('');

  readonly filtrados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    if (!texto) return this.departamentos();
    return this.departamentos().filter(
      (d) =>
        d.nombre.toLowerCase().includes(texto) ||
        d.medios.some((m) => m.valor.toLowerCase().includes(texto)),
    );
  });

  ngOnInit(): void {
    this.contenido.contactos().subscribe((c) => this.departamentos.set(c));
  }

  icono(contacto: Contacto): IconoServicio {
    return contacto.icono as IconoServicio;
  }

  enlace(medio: ContactoFilial): string {
    return enlaceDeContacto(medio);
  }

  /** WhatsApp abre en otra pestaña; el teléfono y el correo, en la app del equipo. */
  esWhatsapp(medio: ContactoFilial): boolean {
    return medio.tipo === TIPO_CONTACTO.WHATSAPP;
  }
}
