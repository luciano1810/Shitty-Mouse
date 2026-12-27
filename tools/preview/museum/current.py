"""Capture the original building in an isolated copy of the current game."""
from pathlib import Path
import os, shutil, subprocess, sys, tempfile
root=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(root/'tools'))
from build.project import stage_project

# Identical lens and crop for all requested game views. No change to the save or project.
capture=root/'output/playwright/museum/current'
capture.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='jinghu-museum-') as tmp:
    dest=Path(tmp)
    stage_project(dest,checks=True)
    cfg=dest/'project.godot'
    cfg.write_text(cfg.read_text().replace('config/custom_user_dir_name="Tide Bay/Shitty Mouse"',
                                          f'config/custom_user_dir_name="{dest.name}"'))
    (dest/'camera.js').write_text("""
    Tide.inspect=(name)=>{
      VisualSettings.setHour(12.5);
      CITYGAME.goto(639,566.8);
      rat.inv=999;
      const [a,b,fov]={
        corner:[[654,24,548],[639,6,576],46],
        roof:[[639,62,576.9],[639,0,577],46],
        front:[[638,5.2,559.76],[638.55,4,569],76],
        facade:[[640,18.6,548],[639,6.9,575],44],
        entry:[[647,3.5,560.4],[639,3.15,568.01],67],
        high:[[661,33,542],[639,6,576],43]
      }[name];
      const cam=R3.camera.clone();
      cam.position.set(...a);cam.lookAt(...b);
      cam.fov=fov;cam.aspect=1.5;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
      Tide.inspectionCamera=cam;
    }
    Tide.readback=()=>({count:0,errors:[]});
    """)
    with (dest/'runtime/scripts.lst').open('a') as f:f.write('\ncamera.js\n')
    host=(root/'tools/checks/gameplay_checks.gd').read_text().split('if args.has("--soak"):')[0]
    (dest/'camera.gd').write_text(host+'''tick([["start","home"]],5)
	ui.visible=false
	for label in ["corner","roof","front","facade","entry","high"]:
		tick([["inspect",label]],13)
		await save_frame(label,6)
	quit()
func finish_checks(_n):
	pass
''')
    engine=Path(os.environ.get('GODOT','/Applications/Godot.app'))
    if engine.is_dir(): engine/='Contents/MacOS/Godot'
    subprocess.run([engine,'--path',tmp,'--log-file',capture/'current.log','--audio-driver','Dummy',
                    '--fixed-fps','60','--quit-after','500','--resolution','1620x1080','--windowed',
                    '--position','4200,120','--disable-vsync','--script','res://camera.gd','--',capture],
                   cwd=tmp,env=dict(os.environ,HOME=tmp,XDG_DATA_HOME=tmp,XDG_CACHE_HOME=tmp),
                   timeout=160,check=True)

out=root/'docs/museum'
out.mkdir(exist_ok=True,parents=True)
shutil.copy2(capture/'high.png',out/'current.png')
