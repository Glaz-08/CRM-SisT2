import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MaestroNoDisponibleError } from '../../common/ports/maestro.port';

export interface CobroEcommerce {
  idCobro: number;
  idSolicitud: number;
  idVenta: number;
  idPedido: number;
  idCliente: number;
  metodoPago: string;
  referenciaTransaccion: string;
  fechaConfirmacion: string;
}

/** Lectura de solo lectura de `finanzas.cobro_ecommerce`. */
@Injectable()
export class FinanzasReadAdapter {
  private readonly logger = new Logger(FinanzasReadAdapter.name);

  constructor(private readonly dataSource: DataSource) {}

  async findCobrosByCliente(idCliente: number): Promise<CobroEcommerce[]> {
    return this.buscar('id_cliente', idCliente);
  }

  async findCobrosByPedido(idPedido: number): Promise<CobroEcommerce[]> {
    return this.buscar('id_pedido', idPedido);
  }

  private async buscar(
    columna: 'id_cliente' | 'id_pedido',
    valor: number,
  ): Promise<CobroEcommerce[]> {
    let filas: Record<string, unknown>[];
    try {
      filas = await this.dataSource.query<Record<string, unknown>[]>(
        `SELECT id_cobro, id_solicitud, id_venta, id_pedido, id_cliente,
                metodo_pago, referencia_transaccion, fecha_confirmacion
           FROM finanzas.cobro_ecommerce
          WHERE ${columna} = $1
          ORDER BY fecha_confirmacion DESC, id_cobro DESC`,
        [valor],
      );
    } catch (error) {
      this.logger.warn(
        `No se pudo leer finanzas.cobro_ecommerce: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new MaestroNoDisponibleError(
        'No se pudo leer los cobros de Finanzas',
      );
    }

    return filas.map((fila) => ({
      idCobro: Number(fila.id_cobro),
      idSolicitud: Number(fila.id_solicitud),
      idVenta: Number(fila.id_venta),
      idPedido: Number(fila.id_pedido),
      idCliente: Number(fila.id_cliente),
      metodoPago: String(fila.metodo_pago ?? ''),
      referenciaTransaccion: String(fila.referencia_transaccion ?? ''),
      fechaConfirmacion: String(fila.fecha_confirmacion),
    }));
  }
}
