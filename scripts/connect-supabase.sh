#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repository_root="$(cd "$script_dir/.." && pwd)"
supabase_cli="$repository_root/node_modules/.bin/supabase"
project_ref=""
publishable_key=""

usage() {
  printf '%s\n' 'Usage: ./scripts/connect-supabase.sh --project-ref <20 lowercase alphanumeric chars> --publishable-key <sb_publishable_...>' >&2
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --project-ref)
      [[ $# -ge 2 ]] || { usage; exit 1; }
      project_ref="$2"
      shift 2
      ;;
    --publishable-key)
      [[ $# -ge 2 ]] || { usage; exit 1; }
      publishable_key="$2"
      shift 2
      ;;
    *)
      usage
      exit 1
      ;;
  esac
done

if [[ -z "$project_ref" && -t 0 ]]; then
  read -r -p 'Supabase project ref: ' project_ref
fi

if [[ -z "$publishable_key" && -t 0 ]]; then
  read -r -s -p 'Supabase publishable key: ' publishable_key
  printf '\n'
fi

if [[ ! "$project_ref" =~ ^[a-z0-9]{20}$ ]]; then
  printf '%s\n' 'Project ref must contain exactly 20 lowercase letters or digits.' >&2
  exit 1
fi

if [[ ! "$publishable_key" =~ ^sb_publishable_.+ ]]; then
  printf '%s\n' 'A browser-safe sb_publishable_ key is required.' >&2
  exit 1
fi

if [[ ! -x "$supabase_cli" ]]; then
  printf '%s\n' 'Repository-pinned Supabase CLI is missing. Run ./scripts/init.sh first.' >&2
  exit 1
fi

cd "$repository_root"
"$supabase_cli" login
"$supabase_cli" link --project-ref "$project_ref"
"$supabase_cli" db push --dry-run

node "$script_dir/lib/env-file.mjs" \
  "$repository_root/.env.local" \
  VITE_SUPABASE_URL "https://${project_ref}.supabase.co" \
  VITE_SUPABASE_PUBLISHABLE_KEY "$publishable_key"

printf '%s\n' 'Connection complete. Apply and generate types with: npm run db:push && npm run db:types'
