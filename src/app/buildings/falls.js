// 楼板和中庭共用跨层落点。只在接触的部位失去支撑后才移交楼层，楼下没人时暂存原角色。
const StructuralFalls=(()=>{
  const arriving=new Map();
  function unsupported(plan,x,z){
    return !!(plan.loss?.gap(x,z)||
      plan.newBay&&plan.level>=3&&plan.level<=4&&newBayAtrium.contains(x,z));
  }
  function descend(plan,list,key,base,scope){
    const next=plan.buildingId+':'+(plan.level-1);
    for(let i=list.length-1;i>=0;i--){
      const n=list[i];
      if(n.dead||n.vehicleSeat||n.rail||n.jetLift||n.launched?.z>.08||plan.legacy&&n.floor!==1)continue;
      const x=n.x/TILE,z=n.y/TILE;
      if(!unsupported(plan,x,z))continue;
      list.splice(i,1);
      if(!arriving.has(next))arriving.set(next,[]);
      const height=n.deckY??base+CONTACT3.footing(x,z,plan.legacy?1:0);
      arriving.get(next).push({n,key,height,at:G.t});
      if(key==='npcs')npcLeaveRoom(n);
      if(plan.legacy)n.floor=0;
      n.path=[];n.pathT=0;n.deckY=undefined;n._yOfAt=0;
      WRECK3.plume({x,z,base:height,y:height+.2,scope},'dust',1.1,1.2);
    }
  }
  function arrive(id,level){
    const scope=id+':'+level;
    const entries=arriving.get(scope);
    if(!entries)return;
    arriving.delete(scope);
    for(const {n,key,height,at} of entries){
      const age=G.t-at,drop=height-CITYGAME.floorBaseY()-CONTACT3.footing(n.x/TILE,n.y/TILE,0);
      const z=drop-.5*IMPACT_GRAVITY*age*age;
      NpcRoster.join(G[key],n);
      if(n.airportStaff){n.duty={x:n.x,y:n.y};n.intercept=false;}
      n.vx=n.vy=n.t=0;
      if(z>0){
        n.launched={vx:0,vy:0,vz:-IMPACT_GRAVITY*age,z,rot:0,spin:0,t:age};
        n.state='launched';
      }else{
        n.launched=null;
        n.state=key==='cats'?'patrol':'downed';
        n.stun=n.downT=Math.max(0,1.6+Math.sqrt(2*Math.max(0,drop)/IMPACT_GRAVITY)-age);
        resolveTile(n,key==='cats'?8:12);
      }
    }
  }
  function player(){
    if(G.inBuilding)return CITYGAME.dropFloor();
    if(!G.floor||G.inPipe||G.inHole||G.fall||rat.stairway||rat.jumpVy>0||rat.jumpY>.2||rat.onCar)return false;
    const x=rat.x/TILE,z=rat.y/TILE;
    if(!BuildingDamage.missing(OldTownBuildings.home.id,1,x,z))return false;
    const height=FLOOR1_Y+CONTACT3.footing(x,z,1)+rat.jumpY;
    switchFloor(0);
    playerSupport();
    rat.jumpY=height-CONTACT3.footing(x,z,0);
    rat.coyoteT=0;
    return true;
  }
  function update(){
    let plan;
    if(G.inBuilding){
      if(G.inBuilding.riding||CITYGAME.onStairs())return;
      plan=CITYGAME.current().plan;
      if(!plan.loss?.suspended||!plan.loss.removed)return;
    }else{
      const id=OldTownBuildings.home.id,loss=BuildingDamage.floor(id,1);
      if(!loss?.removed)return;
      if(!G.floor){arrive(id,0);return;}
      plan={buildingId:id,level:1,loss,legacy:true};
    }
    const base=plan.loss.base,scope=WorldManager.layer();
    for(const key of ['npcs','cats','owners'])descend(plan,G[key],key,base,scope);
    for(const r of plan.loss.sections){
      if(!r.suspended)continue;
      const radius=Math.hypot(r.x1-r.x0,r.z1-r.z0)*.5;
      for(const p of TideDynamics.nearProps((r.x0+r.x1)*.5,base,(r.z0+r.z1)*.5,radius,scope)){
        if(!plan.loss.gap(p.x,p.z))continue;
        WRECK3.plume({x:p.x,z:p.z,base,y:base+.2,scope},'dust',.9,1);
        TideDynamics.destroy(p);
      }
    }
    player();
  }
  return {unsupported,player,arrive,update,reset(){arriving.clear();}};
})();
