#!/usr/bin/env bash
# Generates one CycloneDX SBOM for the whole repository: every pnpm workspace
# package and app, plus the Python services. New pnpm workspace packages are
# picked up automatically; a new Python service needs its own cdxgen line and
# merge input below.
#
# Usage: ./scripts/generate-sbom.sh [output-file] [version]
#   output-file  default: sbom.cdx.json in the repository root
#   version      default: the release-please manifest version
#
# Requires Node.js (npx) and Docker.

set -euo pipefail

CDXGEN_VERSION="12.9.3"
CYCLONEDX_CLI_IMAGE="cyclonedx/cyclonedx-cli:0.33.1@sha256:252c2e26f468c25fea1e63ecde1bc3198ad6e9dbb57f5ed3236bddcb2281b3a7"

ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
OUTPUT="${1:-$ROOT/sbom.cdx.json}"
VERSION="${2:-$(node -p "require('$ROOT/.release-please-manifest.json')['.']")}"

# Inside the repository rather than $TMPDIR: Colima only shares the home
# directory with the Docker VM, so a /var/folders mount would arrive empty.
WORK_DIR="$(mktemp -d "$ROOT/.sbom-work.XXXXXX")"
trap 'rm -rf "$WORK_DIR"' EXIT

# cdxgen parses lockfiles instead of installing dependencies; FETCH_LICENSE
# fills in licenses from the npm and PyPI registries, since pnpm-lock.yaml and
# uv.lock do not record them.
cdxgen() {
  local name="$1" type="$2" dir="$3"
  shift 3
  echo "Generating SBOM for $name ($dir)"
  (cd "$ROOT" && FETCH_LICENSE=true npx --yes "@cyclonedx/cdxgen@$CDXGEN_VERSION" \
    --type "$type" --no-install-deps --spec-version 1.6 \
    --project-name "$name" --project-version "$VERSION" \
    --output "$WORK_DIR/$name.cdx.json" "$@" "$dir" >/dev/null)
}

# The pnpm workspace is scanned from its single root lockfile; cdxgen nests
# each workspace package under it. The Python services are scanned one by one
# because cdxgen skips every requirements.txt in a tree that contains a uv.lock.
cdxgen ayunis-core-workspace js . --no-babel
cdxgen ayunis-core-anonymize python ayunis-core-anonymize --no-recurse
cdxgen ayunis-core-code-execution python ayunis-core-code-execution --no-recurse
cdxgen ayunis-core-python-sandbox python ayunis-core-code-execution/sandbox --no-recurse

echo "Merging into $OUTPUT"
docker run --rm --user "$(id -u):$(id -g)" -v "$WORK_DIR:/work" "$CYCLONEDX_CLI_IMAGE" \
  merge --hierarchical --name ayunis-core --version "$VERSION" --output-version v1_6 \
  --input-files /work/ayunis-core-workspace.cdx.json /work/ayunis-core-anonymize.cdx.json \
  /work/ayunis-core-code-execution.cdx.json /work/ayunis-core-python-sandbox.cdx.json \
  --output-file /work/sbom.cdx.json >/dev/null
docker run --rm --user "$(id -u):$(id -g)" -v "$WORK_DIR:/work" "$CYCLONEDX_CLI_IMAGE" \
  validate --input-file /work/sbom.cdx.json --input-version v1_6 --fail-on-errors

mkdir -p "$(dirname "$OUTPUT")"
cp "$WORK_DIR/sbom.cdx.json" "$OUTPUT"
echo "Wrote $OUTPUT"
