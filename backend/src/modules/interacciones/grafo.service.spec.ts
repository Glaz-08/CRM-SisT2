import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { GrafoService } from './grafo.service';

function makeService(
  opciones: { sinCaso?: boolean; historial?: unknown[] } = {},
) {
  const query = jest.fn((sql: string) => {
    if (sql.includes('FROM crm.interaccion_crm i')) {
      return Promise.resolve(
        opciones.sinCaso
          ? []
          : [
              {
                id_interaccion: 7,
                id_cliente: 1,
                fecha: '2026-12-01',
                detalle: 'Pedido entregado',
                id_empleado: 10,
                tipo: 'entrega',
                canal: 'sistema',
              },
            ],
      );
    }
    if (sql.includes('FROM crm.seguimiento_crm s')) {
      return Promise.resolve([
        {
          id: 11,
          fecha_programada: '2026-12-02',
          accion_requerida: 'Enviar encuesta',
          estado: 'pendiente',
          prioridad: 'media',
          id_empleado_asignado: 10,
          intentos: 0,
        },
      ]);
    }
    if (sql.includes('FROM crm.seguimiento_estado_hist h')) {
      return Promise.resolve(
        opciones.historial ?? [
          {
            id_hist: 3,
            id_seguimiento: 11,
            anterior: null,
            nuevo: 'pendiente',
            fecha: '2026-12-02T10:00:00.000Z',
            responsable: 'Sistema',
          },
        ],
      );
    }
    return Promise.resolve([]);
  });
  return {
    service: new GrafoService({ query } as unknown as DataSource),
    query,
  };
}

describe('GrafoService', () => {
  it('arma nodos y aristas del caso (3A.1)', async () => {
    const { service } = makeService();

    const grafo = await service.getGrafo(1, 7);

    expect(grafo.nodos.map((nodo) => nodo.tipo)).toEqual([
      'interaccion',
      'seguimiento',
      'cambio_estado',
    ]);
    expect(grafo.aristas).toEqual([
      {
        id: 'a-flujo-11',
        origen: 'interaccion-7',
        destino: 'seguimiento-11',
      },
      {
        id: 'a-hist-3',
        origen: 'seguimiento-11',
        destino: 'hist-3',
      },
    ]);
    expect(grafo.nodos[1]).toMatchObject({
      etiqueta: 'Enviar encuesta',
      responsable: '10',
    });
    expect(grafo.nodos[2]).toMatchObject({
      etiqueta: 'pendiente',
      detalle: 'desde inicio',
      responsable: 'Sistema',
    });
  });

  it('encadena los cambios de estado en un solo flujo, sin bifurcar', async () => {
    const { service } = makeService({
      historial: [
        {
          id_hist: 3,
          id_seguimiento: 11,
          anterior: null,
          nuevo: 'pendiente',
          fecha: '2026-12-02T10:00:00.000Z',
          responsable: 'Sistema',
        },
        {
          id_hist: 4,
          id_seguimiento: 11,
          anterior: 'pendiente',
          nuevo: 'en_proceso',
          fecha: '2026-12-03T10:00:00.000Z',
          responsable: 'Empleado 10',
        },
        {
          id_hist: 5,
          id_seguimiento: 11,
          anterior: 'en_proceso',
          nuevo: 'completado',
          fecha: '2026-12-04T10:00:00.000Z',
          responsable: 'Empleado 10',
        },
      ],
    });

    const grafo = await service.getGrafo(1, 7);

    expect(grafo.aristas).toEqual([
      {
        id: 'a-flujo-11',
        origen: 'interaccion-7',
        destino: 'seguimiento-11',
      },
      { id: 'a-hist-3', origen: 'seguimiento-11', destino: 'hist-3' },
      { id: 'a-hist-4', origen: 'hist-3', destino: 'hist-4' },
      { id: 'a-hist-5', origen: 'hist-4', destino: 'hist-5' },
    ]);
    expect(grafo.nodos[2]).toMatchObject({
      etiqueta: 'pendiente',
      detalle: 'desde inicio',
    });
    expect(grafo.nodos[3]).toMatchObject({
      etiqueta: 'en_proceso',
      detalle: 'desde pendiente',
    });
    expect(grafo.nodos[4]).toMatchObject({
      etiqueta: 'completado',
      detalle: 'desde en_proceso',
    });
  });

  it('responde 404 si el caso no pertenece al cliente', async () => {
    const { service } = makeService({ sinCaso: true });

    await expect(service.getGrafo(1, 99)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
