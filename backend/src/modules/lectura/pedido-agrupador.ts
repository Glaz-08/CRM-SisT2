import type { LogisticaGuiaTracking } from '../../common/ports/logistica.port';
import type { EcomPedido } from './ecommerce-read.adapter';

export interface PedidoAgrupado {
  /** `id_pedido` de E-Commerce como texto (Logística lo entrega así). */
  idPedido: string;
  pedido: EcomPedido | null;
  guias: LogisticaGuiaTracking[];
}

export interface AgrupacionPedidos {
  pedidos: PedidoAgrupado[];
  /** Guías de Logística sin `ot.id_pedido`: no se pueden asociar a una compra. */
  guiasSinPedido: LogisticaGuiaTracking[];
}

/**
 * Une pedidos de E-Commerce y guías de Logística por `id_pedido` para que un
 * pedido con varias guías no se muestre duplicado en el historial (tarea 1C.5).
 */
export function agruparPorPedido(
  pedidos: EcomPedido[],
  guias: LogisticaGuiaTracking[],
): AgrupacionPedidos {
  const porPedido = new Map<string, PedidoAgrupado>();
  const guiasSinPedido: LogisticaGuiaTracking[] = [];

  for (const pedido of pedidos) {
    const idPedido = String(pedido.idPedido);
    porPedido.set(idPedido, { idPedido, pedido, guias: [] });
  }

  for (const guia of guias) {
    if (!guia.idPedido) {
      guiasSinPedido.push(guia);
      continue;
    }
    const idPedido = String(guia.idPedido);
    let grupo = porPedido.get(idPedido);
    if (!grupo) {
      grupo = { idPedido, pedido: null, guias: [] };
      porPedido.set(idPedido, grupo);
    }
    if (!grupo.guias.some((actual) => actual.idGuia === guia.idGuia)) {
      grupo.guias.push(guia);
    }
  }

  return { pedidos: [...porPedido.values()], guiasSinPedido };
}
