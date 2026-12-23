// 机位工作人员引发飞机连锁事故，普通事故只影响当事人。
function jetIncident({remove,record,structure,rupture,fire,kick,endMeeting,releaseCaptor,emit,scatter,plume}){
  function wreckAircraft(m,lip,releaseEngine){
    if(!remove(m.owner))return;
    // Stop both intakes, including any lift in progress on the opposite wing.
    releaseEngine(m.owner);
    record('aircraft',lip,true,false);
    const bridge=structure.breakBridge(m.owner);
    const hull=rupture(m.frame,lip,{links:bridge,speed:m.speed});
    // Keep the fire on the apron, including below the collapsed bridge.
    fire.burstAt({...hull[0],sceneryOnly:true},10,false);
    for(const p of [lip,...hull.slice(1),...bridge])
      fire.light({...p,sceneryOnly:true},43,false,0,true);
    sfx.blast({x:lip.x*TILE,y:lip.z*TILE,power:2,R:26*TILE});
    const distance=Math.hypot(lip.x-rat.x/TILE,lip.z-rat.y/TILE);
    if(distance<45)kick(1.72*(1-distance/45),.62);
  }
  function accident(o,m,releaseEngine){
    // Hide the actor before the effect. Never invoke the general blast
    // routine that launches or ignites nearby people.
    if(o.meeting)endMeeting(o);
    Object.assign(o,{dead:true,deadT:9,deathKind:'engine',state:'dead',vx:0,vy:0,
      onFire:null,burning:0,launched:null,attack:null,bubble:null,path:[]});
    releaseCaptor(o);
    const p=G.pursuit;
    if(NpcRoster.remove(p.units,o))p.spawnIn=Math.max(p.spawnIn,3);
    const at={x:m.x,y:m.y,z:m.z,base:.03,scope:'street',dx:m.dx,dz:m.dz};
    if(o.airportStaff && m.owner)return wreckAircraft(m,at,releaseEngine);
    const distance=Math.hypot(o.x-rat.x,o.y-rat.y)/TILE;
    emit('blast',at,24,2);
    scatter(at,'fire',16,1.34);
    plume(at,'wreck',2.5,1.13);
    sfx.blast({x:o.x,y:o.y,power:1.08,R:3*TILE});
    if(distance<12)kick(.9*(1-distance/12),.28);
  }
  return accident;
}
