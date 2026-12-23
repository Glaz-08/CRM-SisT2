# KPIs y Power BI (fase 3)

`GET /api/reportes/kpis` entrega el dataset de la fase 3. `GET /api/reportes/resumen`
mantiene las métricas operativas anteriores.

## Diccionario de KPIs

| KPI | Campo | Cálculo |
|---|---|---|
| Seguimientos dentro de plazo | `seguimientosDentroDePlazo` | Completados cuya fecha de cambio de estado (America/Santiago) ≤ `COALESCE(fecha_vencimiento, fecha_programada)` |
| Tiempo real de respuesta | `tiempoRealRespuestaDias` | Promedio de `MIN(fecha_cambio en completado) - fecha_interaccion`, en America/Santiago |
| Casos abiertos por empleado | `casosAbiertosPorEmpleado` | `crm.seguimiento_crm` con `NOT es_terminal`, agrupado por `i.id_empleado` (empleado inicial de la interacción) |
| LTV promedio | `ltvPromedio` | `avg(gasto_total)` sobre `crm.cliente_segmento` con `pedidos > 0` |
| Ticket promedio global | `ticketPromedioGlobal` | AOV = `sum(gasto_total) / NULLIF(sum(pedidos), 0)` sobre pedidos completados |
| Churn (inactivos) | `tasaChurn` | Clientes `inactivo` con `pedidos > 0` / clientes con `pedidos > 0` |
| Tasa de recompra | `tasaRecompra` | Clientes con `pedidos >= 2` / clientes con `pedidos >= 1` |
| Clientes recuperados | `clientesRecuperados` | Clientes en estado `recuperado` del ciclo de vida |
| Tasa de devolución | `tasaDevolucion` | Devoluciones de Postventa / pedidos de E-Commerce × 100 |
| Tasa de cambio | `tasaCambio` | Cambios de Postventa / pedidos de E-Commerce × 100 |
| Tasa de respuesta | `tasaRespuestaEncuestas` | Encuestas respondidas / encuestas creadas |
| CSAT | `csat` | Respuestas `me_llego_bien` / encuestas respondidas |
| Calificación promedio | `calificacionPromedio` | `avg(crm.user_review.calificacion)` (0–5), `null` sin reseñas |
| Total reseñas | `totalResenas` | `count(crm.user_review)` |
| Reseñas positivas | `resenasPositivas` | Reseñas con calificación ≥ 4 / total de reseñas |
| Reclamos cada 100 pedidos | `reclamosCada100Pedidos` | Reclamos de Postventa / pedidos de E-Commerce × 100 |
| Clientes por segmento | `clientesPorSegmento` | `crm.cliente_segmento` agrupado por tramo |
| Clientes potenciales | `clientesPotenciales` | Segmentos con `es_potencial` |
| Clientes reactivados | `clientesReactivados` | Compra en 30 días con brecha previa > 90 días |
| Ventas por categoría | `ventasPorCategoria` | `sum(gasto_total)` agrupado por categoría comercial (Premium/Gold/Básico) |
| Clientes por categoría | `clientesPorCategoria` | Conteo de clientes por categoría comercial |
| Ventas por tipo de cliente | `ventasPorTipoCliente` | `sum(gasto_total)` agrupado por tipo de cliente (Persona/Empresa) |
| Cotizaciones por estado | `cotizacionesPorEstado` | Interacciones `solicitud_cotizacion` agrupadas por estado |
| Clientes por estado del ciclo de vida | `clientesPorEstadoCicloVida` | Conteo de clientes por estado del ciclo de vida |

## Pasos en Power BI (manuales)

El archivo `.pbix` no vive en este repositorio. Para actualizarlo:

1. Crear una consulta Web a `https://<host-crm>/api/reportes/kpis` con un token de
   servicio o un usuario `CRM_ANALISTA`.
2. Expandir `seguimientosDentroDePlazo`, `tasaRespuestaEncuestas` y `csat` como
   columnas (porcentaje, numerador, denominador).
3. Añadir dos páginas:
   - **Táctica:** plazos, tiempo real, tasa de respuesta, CSAT, calificación
     promedio y reseñas positivas.
   - **Estratégica:** clientes por segmento, potenciales, reactivados y producto
     más comprado (`GET /api/segmentacion/cliente-promedio`).
4. Programar la actualización diaria después de la tarea de segmentación.

## Limitación

La actualización del `.pbix` y su publicación dependen de una cuenta de Power BI
que no está disponible en este entorno; el dataset y su diccionario quedan listos.
