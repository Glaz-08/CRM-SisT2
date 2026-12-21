# Plan: dos correcciones del audit

Branch: `main`
Created: 2026-12-21

## Goal

Aplicar dos hallazgos del audit sin ampliar el alcance:

1. Escribir todos los segmentos de `crm.cliente_segmento` en una sola transacción.
2. Unificar las tres copias de `fechaSolo` en un solo helper compartido.

## Context

- `SegmentacionService.recalcular()` (`backend/src/modules/segmentacion/segmentacion.service.ts:299-305`) hace un `INSERT ... ON CONFLICT` por cliente con `dataSource.query`. Un fallo a mitad deja parte de los segmentos nuevos y parte viejos.
- `guardar()` solo se llama desde `recalcular()` (línea 303). Los llamadores de `recalcular()` —el timer de la línea 283, `actualizarParametros()` (línea 429) y el controller— conservan su firma.
- El mock de `dataSource` en `segmentacion.service.spec.ts:87-92` ya expone `transaction(cb) => cb({ query })`, así que los dos tests de `recalcular()` siguen pasando sin cambios.
- `fechaSolo` está copiado con el mismo cuerpo en `cliente-estado.service.ts:23-29`, `grafo.service.ts:31-37` y `ecommerce-read.adapter.ts:9-15`. Un grep de todo el árbol confirma que no hay una cuarta copia ni otra referencia.
- `deteccion-programada.service.ts:28-32` tiene un helper de fechas distinto (`restarDias`); no se toca.

## Approach

1. **Backend — transacción de segmentación** (`segmentacion.service.ts`):
   - Importar `EntityManager` desde `typeorm` junto a `DataSource`.
   - En `recalcular()`, envolver el `for` en `await this.dataSource.transaction(async (manager) => { ... })`.
   - Añadir `manager: EntityManager` como primer parámetro de `guardar()` y cambiar su `this.dataSource.query(...)` por `manager.query(...)`.
   - Sin batching: una transacción basta para la atomicidad y un INSERT multi-fila sería más código. El coste es mantener una conexión del pool abierta durante todo el recálculo diario.
2. **Backend — helper compartido** (`common/validation/date-only.validator.ts`):
   - Exportar `fechaSolo(valor: unknown): string | null` con el cuerpo idéntico al de las tres copias.
   - Borrar las tres copias locales y sus comentarios.
   - Importar el helper donde se usa: `cliente-estado.service.ts` amplía su import existente; `grafo.service.ts` y `ecommerce-read.adapter.ts` añaden un import nuevo.
   - Sin test nuevo: el cambio mueve código idéntico y los specs existentes (`grafo.service.spec.ts`, `ecommerce-read.adapter.spec.ts`, `segmentacion.service.spec.ts`) cubren las rutas.

## Files / Areas

- `backend/src/modules/segmentacion/segmentacion.service.ts` — transacción y `manager` en `guardar()`.
- `backend/src/common/validation/date-only.validator.ts` — único `fechaSolo` exportado.
- `backend/src/modules/clientes/cliente-estado.service.ts` — borra su copia, importa el helper.
- `backend/src/modules/interacciones/grafo.service.ts` — borra su copia, importa el helper.
- `backend/src/modules/lectura/ecommerce-read.adapter.ts` — borra su copia, importa el helper.
- Sin cambios: RRHH, compose, frontend, esquema SQL ni otros módulos.

## Verification

- `npm run build` y `npm test -- --runInBand` en `backend/`.
- `grep -R fechaSolo backend/src` debe mostrar una definición y tres imports.
- Los tests existentes de `recalcular()` deben seguir contando dos INSERTs y sin cambiar el mock.
