-- Tarea 2B.3: encuesta de recepción creada al detectar una entrega.
BEGIN;

CREATE TABLE IF NOT EXISTS crm.encuesta_recepcion (
  id_encuesta     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_interaccion  INTEGER NOT NULL UNIQUE
    REFERENCES crm.interaccion_crm (id_interaccion),
  id_cliente      INTEGER NOT NULL,
  id_pedido       TEXT NOT NULL,
  estado          TEXT NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente', 'respondida', 'expirada')),
  id_resultado    INTEGER REFERENCES crm.resultado (id_resultado),
  fecha_creacion  DATE NOT NULL DEFAULT CURRENT_DATE,
  fecha_respuesta TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_encuesta_cliente
  ON crm.encuesta_recepcion (id_cliente, estado);

COMMIT;
