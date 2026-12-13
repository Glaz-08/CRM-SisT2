import { Injectable, Logger } from '@nestjs/common';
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
}

export interface FichaCliente {
  cliente: ClienteMaestro;
  pedidos: PedidoAgrupado[];
  guiasSinPedido: LogisticaGuiaTracking[];
  carritos: EcomCarrito[];
  reclamos: PostventaReclamo[];
  reembolsos: PostventaReembolso[];
  cobros: CobroEcommerce[];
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
  ) {}

  async getFicha(idCliente: number): Promise<FichaCliente> {
    const cliente = await this.maestros.findClienteById(idCliente);

    const [pedidos, carritos, reclamos, reembolsos, cobros, tracking] =
      await Promise.all([
        this.ecommerce.findPedidosByCliente(idCliente),
        this.ecommerce.findCarritosByCliente(idCliente),
        this.postventa.findReclamosByCliente(idCliente),
        this.postventa.findReembolsosByCliente(idCliente),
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
      ]);

    const agrupacion = agruparPorPedido(pedidos, tracking.guias);

    const resumen: ResumenFicha = {
      totalPedidos: pedidos.length,
      totalGastado: pedidos.reduce(
        (suma, pedido) => suma + pedido.montoTotal,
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
    };

    return {
      cliente,
      pedidos: agrupacion.pedidos,
      guiasSinPedido: agrupacion.guiasSinPedido,
      carritos,
      reclamos,
      reembolsos,
      cobros,
      resumen,
    };
  }
}
