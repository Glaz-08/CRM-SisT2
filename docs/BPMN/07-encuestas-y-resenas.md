# 07 · Encuesta de recepción y reseñas

> **Entrada:** `GET /api/encuestas/pendientes`, `POST /api/encuestas/:id/responder`,
> `POST /api/resenas` (solo clientes autenticados).
> **Resultado:** encuesta `respondida`, una interacción de portal y la regla que
> cierra el caso o deriva a Postventa; reseña en `crm.user_review`.
> **Fuente:** `encuestas.service.ts`, `resenas.service.ts`,
> `interacciones-automaticas.service.ts`.

## Objetivo

Cerrar el círculo con el cliente: cuando una guía se entrega, el CRM crea una
encuesta; el cliente confirma si el pedido llegó bien y esa respuesta dispara la
siguiente acción. La calificación separada vive en `crm.user_review`.

## Diagrama

```mermaid
flowchart TD
  subgraph SYS["CRM · sistema"]
    E0["Detección de entrega (Familia A)"]:::start
    E1["INSERT crm.encuesta_recepcion<br/>pendiente · id_interaccion + id_pedido"]
  end

  subgraph CLI["Cliente · portal"]
    V["GET /api/encuestas/pendientes<br/>solo su idCliente"]
    R["POST /encuestas/:id/responder<br/>resultado: me_llego_bien / no_me_llego_bien"]
    W["POST /api/resenas<br/>calificación 0–5 (pasos 0,5) + comentario"]
  end

  subgraph TX["CRM · transacción (SELECT ... FOR UPDATE)"]
    L{"¿Encuesta propia<br/>y pendiente?"}:::dec
    E2["404 no encontrada / 409 ya respondida"]:::err
    U["UPDATE encuesta → respondida<br/>id_resultado + fecha_respuesta"]
    C["Catálogo: tipo encuesta_recepcion + canal portal"]
    AS["Asignar ejecutivo interno<br/>(fallback: el de la interacción original)"]
    I["INSERT interaccion_crm · asignada<br/>origen pedido + historial_cliente"]
    RR{"¿Resultado?"}:::dec
    CLOSE["Regla: cerrar_caso<br/>1 d · baja · externo"]
    POSTV["Regla: derivar_postventa<br/>1 d · alta · interno"]
    RV["UPSERT crm.user_review<br/>id_pedido tomado de la encuesta, nunca del body"]
  end

  OUT["Respuesta: respondida · idInteraccion<br/>derivadoPostventa (boolean)"]:::fin
  ROK["Reseña guardada en crm.user_review"]:::fin

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  E0 --> E1 --> V --> R --> L
  L -->|"No"| E2
  L -->|"Sí"| U --> C --> AS --> I --> RR
  RR -->|"me_llego_bien"| CLOSE
  RR -->|"no_me_llego_bien"| POSTV
  CLOSE --> OUT
  POSTV --> OUT
  W --> RV --> ROK
```

## Secuencia de la respuesta

| # | Paso | Detalle |
|---|---|---|
| 1 | Bloqueo | `SELECT … FOR UPDATE` sobre la encuesta; evita dos respuestas concurrentes. |
| 2 | Validación | 404 si no pertenece al cliente; 409 si no está `pendiente`. |
| 3 | Resultado | Se resuelve `crm.resultado` por código; 404 si no está configurado. |
| 4 | Respuesta | `estado = respondida`, `id_resultado`, `fecha_respuesta = now()`. |
| 5 | Interacción | Nueva interacción `encuesta_recepcion`, canal `portal`, estado `asignada`. |
| 6 | Regla | `me_llego_bien` → `cerrar_caso`; `no_me_llego_bien` → `derivar_postventa`. |

## Reseñas

- `POST /api/resenas` exige `@Roles('cliente')`.
- El `id_pedido` se toma de la encuesta del cliente (**no del body**), con bloqueo
  `FOR UPDATE`; se valida entero > 0.
- `calificacion` ∈ `[0, 5]` con pasos de `0,5` (`crear-resena.dto.ts`).
- Escritura: `INSERT … ON CONFLICT (id_pedido, id_cliente) DO UPDATE` en
  `crm.user_review`. No dispara reglas.

## Estados de la encuesta

```mermaid
flowchart LR
  P["pendiente"] -->|"responder"| R["respondida"]
  X["expirada"]:::warn

  classDef warn fill:#f3e5f5,stroke:#6a1b9a,color:#4a148c,stroke-dasharray: 4 3;
```

> `expirada` aparece en el tipo `EncuestaRecepcion.estado` pero **ningún código la
> escribe**; se muestra punteada para no sugerir una transición inexistente.

## Métricas derivadas

`reportes.kpis()` usa `me_llego_bien` sobre encuestas respondidas para el CSAT y
calcula la tasa de respuesta; ver [10 · Vista 360° y reportes](10-vista-360-y-reportes.md).

## Ver también

[01 · Ciclo de vida](01-ciclo-vida-crm.md) ·
[06 · Familia A](06-interacciones-automaticas.md) ·
[`../api.md`](../api.md)
