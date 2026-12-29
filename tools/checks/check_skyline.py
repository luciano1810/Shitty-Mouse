#!/usr/bin/env python3
"""Exercise each landmark and its fitted floors in the native game on a disposable save."""
import argparse
import json
from pathlib import Path
import shutil

from host import CHECKS, check_project


FLOORS = dict(exchange=40, dawn=28, galaxy=27, gate=26, iron=26, civic=25, bay=34, marine=20, moon=14)

ROUTE = r'''
	if args.has("--skyline"):
		frame_time=.033
		tick([["start","home"]],5)
		overlay.visible=false
		var progress=""
		var seen={}
		var shots=[]
		for i in 5200:
			tick([["inspect","skyline"]])
			if halted:
				return
			var audit=info.check
			if audit.status!=progress:
				progress=audit.status
				print("[SKYLINE] ",progress,"    ",int(audit.count)," checks, ",failures," failed")
			for raw_id in audit.cargo:
				var id=int(raw_id)
				var body=world.bodies.get(id)
				var proxy=world.cargo_views.get(id)
				expect((body!=null)!=(proxy!=null) and (body if body else proxy).visible,
					progress+" cargo missing or duplicated "+str(id))
				seen[id]=true
			if audit.shot:
				print("[SKYLINE] capture ",audit.shot)
				await save_frame(audit.shot,5)
				shots.append(audit.shot)
			elif i%6==0:
				await process_frame
			if audit.finished:
				break
		expect(info.check.finished and (info.mode=="play" or info.check.totals.get("fatal",false)),"complete skyline survey")
		var report=info.check.totals
		report["cargo_views"]=seen.size()
		report["screenshots"]=shots
		report["checks"]=int(info.check.count)+assertions
		report["failures"]=failures
		print("[SKYLINE RESULT] ",JSON.stringify(report))
		if capture:
			var report_file=FileAccess.open(capture.path_join("skyline-report.json"),FileAccess.WRITE)
			report_file.store_string(JSON.stringify(report,"  "))
			report_file.close()
		await finish_checks(info.check.count)
		return
'''


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path, help="Save in-game PNGs, the native log and JSON counts")
    subset = cli.add_mutually_exclusive_group()
    subset.add_argument("--buildings", nargs="+", choices=FLOORS, help="Run the listed buildings in order")
    subset.add_argument("--start", choices=FLOORS, help="Start at this building and continue in study order")
    focus = cli.add_mutually_exclusive_group()
    focus.add_argument("--level", type=int, help="Zero-based floor index for diagnostics, e.g. 6 for F7")
    focus.add_argument("--trip-only", action="store_true", help="Only check entrances, stairs and lifts")
    focus.add_argument("--edges", action="store_true", help="Only inspect window rims and stairwell visibility")
    focus.add_argument("--exits", action="store_true", help="Check ramp shoulders, rail jumps and exits through broken walls")
    cli.add_argument("--timeout", type=int, default=1200, help="Native survey timeout in seconds")
    args = cli.parse_args()
    if (args.edges or args.exits) and (args.buildings or args.start):
        cli.error("--edges and --exits use fixed locations")
    keys = args.buildings or list(FLOORS)
    if args.start:
        keys = keys[keys.index(args.start):]
    if len(set(keys)) != len(keys):
        cli.error("Choose each building once")
    if args.level is not None and not 0 <= args.level < min(FLOORS[k] for k in keys):
        cli.error("--level must exist in all selected buildings")
    options = dict(floors={k: FLOORS[k] for k in keys}, level=args.level,
                   tripOnly=args.trip_only, edges=args.edges, exits=args.exits, capture=bool(args.capture))
    with check_project() as (dest, run):
        helpers = ["skyline_people.js", "skyline_story.js", "skyline_travel.js", "skyline_checks.js"]
        if args.edges:
            helpers.insert(0, "skyline_edges.js")
        if args.exits:
            helpers.insert(0, "skyline_exits.js")
        for name in helpers:
            shutil.copy2(CHECKS / name, dest)
        with (dest / "skyline_checks.js").open("a") as js:
            js.write("\nTide.skylineSurvey=" + json.dumps(options) + ";\n")
        with (dest / "runtime/scripts.lst").open("a") as scripts:
            scripts.write("\n" + "\n".join(helpers) + "\n")
        driver = dest / "gameplay_checks.gd"
        anchor = '\tif args.has("--tvtower"):'
        assert anchor in driver.read_text()
        driver.write_text(driver.read_text().replace(anchor, ROUTE + anchor, 1))
        run("gameplay_checks.gd", ["--skyline"], capture=args.capture, frames=6000,
            size="1440x900", timeout=args.timeout,
            markers=["[SKYLINE RESULT]", "[PASS] gameplay checks"])


if __name__ == "__main__":
    main()
