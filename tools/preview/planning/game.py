"""Photograph the actual game in a disposable editor project, without changing the player's save."""
from pathlib import Path
import sys
import json

root=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(root/'tools/checks'))
from host import check_project

out=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'output/playwright/planning/game'
photos=sys.argv[2:] or ('day home east night face walk entry garden block lobby reception stair landing '
                      'harbour ferry plan1 model city bay skyline plan2 train rail bridge coach plan3 '
                      'future office studio district street desk plan4').split()
with check_project() as (dest,run):
    (dest/'gallery_photos.js').write_text("""
Tide.inspect=name=>{
  VisualSettings.setHour(name==='night'?21.5:12.5);
  CITYGAME.goto(710,530);
  rat.inv=999;
  // Use the design camera axes. Bring the exterior view in front of the new hospital wing.
  function design(x,y,z,az,el,span,fov){
    const r=span/(2*Math.tan(fov*Math.PI/360));
    x+=712;z+=524;
    return [[x+Math.sin(az)*Math.cos(el)*r,y+Math.sin(el)*r,z+Math.cos(az)*Math.cos(el)*r],[x,y,z],fov];
  }
  // The native near plane cuts just beneath the ceiling. Keep the live scene, floor openings,
  // furnishing batches, lighting, cover and visitors intact, including the stair from below.
  const plan=i=>[[712,26.8+3.2*i,524.001],[712,3.2*i,524],29.3,i,23.79];
  const [at,focus,fov,level,near]={
    home:design(0,5.56,.35,.62,.32,25.14,61),
    entry:design(-.44,2.28,5.88,-.42,-.072,8.89,50),
    garden:design(0,11.48,0,-.603,.81,20.37,34),
    lobby:[[710.53,1.77,529.65],[711.55,1.22,522.18],66,0],
    reception:[[707.94,1.84,528.79],[707.55,1.14,525.46],54,0],
    harbour:[...design(.5,1.11,-4.02,.255,.455,4.42,57),0],
    bay:[[712.23,6.137,529.77],[712,4.19,525.98],73,1],
    rail:[[712.08,8.45,529.81],[712,7.651,526],87,2],
    // Preserve the reference lens and elevation, cutting past the southern glazing.
    bridge:[...design(0,7.651,2,.136,.151,6.54,34),2,8.28],
    district:[...design(0,10.64,1.48,.56,.47,4.64,58),3],
    ferry:[[713.25,1.68,521.89],[713.96,1.073,520.32],37,0],
    skyline:[[712.42,5.62,527.55],[711.64,4.24,525.82],46,1],
    coach:[[712.69,8.26,527.85],[711.68,7.805,526],39,2],
    street:[[712.68,11.53,527.59],[712,10.818,525.52],41,3],
    desk:[[714.26,11.04,520.69],[715.42,10.583,519.67],41,3],
    plan1:plan(0),plan2:plan(1),plan3:plan(2),plan4:plan(3),
    stair:[[715.11,1.66,525.63],[718.53,1.62,520.62],58,0],
    office:[[712.15,11.16,523.15],[715.47,10.81,519.72],62,3],
    studio:[[712.1,11.44,523.65],[715.51,10.73,519.39],58,3],
    day:[[696.7,15.45,540.82],[712,6.45,524],53],
    east:[[726.86,17.6,540.46],[712,6.34,524],53],
    night:[[726.86,17.6,540.46],[712,6.34,524],53],
    face:[[710.53,11.42,541.36],[712,6.13,524],58],
    walk:[[707.36,1.78,534.15],[710.52,1.56,530],65],
    block:[[705,77,536.04],[705,0,536],56],
    landing:[[714.6,2.51,524.2],[712.68,1.15,520.24],61,0],
    model:[[713.4,5.97,529.55],[712,4.25,525.94],65,1],
    city:[[710.32,5.92,522.53],[712.3,4.29,526.06],63,1],
    train:[[706,8.65,528.9],[712,7.6,526],52,2],
    future:[[715.14,12.21,528.42],[712,10.55,525.51],55,3]
  }[name];
  if(level!==undefined){
    if(!CITYGAME.enterBuilding(PlanningHall.id,level)||G.inBuilding?.level!==level)
      throw Error('Cannot enter gallery floor '+level);
    const p=CITYGAME.current().plan;
    console.log('PLANNING',name,level,p.objs.filter(o=>o.galleryTitle).length,p.activities.map(q=>q.theme).join(','),G.npcs.map(n=>n.kindName).join(',').slice(0,160));
  }
  const cam=new THREE.PerspectiveCamera(fov,1.5,near??.055,1250);
  cam.position.set(...at);cam.lookAt(...focus);cam.updateMatrixWorld(true);
  Tide.inspectionCamera=cam;Tide.editorPreview=true;
};
Tide.readback=()=>({count:0,errors:[]});
""")
    with (dest/'runtime/scripts.lst').open('a') as f:
        f.write('\ngallery_photos.js\n')
    host=dest/'gameplay_checks.gd'
    host.write_text(host.read_text().split('if args.has("--soak"):')[0]+'''tick([["start","home"]],5)
	ui.visible=false
	for label in ''' + json.dumps(photos) + ''':
		tick([["inspect",label]],17)
		await save_frame(label,7)
	print("Gallery photographs complete")
	quit()
func finish_checks(_n):
	pass
''')
    run('gameplay_checks.gd',[],capture=out,frames=1300,size='1620x1080',
        timeout=320,markers=['Gallery photographs complete'])
