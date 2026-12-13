import { BadRequestException, ConflictException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { verifyPassword } from '../../auth/cliente-credencial.util';
import { ClientesService } from './clientes.service';

const dto = {
  idTipoCliente: 1,
  rut: '33.333.333-3',
  nombre: 'Cliente Nuevo',
  email: 'Nuevo@Demo.cl',
  password: 'clave-segura',
};

function makeService(opciones: { rutRepetido?: boolean; emailRepetido?: boolean; tipoValido?: boolean } = {}) {
  let hashGuardado = '';
  const query = jest.fn((sql: string, params: unknown[]) => {
    if (sql.includes('FROM crm.tipo_cliente')) {
      return Promise.resolve(opciones.tipoValido === false ? [] : [{ id_tipo_cliente: 1 }]);
    }
    if (sql.includes('FROM master.cliente') && sql.includes('lower(rut)')) {
      return Promise.resolve(opciones.rutRepetido ? [{ id_cliente: 9 }] : []);
    }
    if (sql.includes('FROM crm.cliente_credencial')) {
      return Promise.resolve(opciones.emailRepetido ? [{ email: 'nuevo@demo.cl' }] : []);
    }
    if (sql.startsWith('INSERT INTO master.cliente')) {
      return Promise.resolve([
        {
          id_cliente: 5,
          rut: params[0],
          nombre: params[1],
          correo: params[2],
          fecha_registro: '2026-12-13',
        },
      ]);
    }
    if (sql.startsWith('INSERT INTO crm.cliente_credencial')) {
      hashGuardado = String(params[1]);
      return Promise.resolve([]);
    }
    return Promise.reject(new Error(`SQL no esperada: ${sql}`));
  });
  const dataSource = {
    transaction: jest.fn((callback: (m: { query: typeof query }) => unknown) =>
      Promise.resolve(callback({ query })),
    ),
  };
  return {
    service: new ClientesService(dataSource as unknown as DataSource),
    query,
    hash: () => hashGuardado,
  };
}

describe('ClientesService.create', () => {
  it('crea el cliente en master y la credencial con hash verificable', async () => {
    const { service, query, hash } = makeService();

    const creado = await service.create(dto);

    expect(creado).toMatchObject({
      idCliente: 5,
      rut: dto.rut,
      nombre: dto.nombre,
      email: 'nuevo@demo.cl',
      idTipoCliente: 1,
      fechaRegistro: '2026-12-13',
    });
    const insertCredencial = query.mock.calls.find(([sql]) =>
      String(sql).startsWith('INSERT INTO crm.cliente_credencial'),
    );
    expect(insertCredencial?.[1]).toEqual(['nuevo@demo.cl', expect.any(String)]);
    expect(await verifyPassword(dto.password, hash())).toBe(true);
  });

  it('rechaza un RUT repetido sin insertar', async () => {
    const { service, query } = makeService({ rutRepetido: true });

    await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
    expect(query.mock.calls.some(([sql]) => String(sql).startsWith('INSERT'))).toBe(
      false,
    );
  });

  it('rechaza un correo repetido sin insertar', async () => {
    const { service, query } = makeService({ emailRepetido: true });

    await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
    expect(query.mock.calls.some(([sql]) => String(sql).startsWith('INSERT'))).toBe(
      false,
    );
  });

  it('rechaza un tipo de cliente inexistente', async () => {
    const { service } = makeService({ tipoValido: false });

    await expect(service.create(dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
