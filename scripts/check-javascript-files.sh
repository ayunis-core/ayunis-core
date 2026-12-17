#!/usr/bin/env bash
# Fails when the repository tracks a JavaScript file (.js, .mjs, .cjs, .jsx)
# that is not on the allowlist below. Code and config are TypeScript; Node runs
# .ts scripts directly, so new tooling needs no JavaScript either.
#
# Usage: ./scripts/check-javascript-files.sh

set -euo pipefail

# Patterns use shell globbing, where * also matches "/".
ALLOWED=(
  # Preloaded with --require before the backend starts in production.
  ayunis-core-backend/appsignal.cjs
  ayunis-core-backend/appsignal-hooks.cjs
  # dependency-cruiser expects a CommonJS config.
  '*.dependency-cruiser.cjs'
  # Served to the browser as-is, without a build step.
  ayunis-core-frontend/public/config.js
  '*/outlook/public/events-classic.js'
  # Removed or reworked by the AYC-2457 stack; convert or drop these entries
  # once it lands.
  'apps/*'
  'packages/api-client/*'
  'packages/chat/*'
  'packages/office-addin/*'
  ayunis-core-frontend/src/shared/scripts/bundle-surfaces.mjs
  ayunis-core-frontend/vite.config.js
)

allowed() {
  local pattern
  for pattern in "${ALLOWED[@]}"; do
    # shellcheck disable=SC2053 # the pattern is meant to glob
    [[ "$1" == $pattern ]] && return 0
  done
  return 1
}

cd "$(git rev-parse --show-toplevel)"

unexpected=()
while IFS= read -r -d '' file; do
  allowed "$file" || unexpected+=("$file")
done < <(git ls-files -z -- '*.js' '*.mjs' '*.cjs' '*.jsx')

if [ ${#unexpected[@]} -gt 0 ]; then
  echo "These JavaScript files are not allowed; write them in TypeScript:" >&2
  printf '  %s\n' "${unexpected[@]}" >&2
  echo "If one must stay JavaScript, add it to ALLOWED in $0 with the reason." >&2
  exit 1
fi

echo "No JavaScript files outside the allowlist."
