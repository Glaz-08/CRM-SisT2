-- Datos mínimos para probar el CRM en la base local (nunca en la compartida).
-- El stub de master.cliente solo existe en esta base desechable.
CREATE SCHEMA IF NOT EXISTS master;

CREATE TABLE IF NOT EXISTS master.cliente (
  id_cliente INTEGER PRIMARY KEY,
  rut TEXT NOT NULL,
  nombre TEXT NOT NULL,
  correo TEXT
);

INSERT INTO master.cliente (id_cliente, rut, nombre, correo) VALUES
  (1, '11.111.111-1', 'Cliente Demo Uno', 'uno@demo.cl'),
  (2, '22.222.222-2', 'Cliente Demo Dos', 'dos@demo.cl')
ON CONFLICT (id_cliente) DO NOTHING;

INSERT INTO crm.empleado_perfil (id_empleado, tipo) VALUES
  (8, 'interno'),
  (10, 'externo')
ON CONFLICT (id_empleado) DO NOTHING;

INSERT INTO crm.interaccion_crm
  (id_cliente, id_empleado, fecha, id_canal, id_tipo, id_resultado, detalle)
SELECT 1, 10, CURRENT_DATE, c.id_canal, t.id_tipo, r.id_resultado,
       'Entrega detectada por tracking (demo)'
FROM crm.canal c, crm.tipo_interaccion t, crm.resultado r
WHERE c.codigo = 'sistema'
  AND t.codigo = 'entrega'
  AND r.codigo = 'contactado'
  AND NOT EXISTS (SELECT 1 FROM crm.interaccion_crm WHERE id_cliente = 1);
