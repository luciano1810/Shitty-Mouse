#!/usr/bin/env python3
"""Photograph generated roofs in an isolated copy of the native game."""
import argparse
from pathlib import Path
import shutil

from host import CHECKS, check_project


ROUTE = r'''
	if args.has("--roof-views"):
		frame_time=.033
		tick([["start","home"]],5)
		overlay.visible=false
		var blocks=args.has("--blocks")
		var views=[]
		for i in 460:
			tick([["inspect","roof-views",blocks]])
			if halted:
				return
			if info.check.finished:
				break
			if info.check.shot:
				var shot=info.check.shot
				print("[ROOF] ",shot)
				views.append(shot)
				await save_frame(shot.name,8)
			elif i%4==0:
				await process_frame
		expect(info.check.finished and info.mode=="play" and views.size()==(9 if blocks else 22),"all roof views")
		var record=FileAccess.open(capture.path_join("views.json"),FileAccess.WRITE)
		record.store_string(JSON.stringify(views,"  "))
		record.close()
		await finish_checks(info.check.count)
		return
'''


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path, default=Path("verification/roof-views"))
    cli.add_argument("--blocks", action="store_true", help="Only photograph the neighboring roofs")
    args = cli.parse_args()
    with check_project() as (dest, run):
        shutil.copy2(CHECKS / "roof_views.js", dest)
        with (dest / "runtime/scripts.lst").open("a") as scripts:
            scripts.write("\nroof_views.js\n")
        driver = dest / "gameplay_checks.gd"
        source = driver.read_text()
        anchor = '\tif args.has("--tvtower"):'
        assert anchor in source
        driver.write_text(source.replace(anchor, ROUTE + anchor, 1))
        flags = ["--roof-views", "--blocks"] if args.blocks else ["--roof-views"]
        run("gameplay_checks.gd", flags, capture=args.capture, frames=900,
            size="1920x1200", timeout=270, markers=["[PASS] gameplay checks"])


if __name__ == "__main__":
    main()
