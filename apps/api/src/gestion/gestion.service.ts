import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Medicamento, ValorPlanilla, ValoresSepelio } from '@cirsub/shared';

/** Una fila de la planilla tal cual la manda el PHP: `valor` llega como texto. */
interface FilaPlanilla {
  readonly tipo?: string;
  readonly codigo?: string;
  readonly descr?: string;
  readonly valor?: string;
  readonly FechaUpd?: string;
}

/**
 * Qué filas de la planilla son de sepelio y con qué nombre se muestran. El
 * código solo no alcanza: hay un `val/6` y un `sub/6` que no tienen nada que ver.
 */
const FILAS_SEPELIO: readonly { clave: string; concepto: string }[] = [
  { clave: 'val/6', concepto: 'Cuota mensual del servicio de sepelio' },
  { clave: 'sub/6', concepto: 'Reintegro por fallecimiento del titular' },
  { clave: 'sub/7', concepto: 'Reintegro por fallecimiento de la esposa' },
];

/** Gestión actualiza la planilla una vez por mes; seis horas de atraso no se notan. */
const VIGENCIA_MS = 6 * 60 * 60 * 1000;

/**
 * Sin planilla en memoria, cada visita volvería a esperar a un servidor caído
 * y el renderizado de la página se atrasaría con ella.
 */
const ESPERA_TRAS_FALLA_MS = 5 * 60 * 1000;

const TIEMPO_MAXIMO_MS = 8000;

/** El vademécum pesa ~800 kB y el PHP tarda más en armarlo que la planilla. */
const TIEMPO_MAXIMO_VADEMECUM_MS = 20000;

/** Una fila de api-vademecum.php tal cual llega. */
interface FilaVademecum {
  readonly V_troquel?: unknown;
  readonly V_nombre?: unknown;
  readonly V_presentacion?: unknown;
  readonly V_monodroga?: unknown;
  /** Texto: "40 %", "30 %" con espacio duro, "40%"… */
  readonly porciento?: unknown;
}

/**
 * Lectura del sistema de gestión del Círculo, que es de donde salen los
 * importes que publica Afiliaciones.
 *
 * El PHP exige una clave y no manda cabeceras CORS, así que el navegador no
 * puede llamarlo: lo pide la API y el sitio lee lo que ella publica.
 */
@Injectable()
export class GestionService {
  private readonly logger = new Logger(GestionService.name);
  private guardado?: { valores: ValoresSepelio; vence: number };
  private ultimaFalla = 0;
  /** Si llegan varias visitas juntas con la memoria vencida, se pide una sola vez. */
  private enCurso?: Promise<ValoresSepelio>;

  private vademecumGuardado?: { medicamentos: Medicamento[]; vence: number };
  private ultimaFallaVademecum = 0;
  private vademecumEnCurso?: Promise<Medicamento[]>;

  constructor(private readonly config: ConfigService) {}

  /**
   * El vademécum que usa la app de la credencial, del mismo PHP y limpiado
   * igual que lo hace su backend, para que el sitio y la app muestren lo mismo.
   *
   * Si gestión falla se sigue sirviendo la última lista buena aunque esté
   * vencida: para un vademécum es mejor que nada. Sin ninguna, 503, y la
   * página muestra su aviso de error.
   */
  async vademecum(): Promise<Medicamento[]> {
    const ahora = Date.now();
    if (this.vademecumGuardado && this.vademecumGuardado.vence > ahora) {
      return this.vademecumGuardado.medicamentos;
    }
    if (ahora - this.ultimaFallaVademecum < ESPERA_TRAS_FALLA_MS) return this.vademecumOFalla();

    this.vademecumEnCurso ??= this.pedirVademecum()
      .then((medicamentos) => {
        this.vademecumGuardado = { medicamentos, vence: Date.now() + VIGENCIA_MS };
        return medicamentos;
      })
      .finally(() => (this.vademecumEnCurso = undefined));

    try {
      return await this.vademecumEnCurso;
    } catch (error) {
      this.ultimaFallaVademecum = Date.now();
      this.logger.warn(`No se pudo leer el vademécum: ${(error as Error).message}`);
      return this.vademecumOFalla();
    }
  }

  private vademecumOFalla(): Medicamento[] {
    if (this.vademecumGuardado) return this.vademecumGuardado.medicamentos;
    throw new ServiceUnavailableException(
      'No pudimos obtener el vademécum en este momento. Probá de nuevo en unos minutos.',
    );
  }

  private async pedirVademecum(): Promise<Medicamento[]> {
    const url = `${this.config.get<string>('gestion.urlFunciones')}/api-vademecum.php`;
    const respuesta = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-KEY': claveDelDia() },
      // Como en la planilla: los pide pero no filtra con ellos.
      body: JSON.stringify({ userId: 0, dni: '0' }),
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_VADEMECUM_MS),
    });
    if (!respuesta.ok) throw new Error(`gestión contestó ${respuesta.status}`);

    const datos: unknown = await respuesta.json();
    // Hoy manda la lista sola; el desarrollador del PHP anunció que pasaría a
    // { Muestra, Vademecum }. Se aceptan las dos para no romperse el día del cambio.
    const filas =
      datos && typeof datos === 'object' && 'Vademecum' in datos
        ? (datos as { Vademecum: unknown }).Vademecum
        : datos;
    if (!Array.isArray(filas)) {
      throw new Error(`respuesta inesperada: ${JSON.stringify(datos).slice(0, 200)}`);
    }

    const medicamentos: Medicamento[] = [];
    for (const fila of filas as FilaVademecum[]) {
      const nombre = limpiar(fila?.V_nombre);
      const porcentaje = Number.parseInt(String(fila?.porciento ?? '').replace(/\D+/g, ''), 10);
      // Sin nombre o sin descuento la fila no le dice nada al asociado.
      if (!nombre || !Number.isFinite(porcentaje)) continue;
      medicamentos.push({
        troquel: limpiar(fila.V_troquel),
        nombre,
        monodroga: limpiar(fila.V_monodroga),
        presentacion: limpiar(fila.V_presentacion),
        porcentaje,
      });
    }
    if (medicamentos.length === 0) throw new Error('el vademécum vino vacío');
    return medicamentos;
  }

  async valoresSepelio(): Promise<ValoresSepelio> {
    const ahora = Date.now();
    if (this.guardado && this.guardado.vence > ahora) return this.guardado.valores;
    // Recién falló: mejor la tabla vieja, o ninguna, que hacer esperar a la página.
    if (ahora - this.ultimaFalla < ESPERA_TRAS_FALLA_MS) {
      return this.guardado?.valores ?? { filas: [] };
    }

    this.enCurso ??= this.pedirSepelio().finally(() => (this.enCurso = undefined));
    return this.enCurso;
  }

  private async pedirSepelio(): Promise<ValoresSepelio> {
    try {
      const planilla = await this.planilla();
      const porClave = new Map(planilla.map((f) => [`${f.tipo?.trim()}/${f.codigo?.trim()}`, f]));

      const filas: ValorPlanilla[] = [];
      for (const { clave, concepto } of FILAS_SEPELIO) {
        const fila = porClave.get(clave);
        const importe = Number.parseFloat(fila?.valor ?? '');
        if (!fila || !Number.isFinite(importe)) continue;
        const desde = fila.FechaUpd?.trim();
        filas.push({ concepto, importe, desde: desde && desde !== '-' ? desde : null });
      }
      if (filas.length === 0) throw new Error('la planilla no trae ninguna fila de sepelio');

      const valores = { filas };
      this.guardado = { valores, vence: Date.now() + VIGENCIA_MS };
      return valores;
    } catch (error) {
      this.ultimaFalla = Date.now();
      this.logger.warn(`No se pudieron leer los valores de sepelio: ${(error as Error).message}`);
      return this.guardado?.valores ?? { filas: [] };
    }
  }

  /**
   * El primer elemento de la respuesta de api-list_tramite.php, que es la
   * planilla de valores y subsidios. El PHP pide userId y dni pero devuelve lo
   * mismo para cualquiera, así que van en cero.
   */
  private async planilla(): Promise<FilaPlanilla[]> {
    const url = `${this.config.get<string>('gestion.urlFunciones')}/api-list_tramite.php`;
    const respuesta = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-KEY': claveDelDia() },
      body: JSON.stringify({ userId: 0, dni: '0' }),
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
    });
    if (!respuesta.ok) throw new Error(`gestión contestó ${respuesta.status}`);

    // Cuando algo falla, el PHP contesta 200 con {ok:0} o con un error de MySQL
    // en texto: no alcanza con mirar el estado.
    const datos: unknown = await respuesta.json();
    if (!Array.isArray(datos) || !Array.isArray(datos[0])) {
      throw new Error(`respuesta inesperada: ${JSON.stringify(datos).slice(0, 200)}`);
    }
    return datos[0] as FilaPlanilla[];
  }
}

/**
 * La clave del PHP cambia cada día y se arma con la fecha de Buenos Aires,
 * no la del servidor: cerca de la medianoche las dos no coinciden.
 */
function claveDelDia(fecha = new Date()): string {
  const partes = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  }).formatToParts(fecha);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? '';
  return `api-key-tk-${parte('day')}${parte('month')}${parte('year')}`;
}

/** Espacios duros y repetidos a uno simple, sin bordes: el PHP manda "30\u00a0%". */
function limpiar(valor: unknown): string {
  return String(valor ?? '')
    .replace(/[\s\u00a0]+/g, ' ')
    .trim();
}
