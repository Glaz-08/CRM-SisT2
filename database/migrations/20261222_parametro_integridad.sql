-- Integridad de pesos aditivos (suma 1.00) y multiplicadores W_vig (0..1).
BEGIN;

CREATE OR REPLACE FUNCTION crm.validar_rango_parametro()
RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.clave LIKE 'peso_%' OR NEW.clave LIKE 'vigencia_%')
     AND (NEW.valor < 0 OR NEW.valor > 1) THEN
    RAISE EXCEPTION 'El parámetro % debe estar entre 0 y 1', NEW.clave;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION crm.validar_suma_pesos()
RETURNS TRIGGER AS $$
DECLARE
  suma NUMERIC;
BEGIN
  SELECT COALESCE(sum(valor), 0) INTO suma
    FROM crm.parametro
   WHERE clave IN (
     'peso_poder_adquisitivo', 'peso_satisfaccion',
     'peso_frecuencia', 'peso_volumen'
   );
  IF abs(suma - 1) > 0.001 THEN
    RAISE EXCEPTION 'Los pesos deben sumar 100%% (suma actual: %)',
      round((suma * 100)::numeric, 2);
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_parametro_rango ON crm.parametro;
CREATE TRIGGER trg_parametro_rango
  BEFORE INSERT OR UPDATE OF valor ON crm.parametro
  FOR EACH ROW EXECUTE FUNCTION crm.validar_rango_parametro();

DROP TRIGGER IF EXISTS trg_parametro_suma_pesos ON crm.parametro;
CREATE TRIGGER trg_parametro_suma_pesos
  AFTER INSERT OR UPDATE OF valor ON crm.parametro
  FOR EACH STATEMENT EXECUTE FUNCTION crm.validar_suma_pesos();

COMMIT;
