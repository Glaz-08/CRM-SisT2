import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { Historial } from '../src/modules/historial/entities/historial.entity';
import { HistorialService } from '../src/modules/historial/historial.service';
import {
  Accion,
  EstadoSeguimiento,
  ReglaSeguimiento,
} from '../src/modules/catalogos/entities/catalogos.entity';
import { EncuestaRecepcion } from '../src/modules/automaticas/entities/encuesta-recepcion.entity';
import { EncuestasService } from '../src/modules/automaticas/encuestas.service';
import { DeteccionProgramadaService } from '../src/modules/automaticas/deteccion-programada.service';
import { InteraccionesAutomaticasService } from '../src/modules/automaticas/interacciones-automaticas.service';
import { MaestrosService } from '../src/modules/clientes/maestros.service';
import { Interaccion } from '../src/modules/interacciones/entities/interaccion.entity';
import { EcommerceReadAdapter } from '../src/modules/lectura/ecommerce-read.adapter';
import { PostventaReadAdapter } from '../src/modules/lectura/postventa-read.adapter';
import { LogisticaService } from '../src/modules/logistica/logistica.service';
import { AsignacionService } from '../src/modules/seguimientos/asignacion.service';
import { SeguimientoEstadoHist } from '../src/modules/seguimientos/entities/seguimiento-estado-hist.entity';
import { Seguimiento } from '../src/modules/seguimientos/entities/seguimiento.entity';
import { ReglasSeguimientoService } from '../src/modules/seguimientos/reglas-seguimiento.service';

const ID_CLIENTE = 999;
const ID_PEDIDO = 99916;
const RUT = '99.999.999-9';

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 55433),
  username: process.env.DB_USER ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'test',
  database: process.env.DB_NAME ?? 'crm_local',
  schema: 'crm',
  ssl: false,
  synchronize: false,
  migrationsRun: false,
  entities: [
    Interaccion,
    Seguimiento,
    SeguimientoEstadoHist,
    EncuestaRecepcion,
    Historial,
    EstadoSeguimiento,
    ReglaSeguimiento,
    Accion,
  ],
});

let deteccion: DeteccionProgramadaService;
let encuestas: EncuestasService;

async function limpiar(): Promise<void> {
  await dataSource.query(
    `DELETE FROM crm.encuesta_recepcion WHERE id_cliente = $1`,
    [ID_CLIENTE],
  );
  await dataSource.query(
    `DELETE FROM crm.seguimiento_estado_hist
      WHERE id_seguimiento IN (
        SELECT s.id_seguimiento_crm FROM crm.seguimiento_crm s
        JOIN crm.interaccion_crm i ON i.id_interaccion = s.id_interaccion
        WHERE i.id_cliente = $1
      )`,
    [ID_CLIENTE],
  );
  await dataSource.query(
    `DELETE FROM crm.seguimiento_crm
      WHERE id_interaccion IN (
        SELECT id_interaccion FROM crm.interaccion_crm WHERE id_cliente = $1
      )`,
    [ID_CLIENTE],
  );
  await dataSource.query(
    `DELETE FROM crm.historial_cliente WHERE id_cliente = $1`,
    [ID_CLIENTE],
  );
  await dataSource.query(
    `DELETE FROM crm.interaccion_crm WHERE id_cliente = $1`,
    [ID_CLIENTE],
  );
  await dataSource.query(
    `DELETE FROM crm.evento_procesado WHERE id_evento LIKE 'auto:%'`,
  );
  await dataSource.query(
    `DELETE FROM ecommerce_ventas.ecom_pedido WHERE id_pedido = $1`,
    [ID_PEDIDO],
  );
  await dataSource.query(
    `DELETE FROM master.cliente WHERE id_cliente = $1`,
    [ID_CLIENTE],
  );
}

beforeAll(async () => {
  await dataSource.initialize();
  await limpiar();
  await dataSource.query(
    `INSERT INTO master.cliente (id_cliente, rut, nombre, correo)
     VALUES ($1, $2, 'Cliente E2E', 'e2e@demo.cl')`,
    [ID_CLIENTE, RUT],
  );
  await dataSource.query(
    `INSERT INTO crm.empleado_perfil (id_empleado, tipo)
     VALUES (8, 'interno'), (10, 'externo')
     ON CONFLICT (id_empleado) DO NOTHING`,
  );
  await dataSource.query(
    `INSERT INTO ecommerce_ventas.ecom_pedido
       (id_pedido, id_cliente, fecha_pedido, monto_total, estado, metodo_pago)
     VALUES ($1, $2, CURRENT_DATE, 10000, 'Pagada', 'tarjeta')`,
    [ID_PEDIDO, ID_CLIENTE],
  );

  const historial = new HistorialService(dataSource.getRepository(Historial));
  const maestros = {
    findAllEmpleados: jest.fn().mockRejectedValue(new Error('sin RRHH')),
    findClienteByRut: jest.fn().mockResolvedValue({
      idCliente: ID_CLIENTE,
      rut: RUT,
      nombre: 'Cliente E2E',
      email: 'e2e@demo.cl',
    }),
  } as unknown as MaestrosService;
  const asignacion = new AsignacionService(maestros);
  const reglas = new ReglasSeguimientoService(asignacion);
  const automaticas = new InteraccionesAutomaticasService(
    historial,
    reglas,
    asignacion,
  );
  const logistica = {
    getTracking: jest.fn().mockResolvedValue({
      disponible: true,
      guias: [
        {
          idGuia: 'GD-E2E',
          idPedido: String(ID_PEDIDO),
          numSeguimiento: 'SEG-E2E',
          estadoActual: 'ENTREGADO_CONFORME',
          fechaEmision: '2026-12-01',
          transportista: 'Chilexpress',
          clienteNombre: 'Cliente E2E',
          clienteRut: RUT,
          eventos: [],
        },
      ],
    }),
  } as unknown as LogisticaService;

  deteccion = new DeteccionProgramadaService(
    dataSource,
    new EcommerceReadAdapter(dataSource),
    new PostventaReadAdapter(dataSource),
    logistica,
    maestros,
    automaticas,
  );
  encuestas = new EncuestasService(
    dataSource,
    asignacion,
    reglas,
    historial,
  );
});

afterAll(async () => {
  await limpiar();
  await dataSource.destroy();
});

describe('Flujo completo fase 4 (4.2)', () => {
  it('tracking entregado → interacción → encuesta → resultado → siguiente seguimiento', async () => {
    await deteccion.detectar();

    const [interaccion] = await dataSource.query<
      { id_interaccion: number }[]
    >(
      `SELECT i.id_interaccion
         FROM crm.interaccion_crm i
         JOIN crm.tipo_interaccion t ON t.id_tipo = i.id_tipo
        WHERE i.id_cliente = $1 AND t.codigo = 'entrega'
          AND i.origen_id = 'GD-E2E'`,
      [ID_CLIENTE],
    );
    expect(interaccion).toBeDefined();

    const seguimientoEntrega = await dataSource.query<
      { accion: string; estado: string }[]
    >(
      `SELECT a.codigo AS accion, e.codigo AS estado
         FROM crm.seguimiento_crm s
         JOIN crm.accion a ON a.id_accion = s.id_accion
         JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
        WHERE s.id_interaccion = $1`,
      [interaccion.id_interaccion],
    );
    expect(seguimientoEntrega).toEqual([
      { accion: 'enviar_encuesta', estado: 'pendiente' },
    ]);

    const [encuesta] = await dataSource.query<
      { id_encuesta: number; estado: string }[]
    >(
      `SELECT id_encuesta, estado FROM crm.encuesta_recepcion
        WHERE id_cliente = $1 AND id_pedido = $2`,
      [ID_CLIENTE, String(ID_PEDIDO)],
    );
    expect(encuesta).toMatchObject({ estado: 'pendiente' });

    const respuesta = await encuestas.responder(ID_CLIENTE, encuesta.id_encuesta, {
      resultado: 'no_me_llego_bien',
    });
    expect(respuesta.derivadoPostventa).toBe(true);

    const [encuestaRespondida] = await dataSource.query<
      { estado: string; resultado: string }[]
    >(
      `SELECT e.estado, r.codigo AS resultado
         FROM crm.encuesta_recepcion e
         JOIN crm.resultado r ON r.id_resultado = e.id_resultado
        WHERE e.id_encuesta = $1`,
      [encuesta.id_encuesta],
    );
    expect(encuestaRespondida).toEqual({
      estado: 'respondida',
      resultado: 'no_me_llego_bien',
    });

    const siguiente = await dataSource.query<
      { accion: string; prioridad: string; estado: string; tipo: string }[]
    >(
      `SELECT a.codigo AS accion, s.prioridad, e.codigo AS estado,
              t.codigo AS tipo
         FROM crm.seguimiento_crm s
         JOIN crm.interaccion_crm i ON i.id_interaccion = s.id_interaccion
         JOIN crm.tipo_interaccion t ON t.id_tipo = i.id_tipo
         JOIN crm.accion a ON a.id_accion = s.id_accion
         JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
        WHERE i.id_cliente = $1 AND t.codigo = 'encuesta_recepcion'`,
      [ID_CLIENTE],
    );
    expect(siguiente).toEqual([
      {
        accion: 'derivar_postventa',
        prioridad: 'alta',
        estado: 'pendiente',
        tipo: 'encuesta_recepcion',
      },
    ]);
  });
});
