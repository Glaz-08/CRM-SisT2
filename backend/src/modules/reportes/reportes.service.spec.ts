import { DataSource } from 'typeorm';
import { ReportesService } from './reportes.service';

describe('ReportesService', () => {
  it('arma el resumen con los cuatro conjuntos de métricas', async () => {
    const dataSource = {
      query: jest
        .fn()
        .mockResolvedValueOnce([{ estado: 'pendiente', total: 2 }])
        .mockResolvedValueOnce([{ promedioDias: 2.5, completados: 4 }])
        .mockResolvedValueOnce([{ idEmpleado: 1, abiertos: 2 }])
        .mockResolvedValueOnce([{ canal: 'whatsapp', total: 3 }]),
    };

    const service = new ReportesService(dataSource as unknown as DataSource);

    const result = await service.resumen();

    expect(result.seguimientosPorEstado).toEqual([
      { estado: 'pendiente', total: 2 },
    ]);
    expect(result.tiempoRespuestaPromedioDias).toBe(2.5);
    expect(result.seguimientosCompletados).toBe(4);
    expect(result.casosAbiertosPorEmpleado).toEqual([
      { idEmpleado: 1, abiertos: 2 },
    ]);
    expect(result.interaccionesPorCanal).toEqual([
      { canal: 'whatsapp', total: 3 },
    ]);
    expect(dataSource.query).toHaveBeenCalledTimes(4);
  });

  it('calcula los KPIs nuevos de la fase 3 (3C.1)', async () => {
    const dataSource = {
      query: jest
        .fn()
        .mockResolvedValueOnce([{ en_plazo: 3, total: 4 }])
        .mockResolvedValueOnce([{ promedioDias: 1.5 }])
        .mockResolvedValueOnce([{ respondidas: 2, total: 4 }])
        .mockResolvedValueOnce([{ bien: 1, respondidas: 2 }])
        .mockResolvedValueOnce([{ reclamos: 2, pedidos: 50 }])
        .mockResolvedValueOnce([{ tramo: 'alto', total: 1 }])
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([{ total: 3 }]),
    };
    const service = new ReportesService(dataSource as unknown as DataSource);

    const kpis = await service.kpis();

    expect(kpis.seguimientosDentroDePlazo).toEqual({
      numerador: 3,
      denominador: 4,
      porcentaje: 75,
    });
    expect(kpis.tiempoRealRespuestaDias).toBe(1.5);
    expect(kpis.tasaRespuestaEncuestas.porcentaje).toBe(50);
    expect(kpis.csat.porcentaje).toBe(50);
    expect(kpis.reclamosCada100Pedidos).toBe(4);
    expect(kpis.clientesPorSegmento).toEqual([{ tramo: 'alto', total: 1 }]);
    expect(kpis.clientesPotenciales).toBe(1);
    expect(kpis.clientesReactivados).toBe(3);
    expect(kpis.ltvPromedio).toBeNull();
    expect(kpis.tasaRecompra).toEqual({
      numerador: 0,
      denominador: 0,
      porcentaje: null,
    });
    expect(kpis.ventasPorCategoria).toEqual([]);
  });

  it('expone las métricas de reseñas en los KPIs', async () => {
    const dataSource = {
      query: jest.fn(async (sql: string) => {
        if (sql.includes('crm.user_review')) {
          return [{ total: 4, promedio: 3.75, positivas: 2 }];
        }
        return [];
      }),
    };
    const service = new ReportesService(dataSource as unknown as DataSource);

    const kpis = await service.kpis();

    expect(kpis.calificacionPromedio).toBe(3.75);
    expect(kpis.totalResenas).toBe(4);
    expect(kpis.resenasPositivas).toEqual({
      numerador: 2,
      denominador: 4,
      porcentaje: 50,
    });
  });

  it('sin reseñas devuelve calificación nula y total cero', async () => {
    const dataSource = {
      query: jest.fn(async (sql: string) => {
        if (sql.includes('crm.user_review')) return [];
        return [];
      }),
    };
    const service = new ReportesService(dataSource as unknown as DataSource);

    const kpis = await service.kpis();

    expect(kpis.calificacionPromedio).toBeNull();
    expect(kpis.totalResenas).toBe(0);
    expect(kpis.resenasPositivas.porcentaje).toBeNull();
  });

  it('devuelve null cuando no hay seguimientos completados', async () => {
    const dataSource = {
      query: jest
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ promedioDias: null, completados: 0 }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]),
    };

    const service = new ReportesService(dataSource as unknown as DataSource);

    const result = await service.resumen();

    expect(result.tiempoRespuestaPromedioDias).toBeNull();
    expect(result.seguimientosCompletados).toBe(0);
  });
});
