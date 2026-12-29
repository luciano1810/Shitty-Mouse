#!/usr/bin/env python3
"""Run the city suite or a continuous drive through three blasts in a disposable project."""
import argparse
import json
from pathlib import Path
import shutil
import sys
from host import ROOT, check_project


def instrument(project, visual_only, blast_route=False, trace_only=False):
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
    if visual_only or trace_only:
        # Wall-clock sound cooldowns and upload budgets can change the number of
        # random draws. Keep the JS clock fixed within a frame for pixel comparison.
        patch("src/core/platform.js", ("var performance={now:()=>__bridge(0)};",
                                       "var performance={now:()=>1+Tide.time*1000};"))
    elif blast_route:
        # Sound cooldowns consume the gameplay RNG. Even a small difference in
        # the time spent building a character can change the subsequent chain
        # reaction. Use simulation time for these decisions in both builds.
        # Profilers, the native frame clock and load time still use wall time.
        for name in ("src/audio/actions.js", "src/app/damage/chaos.js",
                     "src/app/scene/actors.js", "src/content/marina/visitors.js",
                     "src/render/assets/instances.js", "src/render/submit/prewarm.js"):
            script = project / name
            source = script.read_text()
            if "performance.now()" not in source:
                raise SystemExit(f"City route clock hook changed in {name}")
            script.write_text(source.replace("performance.now()", "(1+Tide.time*1000)"))
    if visual_only or trace_only or blast_route:
        # Reusing a room eliminates model UUID allocations. Keep those draws out
        # of the gameplay stream for the same reason as replay.cjs --game-rng.
        three = project / "vendor/three.min.js"
        three.write_text("""let modelSeed=73591;
const modelRandom=()=>((modelSeed=(Math.imul(1664525,modelSeed)+1013904223)>>>0)/4294967296);
""" + three.read_text().replace("Math.random", "modelRandom"))
    if visual_only and blast_route:
        # Godot's shader TIME includes the asynchronous loading screen. Two
        # machines can enter the route on different ticks even at --fixed-fps.
        # Align the phase of the heat lens and TV animation, leaving the
        # production shaders and all samples of their effects intact.
        patch("project.godot", ("[shader_globals]", """[shader_globals]

tide_route_time={
"type": "float",
"value": 0.0
}"""))
        patch("runtime/verify.gd", ("func before_frame() -> void:", """func before_frame() -> void:
	RenderingServer.global_shader_parameter_set("tide_route_time", elapsed/60.0)"""))
        for name, anchor in (("shaders/surface.txt", "global uniform float tide_bar_count;"),
                             ("shaders/lens.gdshader", "uniform float speed;")):
            patch(name, (anchor, anchor + "\nglobal uniform float tide_route_time;"))
            shader = project / name
            shader.write_text(shader.read_text().replace("TIME", "tide_route_time"))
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


def trace_host(project):
    if sys.platform not in ("linux", "win32"):
        raise SystemExit("Scene traces need the portable desktop host (Linux or Windows)")
    shutil.copy2(Path(__file__).with_name("city_trace.cjs"), project / "engine")
    file = project / "engine/desktop.cjs"
    source = file.read_text()
    for key, value in [
        ("const next = setImmediate;", "const trace=require('./city_trace.cjs');\nconst next = setImmediate;"),
        ("  send(code,args);", "  trace.operation(code,args);\n  send(code,args);"),
        ("    send(254,[result]);", "    if(cmd==='tick')trace.tick(result);\n    send(254,[result]);"),
    ]:
        if source.count(key) != 1:
            raise SystemExit(f"Portable host hook changed: {key}")
        source = source.replace(key, value)
    file.write_text(source)


def split_host(project, flags, timeout):
    """Generate the private response stream before allocating the Vulkan scene."""
    if sys.platform not in ("linux", "win32"):
        raise SystemExit("Split-host capture needs the portable Linux or Windows runtime")
    spool = project / "city-playback"
    spool.mkdir()
    path = json.dumps(str(spool))
    helper = Path(__file__).with_name("city_playback.cjs")
    with check_project() as (sim, run):
        instrument(sim, False, blast_route=True, trace_only=True)
        shutil.copy2(helper, sim / "engine")
        host = sim / "engine/desktop.cjs"
        js = host.read_text()
        hooks = [
            ("function write(buf) {", f"const playback=require('./city_playback.cjs').record({path});\n"
             "function write(buf) {\n  playback.write(buf);"),
            ("if (code===11) return read(1)[0]===1;", "if (code===11) return playback.ack(read(1)[0]);"),
            ("send(254,[result]);flush();", "send(254,[result]);flush();playback.end(cmd);"),
        ]
        if "function writeViews(views)" in js:
            hooks.append(("function writeViews(views) {",
                          "function writeViews(views) {\n  for(const v of views)playback.write(v);"))
        for old, new in hooks:
            if js.count(old) != 1:
                raise SystemExit(f"Portable host hook changed: {old}")
            js = js.replace(old, new)
        host.write_text(js)
        run(None, flags, capture=None, frames=None, size="1360x850", timeout=timeout,
            markers=["[Tide] SUMMARY", "[Tide] RESULT  0 issues"])
        result = json.loads((sim / "verification/profile/report.json").read_text())
        if result["failures"] or result["summary"]["frames"] != 360 or result["display"] != "headless":
            raise SystemExit("Incomplete split-host recording")
    shutil.copy2(helper, project / "engine")
    host = project / "engine/desktop.cjs"
    js = host.read_text()
    host.write_text(js[:js.index("function write(buf) {")] +
                    f"require('./city_playback.cjs').replay({path},request,read);\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture", type=Path, required=True)
    parser.add_argument("--blast-route", action="store_true", help="Drive through three street explosions at 30 m/s.")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--cpu-only", action="store_true", help="Headless CPU diagnostic. No GPU rendering or screenshots.")
    modes.add_argument("--visual-only", action="store_true",
                        help="Synchronize JS timers for screenshot comparison. Do not use for timing.")
    modes.add_argument("--trace-only", action="store_true",
                       help="Headless draw list and world-state comparison on Linux and Windows. No timing.")
    parser.add_argument("--full-detail", action="store_true", help="Keep full street-level distant geometry.")
    parser.add_argument("--skip-pso-probes", action="store_true",
                        help="Visual checks only. Omit the synthetic loading-screen draw on memory-limited renderers.")
    parser.add_argument("--all-frames", action="store_true",
                        help="Save all 360 blast-route frames during a synchronized visual check.")
    parser.add_argument("--split-host", action="store_true",
                        help="Visual checks on Linux/Windows. Record and render in series to save RAM. Uses ~3 GiB of temp space.")
    parser.add_argument("--timeout", type=int, default=1000, help="Seconds allowed for the game process.")
    args = parser.parse_args()
    headless = args.cpu_only or args.trace_only
    if args.skip_pso_probes and not args.visual_only:
        parser.error("--skip-pso-probes requires --visual-only")
    if args.all_frames and not (args.visual_only and args.blast_route):
        parser.error("--all-frames requires --blast-route --visual-only")
    if args.split_host and not (args.visual_only and args.blast_route and args.skip_pso_probes):
        parser.error("--split-host requires --blast-route --visual-only --skip-pso-probes")
    capture = args.capture.resolve()
    if capture.exists() and any(capture.iterdir()):
        raise SystemExit("Use an empty directory for each capture")
    route = ["--benchmark", "--uncapped", "--blast-route" if args.blast_route else "--city-route"]
    if args.full_detail:
        route.append("--full-detail")
    flags = route.copy()
    if args.blast_route and args.visual_only:
        flags.append("--blast-visual")
        if args.all_frames:
            flags.append("--blast-all-frames")
    with check_project() as (project, run):
        instrument(project, args.visual_only, args.blast_route, args.trace_only)
        if args.skip_pso_probes:
            main_script = project / "runtime/main.gd"
            source = main_script.read_text()
            probe = 'commands.append(["prewarm_pso"])'
            if source.count(probe) != 1:
                raise SystemExit("Loading probe hook changed")
            main_script.write_text(source.replace(probe, "pass"))
        if args.trace_only:
            trace_host(project)
        if args.split_host:
            split_host(project, route, args.timeout)
        run(None, flags, capture=None if headless else capture,
            # The headless render loop can exhaust a frame cap during asynchronous world preparation.
            frames=None if headless else 12000, size="1360x850", timeout=args.timeout,
            markers=["[Tide] SUMMARY", "[Tide] RESULT  0 issues"])
        if headless:
            capture.mkdir(exist_ok=True, parents=True)
            shutil.copy2(project / "check.log", capture)
        if args.trace_only:
            shutil.copy2(project / "city_trace.jsonl", capture)
        output = project / "verification/profile"
        result = json.loads((output / "report.json").read_text())
        shutil.copytree(output, capture, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns("report.json") if args.visual_only or args.trace_only else None)
    frames = 360 if args.blast_route else 2700
    captures = (11 if args.visual_only else 0) if args.blast_route else 9
    if args.all_frames:
        captures = frames
    if (result["display"] == "headless") != headless or result["resolution"] != "(1360.0, 850.0)":
        raise SystemExit(f"Unexpected display or resolution: {result['display']} {result['resolution']}")
    if not headless and result["device"]["method"] != "forward_plus":
        raise SystemExit(f"Unexpected renderer: {result['device']}")
    if (result["failures"] or result["summary"]["frames"] != frames
            or len(result["captures"]) != (0 if headless else captures)):
        raise SystemExit("Incomplete city route")
    for report in result["profiles"]:
        if report["quality"] != 2 or report["scale"] != 1 or report["render_scale"] != 1 or report["mode"] != "play":
            raise SystemExit(f"Unexpected graphics or game state in {report['place']}")
        if args.blast_route and (report["distance_m"] < 170 or not {60, 165, 270}.issubset(report["blast_frames"])
                                 or not report["peak_debris"] or not report["peak_fires"]):
            raise SystemExit("Missing traversal, explosion, debris or fire")
    if args.trace_only:
        trace = [json.loads(s) for s in (capture / "city_trace.jsonl").read_text().splitlines()]
        if sum(bool(row["draws"]) for row in trace) < frames:
            raise SystemExit("Incomplete scene trace")
        print(f"Captured {len(trace)} ticks for comparison only. Ignore timings in the engine log.")
        return
    if args.visual_only:
        fields = ("place", "where", "state", "quality", "render_scale", "peak_fires", "peak_debris", "peak_cards",
                  "graphics", "msaa", "screen_aa", "ssao", "ssr", "ssil", "glow")
        scenes = [{key: row[key] for key in fields} for row in result["profiles"]]
        for scene, row in zip(scenes, result["profiles"]):
            scene["device"] = result["device"]
            scene["skip_pso_probes"] = args.skip_pso_probes
            if args.split_host:
                scene["split_host"] = True
            scene["peak_awake_rigid"] = row["awake_rigid"]["max"]
            if args.blast_route:
                scene["blast_frames"] = row["blast_frames"]
                if args.all_frames:
                    scene["all_frames"] = True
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
