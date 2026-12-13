import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  DataSource,
  EntityManager,
  FindOptionsWhere,
  LessThanOrEqual,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { toBoolean } from '../../common/config/env';
import { todayInTimeZone } from '../../common/validation/date-only.validator';
import { HistorialService } from '../historial/historial.service';
import { AsignacionService } from '../seguimientos/asignacion.service';
import { ReglasSeguimientoService } from '../seguimientos/reglas-seguimiento.service';
import { MaestrosService } from '../clientes/maestros.service';
import { AsignarInteraccionDto } from './dto/asignar-interaccion.dto';
import { CreateInteraccionDto } from './dto/create-interaccion.dto';
import { ListInteraccionesQueryDto } from './dto/list-interacciones-query.dto';
import { UpdateInteraccionEstadoDto } from './dto/update-interaccion-estado.dto';
import { Interaccion } from './entities/interaccion.entity';

/** Transiciones permitidas del ciclo de vida de la interacción (D2). */
const TRANSICIONES: Record<string, string[]> = {
  registrada: ['asignada', 'cerrada'], // cerrada = cierre directo (solo admin)
  asignada: ['en_gestion'],
  en_gestion: ['cerrada'],
  cerrada: [],
};

/**
 * Registra y consulta interacciones comerciales.
 * La creación valida los maestros, asigna responsable y escribe la interacción,
 * su historial y el estado en una sola transacción.
 */
@Injectable()
export class InteraccionesService {
  constructor(
    @InjectRepository(Interaccion)
    private readonly interaccionesRepository: Repository<Interaccion>,
    private readonly dataSource: DataSource,
    private readonly historialService: HistorialService,
    private readonly reglasSeguimiento: ReglasSeguimientoService,
    private readonly asignacion: AsignacionService,
    private readonly maestrosService: MaestrosService,
    private readonly config: ConfigService,
  ) {}

  /** Crea la interacción y su evento de historial de forma atómica. */
  async create(dto: CreateInteraccionDto): Promise<Interaccion> {
    const idEmpleado = dto.idEmpleado;
    if (!idEmpleado) {
      throw new BadRequestException(
        'idEmpleado es obligatorio (viene del JWT de RRHH cuando AUTH_ENABLED=true)',
      );
    }

    if (toBoolean(this.config.get<string>('VALIDAR_CLIENTE'), true)) {
      await this.maestrosService.assertClienteExists(dto.idCliente);
    }

    if (toBoolean(this.config.get<string>('VALIDAR_EMPLEADO'), true)) {
      await this.maestrosService.assertEmpleadoExists(idEmpleado);
    }

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Interaccion);
      const idEstadoRegistrada = await this.idEstadoInteraccion(
        manager,
        'registrada',
      );

      const interaccion = await repository.save(
        repository.create({
          idCliente: dto.idCliente,
          idEmpleado,
          fecha: dto.fecha,
          idCanal: dto.idCanal,
          idTipo: dto.idTipo,
          idResultado: dto.idResultado ?? null,
          origenTipo: dto.origenTipo ?? null,
          origenId: dto.origenId ?? null,
          idEstado: idEstadoRegistrada,
          idEmpleadoAsignado: null,
          detalle: dto.detalle,
        }),
      );

      await this.historialService.registrar(
        {
          idCliente: interaccion.idCliente,
          fecha: interaccion.fecha,
          tipoEvento: 'contacto_comercial',
          origen: 'CRM',
          origenId: String(interaccion.idInteraccion),
          descripcion: `Se registró la interacción #${interaccion.idInteraccion} (canal ${interaccion.idCanal}): ${interaccion.detalle}`,
        },
        manager,
      );

      await this.registrarHistEstado(
        manager,
        interaccion.idInteraccion,
        null,
        idEstadoRegistrada,
        'Sistema',
      );

      // Asignación (D3): explícita o automática según el perfil de la familia.
      let idAsignado = dto.idEmpleadoAsignado ?? null;
      if (idAsignado == null) {
        const perfil = await this.perfilParaTipo(manager, dto.idTipo);
        idAsignado = await this.asignacion.elegir(manager, dto.idCliente, perfil);
      }
      if (idAsignado != null) {
        await this.asignarResponsable(manager, interaccion, idAsignado);
      }

      // 2A.1: el resultado dispara la regla y crea el seguimiento en la misma transacción.
      const seguimiento = await this.reglasSeguimiento.aplicar(manager, {
        idTipo: dto.idTipo,
        idResultado: dto.idResultado ?? null,
        idInteraccion: interaccion.idInteraccion,
        idCliente: interaccion.idCliente,
        idEmpleado,
        fecha: interaccion.fecha,
      });

      if (seguimiento) {
        if (
          seguimiento.idEmpleadoAsignado &&
          !interaccion.idEmpleadoAsignado
        ) {
          await this.asignarResponsable(
            manager,
            interaccion,
            seguimiento.idEmpleadoAsignado,
          );
        }
        await this.cambiarEstado(manager, interaccion, 'en_gestion', 'Sistema');
      }

      const creada = await repository.findOne({
        where: { idInteraccion: interaccion.idInteraccion },
        relations: ['seguimientos'],
      });
      return creada ?? interaccion;
    });
  }

  /** Lista con filtros opcionales por cliente, empleado, canal y rango de fechas. */
  async findAll(query: ListInteraccionesQueryDto = {}): Promise<Interaccion[]> {
    if (query.desde && query.hasta && query.desde > query.hasta) {
      throw new BadRequestException(
        'El parámetro "desde" no puede ser posterior a "hasta"',
      );
    }

    const where: FindOptionsWhere<Interaccion> = {};

    if (query.idCliente) {
      where.idCliente = query.idCliente;
    }
    if (query.idEmpleado) {
      where.idEmpleado = query.idEmpleado;
    }
    if (query.idCanal) {
      where.idCanal = query.idCanal;
    }
    if (query.desde && query.hasta) {
      where.fecha = Between(query.desde, query.hasta);
    } else if (query.desde) {
      where.fecha = MoreThanOrEqual(query.desde);
    } else if (query.hasta) {
      where.fecha = LessThanOrEqual(query.hasta);
    }

    return this.interaccionesRepository.find({
      where,
      relations: ['seguimientos'],
      order: { fecha: 'DESC', idInteraccion: 'DESC' },
    });
  }

  async findOne(id: number): Promise<Interaccion> {
    const interaccion = await this.interaccionesRepository.findOne({
      where: { idInteraccion: id },
      relations: ['seguimientos'],
    });

    if (!interaccion) {
      throw new NotFoundException(`Interacción ${id} no encontrada`);
    }

    return interaccion;
  }

  async exists(id: number): Promise<boolean> {
    return this.interaccionesRepository.existsBy({ idInteraccion: id });
  }

  /** Cambia el estado validando la transición y escribiendo historial. */
  async updateEstado(
    id: number,
    dto: UpdateInteraccionEstadoDto,
    responsable: string,
    esAdmin: boolean,
  ): Promise<Interaccion> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Interaccion);
      const interaccion = await repository.findOne({
        where: { idInteraccion: id },
        relations: ['seguimientos'],
      });
      if (!interaccion) {
        throw new NotFoundException(`Interacción ${id} no encontrada`);
      }

      const codigoNuevo = await this.codigoEstadoInteraccion(
        manager,
        dto.idEstado,
      );
      if (!codigoNuevo) {
        throw new BadRequestException('Estado de interacción inválido');
      }

      if (codigoNuevo === 'cerrada') {
        const codigoActual = await this.codigoEstadoInteraccion(
          manager,
          interaccion.idEstado,
        );
        const abiertos = await manager.query<{ existe: number }[]>(
          `SELECT 1 AS existe
             FROM crm.seguimiento_crm s
             JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
            WHERE s.id_interaccion = $1
              AND e.codigo IN ('pendiente', 'en_proceso')
            LIMIT 1`,
          [id],
        );
        if (abiertos.length > 0) {
          throw new BadRequestException(
            'No se puede cerrar: la interacción tiene seguimientos abiertos',
          );
        }
        if (codigoActual === 'registrada' && !esAdmin) {
          throw new ForbiddenException(
            'Solo un administrador puede cerrar una interacción registrada',
          );
        }
      }

      await this.cambiarEstado(manager, interaccion, codigoNuevo, responsable);
      await this.historialService.registrar(
        {
          idCliente: interaccion.idCliente,
          fecha: todayInTimeZone(),
          tipoEvento: 'interaccion_estado',
          origen: 'CRM',
          origenId: String(id),
          descripcion: `La interacción #${id} cambió a ${codigoNuevo}`,
        },
        manager,
      );

      const actualizada = await repository.findOne({
        where: { idInteraccion: id },
        relations: ['seguimientos'],
      });
      return actualizada ?? interaccion;
    });
  }

  /** Asigna o reasigna el responsable; no cambia el estado salvo al asignar. */
  async asignar(
    id: number,
    dto: AsignarInteraccionDto,
    responsable: string,
  ): Promise<Interaccion> {
    if (toBoolean(this.config.get<string>('VALIDAR_EMPLEADO'), true)) {
      await this.maestrosService.assertEmpleadoExists(dto.idEmpleadoAsignado);
    }

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Interaccion);
      const interaccion = await repository.findOne({
        where: { idInteraccion: id },
      });
      if (!interaccion) {
        throw new NotFoundException(`Interacción ${id} no encontrada`);
      }

      await this.asignarResponsable(
        manager,
        interaccion,
        dto.idEmpleadoAsignado,
      );
      await this.historialService.registrar(
        {
          idCliente: interaccion.idCliente,
          fecha: todayInTimeZone(),
          tipoEvento: 'interaccion_asignada',
          origen: 'CRM',
          origenId: String(id),
          descripcion: `La interacción #${id} se asignó al empleado ${dto.idEmpleadoAsignado}`,
        },
        manager,
      );

      const actualizada = await repository.findOne({
        where: { idInteraccion: id },
        relations: ['seguimientos'],
      });
      return actualizada ?? interaccion;
    });
  }

  /** Historial de estados de la interacción. */
  findHistorial(id: number): Promise<
    {
      idHist: number;
      idEstadoAnterior: number | null;
      estadoAnterior: string | null;
      idEstadoNuevo: number;
      estadoNuevo: string;
      fecha: string;
      responsable: string;
    }[]
  > {
    return this.interaccionesRepository.query(
      `SELECT h.id_hist AS "idHist",
              h.id_estado_anterior AS "idEstadoAnterior",
              ea.codigo AS "estadoAnterior",
              h.id_estado_nuevo AS "idEstadoNuevo",
              en.codigo AS "estadoNuevo",
              h.fecha,
              h.responsable
         FROM crm.interaccion_estado_hist h
         LEFT JOIN crm.estado_interaccion ea
           ON ea.id_estado = h.id_estado_anterior
         JOIN crm.estado_interaccion en
           ON en.id_estado = h.id_estado_nuevo
        WHERE h.id_interaccion = $1
        ORDER BY h.fecha ASC, h.id_hist ASC`,
      [id],
    );
  }

  // ---- helpers ----

  private async idEstadoInteraccion(
    manager: EntityManager,
    codigo: string,
  ): Promise<number> {
    const rows = await manager.query<{ id_estado: number }[]>(
      `SELECT id_estado FROM crm.estado_interaccion WHERE codigo = $1`,
      [codigo],
    );
    if (!rows[0]) {
      throw new BadRequestException(
        `El catálogo crm.estado_interaccion no tiene el estado "${codigo}"`,
      );
    }
    return Number(rows[0].id_estado);
  }

  private async codigoEstadoInteraccion(
    manager: EntityManager,
    idEstado: number,
  ): Promise<string> {
    const rows = await manager.query<{ codigo: string }[]>(
      `SELECT codigo FROM crm.estado_interaccion WHERE id_estado = $1`,
      [idEstado],
    );
    return rows[0]?.codigo ?? '';
  }

  private async perfilParaTipo(
    manager: EntityManager,
    idTipo: number,
  ): Promise<'interno' | 'externo' | null> {
    const rows = await manager.query<{ familia: string }[]>(
      `SELECT c.familia
         FROM crm.tipo_interaccion t
         JOIN crm.categoria_interaccion c ON c.id_categoria = t.id_categoria
        WHERE t.id_tipo = $1`,
      [idTipo],
    );
    const familia = rows[0]?.familia;
    if (familia === 'A') return 'externo';
    if (familia === 'B') return 'interno';
    return null;
  }

  private async registrarHistEstado(
    manager: EntityManager,
    idInteraccion: number,
    idEstadoAnterior: number | null,
    idEstadoNuevo: number,
    responsable: string,
  ): Promise<void> {
    await manager.query(
      `INSERT INTO crm.interaccion_estado_hist
         (id_interaccion, id_estado_anterior, id_estado_nuevo, responsable)
       VALUES ($1, $2, $3, $4)`,
      [idInteraccion, idEstadoAnterior, idEstadoNuevo, responsable],
    );
  }

  private async asignarResponsable(
    manager: EntityManager,
    interaccion: Interaccion,
    idEmpleado: number,
  ): Promise<void> {
    const repository = manager.getRepository(Interaccion);
    const codigoActual = await this.codigoEstadoInteraccion(
      manager,
      interaccion.idEstado,
    );
    const datos: Partial<Interaccion> = {
      idEmpleadoAsignado: idEmpleado,
      fechaAsignacion: new Date(),
    };
    const idAnterior = interaccion.idEstado;
    if (codigoActual === 'registrada') {
      datos.idEstado = await this.idEstadoInteraccion(manager, 'asignada');
    }
    await repository.update(interaccion.idInteraccion, datos);
    if (codigoActual === 'registrada') {
      await this.registrarHistEstado(
        manager,
        interaccion.idInteraccion,
        idAnterior,
        datos.idEstado!,
        'Sistema',
      );
    }
    Object.assign(interaccion, datos);
  }

  private async cambiarEstado(
    manager: EntityManager,
    interaccion: Interaccion,
    codigoNuevo: string,
    responsable: string,
  ): Promise<void> {
    const codigoActual = await this.codigoEstadoInteraccion(
      manager,
      interaccion.idEstado,
    );
    if (codigoActual === codigoNuevo) return;

    const permitidas = TRANSICIONES[codigoActual] ?? [];
    if (!permitidas.includes(codigoNuevo)) {
      throw new BadRequestException(
        `Transición no permitida: ${codigoActual} → ${codigoNuevo}`,
      );
    }

    const idNuevo = await this.idEstadoInteraccion(manager, codigoNuevo);
    const idAnterior = interaccion.idEstado;
    await manager
      .getRepository(Interaccion)
      .update(interaccion.idInteraccion, { idEstado: idNuevo });
    interaccion.idEstado = idNuevo;
    await this.registrarHistEstado(
      manager,
      interaccion.idInteraccion,
      idAnterior,
      idNuevo,
      responsable,
    );
  }
}
