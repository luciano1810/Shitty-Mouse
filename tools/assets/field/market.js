// views errands-lost errands-cold errands-shrimp=10 errands-weigh errands-picked=10 errands-scale=53
// views errands-emptystore errands-finalgoods=16 errands-lastgoods=98 errands-reopen
// views errands-spice errands-pull=9 errands-pack=53 errands-chill errands-cleared=12 errands-rack=99 errands-back
// views errands-bag errands-locker=10 errands-ticket=54 errands-map errands-page=10 errands-bind errands-join=10 errands-read=47 errands-bindoff=14 errands-fold=99 errands-return
// views islandfruit-approach islandfruit-neighbor islandfruit-overhead=67 islandfruit-below islandfruit-back
// views islandpack-approach islandpack-neighbor islandpack-cut=14 islandpack-missing=103 islandpack-back
{
  const id='xinwancheng';
  function mount(level,key,again=false){
    if(G.inBuilding&&(G.inBuilding.id!==id||G.inBuilding.level!==level||again))CITYGAME.leaveBuilding();
    if(!G.inBuilding&&!CITYGAME.enterBuilding(id,level))throw Error('B'+level);
    storage={kind:key};
    return CITYGAME.current().plan;
  }
  routes.errands=(angle,subject)=>{
    const steps={
      lost:['lost',2,1,1],cold:['cold',0],shrimp:['cold',0,0,1],weigh:['weigh',0],picked:['weigh',0,0,2],
      scale:['weigh',0],spice:['spice',0],pull:['spice',0,-1,1],pack:['spice',0],chill:['cold',0],
      emptystore:['spice',0],finalgoods:['spice',0],lastgoods:['spice',0],reopen:['spice',0],
      cleared:['spice',0],rack:['spice',0],back:['spice',0],
      bag:['bag',1],locker:['bag',1,1,2],ticket:['bag',1],map:['map',1],page:['map',1,1,3],
      bind:['bind',1],join:['bind',1,1,4],read:['bind',1],bindoff:['bind',1],fold:['bind',1],return:['bind',1]
    };
    const [key,l,job,stage]=steps[angle],back=['back','return','reopen'].includes(angle);
    if(angle==='emptystore')G.newBay={steps:[2,1,0,0],seaweed:true};
    const p=mount(l,subject,back),a=p.bayPoints.find(q=>q.key===key);
    const o=p.objs[a.slot],x=a.gx+p.x0,z=a.gz+p.y0,y=p.floorY,s=a.front;
    Object.assign(rat,{x:(x-.304)*TILE,y:(z+1.058*s)*TILE,ang:-1.287*s,inv:90,vx:0,vy:0});
    const offer=()=>CITYGAME.interactables().find(t=>t.ref?.newBay===key);
    if(job!=null){
      const target=offer();
      check(target&&CITYGAME.useTarget(target),'unavailable '+key);
      check(job===-1?G.newBay.seaweed:G.newBay?.steps[job]===stage,'job '+job);
    }
    if(['cleared','bindoff','finalgoods'].includes(angle))check(CITYDAMAGE.damage(o,99,false,true),'fixture');
    if(back)check(o.broken&&!offer(),'respawned job');
    const near=job!=null&&!back||['scale','read','pack','chill','page','ticket'].includes(angle);
    const broken=back||['cleared','rack','bindoff','fold'].includes(angle);
    const h=broken?.57:key==='bag'||key==='weigh'?1.27:key==='spice'?.95:1.05;
    look([x+(near?.451:.739),y+(key==='map'||key==='weigh'||key==='bind'?1.97:1.275),z+s*(near?1.43:2.43)],
      [x,y+h,z+.169*s],near?55:66);
    report=()=>{
      note('trade',{key,h,y,x,z,s,stage:G.newBay?.steps,opened:OldFixtures.anim(o)?.state(),broken:!!o.broken});
      if(['shrimp','pull'].includes(angle))check(OldFixtures.anim(o)?.state()>.35,'still closed');
    };
  };
  function island(angle,subject){
    const l=subject==='islandpack'?1:0,p=mount(l,subject,angle==='back');
    const fixtures=Tide.artRacks[l];
    const row=fixtures.filter(q=>q.z===225&&q.x<618).sort((a,b)=>a.x-b.x);
    const o=row[1],adjacent=row[2],{x,z}=angle==='neighbor'?adjacent:o,y=p.floorY;
    Object.assign(rat,{x:(x-.71)*TILE,y:(z+1.45)*TILE,ang:-1.28,inv:90,vx:0,vy:0});
    const present=i=>i.fragments.some(f=>fragmentBuffer(f).some(v=>v!==0));
    if(angle==='cut'||angle==='overhead')check(StructuralDamage.addFloorBreach(id,1,x,z,1.28,false,true),'no stock cut');
    const lost=l===1&&['cut','missing','back'].includes(angle);
    if(!l&&['overhead','below','back'].includes(angle))
      check(BuildingDamage.floor(id,1).lost(x,z),'ceiling intact');
    if(angle==='overhead')look([x-.62,y+.94,z+1.75],[x,y+2.39,z-.04],78);
    else if(angle==='below')look([x+1,y+4.8,z+.38],[x,y+.24,z],70);
    else if(lost)look([x+1.74,y+2.51,z+2.28],[x,y+.291,z],65);
    else look([x+.739,y+1.03,z+2.51],[x,y+.76,z+.21],54);
    report=()=>{
      note('stock',{l,x,z,broken:!!o.broken,present:present(o),other:present(adjacent),slots:o.fragments.length,
        removed:BuildingDamage.floor(id,l)?.removed,rest:fixtures.filter(e=>!e.broken).length});
      check(!!o.broken===lost&&present(o)!==lost&&present(adjacent),'detached display');
    };
  }
  routes.islandpack=routes.islandfruit=island;
}
