# Auth de clientes

El CRM valida credenciales de clientes contra su propia tabla
`crm.cliente_credencial`. No llama a un validador externo y no guarda contraseñas
en el frontend.

## Flujo

1. El cliente envía `POST /api/auth/clientes/login` con
   `{ "usuario": "1", "password": "demo1234" }`. `usuario` es el `id_cliente`
   de `master.cliente`.
2. `AuthService.validateCliente` resuelve el `id_cliente` en `master.cliente`
   para obtener su correo, busca la credencial activa por `email`, verifica el
   hash `scrypt` y emite un JWT de CRM con `tipo: 'cliente'` e `idCliente`.
3. El guard acepta ese token y `RolesGuard` solo permite rutas marcadas para
   clientes.

## Configuración

```env
AUTH_ENABLED=true
JWT_SECRET=<mismo valor que RRHH>
CLIENTE_DEMO_PASSWORD=demo1234   # solo para npm run seed:clientes-auth
```

El DDL está en `database/init/01_schema.sql`. Para poblar la demo:

```bash
cd backend
npm run seed:clientes-auth
```

El seed es idempotente y usa `CLIENTE_DEMO_PASSWORD`. En producción no se ejecuta:
las credenciales se crean con hashes propios por cliente.

## Permisos

El token de cliente puede leer únicamente:

- `GET /api/clientes/:id`
- `GET /api/historial/cliente/:idCliente`

El id debe coincidir con `idCliente` del token; si no, `403`. Listados globales,
reportes, interacciones, seguimientos, integraciones y mocks siguen siendo solo
para empleados.

## Errores

| Situación | Respuesta |
| --- | --- |
| `usuario` no numérico, cliente inexistente, credencial inexistente/inactiva o clave incorrecta | `401` |
| Maestro de clientes no disponible | `503` |
| Token de cliente en ruta no habilitada o id ajeno | `403` |

## Nota

El contrato anterior con `AUTH_VALIDATOR_URL` quedó descartado: el validador no
existía en el workspace y `master.cliente` no tiene `password_hash`. La
validación local evita un servicio adicional y un self-call HTTP.
