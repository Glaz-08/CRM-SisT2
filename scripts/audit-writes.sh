#!/usr/bin/env bash
# Tarea 4.3: el CRM solo debe escribir en crm.* y master.cliente.
set -euo pipefail
cd "$(dirname "$0")/.."

violaciones="$(
  # database/init/03_* y 04_* son stubs/datos de la base local desechable.
  grep -RniE '(INSERT INTO|UPDATE|DELETE FROM|MERGE INTO|ALTER TABLE|CREATE TABLE|DROP TABLE|TRUNCATE)[[:space:]]+("?[a-zA-Z_]+"?)\.' \
    backend/src database/migrations \
    | grep -viE '("?crm"?|"?master"?)\.' || true
)"

if [ -n "$violaciones" ]; then
  echo "ERROR: escrituras fuera de crm/master:"
  echo "$violaciones"
  exit 1
fi

echo "OK: el CRM solo escribe en crm.* y master.cliente"
