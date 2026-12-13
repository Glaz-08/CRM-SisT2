-- Seed demo: 5 clientes con tipo y fecha de registro.
-- Ejecutar como dueño de master.cliente (Neon: neondb_owner).
-- Idempotente: no duplica clientes con el mismo RUT.
BEGIN;

INSERT INTO master.cliente
  (rut, nombre, correo, id_tipo_cliente, fecha_registro)
SELECT v.rut, v.nombre, v.correo,
       tc.id_tipo_cliente, CURRENT_DATE - v.dias
FROM (VALUES
  ('40.000.001-8', 'Ana Pérez',      'ana.perez@demo.cl',     'persona', 120),
  ('40.000.002-6', 'Bruno Díaz',     'bruno.diaz@demo.cl',    'persona', 90),
  ('40.000.003-4', 'Carla Soto',     'carla.soto@demo.cl',    'persona', 60),
  ('40.000.004-2', 'Diego Rojas',    'diego.rojas@demo.cl',   'persona', 30),
  ('40.000.005-0', 'Empresa Andina', 'empresa@demo.cl',       'empresa', 180)
) AS v(rut, nombre, correo, tipo, dias)
JOIN crm.tipo_cliente tc ON tc.codigo = v.tipo
WHERE NOT EXISTS (
  SELECT 1 FROM master.cliente c WHERE c.rut = v.rut
);

COMMIT;
