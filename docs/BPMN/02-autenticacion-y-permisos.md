# 02 · Autenticación y permisos

> **Entrada:** `POST /api/auth/login` (agente) y `POST /api/auth/clientes/login` (cliente).
> **Resultado:** token de sesión y, en cada request, un `permission` que habilita rutas.
> **Fuente:** `auth.service.ts`, `jwt-auth.guard.ts`, `roles.guard.ts`, `roles.ts`,
> `familia.decorator.ts`, `credenciales.controller.ts`.

## Objetivo

Dos puertas de entrada distintas que convergen en la misma cadena de guards:
los empleados se autentican contra RRHH (o en modo demo) y los clientes contra
`crm.cliente_credencial`. Después, cada petición resuelve el permiso otra vez.

## Diagrama

```mermaid
flowchart LR
  subgraph USU["Pool · Usuario"]
    LA["POST /api/auth/login<br/>username + password"]:::start
    LC["POST /api/auth/clientes/login<br/>email / RUT / id + password"]:::start
  end

  subgraph CRM["Pool · CRM (login)"]
    D1{"AUTH_ENABLED?"}:::dec
    DEMO["Sesión demo<br/>accessToken demo-token<br/>permission = agente"]:::fin
    RRHH["POST {RRHH_AUTH_URL}/auth/login<br/>timeout HTTP_TIMEOUT_MS (3 s)"]
    D2{"Respuesta de RRHH"}:::dec
    E1["401 · Usuario o contraseña incorrectos"]:::err
    E2["503 · RRHH caído / cuerpo inválido /<br/>sin accessToken o user"]:::err
    MAP["permission = mapRoleToPermission(role)<br/>agente | consulta<br/>(el token no autoriza nada por sí solo)"]

    ID{"¿Formato del identificador?"}:::dec
    MST["Maestro de clientes<br/>con @ → findByEmail · numérico → findById<br/>resto (RUT) → findByRut"]
    D3{"¿Credencial activa +<br/>hash scrypt válido?"}:::dec
    E3["401 · Credenciales de cliente inválidas"]:::err
    JWT["JWT de cliente<br/>sub/idCliente · role Cliente<br/>tipo cliente · source db"]:::fin
  end

  subgraph REQ["Pool · CRM (cada request)"]
    G1["JwtAuthGuard<br/>@Public corta todo · Bearer + JWT_SECRET + HS256"]
    G2{"¿tipo = cliente?"}:::dec
    G3["Usuario cliente<br/>permission = cliente<br/>solo rutas @Roles('cliente')"]
    G4["Empleado: source debe ser 'db'<br/>y sub == employeeId (si no, 401)"]
    G5{"¿empleado y usuario activos<br/>en rrhh, con rol CRM vigente?"}:::dec
    E4["403 · Sin rol vigente de CRM en RRHH"]:::err
    E5["401 · Sesión inválida o expirada<br/>(también si RRHH no responde: 503)"]:::err
    G6["RolesGuard<br/>permission ∈ @Roles(...)"]
    GR{"¿@RolesNames en la ruta?"}:::dec
    G7{"¿Ruta con @Familia?"}:::dec
    G8["Familia A → perfil externo<br/>Familia B → perfil interno<br/>(admin bypass)"]
    OK["Endpoint ejecutado"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  LA --> D1
  D1 -->|"false"| DEMO
  D1 -->|"true"| RRHH --> D2
  D2 -->|"401"| E1
  D2 -->|"timeout / cuerpo inválido"| E2
  D2 -->|"200"| MAP

  LC --> ID
  ID -->|"contiene @"| MST
  ID -->|"solo dígitos"| MST
  ID -->|"RUT"| MST
  MST --> D3
  D3 -->|"No"| E3
  D3 -->|"Sí"| JWT

  DEMO --> G1
  MAP --> G1
  JWT --> G1
  G1 --> G2
  G2 -->|"Sí"| G3 --> G6
  G2 -->|"No"| G4 --> G5
  G5 -->|"sin fila / inactivo"| E5
  G5 -->|"sin rol CRM"| E4
  G5 -->|"Sí"| G6
  G6 --> GR
  GR -->|"Sí, rol no coincide"| E4
  GR -->|"No"| G7
  G7 -->|"Sí"| G8 --> OK
  G7 -->|"No"| OK
```

## Mapeo de roles (`roles.ts`)

| Rol de RRHH | `permission` | ¿ Entra al CRM? |
|---|---|---|
| `administrador`, `crm_admin` | `agente` | sí, y bypass de `@Familia` |
| `crm_ejecutivo` | `agente` | sí |
| `crm_analista` | `consulta` | sí (solo lectura) |
| `jefe*`, `analista*` (otros módulos) | `agente` | **no**: no están en `CRM_ROLES` |
| `asistente*`, `consulta*`, desconocido | `consulta` | **no** |

`CRM_ROLES = {administrador, crm_admin, crm_ejecutivo, crm_analista}`. Un rol
fuera de esa lista mapea a un permiso pero el guard lo rechaza con
`403 Sin rol vigente de CRM en RRHH`.

> El `permission` del login es solo informativo: `JwtAuthGuard` **recalcula** el
> permiso en cada request desde los roles vigentes en `rrhh.empleado_rol`, sin
> caché. Los roles dentro del JWT se ignoran.

## Detalles que importan

- `AUTH_ENABLED=false` y `@Public()` cortan `JwtAuthGuard` **y** `RolesGuard`: es el
  modo demo/documentación.
- El cliente **no** se consulta en RRHH: su identidad sale del maestro y su clave
  se verifica con scrypt contra `crm.cliente_credencial` (`activo: true`).
- El perfil `interno`/`externo` vive en `crm.empleado_perfil`; sin fila se
  considera `interno` (Familia B), y si la consulta falla también.
- `POST /api/v1/credenciales/validar` es `@Public()` pero exige
  `IntegrationApiKeyGuard`: lo usa E-Commerce y responde `{ ok, id_cliente, motivo }`.

## Ver también

[03 · Clientes](03-clientes.md) · [04 · Interacciones](04-interacciones.md) ·
[`../auth-clientes.md`](../auth-clientes.md) · [`../auth-rrhh.md`](../auth-rrhh.md)
