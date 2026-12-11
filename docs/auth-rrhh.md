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

El guard no usa los roles del JWT: en cada petición lee los roles vigentes de
`rrhh.rol`. El rol global `Administrador` ("Acceso total al sistema") equivale a
`CRM_ADMIN`: ambos dan acceso total al CRM.

| Rol RRHH vigente | Permiso CRM |
|---|---|
| `Administrador` (= `CRM_ADMIN`), `CRM_EJECUTIVO` | `agente` (escribir) |
| `CRM_ANALISTA` | `consulta` (solo leer) |
| Otros roles sin equivalencia en el CRM | Sin acceso (`403`, sin pedir credenciales) |

Si un empleado tiene varios roles, gana el más permisivo. Empleado o cuenta
inactivos → `401`; roles de otros módulos no habilitan el CRM. El `403` muestra
al usuario la pantalla "Sin acceso al CRM" con enlace al portal, sin formulario
de login.

## Rutas públicas

- `GET /api/health`, `GET /api/health/db`
- `POST /api/auth/login`
- `POST /api/events` (otros módulos; exige clave si `INTEGRATION_API_KEY` está configurada)
- `POST /api/auth/clientes/login` (clientes; ver [`auth-clientes.md`](auth-clientes.md))
- `/api/mock/*` (si `ENABLE_MOCKS=true`)

El resto exige JWT. Sin token → `401`. Perfil `consulta` en `POST`/`PATCH` → `403`.

## Usuarios de prueba (criterio Sprint · tarea 3)

| Usuario | Clave | Rol RRHH | Permiso CRM | Qué puede hacer |
|---|---|---|---|---|
| `admin` | `admin123` | `Administrador` | `agente` | Leer y escribir (operar) |
| `benjamin.araya@lesgo.cl` | `consulta123` | `Supervisor` | `consulta` | Solo leer; `POST`/`PATCH` → 403 |

Sin sesión → `401` en rutas protegidas.

Verificado en local:

```text
SIN SESIÓN  GET /api/clientes              → 401
AGENTE      POST /api/interacciones        → 200 (id 17)
CONSULTA    GET  /api/clientes             → 200
CONSULTA    POST /api/interacciones        → 403
```

## Demo

```bash
# Terminal 1 — RRHH (Docker o npm)
cd ../Lesgo-RRHH
docker compose up -d
# o: npm run start:dev --workspace backend

# Terminal 2 — CRM
cd ../CRM-SisT2/backend
npm run start:dev
```

```bash
# Agente
curl -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"admin123"}'

# Consulta
curl -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"benjamin.araya@lesgo.cl","password":"consulta123"}'

# Sin token → 401
curl -i http://localhost:3000/api/clientes

## Sin RRHH (`AUTH_ENABLED=false`)

Cuando `AUTH_ENABLED=false`, `POST /api/auth/login` no contacta a RRHH: devuelve
una sesión demo con `role: Administrador` y permiso `agente` para cualquier
usuario/clave. Los guards tampoco exigen token. Es el modo por defecto para
demo/desarrollo; nunca lo uses en producción.

Cambiar la variable requiere recrear el contenedor:
`docker compose up -d --force-recreate api`.
```
