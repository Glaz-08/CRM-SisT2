# Auth de clientes

El CRM no guarda contraseñas de clientes. Valida sus credenciales contra un
servicio externo y emite un JWT propio con permiso `cliente`. Es un camino
paralelo al JWT de RRHH: los empleados siguen usando `POST /api/auth/login`.

## Configuración

```env
AUTH_VALIDATOR_URL=http://<validador>/api/v1
AUTH_VALIDATOR_TOKEN=<secreto compartido>
JWT_SECRET=<mismo valor que RRHH>
```

El token del validador vive solo en `backend/.env`. Nunca va al frontend ni a
variables `VITE_`.

## Flujo

1. El cliente llama a `POST /api/auth/clientes/login` con
   `{ "usuario": "...", "password": "..." }`.
2. El CRM llama al validador:

```http
POST {AUTH_VALIDATOR_URL}/credenciales/validar
Authorization: Bearer <AUTH_VALIDATOR_TOKEN>
Content-Type: application/json
X-Request-Id: <uuid generado por el CRM>

{ "origen": "crm", "usuario": "...", "password": "..." }
```

3. El CRM toma `id_cliente` (o `idCliente`) de la respuesta, consulta el maestro
   de clientes configurado y devuelve `{ accessToken, user }` como en el login
   de empleados.

## Permisos

El token de cliente lleva `tipo: 'cliente'` e `idCliente`. Por defecto no tiene
acceso a ninguna ruta; solo estas dos están marcadas explícitamente:

- `GET /api/clientes/:id`
- `GET /api/historial/cliente/:idCliente`

En ambas, el id pedido debe coincidir con `idCliente` del token; si no, `403`.
`GET /api/clientes`, `GET /api/historial`, reportes, integraciones e
interacciones siguen siendo solo para empleados.

## Errores

| Situación | Respuesta |
| --- | --- |
| Credenciales inválidas (`401`/`403` del validador) | `401` |
| Validador sin configurar, caído o sin `id_cliente` utilizable | `503` |
| Cliente consultando otro id o una ruta no habilitada | `403` |

## Pendiente

Confirmar la forma exacta de la respuesta exitosa del validador. Hoy se lee
`id_cliente ?? idCliente` en un solo punto (`auth.service.ts`), así que ajustar
el contrato no requiere tocar otros módulos. También confirmar que `origen: crm`
esté aceptado por el validador.
