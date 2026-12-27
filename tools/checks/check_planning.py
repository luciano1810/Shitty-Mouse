#!/usr/bin/env python3
"""Walk the four gallery levels in a disposable native game, then inspect the city map."""
import argparse
from pathlib import Path
import shutil
from host import CHECKS, check_project


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path, help="Save an in-game map and street view")
    args = cli.parse_args()
    with check_project() as (dest, run):
        shutil.copy2(CHECKS / "planning_checks.js", dest)
        with (dest / "runtime/scripts.lst").open("a") as scripts:
            scripts.write("\nplanning_checks.js\n")
        host = dest / "gameplay_checks.gd"
        branch = '''if args.has("--planning"):
		frame_time=.033
		tick([["start","home"]],5)
		for i in 840:
			tick([["inspect","planning"]])
			if halted:
				return
			if info.check.shot:
				overlay.visible=false
				await save_frame(info.check.shot,5)
				overlay.visible=true
			if info.check.finished:
				break
			if i%12==0:
				await process_frame
		expect(info.check.finished,"finish gallery walk")
		await sample("return")
		tick([["map"]])
		var chart=ui.atlas
		var site=chart.atlas.planningHall
		var hall=chart.atlas.venues[site.id]
		expect(hall.symbol=="gallery" and hall.bounds==Rect2(704,518,16,12),"atlas and parcel")
		expect(hall.door==Vector2(710.5,530.5),"route to south entrance")
		chart.set_layer(0)
		tick()
		chart.indoor=false
		chart.focus=Vector2(712,533)
		chart.zoom=14.
		await sample("atlas")
		if capture:
			expect(chart.venue_hits.filter(func(t):return t[1].id==site.id).size()==1,"one planning hall label")
		await finish_checks(info.check.count)
		return
	'''
        key = 'if args.has("--soak"):'
        host.write_text(host.read_text().replace(key, branch+key, 1))
        run("gameplay_checks.gd", ["--planning"], capture=args.capture, frames=1700,
            size="1440x960", timeout=270, markers=["[PASS] gameplay checks"])


if __name__ == "__main__":
    main()
