# Plan: SSO con RRHH en el CRM

Branch: `plan/sso-rrhh-crm`
Created: 2026-12-10

## Goal

Habilitar el inicio de sesión único desde el portal de RRHH: el portal abre el CRM con el JWT en el fragmento (`#token=<JWT>`), el CRM lo guarda, lo quita de la URL, valida la sesión con `/api/auth/me` y envía `Authorization: Bearer` en cada llamada. Sin sesión o con la sesión vencida, mostrar un enlace al portal (`http://localhost:8081`). El backend debe verificar firma y expiración y, para autorizar, releer en RRHH el estado de la cuenta y los roles vigentes en cada petición, sin fiarse de los roles del payload.

## Context

- RRHH ya emite el token HS256 con vigencia de 8 h y payload `sub`, `employeeId`, `username`, `role`, `roles`, `source`, `iat`, `exp`; no configura `iss`, `aud` ni refresh. El portal ya redirige a los módulos con `#token` y tiene configurada la URL del CRM en `http://localhost:5173`. El `http://localhost:8084` del enunciado corresponde a Logística, no al CRM.
- El CRM ya hace login contra RRHH mediante `POST /api/auth/login` (proxy), verifica el JWT con el mismo `JWT_SECRET`, expone `GET /api/auth/me`, tiene `RolesGuard` y envía `Authorization: Bearer` en `frontend/src/api/client.ts`. Por tanto no se crea un nuevo mecanismo de login.
- Logística es la implementación de referencia: lee el token del fragmento antes de montar la app, lo elimina con `history.replaceState` y relee cuenta/roles en RRHH en cada petición.
- Decisiones tomadas con el usuario:
  - Alcance: solo este repositorio; sin cambios en RRHH ni en el compose central.
  - Roles y estados vigentes: `SELECT` parametrizado al esquema `rrhh.*` de la base compartida (misma BD Neon que usa el CRM).
  - Conservar el formulario de login y `POST /api/auth/login`; añadir además el enlace al portal.
  - El rol global `Administrador` de `rrhh.rol` equivale a `CRM_ADMIN`: acceso total al CRM.
  - Cuenta/empleado activos pero sin rol CRM (`Administrador`, `CRM_ADMIN`, `CRM_EJECUTIVO`, `CRM_ANALISTA`) → denegar acceso.
- `JWT_SECRET` se comparte solo por canal seguro; el valor de demostración actual sirve únicamente en local y debe rotarse antes de cualquier uso fuera de local. No escribir el secreto en el chat, en el repositorio ni en este plan.
- No se implementa `?redirect=` (el portal no lo admite: tras iniciar sesión el usuario selecciona el módulo de nuevo), ni renovación de token.

## Approach

1. **Backend — guard (`backend/src/auth/jwt-auth.guard.ts`):**
   - Verificar con `verifyAsync(token, { secret, algorithms: ['HS256'] })`.
   - Mantener intacta la rama `tipo === 'cliente'` (`sub` es `idCliente`) para no romper el acceso de los clientes de E-Commerce.
   - Rama empleado: exigir `sub` entero positivo, `employeeId` entero positivo e igual a `sub`, y `source === 'db'`. Ignorar `role`/`roles` del payload.
   - En cada petición, hacer un `SELECT` parametrizado por el id sobre `rrhh.empleado`, `rrhh.usuario`, `rrhh.empleado_rol` y `rrhh.rol` para obtener estado del empleado, estado de la cuenta y roles reales. Empleado o cuenta inactivos/ausentes → `401`; sin rol CRM → `403`; fallo de BD → `503` (fail closed). Permiso resultante: `Administrador` (= `CRM_ADMIN`) y `CRM_EJECUTIVO` → `agente`, `CRM_ANALISTA` → `consulta`; gana el más permisivo si hay varios.
2. **Backend — sesión expuesta:** `GET /api/auth/me` ya existe y pasa por el guard, así que devolverá el permiso derivado de los roles leídos en RRHH. Opcionalmente exponer `roles` vigentes en `AuthenticatedUser` para hacer verificable que no se usan los del payload.
3. **Frontend — captura del token (`frontend/src/auth/session.ts`, `frontend/src/main.tsx`):**
   - `aplicarTokenDelPortal()`: leer `#token=<JWT>` una sola vez al cargar, validar formato JWT, guardar la sesión y eliminar el fragmento con `history.replaceState` antes de montar la app. Si el contenido no es un token, descartar la sesión anterior.
   - Escuchar `hashchange` y recargar si el portal abre el módulo sobre una pestaña ya cargada.
   - Hacer `user` opcional en `AuthSession` mientras se valida el token recién guardado.
4. **Frontend — validación al entrar (`frontend/src/auth/AuthContext.tsx`, `frontend/src/api/client.ts`):**
   - Al montar, si hay sesión, llamar a `GET /api/auth/me` y reemplazar el usuario/permiso por la respuesta del backend; ante `401`, limpiar sesión.
   - Si `/me` responde sin cuerpo (modo demo con `AUTH_ENABLED=false`), conservar la sesión local.
   - Emitir un evento desde `api/client.ts` al limpiar la sesión por un `401` para que la UI muestre la pantalla de portal sin necesidad de recargar.
5. **Frontend — acceso al portal (`frontend/src/pages/LoginPage.tsx`, `frontend/src/vite-env.d.ts`):**
   - Mantener el formulario y añadir enlace/botón al portal con `VITE_RRHH_PORTAL_URL ?? 'http://localhost:8081'`. `RequireAuth` sigue redirigiendo a `/login`.
6. **Documentación y pruebas:**
   - `docs/auth-rrhh.md`: flujo `#token` → guard → `/me` → portal; roles exactos de `rrhh.rol`; cuentas `db` del seed (las cuentas demo `source: 'demo'` quedan rechazadas); vigencia 8 h sin renovación; aviso de rotación del secreto.
   - Tests unitarios nuevos del guard: token ausente, firma inválida, expirado, `sub != employeeId`, `source: 'demo'`, token de cliente, y resolución de permiso desde roles vigentes/estados inactivos.

## Files / Areas

- `backend/src/auth/jwt-auth.guard.ts` — validaciones del payload y relectura en RRHH.
- `backend/src/auth/auth.types.ts` — `roles` vigentes opcionales en el usuario autenticado (si se exponen en `/me`).
- `backend/src/auth/jwt-auth.guard.spec.ts` (nuevo) — casos del flujo SSO.
- `frontend/src/auth/session.ts` — lectura del fragmento y sesión con usuario opcional.
- `frontend/src/main.tsx` — aplicar el token antes de renderizar; `hashchange`.
- `frontend/src/auth/AuthContext.tsx` — validación con `/me` y reacción al `401`.
- `frontend/src/api/client.ts` — evento de sesión vencida.
- `frontend/src/pages/LoginPage.tsx` — enlace al portalRRHH.
- `frontend/src/vite-env.d.ts` — `VITE_RRHH_PORTAL_URL`.
- `docs/auth-rrhh.md` — documentación del flujo.
- Sin cambios: RRHH, `ERP/docker-compose.yml`, `POST /api/auth/login`, `POST /api/auth/clientes/login`, router ni `Header`.

## Verification

- `npm test` y `npm run build` en `backend/` y en `frontend/`.
- Abrir el portal en `http://localhost:8081`, iniciar sesión con una cuenta `db` con rol CRM y seleccionar el módulo CRM: entrar sin segunda pantalla de login, URL sin `#token`, `/api/auth/me` devuelve el permiso calculado desde RRHH.
- `CRM_ADMIN`/`CRM_EJECUTIVO` pueden escribir; `CRM_ANALISTA` recibe `403` en `POST`/`PATCH`.
- Desactivar la cuenta en `rrhh.usuario` (o el empleado en `rrhh.empleado`): la siguiente petición responde `401`.
- Token expirado o sin token: pantalla con enlace al portal, sin parámetro `?redirect=`.
- Token con `sub != employeeId` o `source: 'demo'`: `401`.
- Cliente de E-Commerce sigue entrando con su token y solo a sus rutas.

## Open Questions

- Confirmar que el usuario de conexión del CRM tiene permiso `SELECT` sobre `rrhh.empleado`, `rrhh.usuario`, `rrhh.empleado_rol` y `rrhh.rol` en la base compartida (el seed ya escribe en ese esquema). Si no, hay que conceder solo lectura o usar la API de módulos de RRHH, que requiere configurar una clave de módulo allá.
- Confirmar que fallar cerrado con `503` cuando RRHH/BD no responde es aceptable (no se autoriza con el payload).
- Coordinar la rotación de `JWT_SECRET` con RRHH por canal seguro antes de usar fuera de local; mientras tanto el valor demo sigue en `.env` (ignorado por Git).
- El formulario de login se conserva por decisión del usuario, pero las cuentas demo de RRHH dejan de funcionar por la regla `source: 'db'`; las cuentas `db` del seed sí siguen válidas.
