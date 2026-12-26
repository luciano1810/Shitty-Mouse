"""Exercise the score logic and the live game mixer without changing user data."""
import argparse
from pathlib import Path
import shutil
import subprocess

from host import CHECKS, ROOT, check_project


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", type=Path, help="save the master and effects buses as WAVs")
    parser.add_argument("--full-loop", action="store_true", help="also observe a natural 32-bar wrap")
    args = parser.parse_args()
    subprocess.run(["node", "tools/checks/verify_wildlife.cjs", "tools/checks/check_music.js"],
                   cwd=ROOT, check=True)
    with check_project() as (dest, run):
        for name in ("check_music.gd", "music_scene.js"):
            shutil.copy2(CHECKS / name, dest)
        with (dest / "runtime/scripts.lst").open("a") as manifest:
            manifest.write("\nmusic_scene.js\n")
        flags = ["--full-loop"] if args.full_loop else []
        if args.record:
            args.record.mkdir(parents=True, exist_ok=True)
            flags += ["--record", str(args.record.resolve())]
        run("check_music.gd", flags, capture=None, frames=None, size="1360x850",
            timeout=190, realtime=True, markers=["[Music] PASS"])


if __name__ == "__main__":
    main()
