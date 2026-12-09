# Plan: Reporte BI descargable + KPIs (Sprint 4)

Rama: `feat/bi-report-kpis` (creada desde `refactor/frontend-refactorized`).

Objetivo: cubrir los puntos 8 (KPIs vinculados a datos) y 9 (Power BI con vista
táctica y estratégica) del Sprint 4 sin infraestructura nueva. El usuario descarga
un archivo desde la pantalla **Reportes** del CRM y lo abre en Power BI Desktop.

## Estado actual (verificado en `si2_22026`, 09/12/2026)

| Tabla | Filas |
|---|---|
| `crm.interaccion_crm` | 19 |
| `crm.seguimiento_crm` | 17 (12 pendiente, 5 completado) |
| `crm.historial_cliente` | 36 |
| `crm.cliente_credencial` | 10 |
| `crm.evento_procesado` | 0 |
| `master.cliente` | 10 |

`GET /api/reportes/resumen` ya calcula seguimientos por estado, tiempo de respuesta
planificado, casos abiertos por empleado e interacciones por canal.

## 1. Backend: `generateBiReport()`

Archivo: `backend/src/modules/reportes/reportes.service.ts`.

- Endpoint `GET /api/reportes/bi` → `ReportesController.descargarBi()`.
- Solo empleados (`agente` y `consulta`); el token de cliente recibe `403`.
- Respuesta: `.xlsx` con `Content-Disposition: attachment; filename="crm-bi-<fecha>.xlsx"`.
  Librería sugerida: `exceljs` (sin dependencias nativas).
- Todas las consultas son `SELECT` sobre `crm.*` y `master.cliente`; no escribe nada.

Hojas del archivo (tablas planas, listas para Power BI):

| Hoja | Vista | Contenido |
|---|---|---|
| `kpis` | ambas | Una fila por KPI: código, nombre, valor, meta, fecha de corte |
| `tactica_seguimientos` | táctica | Seguimientos abiertos con cliente, empleado, fecha programada, días de atraso, estado |
| `tactica_carga_empleado` | táctica | Abiertos y vencidos por empleado |
| `estrategica_mensual` | estratégica | Por mes: interacciones, seguimientos creados, completados, tasa de cierre |
| `estrategica_canal` | estratégica | Interacciones por canal y su participación |
| `estrategica_clientes` | estratégica | Por cliente: interacciones, última interacción, días sin contacto |
| `integracion` | estratégica | Eventos procesados por tipo (`crm.evento_procesado`) |

## 2. KPIs que calcula

| Código | KPI | Fórmula | Vista |
|---|---|---|---|
| K1 | Seguimientos abiertos | `count(estado in (pendiente, en_proceso))` | táctica |
| K2 | Seguimientos vencidos | abiertos con `fecha_programada < hoy` | táctica |
| K3 | Carga por empleado | abiertos agrupados por `id_empleado` | táctica |
| K4 | Tasa de cierre | completados / total seguimientos | estratégica |
| K5 | Tiempo de respuesta planificado (días) | `avg(fecha_programada - fecha)` de completados | estratégica |
| K6 | Cobertura de cartera | clientes con ≥1 interacción en 30 días / `count(master.cliente)` | estratégica |
| K7 | Mix de canales | interacciones por canal / total | estratégica |
| K8 | Eventos integrados | `count(crm.evento_procesado)` por tipo | estratégica |

K5 usa la fecha programada porque el esquema no tiene `fecha_completado`. La mejora
opcional del punto 5 permite medir el tiempo real.

## 3. Frontend

Archivo: `frontend/src/pages/ReportesPage.tsx`.

- Sección "Reporte BI" con el botón **Descargar reporte BI (.xlsx)**.
- `endpoints.reportes.descargarBi()` usa `fetch` con el `Authorization` de la sesión,
  recibe un `Blob` y dispara la descarga con un `<a download>` temporal.
- Breve texto de ayuda: "Abrir en Power BI → Obtener datos → Excel".

## 4. Power BI

- Plantilla `docs/powerbi/crm-bi.pbit` que lee el `.xlsx` descargado.
- Página **Táctica**: tarjetas K1/K2, tabla de seguimientos vencidos, barras de carga por empleado.
- Página **Estratégica**: línea mensual de interacciones y tasa de cierre, torta de canales,
  cobertura de cartera y eventos integrados.
- Capturas de ambas páginas para la presentación (diapositiva "Dashboard Power BI").

## 5. Mejoras opcionales

- Migración `fecha_completado DATE NULL` en `crm.seguimiento_crm`; el `PATCH` la completa al
  pasar a `completado` y K5 pasa a ser tiempo real. Requiere al dueño `si2_22026`.
- Seed de ≥100 interacciones (punto 7) con `[DEMO]`, para que el dashboard tenga volumen.

## 6. Brechas de integración para la transacción end-to-end (punto 6)

- `pedido.creado` y `reclamo.creado` hoy solo se registran en el log y en
  `crm.evento_procesado` (`IntegracionListener`). Agregar en
  `IntegracionService.persistIfNew` el registro en `crm.historial_cliente`
  (`pedido_creado`, `reclamo_creado`) dentro de la misma transacción, como ya se hace
  con `cliente.actualizado`.
- Postventa no consume datos del CRM todavía. Acordar con ese equipo el contrato
  (propuesta: `GET /api/clientes/:id` y `GET /api/historial/cliente/:id` con la API key
  de integración) y que Postventa emita `reclamo.creado` a `POST /api/events`.
- Evidencia en la nube: `crm.evento_procesado` tiene 0 filas; ejecutar el pedido de
  E-Commerce con el compose central y guardar la respuesta `202` y el conteo.
- Datos sucios a normalizar antes del dashboard: canal `whatsapp 2` y tipo de historial
  legado `seguimiento_estado`.

## 7. Pruebas

- `reportes.service.spec.ts`: KPIs con datos fijos (cero filas, todos vencidos, división por cero).
- e2e: `GET /api/reportes/bi` → `401` sin token, `403` con token de cliente, `200` con
  `Content-Type` de xlsx para empleado.

## Orden sugerido

1. Servicio + endpoint + specs.
2. Botón de descarga en `ReportesPage`.
3. Plantilla Power BI y capturas.
4. Historial de pedido/reclamo y contrato con Postventa (sección 6).
5. (Opcional) `fecha_completado` y seed ≥100.
