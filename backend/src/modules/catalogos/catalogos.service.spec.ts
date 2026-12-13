import { Repository } from 'typeorm';
import { CatalogosService } from './catalogos.service';

function repo(rows: unknown[]) {
  return { find: jest.fn().mockResolvedValue(rows) } as unknown as Repository<never>;
}

describe('CatalogosService', () => {
  it('entrega todos los catálogos ordenados por ID', async () => {
    const categorias = [{ idCategoria: 1, codigo: 'automatica' }];
    const service = new CatalogosService(
      repo(categorias),
      repo([{ idTipo: 1 }]),
      repo([{ idCanal: 1 }]),
      repo([{ idResultado: 1 }]),
      repo([{ idAccion: 1 }]),
      repo([{ idEstado: 1 }]),
      repo([{ idRegla: 1 }]),
    );

    const result = await service.findAll();

    expect(Object.keys(result)).toEqual([
      'categorias',
      'tipos',
      'canales',
      'resultados',
      'acciones',
      'estadosSeguimiento',
      'reglas',
    ]);
    expect(result.categorias).toEqual(categorias);
    expect(result.reglas).toHaveLength(1);
  });
});
