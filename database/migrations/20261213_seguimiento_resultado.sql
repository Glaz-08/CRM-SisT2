-- Tarea 2A.2: resultado con el que se completa un seguimiento.
-- Ese resultado dispara la regla siguiente de la cadena.
BEGIN;

ALTER TABLE crm.seguimiento_crm
  ADD COLUMN IF NOT EXISTS id_resultado INTEGER
    REFERENCES crm.resultado (id_resultado);

CREATE INDEX IF NOT EXISTS idx_seguimiento_resultado
  ON crm.seguimiento_crm (id_resultado);

COMMIT;
