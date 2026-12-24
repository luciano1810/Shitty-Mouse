#!/usr/bin/env python3
"""Check the ferry, remote shore, airport and city front in an isolated copy."""
from pathlib import Path
import argparse
import os
import shutil
import subprocess
import tempfile


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--capture', type=Path)
    parser.add_argument('--parts', nargs='+', choices=('shore', 'soles', 'ocean', 'coast', 'wreck', 'wave', 'boarding', 'return', 'flight'))
    parser.add_argument('--film', action='store_true', help='record gameplay and 32 kHz mixer cues with --capture')
    args = parser.parse_args()
    src = Path(__file__).resolve().parents[1]
    subprocess.run(["node", src / "tools/build/scripts.cjs"], check=True)
    engine = Path(os.environ.get('GODOT', '/Applications/Godot.app'))
    if engine.is_dir():
        engine = engine / 'Contents/MacOS/Godot'
    with tempfile.TemporaryDirectory(prefix='tide-isles-check-') as path:
        dest = Path(path)
        for name in ['project.godot', 'main.tscn', 'game', 'src', 'bin', 'runtime', 'ui', 'shaders', '.godot']:
            item = src / name
            if item.exists():
                (shutil.copytree if item.is_dir() else shutil.copy2)(item, dest / name)
        env = dict(os.environ, HOME=path, XDG_CACHE_HOME=path, XDG_DATA_HOME=path)
        cfg = dest / 'project.godot'
        cfg.write_text(cfg.read_text().replace('config/custom_user_dir_name="Tide Bay/Shitty Mouse"',
                                               'config/custom_user_dir_name="'+dest.name+'"'))
        (dest / 'tools').mkdir()
        shutil.copy2(src / 'tests/harness/diagnostics.js', dest / 'tools/diagnostics.js')
        for name in ['gameplay_checks.gd', 'island_checks.gd', 'ground_checks.js', 'island_checks.js', 'flight_checks.js']:
            shutil.copy2(src / 'tools' / name, dest / 'tools' / name)
        with (dest / 'runtime/scripts.lst').open('a') as manifest:
            manifest.write('\ntools/diagnostics.js\ntools/ground_checks.js\ntools/island_checks.js\ntools/flight_checks.js\n')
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
            with (dest / 'tools/flight_checks.js').open('a') as js_file:
                js_file.write('\n{const read=Tide.readback; Tide.readback=()=>({...read(),audio:Tide.fxLog.splice(0)});}\n')
        log = dest / 'check.log'
        base = [str(engine), '--path', path, '--log-file', str(log), '--audio-driver', 'Dummy']
        if not (dest / '.godot/extension_list.cfg').exists() or not (dest / '.godot/imported').exists():
            subprocess.run(base + ['--headless', '--import'], check=True, env=env, timeout=160)
        cmd = base + ['--fixed-fps', '60', '--quit-after', '12600', '--resolution', '1920x1200',
                      '--script', 'res://tools/island_checks.gd']
        if args.capture:
            args.capture.mkdir(exist_ok=True, parents=True)
            cmd += ['--windowed', '--position', '4200,120', '--disable-vsync', '--', str(args.capture.resolve())]
            if args.film:
                cmd += ['--film']
        else:
            cmd += ['--headless']
        if args.parts:
            if '--' not in cmd:
                cmd += ['--']
            cmd += ['--parts'] + args.parts
        result = subprocess.run(cmd, env=env, timeout=1350)
        transcript = log.read_text()
        if args.capture:
            shutil.copy2(log, args.capture / 'check.log')
        if result.returncode or any(fault in transcript for fault in ['ERROR:', '[FAIL]']) or '[ISLANDS]' not in transcript or '[PASS]' not in transcript:
            raise SystemExit('Island checks unsuccessful')


if __name__ == '__main__':
    main()
