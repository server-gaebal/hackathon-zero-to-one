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
IFS='.' read -r node_major node_minor _ <<< "$node_version"

if [[ -z "$node_major" || -z "$node_minor" ]] || ((10#$node_major < 20)) || \
  ((10#$node_major == 20 && 10#$node_minor < 19)); then
  echo 'Node.js 20.19.0 or newer is required.' >&2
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
