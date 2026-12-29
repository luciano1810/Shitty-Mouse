#!/usr/bin/env python3
"""Run the city suite or a continuous drive through three blasts in a disposable project."""
import argparse
import json
from pathlib import Path
import shutil
import sys
from host import ROOT, check_project


def instrument(project, visual_only):
    # Only the staging copy gets a fixed random stream and object lifetime counters.
    def patch(name, *changes):
        file = project / name
        source = file.read_text()
        for key, value in changes:
            if source.count(key) != 1:
                raise SystemExit(f"City route hook changed in {name}: {key}")
            source = source.replace(key, value)
        file.write_text(source)

    shutil.copytree(ROOT / "tests/harness", project / "tests/harness")
    # Godot's dummy display ignores --resolution and starts with a 100x100 viewport.
    # Make the headless camera, projection and LOD thresholds match the rendered run.
    patch("runtime/main.gd", ("func _ready() -> void:", """func _ready() -> void:
	seed(73591)
	if DisplayServer.get_name()=="headless":
		get_window().size=Vector2i(1360,850)"""))
    patch("src/core/platform.js", ("var window=", """var routeSeed=73591;
Math.random=()=>((routeSeed=(Math.imul(1664525,routeSeed)+1013904223)>>>0)/4294967296);
Date.now=()=>1798032000000;
var routeCounts={built:0,reused:0,discarded:0,cells:0,refreshed:0};
var window="""))
    if visual_only:
        # Wall-clock sound cooldowns and upload budgets can change the number of
        # random draws. Keep the JS clock fixed within a frame for pixel comparison.
        patch("src/core/platform.js", ("var performance={now:()=>__bridge(0)};",
                                       "var performance={now:()=>1+Tide.time*1000};"))
        # Reusing a room eliminates model UUID allocations. Keep those draws out
        # of the gameplay stream for the same reason as replay.cjs --game-rng.
        three = project / "vendor/three.min.js"
        three.write_text("""let modelSeed=73591;
const modelRandom=()=>((modelSeed=(Math.imul(1664525,modelSeed)+1013904223)>>>0)/4294967296);
""" + three.read_text().replace("Math.random", "modelRandom"))
    patch("src/app/world/rooms.js",
          ("entry.built.dispose();", "routeCounts.discarded++;entry.built.dispose();"),
          ("room.built.dispose();", "routeCounts.discarded++;room.built.dispose();"),
          ("if(room.sig===sig){", "if(room.sig===sig){routeCounts.reused++;"),
          ("room.advance=null;", "routeCounts.built++;room.advance=null;"))
    patch("src/render/submit/visibility.js",
          ("if(!fresh&&!c.dirty)return c.g;", """if(!fresh&&!c.dirty)return c.g;
    if(fresh)routeCounts.cells++;else routeCounts.refreshed++;"""))
    patch("tests/harness/diagnostics.js",
          ("return {location,times:Tide.envTimings,benchDist:",
           """return {location,seed:routeSeed,counts:routeCounts,loss:G.pursuit?.loss,
        ruined:CITYBREACH.ruined('bld-commercial-061'),times:Tide.envTimings,benchDist:"""))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture", type=Path, required=True)
    parser.add_argument("--blast-route", action="store_true", help="Drive through three street explosions at 30 m/s.")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--cpu-only", action="store_true", help="Headless CPU diagnostic. No GPU rendering or screenshots.")
    modes.add_argument("--visual-only", action="store_true",
                        help="Synchronize JS timers for screenshot comparison. Do not use for timing.")
    parser.add_argument("--timeout", type=int, default=1000, help="Seconds allowed for the game process.")
    args = parser.parse_args()
    capture = args.capture.resolve()
    if capture.exists() and any(capture.iterdir()):
        raise SystemExit("Use an empty directory for each capture")
    flags = ["--benchmark", "--uncapped", "--blast-route" if args.blast_route else "--city-route"]
    if args.blast_route and args.visual_only:
        flags.append("--blast-visual")
    with check_project() as (project, run):
        instrument(project, args.visual_only)
        run(None, flags, capture=None if args.cpu_only else capture,
            # The headless render loop can exhaust a frame cap during asynchronous world preparation.
            frames=None if args.cpu_only else 12000, size="1360x850", timeout=args.timeout,
            markers=["[Tide] SUMMARY", "[Tide] RESULT  0 issues"])
        if args.cpu_only:
            capture.mkdir(exist_ok=True, parents=True)
            shutil.copy2(project / "check.log", capture)
        output = project / "verification/profile"
        result = json.loads((output / "report.json").read_text())
        shutil.copytree(output, capture, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns("report.json") if args.visual_only else None)
    frames = 360 if args.blast_route else 2700
    captures = (11 if args.visual_only else 0) if args.blast_route else 9
    if (result["display"] == "headless") != args.cpu_only or result["resolution"] != "(1360.0, 850.0)":
        raise SystemExit(f"Unexpected display or resolution: {result['display']} {result['resolution']}")
    if (result["failures"] or result["summary"]["frames"] != frames
            or len(result["captures"]) != (0 if args.cpu_only else captures)):
        raise SystemExit("Incomplete city route")
    for report in result["profiles"]:
        if report["quality"] != 2 or report["render_scale"] != 1 or report["mode"] != "play":
            raise SystemExit(f"Unexpected graphics or game state in {report['place']}")
        if args.blast_route and (report["distance_m"] < 170 or not {60, 165, 270}.issubset(report["blast_frames"])
                                 or not report["peak_debris"] or not report["peak_fires"]):
            raise SystemExit("Missing traversal, explosion, debris or fire")
    if args.visual_only:
        fields = ("place", "where", "state", "quality", "render_scale", "peak_fires", "peak_debris", "peak_cards")
        scenes = [{key: row[key] for key in fields} for row in result["profiles"]]
        for scene, row in zip(scenes, result["profiles"]):
            scene["peak_awake_rigid"] = row["awake_rigid"]["max"]
            if args.blast_route:
                scene["blast_frames"] = row["blast_frames"]
        (capture / "visual.json").write_text(json.dumps(scenes, indent=2) + "\n")
        print("Visual comparison only. The JS clock was synchronized. Ignore timings in the engine log.")
        return
    if args.cpu_only:
        print("Headless diagnostic only. No frames were displayed.")
    if sys.platform != "win32":
        import resource
        units = 1048576 if sys.platform == "darwin" else 1024
        print(f"Peak child RSS: {resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss / units:.1f} MiB")


if __name__ == "__main__":
    main()
