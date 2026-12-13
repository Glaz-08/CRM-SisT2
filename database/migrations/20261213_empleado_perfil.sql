-- Tarea 1A.4: perfil interno/externo de los ejecutivos del CRM.
-- Solo se escribe en el esquema crm; la asignación la hace un CRM_ADMIN desde el CRM.
BEGIN;

CREATE TABLE IF NOT EXISTS crm.empleado_perfil (
  id_empleado integer PRIMARY KEY,
  tipo text NOT NULL CHECK (tipo IN ('interno', 'externo')),
  fecha_actualizacion timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE crm.empleado_perfil IS
  'Perfil del ejecutivo CRM: interno gestiona la Familia B y externo la Familia A.';

-- Los empleados existentes siguen siendo internos hasta que un CRM_ADMIN los reclasifique.
INSERT INTO crm.empleado_perfil (id_empleado, tipo)
SELECT DISTINCT i.id_empleado, 'interno'
FROM crm.interaccion_crm i
ON CONFLICT (id_empleado) DO NOTHING;

COMMIT;
