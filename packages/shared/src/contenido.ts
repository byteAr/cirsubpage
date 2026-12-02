/** Tipos del contenido institucional, compartidos por la API y el sitio. */

export type TipoPagina = 'SERVICIO' | 'TRAMITE' | 'INSTITUCIONAL';

export type TipoBloque = 'PARRAFO' | 'TITULO' | 'LISTA' | 'DESTACADO';

export interface BloqueInfo {
  readonly id?: string;
  readonly tipo: TipoBloque;
  readonly contenido: string | null;
  readonly items: readonly string[] | null;
  readonly orden: number;
}

export interface PaginaInfo {
  readonly id: string;
  readonly slug: string;
  readonly tipo: TipoPagina;
  readonly titulo: string;
  readonly subtitulo: string | null;
  readonly icono: string | null;
  readonly imagenUrl: string | null;
  readonly ctaTexto: string | null;
  readonly ctaEnlace: string | null;
  readonly ctaExterno: boolean;
  readonly orden: number;
  readonly bloques: readonly BloqueInfo[];
}

export interface Filial {
  readonly id: string;
  readonly nombre: string;
  readonly direccion: string | null;
  readonly contactos: readonly ContactoFilial[];
  /** Habitaciones disponibles para asociados. Null si la filial no tiene hotel. */
  readonly habitaciones: number | null;
  /** Lo que ofrecen las habitaciones. Vacío si no hay hotel. */
  readonly serviciosHotel: readonly ServicioHotel[];
  readonly convenios: readonly ConvenioFilial[];
  readonly lat: number;
  readonly lng: number;
  readonly svgX: number | null;
  readonly svgY: number | null;
  readonly fotoUrl: string | null;
  /** Fotos de las instalaciones que carga la filial, en el orden en que salen. */
  readonly fotos: readonly FotoFilialPublica[];
  readonly orden: number;
}

/** Una foto de la galería de la filial, como la guarda el panel. */
export interface FotoFilial {
  readonly medioId: string;
  /** Se lee al tocar la foto: qué se ve, para qué sirve el lugar. */
  readonly descripcion: string;
}

export interface FotoFilialPublica {
  readonly imagen: ImagenVariantes;
  readonly descripcion: string;
}

export interface Autoridad {
  readonly id: string;
  readonly nombre: string;
  readonly rango: string;
  readonly cargo: string;
  readonly grupo: string;
  readonly orden: number;
  readonly fotoUrl: string | null;
  readonly reportaA: string | null;
}

/** Un sector de la sede central en /contacto, con sus números y correos. */
export interface Contacto {
  readonly id: string;
  readonly nombre: string;
  readonly icono: string;
  readonly orden: number;
  /** Mismo formato que los contactos de las filiales: tipo, dato y aclaración. */
  readonly medios: readonly ContactoFilial[];
}

export const LIMITES_CONTACTO = { MEDIOS: 10, NOMBRE: 160 } as const;

export interface ImagenVariantes {
  readonly original: string;
  readonly avif?: string;
  readonly webp?: string;
  readonly srcset?: string;
  readonly ancho?: number;
  readonly alto?: number;
  readonly alt?: string;
}

export interface SlideCarrusel {
  readonly id: string;
  readonly slug: string;
  readonly volanta: string;
  readonly titulo: string;
  readonly bajada: string;
  readonly imagen: ImagenVariantes | null;
}

export interface NovedadResumen {
  readonly id: string;
  readonly slug: string;
  readonly titulo: string;
  readonly bajada: string | null;
  readonly categoria: { readonly slug: string; readonly nombre: string } | null;
  readonly portada: ImagenVariantes | null;
  readonly publicadaEn: string | null;
  readonly filial: { readonly id: string; readonly nombre: string } | null;
  readonly minutosLectura: number;
}

export interface NovedadDetalle extends NovedadResumen {
  readonly cuerpoHtml: string;
  readonly autor: string | null;
  readonly relacionadas: readonly NovedadResumen[];
}

export interface Paginado<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly pagina: number;
  readonly porPagina: number;
  readonly totalPaginas: number;
}

// ───────────────────────── Ficha de filial

export const TIPO_CONTACTO = {
  WHATSAPP: 'whatsapp',
  TELEFONO: 'telefono',
  EMAIL: 'email',
} as const;

export type TipoContacto = (typeof TIPO_CONTACTO)[keyof typeof TIPO_CONTACTO];

export const TIPOS_CONTACTO: readonly {
  readonly id: TipoContacto;
  readonly nombre: string;
  readonly ejemplo: string;
}[] = [
  { id: TIPO_CONTACTO.WHATSAPP, nombre: 'WhatsApp', ejemplo: '+54 9 11 5000-0000' },
  { id: TIPO_CONTACTO.TELEFONO, nombre: 'Teléfono fijo', ejemplo: '+54 11 4300-0000' },
  { id: TIPO_CONTACTO.EMAIL, nombre: 'Correo', ejemplo: 'filial@cirsubgn.org' },
];

export interface ContactoFilial {
  readonly tipo: TipoContacto;
  readonly valor: string;
  /** Aclaración opcional, por ejemplo «Hotel» o «Administración». */
  readonly etiqueta?: string | null;
}

export interface ConvenioFilial {
  /** Con quién es el convenio: «Farmacia Pepito». */
  readonly nombre: string;
  /** Qué obtiene el asociado: «10 % de descuento». */
  readonly beneficio: string;
  readonly detalle?: string | null;
  /** Fecha ISO. Vencido, deja de mostrarse en la página. */
  readonly vigenteHasta?: string | null;
}

/** Los datos editables de una filial. */
export interface FichaFilial {
  /** Solo la cambia un administrador. */
  readonly direccion: string;
  readonly contactos: readonly ContactoFilial[];
  readonly habitaciones: number | null;
  /** Identificadores del catálogo de servicios del hotel. */
  readonly serviciosHotel: readonly string[];
  readonly convenios: readonly ConvenioFilial[];
  /** Opcional porque los pedidos guardados antes de la galería no la traen. */
  readonly fotos?: readonly FotoFilial[];
}

/**
 * Íconos que se pueden elegir para un servicio del hotel. Es una galería cerrada
 * a propósito: dibujados con el mismo trazo, la ficha se ve pareja aunque los
 * servicios los cargue cualquier administrador.
 */
export const ICONOS_SERVICIO = [
  { id: 'wifi', nombre: 'Wifi' },
  { id: 'aire', nombre: 'Aire acondicionado' },
  { id: 'calefaccion', nombre: 'Calefacción' },
  { id: 'servicio-habitacion', nombre: 'Servicio a la habitación' },
  { id: 'buffet', nombre: 'Comida' },
  { id: 'desayuno', nombre: 'Desayuno' },
  { id: 'cocina', nombre: 'Cocina' },
  { id: 'frigobar', nombre: 'Heladera' },
  { id: 'tv', nombre: 'Televisión' },
  { id: 'estacionamiento', nombre: 'Estacionamiento' },
  { id: 'piscina', nombre: 'Pileta' },
  { id: 'gimnasio', nombre: 'Gimnasio' },
  { id: 'lavanderia', nombre: 'Lavandería' },
  { id: 'ascensor', nombre: 'Ascensor' },
  { id: 'accesible', nombre: 'Accesible' },
  { id: 'mascotas', nombre: 'Mascotas' },
  { id: 'cama', nombre: 'Cama' },
  { id: 'bano', nombre: 'Baño privado' },
  { id: 'caja-fuerte', nombre: 'Caja fuerte' },
  { id: 'parrilla', nombre: 'Parrilla' },
  { id: 'jardin', nombre: 'Jardín' },
  { id: 'seguridad', nombre: 'Seguridad' },
  { id: 'ventilador', nombre: 'Ventilador' },
  { id: 'microondas', nombre: 'Microondas' },
  { id: 'cafetera', nombre: 'Cafetera' },
  { id: 'bar', nombre: 'Bar' },
  { id: 'agua-caliente', nombre: 'Agua caliente' },
  { id: 'secador', nombre: 'Secador de pelo' },
  { id: 'plancha', nombre: 'Plancha' },
  { id: 'toallas', nombre: 'Toallas' },
  { id: 'cuna', nombre: 'Cuna' },
  { id: 'juegos', nombre: 'Juegos para chicos' },
  { id: 'recepcion-24h', nombre: 'Recepción 24 h' },
  { id: 'no-fumar', nombre: 'No fumar' },
  { id: 'escritorio', nombre: 'Escritorio' },
  { id: 'bicicleta', nombre: 'Bicicletas' },
  { id: 'traslado', nombre: 'Traslado' },
  { id: 'playa', nombre: 'Playa' },
  { id: 'vista', nombre: 'Vista' },
  { id: 'spa', nombre: 'Spa' },
] as const;

export type IconoServicio = (typeof ICONOS_SERVICIO)[number]['id'];

const ICONOS_VALIDOS = new Set<string>(ICONOS_SERVICIO.map((i) => i.id));
export const esIconoServicio = (v: string): v is IconoServicio => ICONOS_VALIDOS.has(v);

/** Un servicio que pueden ofrecer las habitaciones. Lo administran los administradores. */
export interface ServicioHotel {
  readonly id: string;
  readonly nombre: string;
  readonly icono: IconoServicio;
}

export const CLAVE_SERVICIOS_HOTEL = 'hotel.servicios';

export const LIMITES_SERVICIOS_HOTEL = { CANTIDAD: 30, NOMBRE: 40 } as const;

/** Los que había antes de que el catálogo fuera editable; mismos identificadores. */
export const SERVICIOS_HOTEL_INICIALES: readonly ServicioHotel[] = [
  { id: 'wifi', nombre: 'Wifi', icono: 'wifi' },
  { id: 'aire', nombre: 'Aire acondicionado', icono: 'aire' },
  { id: 'servicio-habitacion', nombre: 'Servicio a la habitación', icono: 'servicio-habitacion' },
  { id: 'buffet', nombre: 'Buffet', icono: 'buffet' },
];

export const LIMITES_FICHA = {
  CONTACTOS: 20,
  CONVENIOS: 60,
  FOTOS: 12,
  DESCRIPCION_FOTO: 300,
} as const;

const PATRON_TELEFONO = /^\+?[\d\s()-]{6,24}$/;
const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Devuelve el problema de un contacto, o null si está bien. */
export function problemaDeContacto(tipo: string, valor: string): string | null {
  const v = valor.trim();
  if (!v) return 'Falta completar el dato.';
  switch (tipo) {
    case TIPO_CONTACTO.TELEFONO:
    case TIPO_CONTACTO.WHATSAPP:
      return PATRON_TELEFONO.test(v) ? null : 'El número no parece válido.';
    case TIPO_CONTACTO.EMAIL:
      return PATRON_CORREO.test(v) ? null : 'El correo no parece válido.';
    default:
      return 'Ese tipo de contacto no existe.';
  }
}

/** El enlace que abre cada contacto. */
export function enlaceDeContacto(contacto: ContactoFilial): string {
  const v = contacto.valor.trim();
  switch (contacto.tipo) {
    case TIPO_CONTACTO.TELEFONO:
      return `tel:${v.replace(/[^\d+]/g, '')}`;
    case TIPO_CONTACTO.WHATSAPP:
      return `https://wa.me/${v.replace(/\D/g, '')}`;
    default:
      return `mailto:${v}`;
  }
}

// ───────────────────────── Simulador de préstamos

export interface PlanPrestamo {
  readonly cuotas: number;
  /** Cuota mensual que corresponde a cada peso prestado en este plazo. */
  readonly coeficiente: number;
}

export interface SimuladorPrestamos {
  readonly planes: readonly PlanPrestamo[];
  /**
   * Si la calculadora sale en la novedad de préstamos. Se apaga desde el panel
   * cuando los coeficientes están por cambiar y no conviene mostrar montos;
   * el resto de la novedad sigue igual. Sin el campo, se muestra: así quedan
   * los datos guardados antes de que existiera.
   */
  readonly visible?: boolean;
}

export const simuladorVisible = (s: Pick<SimuladorPrestamos, 'visible'>): boolean =>
  s.visible !== false;

export const CLAVE_SIMULADOR = 'simulador.prestamos';

/** Coeficientes del Departamento de Gestión de Préstamos y Convenios, septiembre de 2026. */
export const SIMULADOR_INICIAL: SimuladorPrestamos = {
  planes: [
    { cuotas: 9, coeficiente: 0.194869 },
    { cuotas: 12, coeficiente: 0.168986 },
    { cuotas: 18, coeficiente: 0.118046 },
    { cuotas: 26, coeficiente: 0.095352 },
  ],
};

/**
 * Devuelve el problema de un plan, o null si está bien.
 *
 * Un coeficiente que devuelve menos de lo prestado es casi seguro un error de
 * tipeo, y publicarlo le promete a la gente un préstamo que no existe.
 */
export function problemaDePlan(plan: PlanPrestamo): string | null {
  if (!Number.isInteger(plan.cuotas) || plan.cuotas < 1 || plan.cuotas > 120) {
    return 'Las cuotas tienen que ser un número entero entre 1 y 120.';
  }
  if (!Number.isFinite(plan.coeficiente) || plan.coeficiente <= 0 || plan.coeficiente > 2) {
    return 'El coeficiente tiene que ser mayor que 0.';
  }
  if (plan.coeficiente * plan.cuotas < 1) {
    return `En ${plan.cuotas} cuotas ese coeficiente devuelve menos de lo prestado.`;
  }
  return null;
}

// ───────────────────────── Cambios pendientes

export const TIPO_CAMBIO = { FILIAL: 'FILIAL', SIMULADOR: 'SIMULADOR' } as const;
export type TipoCambio = (typeof TIPO_CAMBIO)[keyof typeof TIPO_CAMBIO];
export type EstadoCambio = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'REEMPLAZADO';

// ───────────────────────── Pedidos de baja de datos

export const ALCANCE_BAJA = { CUENTA_APP: 'CUENTA_APP', DATOS: 'DATOS' } as const;
export type AlcanceBaja = (typeof ALCANCE_BAJA)[keyof typeof ALCANCE_BAJA];

export const ETIQUETA_ALCANCE_BAJA: Record<AlcanceBaja, string> = {
  CUENTA_APP: 'Eliminar mi cuenta de la app',
  DATOS: 'Eliminar mi cuenta y mis datos personales',
};

export type EstadoBaja = 'PENDIENTE' | 'EN_CURSO' | 'RESUELTA' | 'RECHAZADA';

export const ETIQUETA_ESTADO_BAJA: Record<EstadoBaja, string> = {
  PENDIENTE: 'Pendiente',
  EN_CURSO: 'En curso',
  RESUELTA: 'Resuelta',
  RECHAZADA: 'Rechazada',
};


/**
 * Lo que se busca en el mapa al tocar «Cómo llegar»: dirección y localidad.
 *
 * El nombre aporta la localidad, sin «Filial» ni «Capital», que confunden a la
 * búsqueda: «Filial Jesús Maria (Córdoba)» pasa a ser «Jesús Maria, Córdoba».
 */
export function consultaDeDireccion(filial: {
  readonly nombre: string;
  readonly direccion: string | null;
}): string {
  const localidad = filial.nombre
    .replace(/^(Filial|Sede Central)\s*/i, '')
    .replace(/\s+Capital\b/i, '')
    .replace(/\s*\(([^)]*)\)/, ', $1')
    .replace(/^,\s*/, '')
    .trim();
  return [filial.direccion, localidad, 'Argentina'].filter(Boolean).join(', ');
}

// ───────────────────────── Valores de sepelio

/** Un importe de la planilla de Afiliaciones, ya con el nombre que lleva en el sitio. */
export interface ValorPlanilla {
  readonly concepto: string;
  readonly importe: number;
  /** Mes desde el que rige, tal cual lo manda gestión: "nov 26". Null si no vino. */
  readonly desde: string | null;
}

/**
 * Los valores de sepelio que publica la página del subsidio. Vacío cuando el
 * sistema de gestión no contesta: el sitio esconde la tabla y sigue.
 */
export interface ValoresSepelio {
  readonly filas: readonly ValorPlanilla[];
}

// ───────────────────────── Vademécum

/** Un medicamento con descuento para asociados, del vademécum del sistema de gestión. */
export interface Medicamento {
  readonly troquel: string;
  readonly nombre: string;
  readonly monodroga: string;
  readonly presentacion: string;
  /** Descuento para el asociado, en puntos: 30 o 40. */
  readonly porcentaje: number;
}

// ───────────────────────── Filiales con hotel

/**
 * Marca que va en el texto de una página informativa y el sitio cambia por la
 * cantidad de filiales con hotel cargado en el panel. Así el número no queda
 * escrito a mano y se actualiza solo cuando una filial marca o desmarca su hotel.
 */
export const MARCA_FILIALES_CON_HOTEL = '{filiales-con-hotel}';

/** Una filial tiene hotel cuando el panel le cargó habitaciones, aunque sean cero. */
export function tieneHotel(filial: Pick<Filial, 'habitaciones'>): boolean {
  return filial.habitaciones !== null;
}

/**
 * La sede se reconoce por el nombre porque la filial no tiene otro dato que la
 * distinga; es el mismo criterio de `consultaDeDireccion`.
 */
export function esSedeCentral(filial: Pick<Filial, 'nombre'>): boolean {
  return /^Sede Central\b/i.test(filial.nombre.trim());
}

/**
 * Cuántas filiales del interior tienen hotel. La sede queda afuera aunque marque
 * el suyo: los textos ya nombran aparte al Hotel Tacuarí, y contarla lo diría
 * dos veces.
 */
export function cantidadFilialesConHotel(
  filiales: readonly Pick<Filial, 'nombre' | 'habitaciones'>[],
): number {
  return filiales.filter((f) => tieneHotel(f) && !esSedeCentral(f)).length;
}

/** "17 filiales", "una filial", y "nuestras filiales" si todavía no cargó ninguna. */
export function textoFilialesConHotel(cantidad: number): string {
  if (cantidad === 0) return 'nuestras filiales';
  if (cantidad === 1) return 'una filial';
  return `${cantidad} filiales`;
}

// ───────────────────────── Páginas editables desde el panel

/**
 * Páginas que no son servicios pero usan la misma plantilla y se editan en la
 * misma sección del panel. Tienen ruta propia en el menú, así que no se pueden
 * ocultar: el enlace quedaría roto.
 *
 * Recibos no está porque su página se arma a mano y no lee la base; editarla
 * desde el panel no cambiaría nada.
 */
export const PAGINAS_FIJAS = ['alojamiento'] as const;

export function esPaginaFija(slug: string): boolean {
  return (PAGINAS_FIJAS as readonly string[]).includes(slug);
}

/** Lo que ve el panel de una página: lo mismo que el sitio y si está visible. */
export interface PaginaPanel extends PaginaInfo {
  readonly activa: boolean;
  readonly updatedAt: string;
}

/** Topes de la página de servicio, iguales en el panel y en la API. */
export const LIMITES_PAGINA = {
  TITULO: 80,
  SUBTITULO: 300,
  BLOQUES: 60,
  ITEMS: 40,
  TEXTO_BLOQUE: 4000,
  CTA_TEXTO: 80,
  CTA_ENLACE: 400,
} as const;
