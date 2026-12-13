-- Borra SOLO los datos demo del seed (clientes 40.000.* y detalle [SEED]).
-- No toca clientes reales ni sus compras/reclamos.
BEGIN;

DELETE FROM crm.encuesta_recepcion
 WHERE id_interaccion IN (
   SELECT id_interaccion FROM crm.interaccion_crm WHERE detalle LIKE '[SEED]%'
 );

DELETE FROM crm.seguimiento_estado_hist
 WHERE id_seguimiento IN (
   SELECT s.id_seguimiento_crm
     FROM crm.seguimiento_crm s
     JOIN crm.interaccion_crm i ON i.id_interaccion = s.id_interaccion
    WHERE i.detalle LIKE '[SEED]%'
 );

DELETE FROM crm.seguimiento_crm
 WHERE id_interaccion IN (
   SELECT id_interaccion FROM crm.interaccion_crm WHERE detalle LIKE '[SEED]%'
 );

DELETE FROM crm.historial_cliente WHERE descripcion LIKE '[SEED]%';

DELETE FROM crm.interaccion_crm WHERE detalle LIKE '[SEED]%';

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

DELETE FROM postventa.reembolso
 WHERE id_reclamo IN (
   SELECT r.id_reclamo
     FROM postventa.reclamo r
     JOIN master.cliente c ON c.id_cliente = r.id_cliente
    WHERE c.rut LIKE '40.000.%'
 );

DELETE FROM postventa.reclamo
 WHERE id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%');

DELETE FROM crm.cliente_segmento
 WHERE id_cliente IN (SELECT id_cliente FROM master.cliente WHERE rut LIKE '40.000.%');

COMMIT;
