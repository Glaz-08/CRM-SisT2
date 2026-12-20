# Esquema `crm`

El CRM es dueño de sus tablas (interacción, seguimiento, historial, catálogos y
perfiles). No crea ni modifica tablas de otros módulos y no usa `synchronize`.
El DDL de referencia para un PostgreSQL local está en `database/init/01_schema.sql`
y las migraciones versionadas en `database/migrations/`.

Para aplicar todo de una vez hay **dos roles** dueños: las tablas `crm` son de
`si2_22026` y `master.cliente` de `neondb_owner`.

```bash
# 1) Esquema crm y datos (como dueño de las tablas crm)
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f database/migrations/20261213_squash_all.sql

# 2) Columnas de CRM en master.cliente (como dueño de master.cliente)
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f database/migrations/20261213_squash_master_cliente.sql
```

Ambos archivos terminan en `COMMIT`. Si se ejecutan en un cliente gráfico hay
que confirmar la transacción (Commit), no solo ejecutar las sentencias.

El squash es idempotente: crea el esquema final, carga catálogos/parámetros y
migra datos legacy (`canal`/`estado`, credencial `id_cliente`→`email`). El
primer archivo omite `master.cliente` con un aviso si el rol no es su dueño.

## Diagrama lógico

```mermaid
erDiagram
    CLIENTE_MAESTRO_EXTERNO ||--o{ INTERACCION_CRM : "id_cliente"
    EMPLEADO_MAESTRO_EXTERNO ||--o{ INTERACCION_CRM : "id_empleado"
    CLIENTE_MAESTRO_EXTERNO ||--o{ HISTORIAL_CLIENTE : "id_cliente"
    INTERACCION_CRM ||--o{ SEGUIMIENTO_CRM : "id_interaccion"
    SEGUIMIENTO_CRM ||--o{ SEGUIMIENTO_ESTADO_HIST : "id_seguimiento"
    CATALOGO_CANAL ||--o{ INTERACCION_CRM : "id_canal"
    CATALOGO_TIPO ||--o{ INTERACCION_CRM : "id_tipo"
    CATALOGO_ESTADO ||--o{ SEGUIMIENTO_CRM : "id_estado"

    INTERACCION_CRM {
        int id_interaccion PK
        int id_cliente
        int id_empleado
        date fecha
        int id_canal FK
        int id_tipo FK
        int id_resultado FK
        text origen_tipo
        text origen_id
        text detalle
    }

    SEGUIMIENTO_CRM {
        int id_seguimiento_crm PK
        int id_interaccion FK
        date fecha_programada
        text accion_requerida
        int id_estado FK
        int id_accion FK
        text prioridad
        date fecha_vencimiento
        int id_empleado_asignado
        int intentos
    }

    SEGUIMIENTO_ESTADO_HIST {
        int id_hist PK
        int id_seguimiento FK
        int id_estado_anterior FK
        int id_estado_nuevo FK
        timestamptz fecha
        text responsable
    }

    HISTORIAL_CLIENTE {
        int id_historial PK
        int id_cliente
        date fecha
        text tipo_evento
        text descripcion
    }
```

`CLIENTE_MAESTRO_EXTERNO` y `EMPLEADO_MAESTRO_EXTERNO` son relaciones **lógicas**.
El CRM no crea claves foráneas contra ellos.

- **Cliente real:** `"master"."cliente"` en la base `si2_22026`. El adaptador
  `DbClienteMaestroAdapter` lo consulta en solo lectura con
  `CLIENTE_MAESTRO_MODE=db`.
- **Empleado:** todavía no existe el esquema `RRHH` en `si2_22026`. Se usa
  `EMPLEADO_MAESTRO_MODE=mock` (IDs 1..3) hasta que RRHH exponga su tabla.

### Mapeo del maestro de clientes

| Columna `"master"."cliente"` | Campo del puerto/API |
|---|---|
| `id_cliente` | `idCliente` |
| `rut` | `rut` |
| `nombre` | `nombre` |
| `correo` | `email` |

`telefono` y `direccion` existen en la tabla maestra, pero no forman parte del
contrato mínimo actual del CRM.

## `crm.interaccion_crm`

Registra un contacto comercial con un cliente.

| Columna | Tipo | Nulo | Restricción | Descripción |
|---|---|---|---|---|
| `id_interaccion` | integer | no | PK, identity | Identificador interno |
| `id_cliente` | integer | no | — | ID del maestro de clientes |
| `id_empleado` | integer | no | — | ID del maestro de empleados |
| `fecha` | date | no | default `CURRENT_DATE` | Fecha del contacto |
| `id_canal` | integer | no | FK → `crm.canal` | Canal tipificado |
| `id_tipo` | integer | no | FK → `crm.tipo_interaccion` | Tipo de interacción |
| `id_resultado` | integer | sí | FK → `crm.resultado` | Resultado del contacto |
| `origen_tipo` | text | sí | `pedido`, `reclamo`, `guia` | Módulo que originó el contacto |
| `origen_id` | text | sí | — | ID del pedido/reclamo/guía de origen |
| `detalle` | text | no | `btrim(detalle) <> ''` | Detalle del contacto |

## `crm.seguimiento_crm`

Registra una acción pendiente asociada a una interacción.

| Columna | Tipo | Nulo | Restricción | Descripción |
|---|---|---|---|---|
| `id_seguimiento_crm` | integer | no | PK, identity | Identificador interno |
| `id_interaccion` | integer | no | FK → `interaccion_crm` | Interacción origen |
| `fecha_programada` | date | no | — | Fecha planificada de la acción |
| `accion_requerida` | text | no | `btrim(accion_requerida) <> ''` | Acción a realizar |
| `id_estado` | integer | no | FK → `crm.estado_seguimiento` | Estado actual |
| `id_accion` | integer | sí | FK → `crm.accion` | Acción tipificada |
| `detalle_accion` | text | sí | — | Detalle libre de la acción |
| `prioridad` | text | no | `baja`, `media`, `alta` (default `media`) | Prioridad |
| `fecha_vencimiento` | date | sí | — | Vencimiento del seguimiento |
| `id_empleado_asignado` | integer | sí | — | Ejecutivo asignado |
| `intentos` | integer | no | default `0` | Intentos de contacto |
| `id_interaccion_origen` | integer | sí | FK → `interaccion_crm` | Interacción que lo originó |

Estados del catálogo (`crm.estado_seguimiento`): `pendiente`, `en_proceso`,
`completado`, `cancelado`, `vencido` y `escalado`.

El API resuelve el estado inicial `pendiente` desde el catálogo. Los cambios de
estado se guardan además en `crm.seguimiento_estado_hist` con fecha y responsable.

## `crm.seguimiento_estado_hist`

| Columna | Tipo | Nulo | Restricción | Descripción |
|---|---|---|---|---|
| `id_hist` | integer | no | PK, identity | Identificador interno |
| `id_seguimiento` | integer | no | FK → `seguimiento_crm` | Seguimiento afectado |
| `id_estado_anterior` | integer | sí | FK → `estado_seguimiento` | Estado previo (nulo al crear) |
| `id_estado_nuevo` | integer | no | FK → `estado_seguimiento` | Estado nuevo |
| `fecha` | timestamptz | no | default `now()` | Momento del cambio |
| `responsable` | text | no | — | ID del empleado o `Sistema` |

## `crm.user_review`

Satisfacción declarada por el cliente para un pedido. Se escribe desde
`POST /api/resenas` con el `id_cliente` del JWT; el pedido debe figurar en las
encuestas de ese cliente. Una fila por pedido y cliente.

| Columna | Tipo | Nulo | Restricción | Descripción |
|---|---|---|---|---|
| `id_review` | integer | no | PK, identity | Identificador interno |
| `id_pedido` | integer | no | unique con `id_cliente` | Pedido de `ecommerce_ventas.ecom_pedido` |
| `id_cliente` | integer | no | unique con `id_pedido` | Cliente del maestro externo |
| `comentario` | text | sí | — | Comentario libre del cliente |
| `calificacion` | numeric(2,1) | no | `0..5`, pasos de `0,5` | Satisfacción del pedido |
| `fecha_creacion` | timestamptz | no | default `now()` | Momento del guardado (también en cada actualización) |

### Cómo se genera una reseña pendiente

`pedido.creado` no crea reseñas: el pendiente nace de la **detección de entrega
de Logística**.

1. E-Commerce crea `ecommerce_ventas.ecom_pedido` y emite `pedido.creado`; en el
   CRM eso solo genera una interacción `pedido_creado`.
2. Logística debe tener una guía con `ot.id_pedido` igual a ese pedido,
   `clienteRut` que exista en `"master"."cliente"` y `estadoActual` que contenga
   `ENTREGADO`.
3. `DeteccionProgramadaService.detectar()` corre cada
   `AUTOMATICAS_INTERVAL_MS` (15 min por defecto; no hay endpoint manual).
   `detectarGuias()` consulta `logistica.getTracking({})` por `LOGISTICA_PORT`
   (requiere `LOGISTICA_API_URL` y las cabeceras `X-Caller-Module: crm` y
   `X-Module-API-Key`); si el tracking no está disponible, no hace nada.
4. Para cada guía entregada con `idPedido`, resuelve `idCliente` por RUT y crea
   una interacción `entrega` con `InteraccionesAutomaticasService.registrar`,
   usando la clave idempotente `auto:guia:<idGuia>:entrega`. Requiere los catálogos
   `sistema`/`entrega` y un ejecutivo `externo` asignado al cliente
   (`crm.empleado_perfil.tipo = 'externo'`).
5. Ese registro inserta `crm.encuesta_recepcion (id_interaccion, id_cliente,
   id_pedido)` con `estado = 'pendiente'`, que es lo que lista
   `GET /api/encuestas/pendientes` y muestra «Mis pedidos › Calificar».

Para la demo local se pueden sembrar `crm.interaccion_crm` y
`crm.encuesta_recepcion` directamente, como en `database/init/04_demo_full.sql`
(pedido `1604`, cliente `1`), sin depender de Logística.

Nota: `encuesta_recepcion.id_pedido` es texto y `user_review.id_pedido` es entero;
el id del pedido debe ser numérico para poder guardar la reseña.

Las reseñas alimentan el modelo de potencial: la calificación promedio del
cliente se mezcla con las métricas operativas de satisfacción mediante el peso
editable `peso_calificacion_satisfaccion` (ver `crm.parametro`). Además
`GET /segmentacion/clientes` y `GET /reportes/kpis` exponen
`calificacionPromedio`, `totalResenas` y `resenasPositivas`.

## Catálogos

`crm.categoria_interaccion`, `crm.tipo_interaccion`, `crm.canal`,
`crm.resultado`, `crm.accion`, `crm.estado_seguimiento` y
`crm.regla_seguimiento` se cargan con `20261213_catalogos_seed.sql` y se
exponen completos en `GET /api/catalogos`.

## `crm.tipo_cliente`

| Columna | Tipo | Nulo | Restricción | Descripción |
|---|---|---|---|---|
| `id_tipo_cliente` | integer | no | PK, identity | Identificador |
| `codigo` | text | no | unique | `persona`, `empresa` |
| `nombre` | text | no | — | Etiqueta visible |
| `activo` | boolean | no | default `true` | Disponible en formularios |

## `crm.parametro`, `crm.parametro_hist` y `crm.cliente_segmento`

`crm.parametro` guarda el modelo editable (`clave`, `valor`, `descripcion`,
`modo`). `modo` es `FIJO` o `PERCENTIL` (P33/P66 de los compradores) y aplica a
los pares de ticket, volumen y frecuencia. El set completo son los pesos
aditivos 35/30/20/15, el peso de las reseñas dentro de la satisfacción
(`peso_calificacion_satisfaccion`, por defecto 0.5), los multiplicadores `W_vig`,
las ventanas de vigencia, los umbrales por métrica, las reglas de satisfacción y
los cortes de potencial (medio 55, alto 80, bloqueo de insatisfechos). La
precedencia de vigencia es Sin compras → Nuevo → Activo → Inactivo.

`crm.parametro_hist` audita cada cambio: `clave`, `valor_anterior`,
`valor_nuevo`, `modo_anterior`, `modo_nuevo`, `fecha` y `responsable`. Se escribe
en la misma transacción que el cambio; la vista previa no audita.

`crm.cliente_segmento` guarda una fila por cliente con métricas (pedidos,
unidades, ticket, gasto, reclamos, entregas fallidas), las 5 dimensiones,
`indice_potencial`, `tramo`, `es_potencial` y `fecha_calculo`. La recalcula
`POST /segmentacion/recalcular`, la tarea diaria y cada `PATCH
/segmentacion/parametros`. El índice es
`W_vig × (w_P·P + w_S·S + w_F·F + w_V·V)`.

## Cambios en `master.cliente`

`20261213_clientes_tipo.sql` agrega dos columnas con default para no romper los
INSERT de E-Commerce:

| Columna | Tipo | Default | Descripción |
|---|---|---|---|
| `id_tipo_cliente` | integer | Persona | FK → `crm.tipo_cliente` |
| `fecha_registro` | date | `CURRENT_DATE` | Alta del cliente; para los existentes, su primer pedido |

## `crm.empleado_perfil`

| Columna | Tipo | Nulo | Restricción | Descripción |
|---|---|---|---|---|
| `id_empleado` | integer | no | PK | ID del maestro de empleados |
| `tipo` | text | no | `interno`, `externo` | Familia que gestiona |
| `fecha_actualizacion` | timestamptz | no | default `now()` | Última asignación |

## `crm.historial_cliente`

Vista 360° de eventos del cliente. No tiene FK porque el maestro de clientes es
externo.

| Columna | Tipo | Nulo | Restricción | Descripción |
|---|---|---|---|---|
| `id_historial` | integer | no | PK, identity | Identificador interno |
| `id_cliente` | integer | no | — | Cliente afectado |
| `fecha` | date | no | default `CURRENT_DATE` | Fecha del evento |
| `tipo_evento` | text | no | `btrim(tipo_evento) <> ''` | Tipo de evento |
| `descripcion` | text | no | `btrim(descripcion) <> ''` | Texto legible |
| `origen` | text | sí | `CRM`, `E-Commerce`, `Postventa`, `Logística` | Módulo de origen |
| `origen_id` | text | sí | — | Pedido/reclamo/guía para agrupar |

Tipos de evento generados por el CRM:

| Tipo | Origen |
|---|---|
| `contacto_comercial` | `POST /api/interacciones` |
| `seguimiento_creado` | `POST /api/seguimientos` |
| `seguimiento_actualizado` | `PATCH /api/seguimientos/:id/estado` |
| `cliente_actualizado` | Evento inbound `cliente.actualizado` |

Todos los registros se escriben en la misma transacción que la operación de negocio,
excepto `cliente_actualizado`, que es un efecto del consumo de un evento.

## Datos de demostración

Conteos verificados después de la última ejecución del smoke test en `si2_22026`:

- `interaccion_crm`: 12
- `seguimiento_crm`: 12
- `historial_cliente`: 19

Los registros base originales eran `10/10/10`. El smoke test agrega registros nuevos
con el prefijo `[DEMO]`; las interacciones existentes usan `id_cliente` `1..10`,
`id_empleado` `1`, canales `whatsapp`/`email` y fecha `2026-10-25`. Los seguimientos
están programados para `2026-10-27`.

El maestro `"master"."cliente"` contiene 10 clientes demo con IDs `1..10`.
Se pueden recrear de forma idempotente con:

```bash
cd backend
npm run seed:master
```

## Operación

- `synchronize: false` y `migrationsRun: false` son obligatorios: la base es
  compartida con otros grupos.
- El esquema por defecto es `crm`.
- `CLIENTE_MAESTRO_MODE=db` consulta `"master"."cliente"`; no escribe en el
  maestro.
- `EMPLEADO_MAESTRO_MODE=mock` se mantiene mientras no exista `RRHH`.
- Las fechas se comparan en la zona `TZ` del servidor (por defecto
  `America/Santiago`).
- La conexión a Neon usa SSL con `rejectUnauthorized` configurable.

## Pendientes

- Maestro real de empleados (`"RRHH"."RRHH_empleado"`).
- RBAC para proteger el historial 360°.
- `fecha_completado` para medir tiempo de respuesta real.
- Outbox transaccional si se exige entrega garantizada de eventos.
