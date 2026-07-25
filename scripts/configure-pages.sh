#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$PROJECT_ROOT/.env.local"

usage() {
  echo 'Usage: ./scripts/configure-pages.sh [--preview]' >&2
}

read_public_env_value() {
  local key="$1"
  local value

  value="$(awk -v key="$key" 'index($0, key "=") == 1 { value = substr($0, length(key) + 2) } END { print value }' "$ENV_FILE")"

  if [[ -z "$value" ]]; then
    echo "Missing $key in .env.local" >&2
    exit 1
  fi

  printf '%s' "$value"
}

validate_public_supabase_values() {
  local supabase_url="$1"
  local publishable_key="$2"

  if [[ ! "$supabase_url" =~ ^https://[a-z0-9-]+\.supabase\.co/?$ ]]; then
    echo 'VITE_SUPABASE_URL must be an https Supabase project URL.' >&2
    exit 1
  fi

  if [[ ! "$publishable_key" =~ ^sb_publishable_.+ ]]; then
    echo 'VITE_SUPABASE_PUBLISHABLE_KEY must be a browser-safe publishable key.' >&2
    exit 1
  fi
}

preview=false

if [[ $# -gt 1 ]] || [[ $# -eq 1 && "$1" != '--preview' ]]; then
  usage
  exit 1
fi

if [[ $# -eq 1 ]]; then
  preview=true
fi

if ! command -v gh >/dev/null 2>&1; then
  echo 'Required command not found: gh' >&2
  exit 1
fi

gh auth status >/dev/null

if [[ "$preview" == false ]]; then
  if [[ ! -f "$ENV_FILE" ]]; then
    echo 'Missing .env.local. Run ./scripts/connect-supabase.sh first, or use --preview.' >&2
    exit 1
  fi

  supabase_url="$(read_public_env_value 'VITE_SUPABASE_URL')"
  publishable_key="$(read_public_env_value 'VITE_SUPABASE_PUBLISHABLE_KEY')"
  validate_public_supabase_values "$supabase_url" "$publishable_key"
fi

repository="$(gh repo view --json nameWithOwner --jq '.nameWithOwner')"

if [[ "$preview" == false ]]; then
  gh variable set VITE_SUPABASE_URL --body "$supabase_url" --repo "$repository"
  gh variable set VITE_SUPABASE_PUBLISHABLE_KEY --body "$publishable_key" --repo "$repository"
fi

if gh api -X GET "repos/$repository/pages" >/dev/null 2>&1; then
  gh api -X PUT "repos/$repository/pages" -f build_type=workflow >/dev/null
else
  gh api -X POST "repos/$repository/pages" -f build_type=workflow >/dev/null
fi

echo 'GitHub Pages is configured for workflow builds.'
