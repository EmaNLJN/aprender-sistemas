#!/bin/sh
# Never `docker compose down -v`: it removes every volume of the project, the one of the real database included.
set -eu
cd "$(dirname "$0")/../../.."
project=$(docker compose config | sed -n 's/^name: //p')
if [ -z "$project" ]; then
  echo "FALLO: no se pudo resolver el proyecto de Compose; no se borró nada" >&2
  exit 1
fi
docker compose --profile stats-bench rm --stop --force bench mysql-bench
volume=$(docker volume ls --quiet \
  --filter "label=com.docker.compose.project=$project" \
  --filter label=com.docker.compose.volume=mysql-bench-data)
if [ -n "$volume" ]; then
  docker volume rm "$volume"
fi
network=$(docker network ls --format '{{.Name}}' \
  --filter "label=com.docker.compose.project=$project" \
  --filter label=com.docker.compose.network=bench)
if [ -n "$network" ]; then
  docker network rm "$network"
fi
