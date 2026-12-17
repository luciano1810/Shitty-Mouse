"""Build a Windows play-in-editor preview from the pinned rtx-4.8-stable release."""
import argparse
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

import fetch_desktop
from build_desktop import ROOT, install_engine

RELEASE = "rtx-godot_v4.8-stable_win64"
DIGEST = "01aa5ffdeb5c33523b17a654781b4e5104cb93229358cb07846f35cfadf2ebb4"


def build(args):
    if fetch_desktop.digest(args.archive) != DIGEST:
        raise SystemExit("Expected the original rtx-4.8-stable Windows zip")
    cache = fetch_desktop.CACHE
    fetch_desktop.build(cache, "windows")
    delivery = ROOT / "delivery"
    delivery.mkdir(exist_ok=True)
    (delivery / ".gdignore").touch()
    with tempfile.TemporaryDirectory(dir=delivery) as tmp:
        dest = Path(tmp) / "ShittyMouse-Windows-RTX-Preview"
        project = dest / "game"
        project.mkdir(parents=True)
        for directory in ("runtime", "game", "ui", "shaders", "bin"):
            shutil.copytree(ROOT / directory, project / directory)
        for source in ("main.tscn", "world_overlay.tscn", "project.godot"):
            shutil.copy2(ROOT / source, project)
        shutil.copy2(ROOT / "tools/check_rtx.gd", project)
        subprocess.run([args.godot, "--headless", "--path", str(project), "--import"], check=True)
        # Keep imported assets and the extension registry, omit host editor state.
        shutil.rmtree(project / ".godot/editor", ignore_errors=True)
        for lib in ("libtide.so", "libtide.dylib"):
            (project / "bin" / lib).unlink()
        install_engine(cache / fetch_desktop.TARGETS["windows"][0] / "engine", project)
        shutil.copy2(ROOT / "THIRD_PARTY_NOTICES.md", dest)
        with zipfile.ZipFile(args.archive) as archive:
            archive.extractall(dest)
        for name, suffix, flags in [
            ("Play", "", ""),
            ("Check-Game", "_console", " -- --release-check --check-rtx"),
            ("Check-RTX", "_console", " --script check_rtx.gd -- --require-rtx"),
        ]:
            command = f'"{RELEASE}\\{RELEASE}{suffix}.exe" --rendering-driver vulkan --path game{flags}'
            script = '@echo off\nsetlocal\npushd "%~dp0" || exit /b 1\n'
            script += command + '\nset "result=%errorlevel%"\npopd\n'
            if not flags:
                script += 'if not "%result%"=="0" (echo Launch failed. Please run Check-Game.cmd for diagnostics. & pause)\n'
            if flags:
                script += "pause\n"
            script += 'exit /b %result%\n'
            (dest / (name + ".cmd")).write_text(script, encoding="ascii", newline="\r\n")
        archive = Path(shutil.make_archive(str(dest), "zip", tmp, dest.name))
        archive.replace(delivery / archive.name)
        print("Built", delivery / archive.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--godot", default="godot")
    build(parser.parse_args())
