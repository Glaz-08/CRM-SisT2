import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { HistorialService } from '../historial/historial.service';
import { AsignacionService } from '../seguimientos/asignacion.service';
import { ReglasSeguimientoService } from '../seguimientos/reglas-seguimiento.service';
import { EncuestasService } from './encuestas.service';

function makeService(opciones: { estado?: string; sinEncuesta?: boolean } = {}) {
  const query = jest.fn((sql: string) => {
    if (sql.includes('FOR UPDATE')) {
      return Promise.resolve(
        opciones.sinEncuesta
          ? []
          : [
              {
                id_encuesta: 1,
                id_cliente: 1,
                id_pedido: '16',
                id_interaccion: 30,
                id_empleado: 10,
                estado: opciones.estado ?? 'pendiente',
              },
            ],
      );
    }
    if (sql.includes('FROM crm.resultado')) {
      return Promise.resolve([{ id_resultado: 7 }]);
    }
    if (sql.includes('FROM crm.tipo_interaccion')) {
      return Promise.resolve([{ id_tipo: 9 }]);
    }
    if (sql.includes('FROM crm.canal')) {
      return Promise.resolve([{ id_canal: 2 }]);
    }
    if (sql.includes('INSERT INTO crm.interaccion_crm')) {
      return Promise.resolve([{ id_interaccion: 31 }]);
    }
    return Promise.resolve([]);
  });
  const manager = { query };
  const dataSource = {
    query,
    transaction: jest.fn((callback: (m: unknown) => unknown) =>
      Promise.resolve(callback(manager)),
    ),
  };
  const reglas = { aplicar: jest.fn().mockResolvedValue(null) };
  const registrar = jest.fn().mockResolvedValue({});
  const asignacion = { elegir: jest.fn().mockResolvedValue(8) };
  return {
    service: new EncuestasService(
      dataSource as unknown as DataSource,
      asignacion as unknown as AsignacionService,
      reglas as unknown as ReglasSeguimientoService,
      { registrar } as unknown as HistorialService,
    ),
    query,
    reglas,
    registrar,
  };
}

describe('EncuestasService', () => {
  it('lista las encuestas pendientes del cliente', async () => {
    const { service, query } = makeService();

    await service.findPendientes(1);

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("AND e.estado = 'pendiente'"),
      [1],
    );
  });

  it('responde "no me llegó bien" y dispara derivar_postventa', async () => {
    const { service, query, reglas, registrar } = makeService();

    const respuesta = await service.responder(1, 1, {
      resultado: 'no_me_llego_bien',
    });

    expect(respuesta).toEqual({
      idEncuesta: 1,
      estado: 'respondida',
      idInteraccion: 31,
      derivadoPostventa: true,
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE crm.encuesta_recepcion'),
      [7, 1],
    );
    expect(reglas.aplicar).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ idTipo: 9, idResultado: 7 }),
    );
    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({ origenId: '16' }),
      expect.anything(),
    );
  });

  it('rechaza una encuesta ya respondida', async () => {
    const { service } = makeService({ estado: 'respondida' });

    await expect(
      service.responder(1, 1, { resultado: 'me_llego_bien' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rechaza una encuesta de otro cliente o inexistente', async () => {
    const { service } = makeService({ sinEncuesta: true });

    await expect(
      service.responder(1, 99, { resultado: 'me_llego_bien' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
