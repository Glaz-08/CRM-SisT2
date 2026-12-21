# 08 · Integración de eventos

> **Entrada:** `POST /api/events` (genérico) y `POST /api/integraciones/ecommerce/pedidos`.
> **Resultado:** bus interno de NestJS, historial de cliente, bitácora en memoria y,
> opcionalmente, un webhook HTTP a otros módulos.
> **Fuente:** `integracion.service.ts`, `integracion.controller.ts`,
> `ecommerce.controller.ts`, `integracion.listener.ts`, `event-dto.registry.ts`,
> `common/adapters/`, `mock-erp/`.

## Objetivo

Única puerta de entrada para los payloads de otros grupos. Valida el **sobre** y
el **payload específico**, descarta duplicados y solo entonces publica. La
salida (`seguimiento.creado`) se publica después del commit con
`CompositeEventPublisher`.

## Ingesta inbound

```mermaid
flowchart TD
  A["POST /api/events<br/>@Public + IntegrationApiKeyGuard"]:::start
  B["ValidationPipe → EventEnvelopeDto"]
  C{"¿Tipo en allowlist<br/>(cliente.actualizado / pedido.creado /<br/>reclamo.creado)?"}:::dec
  E1["400 · tipo desconocido / no habilitado"]:::err
  D["plainToInstance + validate<br/>whitelist + forbidNonWhitelisted"]
  E2["400 · payload inválido<br/>(con detalles)"]:::err
  F["Normalizar sobre:<br/>id = Idempotency-Key | dto.id | uuid<br/>occurredAt = ahora · version 1.0"]
  G["Transacción: INSERT evento_procesado<br/>ON CONFLICT DO NOTHING RETURNING 1"]
  H{"¿Duplicado?"}:::dec
  I["202 · accepted: true, duplicate: true<br/>(sin publicar)"]:::fin
  J{"¿cliente.actualizado?"}:::dec
  K["historial_cliente tipoEvento cliente_actualizado<br/>origen según source"]
  L["emitAsync(event.type)<br/>emitAsync(crm.payload.received)"]
  M["EventLogService (bitácora en memoria, máx. 100)"]
  N["202 · accepted: true, eventId, type"]:::fin

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  A --> B --> C
  C -->|"No"| E1
  C -->|"Sí"| D
  D -->|"Errores"| E2
  D -->|"OK"| F --> G --> H
  H -->|"Sí"| I
  H -->|"No"| J
  J -->|"Sí"| K --> L
  J -->|"No"| L
  L --> M --> N
```

## Pedido de E-Commerce y listeners

```mermaid
flowchart LR
  subgraph EXT["Pool · E-Commerce"]
    P["POST /api/integraciones/ecommerce/pedidos<br/>contrato propio sin cambios"]
  end
  subgraph CRM["Pool · CRM"]
    TR["Traducir a sobre:<br/>source ecommerce · pedido.creado<br/>payload idPedido / idCliente / fecha / total"]
    ING["IntegracionService.ingest"]
    L1["IntegracionListener<br/>crm.payload.received → log"]
    L2["pedido.creado / reclamo.creado<br/>→ InteraccionesAutomaticas.registrarDesdeEvento<br/>(error se loguea, no rompe la ingesta)"]
    L3["pedido.creado / reclamo.creado<br/>→ ClientesListener.recalcularUno"]
    LOG["EventLogService (memoria, máx. 100)<br/>GET/DELETE /api/mock/events si ENABLE_MOCKS"]
  end

  P --> TR --> ING
  ING --> L1
  ING --> L2
  ING --> L3
  ING --> LOG
```

## Publicación outbound

```mermaid
flowchart TD
  A["Seguimiento confirmado en BD (post-commit)"]:::start
  B["buildSeguimientoCreadoEvent<br/>solo IDs + fecha + acción + estado"]
  C["CompositeEventPublisher.publish(event, 'facturacion')"]
  D["NestEventPublisher → EventEmitter2<br/>siempre, en el mismo proceso"]
  E{"¿target y EVENT_DELIVERY_MODE=http?"}:::dec
  F["Fin: solo bus interno<br/>(default `nest` o sin target)"]:::fin
  G["HttpEventPublisher<br/>POST webhook · timeout 3 s · 2 reintentos<br/>solo 5xx/408/429 se reintentan"]
  H{"¿Entrega OK?"}:::dec
  I["Log de error y relanza<br/>sin rollback del seguimiento"]:::err
  J["Facturación confirma el webhook"]:::fin

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  A --> B --> C --> D --> E
  E -->|"no"| F
  E -->|"sí"| G --> H
  H -->|"Sí"| J
  H -->|"No"| I
```

> En modo demo (`ENABLE_MOCKS=true`) el `MockEventBusListener` se suscribe al bus
> interno y copia `seguimiento.creado` a la bandeja `facturacion` e
> `cliente.actualizado` a `inventario`, para inspeccionarlos con
> `GET /api/mock/events` sin levantar webhooks reales.

## Contratos y seguridad

| Aspecto | Regla |
|---|---|
| Sobre | `id`, `source`, `type`, `occurredAt`, `version`, `payload`. |
| Allowlist de ingesta | Solo `cliente.actualizado`, `pedido.creado` y `reclamo.creado` tienen DTO registrado en `event-dto.registry.ts`; cualquier otro tipo (incluido `seguimiento.creado`) responde `400`. |
| Idempotencia | `crm.evento_procesado(id_evento, tipo_evento)`; la clave es `Idempotency-Key` si viene, si no `dto.id`, si no un UUID nuevo. El duplicado devuelve `202` con `duplicate: true` y **no** se vuelve a publicar. |
| API key | `INTEGRATION_API_KEY` protege `/api/events` y `/api/integraciones/ecommerce/pedidos` (`X-API-Key` o Bearer, comparadas con `timingSafeEqual`). Sin clave configurada el guard deja pasar todo (modo demo). |
| Mocks | `/api/mock/*` devuelve `404` salvo que `ENABLE_MOCKS=true` (`MockEnabledGuard`). |
| Confiabilidad | No hay outbox transaccional: el webhook se intenta **después** del commit, con timeout de 3 s y 2 reintentos (solo 5xx/408/429); si falla se loguea y el dato de negocio queda confirmado. |
| Sin PII | El sobre outbound no incluye `detalle` ni datos personales, solo IDs y fechas. |

## Ver también

[06 · Familia A](06-interacciones-automaticas.md) ·
[05 · Seguimientos](05-seguimientos.md) ·
[`../events.md`](../events.md)
