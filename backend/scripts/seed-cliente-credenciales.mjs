/**
 * Siembra credenciales demo en `crm.cliente_credencial` (clave email) para los
 * clientes demo de `master.cliente`. Es idempotente (ON CONFLICT DO NOTHING) y
 * usa el mismo hash `scrypt` que valida `AuthService.validateCliente`.
 * No crea ni altera el esquema: aplica antes `database/init/01_schema.sql`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { hashPassword } from '../dist/auth/cliente-credencial.util.js';

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '..', '.env');

function readEnv(filePath) {
  const values = {};

  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) {
      continue;
    }

    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }

  return values;
}

const env = readEnv(envPath);
const password = env.CLIENTE_DEMO_PASSWORD;

if (!password) {
  console.error('CLIENTE_DEMO_PASSWORD no está configurado en backend/.env');
  process.exit(1);
}

const client = new Client({
  host: env.DB_HOST,
  port: Number(env.DB_PORT ?? 5432),
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  ssl:
    env.DB_SSL === 'false'
      ? false
      : {
          rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
        },
});

try {
  await client.connect();
  await client.query('BEGIN');

  // Solo clientes demo: no siembra una clave compartida para clientes reales.
  const demo = await client.query(
    "SELECT id_cliente, lower(trim(correo)) AS email FROM master.cliente WHERE correo LIKE '%@demo.cl' ORDER BY id_cliente",
  );

  const hash = await hashPassword(password);
  for (const { email } of demo.rows) {
    // No pisa credenciales existentes: un re-run no rota claves ya emitidas.
    await client.query(
      `
        INSERT INTO crm.cliente_credencial (email, password_hash)
        VALUES ($1, $2)
        ON CONFLICT (email) DO NOTHING
      `,
      [email, hash],
    );
  }

  await client.query('COMMIT');

  const count = await client.query(
    'SELECT COUNT(*)::int AS total FROM crm.cliente_credencial',
  );
  console.log(
    `Seed de credenciales completado: ${demo.rowCount} clientes demo, crm.cliente_credencial tiene ${count.rows[0].total} filas.`,
  );
} catch (error) {
  try {
    await client.query('ROLLBACK');
  } catch {
    // Si la conexión falló, no hay transacción que revertir.
  }
  console.error(
    'No se pudo poblar crm.cliente_credencial:',
    error instanceof Error ? error.message : String(error),
  );
  process.exitCode = 1;
} finally {
  await client.end();
}
