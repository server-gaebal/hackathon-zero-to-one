#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

require_command() {
  local command_name="$1"
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "Required command not found: $command_name" >&2
    exit 1
  fi
}

echo '1. Checking prerequisites'
require_command git
require_command node
require_command npm

node_version="$(node --version)"
node_version="${node_version#v}"
node_supported=false

if [[ "$node_version" =~ ^([0-9]+)\.([0-9]+)\.([0-9]+)$ ]]; then
  node_major="${BASH_REMATCH[1]}"
  node_minor="${BASH_REMATCH[2]}"

  if ((10#$node_major == 20 && 10#$node_minor >= 19)) || \
    ((10#$node_major == 22 && 10#$node_minor >= 13)) || \
    ((10#$node_major >= 24)); then
    node_supported=true
  fi
fi

if [[ "$node_supported" != true ]]; then
  echo 'Node.js ^20.19.0 || ^22.13.0 || >=24.0.0 is required.' >&2
  exit 1
fi

cd "$PROJECT_ROOT"

if [[ -f package-lock.json ]]; then
  echo '2. Installing dependencies'
  npm ci
fi

echo '3. Preparing local environment'
if [[ ! -f .env.local && -f .env.example ]]; then
  cp .env.example .env.local
  chmod 600 .env.local
fi

echo '4. Synchronizing design skills'
./scripts/install-design-skills.sh

echo '5. Running tests'
npm test

echo '6. Running lint'
npm run lint

echo '7. Building production bundle'
npm run build

echo
echo 'Next commands:'
echo 'npm run dev'
echo './scripts/connect-supabase.sh'
echo './scripts/configure-pages.sh'
