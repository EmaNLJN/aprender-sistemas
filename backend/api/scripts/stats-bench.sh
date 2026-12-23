#!/bin/sh
set -eu
cd "$(dirname "$0")/../../.."

bench() {
  docker compose --profile stats-bench "$@"
}

bench up -d --wait mysql-bench
bench run --rm --build bench migrate --force
bench run --rm bench content:import
bench run --rm bench stats:synthesize "$@"
bench restart mysql-bench
bench up -d --wait mysql-bench
bench run --rm bench stats:measure
echo "Para borrar la base de la medición y su volumen (la base real no se toca): sh backend/api/scripts/stats-bench-down.sh"
