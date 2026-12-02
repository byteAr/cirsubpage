import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { ESTADO_NOVEDAD } from '@cirsub/shared';
import {
  CLAVE_SERVICIOS_HOTEL,
  CLAVE_SIMULADOR,
  SERVICIOS_HOTEL_INICIALES,
  SIMULADOR_INICIAL,
  type ServicioHotel,
} from '@cirsub/shared';
import type {
  ContactoFilial,
  FotoFilial,
  ConvenioFilial,
  Filial,
  SimuladorPrestamos,
  NovedadDetalle,
  NovedadResumen,
  Paginado,
  SlideCarrusel,
  Medicamento,
  ValoresSepelio,
} from '@cirsub/shared';
import { PrismaService } from '../prisma/prisma.service';
import { MediosService } from '../medios/medios.service';
import { ContenidoService } from '../contenido/contenido.service';
import { GestionService } from '../gestion/gestion.service';
import { Publico } from '../auth/jwt.guard';
import { minutosLectura } from '../novedades/sanear';

/**
 * Lo que tiene fecha de cierre deja de verse en ese momento, sin esperar a que
 * la tarea programada la archive.
 */
function vigente(ahora: Date) {
  return { OR: [{ visibleHasta: null }, { visibleHasta: { gt: ahora } }] };
}

/**
 * Todo lo que el sitio público lee. Sin sesión y de solo lectura.
 */
@Publico()
@Controller('publico')
export class PublicoController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly medios: MediosService,
    private readonly contenido: ContenidoService,
    private readonly gestion: GestionService,
  ) {}

  /** Diapositivas vigentes de la portada. */
  @Get('carrusel')
  async carrusel(): Promise<SlideCarrusel[]> {
    const ahora = new Date();
    const novedades = await this.prisma.novedad.findMany({
      where: {
        enCarrusel: true,
        estado: ESTADO_NOVEDAD.PUBLICADA,
        publicadaEn: { lte: ahora },
        AND: [
          vigente(ahora),
          { OR: [{ carruselDesde: null }, { carruselDesde: { lte: ahora } }] },
          { OR: [{ carruselHasta: null }, { carruselHasta: { gte: ahora } }] },
        ],
      },
      include: { imagenSlide: { include: { variantes: true } } },
      orderBy: [{ ordenCarrusel: 'asc' }, { publicadaEn: 'desc' }],
      take: 6,
    });

    return novedades.map((n) => ({
      id: n.id,
      slug: n.slug,
      volanta: n.volanta ?? '',
      titulo: n.tituloSlide ?? n.titulo,
      bajada: n.bajadaSlide ?? '',
      imagen: this.medios.aVariantes(n.imagenSlide, 'slide'),
    }));
  }

  @Get('novedades')
  async novedades(
    @Query('pagina') pagina?: string,
    @Query('categoria') categoria?: string,
    @Query('busqueda') busqueda?: string,
  ): Promise<Paginado<NovedadResumen>> {
    const p = Math.max(1, Number(pagina) || 1);
    const porPagina = 9;

    const where = {
      estado: ESTADO_NOVEDAD.PUBLICADA,
      publicadaEn: { lte: new Date() },
      AND: [vigente(new Date())],
      categoria: categoria ? { slug: categoria } : undefined,
      OR: busqueda
        ? [
            { titulo: { contains: busqueda, mode: 'insensitive' as const } },
            { bajada: { contains: busqueda, mode: 'insensitive' as const } },
          ]
        : undefined,
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.novedad.findMany({
        where,
        include: {
          portada: { include: { variantes: true } },
          imagenSlide: { include: { variantes: true } },
          categoria: true,
          filial: { select: { id: true, nombre: true } },
        },
        orderBy: [{ destacada: 'desc' }, { publicadaEn: 'desc' }],
        skip: (p - 1) * porPagina,
        take: porPagina,
      }),
      this.prisma.novedad.count({ where }),
    ]);

    return {
      items: items.map((n) => this.aResumen(n)),
      total,
      pagina: p,
      porPagina,
      totalPaginas: Math.max(1, Math.ceil(total / porPagina)),
    };
  }

  @Get('novedades/:slug')
  async novedad(@Param('slug') slug: string): Promise<NovedadDetalle> {
    const novedad = await this.prisma.novedad.findFirst({
      where: {
        slug,
        estado: ESTADO_NOVEDAD.PUBLICADA,
        publicadaEn: { lte: new Date() },
        ...vigente(new Date()),
      },
      include: {
        portada: { include: { variantes: true } },
        imagenSlide: { include: { variantes: true } },
        categoria: true,
        filial: { select: { id: true, nombre: true } },
        autor: { select: { nombre: true } },
      },
    });
    if (!novedad) throw new NotFoundException('No encontramos esa novedad');

    // Contador de lecturas: si falla no debe romper la página.
    this.prisma.novedad
      .update({ where: { id: novedad.id }, data: { vistas: { increment: 1 } } })
      .catch(() => undefined);

    const relacionadas = await this.prisma.novedad.findMany({
      where: {
        estado: ESTADO_NOVEDAD.PUBLICADA,
        publicadaEn: { lte: new Date() },
        id: { not: novedad.id },
        categoriaId: novedad.categoriaId ?? undefined,
        ...vigente(new Date()),
      },
      include: {
        portada: { include: { variantes: true } },
        imagenSlide: { include: { variantes: true } },
        categoria: true,
        filial: { select: { id: true, nombre: true } },
      },
      orderBy: { publicadaEn: 'desc' },
      take: 3,
    });

    return {
      ...this.aResumen(novedad),
      cuerpoHtml: novedad.cuerpoHtml,
      autor: novedad.autor?.nombre ?? null,
      relacionadas: relacionadas.map((n) => this.aResumen(n)),
    };
  }

  @Get('categorias')
  categorias() {
    return this.prisma.categoria.findMany({ orderBy: { orden: 'asc' } });
  }

  @Get('simulador')
  async simulador(): Promise<SimuladorPrestamos> {
    const fila = await this.prisma.configuracion.findUnique({ where: { clave: CLAVE_SIMULADOR } });
    return (fila?.valor as unknown as SimuladorPrestamos | undefined) ?? SIMULADOR_INICIAL;
  }

  /** Cuota y reintegros de sepelio, de la planilla de Afiliaciones. */
  @Get('valores-sepelio')
  valoresSepelio(): Promise<ValoresSepelio> {
    return this.gestion.valoresSepelio();
  }

  /** Medicamentos con descuento, los mismos que muestra la app de la credencial. */
  @Get('vademecum')
  vademecum(): Promise<Medicamento[]> {
    return this.gestion.vademecum();
  }

  private async serviciosHotel(): Promise<ServicioHotel[]> {
    const fila = await this.prisma.configuracion.findUnique({
      where: { clave: CLAVE_SERVICIOS_HOTEL },
    });
    return (fila?.valor as unknown as ServicioHotel[] | undefined) ?? [...SERVICIOS_HOTEL_INICIALES];
  }

  @Get('filiales')
  async filiales(): Promise<Filial[]> {
    const filiales = await this.contenido.filiales(true);
    const hoy = new Date().toISOString().slice(0, 10);
    const catalogoServicios = await this.serviciosHotel();

    const fotosDe = (f: { fotos: unknown }) => (f.fotos as FotoFilial[] | null) ?? [];
    const ids = [...new Set(filiales.flatMap((f) => fotosDe(f).map((x) => x.medioId)))];
    const medios = new Map(
      (ids.length
        ? await this.prisma.medio.findMany({
            where: { id: { in: ids } },
            include: { variantes: true },
          })
        : []
      ).map((m) => [m.id, m]),
    );

    return filiales.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      direccion: f.direccion,
      contactos: f.contactos as unknown as ContactoFilial[],
      habitaciones: f.habitaciones,
      // Con nombre e ícono, en el orden del catálogo; uno quitado ya no se muestra.
      serviciosHotel:
        f.habitaciones === null
          ? []
          : catalogoServicios.filter((s) => f.serviciosHotel.includes(s.id)),
      // Un convenio vencido deja de ofrecerse solo, sin que nadie tenga que borrarlo.
      convenios: (f.convenios as unknown as ConvenioFilial[]).filter(
        (c) => !c.vigenteHasta || c.vigenteHasta >= hoy,
      ),
      lat: f.lat,
      lng: f.lng,
      svgX: f.svgX,
      svgY: f.svgY,
      fotoUrl: this.medios.aVariantes(f.foto, 'slide')?.original ?? null,
      // Una foto borrada de la biblioteca desaparece de la galería sin dejar hueco.
      fotos: fotosDe(f).flatMap((x) => {
        const imagen = this.medios.aVariantes(medios.get(x.medioId) ?? null, 'slide');
        return imagen ? [{ imagen: { ...imagen, alt: x.descripcion }, descripcion: x.descripcion }] : [];
      }),
      orden: f.orden,
    }));
  }

  @Get('autoridades')
  async autoridades() {
    const autoridades = await this.contenido.autoridades();
    return autoridades.map((a) => ({
      id: a.id,
      nombre: a.nombre,
      rango: a.rango,
      cargo: a.cargo,
      grupo: a.grupo,
      orden: a.orden,
      fotoUrl: this.medios.aVariantes(a.foto, 'miniatura')?.original ?? null,
      reportaA: a.reportaA,
    }));
  }

  @Get('contactos')
  contactos() {
    return this.contenido.contactos();
  }

  @Get('paginas')
  paginas(@Query('tipo') tipo?: string) {
    return this.contenido.paginas(tipo);
  }

  @Get('paginas/:slug')
  pagina(@Param('slug') slug: string) {
    return this.contenido.pagina(slug);
  }

  // ───────────────────────────── Auxiliares ────────────────────────────────

  private aResumen(n: {
    id: string;
    slug: string;
    titulo: string;
    bajada: string | null;
    cuerpoHtml: string;
    publicadaEn: Date | null;
    categoria: { slug: string; nombre: string } | null;
    filial: { id: string; nombre: string } | null;
    portada: Parameters<MediosService['aVariantes']>[0];
    imagenSlide: Parameters<MediosService['aVariantes']>[0];
  }): NovedadResumen {
    return {
      id: n.id,
      slug: n.slug,
      titulo: n.titulo,
      bajada: n.bajada,
      categoria: n.categoria ? { slug: n.categoria.slug, nombre: n.categoria.nombre } : null,
      /*
        Si quien la cargó solo puso la imagen de la diapositiva, la nota y el
        listado usan esa antes que quedar sin foto. Toda imagen que se sube
        genera también la variante «portada», así que se ve igual de bien.
      */
      portada: this.medios.aVariantes(n.portada ?? n.imagenSlide, 'portada'),
      publicadaEn: n.publicadaEn?.toISOString() ?? null,
      filial: n.filial,
      minutosLectura: minutosLectura(n.cuerpoHtml),
    };
  }
}
