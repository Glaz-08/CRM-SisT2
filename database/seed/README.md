# Seed demo CRM · 5 clientes × 5 interacciones

Requiere el esquema del squash (`20261213_squash_all.sql` y
`20261213_squash_master_cliente.sql`) ya aplicado.

## Contenido

- `01_clientes.sql`: 5 clientes en `master.cliente` (Ana Pérez, Bruno Díaz,
  Carla Soto, Diego Rojas y Empresa Andina), con tipo Persona/Empresa y fecha
  de registro.
- `02_interacciones.sql`: 25 interacciones (5 por cliente) con tipos, canales y
  resultados variados; 25 seguimientos con acción/prioridad/vencimiento; su
  historial de estado y 25 eventos en el historial 360°. Además crea 2
  encuestas de recepción pendientes para las interacciones de entrega.

## Ejecución

Con un rol que tenga INSERT en `crm` y `master.cliente` (en Neon,
`neondb_owner`):

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed/01_clientes.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed/02_interacciones.sql
```

Ambos archivos terminan en `COMMIT` y son idempotentes: se pueden repetir sin
duplicar clientes, interacciones, seguimientos ni historial.

## Verificación

```sql
SELECT c.nombre, count(i.id_interaccion) AS interacciones
  FROM master.cliente c
  LEFT JOIN crm.interaccion_crm i
    ON i.id_cliente = c.id_cliente AND i.detalle LIKE '[SEED]%'
 WHERE c.rut LIKE '40.000.%'
 GROUP BY c.nombre
 ORDER BY c.nombre;
```

Debe devolver 5 filas con 5 interacciones cada una.
