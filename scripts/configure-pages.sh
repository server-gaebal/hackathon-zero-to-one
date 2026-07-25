#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$PROJECT_ROOT/.env.local"

cd "$PROJECT_ROOT"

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

gh auth status --active --hostname github.com >/dev/null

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

pages_response=''
if pages_response="$(gh api --include -X GET "repos/$repository/pages" 2>&1)"; then
  pages_method='PUT'
else
  pages_status="$(
    printf '%s\n' "$pages_response" |
      awk '$1 ~ /^HTTP\/[0-9.]+$/ && $2 ~ /^[0-9][0-9][0-9]$/ { status = $2 } END { print status }'
  )"

  if [[ "$pages_status" != '404' ]]; then
    echo 'Unable to read the GitHub Pages configuration.' >&2
    exit 1
  fi

  pages_method='POST'
fi

if [[ "$preview" == false ]]; then
  gh variable set VITE_SUPABASE_URL --body "$supabase_url" --repo "$repository"
  gh variable set VITE_SUPABASE_PUBLISHABLE_KEY --body "$publishable_key" --repo "$repository"
fi

gh api -X "$pages_method" "repos/$repository/pages" -f build_type=workflow >/dev/null

echo 'GitHub Pages is configured for workflow builds.'
