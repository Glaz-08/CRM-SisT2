# 04 · Interacciones y casos

> **Entrada:** `POST /api/interacciones` (agente, Familia B),
> `PATCH /api/interacciones/:id/estado`, `PATCH /:id/asignacion`.
> **Resultado:** interacción asignada, en gestión o cerrada, con trazabilidad.
> **Fuente:** `interacciones.service.ts`, `casos.service.ts`, `grafo.service.ts`.

## Objetivo

Registrar un contacto, validar maestros, asignar un responsable y disparar la
primera regla de seguimiento — todo en **una sola transacción**. Después se
gestiona el cambio de estado, que está restringido por una máquina de estados.

## Creación de una interacción

```mermaid
flowchart TD
  subgraph AG["Pool · Agente"]
    A["POST /api/interacciones<br/>@Roles('agente') @Familia('B')"]:::start
    B["idEmpleado del JWT<br/>(400 si falta)"]
  end

  subgraph MA["Pool · Maestros"]
    C{"VALIDAR_CLIENTE /<br/>VALIDAR_EMPLEADO?"}:::dec
    D["MaestrosService.assertClienteExists<br/>assertEmpleadoExists<br/>503 si el maestro no responde"]
  end

  subgraph CRM["Pool · CRM"]
    E["Transacción:<br/>INSERT crm.interaccion_crm<br/>estado registrada, sin asignar"]
    F["historial_cliente · contacto_comercial<br/>+ interaccion_estado_hist null → registrada"]
    G{"¿idEmpleadoAsignado<br/>explícito?"}:::dec
    H["Asignación automática:<br/>familia A → externo · B → interno"]
    I["asignarResponsable<br/>fechaAsignación + registrada → asignada"]
    J["ReglasSeguimiento.aplicar<br/>(misma transacción)"]
    K{"¿Se creó<br/>un seguimiento?"}:::dec
    L["Adoptar su responsable<br/>si la interacción no tiene"]
    M["cambiarEstado → en_gestion<br/>(Sistema)"]
    N["Respuesta con seguimientos cargados"]:::fin
    ER["400 · transición /validación | 409 | 503"]:::err
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  A --> B --> C
  C -->|"Sí"| D
  C -->|"No"| E
  D --> E --> F --> G
  G -->|"No"| H
  G -->|"Sí"| I
  H --> I
  I --> J --> K
  K -->|"Sí"| L --> M
  K -->|"No"| N
  M --> N
  C -.->|"fallo"| ER
```

## Máquina de estados

```mermaid
flowchart LR
  subgraph CRM["Pool · CRM · máquina de estados"]
  S0["(inicio)"]:::start -->|"INSERT"| R["registrada"]
  R -->|"asignar responsable"| A["asignada"]
  R -->|"cerrar · solo admin"| C["cerrada"]:::fin
  A -->|"crear seguimiento / en_proceso"| G["en_gestion"]
  G -->|"cerrar · sin seguimientos abiertos"| C
  R -.->|"otra transición"| X["400 · Transición no permitida"]:::err
  A -.->|"otra transición"| X
  G -.->|"otra transición"| X
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;
```

Transiciones permitidas (`TRANSICIONES` en `interacciones.service.ts:31-36`):

| Desde | Hacia |
|---|---|
| `registrada` | `asignada`, `cerrada` (solo admin) |
| `asignada` | `en_gestion` |
| `en_gestion` | `cerrada` |
| `cerrada` | — (terminal) |

## Cambio de estado y reasignación

```mermaid
flowchart TD
  subgraph AG["Pool · Agente"]
    P["PATCH /:id/estado"]:::start
    P2["PATCH /:id/asignacion"]
  end

  subgraph CRM["Pool · CRM"]
  Q{"¿Nuevo estado = cerrada?"}:::dec
  Q1{"¿Seguimientos en<br/>pendiente / en_proceso?"}:::dec
  Q2{"¿Actual = registrada<br/>y no es admin?"}:::dec
  Q3["cambiarEstado + historial_cliente<br/>tipoEvento interaccion_estado"]
  AS["Validar empleado → asignarResponsable<br/>+ interaccion_asignada<br/>(cambia a asignada solo si estaba registrada)"]
  OK["Respuesta con interacción actualizada"]:::fin
  E1["400 · No se puede cerrar<br/>con seguimientos abiertos"]:::err
  E2["403 · Solo admin cierra<br/>una registrada"]:::err
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  P --> Q
  Q -->|"Sí"| Q1
  Q1 -->|"Sí"| E1
  Q1 -->|"No"| Q2
  Q2 -->|"Sí"| E2
  Q2 -->|"No"| Q3
  Q -->|"No"| Q3
  P2 --> AS
  Q3 --> OK
  AS --> OK
```

## Casos y grafo (lectura)

- `GET /api/clientes/:id/casos` devuelve **una fila por interacción**, unida a su
  último seguimiento (`LEFT JOIN LATERAL ... ORDER BY id DESC LIMIT 1`). Incluye
  `familia` (`A`/`B`) y el código del estado más reciente.
- `GET /api/clientes/:id/casos/:idCaso/grafo` construye una **cadena lineal**:
  `interaccion → seguimiento → nodos de cambio_estado → siguiente seguimiento`.
  Tipos de nodo: `interaccion`, `seguimiento`, `cambio_estado`.
- El cliente autenticado solo ve sus propios casos (`idCliente` del JWT).

## Trazabilidad

Cada transición escribe `crm.interaccion_estado_hist` con `responsable`:
`Sistema` cuando la hace el motor, `Empleado #<id>` o el usuario cuando la hace
un agente. Los eventos de negocio van a `crm.historial_cliente`.

## Ver también

[01 · Ciclo de vida](01-ciclo-vida-crm.md) · [05 · Seguimientos](05-seguimientos.md) ·
[10 · Vista 360°](10-vista-360-y-reportes.md)
