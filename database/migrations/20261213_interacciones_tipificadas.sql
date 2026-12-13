-- Tareas 1B.3-1B.5: tipificar interacciones y seguimientos.
-- Requiere 20261213_catalogos_seed.sql aplicado antes. Solo toca el esquema crm.
BEGIN;

-- 1B.3 · interaccion_crm: canal -> id_canal, más tipo, resultado y origen.
ALTER TABLE crm.interaccion_crm
  ADD COLUMN IF NOT EXISTS id_canal INTEGER REFERENCES crm.canal (id_canal),
  ADD COLUMN IF NOT EXISTS id_tipo INTEGER REFERENCES crm.tipo_interaccion (id_tipo),
  ADD COLUMN IF NOT EXISTS id_resultado INTEGER REFERENCES crm.resultado (id_resultado),
  ADD COLUMN IF NOT EXISTS origen_tipo TEXT
    CHECK (origen_tipo IN ('pedido', 'reclamo', 'guia')),
  ADD COLUMN IF NOT EXISTS origen_id TEXT;

-- Canales que no estén en el catálogo (p. ej. "whatsapp 2") se normalizan.
INSERT INTO crm.canal (codigo, nombre)
SELECT DISTINCT
       regexp_replace(lower(btrim(canal)), '[^a-z0-9]+', '_', 'g'),
       btrim(canal)
FROM crm.interaccion_crm
WHERE canal IS NOT NULL AND btrim(canal) <> ''
ON CONFLICT (codigo) DO NOTHING;

UPDATE crm.interaccion_crm i
SET id_canal = c.id_canal
FROM crm.canal c
WHERE i.id_canal IS NULL
  AND c.codigo = regexp_replace(lower(btrim(i.canal)), '[^a-z0-9]+', '_', 'g');

UPDATE crm.interaccion_crm i
SET id_tipo = t.id_tipo
FROM crm.tipo_interaccion t
WHERE i.id_tipo IS NULL
  AND t.codigo = CASE regexp_replace(lower(btrim(i.canal)), '[^a-z0-9]+', '_', 'g')
    WHEN 'whatsapp' THEN 'whatsapp'
    WHEN 'whatsapp_2' THEN 'whatsapp'
    WHEN 'email' THEN 'email'
    ELSE 'otro'
  END;

UPDATE crm.interaccion_crm i
SET id_resultado = r.id_resultado
FROM crm.resultado r
WHERE i.id_resultado IS NULL AND r.codigo = 'contactado';

ALTER TABLE crm.interaccion_crm DROP COLUMN canal;
ALTER TABLE crm.interaccion_crm ALTER COLUMN id_canal SET NOT NULL;
ALTER TABLE crm.interaccion_crm ALTER COLUMN id_tipo SET NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interaccion_canal ON crm.interaccion_crm (id_canal);
CREATE INDEX IF NOT EXISTS idx_interaccion_tipo ON crm.interaccion_crm (id_tipo);

-- 1B.4 · seguimiento_crm: estado -> id_estado, acción, plazos y asignación.
ALTER TABLE crm.seguimiento_crm
  ADD COLUMN IF NOT EXISTS id_estado INTEGER REFERENCES crm.estado_seguimiento (id_estado),
  ADD COLUMN IF NOT EXISTS id_accion INTEGER REFERENCES crm.accion (id_accion),
  ADD COLUMN IF NOT EXISTS detalle_accion TEXT,
  ADD COLUMN IF NOT EXISTS prioridad TEXT DEFAULT 'media'
    CHECK (prioridad IN ('baja', 'media', 'alta')),
  ADD COLUMN IF NOT EXISTS fecha_vencimiento DATE,
  ADD COLUMN IF NOT EXISTS id_empleado_asignado INTEGER,
  ADD COLUMN IF NOT EXISTS intentos INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS id_interaccion_origen INTEGER
    REFERENCES crm.interaccion_crm (id_interaccion);

UPDATE crm.seguimiento_crm s
SET id_estado = e.id_estado
FROM crm.estado_seguimiento e
WHERE s.id_estado IS NULL
  AND e.codigo = CASE lower(btrim(s.estado))
    WHEN 'pendiente' THEN 'pendiente'
    WHEN 'en_proceso' THEN 'en_proceso'
    WHEN 'completado' THEN 'completado'
    WHEN 'cancelado' THEN 'cancelado'
    ELSE 'pendiente'
  END;

-- 1B.5 · historial de estados: se carga el estado actual de lo ya existente.
CREATE TABLE IF NOT EXISTS crm.seguimiento_estado_hist (
  id_hist INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_seguimiento INTEGER NOT NULL
    REFERENCES crm.seguimiento_crm (id_seguimiento_crm),
  id_estado_anterior INTEGER REFERENCES crm.estado_seguimiento (id_estado),
  id_estado_nuevo INTEGER NOT NULL REFERENCES crm.estado_seguimiento (id_estado),
  fecha TIMESTAMPTZ NOT NULL DEFAULT now(),
  responsable TEXT NOT NULL
);

INSERT INTO crm.seguimiento_estado_hist
  (id_seguimiento, id_estado_anterior, id_estado_nuevo, responsable)
SELECT id_seguimiento_crm, NULL, id_estado, 'migracion'
FROM crm.seguimiento_crm
WHERE id_estado IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM crm.seguimiento_estado_hist h
    WHERE h.id_seguimiento = crm.seguimiento_crm.id_seguimiento_crm
  );

CREATE INDEX IF NOT EXISTS idx_seguimiento_hist
  ON crm.seguimiento_estado_hist (id_seguimiento, fecha);

ALTER TABLE crm.seguimiento_crm ALTER COLUMN id_estado SET NOT NULL;
-- El estado inicial lo resuelve el servicio desde crm.estado_seguimiento (codigo='pendiente').
ALTER TABLE crm.seguimiento_crm DROP COLUMN estado;
CREATE INDEX IF NOT EXISTS idx_seguimiento_estado ON crm.seguimiento_crm (id_estado);
CREATE INDEX IF NOT EXISTS idx_seguimiento_accion ON crm.seguimiento_crm (id_accion);

COMMIT;
