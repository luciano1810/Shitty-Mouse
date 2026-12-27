#!/usr/bin/env python3
"""Check the approved model and walk through a disposable copy of the native game."""
import argparse
from pathlib import Path
import shutil
import subprocess
from host import CHECKS, check_project

# The check driver uses the real map, JSCore, collision solver, actors and rigid bodies.
ROUTE = r'''
	if args.has("--museum"):
		frame_time=.033
		tick([["start","home"]],5)
		if not args.has("--views"):
			tick([["map"]])
			var chart=ui.atlas
			var site=chart.atlas.museum
			var museum=chart.atlas.venues[site.id]
			expect(museum.door==Vector2(638.5,567.5) and museum.symbol=="museum","museum map gate and symbol")
			for view in [0,2,3]:
				chart.set_layer(view)
				tick()
				chart.focus=Vector2(639.,576.)
				chart.zoom=14.
				chart.indoor=false
				chart.details=true
				await sample("map_"+str(view))
				chart.choose(chart.project(museum.bounds.get_center()))
				expect(commands==[["waypoint",638.5,567.5,"潮湾自然博物馆",null,null]],"museum navigation "+str(view)+" "+str(commands))
				commands.clear()
			chart.set_layer(0)
			tick([["map"]])
		overlay.visible=false
		var props={}
		var gaps=0
		var checked_frames=0
		var survey=not args.has("--views")
		for i in 2300:
			tick([["inspect","museum"]])
			if halted:
				return
			if survey and info.has("physics"):
				for row in info.physics.get("cargoViews",[]):
					if row[1]=="carton" and row[2]>613 and row[2]<666 and row[4]>568 and row[4]<586:
						props[int(row[0])]=true
				if not props.is_empty():
					checked_frames+=1
					for id in props:
						var proxy=world.cargo_views.get(id)
						var body=world.bodies.get(id)
						if (proxy!=null)==(body!=null) or not (proxy if proxy else body).visible:
							gaps+=1
				if info.check.shot=="panorama":
					survey=false
			if info.check.finished:
				break
			if info.check.shot:
				print("[MUSEUM] ",info.check.shot," @ ",info.time)
				overlay.visible=info.check.shot.begins_with("play_")
				await save_frame(info.check.shot,5)
				overlay.visible=false
			elif i%10==0:
				await process_frame
		if not args.has("--views"):
			print("[MUSEUM] tracked ",props.size()," parcels for ",checked_frames," frames, missing or duplicated ",gaps)
			expect(checked_frames>400 and props.size()>=4 and gaps==0,"one visible model per parcel throughout museum traversal")
		expect(info.check.finished and info.mode=="play","complete museum route")
		await finish_checks(info.check.count)
		return
'''

def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path)
    cli.add_argument("--views", action="store_true", help="Focus on gallery and stair cameras")
    args = cli.parse_args()
    model = subprocess.run(["node", CHECKS / "museum_design.cjs"])
    with check_project() as (dest, run):
        shutil.copy2(CHECKS / "museum_checks.js", dest)
        if args.views:
            with (dest / "museum_checks.js").open("a") as js:
                js.write("\nTide.museumViewsOnly=true;\n")
        with (dest / "runtime/scripts.lst").open("a") as scripts:
            scripts.write("\nmuseum_checks.js\n")
        driver = dest / "gameplay_checks.gd"
        anchor = '\tif args.has("--tvtower"):'
        assert anchor in driver.read_text()
        driver.write_text(driver.read_text().replace(anchor, ROUTE + anchor, 1))
        run("gameplay_checks.gd", ["--museum"] + (["--views"] if args.views else []), capture=args.capture, frames=2900,
            size="1440x900", timeout=540, markers=["[PASS] gameplay checks"])
    model.check_returncode()

if __name__ == "__main__":
    main()
