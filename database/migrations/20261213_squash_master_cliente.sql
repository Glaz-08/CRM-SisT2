-- Complemento del squash: columnas de CRM en master.cliente.
-- Ejecutar como el dueño de master.cliente (en Neon: neondb_owner), después
-- de 20261213_squash_all.sql (que debe correr como dueño de las tablas crm).
BEGIN;

DO $$
DECLARE
  id_persona INTEGER;
BEGIN
  IF to_regclass('master.cliente') IS NULL THEN
    RAISE NOTICE 'master.cliente no existe: nada que hacer';
    RETURN;
  END IF;

  SELECT id_tipo_cliente INTO id_persona
    FROM crm.tipo_cliente WHERE codigo = 'persona';
  IF id_persona IS NULL THEN
    RAISE EXCEPTION 'Falta crm.tipo_cliente: aplica primero 20261213_squash_all.sql';
  END IF;

  EXECUTE 'ALTER TABLE master.cliente ADD COLUMN IF NOT EXISTS id_tipo_cliente INTEGER';
  EXECUTE 'ALTER TABLE master.cliente ADD COLUMN IF NOT EXISTS fecha_registro DATE';
  EXECUTE format(
    'UPDATE master.cliente SET id_tipo_cliente = %s WHERE id_tipo_cliente IS NULL',
    id_persona
  );
  EXECUTE format(
    'ALTER TABLE master.cliente ALTER COLUMN id_tipo_cliente SET DEFAULT %s',
    id_persona
  );
  EXECUTE 'ALTER TABLE master.cliente ALTER COLUMN fecha_registro SET DEFAULT CURRENT_DATE';

  IF to_regclass('ecommerce_ventas.ecom_pedido') IS NOT NULL THEN
    EXECUTE 'UPDATE master.cliente c
                SET fecha_registro = p.primera
               FROM (
                 SELECT id_cliente, MIN(fecha_pedido) AS primera
                   FROM ecommerce_ventas.ecom_pedido
                  GROUP BY id_cliente
               ) p
              WHERE p.id_cliente = c.id_cliente
                AND c.fecha_registro IS NULL';
  END IF;

  EXECUTE 'UPDATE master.cliente SET fecha_registro = CURRENT_DATE WHERE fecha_registro IS NULL';
  EXECUTE 'ALTER TABLE master.cliente ALTER COLUMN id_tipo_cliente SET NOT NULL';
  EXECUTE 'ALTER TABLE master.cliente ALTER COLUMN fecha_registro SET NOT NULL';

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_cliente_tipo_cliente'
  ) THEN
    IF has_table_privilege(current_user, 'crm.tipo_cliente', 'REFERENCES') THEN
      EXECUTE 'ALTER TABLE master.cliente
                 ADD CONSTRAINT fk_cliente_tipo_cliente
                 FOREIGN KEY (id_tipo_cliente)
                 REFERENCES crm.tipo_cliente (id_tipo_cliente)';
    ELSE
      RAISE NOTICE 'Sin REFERENCES en crm.tipo_cliente: se omite la FK';
    END IF;
  END IF;
END $$;

COMMIT;
