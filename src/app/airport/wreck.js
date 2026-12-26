// A bounded pool, one site for each destroyed airframe, not one per blast.
// All bodies start in the exact flight pose. Physics and the HUD continue
// to use street coordinates. Only the individual pieces use the impact axes.
const TIDE_WRECKAGE=(()=>{
  'use strict';
  const view=AircraftWreckView,slots=[];
  let count=0,warmed=0;
  // 机身断段与坠机现场共享几何。滑行、进近期间逐件预热，碰撞当帧
  // 不用再把整架飞机的网格挤到火花和弹坑之后。
  function prepareSection(){
    const parts=TIDE_BROKEN_JET.designs;
    if(warmed>=parts.length)return;
    if(!TIDE_RUNAWAY.active()&&!TIDE_SITE.airfield(rat.x/TILE,rat.y/TILE))return;
    SceneSubmit.prewarmGpu(parts[warmed++].group);
  }
  function prepare(parent){view.prepare(parent,TIDE_BROKEN_JET);}
  function bounce(a,hit,box){
    if(WorldManager.layer()!=='street')return;
    hit.y=hit.base+.09;
    WRECK3.plume(hit,'dust',1.19,box?2.16:1.41);
    WRECK3.scatter(hit,'fire',9,1.09);
    if(a.age>a.nextClank&&Math.hypot(hit.x-rat.x/TILE,hit.z-rat.y/TILE)<44){
      a.nextClank=a.age+.18;
      AU.emit(box?'hit':'clank',{what:'metal',x:hit.x*TILE,y:hit.z*TILE,gain:.42});
    }
  }
  const {advance,throwFragments,toWorld}=aircraftWreckMotion(view,bounce);
  function hold(frame,lip,options={}){
    const index=count++,a=slots[index]??=view.allocate(index,TIDE_BROKEN_JET.designs,CONTACT3.trackingPart);
    a.lip={...lip,base:lip.base??.03,scope:'street'};
    a.skid=options.skid||1.14;
    a.distance=options.distance??Math.min(7.5,Math.max(0,(options.speed||0)*.5));
    a.moving=!!options.skid;
    a.frame=frame.clone();
    a.links=options.links||[];
    a.age=0;a.lastSlide=0;a.nextClank=.29;a.pending=true;a.rest=false;
    a.root.visible=WorldManager.layer()==='street';
    a.site.crater.visible=a.site.track.visible=false;
    a.debris.length=0;
    view.prepareBody(a,frame);
    return a;
  }
  function ignite(a){
    if(!a.pending)return;
    a.pending=false;
    const hull=TIDE_JET_HAZARD.aircraftHull(a.frame,a.lip.base);
    const n=[90,134,174,view.limit][Graphics.fx]||134;
    throwFragments(a,n,view.crater(a));
    WRECK3.aircraftBlast(a.lip,hull,a.links,a.moving);
    return hull;
  }
  function rupture(frame,lip,options){return ignite(hold(frame,lip,options));}
  function update(dt){
    if(dt>0)prepareSection();
    const outside=WorldManager.layer()==='street';
    for(let i=0;i<count;i++){
      const a=slots[i],o=a.root.position;
      a.root.visible=outside&&Math.hypot(rat.x/TILE-o.x,rat.y/TILE-o.z)<224;
      if(!a.pending&&dt&&advance(a,dt,a.root.visible))view.draw(a);
    }
  }
  function burning(rows){
    if(!count||WorldManager.layer()!=='street')return rows;
    const spots=[];
    for(let i=count-1;i>=0;i--){
      const a=slots[i];
      if(a.pending||a.age>32)continue;
      for(const [j,p] of a.pieces.entries()){
        const fire=p.d.flame;
        if(!fire)continue;
        const strength=Math.min(1,(a.age-.11-.019*j)*3,(32-a.age)*.32);
        if(strength<=0)continue;
        const local=view.attachment(p,fire);
        const pos=toWorld(a,local);
        if(Math.hypot(pos.x-rat.x/TILE,pos.z-rat.y/TILE)>78)continue;
        // Negative IDs never produce a floating pavement decal.
        spots.push([-(i*32+j+1),pos.x,Math.max(pos.base+.04,pos.y),pos.z,fire[3],strength]);
      }
    }
    return spots.concat(rows).slice(0,24);
  }
  function reset(){
    for(const a of slots){
      a.root.visible=false;
      for(const p of a.pieces)p.owner._hidden=true;
    }
    count=0;
  }
  function markers(){
    const points=[];
    for(let i=0;i<count;i++){
      const a=slots[i],p=toWorld(a,a.pieces[0].position);
      points.push([p.x,p.z,a.yaw,0,true]);
    }
    return points;
  }
  function stats(){
    return slots.slice(0,count).map(a=>({sections:a.pieces.length,landed:a.pieces.filter(p=>p.sleep).length,
      panels:a.debris.length,settled:a.debris.filter(p=>p.sleep).length,crater:a.site.crater.visible,
      track:a.lastSlide,bridge:a.bridge.length,visible:a.root.visible,age:a.age}));
  }
  return {prepare,hold,ignite,rupture,update,burning,reset,markers,stats};
})();
