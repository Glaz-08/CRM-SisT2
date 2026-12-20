-- Borra SOLO los datos demo de los clientes 40.000.* (interacciones,
-- seguimientos, historial, encuestas, compras, carrito, reclamos, reseñas y
-- segmentos). No toca clientes reales ni sus datos.
-- Orden importante: reclamo referencia ecom_venta; ecom_venta referencia
-- ecom_pedido. Se borra de lo dependiente a lo principal.
BEGIN;

DELETE FROM crm.user_review
 WHERE id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%');

DELETE FROM crm.encuesta_recepcion
 WHERE id_interaccion IN (
   SELECT i.id_interaccion
     FROM crm.interaccion_crm i
     JOIN master.cliente c ON c.id_cliente = i.id_cliente
    WHERE c.rut LIKE '40.000.%'
 );

DELETE FROM crm.seguimiento_estado_hist
 WHERE id_seguimiento IN (
   SELECT s.id_seguimiento_crm
     FROM crm.seguimiento_crm s
     JOIN crm.interaccion_crm i ON i.id_interaccion = s.id_interaccion
     JOIN master.cliente c ON c.id_cliente = i.id_cliente
    WHERE c.rut LIKE '40.000.%'
 );

DELETE FROM crm.seguimiento_crm
 WHERE id_interaccion IN (
   SELECT i.id_interaccion
     FROM crm.interaccion_crm i
     JOIN master.cliente c ON c.id_cliente = i.id_cliente
    WHERE c.rut LIKE '40.000.%'
 );

DELETE FROM crm.historial_cliente
 WHERE id_cliente IN (
   SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%'
 );

DELETE FROM crm.interaccion_crm
 WHERE id_cliente IN (
   SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%'
 );

-- Postventa primero: reclamo referencia ecom_venta.
DELETE FROM postventa.reembolso
 WHERE id_reclamo IN (
   SELECT r.id_reclamo
     FROM postventa.reclamo r
     JOIN master.cliente c ON c.id_cliente = r.id_cliente
    WHERE c.rut LIKE '40.000.%'
 );

DELETE FROM postventa.reclamo
 WHERE id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%');

-- Luego ecom_venta y ecom_pedido.
DELETE FROM ecommerce_ventas.ecom_venta
 WHERE id_pedido IN (
   SELECT p.id_pedido
     FROM ecommerce_ventas.ecom_pedido p
     JOIN master.cliente c ON c.id_cliente = p.id_cliente
    WHERE c.rut LIKE '40.000.%'
 );

DELETE FROM ecommerce_ventas.ecom_detalle_pedido
 WHERE id_pedido IN (
   SELECT p.id_pedido
     FROM ecommerce_ventas.ecom_pedido p
     JOIN master.cliente c ON c.id_cliente = p.id_cliente
    WHERE c.rut LIKE '40.000.%'
 );

DELETE FROM ecommerce_ventas.ecom_pedido
 WHERE id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%');

DELETE FROM ecommerce_ventas.ecom_detalle_carrito
 WHERE id_carrito IN (
   SELECT ca.id_carrito
     FROM ecommerce_ventas.ecom_carrito ca
     JOIN master.cliente c ON c.id_cliente = ca.id_cliente
    WHERE c.rut LIKE '40.000.%'
 );

DELETE FROM ecommerce_ventas.ecom_carrito
 WHERE id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%');

DELETE FROM crm.cliente_segmento
 WHERE id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%');

COMMIT;
