#!/usr/bin/env python3
"""Run the hospital route against the disposable native game. Optionally save real camera frames."""
import argparse
from pathlib import Path
import subprocess

from host import CHECKS, check_project


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path)
    cli.add_argument("--survey", action="store_true", help="Photograph sections without playing the test route")
    args = cli.parse_args()
    if args.survey and not args.capture:
        cli.error("--survey requires --capture")
    if not args.survey:
        subprocess.run(["node", CHECKS / "hospital_geometry.cjs"], check=True)
    with check_project() as (dest, run):
        script = (CHECKS / "hospital_checks.js").read_text()
        if args.capture:
            # Orthographic only for the cutaways. Leave all normal game cameras alone.
            stage = dest / "runtime/stage.gd"
            lens = "camera.fov = view.fov"
            stage.write_text(stage.read_text().replace(lens, lens + """
	if view.near == 150:
		camera.projection = Camera3D.PROJECTION_ORTHOGONAL
		camera.size = 424.0 * tan(deg_to_rad(view.fov) * .5)""", 1))
            script += "\nTide.captureSections=true;\n"
        if args.survey:
            script = script.replace("it??=route();", """it??=(function*(){
              PlayInput.clear();G.evt=null;G.evtNext=999;VisualSettings.setHour(12.5);
              CITYGAME.goto(727,542);stand(727.5,542.6);
              yield* sections();
            })();""")
        (dest / "hospital_checks.js").write_text(script)
        with (dest / "runtime/scripts.lst").open("a") as scripts:
            scripts.write("\nhospital_checks.js\n")
        runner = dest / "gameplay_checks.gd"
        anchor = '\tif args.has("--soak"):'
        route = '''	frame_time=.033
	tick([["start","home"]],5)
	overlay.visible=false
	for i in 2200:
		tick([["inspect","hospital"]])
		if halted:
			return
		if info.check.finished:
			break
		if info.check.shot:
			print("[HOSPITAL] ",info.check.shot," @ ",info.time)
			overlay.visible=info.check.shot.begins_with("play_")
			await save_frame(info.check.shot,5)
			overlay.visible=false
		elif i%15==0:
			await process_frame
	expect(info.check.finished,"complete all wings")
	await finish_checks(info.check.count)
	return
'''
        runner.write_text(runner.read_text().replace(anchor, route + anchor, 1))
        run("gameplay_checks.gd", [], capture=args.capture, frames=3600,
            size="1600x1000", timeout=340, markers=["[PASS] gameplay checks"])


if __name__ == "__main__":
    main()
