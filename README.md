# CRM SisT2

Módulo CRM de un ecommerce de venta de LEGO. Monolito modular dockerizado:

**React** → **NestJS (REST)** → **PostgreSQL**

Los demás grupos envían payloads por `POST /api/events`. NestJS los publica en un bus interno de eventos (`EventEmitter`) para que cada módulo reaccione sin acoplarse al origen.

## Estructura

```
frontend/                 React + Vite
backend/                  NestJS (monolito modular)
  src/modules/
    clientes/             Validación contra "master"."cliente" + maestro mock de empleados
    interacciones/        INTERACCION_CRM
    seguimientos/         SEGUIMIENTO_CRM
    historial/            HISTORIAL_CLIENTE (vista 360°)
    reportes/             Resumen de seguimientos, tiempos y canales
    integracion/          Ingesta de payloads / eventos
database/init/            DDL del esquema crm (para Postgres local)
docker-compose.yml        API + web (+ PostgreSQL local opcional)
```

## Configuración

La API se conecta a la base PostgreSQL del profesor (Neon), esquema `crm`, con SSL y `synchronize` desactivado. El maestro real de clientes está en `"master"."cliente"` de la misma base; el maestro de empleados todavía se resuelve con datos mock porque `RRHH` no existe en esa base.

```bash
cp backend/.env.example backend/.env   # completar con las credenciales reales
cd backend && npm run seed:master      # 10 clientes demo idempotentes
```

Variables relevantes:

```env
DB_NAME=si2_22026
DB_SCHEMA=crm
CLIENTE_MAESTRO_MODE=db
EMPLEADO_MAESTRO_MODE=mock
```

Las credenciales viven solo en archivos `.env` ignorados por git. Nunca van en el
frontend ni en variables `VITE_`. Con Docker, `docker-compose.yml` carga
`backend/.env` primero y luego `.env` de la raíz: este último gana para `DB_*`,
así que podés cambiar entre Neon y otra base editando solo `.env`. El override
`docker-compose.local.yml` tiene precedencia sobre ambos y fuerza la base local.

`AUTH_ENABLED=false` permite entrar con cualquier usuario/clave como sesión demo
`agente` y no necesita RRHH. Para exigir el login real, poné `AUTH_ENABLED=true`,
configurá `RRHH_AUTH_URL`/`JWT_SECRET` y recreá el contenedor (`docker compose up -d --force-recreate api`).

### Tracking de Logística

El CRM consulta las guías con `GET {LOGISTICA_API_URL}/tracking`; en el compose
central la base es `http://logistica-server:3001/api/modulos/crm`. Logística
exige las cabeceras `X-Caller-Module: crm` y `X-Module-API-Key`.

Para que funcione, la **misma clave** (mínimo 64 caracteres) debe configurarse en:

- `LOGISTICA_API_KEY` en `ERP/.env` (nunca en el repositorio ni en el frontend).
- `MODULE_API_KEYS={"crm":"<clave>"}` en el `.env` de ERP-Logistica.

Hoy ambos están vacíos: `/api/modulos/crm/tracking` responde `503` y el CRM
muestra el tracking como no disponible. Es una falla cerrada: no se expone nada
ni se usan credenciales por defecto. La clave se entrega por canal seguro; no
se inventa ni se pega en el repositorio.

## Levantar con Docker

```bash
docker compose up --build
```

- Frontend: http://localhost:5173
- API: http://localhost:3000/api/health

Con `docker compose up --build` el contenedor toma `DB_*` de `.env` (Neon por
defecto). `docker-compose.local.yml` queda como override legacy para el stack
`postgres-pgAdmin`: conecta los contenedores a la red `postgres-pgadmin_default`
y al servicio `db`, y necesita `POSTGRES_*` en `.env`. Si ese stack no está
levantado, no lo uses: el comando por defecto ya apunta a la base cloud.

## Desarrollo local

1. Levantá RRHH en `../Lesgo-RRHH` (`npm run start:dev --workspace backend` → `:3000`)
2. En `backend/`: `npm run start:dev` → `:3000`
3. En `frontend/`: `npm run dev` → http://localhost:5173/login
4. Demo auth (detalle en `docs/auth-rrhh.md`):
   - Agente: `admin` / `admin123` (puede operar)
   - Consulta: `benjamin.araya@lesgo.cl` / `consulta123` (solo lectura)
   - Cliente: ruta `/cliente/login`, `cliente1@demo.cl` / `demo1234` (tras `npm run seed:clientes-auth`)
   - Sin sesión → `401`

Con RRHH también en Docker, no uses `host.docker.internal:3001`: el gateway del
bridge no alcanza el puerto publicado. Levantá RRHH y después CRM con el override:

```bash
docker compose -f docker-compose.yml -f docker-compose.rrhh.yml up -d --build
```

Ese override conecta CRM a la red `lesgo-rrhh_default`, donde el backend se llama
`backend:3000`. `JWT_SECRET` debe ser el mismo en ambos servicios (ponelo en `.env`).

### Rutas del frontend

Todas las pantallas comparten el mismo layout (`Header` + `Sidebar`) y consumen la API tipada de `frontend/src/api/`:

| Ruta | Pantalla |
| --- | --- |
| `/` | Estado de la API y acceso a los módulos |
| `/clientes` | Maestro de clientes por ID o RUT |
| `/interacciones` | Filtros, detalle con seguimientos y creación |
| `/seguimientos` | Filtros, detalle, creación y cambio de estado |
| `/historial` | Historial global o por cliente |
| `/reportes` | Métricas del CRM |
| `/integracion` | Envío de eventos inbound (`POST /api/events`) |
| `/cliente/login` | Acceso de clientes (endpoint `POST /api/auth/clientes/login`) |
| `/cliente/pedidos` | Portal del cliente: pedidos pendientes, calificación y comentario (solo clientes) |
| `/cliente/perfil` | Portal del cliente: sus datos de cliente, solo lectura (solo clientes) |
| `/mock-erp` | Maestros y receptores mock (requiere `ENABLE_MOCKS=true`) |

Los tipos se mantienen a mano desde las entidades/DTO del backend; `frontend/docs/api.json` es solo el inventario de operaciones y no genera código.

## Contratos iniciales

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/api/health` | Salud del servicio |
| GET | `/api/health/db` | Salud de la conexión PostgreSQL |
| GET | `/api/clientes` | Clientes del maestro `master.cliente` |
| GET | `/api/clientes/:id` | Cliente por ID |
| GET | `/api/clientes/rut/:rut` | Cliente por RUT |
| GET/POST | `/api/interacciones` | Listado y registro de interacciones |
| GET/POST | `/api/seguimientos` | Listado y registro de seguimientos |
| PATCH | `/api/seguimientos/:id/estado` | Cambio de estado |
| GET | `/api/historial` | Historial 360° |
| GET | `/api/reportes/resumen` | Métricas del CRM |
| POST | `/api/events` | Recibe payloads de otros grupos (exige clave si `INTEGRATION_API_KEY` está configurada) |
| POST | `/api/integraciones/ecommerce/pedidos` | Recibe el pedido de E-Commerce y lo convierte en `pedido.creado` |
| POST | `/api/auth/clientes/login` | Valida credenciales de cliente contra `crm.cliente_credencial` |
| GET | `/api/encuestas/pendientes` | Pedidos pendientes de confirmación del cliente autenticado |
| POST | `/api/encuestas/:id/responder` | Confirma la recepción del pedido (solo clientes) |
| POST | `/api/resenas` | Guarda calificación (0–5, pasos de 0,5) y comentario de la encuesta del cliente |

Documentación detallada: [`docs/api.md`](docs/api.md), [`docs/crm-schema.md`](docs/crm-schema.md), [`docs/events.md`](docs/events.md), [`docs/demo.md`](docs/demo.md) y [`docs/auth-clientes.md`](docs/auth-clientes.md).
