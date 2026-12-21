# BPMN del módulo CRM

Diagramas en Mermaid (`flowchart`) que documentan **el flujo implementado** en
`backend/src` y las migraciones de `database/`, no el flujo deseado. Si el código
cambia, se actualiza el diagrama correspondiente.

## Índice

| # | Proceso | Entrada principal | Resultado |
|---|---|---|---|
| [01](01-ciclo-vida-crm.md) | Ciclo de vida del caso CRM | Pedido, guía, reclamo o contacto | Caso cerrado o derivado |
| [02](02-autenticacion-y-permisos.md) | Autenticación y permisos | `POST /auth/login`, `/auth/clientes/login` | JWT + permiso por request |
| [03](03-clientes.md) | Alta y ciclo de vida del cliente | `POST /clientes`, eventos de pedido | `master.cliente` + estado del cliente |
| [04](04-interacciones.md) | Interacciones y casos | `POST /interacciones` | Interacción asignada, en gestión o cerrada |
| [05](05-seguimientos.md) | Seguimientos, reglas y vencimientos | `POST /seguimientos`, timer horario | Cadena de tareas + evento outbound |
| [06](06-interacciones-automaticas.md) | Familia A (interacciones automáticas) | Timer de 15 min + eventos inbound | Interacciones del sistema con idempotencia |
| [07](07-encuestas-y-resenas.md) | Encuesta de recepción y reseñas | Portal del cliente | Cierre del caso o derivación a Postventa |
| [08](08-integracion-eventos.md) | Integración de eventos | `POST /events`, pedido E-Commerce | Bus interno + historial + webhook |
| [09](09-segmentacion.md) | Segmentación y potencial | Timer diario, `POST /segmentacion/recalcular` | `crm.cliente_segmento` |
| [10](10-vista-360-y-reportes.md) | Vista 360°, historial y reportes | `GET /clientes/:id/ficha`, `/reportes/*` | Lectura agregada, sin escrituras |
| [11](11-administracion.md) | Administración (ejecutivos y catálogos) | `POST /empleados`, `/catalogos/*` | Perfiles y catálogos activos |

## Convenciones de los diagramas

- `subgraph` = pool/actor (Cliente, CRM, RRHH, E-Commerce, Logística, Postventa, Facturación).
- `{"..."}` = decisión; `-->|etiqueta|` = flujo condicional.
- `Post-commit` = la transacción ya confirmó; un fallo posterior solo se registra en log.
- Las tablas que se escriben se nombran con `crm.`; `master.` y `rrhh.` pertenecen a otros dueños.

## Vocabulario (códigos exactos del código / migraciones)

| Catálogo | Códigos |
|---|---|
| `estado_interaccion` | `registrada` → `asignada` → `en_gestion` → `cerrada` (terminal). Atajo: `registrada` → `cerrada` solo admin. |
| `estado_seguimiento` | `pendiente`, `en_proceso`, `completado` (terminal), `cancelado` (terminal), `vencido`, `escalado` |
| `estado_cliente` | `nuevo`, `activo`, `inactivo`, `recuperado` |
| `encuesta_recepcion.estado` | `pendiente`, `respondida` (`expirada` existe solo en el tipo, nunca se escribe) |
| `prioridad` | `baja`, `media`, `alta` |
| Familias | `A` = automática (canal `sistema`, perfil `externo`) · `B` = operada (perfil `interno`) |
| Resultados de encuesta | `me_llego_bien`, `no_me_llego_bien` |

## Eventos

| Evento | Dirección | Estado real |
|---|---|---|
| `cliente.actualizado` | inbound | Solo se registra en log (`ClientesListener`); no recalcula el estado. |
| `pedido.creado` | inbound | Interacción automática (`IntegracionListener`) + recálculo del cliente. |
| `reclamo.creado` | inbound | Igual que `pedido.creado`: interacción automática + recálculo. |
| `seguimiento.creado` | **outbound** | Se publica a `facturacion` tras el commit; sin datos personales. |
| `crm.payload.received` | interno | Se emite después del evento inbound para auditoría. |
| `crm.cliente.validado`, `crm.interaccion.registrada`, `crm.seguimiento.programado`, `crm.historial.actualizado` | — | Declarados en `crm.events.ts` pero **nunca se emiten**; no se dibujan transiciones para ellos. |

## Fuentes

- `backend/src/modules/`, `backend/src/auth/`, `backend/src/common/`
- `database/migrations/20261213_catalogos_seed.sql`, `20261214_tipificacion_comercial.sql`, `20261214_interaccion_estado_asignacion.sql`, `20261214_cliente_ciclo_vida.sql`
- Documentación relacionada: [`../bpmn-crm.md`](../bpmn-crm.md) (resumen original), [`../events.md`](../events.md), [`../api.md`](../api.md), [`../crm-schema.md`](../crm-schema.md)
