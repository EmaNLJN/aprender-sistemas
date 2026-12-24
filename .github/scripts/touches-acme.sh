#!/bin/sh
# The ACME check takes about 11 minutes and only reads the web image and its own files.
set -eu

touches=false
while IFS= read -r path || [ -n "$path" ]; do
  case "$path" in
    docker/nginx/* | frontend/Dockerfile) touches=true ;;
    docker/compose.acme-test.yaml | backend/api/scripts/acme-check.sh) touches=true ;;
    .github/workflows/ci.yml | .github/scripts/touches-acme.sh) touches=true ;;
  esac
done

echo "$touches"
