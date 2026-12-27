#!/usr/bin/env python3
"""Exercise the tower in an isolated native game, optionally saving the live views."""
import argparse
from pathlib import Path
import shutil

from host import CHECKS, check_project


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path, help="Directory for Godot screenshots")
    cli.add_argument("--map-only", action="store_true", help="Check the native landmark and map controls")
    args = cli.parse_args()
    if args.map_only and not args.capture:
        cli.error("--map-only requires --capture for the rendered map")
    with check_project() as (dest, run):
        if args.map_only:
            run("gameplay_checks.gd", ["--tower-map"], capture=args.capture, frames=1200,
                size="1920x1200", timeout=240, markers=["[PASS] gameplay checks"])
            return
        shutil.copy2(CHECKS / "tvtower_checks.js", dest)
        with (dest / "runtime/scripts.lst").open("a") as scripts:
            scripts.write("\ntvtower_checks.js\n")
        run("gameplay_checks.gd", ["--tvtower"], capture=args.capture, frames=2850,
            size="1360x850", timeout=360, markers=["[PASS] gameplay checks"])


if __name__ == "__main__":
    main()
