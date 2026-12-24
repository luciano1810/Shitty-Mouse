#!/usr/bin/env python3
"""Run the focused native gameplay checks in a disposable copy. No player saves."""
from pathlib import Path
import argparse
import os
import shutil
import subprocess
import tempfile

def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path, help="Render the sampled frames to this directory using a real Godot window")
    subset = cli.add_mutually_exclusive_group()
    subset.add_argument("--response", action="store_true", help="Check road damage and emergency service")
    subset.add_argument("--impact", action="store_true", help="Check only the first stand, runway impact and fire effects")
    subset.add_argument("--book", action="store_true", help="Check only the standalone achievements, title, pause and report UI")
    subset.add_argument("--spray", action="store_true", help="Check charge, spray movement, collision, input buffering and escapes")
    subset.add_argument("--screen", action="store_true", help="Check the downtown broadcast on its real facade and the map marker")
    subset.add_argument("--newbay", action="store_true", help="Check New Bay City shops and both island transfers")
    args = cli.parse_args()
    src = Path(__file__).resolve().parents[1]
    subprocess.run(["node", src / "tools/build/scripts.cjs"], check=True)
    engine = Path(os.environ.get("GODOT", "/Applications/Godot.app"))
    if engine.is_dir():
        engine = engine / "Contents/MacOS/Godot"
    if not engine.is_file():
        cli.error("Set GODOT to the Apple Silicon editor executable or its .app")
    with tempfile.TemporaryDirectory(prefix="tide-play-") as path:
        dest = Path(path)
        for item in ["project.godot", "main.tscn", "game", "src", "bin", "runtime", "ui", "shaders", ".godot"]:
            source = src / item
            if item == ".godot" and not source.exists():
                continue
            (shutil.copytree if source.is_dir() else shutil.copy2)(source, dest / item)
        env = dict(os.environ, HOME=path, XDG_DATA_HOME=path, XDG_CACHE_HOME=path)
        # The check uses boot() directly with an in-memory settings object.
        # Isolate engine logs/config as well as the persistent game settings.
        cfg = dest / "project.godot"
        cfg.write_text(cfg.read_text().replace('config/custom_user_dir_name="Tide Bay/Shitty Mouse"',
                                               'config/custom_user_dir_name="TideCheck-' + dest.name + '"'))
        base = [str(engine), "--path", path, "--log-file", str(dest / "run.log"), "--audio-driver", "Dummy"]
        if not (dest / ".godot/extension_list.cfg").exists() or not (dest / ".godot/imported").exists():
            subprocess.run(base + ["--headless", "--import"], env=env, check=True, timeout=120)
        for suffix in ["gd", "js"]:
            name = "gameplay_checks." + suffix
            shutil.copy2(src / "tools" / name, dest / name)
        if args.newbay:
            # Inspect the actual lane graph in this isolated test project.
            traffic = dest / "src/app/vehicles/city.js"
            traffic.write_text(traffic.read_text().replace("    debug: debug,",
                "    debug: debug, bayTraffic:()=>({edges:S.net.edges,paths:S.sites.walkPaths}),"))
        # In the isolated build, observe the deployed worker after the truck selects its approach.
        recovery = dest / "src/sim/vehicles/recovery/jobs.js"
        source = recovery.read_text()
        hook = "  return {reset,crash,dispatch,"
        if source.count(hook) != 1:
            raise SystemExit("recovery crew hook changed")
        recovery.write_text(source.replace(hook,
            "  Tide.crewAt = car => jobs.find(j=>j.cars.includes(car))?.worker;\n"+hook))
        # Exercise a full public route with cat movement enabled. The regular
        # editor route helper steps the rail world in isolation from the normal game clock.
        route = (src / "tests/harness/rail_inspect.js").read_text()
        anchor = "update(dt);ticks++;"
        if route.count(anchor) != 1:
            raise SystemExit("rail_inspect.js step hook changed")
        entry = "entry(origin);"
        if route.count(entry) != 1:
            raise SystemExit("rail_inspect.js station entry hook changed")
        route = route.replace(entry, entry+"if(mode==='green'){Tide.testStreetCat();Tide.testRailStep(.016);}")
        (dest / "rail_route_check.js").write_text(route.replace(anchor, anchor+"Tide.testRailStep(dt);"))
        shutil.copy2(src / "tools/flight_checks.js", dest / "flight_checks.js")
        with (dest / "runtime/scripts.lst").open("a") as scripts:
            scripts.write("\nrail_route_check.js\ngameplay_checks.js\nflight_checks.js\n")
        # Identify any invalid mesh at the JS boundary before Godot attempts
        # to generate tangents. Only the disposable editor copy is instrumented.
        submit = dest / "src/render/submit.js"
        hook = "const mesh=geometry(g,mode,slot,from,len,useColor);"
        submit.write_text(submit.read_text().replace(hook, """
    if(!g._checkedFinite){
      g._checkedFinite=true;
      for(const key of ['normal','position']){
        const a=g.attributes[key]?.array;
        if(!a)continue;
        for(let i=0;i<a.length;++i)if(!Number.isFinite(a[i])){
          console.warn('invalid '+key+' '+[i,a.length,g.type,o.name,o.parent?.name,o.parent?.parent?.name].join(' / '));
          break;
        }
      }
    }
    """ + hook))
        cmd = base + ["--fixed-fps", "60", "--quit-after", "1500", "--resolution", "1600x900" if args.book else "1360x850",
                      "--script", "res://gameplay_checks.gd"]
        if args.capture:
            args.capture.mkdir(parents=True, exist_ok=True)
            if args.screen or args.newbay:
                cmd += ["--position", "4200,120"]
            cmd += ["--windowed", "--disable-vsync", "--", str(args.capture.resolve())]
        else:
            cmd += ["--headless"]
        if args.newbay:
            cmd.extend(["--newbay"] if args.capture else ["--", "--newbay"])
        if args.response or args.impact or args.book or args.spray or args.screen:
            flag = "--response" if args.response else "--screen" if args.screen else "--spray" if args.spray else "--book" if args.book else "--impact"
            cmd.extend([flag] if args.capture else ["--", flag])
        try:
            proc = subprocess.run(cmd, env=env, cwd=dest, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                  text=True, errors="replace", timeout=420)
        except subprocess.TimeoutExpired as exc:
            print((exc.output or b"").decode(errors="replace")[-8000:])
            raise
        output = proc.stdout
        print(output, end="")
        bad = [line for line in output.splitlines()
               if ("ERROR:" in line or "[FAIL]" in line) and "get_system_ca_certificates" not in line
               and "!= noErr" not in line]
        if proc.returncode:
            print("Godot process return code", proc.returncode)
        if bad or proc.returncode or "[PASS] gameplay checks" not in output:
            raise SystemExit(1)

if __name__ == "__main__":
    main()
