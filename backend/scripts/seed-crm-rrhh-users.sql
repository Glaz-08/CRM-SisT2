-- Usuarios CRM de demo en el esquema rrhh de la base compartida (si2_22026).
--
-- Requisitos:
--   - Ejecutar sobre la base si2_22026, no sobre neondb.
--   - El usuario de conexión debe poder escribir en rrhh.empleado,
--     rrhh.usuario y rrhh.empleado_rol.
--
-- Contraseña demo para las tres cuentas: Crm1234!
-- Los hashes son bcryptjs (cost 10), el mismo formato que valida Lesgo-RRHH.
--
-- Roles CRM:
--   14 = CRM_ADMIN      -> permiso agente (escritura)
--   15 = CRM_EJECUTIVO  -> permiso agente (escritura)
--   16 = CRM_ANALISTA   -> permiso consulta (solo lectura)
--
-- La cuenta analista ya existe (id_empleado = 8, benjamin.araya@lesgo.cl);
-- solo se le restablece la contraseña. Las otras dos se crean.

BEGIN;

-- 1. Restablecer la contraseña del analista existente.
UPDATE rrhh.usuario
SET password_hash = '$2b$10$E2fw46x3azsVReW3aUkZreOvO0VzrBUTXayqZo5HYc.x9GhAbk/NW',
    estado = 'activo',
    intentos_fallidos = 0,
    debe_cambiar_clave = false
WHERE id_empleado = 8;

-- 2. Crear CRM_ADMIN (rol 14).
WITH nuevo AS (
  INSERT INTO rrhh.empleado
    (rut, nombre, apellido, email, fecha_ingreso, estado)
  VALUES
    ('21.212.121-2', 'CRM', 'Admin', 'crm.admin@lesgo.cl', CURRENT_DATE, 'activo')
  RETURNING id_empleado
), credencial AS (
  INSERT INTO rrhh.usuario (id_empleado, password_hash, estado)
  SELECT id_empleado, '$2b$10$5L8CWpanZVl5SIdryrQ/heYKPUYER2TJbHX1nKrgpuhGz4EzJ9wEO', 'activo'
  FROM nuevo
)
INSERT INTO rrhh.empleado_rol (id_empleado, id_rol)
SELECT id_empleado, 14 FROM nuevo;

-- 3. Crear CRM_EJECUTIVO (rol 15).
WITH nuevo AS (
  INSERT INTO rrhh.empleado
    (rut, nombre, apellido, email, fecha_ingreso, estado)
  VALUES
    ('22.323.232-3', 'CRM', 'Ejecutivo', 'crm.ejecutivo@lesgo.cl', CURRENT_DATE, 'activo')
  RETURNING id_empleado
), credencial AS (
  INSERT INTO rrhh.usuario (id_empleado, password_hash, estado)
  SELECT id_empleado, '$2b$10$wz35UF4wlEXK8Qixrh78u.gAxubuLpPyPGqSf2tL8JJR/5izLAT8u', 'activo'
  FROM nuevo
)
INSERT INTO rrhh.empleado_rol (id_empleado, id_rol)
SELECT id_empleado, 15 FROM nuevo;

COMMIT;

-- Verificación:
-- SELECT e.id_empleado, e.rut, e.email, r.nombre AS rol, u.estado
-- FROM rrhh.empleado e
-- JOIN rrhh.usuario u USING (id_empleado)
-- JOIN rrhh.empleado_rol er USING (id_empleado)
-- JOIN rrhh.rol r USING (id_rol)
-- WHERE r.id_rol IN (14, 15, 16)
-- ORDER BY r.id_rol, e.id_empleado;
