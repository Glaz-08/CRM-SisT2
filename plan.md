# Plan: Frontend consumption of all CRM API endpoints

Branch: `plan/frontend-consume-crm-api`
Created: 2026-10-26

## Goal

Build out the React frontend so every operation exposed by the CRM API is usable from the UI, using `frontend/docs/api.json` as the endpoint checklist.

The frontend must cover:

- Health checks.
- Client master lookups.
- Interaction listing, filtering, detail and creation.
- Follow-up listing, filtering, detail, creation and status updates.
- Global and per-client history.
- Reports summary.
- Inbound event ingestion.
- The complete Mock ERP console when `ENABLE_MOCKS=true`.

## Context

### API specification status

`frontend/docs/api.json` contains 29 operations, but it is not usable for client generation:

- `components.schemas` exist but all have empty `properties`.
- Responses have no content schemas.
- `servers` is empty.
- Only paths, methods, path parameters and request-body DTO names are reliable.

Therefore:

- `api.json` is the coverage checklist.
- Types are written manually from the backend DTOs/entities and `docs/api.md`.
- No `openapi-typescript` or generated client in this iteration.

### Decisions agreed with the user

- Add `react-router-dom` and use one route per area.
- Mock ERP is a first-class `/mock-erp` page.
- Types are hand-written from the backend DTOs/entities, not generated from `api.json`.
- Keep the existing Lego theme and shared styles.
- Leave the unrelated untracked `backend/pnpm-lock.yaml` and `backend/pnpm-workspace.yaml` untouched.

### Important API details

- `POST /api/events` accepts only:
  - `cliente.actualizado`
  - `pedido.creado`
  - `reclamo.creado`
- `seguimiento.creado` is outbound-only and must not be offered as an inbound event.
- `GET /api/mock/empleados` exists in `api.json` but is missing from `docs/api.md`; implement it from `api.json`.
- Mock endpoints return `404` when `ENABLE_MOCKS=false`; this is a disabled state, not a crash.
- Backend validation errors may return `message` as a string or an array of strings.
- `GET /api/clientes` can return `503` when the client master is unavailable.
- `POST /api/interacciones` can return `404` for an unknown client/employee and `503` when a master is down.
- `POST /api/seguimientos` returns `404` when the interaction does not exist.
- Dates must be today or later in `America/Santiago`.

## Approach

### 1. Routing and navigation

Add `react-router-dom` as the only new runtime dependency.

Routes:

| Route | Page |
|---|---|
| `/` | Dashboard |
| `/clientes` | Clientes |
| `/interacciones` | Interacciones |
| `/seguimientos` | Seguimientos |
| `/historial` | Historial |
| `/reportes` | Reportes |
| `/integracion` | Integracion |
| `/mock-erp` | Mock ERP |

Update:

- `App.tsx` to render the router.
- `Header.tsx`, `Sidebar.tsx` and `ModuleCard.tsx` to use router links.
- `data/modules.ts` to include route paths plus Reportes and Mock ERP entries.
- Active-route styling in the sidebar and header.

The nginx config already has SPA fallback, so browser routes work in Docker.

### 2. API types, client and hooks

Create `src/api/`:

- `types.ts`
  - `Interaccion`
  - `Seguimiento`
  - `Historial`
  - `ClienteMaestro`
  - `EmpleadoMaestro`
  - `CreateInteraccionDto`
  - `CreateSeguimientoDto`
  - `UpdateSeguimientoEstadoDto`
  - `EstadoSeguimiento`
  - `ListInteraccionesFilters`
  - `ListSeguimientosFilters`
  - `ResumenReporte`
  - `EventEnvelope`
  - `ClienteActualizadoPayload`
  - `PedidoCreadoPayload`
  - `ReclamoCreadoPayload`
  - `MockEventsResponse`
  - `ApiErrorBody`
- `client.ts`
  - Base URL from `VITE_API_URL`, default `/api`.
  - JSON headers and parsing.
  - Query-string builder that omits empty values.
  - Path parameter encoding.
  - Request timeout.
  - `ApiError` carrying status, message and details.
  - Normalization of `string | string[]` validation messages.
- `endpoints.ts`
  - One typed function per API operation.
- `date.ts`
  - `todayInSantiago()` using `Intl.DateTimeFormat`.

Create hooks:

- `useApiResource`: `data`, `loading`, `error`, `reload`.
- `useApiAction`: `pending`, `error`, `run`, success callback.

No state-management or data-fetching library is added.

### 3. Shared UI components

Create `src/components/ui/`:

- `PageHeader`
- `Panel`
- `DataTable` with responsive card fallback on mobile
- `StatusBadge`
- `Field`
- `AsyncState` for loading/empty/error
- `ConfirmDialog` for destructive actions
- `JsonEditor` for event payloads and event inspection

Reuse the existing tokens in `src/styles/ui.ts` and `src/index.css`.

### 4. Page behavior

#### Dashboard `/`

Consume:

- `GET /health`
- `GET /health/db`
- `GET /interacciones`
- `GET /seguimientos`
- `GET /historial`

Show service status, database status, latency, failure reason and module counters. Link each module card to its route.

#### Clientes `/clientes`

Consume:

- `GET /clientes`
- `GET /clientes/:id`
- `GET /clientes/rut/:rut`

Show a table with ID, RUT, name and email. Support lookup by ID and by RUT. Render a clear `503` state when the master is unavailable.

#### Interacciones `/interacciones`

Consume:

- `GET /interacciones` with `idCliente`, `idEmpleado`, `canal`, `desde`, `hasta`
- `GET /interacciones/:id`
- `POST /interacciones`

Show a filterable table and a detail panel with nested `seguimientos`. Add a create form with all backend validation limits and a default date of today in Santiago.

#### Seguimientos `/seguimientos`

Consume:

- `GET /seguimientos` with `idInteraccion`, `idCliente`, `estado`, `desde`, `hasta`
- `GET /seguimientos/:id`
- `POST /seguimientos`
- `PATCH /seguimientos/:id/estado`

Show a filterable table and detail panel with the nested interaction. Add a create form and an inline status selector limited to:

- `pendiente`
- `en_proceso`
- `completado`
- `cancelado`

Refetch the list after creation and status changes.

#### Historial `/historial`

Consume:

- `GET /historial`
- `GET /historial/cliente/:idCliente`

Show the global timeline and a client filter. Display date, `tipoEvento`, description and client ID.

#### Reportes `/reportes`

Consume:

- `GET /reportes/resumen`

Show:

- Follow-ups by state.
- Average planned response time.
- Completed follow-ups.
- Open cases by employee.
- Interactions by channel.

Use CSS-only bars. No chart library. Handle the case where there are no completed follow-ups.

#### Integracion `/integracion`

Consume:

- `POST /events`

Provide preset event composers for the three inbound types only. Validate JSON locally, send the envelope and show `202`, `eventId` and validation details. Note that inbound events can be inspected in Mock ERP only while mocks are enabled.

#### Mock ERP `/mock-erp`

Consume:

- `GET /mock/clientes`
- `GET /mock/clientes/:id`
- `GET /mock/clientes/rut/:rut`
- `GET /mock/empleados`
- `GET /mock/empleados/:id`
- `GET /mock/facturacion/seguimientos`
- `POST /mock/facturacion/seguimientos`
- `DELETE /mock/facturacion/seguimientos`
- `GET /mock/inventario/clientes`
- `POST /mock/inventario/clientes`
- `DELETE /mock/inventario/clientes`
- `GET /mock/events`
- `DELETE /mock/events`

Use tabs:

- **Clientes:** list and ID/RUT lookup.
- **Empleados:** list and ID lookup.
- **Facturacion:** received `seguimiento.creado` events, manual receiver POST and confirmed clear.
- **Inventario:** received `cliente.actualizado` events, manual receiver POST and confirmed clear.
- **Eventos:** consolidated inbound/facturacion/inventario view and confirmed clear.

Probe `GET /mock/events` on page load. A `404` renders the disabled message `ENABLE_MOCKS=true` instead of an error state.

### 5. Error and form handling

- `400`: map validation messages to field errors or a details banner.
- `404`: show the missing resource and its ID, with a reload action.
- `409`: show a duplicate/conflict message.
- `503`: explain that the database or external master is unavailable.
- Mock `404`: render the disabled Mock ERP state.
- Disable submit buttons while pending.
- Trim text inputs before submit.
- Enforce positive integer IDs, date minimums and length limits client-side.
- Refetch the affected list after successful mutations.
- No optimistic updates in this iteration.

## Endpoint coverage checklist

### Health

- [ ] `GET /health`
- [ ] `GET /health/db`

### Clientes

- [ ] `GET /clientes`
- [ ] `GET /clientes/rut/:rut`
- [ ] `GET /clientes/:id`

### Historial

- [ ] `GET /historial`
- [ ] `GET /historial/cliente/:idCliente`

### Interacciones

- [ ] `POST /interacciones`
- [ ] `GET /interacciones`
- [ ] `GET /interacciones/:id`

### Seguimientos

- [ ] `POST /seguimientos`
- [ ] `GET /seguimientos`
- [ ] `GET /seguimientos/:id`
- [ ] `PATCH /seguimientos/:id/estado`

### Reportes

- [ ] `GET /reportes/resumen`

### Integracion

- [ ] `POST /events`

### Mock ERP

- [ ] `GET /mock/clientes`
- [ ] `GET /mock/clientes/rut/:rut`
- [ ] `GET /mock/clientes/:id`
- [ ] `GET /mock/empleados`
- [ ] `GET /mock/empleados/:id`
- [ ] `POST /mock/facturacion/seguimientos`
- [ ] `GET /mock/facturacion/seguimientos`
- [ ] `DELETE /mock/facturacion/seguimientos`
- [ ] `POST /mock/inventario/clientes`
- [ ] `GET /mock/inventario/clientes`
- [ ] `DELETE /mock/inventario/clientes`
- [ ] `GET /mock/events`
- [ ] `DELETE /mock/events`

## Implementation order

1. Add `react-router-dom`, create `router.tsx` and wire navigation.
2. Add API types, client, endpoints, date helper and hooks.
3. Build shared UI components.
4. Implement Dashboard and Clientes.
5. Implement Interacciones and Seguimientos, including mutations.
6. Implement Historial, Reportes and Integracion.
7. Implement Mock ERP.
8. Audit every API operation against the checklist.
9. Run build and manual QA.

## Files / Areas

- `frontend/package.json`
- `frontend/src/main.tsx`
- `frontend/src/App.tsx`
- `frontend/src/router.tsx` (new)
- `frontend/src/api/` (new)
- `frontend/src/hooks/` (extend)
- `frontend/src/components/ui/` (new)
- `frontend/src/components/Header.tsx`
- `frontend/src/components/Sidebar.tsx`
- `frontend/src/components/ModuleCard.tsx`
- `frontend/src/data/modules.ts`
- `frontend/src/pages/` (new)
- `frontend/src/styles/ui.ts`
- `frontend/docs/api.json` (read-only checklist)

## Verification

- `cd frontend && npm run build` passes with strict TypeScript.
- Every operation in the endpoint coverage checklist is reachable from the UI.
- Creating an interaction appears in the interaction list and in history.
- Creating a follow-up with an unknown interaction shows `404`.
- A valid follow-up appears as `pendiente`.
- Changing a follow-up status updates the row and adds a history entry.
- Filters generate correct query strings and omit empty values.
- RUT lookup works with and without dots/dashes.
- Report totals match the visible data.
- `/events` rejects unknown types and invalid payloads with readable details.
- Mock ERP renders the disabled state with `ENABLE_MOCKS=false` and the full console with `ENABLE_MOCKS=true`.
- DELETE actions require confirmation.
- Run write-flow QA against local PostgreSQL rather than Neon unless demo records are explicitly wanted.

## Open Questions

- Should future iterations add backend `@ApiProperty` annotations and regenerate `docs/api.json` so the client can be generated?
- Should automated frontend tests be added in a later task? No test framework is currently configured.
- Should the client master be used to enrich interaction/follow-up rows with client names, or is showing IDs sufficient for this iteration?

---

# Plan: CRM contracts, cross-service communication and client auth

Branch: `plan/crm-contracts-client-auth`
Created: 2026-12-07

## Goal

Make the CRM correct and safe on its own, and give it a real path to talk to
other services. Add client (customer) authentication against an external
credential validator, alongside the existing RRHH employee JWT — not replacing
it. No changes in other modules are needed for this iteration.

Load assumed: demo/small ERP, one pod per service, a handful of concurrent
users. This is a planning step; no code was implemented on this branch.

## Context

- The CRM declares four event types, but no other module emits
  `cliente.actualizado` or `reclamo.creado`, and the only receiver of
  `seguimiento.creado` is a mock inside the CRM itself. Finanzas states
  "Sin contrato financiero específico" for CRM
  (`ERP/Modulo-finanzas/docs/endpoints.md:66-74`).
- E-Commerce has a real outbound CRM adapter, disabled by default. It sends a
  flat order payload and an `Idempotency-Key`, and refuses HTTP mode until CRM
  confirms durable deduplication
  (`ERP/LesGo-ECommerce/backend/services/crmService.js:8-10`).
- `POST /api/events` is `@Public()`: `INTEGRATION_API_KEY` is only sent by CRM,
  never checked on ingest. Deduplication is an in-memory `Set`.
- RRHH's role catalogue (`rrhh.rol`) has names like `ANALISTA_VENTAS`; CRM's
  `mapRoleToPermission` does not recognise them, so every real DB user falls
  back to read-only. CRM-specific roles are seeded into `crm.rol`, which never
  reaches a JWT.
- RRHH signs tokens on port 3000 locally; only its Compose file publishes 3001.
- Client login contract supplied for this iteration:

  ```http
  POST {AUTH_VALIDATOR_URL}/credenciales/validar   # base includes /api/v1
  Authorization: Bearer <AUTH_VALIDATOR_TOKEN>
  Content-Type: application/json
  X-Request-Id: <uuid>
  { "origen": "crm", "usuario": <email>, "password": <password> }
  ```

## Approach

1. Fix role mapping in `auth/roles.ts`: strip the module suffix;
   `JEFE_*`/`ANALISTA_*` → `agente`, `ASISTENTE_*`/`CONSULTA_*` → `consulta`.
2. Add an API-key guard for `POST /api/events`, accepting `X-API-Key` or Bearer
   and comparing with `INTEGRATION_API_KEY`; remove `@Public()`.
3. Add durable idempotency: a `crm.evento_procesado` table, check/insert and
   history write in one transaction, and remove the in-memory `Set`. Use raw
   SQL through `DataSource` — no new TypeORM entity.
4. Add `POST /api/integraciones/ecommerce/pedidos` with a DTO matching the flat
   payload E-Commerce already builds, plus its `Idempotency-Key`. Keep the
   existing `/api/events` envelope unchanged for other senders.
5. Retry only network errors and `5xx` in `HttpEventPublisher`; fail fast on
   `4xx`.
6. Date inbound history from `event.occurredAt`, falling back to today.
7. Config/docs corrections: `EVENT_DELIVERY_MODE=nest` as default, remove
   self-webhook URLs from Compose, local `RRHH_AUTH_URL=http://localhost:3000`,
   smoke test uses `TZ=America/Santiago`.
8. Add two tests: `POST /api/events` (valid, duplicate, missing key) and the
   outbound `seguimiento.creado` payload.
9. Client auth:
   - `AUTH_VALIDATOR_URL` and `AUTH_VALIDATOR_TOKEN` in `.env.example`; reuse
     `JWT_SECRET` and `HTTP_TIMEOUT_MS`. Token stays backend-only.
   - `AuthService.validateCliente(usuario, password)` posts the exact request
     above with a fresh `randomUUID()` in `X-Request-Id`. `401/403` →
     `UnauthorizedException`, network/other non-2xx → 503. Keep parsing in one
     `mapValidatorResponse()` so only that function changes when the validator
     response is confirmed; it must yield at least `idCliente`, then fetch the
     rest with `MaestrosService.findClienteById`.
   - New public `POST /api/auth/clientes/login` returning `{ accessToken,
     user }`; sign with `tipo: 'cliente'`, `idCliente`, `source: 'validator'`.
   - Extend `AuthenticatedUser` with `tipo` and optional `idCliente` /
     `employeeId`. `JwtAuthGuard` skips the employeeId rule for client tokens.
   - `RolesGuard` default-denies client tokens unless the handler has
     `@Roles('cliente')`. Add that decorator and an id-equality check to
     `GET /clientes/:id` and `GET /historial/cliente/:idCliente`. Lists and
     reports stay employee-only.
   - Frontend session type: make `employeeId` optional, add `idCliente`. No
     client login UI in this iteration.
   - New `docs/auth-clientes.md` with the request, allowed routes and errors.

Order that matters: step 3 before 4 (idempotency must exist before E-Commerce
is enabled), and step 1 before anyone logs in with a real account.

## Files / Areas

- `backend/src/auth/`: `roles.ts`, `roles.spec.ts`, `auth.service.ts`,
  `auth.controller.ts`, `auth.types.ts`, `jwt-auth.guard.ts`, `roles.guard.ts`,
  new `integration-api-key.guard.ts`.
- `backend/src/modules/integracion/`: `integracion.controller.ts`,
  `integracion.service.ts`, new `integracion.service.spec.ts`, new DTO in
  `backend/src/common/contracts/events/`.
- `backend/src/modules/clientes/clientes.listener.ts`,
  `backend/src/modules/clientes/clientes.controller.ts`.
- `backend/src/modules/historial/historial.controller.ts`.
- `backend/src/common/adapters/http-event-publisher.adapter.ts`.
- `database/init/01_schema.sql`.
- `backend/.env.example`, `docker-compose.yml`, `scripts/smoke-test.sh`.
- `docs/events.md`, `docs/auth-rrhh.md`, new `docs/auth-clientes.md`.
- `frontend/src/auth/session.ts`.

## Verification

- `cd backend && npm test` (needs `npm ci` first — no `node_modules` present).
- One e2e-style check of `POST /api/events`: valid event → 202, duplicate does
  not add history, missing key → 401, unknown type → 400.
- One live login with a real `ANALISTA_*` RRHH user: write operations allowed.
- One client login against a reachable validator: confirm `origen: crm` and a
  fresh `X-Request-Id` on the wire; client token → 403 on `GET /clientes` and
  on another client's id, 200 on its own id.
- Confirm `seguimiento.creado` is still emitted after a follow-up with
  `EVENT_DELIVERY_MODE=nest`.

## Deferred, other modules

| Module | Change | Needed for |
| --- | --- | --- |
| LesGo-Ecommerce | Config only: `CRM_API_URL`, `CRM_ORDER_PATH`, `CRM_API_TOKEN`, `CRM_IDEMPOTENCY_SUPPORTED=true`. | Order sync after steps 3 and 4. |
| Lesgo-RRHH | Align the three `JWT_SECRET` defaults. Skip extra CRM roles if step 1 normalizes names. | Auth across deployments. |
| Modulo-finanzas | Webhook receiver for `seguimiento.creado`. | Real follow-up delivery. |
| Postventa | Emitter for `reclamo.creado`. | Only if that event is used. |
| Ventas/Ecommerce | Emitter for `cliente.actualizado`. | Real customer edits in 360° history. |
| Proyecto-SI-2 | Decide who owns `master.cliente`. | Consistent customer IDs. |
| ERP-Logistica | None; contract already matches. | — |
| compras_SI2 | None; no CRM reference exists. | — |
| ERP/k8s | ConfigMap + Service DNS for CRM URLs. | Cluster deploy. |

## Open Questions

- What does `POST /api/v1/credenciales/validar` return on success? Parsing is
  isolated so only `mapValidatorResponse()` changes once confirmed.
- The example uses `origen: "ecommerce"`. Confirm `"crm"` is an accepted origin,
  otherwise every client login is rejected at the validator.
- Should the frontend get a client login UI, or is backend validation enough for
  this iteration?
- Should the two producer-less events be removed from the inbound allowlist, or
  kept as documented future contracts?
