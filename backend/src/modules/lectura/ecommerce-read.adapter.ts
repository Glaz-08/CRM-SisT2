import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MaestroNoDisponibleError } from '../../common/ports/maestro.port';
import { fechaSolo } from '../../common/validation/date-only.validator';

export type EstadoPedidoEcom =
  | 'recibida'
  | 'pendiente'
  | 'pagada'
  | 'enviada'
  | 'entregada'
  | 'cancelada'
  | 'desconocido';

export interface EcomPedido {
  idPedido: number;
  idCliente: number;
  fechaPedido: string;
  montoTotal: number;
  estado: string;
  estadoNormalizado: EstadoPedidoEcom;
  direccionEntrega: string | null;
  comunaEntrega: string | null;
  metodoPago: string | null;
}

export interface EcomDetallePedido {
  idDetallePed: number;
  idPedido: number;
  idProducto: number;
  cantidad: number;
  precioUnitario: number;
}

export interface ResumenComprasCliente {
  idCliente: number;
  pedidos: number;
  unidades: number;
  gastoTotal: number;
  primeraCompra: string | null;
  ultimaCompra: string | null;
}

export interface ProductoMasComprado {
  idProducto: number;
  /** Nombre del set en `inventario.inv_producto`; null si no hay catálogo. */
  nombreProducto: string | null;
  sku: string | null;
  unidades: number;
}

export interface EcomCarrito {
  idCarrito: number;
  idCliente: number;
  fechaCreacion: string;
  lineas: number;
  unidades: number;
}

/** Normaliza los estados de E-Commerce (`Pagada`, `pagada`, etc.) a un código único. */
export function normalizarEstadoPedido(estado: string): EstadoPedidoEcom {
  const limpio = estado
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (
    ['recibido', 'pagado', 'enviado', 'entregado', 'cancelado'].includes(limpio)
  ) {
    return `${limpio.slice(0, -1)}a` as EstadoPedidoEcom;
  }
  if (
    ['recibida', 'pendiente', 'pagada', 'enviada', 'entregada', 'cancelada'].includes(
      limpio,
    )
  ) {
    return limpio as EstadoPedidoEcom;
  }
  return 'desconocido';
}

/**
 * Lectura de solo lectura de `ecommerce_ventas`.
 * Nunca escribe: la dueña de esas tablas es E-Commerce.
 */
@Injectable()
export class EcommerceReadAdapter {
  private readonly logger = new Logger(EcommerceReadAdapter.name);

  constructor(private readonly dataSource: DataSource) {}

  async findPedidosByCliente(idCliente: number): Promise<EcomPedido[]> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT id_pedido, id_cliente, fecha_pedido, monto_total, estado,
              direccion_entrega, comuna_entrega, metodo_pago
         FROM ecommerce_ventas.ecom_pedido
        WHERE id_cliente = $1
        ORDER BY fecha_pedido DESC, id_pedido DESC`,
      [idCliente],
    );

    return filas.map((fila) => this.mapearPedido(fila));
  }

  private mapearPedido(fila: Record<string, unknown>): EcomPedido {
    return {
      idPedido: Number(fila.id_pedido),
      idCliente: Number(fila.id_cliente),
      fechaPedido: fechaSolo(fila.fecha_pedido) ?? '',
      montoTotal: Number(fila.monto_total),
      estado: String(fila.estado ?? ''),
      estadoNormalizado: normalizarEstadoPedido(String(fila.estado ?? '')),
      direccionEntrega: fila.direccion_entrega
        ? String(fila.direccion_entrega)
        : null,
      comunaEntrega: fila.comuna_entrega ? String(fila.comuna_entrega) : null,
      metodoPago: fila.metodo_pago ? String(fila.metodo_pago) : null,
    };
  }

  /** Pedidos de todos los clientes desde una fecha (detección automática 2B.1). */
  async findPedidosRecientes(desde: string): Promise<EcomPedido[]> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT id_pedido, id_cliente, fecha_pedido, monto_total, estado,
              direccion_entrega, comuna_entrega, metodo_pago
         FROM ecommerce_ventas.ecom_pedido
        WHERE fecha_pedido >= $1
        ORDER BY fecha_pedido DESC, id_pedido DESC`,
      [desde],
    );
    return filas.map((fila) => this.mapearPedido(fila));
  }

  /** Carritos con líneas creados antes de `antesDe` (detección 2B.1). */
  async findCarritosAbandonados(antesDe: string): Promise<EcomCarrito[]> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT c.id_carrito, c.id_cliente, c.fecha_creacion,
              COUNT(d.id_detalle_car)::int AS lineas,
              COALESCE(SUM(d.cantidad), 0)::int AS unidades
         FROM ecommerce_ventas.ecom_carrito c
         JOIN ecommerce_ventas.ecom_detalle_carrito d
           ON d.id_carrito = c.id_carrito
        WHERE c.fecha_creacion < $1
        GROUP BY c.id_carrito, c.id_cliente, c.fecha_creacion
        HAVING COUNT(d.id_detalle_car) > 0
        ORDER BY c.fecha_creacion ASC`,
      [antesDe],
    );
    return filas.map((fila) => ({
      idCarrito: Number(fila.id_carrito),
      idCliente: Number(fila.id_cliente),
      fechaCreacion: String(fila.fecha_creacion),
      lineas: Number(fila.lineas),
      unidades: Number(fila.unidades),
    }));
  }

  /**
   * Totales por cliente para segmentación (tarea 2D.2), solo con pedidos
   * completados de los últimos 365 días: cancelados/pendientes e historial
   * antiguo distorsionan ticket, volumen, frecuencia y los percentiles.
   */
  async findResumenComprasPorCliente(): Promise<ResumenComprasCliente[]> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT p.id_cliente,
              count(*)::int AS pedidos,
              COALESCE(sum(d.unidades), 0)::int AS unidades,
              COALESCE(sum(p.monto_total), 0)::float8 AS gasto,
              MIN(p.fecha_pedido) AS primera,
              MAX(p.fecha_pedido) AS ultima
         FROM ecommerce_ventas.ecom_pedido p
         LEFT JOIN (
           SELECT id_pedido, sum(cantidad)::int AS unidades
             FROM ecommerce_ventas.ecom_detalle_pedido
            GROUP BY id_pedido
         ) d ON d.id_pedido = p.id_pedido
        WHERE lower(p.estado) IN ('pagada', 'enviada', 'entregada')
          AND p.fecha_pedido >= (now() AT TIME ZONE 'America/Santiago')::date - 365
        GROUP BY p.id_cliente`,
    );

    return filas.map((fila) => ({
      idCliente: Number(fila.id_cliente),
      pedidos: Number(fila.pedidos),
      unidades: Number(fila.unidades),
      gastoTotal: Number(fila.gasto),
      primeraCompra: fechaSolo(fila.primera),
      ultimaCompra: fechaSolo(fila.ultima),
    }));
  }

  /** Productos más comprados para el cliente promedio (2D.5), mismo criterio de completados/365 días. */
  async findProductosMasComprados(limite = 5): Promise<ProductoMasComprado[]> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT d.id_producto,
              p.nombre_set AS nombre_producto,
              p.sku,
              sum(d.cantidad)::int AS unidades
         FROM ecommerce_ventas.ecom_detalle_pedido d
         JOIN ecommerce_ventas.ecom_pedido ped ON ped.id_pedido = d.id_pedido
         LEFT JOIN inventario.inv_producto p ON p.id_producto = d.id_producto
        WHERE lower(ped.estado) IN ('pagada', 'enviada', 'entregada')
          AND ped.fecha_pedido >= (now() AT TIME ZONE 'America/Santiago')::date - 365
        GROUP BY d.id_producto, p.nombre_set, p.sku
        ORDER BY unidades DESC, d.id_producto ASC
        LIMIT $1`,
      [limite],
    );

    return filas.map((fila) => ({
      idProducto: Number(fila.id_producto),
      nombreProducto: fila.nombre_producto == null ? null : String(fila.nombre_producto),
      sku: fila.sku == null ? null : String(fila.sku),
      unidades: Number(fila.unidades),
    }));
  }

  async findDetalleByPedido(idPedido: number): Promise<EcomDetallePedido[]> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT id_detalle_ped, id_pedido, id_producto, cantidad, precio_unitario
         FROM ecommerce_ventas.ecom_detalle_pedido
        WHERE id_pedido = $1
        ORDER BY id_detalle_ped`,
      [idPedido],
    );

    return filas.map((fila) => ({
      idDetallePed: Number(fila.id_detalle_ped),
      idPedido: Number(fila.id_pedido),
      idProducto: Number(fila.id_producto),
      cantidad: Number(fila.cantidad),
      precioUnitario: Number(fila.precio_unitario),
    }));
  }

  async findCarritosByCliente(idCliente: number): Promise<EcomCarrito[]> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT c.id_carrito, c.id_cliente, c.fecha_creacion,
              COUNT(d.id_detalle_car)::int AS lineas,
              COALESCE(SUM(d.cantidad), 0)::int AS unidades
         FROM ecommerce_ventas.ecom_carrito c
         LEFT JOIN ecommerce_ventas.ecom_detalle_carrito d
           ON d.id_carrito = c.id_carrito
        WHERE c.id_cliente = $1
        GROUP BY c.id_carrito, c.id_cliente, c.fecha_creacion
        ORDER BY c.fecha_creacion DESC, c.id_carrito DESC`,
      [idCliente],
    );

    return filas.map((fila) => ({
      idCarrito: Number(fila.id_carrito),
      idCliente: Number(fila.id_cliente),
      fechaCreacion: String(fila.fecha_creacion),
      lineas: Number(fila.lineas),
      unidades: Number(fila.unidades),
    }));
  }

  private async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    try {
      return await this.dataSource.query<T[]>(sql, params);
    } catch (error) {
      this.logger.warn(
        `No se pudo leer ecommerce_ventas: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new MaestroNoDisponibleError(
        'No se pudo leer los datos de E-Commerce',
      );
    }
  }
}
