-- Cambia la clave de crm.cliente_credencial de id_cliente a email.
-- Ejecutar UNA VEZ como dueño de la tabla (si2_22026) o un superusuario de Neon.
-- El usuario neondb_owner no puede hacer ALTER TABLE: no es owner de la tabla.
BEGIN;

ALTER TABLE crm.cliente_credencial ADD COLUMN IF NOT EXISTS email TEXT;

UPDATE crm.cliente_credencial c
SET email = lower(btrim(m.correo))
FROM master.cliente m
WHERE m.id_cliente = c.id_cliente
  AND (c.email IS NULL OR btrim(c.email) = '');

ALTER TABLE crm.cliente_credencial ALTER COLUMN email SET NOT NULL;
ALTER TABLE crm.cliente_credencial DROP CONSTRAINT IF EXISTS cliente_credencial_pkey;
ALTER TABLE crm.cliente_credencial ADD PRIMARY KEY (email);
ALTER TABLE crm.cliente_credencial DROP COLUMN IF EXISTS id_cliente;

COMMIT;
