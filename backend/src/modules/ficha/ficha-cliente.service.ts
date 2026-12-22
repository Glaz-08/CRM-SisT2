import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { LogisticaGuiaTracking } from '../../common/ports/logistica.port';
import type { ClienteMaestro } from '../../common/ports/maestro.port';
import { MaestrosService } from '../clientes/maestros.service';
import {
  EcommerceReadAdapter,
  type EcomCarrito,
} from '../lectura/ecommerce-read.adapter';
import {
  FinanzasReadAdapter,
  type CobroEcommerce,
} from '../lectura/finanzas-read.adapter';
import {
  agruparPorPedido,
  type PedidoAgrupado,
} from '../lectura/pedido-agrupador';
import {
  PostventaReadAdapter,
  type PostventaCambio,
  type PostventaDevolucion,
  type PostventaReclamo,
  type PostventaReembolso,
} from '../lectura/postventa-read.adapter';
import { LogisticaService } from '../logistica/logistica.service';

export interface ResumenFicha {
  totalPedidos: number;
  totalGastado: number;
  reclamosAbiertos: number;
  totalReembolsado: number;
  cobrosRegistrados: number;
  carritosAbiertos: number;
  totalDevuelto: number;
  totalCambios: number;
}

export type TipoEvento360 =
  | 'compra'
  | 'envio'
  | 'reclamo'
  | 'cambio'
  | 'devolucion'
  | 'reembolso'
  | 'cobro'
  | 'interaccion'
  | 'seguimiento';

export interface Evento360 {
  fecha: string | null;
  tipo: TipoEvento360;
  origen: 'CRM' | 'E-Commerce' | 'Postventa' | 'Logística' | 'Finanzas';
  estado: string;
  detalle: string;
  idOrigen: string;
}

export interface FichaInteraccion {
  idInteraccion: number;
  fecha: string;
  estado: string;
  tipo: string;
  detalle: string;
  idEmpleadoAsignado: number | null;
}

export interface FichaSeguimiento {
  idSeguimientoCrm: number;
  idInteraccion: number;
  fechaProgramada: string;
  accionRequerida: string;
  estado: string;
  idEmpleadoAsignado: number | null;
}

export interface FichaCliente {
  cliente: ClienteMaestro;
  pedidos: PedidoAgrupado[];
  guiasSinPedido: LogisticaGuiaTracking[];
  carritos: EcomCarrito[];
  reclamos: PostventaReclamo[];
  reembolsos: PostventaReembolso[];
  devoluciones: PostventaDevolucion[];
  cambios: PostventaCambio[];
  cobros: CobroEcommerce[];
  interacciones: FichaInteraccion[];
  seguimientos: FichaSeguimiento[];
  historial: Evento360[];
  resumen: ResumenFicha;
}

/** Tarea 2C.3: vista 360° de solo lectura compuesta con los adaptadores. */
@Injectable()
export class FichaClienteService {
  private readonly logger = new Logger(FichaClienteService.name);

  constructor(
    private readonly maestros: MaestrosService,
    private readonly ecommerce: EcommerceReadAdapter,
    private readonly postventa: PostventaReadAdapter,
    private readonly finanzas: FinanzasReadAdapter,
    private readonly logistica: LogisticaService,
    private readonly dataSource: DataSource,
  ) {}

  async getFicha(idCliente: number): Promise<FichaCliente> {
    const cliente = await this.maestros.findClienteById(idCliente);

    const [
      pedidos,
      carritos,
      reclamos,
      reembolsos,
      devoluciones,
      cambios,
      cobros,
      tracking,
      interacciones,
      seguimientos,
    ] = await Promise.all([
      this.ecommerce.findPedidosByCliente(idCliente),
      this.ecommerce.findCarritosByCliente(idCliente),
      this.postventa.findReclamosByCliente(idCliente),
      this.postventa.findReembolsosByCliente(idCliente),
      this.postventa.findDevolucionesByCliente(idCliente),
      this.postventa.findCambiosByCliente(idCliente),
      this.finanzas.findCobrosByCliente(idCliente),
      this.logistica
        .getTracking({ idCliente })
        .catch((error: unknown) => {
          this.logger.warn(
            `Tracking no disponible para la ficha: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
          return { disponible: false, guias: [] as LogisticaGuiaTracking[] };
        }),
      this.findInteracciones(idCliente),
      this.findSeguimientos(idCliente),
    ]);

    const agrupacion = agruparPorPedido(pedidos, tracking.guias);

    const resumen: ResumenFicha = {
      totalPedidos: pedidos.length,
      // Solo pedidos completados: cancelados y pendientes no son gasto real.
      totalGastado: pedidos.reduce(
        (suma, pedido) =>
          ['pagada', 'enviada', 'entregada'].includes(pedido.estadoNormalizado)
            ? suma + pedido.montoTotal
            : suma,
        0,
      ),
      reclamosAbiertos: reclamos.filter(
        (reclamo) =>
          reclamo.estadoNormalizado !== 'cerrado' &&
          reclamo.estadoNormalizado !== 'rechazado',
      ).length,
      totalReembolsado: reembolsos.reduce(
        (suma, reembolso) => suma + reembolso.montoReembolsado,
        0,
      ),
      cobrosRegistrados: cobros.length,
      carritosAbiertos: carritos.filter((carrito) => carrito.lineas > 0).length,
      totalDevuelto: devoluciones.reduce((s, d) => s + d.cantidad, 0),
      totalCambios: cambios.length,
    };

    return {
      cliente,
      pedidos: agrupacion.pedidos,
      guiasSinPedido: agrupacion.guiasSinPedido,
      carritos,
      reclamos,
      reembolsos,
      devoluciones,
      cambios,
      cobros,
      interacciones,
      seguimientos,
      historial: this.consolidarHistorial({
        pedidos: agrupacion.pedidos,
        guiasSinPedido: agrupacion.guiasSinPedido,
        reclamos,
        reembolsos,
        devoluciones,
        cambios,
        cobros,
        interacciones,
        seguimientos,
      }),
      resumen,
    };
  }

  private async findInteracciones(
    idCliente: number,
  ): Promise<FichaInteraccion[]> {
    const filas = await this.dataSource.query<
      {
        id_interaccion: number;
        fecha: string;
        estado: string;
        tipo: string;
        detalle: string;
        id_empleado_asignado: number | null;
      }[]
    >(
      `SELECT i.id_interaccion, i.fecha, ei.codigo AS estado, t.nombre AS tipo,
              i.detalle, i.id_empleado_asignado
         FROM crm.interaccion_crm i
         JOIN crm.estado_interaccion ei ON ei.id_estado = i.id_estado
         JOIN crm.tipo_interaccion t ON t.id_tipo = i.id_tipo
        WHERE i.id_cliente = $1
        ORDER BY i.fecha DESC, i.id_interaccion DESC`,
      [idCliente],
    );
    return filas.map((fila) => ({
      idInteraccion: Number(fila.id_interaccion),
      fecha: String(fila.fecha),
      estado: String(fila.estado),
      tipo: String(fila.tipo),
      detalle: String(fila.detalle),
      idEmpleadoAsignado:
        fila.id_empleado_asignado == null
          ? null
          : Number(fila.id_empleado_asignado),
    }));
  }

  private async findSeguimientos(
    idCliente: number,
  ): Promise<FichaSeguimiento[]> {
    const filas = await this.dataSource.query<
      {
        id_seguimiento_crm: number;
        id_interaccion: number;
        fecha_programada: string;
        accion_requerida: string;
        estado: string;
        id_empleado_asignado: number | null;
      }[]
    >(
      `SELECT s.id_seguimiento_crm, s.id_interaccion, s.fecha_programada,
              s.accion_requerida, es.codigo AS estado, s.id_empleado_asignado
         FROM crm.seguimiento_crm s
         JOIN crm.interaccion_crm i ON i.id_interaccion = s.id_interaccion
         JOIN crm.estado_seguimiento es ON es.id_estado = s.id_estado
        WHERE i.id_cliente = $1
        ORDER BY s.fecha_programada DESC, s.id_seguimiento_crm DESC`,
      [idCliente],
    );
    return filas.map((fila) => ({
      idSeguimientoCrm: Number(fila.id_seguimiento_crm),
      idInteraccion: Number(fila.id_interaccion),
      fechaProgramada: String(fila.fecha_programada),
      accionRequerida: String(fila.accion_requerida),
      estado: String(fila.estado),
      idEmpleadoAsignado:
        fila.id_empleado_asignado == null
          ? null
          : Number(fila.id_empleado_asignado),
    }));
  }

  /** Línea de tiempo única: junta todas las fuentes en orden cronológico. */
  private consolidarHistorial(datos: {
    pedidos: PedidoAgrupado[];
    guiasSinPedido: LogisticaGuiaTracking[];
    reclamos: PostventaReclamo[];
    reembolsos: PostventaReembolso[];
    devoluciones: PostventaDevolucion[];
    cambios: PostventaCambio[];
    cobros: CobroEcommerce[];
    interacciones: FichaInteraccion[];
    seguimientos: FichaSeguimiento[];
  }): Evento360[] {
    const eventos: Evento360[] = [];

    for (const grupo of datos.pedidos) {
      eventos.push({
        fecha: grupo.pedido?.fechaPedido ?? null,
        tipo: 'compra',
        origen: 'E-Commerce',
        estado: grupo.pedido?.estadoNormalizado ?? '',
        detalle: grupo.pedido
          ? `Pedido #${grupo.pedido.idPedido} · $${grupo.pedido.montoTotal}`
          : `Pedido #${grupo.idPedido}`,
        idOrigen: grupo.idPedido,
      });
      for (const guia of grupo.guias) {
        eventos.push({
          fecha: guia.fechaEmision,
          tipo: 'envio',
          origen: 'Logística',
          estado: guia.estadoActual,
          detalle: `Guía ${guia.numSeguimiento ?? guia.idGuia}`,
          idOrigen: guia.idGuia,
        });
      }
    }
    for (const guia of datos.guiasSinPedido) {
      eventos.push({
        fecha: guia.fechaEmision,
        tipo: 'envio',
        origen: 'Logística',
        estado: guia.estadoActual,
        detalle: `Guía ${guia.numSeguimiento ?? guia.idGuia}`,
        idOrigen: guia.idGuia,
      });
    }
    for (const reclamo of datos.reclamos) {
      eventos.push({
        fecha: null,
        tipo: 'reclamo',
        origen: 'Postventa',
        estado: reclamo.estadoNormalizado,
        detalle: reclamo.motivo,
        idOrigen: String(reclamo.idReclamo),
      });
    }
    for (const reembolso of datos.reembolsos) {
      eventos.push({
        fecha: reembolso.fechaSolicitud,
        tipo: 'reembolso',
        origen: 'Postventa',
        estado: reembolso.estado,
        detalle: `Reembolso #${reembolso.idReembolso} · $${reembolso.montoReembolsado}`,
        idOrigen: String(reembolso.idReembolso),
      });
    }
    for (const devolucion of datos.devoluciones) {
      eventos.push({
        fecha: devolucion.fechaDevolucion,
        tipo: 'devolucion',
        origen: 'Postventa',
        estado: devolucion.estadoReclamo,
        detalle: devolucion.motivo,
        idOrigen: String(devolucion.idDevolucion),
      });
    }
    for (const cambio of datos.cambios) {
      eventos.push({
        fecha: null,
        tipo: 'cambio',
        origen: 'Postventa',
        estado: cambio.estadoReclamo,
        detalle: cambio.justificacion,
        idOrigen: String(cambio.idCambio),
      });
    }
    for (const cobro of datos.cobros) {
      eventos.push({
        fecha: cobro.fechaConfirmacion,
        tipo: 'cobro',
        origen: 'Finanzas',
        estado: '',
        detalle: `Cobro #${cobro.idCobro}`,
        idOrigen: String(cobro.idCobro),
      });
    }
    for (const interaccion of datos.interacciones) {
      eventos.push({
        fecha: interaccion.fecha,
        tipo: 'interaccion',
        origen: 'CRM',
        estado: interaccion.estado,
        detalle: `${interaccion.tipo}: ${interaccion.detalle}`,
        idOrigen: String(interaccion.idInteraccion),
      });
    }
    for (const seguimiento of datos.seguimientos) {
      eventos.push({
        fecha: seguimiento.fechaProgramada,
        tipo: 'seguimiento',
        origen: 'CRM',
        estado: seguimiento.estado,
        detalle: seguimiento.accionRequerida,
        idOrigen: String(seguimiento.idSeguimientoCrm),
      });
    }

    const clave = (evento: Evento360): string => evento.fecha ?? '0000-00-00';
    return eventos.sort((a, b) => clave(b).localeCompare(clave(a)));
  }
}
