// 楼板和中庭共用跨层落点。只在接触的部位失去支撑后才移交楼层，楼下没人时暂存原角色。
const StructuralFalls=(()=>{
  const arriving=new Map();
  function unsupported(plan,x,z){
    return !!(plan.loss?.suspended&&plan.loss.lost(x,z)||
      plan.newBay&&plan.level>=3&&plan.level<=4&&newBayAtrium.contains(x,z));
  }
  function descend(plan,list,key){
    const next=plan.buildingId+':'+(plan.level-1);
    for(let i=list.length-1;i>=0;i--){
      const n=list[i];
      if(n.dead||n.vehicleSeat||n.rail||n.jetLift||n.launched?.z>.08)continue;
      const x=n.x/TILE,z=n.y/TILE;
      if(!unsupported(plan,x,z))continue;
      list.splice(i,1);
      if(!arriving.has(next))arriving.set(next,[]);
      const height=n.deckY??CITYGAME.floorBaseY()+CONTACT3.footing(x,z,0);
      arriving.get(next).push({n,key,height,at:G.t});
      if(key==='npcs')npcLeaveRoom(n);
      n.path=[];n.pathT=0;n.deckY=undefined;n._yOfAt=0;
      WRECK3.plume({x,z,base:height,y:height+.2,scope:WRECK3.layer()},'dust',1.1,1.2);
    }
  }
  function arrive(plan){
    const scope=plan.buildingId+':'+plan.level;
    const entries=arriving.get(scope);
    if(!entries)return;
    arriving.delete(scope);
    for(const {n,key,height,at} of entries){
      const age=G.t-at,drop=height-CITYGAME.floorBaseY()-CONTACT3.footing(n.x/TILE,n.y/TILE,0);
      const z=drop-9*age*age;
      NpcRoster.join(G[key],n);
      if(n.airportStaff){n.duty={x:n.x,y:n.y};n.intercept=false;}
      n.vx=n.vy=n.t=0;
      if(z>0){
        n.launched={vx:0,vy:0,vz:-18*age,z,rot:0,spin:0,t:age};
        n.state='launched';
      }else{
        n.launched=null;
        n.state=key==='cats'?'patrol':'downed';
        n.stun=n.downT=Math.max(0,1.6+Math.sqrt(Math.max(0,drop)/9)-age);
        resolveTile(n,key==='cats'?8:12);
      }
    }
  }
  function update(){
    if(!G.inBuilding||G.inBuilding.riding||CITYGAME.onStairs())return;
    const {plan}=CITYGAME.current();
    if(!plan.loss?.suspended||!plan.loss.removed)return;
    for(const key of ['npcs','cats','owners'])descend(plan,G[key],key);
    const base=CITYGAME.floorBaseY(),scope=WRECK3.layer();
    for(const r of plan.loss.sections){
      const radius=Math.hypot(r.x1-r.x0,r.z1-r.z0)*.5;
      for(const p of TideDynamics.nearProps((r.x0+r.x1)*.5,base,(r.z0+r.z1)*.5,radius,scope)){
        if(!plan.loss.lost(p.x,p.z))continue;
        WRECK3.plume({x:p.x,z:p.z,base,y:base+.2,scope},'dust',.9,1);
        TideDynamics.destroy(p);
      }
    }
    if(!G.inHole)CITYGAME.dropFloor();
  }
  return {unsupported,arrive,update,reset(){arriving.clear();}};
})();
