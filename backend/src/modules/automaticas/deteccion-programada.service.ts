import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { todayInTimeZone } from '../../common/validation/date-only.validator';
import { MaestrosService } from '../clientes/maestros.service';
import { EcommerceReadAdapter } from '../lectura/ecommerce-read.adapter';
import { PostventaReadAdapter } from '../lectura/postventa-read.adapter';
import { LogisticaService } from '../logistica/logistica.service';
import {
  DatosInteraccionAutomatica,
  InteraccionesAutomaticasService,
} from './interacciones-automaticas.service';

export type ResumenDeteccion = Record<
  | 'entrega'
  | 'entrega_fallida'
  | 'pago_pendiente'
  | 'pedido_cancelado'
  | 'carrito_abandonado'
  | 'reclamo_cerrado',
  number
>;

function restarDias(dias: number): string {
  const fecha = new Date(`${todayInTimeZone()}T00:00:00.000Z`);
  fecha.setUTCDate(fecha.getUTCDate() - dias);
  return fecha.toISOString().slice(0, 10);
}

/**
 * 2B.1: tarea periódica que usa los adaptadores de lectura y el tracking para
 * crear interacciones automáticas de la Familia A.
 */
@Injectable()
export class DeteccionProgramadaService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(DeteccionProgramadaService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly dataSource: DataSource,
    private readonly ecommerce: EcommerceReadAdapter,
    private readonly postventa: PostventaReadAdapter,
    private readonly logistica: LogisticaService,
    private readonly maestros: MaestrosService,
    private readonly automaticas: InteraccionesAutomaticasService,
  ) {}

  onApplicationBootstrap(): void {
    if (process.env.NODE_ENV === 'test') return;
    const intervalo = Number(
      process.env.AUTOMATICAS_INTERVAL_MS ?? 15 * 60 * 1000,
    );
    if (Number.isFinite(intervalo) && intervalo > 0) {
      this.timer = setInterval(() => {
        void this.detectar().catch((error: unknown) => {
          this.logger.error(
            `Detección automática falló: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        });
      }, intervalo);
      this.timer.unref?.();
    }
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async detectar(): Promise<ResumenDeteccion> {
    const resumen: ResumenDeteccion = {
      entrega: 0,
      entrega_fallida: 0,
      pago_pendiente: 0,
      pedido_cancelado: 0,
      carrito_abandonado: 0,
      reclamo_cerrado: 0,
    };

    await this.detectarGuias(resumen);
    await this.detectarPedidos(resumen);
    await this.detectarCarritos(resumen);
    await this.detectarReclamos(resumen);

    return resumen;
  }

  private async detectarGuias(resumen: ResumenDeteccion): Promise<void> {
    const tracking = await this.logistica.getTracking({});
    if (!tracking.disponible) return;

    for (const guia of tracking.guias) {
      const estado = guia.estadoActual.trim().toUpperCase();
      const tipo =
        estado.includes('ENTREGADO') && guia.idPedido
          ? 'entrega'
          : estado.includes('FALLIDA')
            ? 'entrega_fallida'
            : null;
      if (!tipo) continue;

      const idCliente = await this.clientePorRut(guia.clienteRut);
      if (idCliente == null) continue;

      const creada = await this.crear({
        tipo,
        idCliente,
        clave: `auto:guia:${guia.idGuia}:${tipo}`,
        origenTipo: 'guia',
        origenId: guia.idGuia,
        idPedido: guia.idPedido,
        detalle:
          tipo === 'entrega'
            ? `Guía ${guia.numSeguimiento ?? guia.idGuia} entregada (pedido ${guia.idPedido})`
            : `Guía ${guia.numSeguimiento ?? guia.idGuia} con entrega fallida`,
      });
      if (creada) resumen[tipo] += 1;
    }
  }

  private async detectarPedidos(resumen: ResumenDeteccion): Promise<void> {
    const pedidos = await this.ecommerce.findPedidosRecientes(restarDias(30));
    const limitePago = restarDias(2);

    for (const pedido of pedidos) {
      let tipo: 'pago_pendiente' | 'pedido_cancelado' | null = null;
      if (
        pedido.estadoNormalizado === 'pendiente' &&
        pedido.fechaPedido <= limitePago
      ) {
        tipo = 'pago_pendiente';
      } else if (pedido.estadoNormalizado === 'cancelada') {
        tipo = 'pedido_cancelado';
      }
      if (!tipo) continue;

      const creada = await this.crear({
        tipo,
        idCliente: pedido.idCliente,
        clave: `auto:pedido:${pedido.idPedido}:${tipo}`,
        origenTipo: 'pedido',
        origenId: String(pedido.idPedido),
        idPedido: String(pedido.idPedido),
        detalle:
          tipo === 'pago_pendiente'
            ? `Pedido #${pedido.idPedido} sigue pendiente de pago`
            : `Pedido #${pedido.idPedido} fue cancelado`,
      });
      if (creada) resumen[tipo] += 1;
    }
  }

  private async detectarCarritos(resumen: ResumenDeteccion): Promise<void> {
    const carritos = await this.ecommerce.findCarritosAbandonados(
      restarDias(1),
    );

    for (const carrito of carritos) {
      const creada = await this.crear({
        tipo: 'carrito_abandonado',
        idCliente: carrito.idCliente,
        clave: `auto:carrito:${carrito.idCarrito}`,
        origenTipo: null,
        origenId: null,
        detalle: `Carrito #${carrito.idCarrito} con ${carrito.lineas} línea(s) sin compra`,
      });
      if (creada) resumen.carrito_abandonado += 1;
    }
  }

  private async detectarReclamos(resumen: ResumenDeteccion): Promise<void> {
    const reclamos = await this.postventa.findReclamosCerrados();

    for (const reclamo of reclamos) {
      const creada = await this.crear({
        tipo: 'reclamo_cerrado',
        idCliente: reclamo.idCliente,
        clave: `auto:reclamo:${reclamo.idReclamo}`,
        origenTipo: 'reclamo',
        origenId: String(reclamo.idReclamo),
        detalle: `Reclamo #${reclamo.idReclamo} cerrado en Postventa`,
      });
      if (creada) resumen.reclamo_cerrado += 1;
    }
  }

  private async clientePorRut(rut: string | null): Promise<number | null> {
    if (!rut) return null;
    try {
      const cliente = await this.maestros.findClienteByRut(rut);
      return cliente.idCliente;
    } catch {
      return null;
    }
  }

  private async crear(datos: DatosInteraccionAutomatica) {
    try {
      return await this.dataSource.transaction((manager) =>
        this.automaticas.registrar(manager, datos),
      );
    } catch (error) {
      this.logger.warn(
        `No se pudo registrar "${datos.tipo}" (${datos.clave}): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }
}
