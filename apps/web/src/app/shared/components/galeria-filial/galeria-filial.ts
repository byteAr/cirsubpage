import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { FotoFilialPublica } from '@cirsub/shared';

/** Cuánto se queda cada foto antes de pasar a la siguiente. */
const INTERVALO_MS = 4500;
/** Un poco más que la transición del CSS (0,7 s). */
const DURACION_MS = 750;

/**
 * Carrusel de fotos de una filial, dentro de su ficha.
 *
 * Avanza solo y sin fin: detrás de la última viene la primera, deslizándose,
 * sin el salto hacia atrás de un carrusel común. Para eso la lista lleva una
 * copia de la última foto al principio y de la primera al final; al llegar a
 * una copia se salta sin animación a la foto real, que se ve igual.
 *
 * Se detiene mientras el puntero está encima, mientras se lee una descripción
 * y con «reducir movimiento» activado. Al tocar una foto aparece su descripción.
 */
@Component({
  selector: 'app-galeria-filial',
  standalone: true,
  templateUrl: './galeria-filial.html',
  styleUrl: './galeria-filial.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(mouseenter)': 'pausada.set(true)',
    '(mouseleave)': 'pausada.set(false)',
    '(focusin)': 'pausada.set(true)',
    '(focusout)': 'pausada.set(false)',
  },
})
export class GaleriaFilial {
  readonly fotos = input.required<readonly FotoFilialPublica[]>();
  readonly nombre = input('');

  /** Posición dentro de `pista`, que tiene las dos copias en las puntas. */
  readonly indice = signal(1);
  readonly animada = signal(true);
  readonly abierta = signal<number | null>(null);
  readonly pausada = signal(false);

  readonly varias = computed(() => this.fotos().length > 1);

  readonly pista = computed(() => {
    const f = this.fotos();
    return f.length > 1 ? [f[f.length - 1], ...f, f[0]] : f;
  });

  /** La foto real que se está viendo, de 0 a n-1, para los puntos. */
  readonly actual = computed(() => {
    const n = this.fotos().length;
    if (n <= 1) return 0;
    return (this.indice() - 1 + n) % n;
  });

  readonly desplazamiento = computed(() =>
    this.varias() ? `translateX(${-this.indice() * 100}%)` : 'none',
  );

  private inicioToque: number | null = null;
  private salto?: ReturnType<typeof setTimeout>;
  /** Cuándo se movió por última vez, a mano o solo: el próximo paso automático espera un intervalo entero. */
  private ultimoPaso = 0;

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const reloj = setInterval(() => {
        const descanso = Date.now() - this.ultimoPaso >= INTERVALO_MS - 100;
        if (descanso && this.varias() && !this.pausada() && this.abierta() === null && !document.hidden) {
          this.ir(1);
        }
      }, 500);
      destruir.onDestroy(() => {
        clearInterval(reloj);
        clearTimeout(this.salto);
      });
    });
  }

  ir(paso: number): void {
    if (!this.varias()) return;
    const n = this.fotos().length;
    const i = this.indice();
    if (i === 0 || i === n + 1) {
      // Dos toques seguidos: todavía está sobre una copia. Primero vuelve a la foto
      // real sin animar y recién en el cuadro siguiente se mueve; si no, el
      // navegador junta los dos cambios y recorre la pista entera para atrás.
      this.alTerminar();
      requestAnimationFrame(() => requestAnimationFrame(() => this.ir(paso)));
      return;
    }
    this.ultimoPaso = Date.now();
    this.abierta.set(null);
    this.animada.set(true);
    this.indice.update((i) => i + paso);
    this.programarSalto();
  }

  irA(real: number): void {
    this.ultimoPaso = Date.now();
    this.abierta.set(null);
    this.animada.set(true);
    this.indice.set(real + 1);
  }

  /*
    Además de `transitionend` hay un reloj: el navegador no dispara el evento si
    la pestaña está en segundo plano o la animación se cortó, y el carrusel
    quedaba detenido sobre una copia.
  */
  private programarSalto(): void {
    clearTimeout(this.salto);
    this.salto = setTimeout(() => this.alTerminar(), DURACION_MS);
  }

  /** Al terminar de deslizarse sobre una copia, salta sin animación a la foto real. */
  alTerminar(): void {
    const n = this.fotos().length;
    const i = this.indice();
    if (i === 0 || i === n + 1) {
      this.animada.set(false);
      this.indice.set(i === 0 ? n : 1);
    }
  }

  alternar(posicion: number): void {
    this.abierta.update((a) => (a === posicion ? null : posicion));
  }

  // Deslizar con el dedo: más de 40 px alcanza para cambiar de foto.
  alTocar(evento: PointerEvent): void {
    this.inicioToque = evento.clientX;
  }

  alSoltar(evento: PointerEvent): void {
    if (this.inicioToque === null) return;
    const recorrido = evento.clientX - this.inicioToque;
    this.inicioToque = null;
    if (Math.abs(recorrido) > 40) this.ir(recorrido < 0 ? 1 : -1);
  }
}
