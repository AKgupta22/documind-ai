#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

usage() {
  cat <<'EOF'
Usage: ./start.sh [target] [service] [--build]

With no target, starts Postgres + API + web.

Targets:
  backend           Postgres + API, then apply migrations
  frontend          Web only (expects an API at NEXT_PUBLIC_API_URL)
  db                Postgres only
  migrate           Apply Prisma migrations
  stop              Stop and remove the containers (keeps the DB volume)
  restart [svc]     Restart all services, or one named service
  logs [svc]        Follow logs for all services, or one named service
  status            Show container status

Options:
  --build           Rebuild the API and web images before starting
  -h, --help        Show this help
EOF
}

build=0
args=()
for arg in "$@"; do
  case "$arg" in
    --build) build=1 ;;
    -h|--help) usage; exit 0 ;;
    *) args+=("$arg") ;;
  esac
done

target="${args[0]:-all}"
service="${args[1]:-}"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed. See https://docs.docker.com/get-docker/"
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose v2 is required (the 'docker compose' subcommand)."
  exit 1
fi

if [ ! -f .env ]; then
  echo "Missing .env. Run ./install.sh first."
  exit 1
fi

build_images() {
  echo "Building API and web images"
  docker compose build api web
}

ensure_db() {
  docker compose up -d --wait postgres
}

apply_migrations() {
  echo "Applying database migrations"
  docker compose run --rm --no-deps api pnpm prisma:deploy
}

case "$target" in
  all)
    if [ "$build" -eq 1 ]; then build_images; fi
    ensure_db
    apply_migrations
    docker compose up -d --wait
    echo
    echo "Web:    http://localhost:3000"
    echo "API:    http://localhost:3001/api/v1"
    echo "Health: http://localhost:3001/api/v1/health"
    ;;
  backend)
    if [ "$build" -eq 1 ]; then build_images; fi
    ensure_db
    apply_migrations
    docker compose up -d --wait postgres api
    echo
    echo "API:    http://localhost:3001/api/v1"
    echo "Health: http://localhost:3001/api/v1/health"
    ;;
  frontend|web)
    if [ "$build" -eq 1 ]; then build_images; fi
    docker compose up -d --no-deps web
    echo
    echo "Web: http://localhost:3000"
    echo "This target runs the web container only; API calls need a running API."
    ;;
  db|postgres)
    ensure_db
    port="$(grep -E '^POSTGRES_PORT=' .env | cut -d= -f2 | head -1 || true)"
    echo "PostgreSQL is ready on port ${port:-5432}"
    ;;
  migrate)
    ensure_db
    apply_migrations
    ;;
  stop|down)
    docker compose down
    ;;
  restart)
    if [ -n "$service" ]; then
      docker compose restart "$service"
    else
      docker compose restart
    fi
    ;;
  logs)
    if [ -n "$service" ]; then
      docker compose logs -f "$service"
    else
      docker compose logs -f
    fi
    ;;
  status|ps)
    docker compose ps
    ;;
  *)
    usage
    exit 1
    ;;
esac
