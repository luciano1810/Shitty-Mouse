#!/usr/bin/env python3
"""Compare the continuous blast route with a local benchmark-enabled revision."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

from host import ROOT


def revision(ref):
    return subprocess.check_output(
        ["git", "rev-parse", "--verify", "--end-of-options", ref + "^{commit}"],
        cwd=ROOT, text=True).strip()


def prepare_control(dest, commit):
    # Only the inputs used by check_project. Keep the native binary and script
    # manifest of the control revision. Reuse the locally prepared editor data.
    archive = dest / "control.zip"
    paths = ["bin", "default_bus_layout.tres", "main.tscn", "native", "project.godot",
             "runtime", "shaders", "src", "tests", "tools/build", "tools/checks", "ui",
             "vendor", "world_overlay.tscn"]
    subprocess.run(["git", "archive", "--format=zip", "--output", archive, commit, *paths],
                   cwd=ROOT, check=True)
    with zipfile.ZipFile(archive) as bundle:
        bundle.extractall(dest)
    if not (dest / "tools/checks/city_trace.cjs").is_file():
        raise SystemExit("The control revision must include the city blast benchmark")
    if (ROOT / ".godot").is_dir():
        shutil.copytree(ROOT / ".godot", dest / ".godot")
    if sys.platform in ("linux", "win32"):
        shutil.copytree(ROOT / "engine", dest / "engine")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", required=True, help="Local control ref with the same benchmark")
    parser.add_argument("--capture", required=True, type=Path)
    parser.add_argument("--runs", type=int, help="Runs per version. Defaults to 2 for timings, 1 for checks.")
    parser.add_argument("--timeout", type=int, default=1000)
    parser.add_argument("--compare-lod", action="store_true",
                        help="Measure differences in submitted geometry and pixels. Still require matching game state.")
    mode = parser.add_mutually_exclusive_group()
    for name in ("cpu-only", "trace-only", "visual-only"):
        mode.add_argument("--" + name, action="store_true")
    parser.add_argument("--full-detail", action="store_true", help="Keep full street-level detail on the candidate.")
    for name in ("skip-pso-probes", "split-host", "all-frames"):
        parser.add_argument("--" + name, action="store_true")
    args = parser.parse_args()
    if args.runs is None:
        args.runs = 1 if args.trace_only or args.visual_only else 2
    if args.runs < 1:
        parser.error("--runs must be positive")
    if (args.skip_pso_probes or args.all_frames or args.split_host) and not args.visual_only:
        parser.error("Image capture options require --visual-only")
    if args.split_host and not args.skip_pso_probes:
        parser.error("--split-host requires --skip-pso-probes")
    if sys.platform in ("linux", "win32") and not (ROOT / "engine").is_dir():
        parser.error("Prepare the desktop engine before running the pair")
    out = args.capture.resolve()
    if out.exists() and any(out.iterdir()):
        parser.error("Use an empty capture directory")
    control = revision(args.baseline)
    flags = ["--blast-route", "--timeout", str(args.timeout)]
    flags += ["--" + key.replace("_", "-") for key, value in vars(args).items()
              if value is True and key not in ("compare_lod", "full_detail")]
    out.mkdir(parents=True, exist_ok=True)
    runs = {"before": [], "after": []}
    plan = [(side, f"{side}-{i+1:02d}") for i in range(args.runs)
            for side in (("before", "after") if i % 2 == 0 else ("after", "before"))]
    manifest = {"control": control, "working_tree_head": revision("HEAD"), "flags": flags, "order": plan,
                "compare_lod": args.compare_lod, "candidate_full_detail": args.full_detail}
    (out / "runs.json").write_text(json.dumps(manifest, indent=2) + "\n")
    with tempfile.TemporaryDirectory(prefix="tide-control-") as folder:
        base = Path(folder)
        prepare_control(base, control)
        for side, name in plan:
            root = base if side == "before" else ROOT
            print(f"Running {name}", flush=True)
            detail = ["--full-detail"] if args.full_detail and side == "after" else []
            subprocess.run([sys.executable, "tools/checks/profile_city.py", "--capture", out / name, *flags, *detail],
                           cwd=root, check=True)
            runs[side].append(out / name)
    summary = ["--summary-json", out / "comparison.json"]
    if args.compare_lod:
        summary.append("--compare-lod")
    subprocess.run(["node", "tools/checks/compare_city.cjs", *summary, *runs["before"], "--", *runs["after"]],
                   cwd=ROOT, check=True)


if __name__ == "__main__":
    main()
