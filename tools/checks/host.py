"""Boot the same disposable Godot project for the native scenario checks."""
from contextlib import contextmanager
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

CHECKS = Path(__file__).resolve().parent
sys.path.insert(0, str(CHECKS.parent))
from build.project import ROOT, stage_project


@contextmanager
def check_project():
    subprocess.run(["node", ROOT / "tools/build/scripts.cjs"], check=True)
    engine = Path(os.environ.get("GODOT", "/Applications/Godot.app"))
    if engine.is_dir():
        engine /= "Contents/MacOS/Godot"
    if not engine.is_file():
        raise SystemExit("Set GODOT to the Godot 4.8 editor executable or its .app")

    with tempfile.TemporaryDirectory(prefix="tide-check-") as path:
        dest = Path(path)
        stage_project(dest, checks=True)
        if sys.platform in ("linux", "win32"):
            target = "windows" if sys.platform == "win32" else "linux"
            node = "node.exe" if target == "windows" else "node"
            if not (ROOT / "engine" / node).is_file():
                raise SystemExit(f"Run python3 tools/build/build_desktop.py --target {target} --editor first")
            shutil.copytree(ROOT / "engine", dest / "engine")
            shutil.copy2(ROOT / "native/desktop.cjs", dest / "engine")
        # The game uses a custom user directory. Isolate that as well as the editor.
        env = dict(os.environ, HOME=path, XDG_DATA_HOME=path, XDG_CACHE_HOME=path)
        cfg = dest / "project.godot"
        cfg.write_text(cfg.read_text().replace('config/custom_user_dir_name="Tide Bay/Shitty Mouse"',
                                               f'config/custom_user_dir_name="{dest.name}"'))
        log = dest / "check.log"
        base = [str(engine), "--path", path, "--log-file", str(log), "--audio-driver", "Dummy"]
        if not (dest / ".godot/extension_list.cfg").exists() or not (dest / ".godot/imported").exists():
            subprocess.run(base + ["--headless", "--import"], env=env, check=True, timeout=160)
        shutil.copy2(CHECKS / "gameplay_checks.gd", dest)

        def run(script, flags, *, capture, frames, size, timeout, markers, realtime=False):
            # Audio checks follow the device clock. Bound those by the
            # subprocess timeout, independent of headless render speed.
            timing = [] if realtime else ["--fixed-fps", "60"]
            if not realtime and frames:
                timing += ["--quit-after", str(frames)]
            cmd = base + timing + ["--resolution", size]
            if script:
                cmd += ["--script", "res://" + script]
            if capture:
                capture.mkdir(exist_ok=True, parents=True)
                cmd += ["--windowed", "--position", "4200,120", "--disable-vsync"]
                if script:
                    flags = [str(capture.resolve()), *flags]
            else:
                cmd.append("--headless")
            if flags:
                cmd += ["--", *flags]
            result = subprocess.run(cmd, env=env, cwd=dest, timeout=timeout)
            output = log.read_text(errors="replace")
            if capture:
                shutil.copy2(log, capture / log.name)
            bad = [line for line in output.splitlines()
                   if ("ERROR:" in line or "[FAIL]" in line) and "get_system_ca_certificates" not in line
                   and "!= noErr" not in line]
            if result.returncode or bad or any(m not in output for m in markers):
                raise SystemExit(f"{script} failed (exit {result.returncode})\n" + "\n".join(bad[-8:]))

        yield dest, run
