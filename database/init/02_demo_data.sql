-- Datos mínimos para probar el CRM en la base local (nunca en la compartida).
-- master.cliente se crea en 00_master_stub.sql.
INSERT INTO master.cliente (rut, nombre, correo)
SELECT v.rut, v.nombre, v.correo
FROM (VALUES
  ('11.111.111-1', 'Cliente Demo Uno', 'uno@demo.cl'),
  ('22.222.222-2', 'Cliente Demo Dos', 'dos@demo.cl')
) AS v(rut, nombre, correo)
WHERE NOT EXISTS (SELECT 1 FROM master.cliente c WHERE c.rut = v.rut);

INSERT INTO crm.empleado_perfil (id_empleado, tipo) VALUES
  (8, 'interno'),
  (10, 'externo')
ON CONFLICT (id_empleado) DO NOTHING;

INSERT INTO crm.interaccion_crm
  (id_cliente, id_empleado, fecha, id_canal, id_tipo, id_resultado, detalle,
   id_estado, id_empleado_asignado)
SELECT 1, 10, CURRENT_DATE, c.id_canal, t.id_tipo, r.id_resultado,
       'Entrega detectada por tracking (demo)',
       ei.id_estado, 8
FROM crm.canal c, crm.tipo_interaccion t, crm.resultado r,
     crm.estado_interaccion ei
WHERE c.codigo = 'sistema'
  AND t.codigo = 'entrega'
  AND r.codigo = 'contactado'
  AND ei.codigo = 'en_gestion'
  AND NOT EXISTS (SELECT 1 FROM crm.interaccion_crm WHERE id_cliente = 1);

-- Seguimiento pendiente vencido: lo usa la tarea 2A.4 de la demo local.
INSERT INTO crm.seguimiento_crm
  (id_interaccion, fecha_programada, accion_requerida, id_estado, prioridad,
   fecha_vencimiento, id_empleado_asignado, intentos)
SELECT i.id_interaccion, CURRENT_DATE - 3, 'Llamar al cliente',
       e.id_estado, 'alta', CURRENT_DATE - 1, 8, 1
FROM crm.interaccion_crm i, crm.estado_seguimiento e
WHERE i.id_cliente = 1
  AND e.codigo = 'pendiente'
  AND NOT EXISTS (SELECT 1 FROM crm.seguimiento_crm);
