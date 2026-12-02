import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PERMISOS } from '@cirsub/shared';
import { MediosService } from './medios.service';
import {
  RequierePermiso,
  UsuarioActual,
  alcanceDe,
  type UsuarioPeticion,
} from '../comun/permisos.guard';
import type { LimiteFilial } from './medios.service';

/**
 * Hasta dónde llega alguien en la biblioteca: `null` es toda; si no, solo los
 * archivos de su filial. Quien tiene alcance propio y se quedó sin filial (por
 * ejemplo, porque la borraron) no ve nada, en vez de verlo todo.
 */
function limiteDe(usuario: UsuarioPeticion): LimiteFilial | null {
  return alcanceDe(usuario, PERMISOS.MEDIOS_SUBIR) === 'propio'
    ? { filialId: usuario.filialId ?? null }
    : null;
}

@Controller('medios')
export class MediosController {
  constructor(private readonly medios: MediosService) {}

  @Get()
  @RequierePermiso(PERMISOS.MEDIOS_SUBIR)
  listar(
    @UsuarioActual() usuario: UsuarioPeticion,
    @Query('pagina') pagina?: string,
    @Query('busqueda') busqueda?: string,
    @Query('soloImagenes') soloImagenes?: string,
  ) {
    // Un referente ve solo lo que subió su filial.
    return this.medios.listar({
      pagina: pagina ? Number(pagina) : undefined,
      busqueda,
      soloImagenes: soloImagenes === 'true',
      limite: limiteDe(usuario),
    });
  }

  @Post()
  @RequierePermiso(PERMISOS.MEDIOS_SUBIR)
  @UseInterceptors(FileInterceptor('archivo'))
  subir(
    @UploadedFile() archivo: Express.Multer.File,
    @UsuarioActual() usuario: UsuarioPeticion,
    @Body('alt') alt?: string,
  ) {
    return this.medios.subir(archivo, usuario, alt);
  }

  @Get(':id')
  @RequierePermiso(PERMISOS.MEDIOS_SUBIR)
  ver(@Param('id') id: string, @UsuarioActual() usuario: UsuarioPeticion) {
    return this.medios.ver(id, limiteDe(usuario));
  }

  @Patch(':id')
  @RequierePermiso(PERMISOS.MEDIOS_SUBIR)
  actualizar(
    @Param('id') id: string,
    @Body('alt') alt: string,
    @UsuarioActual() usuario: UsuarioPeticion,
  ) {
    return this.medios.actualizarAlt(id, alt, limiteDe(usuario));
  }

  @Delete(':id')
  @RequierePermiso(PERMISOS.MEDIOS_ELIMINAR)
  eliminar(@Param('id') id: string, @UsuarioActual() usuario: UsuarioPeticion) {
    return this.medios.eliminar(id, usuario);
  }
}
