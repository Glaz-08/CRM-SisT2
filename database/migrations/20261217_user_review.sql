-- Satisfacción del cliente por pedido: el cliente califica y comenta sus pedidos.
BEGIN;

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

CREATE INDEX IF NOT EXISTS idx_user_review_cliente
  ON crm.user_review (id_cliente);

COMMIT;
