-- Tarea sprint final 3.3: ciclo de vida del cliente (estado + historial).
BEGIN;

CREATE TABLE IF NOT EXISTS crm.estado_cliente (
  id_estado   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo      TEXT NOT NULL UNIQUE,
  nombre      TEXT NOT NULL,
  activo      BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO crm.estado_cliente (codigo, nombre) VALUES
  ('nuevo', 'Nuevo'),
  ('activo', 'Activo'),
  ('inactivo', 'Inactivo'),
  ('recuperado', 'Recuperado')
ON CONFLICT (codigo) DO NOTHING;

CREATE TABLE IF NOT EXISTS crm.cliente_estado (
  id_cliente      INTEGER PRIMARY KEY,
  id_estado       INTEGER NOT NULL REFERENCES crm.estado_cliente (id_estado),
  fecha_cambio    TIMESTAMPTZ NOT NULL DEFAULT now(),
  fecha_ultima_compra DATE,
  motivo          TEXT
);

CREATE TABLE IF NOT EXISTS crm.cliente_estado_hist (
  id_hist        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_cliente     INTEGER NOT NULL,
  id_estado_anterior INTEGER REFERENCES crm.estado_cliente (id_estado),
  id_estado_nuevo    INTEGER NOT NULL REFERENCES crm.estado_cliente (id_estado),
  fecha          TIMESTAMPTZ NOT NULL DEFAULT now(),
  responsable    TEXT NOT NULL DEFAULT 'Sistema',
  motivo         TEXT
);

CREATE INDEX IF NOT EXISTS idx_cliente_estado_hist
  ON crm.cliente_estado_hist (id_cliente, fecha DESC);

-- Parámetro nuevo para la ventana de "recuperado".
INSERT INTO crm.parametro (clave, valor, descripcion, modo) VALUES
  ('dias_recuperado', 30,
   'Días desde la recompra para mostrar el estado Recuperado', 'FIJO')
ON CONFLICT (clave) DO UPDATE SET
  valor = EXCLUDED.valor,
  descripcion = EXCLUDED.descripcion,
  modo = EXCLUDED.modo;

COMMIT;
