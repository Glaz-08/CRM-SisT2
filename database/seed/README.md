# Seed demo CRM · 5 clientes × 5 interacciones

Requiere el esquema del squash (`20261213_squash_all.sql` y
`20261213_squash_master_cliente.sql`) ya aplicado.

## Contenido

- `00_wipe_demo.sql`: borra solo lo demo (clientes RUT `40.000.*`, sus
  interacciones, compras, carrito, reclamos y segmentos). No toca clientes
  reales.
- `01_clientes.sql`: 5 clientes (Ana Pérez, Bruno Díaz, Carla Soto, Diego Rojas
  y Empresa Andina), con tipo Persona/Empresa y fecha de registro.
- `02_interacciones.sql`: 25 interacciones (5 por cliente) con notas reales,
  25 seguimientos con acción/prioridad/vencimiento/intentos, 51 eventos de
  historial de estados (incluye transiciones pendiente→en_proceso→completado)
  y encuestas de recepción.
- `03_compras_postventa.sql`: 33 pedidos con detalle (unidades por pedido),
  facturas, 7 reclamos (abiertos, en revisión, cerrados y rechazados),
  reembolsos, un carrito abandonado y 9 reseñas (`crm.user_review`) con
  calificaciones mixtas para los KPIs de retroalimentación.

## Ejecución

Con un rol que tenga DML en `crm`, `master.cliente`, `ecommerce_ventas` y
`postventa` (en Neon, `neondb_owner`):

```bash
for f in 00_wipe_demo 01_clientes 02_interacciones 03_compras_postventa; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed/$f.sql
done

# Recalcula crm.cliente_segmento con los adaptadores reales:
docker exec crm-api mkdir -p /app/scripts
docker cp CRM-SisT2/backend/scripts/recalcular-segmentos.cjs \
  crm-api:/app/scripts/recalcular-segmentos.cjs
docker exec crm-api node scripts/recalcular-segmentos.cjs
# o en local: cd backend && npm run segmentacion:recalcular
```

Los archivos son idempotentes: se pueden repetir sin duplicar datos.

## Cliente promedio

`GET /api/segmentacion/cliente-promedio` calcula las medianas **solo con
clientes que tienen al menos un pedido**. Así las cuentas sin compras no
arrastran los valores a cero. La lista de Segmentos oculta por defecto a los
clientes sin compras (checkbox «Solo con compras»).

## Verificación

```sql
SELECT c.nombre, count(DISTINCT i.id_interaccion) AS interacciones,
       count(DISTINCT p.id_pedido) AS pedidos
  FROM master.cliente c
  LEFT JOIN crm.interaccion_crm i
    ON i.id_cliente = c.id_cliente
  LEFT JOIN ecommerce_ventas.ecom_pedido p
    ON p.id_cliente = c.id_cliente AND p.id_pedido BETWEEN 90001 AND 90049
 WHERE c.rut LIKE '40.000.%'
 GROUP BY c.nombre
 ORDER BY c.nombre;
```

Debe devolver 5 filas con al menos 5 interacciones (las 25 del seed más las
automáticas que detecte el CRM) y 4–9 pedidos cada una.
