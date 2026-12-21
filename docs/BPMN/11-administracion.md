# 11 · Administración: ejecutivos y catálogos

> **Entrada:** `POST /api/empleados`, `GET/PUT /api/empleados/perfiles/:id`,
> `POST/PATCH /api/catalogos/{canales,tipos,resultados,acciones,estados}`.
> **Resultado:** perfiles que habilitan la asignación por Familia A/B y catálogos
> que alimentan las reglas de seguimiento.
> **Fuente:** `empleados.service.ts`, `crear-ejecutivo.service.ts`,
> `catalogos-admin.service.ts`.

## Objetivo

Procesos de soporte, no de negocio, pero necesarios: sin perfiles no hay
asignación de ejecutivos y sin catálogos no hay reglas. Son los únicos flujos que
escriben configuración en lugar de datos de clientes.

## Crear ejecutivo

```mermaid
flowchart TD
  subgraph ADM["Pool · Administrador"]
    A["POST /api/empleados<br/>@Roles('agente') + isAdminUser"]:::start
    B["Rol CRM_EJECUTIVO o CRM_ANALISTA<br/>si EJECUTIVO: exige tipo y<br/>que exista crm.empleado_perfil"]
    C{"¿Rol válido<br/>y tabla disponible?"}:::dec
    E1["400 · falta tipo en ejecutivo ·<br/>503 · falta crm.empleado_perfil"]:::err
  end

  subgraph RRHH["Pool · RRHH"]
    D["Login de servicio en RRHH<br/>RRHH_ADMIN_USER / PASSWORD (opcional)"]
    E["POST {RRHH_API_URL}/hr/users<br/>nombre, apellido, RUT, email, clave, rol"]
    F{"Respuesta de RRHH"}:::dec
    E2["401 · sesión expirada | 403 · sin permisos |<br/>409 · correo/RUT existe | 400/503 · rechazo o caída"]:::err
  end

  subgraph CRM["Pool · CRM"]
    G["Leer employeeId devuelto"]
    H["Si es CRM_EJECUTIVO:<br/>UPSERT crm.empleado_perfil tipo interno/externo"]
    I["Ejecutivo listo para asignación"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  A --> B --> C
  C -->|"No"| E1
  C -->|"Sí"| D --> E --> F
  F -->|"error"| E2
  F -->|"201"| G --> H --> I
```

> El CRM **no escribe** en el esquema `rrhh`: crea el usuario vía API y solo
> guarda el perfil local. `PUT /empleados/perfiles/:id` cambia
> `interno` ↔ `externo` y por tanto qué familia puede operar el ejecutivo.

## Administrar catálogos

```mermaid
flowchart TD
  subgraph ADM["Pool · Administrador"]
    A["POST / PATCH /api/catalogos/{canales,tipos,<br/>resultados,acciones,estados}"]:::start
    B["@Roles('agente') + isAdminUser"]
    C{"¿Administrador?"}:::dec
    E1["403 · sin permisos"]:::err
  end

  subgraph CRM["Pool · CRM"]
  D["Validar DTO del catálogo"]
  E2["400 · DTO inválido"]:::err
  E["Insert / update con TypeORM"]
  F{"¿Conflicto de código único?<br/>(PG 23505)"}:::dec
  E3["409 · código duplicado"]:::err
  G["Catálogo actualizado"]:::fin
  H["Siguiente interacción/regla<br/>ya usa el nuevo valor"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  A --> B --> C
  C -->|"No"| E1
  C -->|"Sí"| D
  D -->|"Errores"| E2
  D -->|"OK"| E --> F
  F -->|"Sí"| E3
  F -->|"No"| G --> H
```

## Catálogos que gobiernan el flujo

| Catálogo | Qué controla |
|---|---|
| `categoria_interaccion` | Familia `A` (automatica) / `B` (operada, comercial, servicio, fidelización). |
| `tipo_interaccion` | Código que dispara una regla (ej. `entrega`, `consulta_comercial`). |
| `resultado` | Resultados exactos de las reglas (`me_llego_bien`, `no_contactado`, …). |
| `accion` | Nombre, `plazo_dias` y prioridad por defecto de un seguimiento. |
| `regla_seguimiento` | No se edita desde este endpoint; se siembra con migraciones. |
| `estado_seguimiento` | Estados editables vía `/estados`; `es_terminal` es solo un flag (sin lógica que bloquee transiciones). |
| `estado_interaccion` | Solo lectura en el endpoint de catálogo; se siembra en `20261214_interaccion_estado_asignacion.sql`. |
| `canal` | `sistema`, `portal`, `whatsapp`, `whatsapp_2`, `email`, `llamada`, `presencial`. |

## Ver también

[02 · Autenticación y permisos](02-autenticacion-y-permisos.md) ·
[04 · Interacciones](04-interacciones.md) ·
[05 · Seguimientos](05-seguimientos.md)
