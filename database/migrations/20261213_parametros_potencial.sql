-- Parámetros editables del índice de potencial + auditoría de cambios.
BEGIN;

CREATE TABLE IF NOT EXISTS crm.parametro (
  clave       TEXT PRIMARY KEY,
  valor       NUMERIC NOT NULL,
  descripcion TEXT,
  modo        TEXT NOT NULL DEFAULT 'FIJO'
    CHECK (modo IN ('FIJO', 'PERCENTIL'))
);

CREATE TABLE IF NOT EXISTS crm.parametro_hist (
  id_hist        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clave          TEXT NOT NULL,
  valor_anterior NUMERIC,
  valor_nuevo    NUMERIC,
  modo_anterior  TEXT,
  modo_nuevo     TEXT,
  fecha          TIMESTAMPTZ NOT NULL DEFAULT now(),
  responsable    TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_parametro_hist_fecha
  ON crm.parametro_hist (fecha DESC);

ALTER TABLE crm.parametro
  ADD COLUMN IF NOT EXISTS modo TEXT NOT NULL DEFAULT 'FIJO'
    CHECK (modo IN ('FIJO', 'PERCENTIL'));

-- Reemplaza el set anterior por el modelo aprobado.
DELETE FROM crm.parametro WHERE clave IN (
  'dias_inactividad',
  'min_pedidos_clasificacion',
  'frecuencia_alta',
  'frecuencia_media',
  'volumen_alto',
  'volumen_medio',
  'ticket_alto',
  'ticket_medio',
  'satisfaccion_alta',
  'satisfaccion_media',
  'potencial_alto',
  'potencial_medio',
  'peso_satisfaccion',
  'peso_volumen',
  'peso_poder',
  'peso_frecuencia'
);

INSERT INTO crm.parametro (clave, valor, descripcion, modo) VALUES
  -- Pesos aditivos (deben sumar 1.00)
  ('peso_poder_adquisitivo', 0.35, 'Peso del poder adquisitivo', 'FIJO'),
  ('peso_satisfaccion', 0.30, 'Peso de la satisfacción', 'FIJO'),
  ('peso_frecuencia', 0.20, 'Peso de la frecuencia', 'FIJO'),
  ('peso_volumen', 0.15, 'Peso del volumen', 'FIJO'),
  -- Multiplicadores de vigencia (0.00 a 1.00)
  ('vigencia_activo', 1.00, 'Multiplicador W_vig para cliente activo', 'FIJO'),
  ('vigencia_nuevo', 0.80, 'Multiplicador W_vig para cliente nuevo', 'FIJO'),
  ('vigencia_inactivo', 0.40, 'Multiplicador W_vig para cliente inactivo', 'FIJO'),
  ('vigencia_sin_compras', 0.00, 'Multiplicador W_vig sin compras', 'FIJO'),
  -- Ventanas y mínimos
  ('dias_cliente_nuevo', 30, 'Días desde la primera compra para considerar nuevo', 'FIJO'),
  ('dias_umbral_inactividad', 90, 'Días desde la última compra para considerar inactivo', 'FIJO'),
  ('min_ordenes_recurrente', 2, 'Órdenes mínimas para ser cliente recurrente', 'FIJO'),
  -- Umbrales por métrica: PERCENTIL usa P33/P66; FIJO usa el valor.
  ('umbral_ticket_bajo', 20000, 'Umbral bajo de ticket (fallback si no hay percentil)', 'PERCENTIL'),
  ('umbral_ticket_alto', 50000, 'Umbral alto de ticket (fallback si no hay percentil)', 'PERCENTIL'),
  ('umbral_volumen_bajo', 2, 'Umbral bajo de unidades por pedido', 'PERCENTIL'),
  ('umbral_volumen_alto', 5, 'Umbral alto de unidades por pedido', 'PERCENTIL'),
  ('umbral_frecuencia_baja', 1, 'Umbral bajo de pedidos por mes', 'PERCENTIL'),
  ('umbral_frecuencia_alta', 2, 'Umbral alto de pedidos por mes', 'PERCENTIL'),
  -- Satisfacción (muy satisfecho / insatisfecho)
  ('max_reclamos_muy_satisfecho', 0, 'Máximo de reclamos para muy satisfecho', 'FIJO'),
  ('max_horas_resolucion_satisfecho', 24, 'Máximo de horas de resolución para muy satisfecho', 'FIJO'),
  ('max_tasa_atraso_satisfecho', 0.05, 'Máxima tasa de atraso para muy satisfecho', 'FIJO'),
  -- Salida del potencial
  ('umbral_potencial_medio', 55.00, 'Índice mínimo para tramo medio', 'FIJO'),
  ('umbral_potencial_alto', 80.00, 'Índice mínimo para tramo alto', 'FIJO'),
  ('bloqueo_insatisfecho', 1, 'Si es 1, un cliente insatisfecho no es potencial', 'FIJO')
ON CONFLICT (clave) DO UPDATE SET
  valor = EXCLUDED.valor,
  descripcion = EXCLUDED.descripcion,
  modo = EXCLUDED.modo;

COMMIT;
