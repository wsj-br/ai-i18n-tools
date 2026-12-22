#!/usr/bin/env bash
set -euo pipefail

# Build the library, run cleanup on the repo root, then cleanup every example
# under examples/ that has an ai-i18n-tools.config.json, except
# examples/multi-provider and the Python examples.
# Python examples ship committed catalogs; cleanup would run sync and call the LLM.
# Directories without a config (examples/dotnet-console, examples/dotnet-resx)
# are helper tests, not translation projects.
#
# Usage:
#   ./scripts/update-all.sh
#   pnpm update-all

function seconds2mmss()
{
  local seconds=$1
  local minutes=$((seconds / 60))
  local seconds=$((seconds % 60))
  printf "%02d:%02d" $minutes $seconds
}

REPO_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$REPO_ROOT"

echo "================================================"
echo "Building the package"
pnpm build || exit 1

echo "================================================"
echo "Cleaning up the repository root ($(seconds2mmss $SECONDS))"
node bin/ai-i18n-tools.mjs cleanup || exit 1

for d in examples/*/; do
  ( 
    case "$d" in
      examples/multi-provider/|examples/python-streamlit/|examples/python-flask/|examples/python-fastapi/|examples/python-gettext/)
        exit 0
        ;;
    esac
    if [[ ! -f "${d}ai-i18n-tools.config.json" ]]; then
      echo "================================================"
      echo "Skipping $d (no ai-i18n-tools.config.json) ($(seconds2mmss $SECONDS))"
      exit 0
    fi
    echo "================================================"
    echo "Cleaning up $d ($(seconds2mmss $SECONDS))"
    cd "$d"
    node ../../bin/ai-i18n-tools.mjs cleanup
  ) || exit 1
done

echo "================================================"
echo "Removing temporary files ($(seconds2mmss $SECONDS))"
node bin/ai-i18n-tools.mjs clean-temp --force || exit 1


echo "================================================"
echo "Update all completed ($(seconds2mmss $SECONDS))"
echo "================================================"