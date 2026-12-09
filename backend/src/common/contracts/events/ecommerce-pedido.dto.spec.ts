import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EcommercePedidoDto } from './ecommerce-pedido.dto';

/** Mismas opciones que el ValidationPipe global de main.ts. */
const opciones = { whitelist: true, forbidNonWhitelisted: true };

/** Payload tal como lo arma LesGo-ECommerce (services/orderService.js). */
const pedidoEcommerce = {
  version: 1,
  id_pedido: 8,
  cliente: {
    id_cliente: 1,
    nombre: 'Cliente Demo',
    email: 'cliente@demo.cl',
    rut: '11.111.111-1',
  },
  rut_contacto: '11.111.111-1',
  envio: {
    direccion_entrega: 'Avenida Siempre Viva 742',
    comuna_entrega: 'Santiago',
    ciudad_entrega: 'Santiago',
    telefono_contacto: '+56912345678',
  },
  metodo_pago: 'transferencia',
  monto_total: 89990,
  estado: 'Pendiente',
  items: [{ id_producto: 12, cantidad: 1, precio_unitario: 89990 }],
  productos: [
    { id_producto: 12, nombre: 'Set', codigo: '60130', imagen: null },
  ],
};

describe('EcommercePedidoDto', () => {
  it('acepta el pedido que envía E-Commerce, incluido rut_contacto', async () => {
    const errors = await validate(
      plainToInstance(EcommercePedidoDto, pedidoEcommerce),
      opciones,
    );

    expect(errors).toHaveLength(0);
  });

  it('acepta el pedido sin rut_contacto', async () => {
    const sinRut: Partial<typeof pedidoEcommerce> = { ...pedidoEcommerce };
    delete sinRut.rut_contacto;
    const errors = await validate(
      plainToInstance(EcommercePedidoDto, sinRut),
      opciones,
    );

    expect(errors).toHaveLength(0);
  });

  it('sigue rechazando campos que el contrato no declara', async () => {
    const errors = await validate(
      plainToInstance(EcommercePedidoDto, { ...pedidoEcommerce, extra: 1 }),
      opciones,
    );

    expect(errors.map((error) => error.property)).toContain('extra');
  });
});
