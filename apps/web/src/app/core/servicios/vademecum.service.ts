import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import type { Medicamento } from '@cirsub/shared';
import { ApiService } from './api.service';

export type { Medicamento };

/**
 * Lista de medicamentos con descuento para asociados.
 *
 * Sale del sistema de gestión, el mismo PHP que usa la app de la credencial. El
 * navegador no puede llamarlo (pide clave y no tiene CORS), así que lo pide la
 * API y lo guarda unas horas en memoria.
 *
 * Son unos 6.000 medicamentos (~730 kB). Se piden una sola vez por visita y se
 * comparten entre navegaciones con `shareReplay`. Si falla no se guarda el
 * error, para que volver a entrar a la página lo intente de nuevo.
 */
@Injectable({ providedIn: 'root' })
export class VademecumService {
  private readonly api = inject(ApiService);
  private cache?: Observable<Medicamento[]>;

  medicamentos(): Observable<Medicamento[]> {
    this.cache ??= this.api.get<Medicamento[]>('/publico/vademecum').pipe(shareReplay(1));
    return this.cache;
  }
}
