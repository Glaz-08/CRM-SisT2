import { Repository } from 'typeorm';
import { CatalogosService } from './catalogos.service';

function repo(rows: unknown[]) {
  return {
    find: jest.fn().mockResolvedValue(rows),
    findOne: jest.fn().mockResolvedValue(rows[0] ?? null),
  } as unknown as Repository<any>;
}

describe('CatalogosService', () => {
  it('entrega todos los catálogos ordenados por ID', async () => {
    const categorias = [{ idCategoria: 1, codigo: 'automatica' }];
    const service = new CatalogosService(
      repo([{ idTipoCliente: 1 }]),
      repo(categorias),
      repo([{ idTipo: 1 }]),
      repo([{ idCanal: 1 }]),
      repo([{ idResultado: 1 }]),
      repo([{ idAccion: 1 }]),
      repo([{ idEstado: 1 }]),
      repo([{ idEstado: 1 }]),
      repo([{ idEstado: 1 }]),
      repo([{ idRegla: 1 }]),
    );

    const result = await service.findAll();

    expect(Object.keys(result)).toEqual([
      'tiposCliente',
      'categorias',
      'tipos',
      'canales',
      'resultados',
      'acciones',
      'estadosSeguimiento',
      'estadosInteraccion',
      'estadosCliente',
      'reglas',
    ]);
    expect(result.categorias).toEqual(categorias);
    expect(result.reglas).toHaveLength(1);
  });

  it('resuelve el ID de un estado por su código', async () => {
    const estados = repo([{ idEstado: 7, codigo: 'pendiente' }]);
    const service = new CatalogosService(
      repo([]),
      repo([]),
      repo([]),
      repo([]),
      repo([]),
      repo([]),
      estados,
      repo([]),
      repo([]),
      repo([]),
    );

    await expect(service.idEstadoPorCodigo('pendiente')).resolves.toBe(7);
    expect(estados.findOne).toHaveBeenCalledWith({
      where: { codigo: 'pendiente' },
    });
  });
});
