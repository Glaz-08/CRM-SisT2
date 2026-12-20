# API CRM

Base URL: `http://localhost:3000/api`

Todas las respuestas son JSON. Los listados se devuelven como arrays para mantener
compatibles los contadores del frontend.

## Salud

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/health` | `{"status":"ok","service":"crm-api","module":"CRM"}` |
| GET | `/health/db` | `{"status":"ok","db":"up"}` o `503` |

## Clientes (maestro externo)

El CRM no tiene tabla `cliente`. Estos endpoints consultan el puerto configurado con
`CLIENTE_MAESTRO_MODE=db|mock|http` (con `MAESTROS_MODE` como fallback).

- `db`: lee `"master"."cliente"` en la misma base del CRM.
- `mock`: usa 10 clientes en memoria.
- `http`: usa `CLIENTE_MAESTRO_URL`.

| Método | Ruta | Uso |
|---|---|---|
| GET | `/clientes` | Lista de clientes del maestro |
| GET | `/clientes/:id` | Valida identidad por ID |
| GET | `/clientes/rut/:rut` | Valida identidad por RUT |
| POST | `/clientes` | Alta de cliente y su clave de E-Commerce |

El modo `db` mapea `correo` a `email`. La búsqueda por RUT ignora puntos y guiones.
Si el maestro no está configurado o falla, responde `503`.

### `POST /clientes`

```json
{
  "idTipoCliente": 1,
  "rut": "33.333.333-3",
  "nombre": "Cliente Nuevo",
  "email": "nuevo@demo.cl",
  "password": "clave-segura"
}
```

- `idTipoCliente` sale de `tiposCliente` en `GET /catalogos` (Persona/Empresa).
- Rechaza RUT o correo repetidos con `409`.
- Inserta en `master.cliente` (con `id_tipo_cliente` y `fecha_registro` por
  defecto) y guarda el hash scrypt en `crm.cliente_credencial`, en una
  transacción. E-Commerce valida esa misma credencial sin cambios.
- Requiere permiso de escritura (`agente`).

### `GET /clientes/:id/ficha`

Vista 360° de solo lectura (tareas 2C.3/2C.4). Compone E-Commerce,
Postventa, Finanzas y tracking de Logística, agrupando envíos por pedido:

```json
{
  "cliente": { "idCliente": 1, "rut": "...", "idTipoCliente": 1, "fechaRegistro": "2026-01-01" },
  "pedidos": [{ "idPedido": "16", "pedido": { "...": "..." }, "guias": [] }],
  "guiasSinPedido": [],
  "carritos": [], "reclamos": [], "reembolsos": [], "cobros": [],
  "resumen": { "totalPedidos": 1, "totalGastado": 19990, "reclamosAbiertos": 0,
               "totalReembolsado": 0, "cobrosRegistrados": 1, "carritosAbiertos": 0 }
}
```

Acepta `agente`, `consulta` y el propio cliente. Si una fuente falla, el
tracking se devuelve vacío y el resto de la ficha sigue disponible.

### `GET /clientes/:id/casos`

Lista los casos del cliente (una interacción por disparador) con su último
seguimiento. Filtros opcionales: `idTipo` (proceso), `estado` (código del
catálogo), `desde` y `hasta`.

### `GET /clientes/:id/casos/:idCaso/grafo`

Devuelve `{ nodos, aristas }` para la vista de interacciones (tarea 3A.1):
nodo de interacción, nodos de seguimiento y nodos de cambio de estado, con
fecha y responsable. Solo lectura.

### Encuestas del cliente

| Método | Ruta | Uso |
|---|---|---|
| GET | `/encuestas/pendientes` | Encuestas de recepción del cliente autenticado |
| POST | `/encuestas/:id/responder` | Responde `me_llego_bien` o `no_me_llego_bien` |
| POST | `/resenas` | Guarda la calificación (0–5, pasos de 0,5) y un comentario opcional del pedido |

`POST /encuestas/:id/responder` crea la interacción `encuesta_recepcion` con
el resultado, aplica la regla (`derivar_postventa` o `cerrar_caso`) y devuelve
`derivadoPostventa`. Solo accesible con login de cliente del CRM.

`POST /resenas` guarda una fila por pedido y cliente en `crm.user_review`. Toma
`idEncuesta` del cuerpo y resuelve `id_cliente` e `id_pedido` desde la encuesta
del JWT; la calificación va de 0 a 5 en pasos de 0,5. La pantalla envía primero
la reseña y después `POST /encuestas/:id/responder` con `me_llego_bien` o
`no_me_llego_bien` para cerrar la encuesta.

## Empleados CRM

| Método | Ruta | Uso |
|---|---|---|
| GET | `/empleados` | Empleados CRM vigentes (API de RRHH) |
| GET | `/empleados/perfiles` | Perfiles interno/externo asignados |
| PUT | `/empleados/perfiles/:id` | Asigna interno/externo (solo admin) |
| POST | `/empleados` | Crea empleado + usuario `CRM_EJECUTIVO` o `CRM_ANALISTA` en RRHH (solo admin) |

`POST /empleados` recibe `nombre`, `apellido`, `rut`, `email`, `password`,
`role` (`CRM_EJECUTIVO`/`CRM_ANALISTA`) y, solo para ejecutivos, `tipo`
(`interno`/`externo`). El CRM reenvía el token del administrador a
`POST /hr/users` de RRHH con el rol elegido. Si es `CRM_EJECUTIVO`, guarda
además el perfil en `crm.empleado_perfil`; el `CRM_ANALISTA` no tiene familia.
**Requiere que el usuario tenga permisos de administración en RRHH**; si no,
RRHH responde 403 y el CRM lo informa.

## Catálogos

### `GET /catalogos`

Devuelve todos los catálogos tipificados para poblar los formularios:

```json
{
  "tiposCliente": [{ "idTipoCliente": 1, "codigo": "persona", "nombre": "Persona" }],
  "categorias": [{ "idCategoria": 1, "codigo": "automatica", "familia": "A" }],
  "tipos": [{ "idTipo": 11, "idCategoria": 2, "codigo": "whatsapp" }],
  "canales": [{ "idCanal": 3, "codigo": "whatsapp", "nombre": "WhatsApp" }],
  "resultados": [{ "idResultado": 1, "codigo": "contactado" }],
  "acciones": [{ "idAccion": 1, "codigo": "llamar", "plazoDias": 2 }],
  "estadosSeguimiento": [{ "idEstado": 1, "codigo": "pendiente" }],
  "reglas": [{ "idRegla": 1, "idTipo": 2, "idAccion": 1, "idEstado": 1 }]
}
```

### Mantenimiento de catálogos

Solo Administrador/`CRM_ADMIN`. Se pueden crear y activar/desactivar:

| Recurso | Crear | Actualizar |
|---|---|---|
| Canales | `POST /catalogos/canales` | `PATCH /catalogos/canales/:id` |
| Tipos | `POST /catalogos/tipos` | `PATCH /catalogos/tipos/:id` |
| Resultados | `POST /catalogos/resultados` | `PATCH /catalogos/resultados/:id` |
| Acciones | `POST /catalogos/acciones` | `PATCH /catalogos/acciones/:id` |
| Estados | `POST /catalogos/estados` | `PATCH /catalogos/estados/:id` |

`PATCH` acepta `codigo`, `nombre`, `activo` y, según el recurso, `plazoDias`,
`prioridad` o `esTerminal`. Un código repetido responde `409`. Cambiar un
código puede afectar automatizaciones que lo referencian (por ejemplo
`entrega`, `pendiente` o `no_me_llego_bien`); los IDs internos no cambian.
La pantalla «Catálogos» del frontend usa estos endpoints.

## Interacciones

| Método | Ruta | Uso |
|---|---|---|
| POST | `/interacciones` | Registra un contacto |
| GET | `/interacciones` | Lista con filtros |
| GET | `/interacciones/:id` | Detalle con seguimientos |

### `POST /interacciones`

```json
{
  "idCliente": 1,
  "idEmpleado": 1,
  "fecha": "2026-10-26",
  "idCanal": 3,
  "idTipo": 11,
  "idResultado": 1,
  "origenTipo": "pedido",
  "origenId": "1042",
  "detalle": "Consulta por despacho"
}
```

Validaciones:

- `idCliente` e `idEmpleado`: enteros positivos.
- `fecha`: `YYYY-MM-DD`, no anterior a hoy en `America/Santiago`.
- `idCanal` e `idTipo`: IDs obligatorios de `GET /catalogos`.
- `idResultado`, `origenTipo` y `origenId`: opcionales.
- `detalle`: se recorta; no puede quedar vacío; máximo 2000.
- Si `VALIDAR_CLIENTE=true`, el cliente debe existir en el maestro.
- Si `VALIDAR_EMPLEADO=true`, el empleado debe existir en el maestro.

Efectos:

- Inserta en `crm.interaccion_crm`.
- Inserta en `crm.historial_cliente` con `tipo_evento = contacto_comercial`.
- Ambas escrituras ocurren en una transacción.

Respuesta `201`:

```json
{
  "idInteraccion": 11,
  "idCliente": 1,
  "idEmpleado": 1,
  "fecha": "2026-10-26",
  "idCanal": 3,
  "idTipo": 11,
  "idResultado": 1,
  "origenTipo": "pedido",
  "origenId": "1042",
  "detalle": "Consulta por despacho"
}
```

### `GET /interacciones`

Filtros opcionales por query string:

| Parámetro | Tipo | Ejemplo |
|---|---|---|
| `idCliente` | entero | `1` |
| `idEmpleado` | entero | `1` |
| `idCanal` | entero | `3` |
| `desde` | fecha | `2026-10-01` |
| `hasta` | fecha | `2026-10-31` |

Ejemplo:

```bash
curl "http://localhost:3000/api/interacciones?idCliente=1&desde=2026-10-01&hasta=2026-10-31"
```

### `GET /interacciones/:id`

Devuelve la interacción con su arreglo `seguimientos`. Si no existe, `404`.

## Seguimientos

| Método | Ruta | Uso |
|---|---|---|
| POST | `/seguimientos` | Crea una acción pendiente |
| GET | `/seguimientos` | Lista con filtros |
| GET | `/seguimientos/:id` | Detalle con interacción |
| GET | `/seguimientos/:id/historial` | Cambios de estado con fecha y responsable |
| PATCH | `/seguimientos/:id/estado` | Actualiza el estado |

### `POST /seguimientos`

```json
{
  "idInteraccion": 11,
  "fechaProgramada": "2026-10-27",
  "accionRequerida": "Llamar al cliente",
  "idAccion": 2,
  "detalleAccion": "Confirmar disponibilidad",
  "prioridad": "alta",
  "fechaVencimiento": "2026-10-29",
  "idEmpleadoAsignado": 8,
  "idInteraccionOrigen": 11
}
```

Validaciones:

- `idInteraccion` debe existir; si no, `404`.
- `fechaProgramada`: `YYYY-MM-DD`, no anterior a hoy.
- `accionRequerida`: no vacía, máximo 2000.
- `idAccion`, `detalleAccion`, `prioridad`, `fechaVencimiento`,
  `idEmpleadoAsignado` e `idInteraccionOrigen`: opcionales.
- El servidor resuelve `idEstado` desde el catálogo (`codigo = "pendiente"`).

Efectos:

- Inserta en `crm.seguimiento_crm`.
- Inserta historial `seguimiento_creado`.
- Publica `seguimiento.creado` después del commit. Si el webhook falla, la
  operación de negocio sigue siendo válida y el error queda en el log.

### `GET /seguimientos`

Filtros opcionales: `idInteraccion`, `idCliente`, `idEstado`, `desde`, `hasta`.

### `PATCH /seguimientos/:id/estado`

```json
{ "idEstado": 2 }
```

`idEstado` debe ser un ID del catálogo `estadosSeguimiento` (`GET /catalogos`).
Si el estado no cambia, no se escribe historial. Si cambia, se inserta en
`crm.seguimiento_estado_hist` con fecha y responsable, y se registra
`seguimiento_actualizado` en el historial del cliente.

## Historial 360°

| Método | Ruta | Uso |
|---|---|---|
| GET | `/historial` | Historial global para el landing |
| GET | `/historial/cliente/:idCliente` | Historial de un cliente con filtros |

Filtros opcionales de `GET /historial/cliente/:idCliente` (tarea 2C.4):

| Parámetro | Valores | Uso |
|---|---|---|
| `origen` | `CRM`, `E-Commerce`, `Postventa`, `Logística` | Módulo que originó el evento |
| `tipoEvento` | texto | `interaccion_reclamo_creado`, `seguimiento_creado`, etc. |
| `idPedido` | entero | Agrupa/filtra por `origen_id` |
| `desde`, `hasta` | `YYYY-MM-DD` | Rango de fechas |
| `limit` | entero 1–100 | Tamaño de página; por defecto 50 |
| `offset` | entero ≥ 0 | Desplazamiento de página |

Ambos endpoints devuelven una página con el total:

```json
{ "items": [ { "idHistorial": 205 } ], "total": 125 }
```

Cada fila trae `origen` y `origenId`. Orden: fecha descendente y luego ID descendente.

### `GET /reportes/kpis`

KPIs de la fase 3: seguimientos dentro de plazo, tiempo real de respuesta,
tasa de respuesta, CSAT, reclamos cada 100 pedidos, clientes por segmento,
clientes potenciales y reactivados. Además expone las métricas de reseñas:
`calificacionPromedio` (0–5), `totalResenas` y `resenasPositivas` (porcentaje
de reseñas con calificación ≥ 4). Ver `docs/powerbi-kpis.md`.

## Segmentación

| Método | Ruta | Uso |
|---|---|---|
| GET | `/segmentacion/clientes` | Segmentos e índice de potencial por cliente |
| GET | `/segmentacion/cliente-promedio` | Medianas, tipo más común y productos top |
| GET | `/segmentacion/parametros` | Pesos, multiplicadores de vigencia, umbrales y última auditoría |
| POST | `/segmentacion/parametros/preview` | Calcula el efecto de un cambio sin guardarlo (`CRM_ANALISTA`, `CRM_ADMIN`, `Administrador`) |
| PATCH | `/segmentacion/parametros` | Guarda el cambio, escribe auditoría y recalcula (`CRM_ANALISTA`, `CRM_ADMIN`, `Administrador`) |
| POST | `/segmentacion/recalcular` | Recalcula y guarda los segmentos (`agente`) |

Dimensiones por cliente: `satisfaccion` (`muy_satisfecho`, `satisfecho`,
`insatisfecho`, `Sin datos`), `volumen`, `frecuencia`, `poder_adquisitivo` y
`vigencia`; más `indice_potencial`, `tramo` (`alto|medio|bajo`) y
`es_potencial`. La lista también expone `resenas` (cantidad de reseñas del
cliente) y `calificacionPromedio` (0–5, `null` sin reseñas), derivadas de
`crm.user_review` al leer.

Fórmula del índice, con `P` poder adquisitivo, `S` satisfacción, `F`
frecuencia y `V` volumen:

```text
Score = W_vig × (w_P·P + w_S·S + w_F·F + w_V·V)
```

Los pesos aditivos deben sumar 100% (por defecto 35/30/20/15); los
multiplicadores `W_vig` van de 0 a 1 (Activo 1.0, Nuevo 0.8, Inactivo 0.4, Sin
compras 0.0). La precedencia de vigencia es Sin compras → Nuevo → Activo →
Inactivo. Los umbrales de ticket, volumen y frecuencia usan `PERCENTIL`
(P33/P66 de los compradores) o `FIJO` como override. Todo vive en
`crm.parametro` y cada cambio queda en `crm.parametro_hist`.

La satisfacción mezcla las métricas operativas (reclamos, atrasos y horas de
resolución) con la calificación del cliente cuando tiene reseñas:

```text
S = (1 − w_R) · S_operativo + w_R · (calificacionPromedio / 5 × 100)
```

`w_R` es el parámetro editable `peso_calificacion_satisfaccion` (por defecto
0.5, independiente de los pesos aditivos). Sin reseñas, `S` queda solo con las
métricas operativas.

## Reportes

### `GET /reportes/resumen`

```json
{
  "generadoEn": "2026-10-26T07:57:01.394Z",
  "seguimientosPorEstado": [
    { "estado": "completado", "total": 1 },
    { "estado": "pendiente", "total": 10 }
  ],
  "tiempoRespuestaPromedioDias": 1,
  "seguimientosCompletados": 1,
  "casosAbiertosPorEmpleado": [
    { "idEmpleado": 1, "abiertos": 10 }
  ],
  "interaccionesPorCanal": [
    { "canal": "whatsapp", "total": 6 },
    { "canal": "email", "total": 5 }
  ]
}
```

`tiempoRespuestaPromedioDias` usa `fecha_programada - fecha` de interacciones con
seguimientos completados. No es el tiempo real de cierre porque el esquema no tiene
`fecha_completado`; queda documentado como mejora.

## Eventos inbound

### `POST /events`

Recibe eventos de otros módulos. Responde `202`:

```json
{
  "accepted": true,
  "eventId": "602cbbcb-03aa-4a7b-8958-295a05aecc91",
  "type": "cliente.actualizado"
}
```

Ver `docs/events.md` para el sobre, la allowlist y los payloads.

### `POST /integraciones/ecommerce/pedidos`

Recibe el contrato plano que E-Commerce ya genera (`version`, `id_pedido`,
`cliente`, `envio`, `metodo_pago`, `monto_total`, `estado`, `items`, `productos`)
y su `Idempotency-Key`, y lo publica internamente como `pedido.creado`. Responde
`202` con el mismo cuerpo que `/events`. Ambas rutas exigen la clave de
integración cuando `INTEGRATION_API_KEY` está configurada.

## Mock ERP (solo demo)

Requiere `ENABLE_MOCKS=true`. Si está apagado, estas rutas responden `404`.

| Método | Ruta | Uso |
|---|---|---|
| GET | `/mock/clientes` | 10 clientes ficticios |
| GET | `/mock/clientes/:id` | Cliente por ID |
| GET | `/mock/clientes/rut/:rut` | Cliente por RUT |
| GET | `/mock/empleados/:id` | Empleado ficticio |
| POST | `/mock/facturacion/seguimientos` | Recibe `seguimiento.creado` |
| GET | `/mock/facturacion/seguimientos` | Eventos recibidos por facturación |
| POST | `/mock/inventario/clientes` | Recibe `cliente.actualizado` |
| GET | `/mock/events` | Inbound y outbound en memoria |
| DELETE | `/mock/events` | Limpia la bitácora en memoria |

## Errores

| Código | Cuándo |
|---|---|
| `400` | DTO inválido, fecha pasada, estado no permitido, payload de evento inválido |
| `404` | Recurso inexistente, cliente/empleado inexistente, interacción inexistente |
| `409` | Violación de unicidad de PostgreSQL |
| `503` | Base de datos o maestro externo no disponible |

Formato típico de validación:

```json
{
  "message": ["detalle should not be empty"],
  "error": "Bad Request",
  "statusCode": 400
}
```

## Configuración relevante

```env
DB_SSL=true
DB_SSL_REJECT_UNAUTHORIZED=true
VALIDAR_CLIENTE=true
VALIDAR_EMPLEADO=true
CLIENTE_MAESTRO_MODE=db     # db | mock | http
EMPLEADO_MAESTRO_MODE=mock  # mock | http (RRHH aún no existe)
CLIENTE_MAESTRO_URL=
EMPLEADO_MAESTRO_URL=
ENABLE_MOCKS=true           # solo demo/desarrollo
EVENT_DELIVERY_MODE=http    # nest | http
```

## Pendientes

- Autenticación y RBAC para proteger el historial 360°.
- Maestro real de empleados (`"RRHH"."RRHH_empleado"`).
- Paginación y ordenamiento configurable para listados grandes.
- Endpoint de eliminación/edición de interacciones (no requerido en el sprint).
