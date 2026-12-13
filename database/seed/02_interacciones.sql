-- Seed demo: 5 interacciones por cada uno de los 5 clientes del seed 01.
-- 25 interacciones con notas reales, 25 seguimientos, historial de estados
-- (incluyendo transiciones) y encuestas de recepción.
-- Ejecutar como dueño de las tablas crm (Neon: si2_22026).
-- Idempotente: compara el detalle y los clientes 40.000.*
BEGIN;

-- 1. Interacciones.
INSERT INTO crm.interaccion_crm
  (id_cliente, id_empleado, fecha, id_canal, id_tipo, id_resultado,
   origen_tipo, origen_id, detalle, id_estado, id_empleado_asignado)
SELECT cl.id_cliente, v.id_empleado, CURRENT_DATE - v.dias,
       ca.id_canal, ti.id_tipo, re.id_resultado,
       v.origen_tipo, v.origen_id, v.detalle,
       ei.id_estado, v.id_empleado
FROM (VALUES
  -- Ana Pérez
  ('40.000.001-8', 'whatsapp',          'whatsapp', 'interesado',       10, NULL::text, NULL::text, 8, 'Escribió por WhatsApp por la demora del pedido #50001; se envió el tracking.'),
  ('40.000.001-8', 'email',             'email',    'contactado',        8, NULL::text, NULL::text, 8, 'Se envió catálogo de sets de temporada; pidió cotización por 3 unidades.'),
  ('40.000.001-8', 'llamada',           'llamada',  'no_contactado',     6, NULL::text, NULL::text, 8, 'Se llamó dos veces sin respuesta; se dejó mensaje de voz.'),
  ('40.000.001-8', 'entrega',           'sistema',  NULL,                4, 'guia',      'GD-88001', 10, 'Entrega conforme de la guía GD-88001 (pedido #50001).'),
  ('40.000.001-8', 'encuesta_recepcion','portal',   'me_llego_bien',     3, 'pedido',    '50001',      8, 'Encuesta: llegó bien, embalaje en buen estado.'),
  -- Bruno Díaz
  ('40.000.002-6', 'whatsapp',          'whatsapp', 'interesado',       12, NULL::text, NULL::text, 10, 'Consultó stock del set City; se confirmó disponibilidad.'),
  ('40.000.002-6', 'llamada',           'llamada',  'contactado',        9, NULL::text, NULL::text, 8, 'Se llamó para cerrar la compra; pidió pensarlo hasta el viernes.'),
  ('40.000.002-6', 'carrito_abandonado', 'sistema', NULL,                7, NULL::text, NULL::text, 10, 'Carrito con 2 sets sin pagar; se enviará recordatorio.'),
  ('40.000.002-6', 'pago_pendiente',    'sistema',  NULL,                5, 'pedido',    '50002',      10, 'Pedido #50002 quedó pendiente de transferencia.'),
  ('40.000.002-6', 'entrega_fallida',   'sistema',  NULL,                2, 'guia',      'GD-88002', 10, 'Guía GD-88002: nadie recibió en el domicilio.'),
  -- Carla Soto
  ('40.000.003-4', 'email',             'email',    'interesado',       20, NULL::text, NULL::text, 8, 'Consultó precios por correo; se envió lista y promoción.'),
  ('40.000.003-4', 'visita',            'presencial', 'contactado',     15, NULL::text, NULL::text, 8, 'Visitó la tienda y compró un set adicional.'),
  ('40.000.003-4', 'reclamo_creado',    'sistema',  NULL,               10, 'reclamo',   '7001',       8, 'Reclamo por color distinto al publicado (pedido #50003).'),
  ('40.000.003-4', 'reclamo_cerrado',   'sistema',  NULL,                6, 'reclamo',   '7001',       8, 'Reclamo resuelto con reembolso parcial.'),
  ('40.000.003-4', 'pedido_creado',     'sistema',  NULL,                3, 'pedido',    '50003',      8, 'Nuevo pedido #50003 confirmado en E-Commerce.'),
  -- Diego Rojas
  ('40.000.004-2', 'whatsapp',          'whatsapp', 'contactado',       25, NULL::text, NULL::text, 10, 'Primer contacto por WhatsApp; pidió información de despacho.'),
  ('40.000.004-2', 'llamada',           'llamada',  'no_interesado',    18, NULL::text, NULL::text, 10, 'Llamada: no está interesado por ahora.'),
  ('40.000.004-2', 'entrega',           'sistema',  NULL,               12, 'guia',      'GD-88004', 10, 'Entrega de la guía GD-88004 (pedido #50004).'),
  ('40.000.004-2', 'encuesta_recepcion','portal',   'no_me_llego_bien', 10, 'pedido',    '50004',      8, 'Encuesta: el producto llegó con daños.'),
  ('40.000.004-2', 'pedido_cancelado',  'sistema',  NULL,                1, 'pedido',    '50005',      10, 'Pedido #50005 cancelado por el cliente.'),
  -- Empresa Andina
  ('40.000.005-0', 'email',             'email',    'contactado',       30, NULL::text, NULL::text, 8, 'Contacto inicial por correo; solicitan cuenta corporativa.'),
  ('40.000.005-0', 'whatsapp',          'whatsapp', 'interesado',       22, NULL::text, NULL::text, 8, 'Enviaron orden de compra; se coordinó despacho.'),
  ('40.000.005-0', 'entrega_fallida',   'sistema',  NULL,               14, 'guia',      'GD-88005', 10, 'Guía GD-88005: dirección incompleta.'),
  ('40.000.005-0', 'reclamo_creado',    'sistema',  NULL,                8, 'reclamo',   '7005',       8, 'Reclamo por factura faltante (pedido #50006).'),
  ('40.000.005-0', 'llamada',           'llamada',  'resuelto',          4, NULL::text, NULL::text, 8, 'Se resolvió el reclamo y se confirmó la recompra.')
) AS v(rut, tipo, canal, resultado, dias, origen_tipo, origen_id, id_empleado, detalle)
JOIN master.cliente cl ON cl.rut = v.rut
JOIN crm.tipo_interaccion ti ON ti.codigo = v.tipo
JOIN crm.canal ca ON ca.codigo = v.canal
LEFT JOIN crm.resultado re ON re.codigo = v.resultado
JOIN crm.estado_interaccion ei ON ei.codigo = 'en_gestion'
WHERE NOT EXISTS (
  SELECT 1 FROM crm.interaccion_crm x
  WHERE x.id_cliente = cl.id_cliente
    AND x.detalle = v.detalle
);

-- 2. Un seguimiento por interacción, con nota concreta y acción según el tipo.
INSERT INTO crm.seguimiento_crm
  (id_interaccion, fecha_programada, accion_requerida, id_estado,
   id_accion, detalle_accion, prioridad, fecha_vencimiento,
   id_empleado_asignado, intentos, id_interaccion_origen)
SELECT i.id_interaccion, i.fecha + 3, a.nombre, e.id_estado,
       a.id_accion,
       CASE a.codigo
         WHEN 'enviar_encuesta' THEN 'Enviar la encuesta de recepción y esperar respuesta'
         WHEN 'derivar_postventa' THEN 'Adjuntar fotos y antecedentes y derivar a Postventa'
         WHEN 'verificar_despacho' THEN 'Contactar a Logística para reprogramar la entrega'
         WHEN 'enviar_whatsapp' THEN 'Enviar recordatorio del carrito con enlace de pago'
         WHEN 'enviar_email' THEN 'Enviar correo con los datos de transferencia'
         WHEN 'cerrar_caso' THEN 'Confirmar conformidad y cerrar el caso'
         ELSE 'Llamar para confirmar disponibilidad y cerrar la venta'
       END,
       CASE a.codigo
         WHEN 'derivar_postventa' THEN 'alta'
         WHEN 'verificar_despacho' THEN 'alta'
         WHEN 'cerrar_caso' THEN 'baja'
         WHEN 'enviar_whatsapp' THEN 'baja'
         ELSE 'media'
       END,
       i.fecha + 5, i.id_empleado, (i.id_interaccion % 3), i.id_interaccion
FROM crm.interaccion_crm i
JOIN crm.tipo_interaccion t ON t.id_tipo = i.id_tipo
JOIN crm.accion a ON a.codigo = CASE
  WHEN t.codigo = 'entrega' THEN 'enviar_encuesta'
  WHEN t.codigo LIKE 'reclamo%' THEN 'derivar_postventa'
  WHEN t.codigo = 'carrito_abandonado' THEN 'enviar_whatsapp'
  WHEN t.codigo = 'pago_pendiente' THEN 'enviar_email'
  WHEN t.codigo = 'entrega_fallida' THEN 'verificar_despacho'
  WHEN t.codigo = 'pedido_cancelado' THEN 'llamar'
  WHEN t.codigo = 'encuesta_recepcion' THEN 'cerrar_caso'
  ELSE 'llamar'
END
JOIN crm.estado_seguimiento e ON e.codigo = CASE (i.id_interaccion % 3)
  WHEN 0 THEN 'pendiente'
  WHEN 1 THEN 'en_proceso'
  ELSE 'completado'
END
WHERE i.id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%')
  AND NOT EXISTS (
    SELECT 1 FROM crm.seguimiento_crm s WHERE s.id_interaccion = i.id_interaccion
  );

-- 3. Historial: todo nace pendiente; luego se agregan las transiciones.
INSERT INTO crm.seguimiento_estado_hist
  (id_seguimiento, id_estado_anterior, id_estado_nuevo, responsable)
SELECT s.id_seguimiento_crm, NULL, pend.id_estado, COALESCE(s.id_empleado_asignado::text, 'Sistema')
FROM crm.seguimiento_crm s
JOIN crm.interaccion_crm i ON i.id_interaccion = s.id_interaccion
JOIN crm.estado_seguimiento pend ON pend.codigo = 'pendiente'
WHERE i.id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%')
  AND NOT EXISTS (
    SELECT 1 FROM crm.seguimiento_estado_hist h
    WHERE h.id_seguimiento = s.id_seguimiento_crm
  );

-- pendiente -> en_proceso para los que están en proceso o completados.
INSERT INTO crm.seguimiento_estado_hist
  (id_seguimiento, id_estado_anterior, id_estado_nuevo, responsable)
SELECT s.id_seguimiento_crm, pend.id_estado, proc.id_estado, COALESCE(s.id_empleado_asignado::text, 'Sistema')
FROM crm.seguimiento_crm s
JOIN crm.interaccion_crm i ON i.id_interaccion = s.id_interaccion
JOIN crm.estado_seguimiento actual ON actual.id_estado = s.id_estado
JOIN crm.estado_seguimiento pend ON pend.codigo = 'pendiente'
JOIN crm.estado_seguimiento proc ON proc.codigo = 'en_proceso'
WHERE i.id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%')
  AND actual.codigo IN ('en_proceso', 'completado')
  AND NOT EXISTS (
    SELECT 1 FROM crm.seguimiento_estado_hist h
    WHERE h.id_seguimiento = s.id_seguimiento_crm
      AND h.id_estado_nuevo = proc.id_estado
  );

-- en_proceso -> completado para los completados.
INSERT INTO crm.seguimiento_estado_hist
  (id_seguimiento, id_estado_anterior, id_estado_nuevo, responsable)
SELECT s.id_seguimiento_crm, proc.id_estado, comp.id_estado, COALESCE(s.id_empleado_asignado::text, 'Sistema')
FROM crm.seguimiento_crm s
JOIN crm.interaccion_crm i ON i.id_interaccion = s.id_interaccion
JOIN crm.estado_seguimiento actual ON actual.id_estado = s.id_estado
JOIN crm.estado_seguimiento proc ON proc.codigo = 'en_proceso'
JOIN crm.estado_seguimiento comp ON comp.codigo = 'completado'
WHERE i.id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%')
  AND actual.codigo = 'completado'
  AND NOT EXISTS (
    SELECT 1 FROM crm.seguimiento_estado_hist h
    WHERE h.id_seguimiento = s.id_seguimiento_crm
      AND h.id_estado_nuevo = comp.id_estado
  );

-- 4. Historial 360° por interacción.
INSERT INTO crm.historial_cliente
  (id_cliente, fecha, tipo_evento, descripcion, origen, origen_id)
SELECT i.id_cliente, i.fecha, 'interaccion_' || t.codigo, i.detalle,
       CASE
         WHEN t.codigo LIKE 'reclamo%' THEN 'Postventa'
         WHEN t.codigo LIKE 'entrega%' THEN 'Logística'
         WHEN t.codigo IN ('pedido_creado', 'carrito_abandonado',
                           'pago_pendiente', 'pedido_cancelado') THEN 'E-Commerce'
         ELSE 'CRM'
       END,
       i.origen_id
FROM crm.interaccion_crm i
JOIN crm.tipo_interaccion t ON t.id_tipo = i.id_tipo
WHERE i.id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%')
  AND NOT EXISTS (
    SELECT 1 FROM crm.historial_cliente h
    WHERE h.id_cliente = i.id_cliente AND h.descripcion = i.detalle
  );

-- 5. Encuesta pendiente para cada interacción de entrega.
INSERT INTO crm.encuesta_recepcion
  (id_interaccion, id_cliente, id_pedido, estado)
SELECT i.id_interaccion, i.id_cliente,
       COALESCE(i.origen_id, 'sin-pedido'), 'pendiente'
FROM crm.interaccion_crm i
JOIN crm.tipo_interaccion t ON t.id_tipo = i.id_tipo
WHERE t.codigo = 'entrega'
  AND i.id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%')
ON CONFLICT (id_interaccion) DO NOTHING;

COMMIT;
