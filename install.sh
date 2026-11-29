#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

build_images=1
install_dev=0

usage() {
  cat <<'EOF'
Usage: ./install.sh [options]

Checks Docker, creates .env, and builds the API and web images.

Options:
  --no-build   Skip building the Docker images
  --dev        Also install Node dependencies with pnpm
  -h, --help   Show this help
EOF
}

for arg in "$@"; do
  case "$arg" in
    --no-build) build_images=0 ;;
    --dev) install_dev=1 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $arg"; usage; exit 1 ;;
  esac
done

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed. See https://docs.docker.com/get-docker/"
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose v2 is required (the 'docker compose' subcommand)."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Docker is installed but the daemon is not running. Start Docker and retry."
  exit 1
fi

if [ ! -f .env ]; then
  cp .env.example .env
  chmod 600 .env
  echo "Created .env from .env.example"
fi

generate_secret() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex 32
    return
  fi
  if command -v od >/dev/null 2>&1; then
    head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n'
    return
  fi
  echo "Cannot generate JWT_SALT. Install openssl and retry."
  exit 1
}

ensure_env() {
  local key="$1"
  local value="$2"

  if grep -qE "^[[:space:]]*${key}=.+" .env; then
    return
  fi

  if grep -qE "^[[:space:]]*${key}=" .env; then
    sed -i "s|^[[:space:]]*${key}=.*|${key}=${value}|" .env
    return
  fi

  printf '%s=%s\n' "$key" "$value" >> .env
}

if ! grep -qE '^[[:space:]]*JWT_SALT=.+' .env; then
  ensure_env JWT_SALT "$(generate_secret)"
fi

ensure_env WEB_ORIGIN "http://localhost:3000"
ensure_env NEXT_PUBLIC_API_URL "http://localhost:3001/api/v1"
ensure_env COOKIE_SECURE "false"

echo "Pulling PostgreSQL image"
docker compose pull postgres

if [ "$build_images" -eq 1 ]; then
  echo "Building API and web images"
  docker compose build api web
fi

if [ "$install_dev" -eq 1 ]; then
  if ! command -v node >/dev/null 2>&1; then
    echo "Node.js is not installed; required for --dev."
    exit 1
  fi
  if ! command -v pnpm >/dev/null 2>&1; then
    echo "pnpm is not installed. Run: npm install -g pnpm@12.11.2"
    exit 1
  fi
  pnpm install --frozen-lockfile
fi

echo
echo "Install complete."
echo "Start everything:  ./start.sh"
echo "Start backend:     ./start.sh backend"
echo "Start frontend:    ./start.sh frontend"
