-- Tarea 2C.4: origen tipificado del historial para filtrar y agrupar por pedido.
BEGIN;

ALTER TABLE crm.historial_cliente
  ADD COLUMN IF NOT EXISTS origen TEXT
    CHECK (origen IN ('CRM', 'E-Commerce', 'Postventa', 'Logística')),
  ADD COLUMN IF NOT EXISTS origen_id TEXT;

UPDATE crm.historial_cliente
SET origen = CASE
  WHEN tipo_evento LIKE 'interaccion_entrega%' THEN 'Logística'
  WHEN tipo_evento LIKE 'interaccion_pedido%'
    OR tipo_evento LIKE 'interaccion_carrito%'
    OR tipo_evento LIKE 'interaccion_pago%' THEN 'E-Commerce'
  WHEN tipo_evento LIKE 'interaccion_reclamo%' THEN 'Postventa'
  ELSE 'CRM'
END
WHERE origen IS NULL;

UPDATE crm.historial_cliente
SET origen_id = substring(descripcion from '#([0-9]+)')
WHERE origen_id IS NULL
  AND tipo_evento LIKE 'interaccion_%';

CREATE INDEX IF NOT EXISTS idx_historial_origen
  ON crm.historial_cliente (id_cliente, origen, origen_id);

COMMIT;
