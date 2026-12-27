"""Photograph the existing hospital from an isolated copy of the city."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'checks'))
from host import ROOT,check_project

with check_project() as (dest,run):
    (dest/'survey.js').write_text("""
Tide.inspect=mode=>{
  VisualSettings.setHour(13);
  const [a,b,fov,x,z]={
   current:[[756.5,24.5,518],[728,7.8,556],42,727,542],
   north:[[721,2.1,540.75],[727.5,2.1,543.3],72,727,542],
   block:[[732,91,531],[731,1,549],46,727,542],
   close:[[753,20,536.65],[728,8.2,556],51,727,542],
   emergency:[[839,23,539],[814,6.5,574],44,813,561]
  }[mode];
  CITYGAME.goto(x,z);
  rat.inv=999;
  const cam=R3.camera.clone();
  cam.position.set(...a);cam.lookAt(...b);cam.aspect=1.5;cam.fov=fov;
  cam.updateProjectionMatrix();cam.updateMatrixWorld(true);Tide.inspectionCamera=cam;
};
Tide.readback=()=>({count:0,errors:[]});
""")
    with (dest/'runtime/scripts.lst').open('a') as scripts:
        scripts.write('\nsurvey.js\n')
    g=dest/'gameplay_checks.gd'
    g.write_text(g.read_text().split('if args.has("--soak"):')[0]+'''tick([["start","home"]],5)
	ui.visible=false
	for label in ["current","north","block","close","emergency"]:
		tick([["inspect",label]],16)
		await save_frame(label,8)
	quit()

func finish_checks(n):
	pass
''')
    run('gameplay_checks.gd',[],capture=ROOT/'output/playwright/hospital/original',
        frames=500,size='1620x1080',timeout=200,markers=[])
