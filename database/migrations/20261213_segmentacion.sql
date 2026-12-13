-- Tareas 2D.1, 2D.3 y 2D.6: parámetros, segmentos por cliente y recálculo diario.
BEGIN;

CREATE TABLE IF NOT EXISTS crm.parametro (
  clave       TEXT PRIMARY KEY,
  valor       NUMERIC NOT NULL,
  descripcion TEXT
);

INSERT INTO crm.parametro (clave, valor, descripcion) VALUES
  ('dias_inactividad', 90, 'Días sin compra para considerar inactivo'),
  ('dias_cliente_nuevo', 7, 'Días desde el registro para considerar nuevo'),
  ('min_pedidos_clasificacion', 3, 'Mínimo de pedidos para clasificar'),
  ('frecuencia_alta', 2, 'Pedidos por mes para frecuencia alta'),
  ('frecuencia_media', 1, 'Pedidos por mes para frecuencia media'),
  ('volumen_alto', 5, 'Unidades promedio por pedido para volumen alto'),
  ('volumen_medio', 2, 'Unidades promedio por pedido para volumen medio'),
  ('ticket_alto', 50000, 'Ticket promedio para poder adquisitivo alto'),
  ('ticket_medio', 20000, 'Ticket promedio para poder adquisitivo medio'),
  ('satisfaccion_alta', 80, 'Score mínimo de satisfacción alta'),
  ('satisfaccion_media', 50, 'Score mínimo de satisfacción media'),
  ('potencial_alto', 70, 'Índice mínimo para tramo alto'),
  ('potencial_medio', 40, 'Índice mínimo para tramo medio'),
  ('peso_satisfaccion', 0.35, 'Peso de satisfacción en el índice'),
  ('peso_volumen', 0.35, 'Peso de volumen en el índice'),
  ('peso_poder', 0.20, 'Peso de poder adquisitivo en el índice'),
  ('peso_frecuencia', 0.10, 'Peso de frecuencia en el índice')
ON CONFLICT (clave) DO NOTHING;

CREATE TABLE IF NOT EXISTS crm.cliente_segmento (
  id_cliente          INTEGER PRIMARY KEY,
  pedidos             INTEGER NOT NULL DEFAULT 0,
  unidades            INTEGER NOT NULL DEFAULT 0,
  unidades_por_pedido NUMERIC(10,2) NOT NULL DEFAULT 0,
  ticket_promedio     NUMERIC(14,2) NOT NULL DEFAULT 0,
  gasto_total         NUMERIC(14,2) NOT NULL DEFAULT 0,
  reclamos            INTEGER NOT NULL DEFAULT 0,
  tasa_reclamos       NUMERIC(8,2) NOT NULL DEFAULT 0,
  entregas_fallidas   INTEGER NOT NULL DEFAULT 0,
  dias_recompra       NUMERIC(10,2),
  satisfaccion        TEXT NOT NULL,
  volumen             TEXT NOT NULL,
  frecuencia          TEXT NOT NULL,
  poder_adquisitivo   TEXT NOT NULL,
  vigencia            TEXT NOT NULL,
  indice_potencial    NUMERIC(5,2) NOT NULL,
  tramo               TEXT NOT NULL CHECK (tramo IN ('alto', 'medio', 'bajo')),
  es_potencial        BOOLEAN NOT NULL,
  fecha_calculo       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_segmento_tramo
  ON crm.cliente_segmento (tramo, indice_potencial DESC);

COMMIT;
