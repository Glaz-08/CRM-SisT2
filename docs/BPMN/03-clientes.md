# 03 · Clientes: alta y ciclo de vida

> **Entrada:** `POST /api/clientes` (agente), arranque/timer de recálculo, y los
> eventos `pedido.creado` / `reclamo.creado` (que llaman `recalcularUno`).
> **Resultado:** fila en `master.cliente` + credencial, y un estado derivado de la
> recencia de compras en `crm.cliente_estado`.
> **Fuente:** `clientes.service.ts`, `cliente-estado.service.ts`, `clientes.listener.ts`,
> `maestros.service.ts`.

## Objetivo

Dos procesos separados que se suelen confundir: el **alta** escribe en el maestro
(propiedad de otro módulo) y crea la credencial local; el **ciclo de vida** solo
calcula un estado en el esquema `crm` a partir de las compras de E-Commerce.

## Diagrama

```mermaid
flowchart TD
  subgraph ALTA["Alta de cliente — POST /api/clientes (agente)"]
    A1["Normalizar RUT y email<br/>hash scrypt de la clave"]:::start
    A2{"¿Tipo de cliente activo<br/>en crm.tipo_cliente?"}:::dec
    A3{"¿RUT duplicado<br/>en master.cliente?"}:::dec
    A4{"¿Email duplicado<br/>en crm.cliente_credencial?"}:::dec
    A5["Transacción única:<br/>INSERT master.cliente<br/>INSERT crm.cliente_credencial"]
    A6["Respuesta: idCliente, RUT,<br/>nombre, email, tipo"]:::fin
    EA["400 · tipo inválido | 409 · duplicado"]:::err
  end

  subgraph CICLO["Ciclo de vida del cliente — recálculo"]
    T["Trigger: arranque (5 s) + cada 24 h<br/>o evento pedido.creado / reclamo.creado"]:::start
    T2["Leer crm.parametro<br/>30 días nuevo · 90 inactividad · 30 recuperado"]
    T3["Compras desde ecommerce_ventas.ecom_pedido<br/>count / min / max por cliente<br/>(si el esquema falla: mapa vacío)"]
    C1{"¿Pedidos?"}:::dec
    C0{"¿Registro ≤ 30 días?"}:::dec
    C2{"¿Primera compra ≤ 30 días?"}:::dec
    C3{"¿Última compra ≤ 90 días?"}:::dec
    C4{"¿Previo = inactivo y<br/>última compra ≤ 30 días?"}:::dec
    N["nuevo"]
    I["inactivo"]
    AC["activo"]
    R["recuperado"]
    W{"¿Cambió el código?"}:::dec
    W2["UPSERT crm.cliente_estado<br/>INSERT crm.cliente_estado_hist<br/>responsable Sistema"]
    W3["Sin escritura"]:::fin
  end

  classDef start fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20;
  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  classDef dec fill:#fff8e1,stroke:#f9a825,color:#5d4037;
  classDef err fill:#ffebee,stroke:#c62828,color:#b71c1c;

  A1 --> A2
  A2 -->|"No"| EA
  A2 -->|"Sí"| A3
  A3 -->|"Sí"| EA
  A3 -->|"No"| A4
  A4 -->|"Sí"| EA
  A4 -->|"No"| A5 --> A6

  T --> T2 --> T3 --> C1
  C1 -->|"0"| C0
  C0 -->|"Sí"| N
  C0 -->|"No"| I
  C1 -->|"> 0"| C2
  C2 -->|"Sí"| N
  C2 -->|"No"| C3
  C3 -->|"No"| I
  C3 -->|"Sí"| C4
  C4 -->|"Sí"| R
  C4 -->|"No"| AC
  N --> W
  I --> W
  AC --> W
  R --> W
  W -->|"Sí"| W2
  W -->|"No"| W3
```

## Estados del cliente

| Código | Regla |
|---|---|
| `nuevo` | Sin pedidos y registro reciente, o primera compra dentro de `dias_cliente_nuevo`. |
| `activo` | Última compra dentro de `dias_umbral_inactividad`. |
| `inactivo` | Sin pedidos y registro antiguo, o última compra fuera del umbral. |
| `recuperado` | Estado previo `inactivo` y recompra dentro de `dias_recuperado`. |

```mermaid
flowchart LR
  NW["nuevo"] -->|"primera compra > 30 d<br/>y última ≤ 90 d"| AC["activo"]
  NW -->|"sin compras > 30 días"| IN["inactivo"]
  AC -->|"sin compras > 90 días"| IN
  IN -->|"recompra ≤ 30 días"| RC["recuperado"]
  RC -->|"al vencer la ventana"| AC
  IN -->|"nueva compra"| AC

  classDef fin fill:#e3f2fd,stroke:#1565c0,color:#0d47a1;
  class NW,AC,IN,RC fin;
```

> **shortcut:** `recuperado` vuelve a `activo` en el siguiente recálculo cuando
> expira la ventana (`cliente-estado.service.ts:216-217`). No es un estado terminal.

## Validación de maestros

`MaestrosService.assertClienteExists` / `assertEmpleadoExists` se llaman antes de
crear una interacción. El puerto se elige con `CLIENTE_MAESTRO_MODE`
(`db` | `http` | `mock`) y `EMPLEADO_MAESTRO_MODE` (`rrhh` | `http` | `mock`).
Si el maestro no responde, se lanza `MaestroNoDisponibleError` → HTTP `503`:
fallo cerrado, no se inventan datos.

## Ver también

[02 · Autenticación](02-autenticacion-y-permisos.md) ·
[06 · Familia A](06-interacciones-automaticas.md) ·
[10 · Vista 360°](10-vista-360-y-reportes.md) ·
[`../crm-schema.md`](../crm-schema.md)
