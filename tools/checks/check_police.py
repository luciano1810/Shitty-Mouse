"""Check the police station in an isolated copy of the native game."""
import argparse
from pathlib import Path
import shutil

from host import CHECKS, check_project

if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path, help="Save the map and in-game views here")
    args = cli.parse_args()
    with check_project() as (dest, run):
        shutil.copy2(CHECKS / "police_checks.js", dest)
        with (dest / "runtime/scripts.lst").open("a") as scripts:
            scripts.write("\npolice_checks.js\n")
        run("gameplay_checks.gd", ["--police"], capture=args.capture, frames=4700,
            size="1440x900", timeout=520, markers=["[PASS] gameplay checks"])
