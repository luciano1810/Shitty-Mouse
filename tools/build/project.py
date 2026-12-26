"""Assemble the same runnable Godot tree for exports and isolated checks."""
from pathlib import Path
import shutil


ROOT = Path(__file__).resolve().parents[2]


def stage_project(dest, *, checks=False, library=None):
    dest.mkdir(parents=True, exist_ok=True)
    for name in ("main.tscn", "world_overlay.tscn", "project.godot", "default_bus_layout.tres"):
        shutil.copy2(ROOT / name, dest)
    for directory in ("runtime", "src", "vendor", "ui", "shaders"):
        shutil.copytree(ROOT / directory, dest / directory,
                        ignore=shutil.ignore_patterns(".DS_Store", "verify.gd*") if not checks else None)
    if library:
        (dest / "bin").mkdir()
        for name in ("tide.gdextension", "tide.gdextension.uid", library):
            shutil.copy2(ROOT / "bin" / name, dest / "bin")
    else:
        shutil.copytree(ROOT / "bin", dest / "bin")
    if checks and (ROOT / ".godot").is_dir():
        shutil.copytree(ROOT / ".godot", dest / ".godot")
