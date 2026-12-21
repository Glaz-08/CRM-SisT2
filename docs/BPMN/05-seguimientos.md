# 05 · Seguimientos, reglas y vencimientos

> **Entrada:** `POST /api/seguimientos`, `PATCH /:id/estado`, reglas disparadas desde
> interacciones/encuestas, y el timer horario de vencidos.
> **Resultado:** tareas pendientes ejecutables, historial de estados y el evento
> outbound `seguimiento.creado`.
> **Fuente:** `seguimientos.service.ts`, `reglas-seguimiento.service.ts`,
> `seguimientos-vencidos.service.ts`, `asignacion.service.ts`.

## Objetivo

Un seguimiento es la **unidad de trabajo** del CRM. Puede nacer manualmente,
por una regla de catálogo o por un evento automático; siempre lleva acción,
plazo, prioridad y responsable. El vencimiento se resuelve con una tarea periódica.

## Creación manual

```mermaid
flowchart TD
  subgraph AG["Pool · Agente"]
    A["POST /api/seguimientos<br/>@Roles('agente') @Familia('B')"]:::start
  end

  subgraph CRM["Pool · CRM"]
    B{"¿Catálogo tiene<br/>estado pendiente?"}:::dec
    C["Transacción:<br/>¿existe la interacción padre? (404 si no)"]
    D["INSERT crm.seguimiento_crm<br/>pendiente · prioridad media por defecto<br/>responsable heredado de la interacción"]
    E["moverInteraccionAEnGestion<br/>registrada / asignada → en_gestion"]
    F["historial_cliente<br/>tipoEvento seguimiento_creado"]
    G["COMMIT"]
    E0["400 · catálogo sin estado pendiente"]:::err
    K["Seguimiento disponible"]:::fin
  end

  subgraph BUS["Pool · Event bus / Facturación"]
    H["Publicar seguimiento.creado<br/>a facturacion (destination)"]
    I{"¿Entrega del webhook?"}:::dec
    J["Log de error, sin rollback"]:::err
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  A --> B
  B -->|"Sí"| C
  B -.->|"No"| E0
  C --> D --> E --> F --> G --> H --> I
  I -->|"OK"| K
  I -->|"Falla"| J
  J --> K
```

> El sobre solo lleva IDs, fecha programada, acción requerida y estado:
> **sin datos personales** (`buildSeguimientoCreadoEvent`).

## Motor de reglas

`ReglasSeguimientoService.aplicar` se invoca desde: creación de interacción,
respuesta de encuesta, interacciones automáticas y `completado` con resultado.

```mermaid
flowchart TD
  subgraph ORIG["Pool · Contexto de entrada"]
    A["Contexto: idTipo + idResultado<br/>+ idInteraccion + idCliente + fecha"]:::start
  end

  subgraph CRM["Pool · Motor de reglas del CRM"]
  B["Buscar regla activa<br/>resultado exacto gana sobre la genérica<br/>orden → idRegla"]
  C{"¿Existe regla?"}:::dec
  D{"¿Ya hay seguimiento abierto<br/>con la misma acción?"}:::dec
  E["Catálogo sin estado pendiente<br/>→ no crear"]
  F["vencimiento = fecha + plazoDias"]
  G["AsignacionService.elegir(perfil de la regla)<br/>fallback: idEmpleado del contexto"]
  H["INSERT crm.seguimiento_crm<br/>pendiente · intentos 0 · prioridad/idAccion de la regla"]
  I["Sin acción (evita duplicar cadena)"]:::fin
  J["Seguimiento creado"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;

  A --> B --> C
  C -->|"No"| I
  C -->|"Sí"| D
  D -->|"Sí"| I
  D -->|"No"| E
  E --> F --> G --> H --> J
```

### Reglas semilla

| Tipo | Resultado | Acción | Plazo | Prioridad | Perfil |
|---|---|---|---|---|---|
| `entrega` | — | `enviar_encuesta` | 1 d | media | externo |
| `entrega_fallida` | — | `verificar_despacho` | 1 d | alta | externo |
| `pago_pendiente` | — | `enviar_email` | 2 d | media | externo |
| `pedido_cancelado` | — | `llamar` | 3 d | media | interno |
| `carrito_abandonado` | — | `enviar_whatsapp` | 1 d | baja | externo |
| `reclamo_cerrado` | — | `llamar` | 7 d | baja | interno |
| `encuesta_recepcion` | `me_llego_bien` | `cerrar_caso` | 1 d | baja | externo |
| `encuesta_recepcion` | `no_me_llego_bien` | `derivar_postventa` | 1 d | alta | interno |
| `encuesta_recepcion` | `sin_respuesta` | `llamar` | 2 d | media | interno |
| `llamada` | `no_contactado` | `enviar_email` | 2 d | media | interno |
| `consulta_comercial` | `interesado` | `llamar` | 2 d | media | interno |
| `solicitud_cotizacion` | — | `enviar_cotizacion` | 2 d | alta | interno |
| `seguimiento_comercial` | `no_contactado` | `llamar` | 1 d | alta | interno |
| `negociacion` | `interesado` | `llamar` | 1 d | alta | interno |
| `contacto_fidelizacion` | `interesado` | `enviar_whatsapp` | 1 d | baja | externo |
| `recuperacion_cliente` | `no_contactado` | `llamar` | 2 d | media | externo |

Fuente: `database/migrations/20261213_catalogos_seed.sql` y
`20261214_tipificacion_comercial.sql`.

## Cambio de estado

```mermaid
flowchart TD
  subgraph AG["Pool · Agente"]
    A["PATCH /:id/estado"]:::start
  end

  subgraph CRM["Pool · CRM"]
  B{"¿Estado actual es<br/>completado / cancelado<br/>y cambia?"}:::dec
  E1["400 · no admite más cambios"]:::err
  C{"¿Mismo estado?"}:::dec
  D["Sin operación (retry idempotente)"]:::fin
  F["Guardar idEstado + idResultado opcional"]
  G{"¿Nuevo estado?"}:::dec
  H["en_proceso → interacción a en_gestion"]
  I["completado + resultado → aplicar regla siguiente"]
  J["seguimiento_estado_hist<br/>+ historial_cliente seguimiento_actualizado"]
  K["Seguimiento actualizado"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  A --> B
  B -->|"Sí"| E1
  B -->|"No"| C
  C -->|"Sí"| D
  C -->|"No"| F --> G
  G -->|"en_proceso"| H
  G -->|"completado + resultado"| I
  G -->|"otro"| J
  H --> J
  I --> J --> K
```

Estados: `pendiente` → `en_proceso` → `completado` (terminal) o `cancelado`
(terminal). `vencido` y `escalado` los escribe la tarea periódica.

## Vencidos y escalado (timer)

```mermaid
flowchart TD
  subgraph TIMER["Pool · Tarea programada (Sistema)"]
    T["Cada SEGUIMIENTOS_VENCIDOS_INTERVAL_MS<br/>(1 h por defecto) o llamada directa"]:::start
  end

  subgraph CRM["Pool · CRM"]
  P{"¿Catálogo tiene<br/>pendiente / vencido / escalado?"}:::dec
  N["Sin cambio"]:::fin
  Q["SELECT pendiente / en_proceso<br/>con fecha_vencimiento < hoy"]
  R{"¿prioridad = alta?"}:::dec
  S["escalado"]
  V["vencido"]
  W["UPDATE estado<br/>+ seguimiento_estado_hist (Sistema)"]
  X["historial_cliente<br/>seguimiento_escalado / seguimiento_vencido"]
  Y["Resumen: { vencidos, escalados }<br/>warn si hay escalados"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;

  T --> P
  P -->|"No"| N
  P -->|"Sí"| Q --> R
  R -->|"Sí"| S
  R -->|"No"| V
  S --> W
  V --> W --> X --> Y
```

## Asignación de responsable

`AsignacionService.elegir(cliente, perfil)`:

1. Ejecutivo **habitual** del cliente (más interacciones, luego más reciente) si
   su `crm.empleado_perfil.tipo` coincide con el perfil requerido.
2. Si no, candidatos de RRHH (`maestros.findAllEmpleados()`); si RRHH falla, se
   usan las filas de `crm.empleado_perfil` con ese perfil.
3. Se filtra por perfil (ausencia = `interno`) y se elige el de **menor carga**:
   seguimientos `pendiente`/`en_proceso` **más** interacciones
   `asignada`/`en_gestion`; desempate por menor ID. `null` si no hay candidatos.

## Ver también

[01 · Ciclo de vida](01-ciclo-vida-crm.md) · [04 · Interacciones](04-interacciones.md) ·
[06 · Familia A](06-interacciones-automaticas.md) · [`../events.md`](../events.md)
