-- Peso de las reseñas dentro de la satisfacción del modelo de potencial.
BEGIN;

INSERT INTO crm.parametro (clave, valor, descripcion, modo) VALUES
  ('peso_calificacion_satisfaccion', 0.50,
   'Peso de las reseñas dentro de la satisfacción', 'FIJO')
ON CONFLICT (clave) DO UPDATE SET
  valor = EXCLUDED.valor,
  descripcion = EXCLUDED.descripcion,
  modo = EXCLUDED.modo;

COMMIT;
