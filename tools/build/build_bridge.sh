#!/bin/bash
# Build the Apple Silicon GDExtension. Point GODOT_CPP at an existing
# godot-cpp 4.5 checkout for offline builds. Otherwise CMake uses its pinned
# archive. Keeping the CMake build outside res:// avoids Godot imports.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd -P)
cache=${TIDE_BUILD_DIR:-/private/tmp/tide-godot-build}
build=${BUILD_DIR:-"$cache/build"}
cpp=${GODOT_CPP:-}
if [[ -z "$cpp" && -f "$cache/godot-cpp/CMakeLists.txt" ]]; then
    cpp="$cache/godot-cpp"
fi
if [[ -n "$cpp" ]]; then
    [[ -f "$cpp/CMakeLists.txt" ]] || { echo "Invalid GODOT_CPP directory: $cpp" >&2; exit 1; }
    cpp=$(cd "$cpp" && pwd -P)
fi
if [[ ! -f "$build/CMakeCache.txt" && -z "${CMAKE_GENERATOR:-}" ]] && command -v ninja >/dev/null; then
    export CMAKE_GENERATOR=Ninja
fi
cmake -S "$root/native" -B "$build" \
    -DGODOT_CPP="$cpp" -DTIDE_BIN="$root/bin" -DTIDE_PORTABLE=OFF -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_OSX_ARCHITECTURES=arm64 -DCMAKE_OSX_DEPLOYMENT_TARGET=13.0
cmake --build "$build" --config Release --target tide --parallel "${BUILD_JOBS:-5}"
lipo -verify_arch arm64 "$root/bin/libtide.dylib"
