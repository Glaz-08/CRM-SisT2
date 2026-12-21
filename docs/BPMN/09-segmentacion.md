# 09 · Segmentación y potencial de cliente

> **Entrada:** timer diario o `POST /api/segmentacion/recalcular`; ajustes en
> `POST /api/segmentacion/parametros/preview` y `PATCH /parametros`.
> **Resultado:** una fila por cliente en `crm.cliente_segmento` con índice,
> tramo, categoría y `esPotencial`.
> **Fuente:** `segmentacion.service.ts`, `segmentacion.logic.ts`,
> `segmentacion.controller.ts`.

## Objetivo

Convertir compras, reclamos, entregas fallidas y reseñas en un **índice de
potencialidad 0–100**, una categoría comercial y un flag `esPotencial`. Los
parámetros son editables, con vista previa antes de aplicar.

## Recálculo

```mermaid
flowchart TD
  subgraph TRIG["Pool · Disparador"]
    T["Trigger: arranque/timer 24 h<br/>o POST /segmentacion/recalcular"]:::start
  end

  subgraph FUENTES["Pool · Fuentes de datos"]
    P["Leer crm.parametro<br/>pesos 0,35 / 0,30 / 0,20 / 0,15<br/>W_vig 1 / 0,8 / 0,4 / 0<br/>días 30 / 90 · umbrales 55 / 80"]
    D["Datos base:<br/>clientes del maestro · compras ecommerce_ventas<br/>reclamos postventa · entrega_fallida del CRM · user_review"]
    U["Umbrales: percentiles P33/P66 si hay ≥ 3 compradores<br/>(si no, valores fijos)"]
  end

  subgraph CRM["Pool · Motor de segmentación"]
  C1["Clasificar satisfacción<br/>100 − penalizaciones, mezclado con reseña"]
  C2["Clasificar volumen / frecuencia / poder adquisitivo<br/>Alta | Media | Baja | Sin datos"]
  C3["Vigencia: Sin compras → Nuevo → Activo → Inactivo"]
  IDX["índice = W_vig × (wS·S + wP·P + wF·F + wV·V)<br/>limitado a 0–100"]
  TR{"¿Índice?"}:::dec
  ALTO["tramo alto (≥ 80)"]
  MED["tramo medio (≥ 55)"]
  BAJO["tramo bajo"]
  POT{"¿índice ≥ umbral medio<br/>y no (bloqueoInsatisfecho<br/>y es insatisfecho)?"}:::dec
  SIP["esPotencial = true"]:::fin
  NOP["esPotencial = false"]:::fin
  CAT["Categoría: premium / gold / básico"]
  W["UPSERT crm.cliente_segmento<br/>métricas + fecha_calculo = now()<br/>(una transacción)"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;

  T --> P --> D --> U --> C1 --> C2 --> C3 --> IDX --> TR
  TR -->|"≥ 80"| ALTO
  TR -->|"≥ 55"| MED
  TR -->|"< 55"| BAJO
  ALTO --> POT
  MED --> POT
  BAJO --> POT
  POT -->|"Sí"| SIP
  POT -->|"No"| NOP
  SIP --> CAT
  NOP --> CAT --> W
```

## Ajuste de parámetros

```mermaid
flowchart TD
  subgraph ANA["Pool · Analista"]
    A["POST /parametros/preview<br/>@RolesCrm(analista, admin, administrador)"]:::start
    E["PATCH /parametros"]:::start
  end

  subgraph CRM["Pool · CRM"]
  B["Fusionar cambios + validar<br/>pesos suman 1 · alto > medio · umbrales coherentes"]
  C["Calcular antes / después<br/>sin escribir en BD"]
  D["Resumen: cambios · suben · bajan · iguales<br/>nuevosPotenciales · pierdenPotencial · clientes[]"]:::fin
  F["Transacción: UPSERT crm.parametro<br/>+ INSERT crm.parametro_hist<br/>(valores viejo/nuevo + responsable)"]
  G["recalcular() inmediatamente"]
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;

  A --> B --> C --> D
  E --> B --> F --> G
```

> **Nota:** el `recalcular()` envuelve los upserts en una sola transacción de
> `DataSource`, así que un fallo a mitad no deja segmentos nuevos y viejos mezclados.

## Dimensiones

| Dimensión | Cálculo simplificado |
|---|---|
| Satisfacción | `100 − penalización por reclamos − retraso − horas de resolución`, mezclado con `calificacion` según `pesoCalificacionSatisfaccion`. `< 50` → `insatisfecho`. |
| Volumen / frecuencia / poder | Comparación con umbrales sobre promedios de compras. Categorías `Alta/Media/Baja/Sin datos`. |
| Vigencia | Precedencia `Sin compras` → `Nuevo` → `Activo` → `Inactivo`, con días configurables. |
| Índice | Suma ponderada por un factor de vigencia; `tramo` alto ≥ 80, medio ≥ 55, bajo el resto. |
| `esPotencial` | `índice ≥ umbralMedio`, salvo bloqueo por insatisfacción. |

## Lecturas relacionadas

- `GET /segmentacion/clientes` — segmentos almacenados + agregados de reseñas.
- `GET /segmentacion/cliente-promedio` — medianas, top-5 productos y `tipo_cliente`
  más común entre clientes con compras.

## Ver también

[03 · Clientes](03-clientes.md) · [10 · Vista 360° y reportes](10-vista-360-y-reportes.md) ·
[`../powerbi-kpis.md`](../powerbi-kpis.md)
