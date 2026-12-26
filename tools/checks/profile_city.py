#!/usr/bin/env python3
"""Run the nine-scene city route in a disposable editor project, preserving the player's saves."""
import argparse
import json
from pathlib import Path
import resource
import shutil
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
    patch("runtime/main.gd", ("func _ready() -> void:", "func _ready() -> void:\n\tseed(73591)"))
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
    parser.add_argument("--visual-only", action="store_true",
                        help="Synchronize JS timers for screenshot comparison. Do not use for timing.")
    args = parser.parse_args()
    capture = args.capture.resolve()
    with check_project() as (project, run):
        instrument(project, args.visual_only)
        run(None, ["--benchmark", "--uncapped", "--city-route"], capture=capture,
            frames=12000, size="1360x850", timeout=1000, markers=["[Tide] SUMMARY", "[Tide] RESULT  0 issues"])
        output = project / "verification/profile"
        result = json.loads((output / "report.json").read_text())
        shutil.copytree(output, capture, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns("report.json") if args.visual_only else None)
    if result["failures"] or result["summary"]["frames"] != 2700 or len(result["captures"]) != 9:
        raise SystemExit("Incomplete city route")
    for report in result["profiles"]:
        if report["quality"] != 2 or report["render_scale"] != 1 or report["mode"] != "play":
            raise SystemExit(f"Unexpected graphics or game state in {report['place']}")
    if args.visual_only:
        fields = ("place", "where", "state", "quality", "render_scale", "peak_fires", "peak_debris", "peak_cards")
        scenes = [{key: row[key] for key in fields} for row in result["profiles"]]
        for scene, row in zip(scenes, result["profiles"]):
            scene["peak_awake_rigid"] = row["awake_rigid"]["max"]
        (capture / "visual.json").write_text(json.dumps(scenes, indent=2) + "\n")
        print("Visual comparison only. The JS clock was synchronized. Ignore timings in the engine log.")
        return
    # macOS reports ru_maxrss in bytes. This includes the staging command's child processes.
    print(f"Peak child RSS: {resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss / 1048576:.1f} MiB")


if __name__ == "__main__":
    main()
