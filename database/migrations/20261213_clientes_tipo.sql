-- Tarea 1D.1: tipo de cliente y fecha de registro en master.cliente.
-- master.cliente es compartida: las columnas nuevas llevan default para no
-- romper los INSERT de E-Commerce y los demás módulos.
BEGIN;

CREATE TABLE IF NOT EXISTS crm.tipo_cliente (
  id_tipo_cliente INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO crm.tipo_cliente (codigo, nombre) VALUES
  ('persona', 'Persona'),
  ('empresa', 'Empresa')
ON CONFLICT (codigo) DO NOTHING;

ALTER TABLE master.cliente
  ADD COLUMN IF NOT EXISTS id_tipo_cliente INTEGER,
  ADD COLUMN IF NOT EXISTS fecha_registro DATE;

-- Las columnas nuevas con default para los INSERT de otros módulos.
DO $$
DECLARE
  id_persona INTEGER;
BEGIN
  SELECT id_tipo_cliente INTO id_persona
  FROM crm.tipo_cliente WHERE codigo = 'persona';
  EXECUTE format(
    'ALTER TABLE master.cliente ALTER COLUMN id_tipo_cliente SET DEFAULT %s',
    id_persona
  );
END $$;

ALTER TABLE master.cliente
  ALTER COLUMN fecha_registro SET DEFAULT CURRENT_DATE;

UPDATE master.cliente
SET id_tipo_cliente = (
  SELECT id_tipo_cliente FROM crm.tipo_cliente WHERE codigo = 'persona'
)
WHERE id_tipo_cliente IS NULL;

-- Clientes existentes: fecha de registro = primer pedido de E-Commerce.
DO $$
BEGIN
  IF to_regclass('ecommerce_ventas.ecom_pedido') IS NOT NULL THEN
    UPDATE master.cliente c
    SET fecha_registro = p.primera
    FROM (
      SELECT id_cliente, MIN(fecha_pedido) AS primera
      FROM ecommerce_ventas.ecom_pedido
      GROUP BY id_cliente
    ) p
    WHERE p.id_cliente = c.id_cliente
      AND c.fecha_registro IS NULL;
  END IF;
END $$;

UPDATE master.cliente
SET fecha_registro = CURRENT_DATE
WHERE fecha_registro IS NULL;

ALTER TABLE master.cliente
  ALTER COLUMN id_tipo_cliente SET NOT NULL,
  ALTER COLUMN fecha_registro SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_cliente_tipo_cliente'
  ) THEN
    ALTER TABLE master.cliente
      ADD CONSTRAINT fk_cliente_tipo_cliente
      FOREIGN KEY (id_tipo_cliente)
      REFERENCES crm.tipo_cliente (id_tipo_cliente);
  END IF;
END $$;

COMMIT;
