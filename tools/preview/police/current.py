"""Photograph the live block without writing to the player's save or main project."""
from pathlib import Path
import os, subprocess, sys, tempfile
root = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(root / 'tools'))
from build.project import stage_project

# Preserve the original block photographs used in the before/after comparison.
out = root / 'verification/police/site'
out.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory(prefix='tide-precinct-') as directory:
    dest = Path(directory)
    stage_project(dest, checks=True)
    cfg = dest / 'project.godot'
    cfg.write_text(cfg.read_text().replace('config/custom_user_dir_name="Tide Bay/Shitty Mouse"',
                                          f'config/custom_user_dir_name="{dest.name}"'))
    (dest / 'survey.js').write_text("""
    Tide.inspect=name=>{
      VisualSettings.setHour(13);
      CITYGAME.goto(510,749);
      rat.inv=999;
      const [eye,target,fov]={
        current:[[533,36,775],[513,4.5,735],46],
        aerial:[[513,74,740.1],[513,0,740],51],
        corner:[[490,21,765],[513,5,739],54],
        skyline:[[497,54,783],[511,4,735],48]
      }[name];
      const c=R3.camera.clone();
      c.position.set(...eye);c.lookAt(...target);c.fov=fov;c.aspect=1.5;
      c.updateProjectionMatrix();c.updateMatrixWorld(true);
      Tide.inspectionCamera=c;
    };
    Tide.readback=()=>({count:0,errors:[]});
    """)
    with (dest / 'runtime/scripts.lst').open('a') as f:
        f.write('\nsurvey.js\n')
    host=(root/'tools/checks/gameplay_checks.gd').read_text().split('if args.has("--soak"):')[0]
    (dest/'survey.gd').write_text(host+'''tick([["start","home"]],5)
	ui.visible=false
	for label in ["current","aerial","corner","skyline"]:
		tick([["inspect",label]],14)
		await save_frame(label,7)
	quit()
func finish_checks(_n):
	pass
''')
    engine=Path(os.environ.get('GODOT','/Applications/Godot.app'))
    if engine.is_dir():
        engine/='Contents/MacOS/Godot'
    subprocess.run([engine,'--path',directory,'--log-file',out/'survey.log','--audio-driver','Dummy',
                    '--fixed-fps','60','--quit-after','500','--resolution','1800x1200','--windowed',
                    '--position','4200,120','--disable-vsync','--script','res://survey.gd','--',out],
                   cwd=dest, env=dict(os.environ,HOME=directory,XDG_DATA_HOME=directory,XDG_CACHE_HOME=directory),
                   timeout=240, check=True)
