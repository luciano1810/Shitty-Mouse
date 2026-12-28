"""城市场景离线取景。一次写入，每个画面用一个独立的机位。"""
import os,sys,json,subprocess as sp,shutil,tempfile
from pathlib import Path
here=Path(__file__).resolve().parent
root=Path(os.environ['PROJECT']) if 'PROJECT'in os.environ else here.parents[2]
sys.path.insert(0,str(root/'tools'))
from build.project import stage_project
photos=here/'cityplates';photos.mkdir(exist_ok=True)
# 图名、镜头、落点、垂直视场、时刻
visits=[
 ('coverport',(1055,127,548),(668,90,73),43.6,17.76),
 ('beacon',(782,100,395),(727,95,196),58,10.7),
 ('balcony',(731.8,147.51,202.6),(1262,32,380),24.8,14.35),
 ('exchangeview',(718.48,147.47,196.39),(551,91,235),49,16.42),
 ('riverfront',(632,87,-101),(598,57,140),39.5,17.52),
 ('eveningline',(779,84,66),(653,49,159),53.5,17.12),
 ('sailcentre',(1307,101,194),(1298,38,406),51,14.7),
 ('tidetheatre',(927,41,673),(975,15,744),38,17.41),
 ('threeports',(1179,77,132),(1100,17,303),41.4,17.72),
 ('twoisles',(1169,12.5,755),(1143,7,701),23.5,13.25),
 ('shiphall',(1342,46,690),(1289,7,652),39,14.12),
 ('mirrorwater',(724,9.6,476),(766,8,407),36.8,14.3),
 ('parkdistrict',(877,146,553),(696,5,437),42.5,16.9),
 ('stadiumplaza',(558,46.5,500),(612,10.5,447),39.3,12.1),
 ('theatrefront',(756.5,13.8,442),(772,6.6,404),35,16.3),
 ('southskylight',(668,21.6,619.5),(638,9.01,578),37.36,10.7),
 ('museumwalk',(556,7.74,560),(640,7.35,572),26.6,15.84),
 ('strait',(623,89,783),(689,9,537),34.45,16.09),
 ('quay',(488,32.2,775),(510,7.46,732),44.5,17.13),
 ('watch',(525,11.43,723.1),(673,13.2,568),30.54,10.13),
 ('yardfront',(-127,34.43,551.35),(-80.45,10.2,588.31),41,14.32),
 ('jetway',(1503,32.7,523),(1431,6.1,566),35.7,14.6),
 ('publicgarden',(604.9,53.22,96.5),(621,52,112.7),46,15.85),
 ('moonwater',(959,16.24,721.2),(951.2,10.84,733.7),42.8,11.16),
 ('seabridge',(1201.1,62.47,393.84),(1179.5,60.25,389.5),45.5,9.5),
 ('marineglass',(1432.,50.1,427),(1416,41.8,407.6),43.78,9.8),
 ('lantern',(530,134,243),(557,133,270),43.7,18.12),
 ('pool',(671.8,118.75,97.7),(661.5,106.34,113),47.6,11.5),
 ('roomfold',(827.94,63.13,95.61),(849.2,51,112.1),49.17,16.57),
 ('bark',(566.6,38.35,134.3),(582.4,28.41,152.15),47.8,13.37),
 ('ribbon',(539.1,57.5,99.1),(554,52.9,113.75),42.3,14.67),
]
def make():
 js=r"""
(()=>{
  let shot=null;
  const frames=SERIES;
  Tide.inspect=(action,i)=>{
    const [name,pos,aim,fov,hour]=frames[i];
    if(i===0){PlayInput.clear();G.evt=null;G.evtNext=990;VisualSettings.configure({level:3,dynamic:false,cycle:0});
    CITYGAME.goto(184,457);WX.set('clear',{instant:true});}
    VisualSettings.setHour(hour);rat.inv=120;
    Tide.editorPreview=true;
    const cam=Tide.inspectionCamera=new THREE.PerspectiveCamera(fov,1.6,.068,2028);
    cam.position.set(...pos);cam.lookAt(new THREE.Vector3(...aim));cam.updateMatrixWorld(true);Tide.redraw=true;
    shot={name,pos,aim,fov,hour};
  };
  Tide.readback=()=>({shot});
})();
"""
 gd=r'''
	if args.has("--city-folio"):
		tick([["start","home"]],5)
		overlay.visible=false
		for i in COUNT:
			tick([["inspect","frame",i]],14)
			if halted:
				return
			var frame_id=info.check.shot.name
			print("[ATLAS] ",frame_id)
			await save_frame(frame_id,9)
		await finish_checks(0)
		return
'''
 # 只在临时拷贝内组装原生画面。所有改动随临时工程关闭而消失。
 todo=[t for t in visits if not (photos/(t[0]+'.png')).exists() and (len(sys.argv)<2 or t[0] in sys.argv[1:])]
 if not todo:return
 with tempfile.TemporaryDirectory(prefix='tide-atlas-')as tmp:
  dest=Path(tmp);stage_project(dest,checks=True)
  env=dict(os.environ,HOME=tmp,XDG_DATA_HOME=tmp,XDG_CACHE_HOME=tmp)
  cfg=dest/'project.godot';cfg.write_text(cfg.read_text().replace('config/custom_user_dir_name="Tide Bay/Shitty Mouse"',f'config/custom_user_dir_name="{dest.name}"'))
  (dest/'photo.js').write_text(js.replace('SERIES',json.dumps(todo)))
  with (dest/'runtime/scripts.lst').open('a') as out:out.write('\nphoto.js\n')
  g=(root/'tools/checks/gameplay_checks.gd').read_text()
  marker='\tif args.has("--tvtower"):'
  assert marker in g
  (dest/'album.gd').write_text(g.replace(marker,gd.replace('COUNT',str(len(todo)))+marker,1))
  base=['/Applications/Godot.app/Contents/MacOS/Godot','--path',tmp,'--log-file',str(here/'stage.log'),'--audio-driver','Dummy']
  if not(dest/'.godot/extension_list.cfg').exists() or not(dest/'.godot/imported').exists():
   sp.run(base+['--headless','--import'],env=env,cwd=tmp,check=True,timeout=150)
  sp.run(base+['--fixed-fps','60','--quit-after','6000','--resolution','3264x2040','--script','res://album.gd','--windowed','--position','4200,120','--disable-vsync','--',str(photos),'--city-folio'],env=env,cwd=tmp,check=True,timeout=1400)
 (photos/'lenses.json').write_text(json.dumps(visits,ensure_ascii=False,indent=1))
if __name__=='__main__':make()
