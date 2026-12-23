# Plan: detalle interactivo de KPIs y filtros de potencial en Clientes

## Alcance aprobado

1. **Los 31 KPIs implementados son clicables** y abren un detalle con la regla en
   lenguaje simple + los registros/clientes que participan, reutilizando los
   endpoints existentes (sin cambios en backend). Donde no existe un endpoint de
   filas individuales (encuestas, reseñas individuales, filas de Postventa,
   membresía exacta de reactivados), el modal muestra la regla, el agregado y
   una nota que explica el origen del dato.
2. **Filtros en el listado de Clientes**: categoría comercial, tramo, índice de
   potencial mínimo, solo potenciales, solo con compras, tipo Persona/Empresa,
   botón «Limpiar filtros» y contador. Se calculan en cliente uniendo
   `/clientes`, `/segmentacion/clientes` y `/catalogos`.

## Diseño

### Detalle de KPIs
- Tarjetas `stat.card` del bloque de KPIs se vuelven `<button>` clicables con
  indicador «Ver detalle →» (mismo patrón que `SegmentosPage.tsx`).
- `BarList` acepta `onSelect?: (value: string) => void` y convierte cada barra
  en botón; al pulsar una barra se abre el detalle ya filtrado a ese grupo
  (ej. «Clientes por categoría → Gold»).
- `DetailModal` (`size="lg"`) con: regla en simple, valor + numerador/denominador,
  `DataTable` de registros participantes y enlace a «Ficha 360°» cuando aplica.
- Carga diferida y cacheada en sesión al abrir el primer detalle:
  `/segmentacion/clientes`, `/clientes`, `/catalogos`, `/seguimientos`,
  `/interacciones`, `/empleados`. Bajo demanda adicional:
  `/clientes/:id/estado` (ciclo de vida), `/clientes/:id/ficha` (Postventa) y
  `/seguimientos/:id/historial` (fecha real de cierre para SLA).

### Cobertura
| Fuente de detalle | KPIs |
|---|---|
| `segmentacion.clientes` + `clientes` + `catalogos.tiposCliente` | Clientes por categoría, Ventas por categoría, Clientes por tramo de potencial, Clientes potenciales, Tasa de recompra, LTV promedio, Ticket promedio global, Ventas por tipo de cliente, Clientes reactivados |
| `/clientes/:id/estado` | Clientes recuperados, Clientes por estado del ciclo de vida |
| `segmentacion.clientes` (`resenas`, `calificacionPromedio`) | Calificación promedio, Total reseñas, Reseñas positivas |
| `/clientes/:id/ficha` + denominador de `/kpis` | Reclamos cada 100 pedidos, Tasa de devolución, Tasa de cambio |
| `seguimientos` + `interacciones` + `catalogos` + `empleados` | Seguimientos totales, Casos abiertos, Seguimientos completados, Seguimientos por estado, Casos abiertos por empleado, Interacciones totales, Interacciones por canal, Cotizaciones por estado, Tiempo promedio planificado |
| Anteriores + `/seguimientos/:id/historial` | Seguimientos dentro de plazo, Tiempo real de respuesta |
| Regla + numerador/denominador + nota | Tasa de respuesta de encuestas, CSAT |

### Filtros de Clientes
- Columnas nuevas visibles: Categoría, Potencial, Gasto total.
- Barra de filtros sobre `DataTable` en `ClientesPage.tsx` con «Limpiar filtros»
  y contador `X de Y clientes`.

## Archivos
- `frontend/src/pages/ReportesPage.tsx` — tarjetas y barras clicables, estado del modal.
- `frontend/src/components/reportes/KpiDetalleModal.tsx` *(nuevo)* — carga diferida,
  constructores de detalle por KPI y modal.
- `frontend/src/pages/ClientesPage.tsx` — barra de filtros y columnas nuevas.

## Verificación
- `npm run build` (`tsc && vite build`) y `docker compose up -d --build crm-web`.
- Probar clics representativos (categoría → Gold, seguimientos → Vencido,
  cotizaciones, empleado #29) y filtros (Gold + potencial ≥ 80 + Empresa).

## Límites conocidos
Sin endpoints nuevos no hay filas individuales de encuestas, reseñas ni
Postventa, ni membresía exacta de `clientesReactivados` (calculada en SQL con
`lag(fecha_pedido) > 90` y ventana de 30 días). El modal lo declara explícitamente.
