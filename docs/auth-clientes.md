# Auth de clientes

El CRM valida credenciales de clientes contra su propia tabla
`crm.cliente_credencial`, cuya clave es el **email**. No llama a un validador
externo y no guarda contraseñas en el frontend.

## Entrar al CRM

Hay dos rutas de acceso separadas. `/login` es solo de empleados y usa
`POST /api/auth/login` (proxy a RRHH). `/cliente/login` es solo de clientes y usa
`POST /api/auth/clientes/login`, guardando la sesión con permiso `cliente`. El
cliente queda en su propio flujo (`/cliente/pedidos` y `/cliente/perfil`): no ve
el dashboard ni las páginas de empleados. Para la demo:
`cliente1@demo.cl` / `demo1234` (tras `npm run seed:clientes-auth`).

## Flujo

1. El cliente envía `POST /api/auth/clientes/login` con
   `{ "usuario": "cliente1@demo.cl", "password": "demo1234" }`.
   `usuario` puede ser el email, el RUT o el `id_cliente` de `master.cliente`.
2. `AuthService.validateCliente` resuelve el identificador contra
   `master.cliente`:
   - email → búsqueda por correo;
   - RUT → búsqueda por RUT normalizado;
   - id → búsqueda por `id_cliente`.
   Luego busca la credencial activa por email, verifica el hash `scrypt` y emite
   un JWT de CRM con `tipo: 'cliente'` e `idCliente`.
3. El guard acepta ese token y `RolesGuard` solo permite rutas marcadas para
   clientes.

E-Commerce usa el mismo servicio a través de
`POST /api/v1/credenciales/validar`, que mantiene su contrato
`{ ok, id_cliente, motivo }`.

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

La migración de una tabla existente (id_cliente → email) está en
`database/migrations/20261209_cliente_credencial_email.sql` y debe ejecutarla
el dueño de la tabla (`si2_22026`) o un superusuario.

## Permisos

El token de cliente puede leer y escribir únicamente:

- `GET /api/clientes/:id`
- `GET /api/historial/cliente/:idCliente`
- `GET /api/encuestas/pendientes`
- `POST /api/encuestas/:id/responder`
- `POST /api/resenas` (la calificación y el comentario se guardan en `crm.user_review`)

El id debe coincidir con `idCliente` del token; si no, `403`. Listados globales,
reportes, interacciones, seguimientos, integraciones y mocks siguen siendo solo
para empleados.

## Errores

| Situación | Respuesta |
| --- | --- |
| email/RUT/id inexistente, credencial inactiva o clave incorrecta | `401` |
| Token de cliente en ruta no habilitada o id ajeno | `403` |
