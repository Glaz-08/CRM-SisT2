#!/usr/bin/env bash
# Base local desechable para probar migraciones sin tocar la base compartida.
set -euo pipefail

NAME="${CRM_LOCAL_DB_NAME:-crm-local-db}"
PORT="${CRM_LOCAL_DB_PORT:-55433}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

SQL_FILES=(
  database/init/00_master_stub.sql
  database/init/01_schema.sql
  database/migrations/20261213_empleado_perfil.sql
  database/migrations/20261213_catalogos_schema.sql
  database/migrations/20261213_catalogos_seed.sql
  database/migrations/20261213_interacciones_tipificadas.sql
  database/migrations/20261213_clientes_tipo.sql
  database/migrations/20261213_seguimiento_resultado.sql
  database/migrations/20261213_encuesta_recepcion.sql
  database/migrations/20261213_historial_origen.sql
  database/migrations/20261213_segmentacion.sql
  database/migrations/20261213_parametros_potencial.sql
  database/migrations/20261214_interaccion_estado_asignacion.sql
  database/migrations/20261214_tipificacion_comercial.sql
  database/migrations/20261214_cliente_ciclo_vida.sql
  database/init/03_external_stubs.sql
  database/init/02_demo_data.sql
  database/init/04_demo_full.sql
)

docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" \
  -e POSTGRES_PASSWORD=test -e POSTGRES_DB=crm_local \
  -p "$PORT:5432" postgres:16-alpine >/dev/null

ready=false
for _ in $(seq 1 30); do
  if docker exec "$NAME" psql -U postgres -d crm_local -c 'SELECT 1' >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 1
done
if [ "$ready" != true ]; then
  echo "Postgres local no arrancó; revisa: docker logs $NAME" >&2
  exit 1
fi

for file in "${SQL_FILES[@]}"; do
  base="$(basename "$file")"
  docker cp "$ROOT/$file" "$NAME:/tmp/$base" >/dev/null
  docker exec "$NAME" psql -v ON_ERROR_STOP=1 -q -U postgres -d crm_local -f "/tmp/$base"
  echo "OK $file"
done

echo "CRM local listo en postgres://postgres:test@localhost:$PORT/crm_local"
echo "Para borrarlo: docker rm -f $NAME"
