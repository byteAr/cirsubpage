import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ESTADO_NOVEDAD } from '@cirsub/shared';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Saca del carrusel las diapositivas vencidas y archiva las novedades cuya
 * fecha de vigencia ya pasó. Corre cada cinco minutos; mientras tanto, el
 * sitio ya las esconde por fecha, así que el atraso no se ve.
 */
@Injectable()
export class PublicacionProgramadaService {
  private readonly log = new Logger(PublicacionProgramadaService.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async revisar(): Promise<void> {
    const ahora = new Date();

    const vencidas = await this.prisma.novedad.updateMany({
      where: {
        enCarrusel: true,
        carruselHasta: { lt: ahora },
      },
      data: { enCarrusel: false },
    });

    if (vencidas.count > 0) {
      this.log.log(`${vencidas.count} diapositiva(s) salieron del carrusel por vencimiento`);
    }

    const archivadas = await this.prisma.novedad.updateMany({
      where: { estado: ESTADO_NOVEDAD.PUBLICADA, visibleHasta: { lte: ahora } },
      data: { estado: ESTADO_NOVEDAD.ARCHIVADA, enCarrusel: false },
    });

    if (archivadas.count > 0) {
      this.log.log(`${archivadas.count} novedad(es) se archivaron por vencimiento`);
    }
  }
}
