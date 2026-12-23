import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, Repository } from 'typeorm';
import type { EventEnvelope } from '../../common/contracts/events/event-envelope.dto';
import { EVENT_PUBLISHER } from '../../common/ports/event-publisher.port';
import type { EventPublisherPort } from '../../common/ports/event-publisher.port';
import { todayInTimeZone } from '../../common/validation/date-only.validator';
import { CatalogosService } from '../catalogos/catalogos.service';
import { EstadoSeguimiento } from '../catalogos/entities/catalogos.entity';
import { HistorialService } from '../historial/historial.service';
import { Interaccion } from '../interacciones/entities/interaccion.entity';
import { CreateSeguimientoDto } from './dto/create-seguimiento.dto';
import { ListSeguimientosQueryDto } from './dto/list-seguimientos-query.dto';
import { UpdateSeguimientoEstadoDto } from './dto/update-seguimiento-estado.dto';
import { SeguimientoEstadoHist } from './entities/seguimiento-estado-hist.entity';
import { Seguimiento } from './entities/seguimiento.entity';
import { ReglasSeguimientoService } from './reglas-seguimiento.service';

/**
 * Gestiona seguimientos y su historial.
 * La creación y los cambios de estado se confirman en base antes de publicar
 * eventos externos, para no perder el dato si un webhook falla.
 */
@Injectable()
export class SeguimientosService {
  private readonly logger = new Logger(SeguimientosService.name);

  constructor(
    @InjectRepository(Seguimiento)
    private readonly seguimientosRepository: Repository<Seguimiento>,
    private readonly dataSource: DataSource,
    private readonly historialService: HistorialService,
    private readonly catalogos: CatalogosService,
    private readonly reglasSeguimiento: ReglasSeguimientoService,
    @Inject(EVENT_PUBLISHER)
    private readonly eventPublisher: EventPublisherPort,
  ) {}

  /** Crea un seguimiento pendiente y publica `seguimiento.creado` a facturación. */
  async create(dto: CreateSeguimientoDto): Promise<Seguimiento> {
    const idEstado = await this.catalogos.idEstadoPorCodigo('pendiente');
    if (idEstado == null) {
      throw new BadRequestException(
        'El catálogo crm.estado_seguimiento no tiene el estado "pendiente"',
      );
    }

    const result = await this.dataSource.transaction(async (manager) => {
      const interaccion = await manager
        .getRepository(Interaccion)
        .findOneBy({ idInteraccion: dto.idInteraccion });

      if (!interaccion) {
        throw new NotFoundException(
          `Interacción ${dto.idInteraccion} no encontrada; no se puede crear el seguimiento`,
        );
      }

      const repository = manager.getRepository(Seguimiento);
      const seguimiento = await repository.save(
        repository.create({
          idInteraccion: dto.idInteraccion,
          fechaProgramada: dto.fechaProgramada,
          accionRequerida: dto.accionRequerida,
          idEstado,
          idAccion: dto.idAccion ?? null,
          detalleAccion: dto.detalleAccion ?? null,
          prioridad: dto.prioridad ?? 'media',
          fechaVencimiento: dto.fechaVencimiento ?? null,
          // Hereda el responsable de la interacción si no se indica uno.
          idEmpleadoAsignado:
            dto.idEmpleadoAsignado ?? interaccion.idEmpleadoAsignado ?? null,
          idInteraccionOrigen: dto.idInteraccionOrigen ?? null,
        }),
      );

      // La interacción pasa a "en gestión" al tener un seguimiento.
      await this.moverInteraccionAEnGestion(manager, interaccion);

      await this.historialService.registrar(
        {
          idCliente: interaccion.idCliente,
          fecha: todayInTimeZone(),
          tipoEvento: 'seguimiento_creado',
          origen: 'CRM',
          origenId: String(interaccion.idInteraccion),
          descripcion: `Se creó el seguimiento #${seguimiento.idSeguimientoCrm} (estado inicial: pendiente) para la interacción #${interaccion.idInteraccion}: ${seguimiento.accionRequerida}`,
        },
        manager,
      );

      return { seguimiento, interaccion };
    });

    await this.publishSeguimientoCreado(result.seguimiento, result.interaccion);

    return result.seguimiento;
  }

  /** Lista seguimientos con filtros por interacción, cliente, estado y fecha. */
  async findAll(query: ListSeguimientosQueryDto = {}): Promise<Seguimiento[]> {
    if (query.desde && query.hasta && query.desde > query.hasta) {
      throw new BadRequestException(
        'El parámetro "desde" no puede ser posterior a "hasta"',
      );
    }

    const qb = this.seguimientosRepository
      .createQueryBuilder('s')
      .leftJoinAndSelect('s.interaccion', 'i')
      .orderBy('s.fechaProgramada', 'ASC')
      .addOrderBy('s.idSeguimientoCrm', 'ASC');

    if (query.idInteraccion) {
      qb.andWhere('s.idInteraccion = :idInteraccion', {
        idInteraccion: query.idInteraccion,
      });
    }
    if (query.idCliente) {
      qb.andWhere('i.idCliente = :idCliente', {
        idCliente: query.idCliente,
      });
    }
    if (query.idEstado) {
      qb.andWhere('s.idEstado = :idEstado', { idEstado: query.idEstado });
    }
    if (query.desde) {
      qb.andWhere('s.fechaProgramada >= :desde', { desde: query.desde });
    }
    if (query.hasta) {
      qb.andWhere('s.fechaProgramada <= :hasta', { hasta: query.hasta });
    }

    return qb.getMany();
  }

  /** Historial de estados del seguimiento (tarea 2C.2). */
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
    return this.seguimientosRepository.query(
      `SELECT h.id_hist AS "idHist",
              h.id_estado_anterior AS "idEstadoAnterior",
              ea.codigo AS "estadoAnterior",
              h.id_estado_nuevo AS "idEstadoNuevo",
              en.codigo AS "estadoNuevo",
              h.fecha,
              h.responsable
         FROM crm.seguimiento_estado_hist h
         LEFT JOIN crm.estado_seguimiento ea
           ON ea.id_estado = h.id_estado_anterior
         JOIN crm.estado_seguimiento en
           ON en.id_estado = h.id_estado_nuevo
        WHERE h.id_seguimiento = $1
        ORDER BY h.fecha ASC, h.id_hist ASC`,
      [id],
    );
  }

  async findOne(id: number): Promise<Seguimiento> {
    const seguimiento = await this.seguimientosRepository.findOne({
      where: { idSeguimientoCrm: id },
      relations: ['interaccion'],
    });

    if (!seguimiento) {
      throw new NotFoundException(`Seguimiento ${id} no encontrado`);
    }

    return seguimiento;
  }

  /**
   * Cambia el estado solo si es distinto al actual.
   * Así se evita duplicar historial por reintentos idempotentes del cliente.
   */
  async updateEstado(
    id: number,
    dto: UpdateSeguimientoEstadoDto,
    responsable = 'Sistema',
  ): Promise<Seguimiento> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Seguimiento);
      const seguimiento = await repository.findOne({
        where: { idSeguimientoCrm: id },
        relations: ['interaccion'],
      });

      if (!seguimiento) {
        throw new NotFoundException(`Seguimiento ${id} no encontrado`);
      }

      // Los estados terminales no admiten cambios posteriores.
      const [estadoActual] = await manager.query<{
        codigo: string;
        es_terminal: boolean;
      }[]>(
        `SELECT codigo, es_terminal FROM crm.estado_seguimiento WHERE id_estado = $1`,
        [seguimiento.idEstado],
      );
      if (
        estadoActual?.es_terminal &&
        seguimiento.idEstado !== dto.idEstado
      ) {
        throw new BadRequestException(
          `El seguimiento ya está ${estadoActual.codigo}: no admite más cambios`,
        );
      }

      if (seguimiento.idEstado === dto.idEstado) {
        return seguimiento;
      }

      const estadoAnterior = seguimiento.idEstado;
      seguimiento.idEstado = dto.idEstado;
      if (dto.idResultado != null) {
        seguimiento.idResultado = dto.idResultado;
      }
      const saved = await repository.save(seguimiento);

      const estadoNuevo = await manager
        .getRepository(EstadoSeguimiento)
        .findOneBy({ idEstado: dto.idEstado });

      // Al entrar en proceso, la interacción de origen pasa a "en gestión".
      if (estadoNuevo?.codigo === 'en_proceso' && seguimiento.interaccion) {
        await this.moverInteraccionAEnGestion(manager, seguimiento.interaccion);
      }

      // 2A.2: completar con resultado encadena la siguiente regla.
      if (
        estadoNuevo?.codigo === 'completado' &&
        dto.idResultado != null &&
        seguimiento.interaccion
      ) {
        await this.reglasSeguimiento.aplicar(manager, {
          idTipo: seguimiento.interaccion.idTipo,
          idResultado: dto.idResultado,
          idInteraccion: seguimiento.idInteraccion,
          idCliente: seguimiento.interaccion.idCliente,
          idEmpleado: seguimiento.interaccion.idEmpleado,
          fecha: todayInTimeZone(),
        });
      }

      await manager.getRepository(SeguimientoEstadoHist).save({
        idSeguimiento: id,
        idEstadoAnterior: estadoAnterior,
        idEstadoNuevo: dto.idEstado,
        responsable,
      });

      await this.historialService.registrar(
        {
          idCliente: seguimiento.interaccion.idCliente,
          fecha: todayInTimeZone(),
          tipoEvento: 'seguimiento_actualizado',
          origen: 'CRM',
          origenId: String(seguimiento.idInteraccion),
          descripcion: `El seguimiento #${id} cambió del estado ${estadoAnterior} al estado ${dto.idEstado}`,
        },
        manager,
      );

      return saved;
    });
  }

  /**
   * Pasa la interacción de origen a "en gestión" cuando recibe un seguimiento.
   * Se limita a registrada/asignada y escribe el historial de estado.
   */
  private async moverInteraccionAEnGestion(
    manager: EntityManager,
    interaccion: Interaccion,
  ): Promise<void> {
    const estados = await manager.query<{ id_estado: number; codigo: string }[]>(
      `SELECT id_estado, codigo
         FROM crm.estado_interaccion
        WHERE codigo IN ('registrada', 'asignada', 'en_gestion')`,
    );
    const porCodigo = new Map(
      estados.map((fila) => [fila.codigo, Number(fila.id_estado)]),
    );
    const actualCodigo =
      estados.find((fila) => Number(fila.id_estado) === interaccion.idEstado)
        ?.codigo ?? '';
    if (actualCodigo === 'en_gestion' || actualCodigo === 'cerrada') return;
    if (!['registrada', 'asignada'].includes(actualCodigo)) return;

    const idNuevo = porCodigo.get('en_gestion');
    if (idNuevo == null) return;
    const idAnterior = interaccion.idEstado;
    await manager
      .getRepository(Interaccion)
      .update(interaccion.idInteraccion, { idEstado: idNuevo });
    await manager.query(
      `INSERT INTO crm.interaccion_estado_hist
         (id_interaccion, id_estado_anterior, id_estado_nuevo, responsable)
       VALUES ($1, $2, $3, $4)`,
      [interaccion.idInteraccion, idAnterior, idNuevo, 'Sistema'],
    );
  }

  /**
   * Publica el evento después del commit.
   * Un fallo de entrega se registra pero no revierte el seguimiento ya guardado.
   */
  private async publishSeguimientoCreado(    seguimiento: Seguimiento,
    interaccion: Interaccion,
  ): Promise<void> {
    const event = buildSeguimientoCreadoEvent(seguimiento, interaccion);

    try {
      await this.eventPublisher.publish(event, 'facturacion');
    } catch (error) {
      // La transacción ya está confirmada: el negocio sigue aunque el webhook falle.
      this.logger.error(
        `No se pudo publicar seguimiento.creado para #${seguimiento.idSeguimientoCrm}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}

/** Contrato outbound: solo IDs, fecha, acción y estado; sin datos personales. */
export function buildSeguimientoCreadoEvent(
  seguimiento: Seguimiento,
  interaccion: Interaccion,
): EventEnvelope {
  return {
    id: randomUUID(),
    source: 'crm',
    type: 'seguimiento.creado',
    occurredAt: new Date().toISOString(),
    version: '1.0',
    payload: {
      idSeguimientoCrm: seguimiento.idSeguimientoCrm,
      idInteraccion: seguimiento.idInteraccion,
      idCliente: interaccion.idCliente,
      idEmpleado: interaccion.idEmpleado,
      fechaProgramada: seguimiento.fechaProgramada,
      accionRequerida: seguimiento.accionRequerida,
      idEstado: seguimiento.idEstado,
    },
  };
}
