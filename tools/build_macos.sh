#!/bin/bash
# Local, ad-hoc signed Apple Silicon build. GODOT may name the editor
# executable or Godot.app. MACOS_TEMPLATE is the matching macos.zip.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd -P)
node "$root/tools/build/scripts.cjs"
cache=${TIDE_BUILD_DIR:-/private/tmp/tide-godot-build}
godot=${GODOT:-}
template=${MACOS_TEMPLATE:-}
name="Shitty Mouse"
bundle="games.tidebay.shittymouse"
out="$root/delivery/$name.app"

fail() { printf '%s\n' "$*" >&2; exit 1; }
if [[ -z "$godot" ]]; then
    if [[ -d "$cache/engine/Godot.app" ]]; then godot="$cache/engine/Godot.app"
    elif [[ -d /Applications/Godot.app ]]; then godot=/Applications/Godot.app
    else godot=$(command -v godot || true)
    fi
fi
if [[ -d "$godot" ]]; then godot="$godot/Contents/MacOS/Godot"; fi
[[ -x "$godot" ]] || fail "Set GODOT to the Godot 4 editor binary or Godot.app."
if [[ -z "$template" && -f "$cache/macos.zip" ]]; then template="$cache/macos.zip"; fi
if [[ -n "$template" ]]; then
    [[ -r "$template" ]] || fail "MACOS_TEMPLATE must be a readable macos.zip."
    unzip -Z1 "$template" | grep -Fx "macos_template.app/Contents/MacOS/godot_macos_release.arm64" >/dev/null ||
        fail "No Apple Silicon release binary in $template"
fi

lib="$root/bin/libtide.dylib"
for source in "$root"/native/*; do
    [[ -f "$source" ]] || continue
    if [[ ! -s "$lib" || "$source" -nt "$lib" ]]; then
        "$root/tools/build_bridge.sh"
        break
    fi
done
lipo -verify_arch arm64 "$lib"
mkdir -p "$root/delivery"
touch "$root/delivery/.gdignore"
if [[ -e "$out" || -L "$out" ]]; then
    [[ ! -L "$out" && "$(plutil -extract CFBundleIdentifier raw -o - "$out/Contents/Info.plist")" == "$bundle" ]] ||
        fail "Refusing to overwrite a different app at $out"
fi

# Stage a minimal project so the checkout stays usable in the editor while
# exporting. Diagnostics, captures, native sources and old apps never enter it.
stage=$(mktemp -d "$root/delivery/.macos.XXXXXXXX")
project="$stage/project"
app="$stage/$name.app"
finish() {
    if [[ -d "$stage/previous.app" && ! -e "$out" ]]; then mv "$stage/previous.app" "$out"; fi
    rm -rf "$stage"
}
trap finish EXIT
mkdir -p "$project/bin" "$project/runtime"
cp -R "$root/src" "$root/game" "$root/ui" "$root/shaders" "$project/"
cp "$root/main.tscn" "$root/world_overlay.tscn" "$project/"
cp "$root"/bin/tide.gdextension* "$lib" "$project/bin/"
for file in "$root"/runtime/*; do
    case "$file" in
        */verify.gd|*/verify.gd.uid|*/diagnostics.js|*/rail_inspect.js) continue ;;
        *.gd|*.gd.uid|*.lst|*.js|*.ogg|*.ogg.import) cp "$file" "$project/runtime/" ;;
    esac
done
python3 - "$root" "$project" "$template" <<'PY'
import json
from pathlib import Path
import sys
root, project = map(Path, sys.argv[1:3])
config = (root / "project.godot").read_text()
# Keep the executable name stable across locales. Localized display names
# and the project's custom user-data directory are unchanged.
lines = ['config/name="Shitty Mouse"' if line.startswith("config/name=") else line for line in config.splitlines()]
(project / "project.godot").write_text("\n".join(lines) + "\n")
preset = (root / "export_presets.cfg").read_text().split("[preset.1]")[0]
if sys.argv[3]:
    template = json.dumps(str(Path(sys.argv[3]).resolve()), ensure_ascii=False)
    # The macOS exporter validates both fields before selecting the release binary.
    for mode in ('debug', 'release'):
        preset = preset.replace(f'custom_template/{mode}=""', f'custom_template/{mode}=' + template)
(project / "export_presets.cfg").write_text(preset)
for name in (project / "runtime/scripts.lst").read_text().splitlines():
    if name.strip() and not (project / name.strip()).is_file():
        raise SystemExit("Missing project script: " + name)
PY
"$godot" --headless --path "$project" --import
if [[ "${TIDE_REUSE_EXPORT:-0}" == 1 ]]; then
    # Resource-only rebuild on machines without a template cache. Preserve
    # the shipped arm64 Godot 4.8 binary, refresh both the PCK and bridge,
    # and apply the same verification and promotion policy as a fresh export.
    [[ -d "$out" ]] || fail "Resource-only packaging requires a previous local export."
    codesign --verify --deep --strict "$out"
    prior=$(plutil -extract CFBundleExecutable raw -o - "$out/Contents/Info.plist")
    [[ "$prior" == "$name" ]] || fail "Unexpected runtime executable."
    "$godot" --version | grep -Eq '^4\.8\.' || fail "Use the Godot 4.8 editor with this runtime."
    ditto "$out" "$app"
    pack="$app/Contents/Resources/$name.pck"
    "$godot" --headless --path "$project" --export-pack "macOS" "$pack"
    install -m 755 "$lib" "$app/Contents/Frameworks/libtide.dylib"
else
    "$godot" --headless --path "$project" --export-release "macOS" "$app"
fi

contents="$app/Contents"
plist="$contents/Info.plist"
[[ -f "$plist" && "$(plutil -extract CFBundleIdentifier raw -o - "$plist")" == "$bundle" ]] ||
    fail "The export did not produce a valid game bundle."
binary=$(plutil -extract CFBundleExecutable raw -o - "$plist")
lipo -verify_arch arm64 "$contents/MacOS/$binary"
extension="$contents/Frameworks/libtide.dylib"
if [[ ! -f "$extension" ]]; then
    mkdir -p "$contents/Frameworks"
    install -m 755 "$lib" "$extension"
fi
lipo -verify_arch arm64 "$extension"

# Keep the notices readable in Finder even without opening the game or PCK.
install -m 0644 "$root/THIRD_PARTY_NOTICES.md" "$contents/Resources/THIRD_PARTY_NOTICES.md"

# The engine resolves these files dynamically through FileAccess. A missing
# include filter otherwise produces a successfully exported but empty game.
python3 - "$project" "$contents/Resources" <<'PY'
from pathlib import Path
import sys
project, resources = map(Path, sys.argv[1:])
packs = list(resources.glob("*.pck"))
if len(packs) != 1:
    raise SystemExit("Expected one Godot resource pack in " + str(resources))
data = packs[0].read_bytes()
files = [f for pattern in ("runtime/*.lst", "runtime/*.js", "src/**/*.js", "game/*.js", "shaders/*.txt", "bin/*.gdextension")
         for f in project.glob(pattern)]
missing = [str(f.relative_to(project)) for f in files if f.read_bytes() not in data]
if missing:
    raise SystemExit("Missing raw files in exported PCK: " + ", ".join(missing))
if b".godot/extension_list.cfg" not in data:
    raise SystemExit("Missing Godot extension registry in exported PCK")
print("Verified", len(files), "raw game resources in", packs[0].name)
PY
entitlements="$stage/entitlements.plist"
cat > "$entitlements" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>com.apple.security.cs.allow-jit</key>
	<true/>
	<key>com.apple.security.cs.allow-unsigned-executable-memory</key>
	<true/>
	<key>com.apple.security.cs.disable-executable-page-protection</key>
	<true/>
	<key>com.apple.security.cs.disable-library-validation</key>
	<true/>
</dict>
</plist>
PLIST
codesign --force --timestamp=none --sign - "$extension"
codesign --force --timestamp=none --entitlements "$entitlements" --sign - "$app"
codesign --verify --deep --strict --verbose=2 "$app"
# A signed PCK can still contain a script error. In the interactive check
# workflow only promote an export that actually reaches play and opens the
# map. Headless-only builds can still export without desktop access.
if [[ "${TIDE_CHECK_EXPORT:-0}" == 1 ]]; then
    mkdir -p "$cache"
    if ! "$contents/MacOS/$binary" --audio-driver Dummy --position 4200,120 \
        --resolution 1360x850 --quit-after 9600 --log-file "$cache/app.log" -- --release-check > "$cache/app.out" 2>&1 ||
        ! grep -Fq '[Tide] Release PASS' "$cache/app.out" ||
        grep -Eq '^(SCRIPT ERROR|ERROR:|Parse Error|FATAL)' "$cache/app.out"; then
        tail -n 22 "$cache/app.out" | cut -c1-320 >&2
        fail "The staged game did not pass first launch. Left the installed app untouched."
    fi
    grep -F '[Tide] Release PASS' "$cache/app.out"
fi
if [[ -d "$out" ]]; then mv "$out" "$stage/previous.app"; fi
mv "$app" "$out"
printf 'Built %s\n' "$out"
