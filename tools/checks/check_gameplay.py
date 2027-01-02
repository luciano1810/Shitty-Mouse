#!/usr/bin/env python3
"""Run the focused native gameplay checks in a disposable copy. No player saves."""
from pathlib import Path
import argparse
import shutil
import subprocess

from host import CHECKS, ROOT, check_project


def install_checks(dest, newbay):
    shutil.copy2(CHECKS / "wreck_contact.js", dest)
    shutil.copy2(CHECKS / "native_accidents.js", dest)
    shutil.copy2(CHECKS / "gameplay_checks.js", dest)
    if newbay:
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
    route = (ROOT / "tests/harness/rail_inspect.js").read_text()
    anchor = "update(dt);ticks++;"
    if route.count(anchor) != 1:
        raise SystemExit("rail_inspect.js step hook changed")
    entry = "entry(origin);"
    if route.count(entry) != 1:
        raise SystemExit("rail_inspect.js station entry hook changed")
    route = route.replace(entry, entry+"if(mode==='green'){Tide.testStreetCat();Tide.testRailStep(.016);}")
    (dest / "rail_route_check.js").write_text(route.replace(anchor, anchor+"Tide.testRailStep(dt);"))
    shutil.copy2(CHECKS / "flight_checks.js", dest / "flight_checks.js")
    with (dest / "runtime/scripts.lst").open("a") as scripts:
        scripts.write("\nrail_route_check.js\nwreck_contact.js\nnative_accidents.js\ngameplay_checks.js\nflight_checks.js\n")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path, help="Render the sampled frames to this directory using a real Godot window")
    subset = cli.add_mutually_exclusive_group()
    subset.add_argument("--response", action="store_true", help="Check road damage and emergency service")
    subset.add_argument("--impact", action="store_true", help="Check only the first stand, runway impact and fire effects")
    subset.add_argument("--book", action="store_true", help="Check only the standalone achievements, title, pause and report UI")
    subset.add_argument("--spray", action="store_true", help="Check charge, spray movement, collision, input buffering and escapes")
    subset.add_argument("--story", action="store_true", help="Follow two campaigns through alternate venues, delayed news and restarts")
    subset.add_argument("--screen", action="store_true", help="Check the downtown broadcast on its real facade and the map marker")
    subset.add_argument("--newbay", action="store_true", help="Check New Bay City shops and both island transfers")
    subset.add_argument("--frontages", action="store_true", help="Capture six additional standard building types")
    subset.add_argument("--assets", action="store_true", help="Check close-up models, material channels and destruction")
    subset.add_argument("--lighting", action="store_true", help="Render the lighting presets and fixed-camera comparisons")
    subset.add_argument("--soak", action="store_true", help="Render 30+ minutes of trips and record native and GPU allocations")
    args = cli.parse_args()
    if args.soak and not args.capture:
        cli.error("--soak requires --capture DIRECTORY for a rendered run")
    if args.lighting and not args.capture:
        cli.error("--lighting requires --capture DIRECTORY for a rendered run")
    with check_project() as (dest, run):
        if args.soak:
            for file in ("native_soak.js", "native_soak.gd"):
                shutil.copy2(CHECKS / file, dest)
            with (dest / "runtime/scripts.lst").open("a") as scripts:
                scripts.write("\nnative_soak.js\n")
            run("gameplay_checks.gd", ["--soak"], capture=args.capture, frames=500000,
                size="1360x850", timeout=5400, markers=["[SOAK] end", "[PASS] gameplay checks"])
            return
        if args.lighting:
            shutil.copy2(ROOT / "tests/harness/diagnostics.js", dest)
            with (dest / "runtime/scripts.lst").open("a") as scripts:
                scripts.write("\ndiagnostics.js\n")
            run("gameplay_checks.gd", ["--lighting"], capture=args.capture, frames=1200,
                size="1360x850", timeout=300, markers=["[LIGHT]", "[PASS] gameplay checks"])
            return
        if args.story:
            shutil.copy2(CHECKS / "story_checks.js", dest)
            with (dest / "runtime/scripts.lst").open("a") as scripts:
                scripts.write("\nstory_checks.js\n")
        elif args.assets or args.frontages:
            if args.assets:
                subprocess.run(["node", ROOT / "tools/assets/bake.cjs", "--check"], check=True)
            shutil.copy2(ROOT / "tools/assets/inspect.js", dest / "assets.js")
            with (dest / "runtime/scripts.lst").open("a") as scripts:
                scripts.write("\nassets.js\n")
        else:
            install_checks(dest, args.newbay)
        # Identify any invalid mesh at the JS boundary before Godot attempts
        # to generate tangents. Only the disposable editor copy is instrumented.
        submit = dest / "src/render/submit.js"
        hook = "const mesh=geometry(g,mode,slot,from,len,useColor);"
        submit.write_text(submit.read_text().replace(hook, """
    if(!g._checkedFinite){
      g._checkedFinite=true;
      for(const key of ['normal','position','uv','tangent']){
        const a=g.attributes[key]?.array;
        if(!a)continue;
        for(let i=0;i<a.length;++i)if(!Number.isFinite(a[i])){
          console.warn('invalid '+key+' '+[i,a.length,g.type,o.name,o.parent?.name,o.parent?.parent?.name].join(' / '));
          break;
        }
      }
    }
    """ + hook))
        flags = ["--" + key for key, value in vars(args).items() if key != "capture" and value]
        run("gameplay_checks.gd", flags, capture=args.capture, frames=3000 if args.response else 1500,
            size="1600x900" if args.book else "1360x850", timeout=420, markers=["[PASS] gameplay checks"])
        if args.assets and args.capture:
            subprocess.run(["node", ROOT / "tools/assets/compare.cjs", args.capture], check=True)


if __name__ == "__main__":
    main()
