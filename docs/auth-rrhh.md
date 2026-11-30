# Auth con Lesgo-RRHH

El CRM no emite tokens. Valida el JWT que emite RRHH con el mismo `JWT_SECRET`.

## Flujo (un solo PC)

1. Usuario abre el CRM (`http://localhost:5173/login`).
2. El frontend llama a `POST /api/auth/login` del CRM.
3. El CRM hace proxy a RRHH: `POST {RRHH_AUTH_URL}/auth/login`.
4. RRHH responde `accessToken` + `user.employeeId` + `user.role`.
5. El frontend guarda la sesión y manda `Authorization: Bearer …` en cada request.
6. Al crear una interacción, el backend ignora el `idEmpleado` del body y usa `employeeId` del token.

## Variables

| Variable | Local (`npm run start:dev`) | Docker Compose |
|---|---|---|
| `AUTH_ENABLED` | `true` | `true` (desde `backend/.env`) |
| `JWT_SECRET` | Igual que RRHH (`lesgo-rrhh-demo-secret-change-me` por defecto en su código) | Igual que RRHH |
| `RRHH_AUTH_URL` | `http://localhost:3001` | `http://host.docker.internal:3001` (lo pisa `docker-compose.yml`) |

## Roles

| Rol RRHH | Permiso CRM |
|---|---|
| `Administrador`, `CRM_ADMIN`, `CRM_EJECUTIVO` | `agente` (escribir) |
| `CRM_ANALISTA`, `Asistente` | `consulta` (solo leer) |
| Otros | `consulta` |

## Rutas públicas

- `GET /api/health`, `GET /api/health/db`
- `POST /api/auth/login`
- `POST /api/events` (otros módulos)
- `/api/mock/*` (si `ENABLE_MOCKS=true`)

El resto exige JWT. Sin token → `401`. Perfil `consulta` en `POST`/`PATCH` → `403`.

## Demo

```bash
# Terminal 1 — RRHH
cd ../Lesgo-RRHH
npm run start:dev --workspace backend

# Terminal 2 — CRM
cd ../CRM-SisT2/backend
npm run start:dev
```

```bash
# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"admin123"}'

# Sin token → 401
curl -i http://localhost:3000/api/clientes

# Con token → 200
curl http://localhost:3000/api/clientes \
  -H "Authorization: Bearer <accessToken>"
```
