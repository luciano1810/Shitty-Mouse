"""Validate the standalone Godot 4.8 packs produced by the desktop presets."""
from pathlib import Path
import re
import struct
import sys


def entries(pack):
    # Godot pack v4 stores its directory separately, with payload offsets
    # relative to the file base. Looking for byte substrings can miss a renamed file.
    data = memoryview(pack.read_bytes())
    magic, version, flags, base, cursor = struct.unpack_from("<4sI12xIQQ", data)
    if (magic, version, flags) != (b"GDPC", 4, 2):
        raise SystemExit(f"Expected a standalone unencrypted Godot 4.8 PCK: {pack}")
    count, = struct.unpack_from("<I", data, cursor)
    cursor += 4
    for _ in range(count):
        length, = struct.unpack_from("<I", data, cursor)
        cursor += 4
        name = bytes(data[cursor:cursor + length]).rstrip(b"\0").decode()
        cursor += length
        offset, size = struct.unpack_from("<QQ", data, cursor)
        cursor += 36  # offset, size, hash and flags
        yield name, data[base + offset:base + offset + size]


def verify_pack(project, pack):
    files = dict(entries(pack))
    manifest = "runtime/scripts.lst"
    scripts = set((project / manifest).read_text(encoding="utf8").splitlines())
    raw = {manifest, "bin/tide.gdextension", *scripts}
    raw.update(p.relative_to(project).as_posix() for p in (project / "shaders").iterdir()
               if p.suffix in (".txt", ".gdshader"))
    wrong = [name for name in raw if files.get(name) != (project / name).read_bytes()]
    if wrong:
        raise SystemExit("Missing or different PCK sources: " + ", ".join(sorted(wrong)))
    extras = {name for name in files if name.endswith(".js") and name not in scripts
              or name.startswith(("runtime/verify.gd", "tests/", "tools/", "assets/source/"))}
    if extras:
        raise SystemExit("Non-game files in release: " + ", ".join(sorted(extras)))
    registry = bytes(files.get(".godot/extension_list.cfg", b"")).splitlines()
    if b"res://bin/tide.gdextension" not in registry:
        raise SystemExit("Missing TideRuntime extension registration")

    # Verify that remaps in the exported project point to actual imported resources.
    imports = ["main.tscn.remap", "world_overlay.tscn.remap", "runtime/launch.wav.import"]
    # Godot loads the master bus layout by convention, without an explicit scene reference.
    layout = "default_bus_layout.tres"
    if not files.get(layout):
        imports.append(layout + ".remap")
    imports += [f"runtime/{name}.ogg.import" for name in ("menu", "sneak", "shuffle", "chase")]
    imports += [p.relative_to(project).as_posix() for p in (project / "ui").rglob("*.import")]
    for name in imports:
        paths = re.findall(rb'^path[^=\n\r]*="res://([^"]+)"', files.get(name, b""), re.MULTILINE)
        if not paths or any(not files.get(p.decode()) for p in paths):
            raise SystemExit("Missing export or remap target for " + name)
    print(f"Verified {len(scripts)} scripts, {len(raw)-len(scripts)} other sources, "
          f"{len(imports)} import/remap targets and release exclusions in {pack.name}")


if __name__ == "__main__":
    verify_pack(Path(sys.argv[1]), Path(sys.argv[2]))
