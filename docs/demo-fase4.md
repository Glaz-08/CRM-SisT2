# Guion de demo · Fase 4

## 1. Base local con datos de demo

```bash
cd CRM-SisT2
./scripts/local-db.sh
```

Carga 3 clientes, 8 pedidos, un carrito abandonado, un reclamo cerrado con
reembolso, una encuesta pendiente y segmentos alto/medio/bajo. La base es
desechable (`postgres://postgres:test@localhost:55433/crm_local`).

## 2. Backend y frontend

```bash
cd backend
DB_HOST=localhost DB_PORT=55433 DB_NAME=crm_local DB_USER=postgres \
DB_PASSWORD=test DB_SSL=false DB_SCHEMA=crm AUTH_ENABLED=false \
CLIENTE_MAESTRO_MODE=db EMPLEADO_MAESTRO_MODE=rrhh \
AUTOMATICAS_INTERVAL_MS=60000 SEGMENTACION_INTERVAL_MS=60000 \
npm run start:dev

cd ../frontend && npm run dev
```

Con `AUTH_ENABLED=false` no se requieren claves de RRHH/Logística; la
asignación cae a `crm.empleado_perfil` (8 interno, 10 externo).

## 3. Recorrido

1. **Ficha 360:** `GET /api/clientes/1/ficha` → pedidos agrupados, cobros,
   reclamos, reembolsos y resumen. En la UI, Clientes → «Ficha 360°».
2. **Historial filtrado:** Historial → cliente 1, origen/estado/pedido/fechas;
   los eventos se agrupan por pedido.
3. **Casos y grafo:** `GET /api/clientes/1/casos` y luego el botón «Grafo» del
   caso. Alternar «Grafo» (React Flow + ELK) y «Lista / línea de tiempo».
4. **Detección automática:** con `AUTOMATICAS_INTERVAL_MS=60000`, el job
   detecta el carrito abandonado y el reclamo cerrado, y crea interacciones
   idempotentes. Ver `GET /api/interacciones`.
5. **Encuesta:** `GET /api/encuestas/pendientes` con login de cliente y
   `POST /api/encuestas/:id/responder` con `no_me_llego_bien`. Queda una
   interacción `encuesta_recepcion` y un seguimiento `derivar_postventa`.
6. **Segmentos:** `GET /api/segmentacion/clientes` y
   `GET /api/segmentacion/cliente-promedio`. En la UI, Segmentos →
   «Recalcular» y «Solo potenciales».
7. **KPIs:** `GET /api/reportes/kpis` y página Reportes.

## 4. Verificación automática

```bash
cd backend
npm test -- --runInBand          # 36 suites, 175 tests
npm run test:e2e                 # flujo completo contra la base local
../scripts/audit-writes.sh       # solo crm.* y master.cliente
```
