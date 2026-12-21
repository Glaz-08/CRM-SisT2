# 06 · Familia A: interacciones automáticas

> **Entrada:** timer de 15 minutos y eventos `pedido.creado` / `reclamo.creado`.
> **Resultado:** interacciones en estado `asignada`, canal `sistema`, con ejecutivo
> externo; opcionalmente una encuesta de recepción.
> **Fuente:** `deteccion-programada.service.ts`, `interacciones-automaticas.service.ts`,
> `integracion.listener.ts`.

## Objetivo

El CRM no espera a que un agente descubra los eventos: detecta entregas, pagos
pendientes, carritos abandonados y reclamos cerrados, y genera trabajo para un
ejecutivo **externo**. La idempotencia evita duplicados aunque el origen reenvíe.

## Detección programada

```mermaid
flowchart TD
  subgraph SYS["Pool · Tarea programada"]
    T["Cada AUTOMATICAS_INTERVAL_MS<br/>(15 min por defecto) o detectar()"]:::start
  end

  subgraph LOG["Pool · Logística"]
    G["Tracking de Logística<br/>GET {LOGISTICA_API_URL}/tracking"]
    G1{"¿Guía ENTREGADO<br/>con idPedido?"}:::dec
    G2{"¿Guía FALLIDA?"}:::dec
    GE["entrega · clave auto:guia:{idGuia}:entrega"]
    GF["entrega_fallida · clave auto:guia:{idGuia}:entrega_fallida"]
    RUT["Resolver cliente por RUT del maestro"]
  end

  subgraph ECOM["Pool · E-Commerce"]
    P["Pedidos de los últimos 30 días"]
    P1{"¿pendiente y<br/>fecha ≤ hoy-2?"}:::dec
    P2{"¿cancelada?"}:::dec
    PP["pago_pendiente · clave auto:pedido:{id}:tipo"]
    PC["pedido_cancelado"]
    C["Carritos abandonados desde hoy-1"]
    CA["carrito_abandonado · clave auto:carrito:{id}"]
  end

  subgraph POST["Pool · Postventa"]
    R["Reclamos cerrados de Postventa"]
    RC["reclamo_cerrado · clave auto:reclamo:{id}"]
  end

  subgraph CRM["Pool · CRM"]
    REG["InteraccionesAutomaticasService.registrar<br/>(una transacción por ítem)"]
    SUM["Resumen por tipo<br/>el error de un ítem no detiene los demás"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;

  T --> G --> G1
  G1 -->|"Sí"| GE
  G1 -->|"No"| G2
  G2 -->|"Sí"| GF
  G2 -->|"No"| P
  GE --> RUT
  GF --> RUT
  RUT --> REG
  T --> P
  P --> P1
  P1 -->|"Sí"| PP
  P1 -->|"No"| P2
  P2 -->|"Sí"| PC
  P2 -->|"No"| C
  PP --> REG
  PC --> REG
  C --> CA --> REG
  T --> R --> RC --> REG
  REG --> SUM
```

## Registro de una interacción automática

Válido tanto para la detección programada como para los eventos inbound.

```mermaid
flowchart TD
  subgraph ORIG["Pool · Origen del disparo"]
    A["Datos: tipo, idCliente, clave,<br/>origenTipo, origenId, detalle, idPedido"]:::start
  end

  subgraph CRM["Pool · CRM"]
  B["Catálogo: canal sistema + tipo_interaccion<br/>con el código del tipo"]
  C{"¿Catálogo completo?"}:::dec
  W1["warn · no se crea"]:::err
  D["AsignacionService.elegir(cliente, 'externo')"]
  E{"¿Hay ejecutivo externo?"}:::dec
  W2["warn · sin ejecutivo externo<br/>no se crea"]:::err
  F["INSERT evento_procesado<br/>ON CONFLICT DO NOTHING RETURNING 1"]
  G{"¿Primera vez?"}:::dec
  H["Duplicado ignorado"]:::fin
  I["INSERT interaccion_crm<br/>estado asignada · asignado al externo<br/>origen pedido / reclamo / guía"]
  J["historial_cliente interaccion_{tipo}<br/>origen: Postventa | Logística | E-Commerce"]
  K["ReglasSeguimiento.aplicar(idResultado null)"]
  L{"¿Tipo = entrega<br/>con idPedido?"}:::dec
  M["INSERT encuesta_recepcion<br/>estado pendiente · ON CONFLICT DO NOTHING"]
  N["Interacción automática creada"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  A --> B --> C
  C -->|"No"| W1
  C -->|"Sí"| D --> E
  E -->|"No"| W2
  E -->|"Sí"| F --> G
  G -->|"No"| H
  G -->|"Sí"| I --> J --> K --> L
  L -->|"Sí"| M --> N
  L -->|"No"| N
```

## Desde eventos inbound

`IntegracionListener` reacciona a `pedido.creado` y `reclamo.creado` dentro de la
misma transacción de ingesta:

| Evento | Tipo de interacción | Clave de idempotencia | Origen |
|---|---|---|---|
| `pedido.creado` | `pedido_creado` | `auto:evento:{event.id}` | `pedido` |
| `reclamo.creado` | `reclamo_creado` | `auto:evento:{event.id}` | `reclamo` |

Los errores se registran en log y **nunca se propagan** al emisor del evento.

## Tipos automáticos y su regla

| Tipo | Regla disparada |
|---|---|
| `pedido_creado` | Sin regla semilla (solo se registra). |
| `entrega` | `enviar_encuesta` (1 d, media, externo) + encuesta de recepción. |
| `entrega_fallida` | `verificar_despacho` (1 d, alta, externo). |
| `pago_pendiente` | `enviar_email` (2 d, media, externo). |
| `pedido_cancelado` | `llamar` (3 d, media, interno). |
| `carrito_abandonado` | `enviar_whatsapp` (1 d, baja, externo). |
| `reclamo_creado` | Sin regla semilla. |
| `reclamo_cerrado` | `llamar` (7 d, baja, interno). |

## Puntos de control

- Idempotencia con `crm.evento_procesado`; las claves propias por origen
  (`auto:guia:…`, `auto:pedido:…`, `auto:carrito:…`, `auto:reclamo:…`,
  `auto:evento:…`) conviven con el ID del sobre de integración.
- Un ítem que falla no detiene el resumen: `crear()` captura la excepción.
- Si Logística no está disponible, el bloque de guías se omite sin error.

## Ver también

[05 · Seguimientos](05-seguimientos.md) ·
[07 · Encuestas y reseñas](07-encuestas-y-resenas.md) ·
[08 · Integración de eventos](08-integracion-eventos.md)
