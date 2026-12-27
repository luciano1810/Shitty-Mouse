#!/bin/sh
set -eu
cd "$(dirname "$0")"
export PYTHON="${PYTHON:-python3}"
node build.cjs
"$PYTHON" plates.py "$@"
