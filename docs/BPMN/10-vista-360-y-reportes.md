# 10 · Vista 360°, historial y reportes

> **Entrada:** `GET /api/clientes/:id/ficha`, `GET /api/historial`,
> `GET /api/reportes/resumen`, `GET /api/reportes/kpis`.
> **Resultado:** lectura agregada. **Ningún proceso de este archivo escribe en BD.**
> **Fuente:** `ficha-cliente.service.ts`, `historial.service.ts`, `reportes.service.ts`,
> `lectura/*.adapter.ts`, `pedido-agrupador.ts`.

## Objetivo

Consolidar en una sola respuesta lo que el CRM sabe y lo que sabe de otros
módulos. La ficha es una vista 360° por cliente; los reportes son agregados para
analistas. Los adaptadores degradan a listas vacías si el esquema externo falla.

## Ficha del cliente (vista 360°)

```mermaid
flowchart TD
  subgraph REQ["Pool · Solicitante"]
    A["GET /api/clientes/:id/ficha<br/>@Roles agente, consulta, cliente"]:::start
    B["MaestrosService.assertClienteExists<br/>(503 si el maestro no responde)"]
  end

  subgraph EXT["Pool · Módulos externos"]
    E["E-Commerce: pedidos + carritos"]
    P["Postventa: reclamos, reembolsos,<br/>devoluciones, cambios"]
    F["Finanzas: cobros"]
    L["Logística: tracking<br/>(degrada a vacío si falla)"]
  end

  subgraph CRM["Pool · CRM"]
    C["Lecturas en paralelo"]
    I["CRM: interacciones + seguimientos"]
    G["PedidoAgrupador.agrupar<br/>pedidos + guías por id_pedido"]
    S["Resumen: totales, reclamos abiertos<br/>(≠ cerrado / rechazado)"]
    T["Timeline cronológico descendente:<br/>compra · envío · reclamo · cambio ·<br/>devolución · reembolso · cobro ·<br/>interacción · seguimiento"]
    Z["Ficha 360°"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;

  A --> B --> C
  C --> E
  C --> P
  C --> F
  C --> L
  C --> I
  E --> G
  L --> G
  G --> S
  P --> S
  I --> S
  S --> T --> Z
```

## Historial

```mermaid
flowchart LR
  subgraph CONS["Pool · Consulta"]
    A["GET /api/historial<br/>o /historial/cliente/:id"]:::start
    B["Filtros: origen · tipoEvento · idPedido<br/>desde / hasta · paginación (50, máx. 100)"]
  end

  subgraph CRM["Pool · CRM"]
    C["SELECT crm.historial_cliente"]
    D["Lista paginada con entry, total, página"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;

  A --> B --> C --> D
```

`HistorialService.registrar(entry, manager?)` es la **escritura compartida** de
casi todos los procesos: acepta un `EntityManager` para participar en la misma
transacción del productor. Es el único punto por el que se alimenta esta tabla.

## Reportes

```mermaid
flowchart TD
  subgraph CONS["Pool · Consulta"]
    A["GET /api/reportes/resumen<br/>GET /api/reportes/kpis"]:::start
  end

  subgraph CRM["Pool · CRM"]
  B["resumen(): 4 SQL en paralelo"]
  C["Seguimientos por estado · tiempo medio<br/>de respuesta planeada · casos abiertos<br/>por empleado · interacciones por canal"]
  D["kpis(): ~21 consultas en paralelo"]
  E["safeQuery: si el esquema externo falla → []"]
  F["Operativos: cumplimiento de plazo,<br/>tasa de respuesta de encuesta, CSAT,<br/>reclamos por 100 pedidos, segmentos"]
  G["Comerciales: LTV/ticket, recompra, churn,<br/>reactivados, recuperados, cotizaciones,<br/>ventas premium/gold/básico"]
  H["Calidad: devoluciones, cambios,<br/>calificación media y positiva (≥ 4)"]
  Z["Resumen / KPIs"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;

  A --> B --> C --> Z
  A --> D --> E --> F
  E --> G
  E --> H
  F --> Z
  G --> Z
  H --> Z
```

Los endpoints no tienen `@Roles`, así que cualquier usuario autenticado puede
consultarlos (el cliente autenticado también). Es una decisión de diseño a revisar
si se quiere restringir KPIs a analistas.

## Ver también

[03 · Clientes](03-clientes.md) · [09 · Segmentación](09-segmentacion.md) ·
[`../powerbi-kpis.md`](../powerbi-kpis.md) · [`../api.md`](../api.md)
