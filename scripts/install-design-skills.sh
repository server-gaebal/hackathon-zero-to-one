#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
VENDOR_ROOT="$PROJECT_ROOT/vendor/design-skills"
CHECKSUMS_FILE="$VENDOR_ROOT/SHA256SUMS"

if ! command -v node >/dev/null 2>&1; then
  echo 'Required command not found: node' >&2
  exit 1
fi

verify_checksum() {
  local relative_path="$1"
  local expected actual

  expected="$(awk -v path="$relative_path" '$2 == path { print $1 }' "$CHECKSUMS_FILE")"
  actual="$(
    node -e '
      const { createHash } = require("node:crypto")
      const { readFileSync } = require("node:fs")
      process.stdout.write(
        createHash("sha256").update(readFileSync(process.argv[1])).digest("hex"),
      )
    ' "$VENDOR_ROOT/$relative_path"
  )"

  if [[ -z "$expected" || "$actual" != "$expected" ]]; then
    echo "Checksum verification failed for $relative_path." >&2
    exit 1
  fi
}

verify_checksum 'frontend-design/SKILL.md'
verify_checksum 'frontend-design/LICENSE.txt'

for agent_root in "$PROJECT_ROOT/.agents/skills" "$PROJECT_ROOT/.claude/skills"; do
  mkdir -p "$agent_root/hackathon-rapid-ui" "$agent_root/frontend-design"
  cp "$PROJECT_ROOT/skills/hackathon-rapid-ui/SKILL.md" "$agent_root/hackathon-rapid-ui/SKILL.md"
  cp "$VENDOR_ROOT/frontend-design/SKILL.md" "$agent_root/frontend-design/SKILL.md"
  cp "$VENDOR_ROOT/frontend-design/LICENSE.txt" "$agent_root/frontend-design/LICENSE.txt"
done
