import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

export type NodoTipo = 'interaccion' | 'seguimiento' | 'cambio_estado';

export interface GrafoNodo {
  id: string;
  tipo: NodoTipo;
  etiqueta: string;
  detalle: string | null;
  fecha: string | null;
  responsable: string | null;
}

export interface GrafoArista {
  id: string;
  origen: string;
  destino: string;
}

export interface GrafoCaso {
  idInteraccion: number;
  nodos: GrafoNodo[];
  aristas: GrafoArista[];
}

/**
 * `pg` devuelve las columnas `date` como Date a medianoche local; se normaliza
 * a `YYYY-MM-DD` para que el cliente no reciba la representación del servidor.
 */
const fechaSolo = (valor: unknown): string | null => {
  if (!valor) return null;
  const fecha = valor instanceof Date ? valor : new Date(String(valor));
  return Number.isNaN(fecha.getTime())
    ? String(valor)
    : fecha.toISOString().slice(0, 10);
};

const fechaHora = (valor: unknown): string | null => {
  if (!valor) return null;
  const fecha = valor instanceof Date ? valor : new Date(String(valor));
  return Number.isNaN(fecha.getTime()) ? String(valor) : fecha.toISOString();
};

/**
 * Tarea 3A.1: grafo de solo lectura de un caso.
 * Interacción → seguimientos → cambios de estado.
 */
@Injectable()
export class GrafoService {
  constructor(private readonly dataSource: DataSource) {}

  async getGrafo(idCliente: number, idCaso: number): Promise<GrafoCaso> {
    const [interaccion] = await this.dataSource.query<
      {
        id_interaccion: number;
        id_cliente: number;
        fecha: string;
        detalle: string;
        id_empleado: number;
        tipo: string;
        canal: string;
      }[]
    >(
      `SELECT i.id_interaccion, i.id_cliente, i.fecha, i.detalle,
              i.id_empleado, t.nombre AS tipo, c.nombre AS canal
         FROM crm.interaccion_crm i
         JOIN crm.tipo_interaccion t ON t.id_tipo = i.id_tipo
         JOIN crm.canal c ON c.id_canal = i.id_canal
        WHERE i.id_interaccion = $1 AND i.id_cliente = $2`,
      [idCaso, idCliente],
    );
    if (!interaccion) {
      throw new NotFoundException(
        `Caso ${idCaso} no encontrado para el cliente ${idCliente}`,
      );
    }

    const seguimientos = await this.dataSource.query<
      {
        id: number;
        fecha_programada: string;
        accion_requerida: string;
        estado: string;
        prioridad: string;
        id_empleado_asignado: number | null;
        intentos: number;
      }[]
    >(
      `SELECT s.id_seguimiento_crm AS id, s.fecha_programada,
              s.accion_requerida, e.codigo AS estado, s.prioridad,
              s.id_empleado_asignado, s.intentos
         FROM crm.seguimiento_crm s
         JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
        WHERE s.id_interaccion = $1
        ORDER BY s.id_seguimiento_crm ASC`,
      [idCaso],
    );

    const historial = await this.dataSource.query<
      {
        id_hist: number;
        id_seguimiento: number;
        anterior: string | null;
        nuevo: string;
        fecha: string;
        responsable: string;
      }[]
    >(
      `SELECT h.id_hist, h.id_seguimiento,
              ea.codigo AS anterior, en.codigo AS nuevo,
              h.fecha, h.responsable
         FROM crm.seguimiento_estado_hist h
         LEFT JOIN crm.estado_seguimiento ea
           ON ea.id_estado = h.id_estado_anterior
         JOIN crm.estado_seguimiento en ON en.id_estado = h.id_estado_nuevo
         JOIN crm.seguimiento_crm s ON s.id_seguimiento_crm = h.id_seguimiento
        WHERE s.id_interaccion = $1
        ORDER BY h.fecha ASC, h.id_hist ASC`,
      [idCaso],
    );

    const etiquetaInteraccion = [interaccion.tipo, interaccion.canal]
      .filter(
        (valor, indice, todos) =>
          indice === 0 ||
          String(valor).trim().toLowerCase() !==
            String(todos[0]).trim().toLowerCase(),
      )
      .join(' · ');

    const nodos: GrafoNodo[] = [
      {
        id: `interaccion-${interaccion.id_interaccion}`,
        tipo: 'interaccion',
        etiqueta: etiquetaInteraccion,
        detalle: interaccion.detalle,
        fecha: fechaSolo(interaccion.fecha),
        responsable: String(interaccion.id_empleado),
      },
    ];
    const aristas: GrafoArista[] = [];

    // Un solo flujo: interacción → seguimiento → sus cambios de estado →
    // siguiente seguimiento. Antes cada cambio colgaba del seguimiento y
    // producía una bifurcación falsa.
    const historialPorSeguimiento = new Map<number, typeof historial>();
    for (const cambio of historial) {
      const cambios = historialPorSeguimiento.get(cambio.id_seguimiento) ?? [];
      cambios.push(cambio);
      historialPorSeguimiento.set(cambio.id_seguimiento, cambios);
    }

    let punta = `interaccion-${interaccion.id_interaccion}`;
    for (const seguimiento of seguimientos) {
      const idNodo = `seguimiento-${seguimiento.id}`;
      nodos.push({
        id: idNodo,
        tipo: 'seguimiento',
        etiqueta: seguimiento.accion_requerida,
        detalle: `${seguimiento.estado} · prioridad ${seguimiento.prioridad} · ${seguimiento.intentos} intento(s)`,
        fecha: fechaSolo(seguimiento.fecha_programada),
        responsable:
          seguimiento.id_empleado_asignado == null
            ? null
            : String(seguimiento.id_empleado_asignado),
      });
      aristas.push({
        id: `a-flujo-${seguimiento.id}`,
        origen: punta,
        destino: idNodo,
      });
      punta = idNodo;

      for (const cambio of historialPorSeguimiento.get(seguimiento.id) ?? []) {
        const idCambio = `hist-${cambio.id_hist}`;
        nodos.push({
          id: idCambio,
          tipo: 'cambio_estado',
          etiqueta: cambio.nuevo,
          detalle: cambio.anterior
            ? `desde ${cambio.anterior}`
            : 'desde inicio',
          fecha: fechaHora(cambio.fecha),
          responsable: cambio.responsable,
        });
        aristas.push({
          id: `a-hist-${cambio.id_hist}`,
          origen: punta,
          destino: idCambio,
        });
        punta = idCambio;
      }
    }

    return {
      idInteraccion: interaccion.id_interaccion,
      nodos,
      aristas,
    };
  }
}
