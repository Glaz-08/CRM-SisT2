-- Demo completa (solo base local): clientes, compras, reclamos, segmentos,
-- encuesta pendiente y un caso de reclamo. Idempotente.
INSERT INTO master.cliente (rut, nombre, correo, id_tipo_cliente)
SELECT '33.333.333-3', 'Empresa Demo', 'empresa@demo.cl',
       (SELECT id_tipo_cliente FROM crm.tipo_cliente WHERE codigo = 'empresa')
WHERE NOT EXISTS (SELECT 1 FROM master.cliente WHERE rut = '33.333.333-3');

INSERT INTO ecommerce_ventas.ecom_pedido
  (id_pedido, id_cliente, fecha_pedido, monto_total, estado, metodo_pago)
SELECT v.id, v.cliente, CURRENT_DATE - v.dias, v.monto, v.estado, 'tarjeta'
FROM (VALUES
  (1601, 1, 120, 60000, 'Pagada'),
  (1602, 1, 90, 60000, 'Pagada'),
  (1603, 1, 30, 60000, 'Pagada'),
  (1604, 1, 5, 60000, 'Pagada'),
  (1701, 2, 4, 15000, 'Pagada'),
  (1801, 3, 60, 10000, 'Pagada'),
  (1802, 3, 30, 10000, 'Pagada'),
  (1803, 3, 2, 10000, 'Pendiente')
) AS v(id, cliente, dias, monto, estado)
WHERE NOT EXISTS (SELECT 1 FROM ecommerce_ventas.ecom_pedido p WHERE p.id_pedido = v.id);

INSERT INTO ecommerce_ventas.ecom_detalle_pedido
  (id_pedido, id_producto, cantidad, precio_unitario)
SELECT v.pedido, v.producto, v.cantidad, v.precio
FROM (VALUES
  (1601, 1, 3, 20000), (1602, 1, 3, 20000), (1603, 1, 3, 20000), (1604, 1, 3, 20000),
  (1701, 2, 1, 15000),
  (1801, 3, 1, 10000), (1802, 3, 1, 10000), (1803, 3, 1, 10000)
) AS v(pedido, producto, cantidad, precio)
WHERE NOT EXISTS (
  SELECT 1 FROM ecommerce_ventas.ecom_detalle_pedido d WHERE d.id_pedido = v.pedido
);

INSERT INTO ecommerce_ventas.ecom_carrito (id_cliente, fecha_creacion)
SELECT 2, now() - interval '3 days'
WHERE NOT EXISTS (SELECT 1 FROM ecommerce_ventas.ecom_carrito WHERE id_cliente = 2);

INSERT INTO ecommerce_ventas.ecom_detalle_carrito (id_carrito, id_producto, cantidad)
SELECT c.id_carrito, 2, 2
FROM ecommerce_ventas.ecom_carrito c
WHERE c.id_cliente = 2
  AND NOT EXISTS (
    SELECT 1 FROM ecommerce_ventas.ecom_detalle_carrito d WHERE d.id_carrito = c.id_carrito
  );

INSERT INTO postventa.reclamo (id_venta, id_cliente, motivo, estado)
SELECT 1602, 1, 'Producto con daño', 'Cerrado'
WHERE NOT EXISTS (SELECT 1 FROM postventa.reclamo WHERE id_cliente = 1);

INSERT INTO postventa.reembolso (id_reclamo, monto_reembolsado, estado)
SELECT r.id_reclamo, 60000, 'Aprobado'
FROM postventa.reclamo r
WHERE r.id_cliente = 1
  AND NOT EXISTS (SELECT 1 FROM postventa.reembolso re WHERE re.id_reclamo = r.id_reclamo);

INSERT INTO postventa.devolucion
  (id_reclamo, id_detalle_ped, id_producto, cantidad, fecha_devolucion, motivo)
SELECT r.id_reclamo, 1, 101, 1, CURRENT_DATE - 5, 'Producto con piezas faltantes'
FROM postventa.reclamo r
WHERE r.id_cliente = 1
  AND NOT EXISTS (SELECT 1 FROM postventa.devolucion d WHERE d.id_reclamo = r.id_reclamo);

INSERT INTO postventa.cambio_producto (id_reclamo, id_producto_nuevo, justificacion)
SELECT r.id_reclamo, 102, 'Cambio por talla incorrecta'
FROM postventa.reclamo r
WHERE r.id_cliente = 1
  AND NOT EXISTS (SELECT 1 FROM postventa.cambio_producto c WHERE c.id_reclamo = r.id_reclamo);

INSERT INTO crm.cliente_segmento
  (id_cliente, pedidos, unidades, unidades_por_pedido, ticket_promedio,
   gasto_total, reclamos, tasa_reclamos, entregas_fallidas, dias_recompra,
   satisfaccion, volumen, frecuencia, poder_adquisitivo, vigencia,
   indice_potencial, tramo, es_potencial)
SELECT c.id_cliente, v.pedidos, v.unidades, v.upp, v.ticket, v.gasto,
       v.reclamos, v.tasa, v.fallidas, NULL,
       v.satisfaccion, v.volumen, v.frecuencia, v.poder, v.vigencia,
       v.indice, v.tramo, v.potencial
FROM (VALUES
  (1, 4, 12, 3.00, 60000, 240000, 1, 25.00, 0,
   'satisfecho', 'Media', 'Baja', 'Alta', 'Activo', 68.00, 'medio', TRUE),
  (2, 1, 1, 1.00, 15000, 15000, 0, 0.00, 0,
   'Sin datos', 'Sin datos', 'Baja', 'Baja', 'Nuevo', 22.00, 'bajo', FALSE),
  (3, 3, 3, 1.00, 10000, 30000, 0, 0.00, 0,
   'muy_satisfecho', 'Baja', 'Media', 'Baja', 'Activo', 30.00, 'bajo', FALSE)
) AS v(cliente, pedidos, unidades, upp, ticket, gasto, reclamos, tasa, fallidas,
       satisfaccion, volumen, frecuencia, poder, vigencia, indice, tramo, potencial)
JOIN master.cliente c ON c.id_cliente = v.cliente
ON CONFLICT (id_cliente) DO NOTHING;

-- Reseñas de los clientes demo (satisfacción declarada por pedido).
INSERT INTO crm.user_review (id_pedido, id_cliente, comentario, calificacion)
SELECT v.pedido, v.cliente, v.comentario, v.calificacion
FROM (VALUES
  (1602, 1, 'Llegó con una pieza faltante pero lo resolvieron rápido', 3.5),
  (1603, 1, 'Buena calidad, volvería a comprar', 4.5),
  (1802, 3, 'Todo en orden y llegó antes de lo esperado', 4.0)
) AS v(pedido, cliente, comentario, calificacion)
ON CONFLICT (id_pedido, id_cliente) DO NOTHING;

-- Encuesta pendiente ligada a la interacción de entrega del demo base.
INSERT INTO crm.encuesta_recepcion (id_interaccion, id_cliente, id_pedido)
SELECT i.id_interaccion, i.id_cliente, '1604'
FROM crm.interaccion_crm i
WHERE i.id_cliente = 1
  AND NOT EXISTS (SELECT 1 FROM crm.encuesta_recepcion);

-- Caso de reclamo creado automáticamente para el demo.
INSERT INTO crm.interaccion_crm
  (id_cliente, id_empleado, fecha, id_canal, id_tipo, origen_tipo, origen_id,
   detalle, id_estado)
SELECT 1, 10, CURRENT_DATE - 1, c.id_canal, t.id_tipo, 'reclamo',
       r.id_reclamo::text, 'Reclamo #' || r.id_reclamo || ' creado en Postventa',
       ei.id_estado
FROM crm.canal c, crm.tipo_interaccion t, postventa.reclamo r,
     crm.estado_interaccion ei
WHERE c.codigo = 'sistema'
  AND t.codigo = 'reclamo_creado'
  AND r.id_cliente = 1
  AND ei.codigo = 'registrada'
  AND NOT EXISTS (
    SELECT 1 FROM crm.interaccion_crm x
    WHERE x.origen_tipo = 'reclamo' AND x.origen_id = r.id_reclamo::text
  );
