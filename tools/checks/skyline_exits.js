// Exercise the normal contact solver and the native game state on an isolated save.
function* checkSkylineExits(buildings,check,view,totals,status){
  status('ramp mouths and shoulders');
  yield;
  totals.ramps=0;
  for(const h of CITY3D.highways.filter(h=>h.access||h.landing)){
    const points=h.points,first=points[0].y<points[points.length-1].y;
    const a=points[first?0:points.length-1],b=points[first?1:points.length-2];
    const len=Math.hypot(a.x-b.x,a.z-b.z),tx=(b.x-a.x)/len,tz=(b.z-a.z)/len;
    const r={x:(a.x-tx*.025)*TILE,y:(a.z-tz*.025)*TILE,vx:tx*TILE,vy:tz*TILE,deck:null};
    CITYDECK.move(r,.09);
    check(r.deck&&Math.hypot(r.x/TILE-a.x,r.y/TILE-a.z)>.04,'enter ramp',h.id);
    if(r.deck){
      r.vx*=-1;r.vy*=-1;
      for(let i=0;i<5;i++)CITYDECK.move(r,.07);
      check(!r.deck||Math.hypot(r.x/TILE-a.x,r.y/TILE-a.z)>.16,'leave ramp or linked branch',h.id);
    }
    const i=Math.floor(points.length/2),u=points[i-1],v=points[i],d=v.s-u.s;
    const dx=(v.x-u.x)/d,dz=(v.z-u.z)/d;
    for(const side of [-1,1]){
      const w=side*((u.w+v.w)/4-.18);
      const x=(u.x+v.x)/2-dz*w,z=(u.z+v.z)/2+dx*w;
      const p=CITYDECK.below(x,z,(u.y+v.y)/2+.2);
      if(!p||p.h!==h)continue;
      const actor={deck:p,x:x*TILE,y:z*TILE,vx:side*dz*TILE,vy:-side*dx*TILE};
      CITYDECK.move(actor,.07);
      check(Math.hypot(actor.x/TILE-x,actor.y/TILE-z)>.04,'step in from shoulder',h.id,side);
    }
    totals.ramps++;
  }
  status('rail edges');
  yield;
  const lines=Array.from(CITY3D.stationIndex.lines.values());
  for(const kind of ['aerial','tunnel','station','grade']){
    let sample;
    for(const l of lines){
      for(let d=4;d<l.drawEnd-4;d+=.5){
        const p=l.at(d),u=Math.min(...l.stations.map(t=>Math.abs(t.s-d)));
        if(kind==='station'?u<1:kind==='tunnel'?l.underground&&u>22:
           kind==='grade'?l.byGroundStation(d)&&u>21&&u<28&&p.y<2&&!(d<l.cut?.end):
           !l.underground&&d>(l.portal||0)&&u>56&&p.y>4){
          sample={track:l,mileage:d,offset:2.42,mode:'track'};break;
        }
      }
      if(sample)break;
    }
    check(sample,'track sample',kind);
    if(!sample)continue;
    const s=sample,t=s.track.at(s.mileage);
    const step=feet=>BAYTRACK.walk(s,-t.dz*.08,t.dx*.08,feet);
    let p=step();
    check(!p.streetExit,'no exit on foot',kind);
    if(kind==='grade'){
      Object.assign(rat,{x:p.x*TILE,y:p.z*TILE,jumpVy:0,jumpY:p.y+1.6,vx:-t.dz*3.8*TILE,vy:t.dx*3.8*TILE});
      check(BAYRAIL.fromStreet(),'mount ground approach',s.track.id,s.mileage);
      rat.jumpY=0;tryJump();
      for(let i=0;i<60&&BAYRAIL.active();i++){updateJump(1/60);BAYRAIL.move(rat,1/60);}
      check(!BAYRAIL.active()&&rat.jumpY>0&&!BAYRAIL.fromStreet(),'vault fence and keep altitude');
      if(BAYRAIL.active())BAYRAIL.reset();
      rat.jumpY=rat.jumpVy=rat.vx=rat.vy=0;
    }else{
      for(let i=0;i<16&&!p.streetExit;i++)p=step(t.y+.68);
      check(!!p.streetExit===(kind==='aerial'),'only exposed viaduct allows exiting',kind);
    }
  }
  const b=buildings.find(b=>b.skyline==='galaxy');
  for(const level of [0,16,11]){
    status('galaxy F'+(level+1)+' breach');
    check(CITYGAME.enterBuilding(b.id,level),'enter');
    yield;yield;
    const p=CITYGAME.current().plan;
    const q=p.skyPanels.find(q=>q.half>.344&&Math.abs(q.nx*q.nz)>.12&&
      [.36,.59,.82].every(d=>!CONTACT3.roomBlocked(p,q.cx-q.nx*d,q.cz-q.nz*d,.18)));
    check(q,'clear approach to angled pane');
    if(!q)continue;
    const place=()=>{
      rat.x=(q.cx-q.nx*.75)*TILE;rat.y=(q.cz-q.nz*.75)*TILE;rat.ang=Math.atan2(q.nz,q.nx);
      rat.jumpY=rat.jumpVy=rat.vx=rat.vy=0;CONTACT3.facing(null);
    };
    const depth=()=>(rat.x/TILE-q.cx)*q.nx+(rat.y/TILE-q.cz)*q.nz;
    const step=sign=>CONTACT3.move(rat,sign*q.nx*.05*TILE,sign*q.nz*.05*TILE,11);
    place();
    for(let i=0;i<20;i++)step(1);
    check(depth()<0,'intact glass blocks travel',depth());
    place();
    RoomDamage.roomWall(q.x,q.z,5);
    check(RoomDamage.roomWall(q.x,q.z,99)&&p.panels.get(q.x+','+q.z)?.broken,'break wall from room',q.x,q.z);
    const hole=BuildingDamage.states.get(b.id)?.holes.get(BuildingDamage.key(level,q.x,q.z));
    check(hole?.facets?.includes(q)&&Number.isFinite(q.leanX+q.leanZ+q.glassTop),'geometry matches damaged pane');
    if(level===11){
      CITYGAME.leaveBuilding();CityRooms.invalidate(b.id,level);
      CITYGAME.enterBuilding(b.id,level);
      yield;yield;
      check(CITYGAME.current().plan.panels.get(q.x+','+q.z)?.broken,'reloaded glass stays open');
      if(view)yield* view('angled_breach',[q.cx-1.6*q.nx,p.floorY+1.22,q.cz-1.6*q.nz],
        [q.cx,p.floorY+.82,q.cz],76);
    }
    place();
    if(level===11){rat.jumpY=.38;rat.jumpVy=2.6;rat.vx=q.nx*3*TILE;rat.vy=q.nz*3*TILE;}
    for(let i=0;i<28&&!G.fall;i++){
      step(1);
      if(!level)CITYGAME.update(.016);
      else CITYGAME.jumpOffRoof();
    }
    if(!level){
      check(!G.inBuilding&&!G.fall&&depth()>.45,'street exit',depth());
      for(let i=0;i<24;i++){step(-1);CITYGAME.update(.016);}
      check(G.inBuilding?.id===b.id&&depth()<-.3,'street re-entry',depth());
    }else if(level===16){
      check(!G.fall&&G.inBuilding?.id===b.id&&depth()>.19,'terrace still supports player',depth());
    }else{
      check(!G.inBuilding&&G.fall?.cause==='fall'&&G.fall.height>35&&G.fall.speed<0,'airborne handoff',depth());
      for(let i=0;i<360&&G.fall;i++)updateFall(1/60);
      totals.fatal=!!(!G.fall&&G.over&&G.lives===0&&G.deathBy==='fall');
      check(totals.fatal,'fatal landing after jump through broken window',G.deathBy);
    }
    totals.floors++;
    if(G.inBuilding)CITYGAME.leaveBuilding();
  }
}
