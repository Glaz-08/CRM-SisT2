-- Tarea sprint final 3.1: estados de interacción, asignación de responsable e historial.
BEGIN;

CREATE TABLE IF NOT EXISTS crm.estado_interaccion (
  id_estado   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo      TEXT NOT NULL UNIQUE,
  nombre      TEXT NOT NULL,
  es_terminal BOOLEAN NOT NULL DEFAULT FALSE,
  activo      BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO crm.estado_interaccion (codigo, nombre, es_terminal) VALUES
  ('registrada', 'Registrada', FALSE),
  ('asignada',   'Asignada',   FALSE),
  ('en_gestion', 'En gestión', FALSE),
  ('cerrada',    'Cerrada',    TRUE)
ON CONFLICT (codigo) DO NOTHING;

ALTER TABLE crm.interaccion_crm
  ADD COLUMN IF NOT EXISTS id_estado INTEGER REFERENCES crm.estado_interaccion (id_estado),
  ADD COLUMN IF NOT EXISTS id_empleado_asignado INTEGER,
  ADD COLUMN IF NOT EXISTS fecha_asignacion TIMESTAMPTZ;

-- Backfill: las interacciones históricas quedan registradas y sin responsable.
UPDATE crm.interaccion_crm i
   SET id_estado = e.id_estado
  FROM crm.estado_interaccion e
 WHERE i.id_estado IS NULL AND e.codigo = 'registrada';

ALTER TABLE crm.interaccion_crm ALTER COLUMN id_estado SET NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interaccion_estado
  ON crm.interaccion_crm (id_estado);
CREATE INDEX IF NOT EXISTS idx_interaccion_asignado
  ON crm.interaccion_crm (id_empleado_asignado);

CREATE TABLE IF NOT EXISTS crm.interaccion_estado_hist (
  id_hist            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_interaccion     INTEGER NOT NULL REFERENCES crm.interaccion_crm (id_interaccion),
  id_estado_anterior INTEGER REFERENCES crm.estado_interaccion (id_estado),
  id_estado_nuevo    INTEGER NOT NULL REFERENCES crm.estado_interaccion (id_estado),
  fecha              TIMESTAMPTZ NOT NULL DEFAULT now(),
  responsable        TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_interaccion_hist
  ON crm.interaccion_estado_hist (id_interaccion, fecha);

-- Cada interacción existente parte con una fila de historial.
INSERT INTO crm.interaccion_estado_hist
  (id_interaccion, id_estado_anterior, id_estado_nuevo, fecha, responsable)
SELECT i.id_interaccion, NULL, i.id_estado,
       coalesce(i.fecha::timestamptz, now()), 'Migración'
  FROM crm.interaccion_crm i
 WHERE NOT EXISTS (
   SELECT 1 FROM crm.interaccion_estado_hist h
    WHERE h.id_interaccion = i.id_interaccion
 );

COMMIT;
