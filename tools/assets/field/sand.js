// views sand-crossing=106
// 取原地图靠近木箱的装卸场。只切取景镜头，沿用玩家逐步解碰和脚掌贴地。
routes.sand=()=>{
  switchFloor(0);
  const sites=MAP[0].objs.filter(o=>o.kind==='sand'&&!o.broken);
  const pile=sites.find(o=>o.w===2)??sites[0];
  if(!pile)throw Error('missing yard');
  const {x,z,w,h}=fixtureCenter(pile);
  CITYGAME.goto(x,z+1.34);
  Object.assign(rat,{x:(x-.055)*TILE,y:(z+1.28)*TILE,vx:0,vy:0,ang:-Math.PI/2,inv:30});
  let peak=0,top=0,step=0,previous=null;
  const marks=[];
  const near=()=>look([x+.36,1.09,z+2.39],[x,.366,z-.02],44);
  near();
  drive=()=>{
    Tide.fieldShot='';
    if(frames>=17&&frames<=96)CONTACT3.move(rat,0,-.032*TILE,11);
    if(frames<16)near();
    else if(frames<=48)look([x-1.83,.67,z+1.32],[x,.305,z+.066],41);
    else if(frames<=77)look([x-1.881,.78,z+.32],[x,.421,z-.12],44);
    else look([x-1.29,1.879,z+2.965],[x,.24,z-.21],49);
    const stamp=({11:'tool',40:'slope',61:'crest'})[frames];
    if(stamp)Tide.fieldShot=label+'-'+stamp;
    const ground=CONTACT3.heightAt(rat.x/TILE,rat.y/TILE,0);
    const foot=ActorModels.player.group.position.y;
    if(previous!=null)step=Math.max(step,Math.abs(previous-ground));
    previous=ground;
    peak=Math.max(peak,ground);
    top=Math.max(top,foot);
    if(stamp||frames===100)marks.push([frames,rat.y/TILE-z,ground,foot]);
  };
  report=()=>{
    const solids=CONTACT3.physicalScene(x,z,3,0,()=>0,[]);
    const surface=solids.find(b=>b[7]===2&&b[0]===x&&b[2]===z);
    note('climb',{x,z,w,h,marks,peak,top,step,native:surface?.[9].length});
    check(peak>.32&&top>.32&&step<.073&&rat.y/TILE<z-1&&previous<.065,'sand traversal');
    check(surface&&CONTACT3.nearOwners(x+.217*w,.1,z-.102*h,.145,.88,0).has(pile),'slope or shovel missing');
  };
};
