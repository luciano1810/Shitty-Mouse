#!/usr/bin/env python3
"""Inspect the six floors of 湾心里, the 西关 transfers and the clock incident."""
import argparse
from pathlib import Path
import shutil

from host import CHECKS, check_project


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path, help="Save native Godot screenshots to this directory")
    cli.add_argument("--workshop", action="store_true", help="Only visit the 5F repair shop")
    args = cli.parse_args()
    with check_project() as (dest, run):
        shutil.copy2(CHECKS / "wanxinli_checks.js", dest)
        with (dest / "runtime/scripts.lst").open("a") as scripts:
            scripts.write("\nwanxinli_checks.js\n")
        flags = ["--wanxinli", "--workshop"] if args.workshop else ["--wanxinli"]
        run("gameplay_checks.gd", flags, capture=args.capture, frames=1500,
            size="1360x850", timeout=420, markers=["[PASS] gameplay checks"])


if __name__ == "__main__":
    main()
