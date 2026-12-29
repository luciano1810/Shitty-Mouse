#!/usr/bin/env python3
"""Walk station entries and exercise the camera and damage on a disposable game save."""
import argparse
from pathlib import Path
import shutil

from host import CHECKS, check_project

ROUTE = r'''
	if args.has("--stations"):
		frame_time=.033
		tick([["start","home"]],5)
		overlay.visible=false
		for i in 400:
			tick([["inspect","stations"]])
			if halted:
				return
			var audit=info.check
			if audit.shot and capture:
				print("[STATIONS] ",audit.shot)
				await save_frame(audit.shot,5)
			elif i%6==0:
				await process_frame
			if audit.finished:
				break
		expect(info.check.finished and info.mode=="play","station route finished")
		await finish_checks(info.check.count)
		return
'''


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path, help="Save native screenshots and the game log")
    args = cli.parse_args()
    with check_project() as (dest, run):
        shutil.copy2(CHECKS / "station_checks.js", dest)
        with (dest / "runtime/scripts.lst").open("a") as scripts:
            scripts.write("\nstation_checks.js\n")
        service = dest / "src/app/transit/rail/service.js"
        hook = "Object.assign(Tide,{selectRail:choose,"
        assert hook in service.read_text()
        service.write_text(service.read_text().replace(
            hook, "Tide.stationTest={session,access,cabins,frame,capture:" +
            ("true" if args.capture else "false") + "};\n  " + hook, 1).replace(
            "session.env=env;", """session.env=env;
    const renderPanel=env.panel;
    Tide.stationPanels=[];
    env.panel=(...args)=>{
      Tide.stationPanels.push(args);
      return renderPanel(...args);
    };""", 1))
        driver = dest / "gameplay_checks.gd"
        anchor = '\tif args.has("--tvtower"):'
        assert anchor in driver.read_text()
        driver.write_text(driver.read_text().replace(anchor, ROUTE + anchor, 1))
        run("gameplay_checks.gd", ["--stations"], capture=args.capture, frames=1900,
            size="1440x900", timeout=360, markers=["[PASS] gameplay checks"])


if __name__ == "__main__":
    main()
