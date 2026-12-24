#!/usr/bin/env python3
"""Check the ferry, remote shore, airport and city front in an isolated copy."""
from pathlib import Path
import argparse
import shutil

from host import CHECKS, ROOT, check_project


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--capture', type=Path)
    parser.add_argument('--parts', nargs='+', choices=('shore', 'soles', 'ocean', 'coast', 'wreck', 'wave', 'boarding', 'return', 'flight'))
    parser.add_argument('--film', action='store_true', help='record gameplay and 32 kHz mixer cues with --capture')
    args = parser.parse_args()
    with check_project() as (dest, run):
        shutil.copy2(ROOT / 'tests/harness/diagnostics.js', dest)
        scripts = ['ground_checks.js', 'island_checks.js', 'flight_checks.js']
        for name in ['island_checks.gd', *scripts]:
            shutil.copy2(CHECKS / name, dest)
        with (dest / 'runtime/scripts.lst').open('a') as manifest:
            manifest.write('\ndiagnostics.js\n' + '\n'.join(scripts) + '\n')
        if args.film and args.capture:
            # The editor uses a dummy driver. Replay each frame's original
            # commands through native/sound.cpp to render clock-locked audio.
            tap = """Tide.fxLog=[];
Tide.logCue=(...a)=>{
  Tide.fxLog.push(a.map(v=>Number.isFinite(v)?v:0).join(' '));
  return __bridge(...a);
};
"""
            for audio in (dest / 'src/audio').glob('*.js'):
                js = audio.read_text()
                prefix = tap if audio.name == 'core.js' else ''
                audio.write_text(prefix + js.replace('__bridge(6,', 'Tide.logCue(6,').replace('__bridge(7,', 'Tide.logCue(7,'))
            with (dest / 'flight_checks.js').open('a') as js_file:
                js_file.write('\n{const read=Tide.readback; Tide.readback=()=>({...read(),audio:Tide.fxLog.splice(0)});}\n')
        flags = ['--film'] if args.capture and args.film else []
        if args.parts:
            flags += ['--parts', *args.parts]
        run('island_checks.gd', flags, capture=args.capture, frames=12600, size='1920x1200',
            timeout=1350, markers=['[ISLANDS]', '[PASS]'])


if __name__ == '__main__':
    main()
