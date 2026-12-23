#!/usr/bin/env python3
"""Export one self-contained desktop build using a matching TideRuntime."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

import fetch_desktop

ROOT = Path(__file__).resolve().parents[1]
TARGETS = {"windows": ("Windows", "tide.dll", "ShittyMouse.exe"),
           "linux": ("Linux", "libtide.so", "ShittyMouse.x86_64")}


def streamline_files(args):
    if not args.streamline:
        return []
    if args.target != "windows" or not args.template or not args.template.is_file():
        raise SystemExit("--streamline requires --target windows and a Windows RTX --template")
    dlls = {p.name.lower(): p for p in args.streamline.iterdir()
            if p.is_file() and p.name.lower().startswith(("sl.", "nvngx_"))
            and p.suffix.lower() == ".dll"}
    required = {"sl.interposer.dll", "sl.common.dll", "sl.dlss.dll", "sl.dlss_d.dll",
                "nvngx_dlss.dll", "nvngx_dlssd.dll"}
    missing = required.difference(dlls)
    if missing:
        raise SystemExit("Missing Streamline DLLs: " + ", ".join(sorted(missing)))
    return list(dlls.values())


def export(args):
    subprocess.run(["node", ROOT / "tools/build/scripts.cjs"], check=True)
    dlls = streamline_files(args)
    name, lib, exe = TARGETS[args.target]
    cache = args.cache.expanduser().resolve()
    engine = cache / fetch_desktop.TARGETS[args.target][0] / 'engine'
    if not args.prepared:
        fetch_desktop.build(cache, args.target)
    desktop = ROOT / 'delivery'
    desktop.mkdir(exist_ok=True)
    (desktop / ".gdignore").touch()
    if args.editor:
        if not ((sys.platform == "win32" and name == "Windows") or
                (sys.platform.startswith("linux") and name == "Linux")):
            raise SystemExit("Editor setup must match the local OS.")
        install_engine(engine, ROOT)
        return
    template = args.template or cache / (args.target + '.template')
    with tempfile.TemporaryDirectory(dir=desktop) as tmp:
        project = Path(tmp) / "project"
        project.mkdir()
        edition = name + ("-RTX" if dlls else "")
        dest = Path(tmp) / ("ShittyMouse-" + edition + "-x86_64")
        dest.mkdir()
        for directory in ("runtime", "game", "src", "ui", "shaders", "bin"):
            shutil.copytree(ROOT / directory, project / directory,
                            ignore=shutil.ignore_patterns("verify.gd*", "diagnostics.js", "rail_inspect.js", ".DS_Store"))
        for source in ("main.tscn", "world_overlay.tscn", "project.godot"):
            shutil.copy2(ROOT / source, project)
        presets = (ROOT / "export_presets.cfg").read_text(encoding="utf8")
        if template.is_file():
            for mode in ("debug", "release"):
                key = f"custom_template/{mode}="
                presets = presets.replace(key+'""', key+json.dumps(template.resolve().as_posix(), ensure_ascii=False))
        (project / "export_presets.cfg").write_text(presets, encoding="utf8")
        for step in (["--import"], ["--export-release", name, str(dest / exe)]):
            subprocess.run([args.godot, "--headless", "--path", str(project), *step], check=True)

        data = (dest / "ShittyMouse.pck").read_bytes()
        raw = ['runtime/scripts.lst', 'shaders/surface.txt', 'bin/tide.gdextension']
        raw += (project / raw[0]).read_text(encoding="utf8").splitlines()
        for file in raw:
            if file and (project / file).read_bytes() not in data:
                raise SystemExit("Missing PCK source " + file)
        if b'.godot/extension_list.cfg' not in data:
            raise SystemExit("Missing GDExtension registry")
        if not (dest / lib).exists():
            shutil.copy2(project / 'bin' / lib, dest)
        if (dest / lib).read_bytes() != (project / 'bin' / lib).read_bytes():
            raise SystemExit("Unexpected extension " + lib)
        for dll in dlls:
            shutil.copy2(dll, dest)
        install_engine(engine, dest)
        shutil.copy2(ROOT / "THIRD_PARTY_NOTICES.md", dest)
        if name == 'Linux':
            (dest / exe).chmod(0o755)
        archive = Path(tmp) / (dest.name + ".zip")
        with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=5) as z:
            for file in sorted(dest.rglob('*')):
                if file.is_file():
                    z.write(file, file.relative_to(dest.parent))
        archive.replace(desktop / archive.name)
        print("Built", desktop / archive.name, flush=True)


def install_engine(engine, dest):
    folder = dest / "engine"
    if folder.exists() and not (folder / "desktop.cjs").exists():
        raise SystemExit(f"Unexpected engine directory {folder}")
    shutil.copytree(engine, folder, dirs_exist_ok=True)
    shutil.copy2(ROOT / 'native' / 'desktop.cjs', folder)
    (folder / '.gdignore').touch()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", required=True, choices=TARGETS)
    parser.add_argument("--cache", type=Path, default=fetch_desktop.CACHE)
    parser.add_argument("--template", type=Path, help="Godot 4.8 release template binary")
    parser.add_argument("--godot", default=os.getenv("GODOT", "godot"))
    parser.add_argument("--streamline", type=Path, help="Streamline release bin/x64 for Windows RTX builds")
    parser.add_argument("--prepared", action="store_true", help="Use previously prepared offline engine")
    parser.add_argument("--editor", action="store_true", help="Prepare engine directory for local editor runs only")
    export(parser.parse_args())
