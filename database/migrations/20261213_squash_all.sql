-- Squash de todas las migraciones del CRM (0.1–4.x).
-- Aplicable sobre una base existente o vacía; es idempotente.
-- Orden: esquema final, catálogos, tablas, backfills legacy y datos iniciales.
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Esquema y catálogos
-- ---------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS crm;

CREATE TABLE IF NOT EXISTS crm.tipo_cliente (
  id_tipo_cliente INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo          TEXT NOT NULL UNIQUE,
  nombre          TEXT NOT NULL,
  activo          BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS crm.categoria_interaccion (
  id_categoria INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo       TEXT NOT NULL UNIQUE,
  nombre       TEXT NOT NULL,
  familia      CHAR(1) NOT NULL CHECK (familia IN ('A', 'B')),
  activo       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS crm.tipo_interaccion (
  id_tipo      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_categoria INTEGER NOT NULL REFERENCES crm.categoria_interaccion (id_categoria),
  codigo       TEXT NOT NULL UNIQUE,
  nombre       TEXT NOT NULL,
  activo       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS crm.canal (
  id_canal INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo   TEXT NOT NULL UNIQUE,
  nombre   TEXT NOT NULL,
  activo   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS crm.resultado (
  id_resultado INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo       TEXT NOT NULL UNIQUE,
  nombre       TEXT NOT NULL,
  activo       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS crm.accion (
  id_accion  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo     TEXT NOT NULL UNIQUE,
  nombre     TEXT NOT NULL,
  plazo_dias INTEGER NOT NULL DEFAULT 1 CHECK (plazo_dias >= 0),
  prioridad  TEXT NOT NULL DEFAULT 'media'
    CHECK (prioridad IN ('baja', 'media', 'alta')),
  activo     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS crm.estado_seguimiento (
  id_estado   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo      TEXT NOT NULL UNIQUE,
  nombre      TEXT NOT NULL,
  es_terminal BOOLEAN NOT NULL DEFAULT FALSE,
  activo      BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS crm.regla_seguimiento (
  id_regla        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_tipo         INTEGER NOT NULL REFERENCES crm.tipo_interaccion (id_tipo),
  id_resultado    INTEGER REFERENCES crm.resultado (id_resultado),
  id_accion       INTEGER NOT NULL REFERENCES crm.accion (id_accion),
  id_estado       INTEGER NOT NULL REFERENCES crm.estado_seguimiento (id_estado),
  plazo_dias      INTEGER NOT NULL DEFAULT 1 CHECK (plazo_dias >= 0),
  prioridad       TEXT NOT NULL DEFAULT 'media'
    CHECK (prioridad IN ('baja', 'media', 'alta')),
  perfil_empleado TEXT CHECK (perfil_empleado IN ('interno', 'externo')),
  orden           INTEGER NOT NULL DEFAULT 0,
  activo          BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS crm.empleado_perfil (
  id_empleado         INTEGER PRIMARY KEY,
  tipo                TEXT NOT NULL CHECK (tipo IN ('interno', 'externo')),
  fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 2. Tablas transaccionales (estado final)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS crm.interaccion_crm (
  id_interaccion INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_cliente     INTEGER NOT NULL,
  id_empleado    INTEGER NOT NULL,
  fecha          DATE NOT NULL DEFAULT CURRENT_DATE,
  id_canal       INTEGER NOT NULL REFERENCES crm.canal (id_canal),
  id_tipo        INTEGER NOT NULL REFERENCES crm.tipo_interaccion (id_tipo),
  id_resultado   INTEGER REFERENCES crm.resultado (id_resultado),
  origen_tipo    TEXT CHECK (origen_tipo IN ('pedido', 'reclamo', 'guia')),
  origen_id      TEXT,
  detalle        TEXT NOT NULL CHECK (btrim(detalle) <> '')
);

CREATE TABLE IF NOT EXISTS crm.seguimiento_crm (
  id_seguimiento_crm     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_interaccion         INTEGER NOT NULL REFERENCES crm.interaccion_crm (id_interaccion),
  fecha_programada       DATE NOT NULL,
  accion_requerida       TEXT NOT NULL CHECK (btrim(accion_requerida) <> ''),
  id_estado              INTEGER NOT NULL REFERENCES crm.estado_seguimiento (id_estado),
  id_resultado           INTEGER REFERENCES crm.resultado (id_resultado),
  id_accion              INTEGER REFERENCES crm.accion (id_accion),
  detalle_accion         TEXT,
  prioridad              TEXT NOT NULL DEFAULT 'media'
    CHECK (prioridad IN ('baja', 'media', 'alta')),
  fecha_vencimiento      DATE,
  id_empleado_asignado   INTEGER,
  intentos               INTEGER NOT NULL DEFAULT 0,
  id_interaccion_origen  INTEGER REFERENCES crm.interaccion_crm (id_interaccion)
);

CREATE TABLE IF NOT EXISTS crm.seguimiento_estado_hist (
  id_hist            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_seguimiento     INTEGER NOT NULL REFERENCES crm.seguimiento_crm (id_seguimiento_crm),
  id_estado_anterior INTEGER REFERENCES crm.estado_seguimiento (id_estado),
  id_estado_nuevo    INTEGER NOT NULL REFERENCES crm.estado_seguimiento (id_estado),
  fecha              TIMESTAMPTZ NOT NULL DEFAULT now(),
  responsable        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS crm.historial_cliente (
  id_historial INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_cliente   INTEGER NOT NULL,
  fecha        DATE NOT NULL DEFAULT CURRENT_DATE,
  tipo_evento  TEXT NOT NULL CHECK (btrim(tipo_evento) <> ''),
  descripcion  TEXT NOT NULL CHECK (btrim(descripcion) <> ''),
  origen       TEXT CHECK (origen IN ('CRM', 'E-Commerce', 'Postventa', 'Logística')),
  origen_id    TEXT
);

CREATE TABLE IF NOT EXISTS crm.evento_procesado (
  id_evento    TEXT PRIMARY KEY,
  tipo_evento  TEXT NOT NULL,
  procesado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crm.cliente_credencial (
  email         TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  activo        BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS crm.encuesta_recepcion (
  id_encuesta     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_interaccion  INTEGER NOT NULL UNIQUE REFERENCES crm.interaccion_crm (id_interaccion),
  id_cliente      INTEGER NOT NULL,
  id_pedido       TEXT NOT NULL,
  estado          TEXT NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente', 'respondida', 'expirada')),
  id_resultado    INTEGER REFERENCES crm.resultado (id_resultado),
  fecha_creacion  DATE NOT NULL DEFAULT CURRENT_DATE,
  fecha_respuesta TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS crm.user_review (
  id_review      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_pedido      INTEGER NOT NULL,
  id_cliente     INTEGER NOT NULL,
  comentario     TEXT,
  calificacion   NUMERIC(2,1) NOT NULL
    CHECK (calificacion >= 0 AND calificacion <= 5
           AND calificacion * 2 = floor(calificacion * 2)),
  fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_user_review_pedido_cliente UNIQUE (id_pedido, id_cliente)
);

CREATE TABLE IF NOT EXISTS crm.parametro (
  clave       TEXT PRIMARY KEY,
  valor       NUMERIC NOT NULL,
  descripcion TEXT,
  modo        TEXT NOT NULL DEFAULT 'FIJO'
    CHECK (modo IN ('FIJO', 'PERCENTIL'))
);

CREATE TABLE IF NOT EXISTS crm.parametro_hist (
  id_hist        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clave          TEXT NOT NULL,
  valor_anterior NUMERIC,
  valor_nuevo    NUMERIC,
  modo_anterior  TEXT,
  modo_nuevo     TEXT,
  fecha          TIMESTAMPTZ NOT NULL DEFAULT now(),
  responsable    TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_parametro_hist_fecha
  ON crm.parametro_hist (fecha DESC);

CREATE TABLE IF NOT EXISTS crm.cliente_segmento (
  id_cliente          INTEGER PRIMARY KEY,
  pedidos             INTEGER NOT NULL DEFAULT 0,
  unidades            INTEGER NOT NULL DEFAULT 0,
  unidades_por_pedido NUMERIC(10,2) NOT NULL DEFAULT 0,
  ticket_promedio     NUMERIC(14,2) NOT NULL DEFAULT 0,
  gasto_total         NUMERIC(14,2) NOT NULL DEFAULT 0,
  reclamos            INTEGER NOT NULL DEFAULT 0,
  tasa_reclamos       NUMERIC(8,2) NOT NULL DEFAULT 0,
  entregas_fallidas   INTEGER NOT NULL DEFAULT 0,
  dias_recompra       NUMERIC(10,2),
  satisfaccion        TEXT NOT NULL,
  volumen             TEXT NOT NULL,
  frecuencia          TEXT NOT NULL,
  poder_adquisitivo   TEXT NOT NULL,
  vigencia            TEXT NOT NULL,
  indice_potencial    NUMERIC(5,2) NOT NULL,
  tramo               TEXT NOT NULL CHECK (tramo IN ('alto', 'medio', 'bajo')),
  es_potencial        BOOLEAN NOT NULL,
  fecha_calculo       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 3. Datos iniciales de catálogos
-- ---------------------------------------------------------------------------
INSERT INTO crm.tipo_cliente (codigo, nombre) VALUES
  ('persona', 'Persona'),
  ('empresa', 'Empresa')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.categoria_interaccion (codigo, nombre, familia) VALUES
  ('automatica', 'Interacción automática (Familia A)', 'A'),
  ('operada', 'Interacción operada por el CRM (Familia B)', 'B')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.tipo_interaccion (id_categoria, codigo, nombre)
SELECT c.id_categoria, v.codigo, v.nombre
FROM (VALUES
  ('automatica'::text, 'pedido_creado'::text, 'Pedido creado'::text),
  ('automatica', 'entrega', 'Pedido entregado'),
  ('automatica', 'entrega_fallida', 'Entrega fallida'),
  ('automatica', 'carrito_abandonado', 'Carrito abandonado'),
  ('automatica', 'pago_pendiente', 'Pago pendiente'),
  ('automatica', 'pedido_cancelado', 'Pedido cancelado'),
  ('automatica', 'reclamo_creado', 'Reclamo creado'),
  ('automatica', 'reclamo_cerrado', 'Reclamo cerrado'),
  ('automatica', 'encuesta_recepcion', 'Encuesta de recepción'),
  ('operada', 'llamada', 'Llamada'),
  ('operada', 'whatsapp', 'WhatsApp'),
  ('operada', 'email', 'Correo electrónico'),
  ('operada', 'visita', 'Visita'),
  ('operada', 'otro', 'Otro contacto')
) AS v(categoria, codigo, nombre)
JOIN crm.categoria_interaccion c ON c.codigo = v.categoria
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.canal (codigo, nombre) VALUES
  ('sistema', 'Sistema'),
  ('portal', 'Portal del cliente'),
  ('whatsapp', 'WhatsApp'),
  ('whatsapp_2', 'WhatsApp 2'),
  ('email', 'Correo electrónico'),
  ('llamada', 'Llamada'),
  ('presencial', 'Presencial')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.resultado (codigo, nombre) VALUES
  ('contactado', 'Contactado'),
  ('no_contactado', 'No contactado'),
  ('interesado', 'Interesado'),
  ('no_interesado', 'No interesado'),
  ('sin_respuesta', 'Sin respuesta'),
  ('me_llego_bien', 'Me llegó bien'),
  ('no_me_llego_bien', 'No me llegó bien'),
  ('derivado_postventa', 'Derivado a Postventa'),
  ('reclamo_registrado', 'Reclamo registrado'),
  ('resuelto', 'Resuelto')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.accion (codigo, nombre, plazo_dias, prioridad) VALUES
  ('enviar_encuesta', 'Enviar encuesta de recepción', 1, 'media'),
  ('llamar', 'Llamar al cliente', 2, 'media'),
  ('enviar_whatsapp', 'Enviar WhatsApp', 1, 'baja'),
  ('enviar_email', 'Enviar correo electrónico', 2, 'media'),
  ('verificar_despacho', 'Verificar despacho con Logística', 1, 'alta'),
  ('derivar_postventa', 'Derivar a Postventa', 1, 'alta'),
  ('registrar_reclamo', 'Registrar reclamo', 1, 'alta'),
  ('cerrar_caso', 'Cerrar caso', 7, 'baja')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.estado_seguimiento (codigo, nombre, es_terminal) VALUES
  ('pendiente', 'Pendiente', FALSE),
  ('en_proceso', 'En proceso', FALSE),
  ('completado', 'Completado', TRUE),
  ('cancelado', 'Cancelado', TRUE),
  ('vencido', 'Vencido', FALSE),
  ('escalado', 'Escalado', FALSE)
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO crm.regla_seguimiento
  (id_tipo, id_resultado, id_accion, id_estado, plazo_dias, prioridad, perfil_empleado, orden)
SELECT t.id_tipo, r.id_resultado, a.id_accion, e.id_estado,
       v.plazo_dias, v.prioridad, v.perfil_empleado, v.orden
FROM (VALUES
  ('entrega'::text, NULL::text, 'enviar_encuesta'::text, 1::int, 'media'::text, 'externo'::text, 0::int),
  ('encuesta_recepcion', 'sin_respuesta', 'llamar', 2, 'media', 'interno', 0),
  ('encuesta_recepcion', 'no_me_llego_bien', 'derivar_postventa', 1, 'alta', 'interno', 0),
  ('encuesta_recepcion', 'me_llego_bien', 'cerrar_caso', 1, 'baja', 'externo', 0),
  ('entrega_fallida', NULL, 'verificar_despacho', 1, 'alta', 'externo', 0),
  ('carrito_abandonado', NULL, 'enviar_whatsapp', 1, 'baja', 'externo', 0),
  ('pago_pendiente', NULL, 'enviar_email', 2, 'media', 'externo', 0),
  ('pedido_cancelado', NULL, 'llamar', 3, 'media', 'interno', 0),
  ('reclamo_cerrado', NULL, 'llamar', 7, 'baja', 'interno', 0),
  ('llamada', 'no_contactado', 'enviar_email', 2, 'media', 'interno', 0)
) AS v(tipo, resultado, accion, plazo_dias, prioridad, perfil_empleado, orden)
JOIN crm.tipo_interaccion t ON t.codigo = v.tipo
JOIN crm.accion a ON a.codigo = v.accion
JOIN crm.estado_seguimiento e ON e.codigo = 'pendiente'
LEFT JOIN crm.resultado r ON r.codigo = v.resultado
WHERE NOT EXISTS (
  SELECT 1 FROM crm.regla_seguimiento rs
  WHERE rs.id_tipo = t.id_tipo
    AND rs.id_resultado IS NOT DISTINCT FROM r.id_resultado
    AND rs.id_accion = a.id_accion
);

INSERT INTO crm.parametro (clave, valor, descripcion, modo) VALUES
  ('peso_poder_adquisitivo', 0.35, 'Peso del poder adquisitivo', 'FIJO'),
  ('peso_satisfaccion', 0.30, 'Peso de la satisfacción', 'FIJO'),
  ('peso_calificacion_satisfaccion', 0.50, 'Peso de las reseñas dentro de la satisfacción', 'FIJO'),
  ('peso_frecuencia', 0.20, 'Peso de la frecuencia', 'FIJO'),
  ('peso_volumen', 0.15, 'Peso del volumen', 'FIJO'),
  ('vigencia_activo', 1.00, 'Multiplicador W_vig para cliente activo', 'FIJO'),
  ('vigencia_nuevo', 0.80, 'Multiplicador W_vig para cliente nuevo', 'FIJO'),
  ('vigencia_inactivo', 0.40, 'Multiplicador W_vig para cliente inactivo', 'FIJO'),
  ('vigencia_sin_compras', 0.00, 'Multiplicador W_vig sin compras', 'FIJO'),
  ('dias_cliente_nuevo', 30, 'Días desde la primera compra para considerar nuevo', 'FIJO'),
  ('dias_umbral_inactividad', 90, 'Días desde la última compra para considerar inactivo', 'FIJO'),
  ('min_ordenes_recurrente', 2, 'Órdenes mínimas para ser cliente recurrente', 'FIJO'),
  ('umbral_ticket_bajo', 20000, 'Umbral bajo de ticket', 'PERCENTIL'),
  ('umbral_ticket_alto', 50000, 'Umbral alto de ticket', 'PERCENTIL'),
  ('umbral_volumen_bajo', 2, 'Umbral bajo de unidades por pedido', 'PERCENTIL'),
  ('umbral_volumen_alto', 5, 'Umbral alto de unidades por pedido', 'PERCENTIL'),
  ('umbral_frecuencia_baja', 1, 'Umbral bajo de pedidos por mes', 'PERCENTIL'),
  ('umbral_frecuencia_alta', 2, 'Umbral alto de pedidos por mes', 'PERCENTIL'),
  ('max_reclamos_muy_satisfecho', 0, 'Máximo de reclamos para muy satisfecho', 'FIJO'),
  ('max_horas_resolucion_satisfecho', 24, 'Máximo de horas de resolución para muy satisfecho', 'FIJO'),
  ('max_tasa_atraso_satisfecho', 0.05, 'Máxima tasa de atraso para muy satisfecho', 'FIJO'),
  ('umbral_potencial_medio', 55.00, 'Índice mínimo para tramo medio', 'FIJO'),
  ('umbral_potencial_alto', 80.00, 'Índice mínimo para tramo alto', 'FIJO'),
  ('bloqueo_insatisfecho', 1, 'Un cliente insatisfecho no es potencial', 'FIJO')
ON CONFLICT (clave) DO UPDATE SET
  valor = EXCLUDED.valor,
  descripcion = EXCLUDED.descripcion,
  modo = EXCLUDED.modo;

-- Perfiles existentes: internos por defecto.
INSERT INTO crm.empleado_perfil (id_empleado, tipo)
SELECT DISTINCT i.id_empleado, 'interno'
  FROM crm.interaccion_crm i
ON CONFLICT (id_empleado) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4. Compatibilidad con tablas antiguas (ALTER + backfill)
-- ---------------------------------------------------------------------------
ALTER TABLE crm.interaccion_crm
  ADD COLUMN IF NOT EXISTS id_canal INTEGER REFERENCES crm.canal (id_canal),
  ADD COLUMN IF NOT EXISTS id_tipo INTEGER REFERENCES crm.tipo_interaccion (id_tipo),
  ADD COLUMN IF NOT EXISTS id_resultado INTEGER REFERENCES crm.resultado (id_resultado),
  ADD COLUMN IF NOT EXISTS origen_tipo TEXT
    CHECK (origen_tipo IN ('pedido', 'reclamo', 'guia')),
  ADD COLUMN IF NOT EXISTS origen_id TEXT;

ALTER TABLE crm.seguimiento_crm
  ADD COLUMN IF NOT EXISTS id_estado INTEGER REFERENCES crm.estado_seguimiento (id_estado),
  ADD COLUMN IF NOT EXISTS id_resultado INTEGER REFERENCES crm.resultado (id_resultado),
  ADD COLUMN IF NOT EXISTS id_accion INTEGER REFERENCES crm.accion (id_accion),
  ADD COLUMN IF NOT EXISTS detalle_accion TEXT,
  ADD COLUMN IF NOT EXISTS prioridad TEXT DEFAULT 'media'
    CHECK (prioridad IN ('baja', 'media', 'alta')),
  ADD COLUMN IF NOT EXISTS fecha_vencimiento DATE,
  ADD COLUMN IF NOT EXISTS id_empleado_asignado INTEGER,
  ADD COLUMN IF NOT EXISTS intentos INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS id_interaccion_origen INTEGER
    REFERENCES crm.interaccion_crm (id_interaccion);

ALTER TABLE crm.historial_cliente
  ADD COLUMN IF NOT EXISTS origen TEXT
    CHECK (origen IN ('CRM', 'E-Commerce', 'Postventa', 'Logística')),
  ADD COLUMN IF NOT EXISTS origen_id TEXT;

-- Migración legacy de canal/estado: solo si las columnas antiguas existen.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'crm' AND table_name = 'interaccion_crm'
       AND column_name = 'canal'
  ) THEN
    INSERT INTO crm.canal (codigo, nombre)
    SELECT DISTINCT
           regexp_replace(lower(btrim(canal)), '[^a-z0-9]+', '_', 'g'),
           btrim(canal)
      FROM crm.interaccion_crm
     WHERE canal IS NOT NULL AND btrim(canal) <> ''
    ON CONFLICT (codigo) DO NOTHING;

    UPDATE crm.interaccion_crm i
       SET id_canal = c.id_canal
      FROM crm.canal c
     WHERE i.id_canal IS NULL
       AND c.codigo = regexp_replace(lower(btrim(i.canal)), '[^a-z0-9]+', '_', 'g');

    UPDATE crm.interaccion_crm i
       SET id_tipo = t.id_tipo
      FROM crm.tipo_interaccion t
     WHERE i.id_tipo IS NULL
       AND t.codigo = CASE regexp_replace(lower(btrim(i.canal)), '[^a-z0-9]+', '_', 'g')
         WHEN 'whatsapp' THEN 'whatsapp'
         WHEN 'whatsapp_2' THEN 'whatsapp'
         WHEN 'email' THEN 'email'
         ELSE 'otro'
       END;

    UPDATE crm.interaccion_crm i
       SET id_resultado = r.id_resultado
      FROM crm.resultado r
     WHERE i.id_resultado IS NULL AND r.codigo = 'contactado';
  END IF;
END $$;

ALTER TABLE crm.interaccion_crm DROP COLUMN IF EXISTS canal;
ALTER TABLE crm.interaccion_crm ALTER COLUMN id_canal SET NOT NULL;
ALTER TABLE crm.interaccion_crm ALTER COLUMN id_tipo SET NOT NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'crm' AND table_name = 'seguimiento_crm'
       AND column_name = 'estado'
  ) THEN
    UPDATE crm.seguimiento_crm s
       SET id_estado = e.id_estado
      FROM crm.estado_seguimiento e
     WHERE s.id_estado IS NULL
       AND e.codigo = CASE lower(btrim(s.estado))
         WHEN 'pendiente' THEN 'pendiente'
         WHEN 'en_proceso' THEN 'en_proceso'
         WHEN 'completado' THEN 'completado'
         WHEN 'cancelado' THEN 'cancelado'
         ELSE 'pendiente'
       END;
  END IF;
END $$;

ALTER TABLE crm.seguimiento_crm DROP COLUMN IF EXISTS estado;
ALTER TABLE crm.seguimiento_crm ALTER COLUMN id_estado SET NOT NULL;
ALTER TABLE crm.seguimiento_crm ALTER COLUMN prioridad SET NOT NULL;

-- Historial de estados: estado actual de cada seguimiento existente.
INSERT INTO crm.seguimiento_estado_hist
  (id_seguimiento, id_estado_anterior, id_estado_nuevo, responsable)
SELECT s.id_seguimiento_crm, NULL, s.id_estado, 'migracion'
  FROM crm.seguimiento_crm s
 WHERE NOT EXISTS (
   SELECT 1 FROM crm.seguimiento_estado_hist h
   WHERE h.id_seguimiento = s.id_seguimiento_crm
 );

-- Backfill del origen del historial.
UPDATE crm.historial_cliente
   SET origen = CASE
     WHEN tipo_evento LIKE 'interaccion_entrega%' THEN 'Logística'
     WHEN tipo_evento LIKE 'interaccion_pedido%'
       OR tipo_evento LIKE 'interaccion_carrito%'
       OR tipo_evento LIKE 'interaccion_pago%' THEN 'E-Commerce'
     WHEN tipo_evento LIKE 'interaccion_reclamo%' THEN 'Postventa'
     ELSE 'CRM'
   END
 WHERE origen IS NULL;

UPDATE crm.historial_cliente
   SET origen_id = substring(descripcion from '#([0-9]+)')
 WHERE origen_id IS NULL
   AND tipo_evento LIKE 'interaccion_%';

-- Clientes: tipo y fecha de registro (solo si master.cliente existe).
DO $$
DECLARE
  id_persona INTEGER;
BEGIN
  SELECT id_tipo_cliente INTO id_persona
    FROM crm.tipo_cliente WHERE codigo = 'persona';

  IF to_regclass('master.cliente') IS NOT NULL THEN
    -- master.cliente suele ser de otro rol; si no hay permiso, se omite y se
    -- aplica después con 20261213_squash_master_cliente.sql.
    BEGIN
      EXECUTE 'ALTER TABLE master.cliente ADD COLUMN IF NOT EXISTS id_tipo_cliente INTEGER';
      EXECUTE 'ALTER TABLE master.cliente ADD COLUMN IF NOT EXISTS fecha_registro DATE';
      EXECUTE format(
        'UPDATE master.cliente SET id_tipo_cliente = %s WHERE id_tipo_cliente IS NULL',
        id_persona
      );
      EXECUTE format(
        'ALTER TABLE master.cliente ALTER COLUMN id_tipo_cliente SET DEFAULT %s',
        id_persona
      );
      EXECUTE 'ALTER TABLE master.cliente ALTER COLUMN fecha_registro SET DEFAULT CURRENT_DATE';

      IF to_regclass('ecommerce_ventas.ecom_pedido') IS NOT NULL THEN
        EXECUTE 'UPDATE master.cliente c
                    SET fecha_registro = p.primera
                   FROM (
                     SELECT id_cliente, MIN(fecha_pedido) AS primera
                       FROM ecommerce_ventas.ecom_pedido
                      GROUP BY id_cliente
                   ) p
                  WHERE p.id_cliente = c.id_cliente
                    AND c.fecha_registro IS NULL';
      END IF;

      EXECUTE 'UPDATE master.cliente SET fecha_registro = CURRENT_DATE WHERE fecha_registro IS NULL';
      EXECUTE 'ALTER TABLE master.cliente ALTER COLUMN id_tipo_cliente SET NOT NULL';
      EXECUTE 'ALTER TABLE master.cliente ALTER COLUMN fecha_registro SET NOT NULL';

      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_cliente_tipo_cliente'
      ) THEN
        EXECUTE 'ALTER TABLE master.cliente
                   ADD CONSTRAINT fk_cliente_tipo_cliente
                   FOREIGN KEY (id_tipo_cliente)
                   REFERENCES crm.tipo_cliente (id_tipo_cliente)';
      END IF;
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'Sin permiso sobre master.cliente: ejecutar 20261213_squash_master_cliente.sql como su dueño';
    END;
  ELSE
    RAISE NOTICE 'master.cliente no existe: se omite el tipo de cliente';
  END IF;
END $$;

-- Migración legacy de la credencial de cliente (id_cliente -> email).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'crm' AND table_name = 'cliente_credencial'
       AND column_name = 'id_cliente'
  ) THEN
    EXECUTE 'ALTER TABLE crm.cliente_credencial ADD COLUMN IF NOT EXISTS email TEXT';

    IF to_regclass('master.cliente') IS NOT NULL THEN
      EXECUTE 'UPDATE crm.cliente_credencial c
                  SET email = lower(btrim(m.correo))
                 FROM master.cliente m
                WHERE m.id_cliente = c.id_cliente
                  AND (c.email IS NULL OR btrim(c.email) = '''')';
    END IF;

    EXECUTE 'ALTER TABLE crm.cliente_credencial ALTER COLUMN email SET NOT NULL';
    EXECUTE 'ALTER TABLE crm.cliente_credencial DROP CONSTRAINT IF EXISTS cliente_credencial_pkey';
    EXECUTE 'ALTER TABLE crm.cliente_credencial ADD PRIMARY KEY (email)';
    EXECUTE 'ALTER TABLE crm.cliente_credencial DROP COLUMN IF EXISTS id_cliente';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 5. Índices
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_tipo_categoria
  ON crm.tipo_interaccion (id_categoria);
CREATE INDEX IF NOT EXISTS idx_regla_tipo_resultado
  ON crm.regla_seguimiento (id_tipo, id_resultado);
CREATE INDEX IF NOT EXISTS idx_interaccion_cliente
  ON crm.interaccion_crm (id_cliente);
CREATE INDEX IF NOT EXISTS idx_interaccion_empleado
  ON crm.interaccion_crm (id_empleado);
CREATE INDEX IF NOT EXISTS idx_interaccion_canal
  ON crm.interaccion_crm (id_canal);
CREATE INDEX IF NOT EXISTS idx_interaccion_tipo
  ON crm.interaccion_crm (id_tipo);
CREATE INDEX IF NOT EXISTS idx_seguimiento_interaccion
  ON crm.seguimiento_crm (id_interaccion);
CREATE INDEX IF NOT EXISTS idx_seguimiento_estado
  ON crm.seguimiento_crm (id_estado);
CREATE INDEX IF NOT EXISTS idx_seguimiento_accion
  ON crm.seguimiento_crm (id_accion);
CREATE INDEX IF NOT EXISTS idx_seguimiento_resultado
  ON crm.seguimiento_crm (id_resultado);
CREATE INDEX IF NOT EXISTS idx_seguimiento_hist
  ON crm.seguimiento_estado_hist (id_seguimiento, fecha);
CREATE INDEX IF NOT EXISTS idx_historial_cliente
  ON crm.historial_cliente (id_cliente);
CREATE INDEX IF NOT EXISTS idx_historial_origen
  ON crm.historial_cliente (id_cliente, origen, origen_id);
CREATE INDEX IF NOT EXISTS idx_encuesta_cliente
  ON crm.encuesta_recepcion (id_cliente, estado);
CREATE INDEX IF NOT EXISTS idx_user_review_cliente
  ON crm.user_review (id_cliente);
CREATE INDEX IF NOT EXISTS idx_segmento_tramo
  ON crm.cliente_segmento (tramo, indice_potencial DESC);

COMMIT;
