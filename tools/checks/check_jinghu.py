"""Visit the two Jinghu venues in the native game and optionally capture the views."""
import argparse
from pathlib import Path
import shutil

from host import CHECKS, check_project


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--capture", type=Path)
    args = cli.parse_args()
    with check_project() as (dest, run):
        shutil.copy2(CHECKS / "jinghu_checks.js", dest)
        with (dest / "runtime/scripts.lst").open("a") as scripts:
            scripts.write("\njinghu_checks.js\n")
        run("gameplay_checks.gd", ["--jinghu"], capture=args.capture,
            frames=1000, size="1360x850", timeout=320, markers=["[PASS] gameplay checks"])


if __name__ == "__main__":
    main()
