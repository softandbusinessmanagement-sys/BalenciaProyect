#!/usr/bin/env sh
# Arranca Balancia sin Docker: API Spring Boot (H2 en memoria) + frontend Vite.
# Uso: ./dev.sh
set -eu
ROOT="$(cd "$(dirname "$0")" && pwd)"

cleanup() {
  # evita reentrar en el trap al terminar todo el grupo de procesos
  trap - EXIT INT TERM
  kill 0 2>/dev/null || true
}
trap cleanup EXIT INT TERM

(cd "$ROOT/backend" && ./mvnw -q spring-boot:run) &
(cd "$ROOT/frontend" && npm run dev) &
wait
