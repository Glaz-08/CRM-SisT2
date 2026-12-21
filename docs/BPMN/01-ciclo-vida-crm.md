# 01 · Ciclo de vida del caso CRM (end-to-end)

> **Entrada:** pedido, guía, reclamo o contacto (propio o de otro módulo).
> **Resultado:** caso cerrado, con seguimientos completados o derivado a Postventa.
> **Fuente:** `interacciones.service.ts`, `reglas-seguimiento.service.ts`,
> `seguimientos.service.ts`, `encuestas.service.ts`.

## Objetivo

Vista de alto nivel que conecta los procesos detallados: toda señal externa se
convierte en una **interacción**, la interacción dispara **seguimientos** según
el catálogo de reglas, y la entrega dispara una **encuesta** que cierra o deriva
el caso. Es el mapa que faltaba en `docs/bpmn-crm.md`.

## Diagrama

```mermaid
flowchart TD
  subgraph ORIG["Pool · Orígenes externos"]
    IN["Pedido / guía / reclamo / contacto"]:::start
  end

  subgraph CRM["Pool · CRM"]
    FAM{"¿Familia de la interacción?"}:::dec
    AUTO["Familia A · automática<br/>canal sistema · ejecutivo externo<br/>idempotencia en evento_procesado"]
    MAN["Familia B · operada<br/>registrada por un agente<br/>validación contra maestros"]
    REG["crm.interaccion_crm<br/>registrada → asignada / en_gestion"]
    RULE{"¿Hay regla activa<br/>para tipo + resultado?"}:::dec
    NORULE["Interacción sin seguimiento<br/>requiere gestión manual"]
    SEG["Seguimiento pendiente<br/>acción · plazo · prioridad · responsable"]
    WORK["Cambios de estado<br/>en_proceso → completado / cancelado"]
    CHAIN{"¿Completado<br/>con resultado?"}:::dec
    NEXT["La regla encadena<br/>el siguiente seguimiento"]
    VENC{"¿Venció el plazo?"}:::dec
    ESC["escalado → supervisor<br/>(prioridad alta)"]
    VEN["vencido"]
    SURVEY{"¿Entrega con pedido?"}:::dec
    CLOSE{"¿Cerrar la interacción?"}:::dec
    OPENCHECK{"¿Seguimientos abiertos?"}:::dec
    CERRADA["Interacción cerrada<br/>(estado terminal)"]:::fin
    RECH["400 · No se puede cerrar<br/>con seguimientos abiertos"]:::err
  end

  subgraph CLI["Pool · Cliente / Postventa"]
    ENC["crm.encuesta_recepcion<br/>estado pendiente"]
    ANS["Cliente responde desde el portal<br/>me_llego_bien / no_me_llego_bien"]
    RES{"¿Resultado?"}:::dec
    POST["Derivar a Postventa<br/>seguimiento de prioridad alta"]
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  IN --> FAM
  FAM -->|"A"| AUTO
  FAM -->|"B"| MAN
  AUTO --> REG
  MAN --> REG
  REG --> RULE
  RULE -->|"No"| NORULE
  RULE -->|"Sí"| SEG
  SEG --> WORK
  WORK --> CHAIN
  CHAIN -->|"Sí"| NEXT
  NEXT --> WORK
  CHAIN -->|"No"| VENC
  VENC -->|"Sí · alta"| ESC
  VENC -->|"Sí · media/baja"| VEN
  ESC --> WORK
  VEN --> WORK
  AUTO -->|"tipo entrega"| SURVEY
  SURVEY -->|"Sí"| ENC
  ENC --> ANS --> RES
  RES -->|"no_me_llego_bien"| POST
  POST --> SEG
  RES -->|"me_llego_bien"| CLOSE
  NORULE --> CLOSE
  WORK --> CLOSE
  CLOSE -->|"Sí"| OPENCHECK
  OPENCHECK -->|"No"| CERRADA
  OPENCHECK -->|"Sí"| RECH
  CLOSE -->|"Aún hay trabajo"| SEG
```

## Etapas

| # | Etapa | Responsable | Efecto principal |
|---|---|---|---|
| 1 | Clasificar el origen en Familia A o B | Catálogo `tipo_interaccion` → `categoria_interaccion.familia` | Define perfil del ejecutivo (`externo` / `interno`) |
| 2 | Registrar la interacción | Sistema (A) / agente (B) | `crm.interaccion_crm`, `interaccion_estado_hist`, `historial_cliente` |
| 3 | Asignar responsable | `AsignacionService.elegir` | Habitual del cliente si calza; si no, el de menor carga |
| 4 | Aplicar regla de seguimiento | `ReglasSeguimientoService.aplicar` | `crm.seguimiento_crm` en `pendiente` con fecha de vencimiento |
| 5 | Ejecutar y cambiar estado | Ejecutivo / sistema | `seguimiento_estado_hist`, `historial_cliente`, evento outbound |
| 6 | Enviar y responder encuesta (solo entregas) | Cliente | `crm.encuesta_recepcion`, interacción `encuesta_recepcion` |
| 7 | Cerrar o derivar | Agente / regla | `cerrada` o nuevo seguimiento `derivar_postventa` |

## Puntos de control

- **Cierre bloqueado:** `updateEstado(..., 'cerrada')` falla con `400` si existe
  cualquier seguimiento en `pendiente` o `en_proceso` (`interacciones.service.ts:239-252`).
- **Cierre directo:** de `registrada` a `cerrada` solo lo puede hacer un administrador.
- **No duplicar cadena:** la regla se salta si ya existe un seguimiento abierto con
  la misma acción para la interacción (`reglas-seguimiento.service.ts:39-49`).
- **Publicación diferida:** `seguimiento.creado` se publica *después* del commit;
  si el webhook falla, el seguimiento ya quedó guardado.

## Ver también

[04 · Interacciones](04-interacciones.md) · [05 · Seguimientos](05-seguimientos.md) ·
[06 · Familia A](06-interacciones-automaticas.md) ·
[07 · Encuestas y reseñas](07-encuestas-y-resenas.md) ·
[resumen original](../bpmn-crm.md)
