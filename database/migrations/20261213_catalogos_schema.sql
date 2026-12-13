-- Tarea 1B.1: catálogos de tipificación del CRM.
-- Solo se crean tablas en crm; las FK apuntan a tablas del propio esquema.
BEGIN;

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

CREATE INDEX IF NOT EXISTS idx_tipo_categoria ON crm.tipo_interaccion (id_categoria);
CREATE INDEX IF NOT EXISTS idx_regla_tipo_resultado
  ON crm.regla_seguimiento (id_tipo, id_resultado);

COMMIT;
