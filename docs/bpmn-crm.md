# Proceso CRM (BPMN resumido)

> Los diagramas detallados de cada proceso viven en [`BPMN/`](BPMN/README.md).

Este es el resumen original. Este diagrama Mermaid
documenta el flujo implementado (interacción → caso → seguimiento → encuesta).

```mermaid
flowchart TD
  A[Pedido / entrega / reclamo / contacto] --> B{¿Automático?}
  B -- Sí (Familia A) --> C[Interacción automática<br/>idempotencia evento_procesado]
  B -- No (Familia B) --> D[Interacción registrada por ejecutivo]
  C --> E[Regla de seguimiento]
  D --> E
  E --> F[Seguimiento pendiente<br/>acción, plazo, prioridad, ejecutivo]
  F --> G{¿Completado con resultado?}
  G -- Sí --> H[Historial de estado + resultado]
  H --> I[Regla siguiente (cadena)]
  G -- No --> J[Vencimiento / escalamiento<br/>tarea periódica]
  J --> H
  F --> K[Cliente responde encuesta<br/>Mis pedidos › Calificar]
  K --> L{¿Me llegó bien?}
  L -- Sí --> M[Cerrar caso]
  L -- No --> N[Derivado a Postventa<br/>reclamo por E-Commerce]
```

## Cambios de esquema cubiertos

- Tipificación (catálogos y `regla_seguimiento`).
- `seguimiento_estado_hist` para cada cambio, con fecha y responsable.
- `encuesta_recepcion` ligada a la interacción de entrega.
- `cliente_segmento` y `parametro` para la analítica.

El informe y el BPMN 4 originales viven fuera de este repositorio; este archivo
es la fuente versionada para actualizarlos.
