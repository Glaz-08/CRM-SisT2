-- Seed demo: 5 interacciones por cada uno de los 5 clientes del seed 01.
-- Genera 25 interacciones, 25 seguimientos, su historial de estado y las
-- encuestas de recepción pendientes.
-- Ejecutar como dueño de las tablas crm (Neon: si2_22026).
-- Idempotente: usa el prefijo [SEED] en el detalle.
BEGIN;

-- 1. Interacciones (5 por cliente, tipos/canales/resultados variados).
INSERT INTO crm.interaccion_crm
  (id_cliente, id_empleado, fecha, id_canal, id_tipo, id_resultado,
   origen_tipo, origen_id, detalle)
SELECT cl.id_cliente, v.id_empleado, CURRENT_DATE - v.dias,
       ca.id_canal, ti.id_tipo, re.id_resultado,
       v.origen_tipo, v.origen_id, '[SEED] ' || v.detalle
FROM (VALUES
  -- Ana Pérez
  ('40.000.001-1', 'whatsapp',          'whatsapp', 'interesado',       10, NULL::text, NULL::text, 8, 'Consulta por despacho'),
  ('40.000.001-1', 'email',             'email',    'contactado',        8, NULL::text, NULL::text, 8, 'Envío de catálogo'),
  ('40.000.001-1', 'llamada',           'llamada',  'no_contactado',     6, NULL::text, NULL::text, 8, 'Llamada de seguimiento'),
  ('40.000.001-1', 'entrega',           'sistema',  NULL,                4, 'guia',      'GD-SEED-01', 10, 'Pedido entregado'),
  ('40.000.001-1', 'encuesta_recepcion','portal',   'me_llego_bien',     3, 'pedido',    '50001',      8, 'Cliente calificó la entrega'),
  -- Bruno Díaz
  ('40.000.002-2', 'whatsapp',          'whatsapp', 'interesado',       12, NULL::text, NULL::text, 10, 'Consulta de stock'),
  ('40.000.002-2', 'llamada',           'llamada',  'contactado',        9, NULL::text, NULL::text, 8, 'Llamada comercial'),
  ('40.000.002-2', 'carrito_abandonado', 'sistema', NULL,                7, NULL::text, NULL::text, 10, 'Carrito sin compra'),
  ('40.000.002-2', 'pago_pendiente',    'sistema',  NULL,                5, 'pedido',    '50002',      10, 'Pago pendiente'),
  ('40.000.002-2', 'entrega_fallida',   'sistema',  NULL,                2, 'guia',      'GD-SEED-02', 10, 'Entrega fallida'),
  -- Carla Soto
  ('40.000.003-3', 'email',             'email',    'interesado',       20, NULL::text, NULL::text, 8, 'Consulta de precios'),
  ('40.000.003-3', 'visita',            'presencial', 'contactado',     15, NULL::text, NULL::text, 8, 'Visita a tienda'),
  ('40.000.003-3', 'reclamo_creado',    'sistema',  NULL,               10, 'reclamo',   '7001',       8, 'Reclamo por producto'),
  ('40.000.003-3', 'reclamo_cerrado',   'sistema',  NULL,                6, 'reclamo',   '7001',       8, 'Reclamo resuelto'),
  ('40.000.003-3', 'pedido_creado',     'sistema',  NULL,                3, 'pedido',    '50003',      8, 'Nuevo pedido'),
  -- Diego Rojas
  ('40.000.004-4', 'whatsapp',          'whatsapp', 'contactado',       25, NULL::text, NULL::text, 10, 'Primer contacto'),
  ('40.000.004-4', 'llamada',           'llamada',  'no_interesado',    18, NULL::text, NULL::text, 10, 'Llamada sin interés'),
  ('40.000.004-4', 'entrega',           'sistema',  NULL,               12, 'guia',      'GD-SEED-04', 10, 'Pedido entregado'),
  ('40.000.004-4', 'encuesta_recepcion','portal',   'no_me_llego_bien', 10, 'pedido',    '50004',      8, 'Cliente reportó problema'),
  ('40.000.004-4', 'pedido_cancelado',  'sistema',  NULL,                1, 'pedido',    '50005',      10, 'Pedido cancelado'),
  -- Empresa Andina
  ('40.000.005-5', 'email',             'email',    'contactado',       30, NULL::text, NULL::text, 8, 'Contacto inicial'),
  ('40.000.005-5', 'whatsapp',          'whatsapp', 'interesado',       22, NULL::text, NULL::text, 8, 'Seguimiento comercial'),
  ('40.000.005-5', 'entrega_fallida',   'sistema',  NULL,               14, 'guia',      'GD-SEED-05', 10, 'Entrega fallida'),
  ('40.000.005-5', 'reclamo_creado',    'sistema',  NULL,                8, 'reclamo',   '7005',       8, 'Reclamo de empresa'),
  ('40.000.005-5', 'llamada',           'llamada',  'resuelto',          4, NULL::text, NULL::text, 8, 'Caso resuelto')
) AS v(rut, tipo, canal, resultado, dias, origen_tipo, origen_id, id_empleado, detalle)
JOIN master.cliente cl ON cl.rut = v.rut
JOIN crm.tipo_interaccion ti ON ti.codigo = v.tipo
JOIN crm.canal ca ON ca.codigo = v.canal
LEFT JOIN crm.resultado re ON re.codigo = v.resultado
WHERE NOT EXISTS (
  SELECT 1 FROM crm.interaccion_crm x
  WHERE x.id_cliente = cl.id_cliente
    AND x.detalle = '[SEED] ' || v.detalle
);

-- 2. Un seguimiento por interacción, con acción/prioridad según el tipo.
INSERT INTO crm.seguimiento_crm
  (id_interaccion, fecha_programada, accion_requerida, id_estado,
   id_accion, detalle_accion, prioridad, fecha_vencimiento,
   id_empleado_asignado, intentos, id_interaccion_origen)
SELECT i.id_interaccion, i.fecha + 3, a.nombre, e.id_estado,
       a.id_accion, 'Seed demo',
       CASE a.codigo
         WHEN 'derivar_postventa' THEN 'alta'
         WHEN 'verificar_despacho' THEN 'alta'
         WHEN 'cerrar_caso' THEN 'baja'
         WHEN 'enviar_whatsapp' THEN 'baja'
         ELSE 'media'
       END,
       i.fecha + 5, i.id_empleado, 0, i.id_interaccion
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
WHERE i.detalle LIKE '[SEED]%'
  AND NOT EXISTS (
    SELECT 1 FROM crm.seguimiento_crm s WHERE s.id_interaccion = i.id_interaccion
  );

-- 3. Estado inicial en el historial de cada seguimiento.
INSERT INTO crm.seguimiento_estado_hist
  (id_seguimiento, id_estado_anterior, id_estado_nuevo, responsable)
SELECT s.id_seguimiento_crm, NULL, s.id_estado, 'seed'
FROM crm.seguimiento_crm s
JOIN crm.interaccion_crm i ON i.id_interaccion = s.id_interaccion
WHERE i.detalle LIKE '[SEED]%'
  AND NOT EXISTS (
    SELECT 1 FROM crm.seguimiento_estado_hist h
    WHERE h.id_seguimiento = s.id_seguimiento_crm
  );

-- 4. Historial 360° por interacción (con origen y pedido/reclamo/guía).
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
WHERE i.detalle LIKE '[SEED]%'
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
  AND i.detalle LIKE '[SEED]%'
ON CONFLICT (id_interaccion) DO NOTHING;

COMMIT;
