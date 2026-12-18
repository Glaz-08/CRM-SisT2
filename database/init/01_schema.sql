CREATE SCHEMA IF NOT EXISTS crm;

CREATE TABLE IF NOT EXISTS crm.interaccion_crm (
  id_interaccion INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_cliente     INTEGER NOT NULL,
  id_empleado    INTEGER NOT NULL,
  fecha          DATE    NOT NULL DEFAULT CURRENT_DATE,
  canal          TEXT    NOT NULL CHECK (btrim(canal) <> ''),
  detalle        TEXT    NOT NULL CHECK (btrim(detalle) <> '')
);

CREATE TABLE IF NOT EXISTS crm.seguimiento_crm (
  id_seguimiento_crm INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_interaccion     INTEGER NOT NULL REFERENCES crm.interaccion_crm (id_interaccion),
  fecha_programada   DATE    NOT NULL,
  accion_requerida   TEXT    NOT NULL CHECK (btrim(accion_requerida) <> ''),
  estado             TEXT    NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente', 'en_proceso', 'completado', 'cancelado'))
);

CREATE TABLE IF NOT EXISTS crm.historial_cliente (
  id_historial INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_cliente   INTEGER NOT NULL,
  fecha        DATE    NOT NULL DEFAULT CURRENT_DATE,
  tipo_evento  TEXT    NOT NULL CHECK (btrim(tipo_evento) <> ''),
  descripcion  TEXT    NOT NULL CHECK (btrim(descripcion) <> '')
);

-- Idempotencia durable de eventos entrantes; el id puede ser el sobre o Idempotency-Key.
CREATE TABLE IF NOT EXISTS crm.evento_procesado (
  id_evento   TEXT PRIMARY KEY,
  tipo_evento TEXT NOT NULL,
  procesado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Credenciales de clientes del CRM; el email identifica al cliente en master.cliente.
CREATE TABLE IF NOT EXISTS crm.cliente_credencial (
  email         TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  activo        BOOLEAN NOT NULL DEFAULT TRUE
);

-- Satisfacción del cliente por pedido (calificación 0..5 en pasos de 0,5).
CREATE TABLE IF NOT EXISTS crm.user_review (
  id_review      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_pedido      INTEGER NOT NULL,
  id_cliente     INTEGER NOT NULL,
  comentario     TEXT,
  calificacion   NUMERIC(2,1) NOT NULL
    CHECK (calificacion >= 0 AND calificacion <= 5
           AND calificacion * 2 = floor(calificacion * 2)),
  fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_user_review_pedido_cliente UNIQUE (id_pedido, id_cliente)
);

-- Índices de la base compartida; se declaran para que un Postgres local los tenga igual.
CREATE INDEX IF NOT EXISTS idx_interaccion_cliente
  ON crm.interaccion_crm (id_cliente);

CREATE INDEX IF NOT EXISTS idx_interaccion_empleado
  ON crm.interaccion_crm (id_empleado);

CREATE INDEX IF NOT EXISTS idx_seguimiento_interaccion
  ON crm.seguimiento_crm (id_interaccion);

CREATE INDEX IF NOT EXISTS idx_historial_cliente
  ON crm.historial_cliente (id_cliente);

CREATE INDEX IF NOT EXISTS idx_user_review_cliente
  ON crm.user_review (id_cliente);
