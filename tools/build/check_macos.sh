#!/bin/bash
# A focused end-to-end verification run. No user preferences, saves, server
# or browser required. Exercise the release only if the editor run succeeded.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd -P)
cache=${TIDE_BUILD_DIR:-/private/tmp/tide-godot-build}
godot=${GODOT:-"$cache/engine/Godot.app/Contents/MacOS/Godot"}
if [[ -d "$godot" ]]; then godot="$godot/Contents/MacOS/Godot"; fi
if [[ ! -x "$godot" && -x /Applications/Godot.app/Contents/MacOS/Godot ]]; then godot=/Applications/Godot.app/Contents/MacOS/Godot; fi
export GODOT="$godot"
mkdir -p "$cache" "$root/verification"
cd "$root"
run() {
    local tag=$1
    shift
    echo "Starting $tag"
    if ! "$@" > "$cache/$tag.out" 2>&1; then
        tail -n 20 "$cache/$tag.out" | cut -c1-320
        return 1
    fi
    if grep -E '^(SCRIPT ERROR|ERROR:|Parse Error|FATAL)' "$cache/$tag.out" | head -12; then
        return 1
    fi
    tail -n 2 "$cache/$tag.out" | cut -c1-300
}
scene() {
    local tag=$1 size=$2
    shift 2
    local -a flags=()
    if [[ "${TIDE_TRACE_EXIT:-0}" == 1 ]]; then flags+=(--verbose); fi
    run "$tag" "$godot" ${flags[@]+"${flags[@]}"} --path "$root" --audio-driver Dummy --resolution "$size" \
        --position 4200,120 --quit-after 9600 --log-file "$cache/$tag.log" -- "$@"
    grep -Fq '[Tide] RESULT  0 issues' "$cache/$tag.out"
}
# Resume a failed step without repeating successful checks on unchanged files.
case "${1:-all}" in
    all) step=0 ;;
    journey|streets|harbour|harbour-services) step=1 ;;
    measure) step=2 ;;
    runway) step=3 ;;
    package) step=3 ;;
    app) step=4 ;;
    *) echo "Unknown check step" >&2; exit 2 ;;
esac
if ((step==0)); then
    run survey node tools/checks/verify_plans.cjs
    run habitats node tools/checks/verify_wildlife.cjs tools/checks/check_cats.js
    run imports "$godot" --headless --path "$root" --import --log-file "$cache/imports.log"
fi
if [[ "${1:-all}" == harbour ]]; then
    # Only the shared station, mall, pier and public garden. Keep the full
    # city report and the last set of published captures for comparison.
    scene harbour 1360x850 --verify --harbour-only
    scene harbour-perf 1280x800 --benchmark --detailed --harbour-only
    step=3
elif [[ "${1:-all}" == harbour-services ]]; then
    scene harbour-services 1360x850 --verify --harbour-services
    step=3
elif [[ "${1:-all}" == streets ]]; then
    scene streets 1360x850 --verify --streets-only
elif ((step<=1)); then
    scene journey 1360x850 --verify
fi
if ((step<=2)); then scene measure 1280x800 --benchmark --detailed; fi
if [[ "${1:-all}" == runway ]]; then
    scene runway 1280x800 --benchmark --detailed --runway-only
    cp "$root/verification/runway-review/marina_aerial.png" "$root/verification/marina_aerial.png"
fi
if ((step<=3)); then
    export TIDE_CHECK_EXPORT=1
    run package bash tools/build/build_macos.sh
    echo "Verified $root/delivery/Shitty Mouse.app"
    exit 0
fi
app="$root/delivery/Shitty Mouse.app"
binary=$(plutil -extract CFBundleExecutable raw -o - "$app/Contents/Info.plist")
run app "$app/Contents/MacOS/$binary" --audio-driver Dummy --position 4200,120 \
    --resolution 1360x850 --quit-after 9600 --log-file "$cache/app.log" -- --release-check
grep -Fq '[Tide] Release PASS' "$cache/app.out"
echo "Verified $app"
