-- Compras, carrito y reclamos realistas para los 5 clientes del seed.
-- Ejecutar como rol con INSERT en ecommerce_ventas y postventa (Neon:
-- neondb_owner). Idempotente por id_pedido / id_venta.
BEGIN;

-- 1. Pedidos: historias distintas por cliente.
INSERT INTO ecommerce_ventas.ecom_pedido
  (id_pedido, id_cliente, fecha_pedido, monto_total, estado, metodo_pago)
SELECT v.id, c.id_cliente, CURRENT_DATE - v.dias, v.monto, v.estado, v.metodo
FROM (VALUES
  -- Ana Pérez: cliente frecuente, ticket alto
  (90001, '40.000.001-8', 300, 45000,  'Pagada',    'tarjeta'),
  (90002, '40.000.001-8', 240, 62000,  'Pagada',    'tarjeta'),
  (90003, '40.000.001-8', 180, 38000,  'Pagada',    'transferencia'),
  (90004, '40.000.001-8', 120, 75000,  'Pagada',    'tarjeta'),
  (90005, '40.000.001-8', 90,  51000,  'Pagada',    'tarjeta'),
  (90006, '40.000.001-8', 45,  83000,  'Pagada',    'transferencia'),
  (90007, '40.000.001-8', 20,  47000,  'Pagada',    'tarjeta'),
  (90008, '40.000.001-8', 5,   69000,  'Pagada',    'tarjeta'),
  -- Bruno Díaz: comprador ocasional
  (90011, '40.000.002-6', 200, 12000,  'Pagada',    'tarjeta'),
  (90012, '40.000.002-6', 150, 18000,  'Pagada',    'tarjeta'),
  (90013, '40.000.002-6', 80,  9500,   'Cancelado', 'transferencia'),
  (90014, '40.000.002-6', 30,  22000,  'Pagada',    'tarjeta'),
  (90015, '40.000.002-6', 3,   15000,  'Pendiente', 'transferencia'),
  -- Carla Soto: ticket medio, compradora estable
  (90021, '40.000.003-4', 280, 30000,  'Pagada',    'tarjeta'),
  (90022, '40.000.003-4', 210, 45000,  'Pagada',    'tarjeta'),
  (90023, '40.000.003-4', 140, 28000,  'Pagada',    'transferencia'),
  (90024, '40.000.003-4', 70,  52000,  'Pagada',    'tarjeta'),
  (90025, '40.000.003-4', 40,  36000,  'Pagada',    'tarjeta'),
  (90026, '40.000.003-4', 15,  61000,  'Pagada',    'tarjeta'),
  (90027, '40.000.003-4', 2,   25000,  'Pagada',    'transferencia'),
  -- Diego Rojas: bajo volumen
  (90031, '40.000.004-2', 160, 9000,   'Pagada',    'tarjeta'),
  (90032, '40.000.004-2', 100, 14000,  'Pagada',    'transferencia'),
  (90033, '40.000.004-2', 50,  7500,   'Cancelado', 'tarjeta'),
  (90034, '40.000.004-2', 7,   18000,  'Pagada',    'tarjeta'),
  -- Empresa Andina: cuenta grande
  (90041, '40.000.005-0', 330, 120000, 'Pagada',    'transferencia'),
  (90042, '40.000.005-0', 270, 98000,  'Pagada',    'transferencia'),
  (90043, '40.000.005-0', 200, 150000, 'Pagada',    'transferencia'),
  (90044, '40.000.005-0', 150, 87000,  'Pagada',    'transferencia'),
  (90045, '40.000.005-0', 100, 110000, 'Pagada',    'transferencia'),
  (90046, '40.000.005-0', 60,  135000, 'Pagada',    'transferencia'),
  (90047, '40.000.005-0', 30,  92000,  'Pagada',    'transferencia'),
  (90048, '40.000.005-0', 10,  160000, 'Pagada',    'transferencia'),
  (90049, '40.000.005-0', 2,   105000, 'Pagada',    'transferencia')
) AS v(id, rut, dias, monto, estado, metodo)
JOIN master.cliente c ON c.rut = v.rut
WHERE NOT EXISTS (
  SELECT 1 FROM ecommerce_ventas.ecom_pedido p WHERE p.id_pedido = v.id
);

-- 2. Detalle por pedido (unidades 1-4, productos 1-8).
INSERT INTO ecommerce_ventas.ecom_detalle_pedido
  (id_pedido, id_producto, cantidad, precio_unitario)
SELECT p.id_pedido,
       (p.id_pedido % 8) + 1,
       (p.id_pedido % 4) + 1,
       ROUND(p.monto_total / ((p.id_pedido % 4) + 1), 2)
FROM ecommerce_ventas.ecom_pedido p
JOIN master.cliente c ON c.id_cliente = p.id_cliente
WHERE c.rut LIKE '40.000.%'
  AND p.id_pedido BETWEEN 90001 AND 90049
  AND NOT EXISTS (
    SELECT 1 FROM ecommerce_ventas.ecom_detalle_pedido d
    WHERE d.id_pedido = p.id_pedido
  );

-- 3. Venta/factura de los pedidos que tendrán reclamo (FK de postventa).
INSERT INTO ecommerce_ventas.ecom_venta
  (id_venta, id_pedido, fecha_emision, folio_factura, total_neto)
SELECT p.id_pedido, p.id_pedido, p.fecha_pedido,
       'F-' || p.id_pedido,
       ROUND(p.monto_total / 1.19, 2)
FROM ecommerce_ventas.ecom_pedido p
JOIN master.cliente c ON c.id_cliente = p.id_cliente
WHERE c.rut LIKE '40.000.%'
  AND p.id_pedido IN (90003, 90004, 90011, 90022, 90031, 90042, 90046)
  AND NOT EXISTS (
    SELECT 1 FROM ecommerce_ventas.ecom_venta v WHERE v.id_pedido = p.id_pedido
  );

-- 4. Reclamos: abiertos, en revisión, cerrados y rechazados.
INSERT INTO postventa.reclamo (id_venta, id_cliente, motivo, estado)
SELECT v.id_venta, c.id_cliente, v.motivo, v.estado
FROM (VALUES
  (90003, '40.000.001-8', 'Producto llegó con una pieza faltante', 'Cerrado'),
  (90004, '40.000.001-8', 'Caja abollada y producto con rayas',    'Cerrado'),
  (90011, '40.000.002-6', 'No reconoce el cargo en la tarjeta',    'En revisión'),
  (90022, '40.000.003-4', 'Color distinto al publicado',           'Cerrado'),
  (90031, '40.000.004-2', 'Producto dañado en el transporte',      'Rechazado'),
  (90042, '40.000.005-0', 'Falta la factura de la compra',         'Cerrado'),
  (90046, '40.000.005-0', 'Entrega incompleta: faltó un set',      'Aprobado')
) AS v(id_venta, rut, motivo, estado)
JOIN master.cliente c ON c.rut = v.rut
WHERE NOT EXISTS (
  SELECT 1 FROM postventa.reclamo r WHERE r.id_venta = v.id_venta
);

-- 5. Reembolsos de los reclamos cerrados/aprobados.
INSERT INTO postventa.reembolso (id_reclamo, monto_reembolsado, estado)
SELECT r.id_reclamo, v.monto, 'Aprobado'
FROM (VALUES
  (90003, 45000),
  (90022, 30000),
  (90046, 120000)
) AS v(id_venta, monto)
JOIN postventa.reclamo r ON r.id_venta = v.id_venta
WHERE NOT EXISTS (
  SELECT 1 FROM postventa.reembolso re WHERE re.id_reclamo = r.id_reclamo
);

-- 6. Carrito abandonado de Bruno.
INSERT INTO ecommerce_ventas.ecom_carrito (id_cliente, fecha_creacion)
SELECT c.id_cliente, now() - interval '4 days'
FROM master.cliente c
WHERE c.rut = '40.000.002-6'
  AND NOT EXISTS (
    SELECT 1 FROM ecommerce_ventas.ecom_carrito ca WHERE ca.id_cliente = c.id_cliente
  );

INSERT INTO ecommerce_ventas.ecom_detalle_carrito (id_carrito, id_producto, cantidad)
SELECT ca.id_carrito, v.producto, v.cantidad
FROM ecommerce_ventas.ecom_carrito ca
JOIN master.cliente c ON c.id_cliente = ca.id_cliente
CROSS JOIN (VALUES (3, 2), (5, 1)) AS v(producto, cantidad)
WHERE c.rut = '40.000.002-6'
  AND NOT EXISTS (
    SELECT 1 FROM ecommerce_ventas.ecom_detalle_carrito d
    WHERE d.id_carrito = ca.id_carrito
  );

-- 7. Reseñas: calificaciones declaradas por los clientes en pedidos pagados,
-- con mezcla de positivas y negativas para que los KPIs tengan variedad.
INSERT INTO crm.user_review (id_pedido, id_cliente, comentario, calificacion)
SELECT p.id_pedido, p.id_cliente, v.comentario, v.calificacion
FROM ecommerce_ventas.ecom_pedido p
JOIN master.cliente c ON c.id_cliente = p.id_cliente
JOIN (VALUES
  (90008, 'Excelente calidad, llegó antes de lo esperado', 5.0),
  (90007, 'Buen producto pero el envío tardó', 4.0),
  (90004, 'Caja abollada al recibir', 2.0),
  (90014, 'Todo bien, precio justo', 4.5),
  (90027, 'Muy conforme con la compra', 4.5),
  (90026, 'El color no era el esperado', 3.0),
  (90034, 'Producto pequeño para lo que pagué', 3.5),
  (90049, 'Entrega rápida y completa', 5.0),
  (90046, 'Faltó un set en el pedido', 2.5)
) AS v(id_pedido, comentario, calificacion) ON v.id_pedido = p.id_pedido
WHERE c.rut LIKE '40.000.%'
  AND NOT EXISTS (
    SELECT 1 FROM crm.user_review r WHERE r.id_pedido = p.id_pedido
  );

COMMIT;
