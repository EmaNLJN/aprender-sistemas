#!/bin/sh
# FR-034: php is replaced only after migrate succeeds with the new image. A plain
# `docker compose up --build` stops the old php while recreating it, before it waits for migrate.
# Each step names its dependencies instead of relying on `run` to wait for them.
set -eu
docker compose build
docker compose up -d --wait mysql
docker compose run --rm --no-deps grants-users
docker compose run --rm --no-deps migrate
docker compose --profile ops run --rm --no-deps db-grants
docker compose up -d --wait --no-deps mysql grants php taller scheduler executor worker-runs worker-mail
# The user taller of older volumes: db-grants drops it once no session of it is left.
legacy=$(docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -Nse "SELECT COUNT(*) FROM mysql.user WHERE user = \"taller\""')
[ "$legacy" = 0 ] || docker compose --profile ops run --rm --no-deps db-grants
