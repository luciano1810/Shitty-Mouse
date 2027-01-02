// 楼板和中庭共用跨层落点。只在接触的部位失去支撑后才移交楼层，楼下没人时暂存原角色。
const StructuralFalls=(()=>{
  const arriving=new Map();
  function galleryOpen(id,from,to,axis){
    const {toe,top}=newBayGallery,x=Math.floor(axis);
    return !BuildingDamage.missing(id,Math.min(from,to),x,toe)&&
      !BuildingDamage.missing(id,Math.max(from,to),x,top);
  }
  function opening(b,level,x,z,fd){
    if(b.museum&&level===2&&MuseumPlan.inside(MuseumPlan.voidRing,x-MuseumPlan.cx,z-MuseumPlan.cz))return true;
    const court=b.court;
    if(court&&level>0&&level<=3&&x>=court[0]&&x<court[2]&&z>=court[1]&&z<court[3])return true;
    return !!(fd?.gap(x,z)||b.newBay&&level>=3&&level<=4&&newBayAtrium.contains(x,z));
  }
  function unsupported(plan,x,z){
    return opening(plan,plan.level,x,z,plan.loss);
  }
  // 湾心里三楼的东段跨过中街，正下方没有二楼或一楼房间。
  function streetBelow(b,level,x,z){
    if(b.hospital&&level===0)return !HospitalPlan.contains(b.hospitalWest,0,x,z);
    if(b.stadium&&level<JinghuSite.link.stadiumLevel)return !JinghuSite.contains(JinghuForm.lower,x,z);
    return b.wanxinli&&level<2&&x>=b.x1+1;
  }
  function landingLevel(b,level,x,z){
    while(level>0&&(streetBelow(b,level,x,z)||opening(b,level,x,z,BuildingDamage.floor(b.id,level))))level--;
    return level;
  }
  // 先找承重面，再移交原对象。中途楼层随后失稳时，连同尚未加载的到达队列一起转移。
  function transfer(b,level,entry){
    const {n,key}=entry;
    const to=landingLevel(b,level-1,n.x/TILE,n.y/TILE);
    const street=streetBelow(b,to,n.x/TILE,n.y/TILE);
    const dest=b.legacy||street?WorldManager.streetActors():WorldManager.roomActors(b.id,to);
    if(street)n.floor=0;
    if(dest&&(key==='items'||key==='foods'||key==='poops')){
      if(key==='poops'){
        if(dest===G)Stains.resume(n);
        else Stains.park(n);
      }
      dest[key].push(n);
      return;
    }
    if(street){
      landActor(entry,dest,streetGround(n.x,n.y));
      return;
    }
    if(key==='poops')Stains.park(n);
    const scope=b.id+':'+to;
    if(!arriving.has(scope))arriving.set(scope,[]);
    arriving.get(scope).push(entry);
    if(dest===G&&!b.legacy)arrive(b.id,to);
  }
  function redirect(b,level,fd){
    const scope=b.id+':'+level,entries=arriving.get(scope);
    if(!entries)return;
    for(let i=entries.length-1;i>=0;i--){
      const {n}=entries[i];
      if(opening(b,level,n.x/TILE,n.y/TILE,fd))transfer(b,level,entries.splice(i,1)[0]);
    }
    if(!entries.length)arriving.delete(scope);
  }
  // 与角色共用层间交接。只访问这栋楼的本局物件，不为坠落提前生成楼下的房间。
  function contents(b,level){
    if(b.legacy&&!level)return;
    const floor=BuildingDamage.floor(b.id,level),upper=BuildingDamage.floor(b.id,level+1);
    if(!floor?.removed&&!upper?.removed)return;
    if(level&&floor.removed)redirect(b,level,floor);
    const state=b.legacy?WorldManager.streetActors():WorldManager.roomActors(b.id,level);
    if(!state)return;
    if(state!==G&&level&&floor.removed&&!b.legacy)descend(b,level,state,floor);
    for(const key of ['items','foods','poops']){
      const list=state[key];
      for(let i=list.length-1;i>=0;i--){
        const o=list[i];
        if(b.legacy&&o.floor!==level)continue;
        const x=o.x/TILE,z=o.y/TILE;
        if(o.support==='ceiling'){
          // 仅脚下破洞时吊装件仍在。吊点随顶棚拆除，损失计入结构本身。
          if(!floor.cleared(x,z)&&!upper?.gap(x,z))continue;
          CITYPARTS.remove(o,true);
          ItemStore.take(o,list,i);
          ActorModels.itemLift.delete(o);
          continue;
        }
        if(!floor.gap(x,z))continue;
        ActorModels.itemLift.delete(o);
        o.deckY=undefined;
        if(b.legacy){o.floor=0;continue;}
        list.splice(i,1);
        transfer(b,level,{n:o,key});
      }
    }
  }
  function descend(b,level,state,fd){
    for(const key of ['npcs','cats','owners']){
      const list=state[key];
      for(let i=list.length-1;i>=0;i--){
        const n=list[i];
        if(n.dead||n.vehicleSeat||n.rail||n.jetLift||n.launched?.z>.08||b.legacy&&n.floor!==1)continue;
        const x=n.x/TILE,z=n.y/TILE;
        if(!opening(b,level,x,z,fd))continue;
        const height=n.deckY??fd.base+(state===G?CONTACT3.footing(x,z,b.legacy?1:0):0);
        list.splice(i,1);
        if(key==='npcs')npcLeaveRoom(n,state);
        if(state.owner===n&&!b.legacy)state.owner=null;
        if(b.legacy)n.floor=0;
        n.path=[];n.pathT=0;n.deckY=undefined;n._yOfAt=0;
        transfer(b,level,{n,key,height,at:G.t});
        if(state===G)WRECK3.plume({x,z,base:height,y:height+.2,scope:WorldManager.layer()},'dust',1.1,1.2);
      }
    }
  }
  function landActor({n,key,height,at},dest,base){
    const age=G.t-at,drop=height-base;
    const z=drop-.5*IMPACT_GRAVITY*age*age;
    NpcRoster.join(dest[key],n);
    if(n.airportStaff){n.duty={x:n.x,y:n.y};n.intercept=false;}
    n.vx=n.vy=n.t=0;
    if(z>0){
      n.launched={vx:0,vy:0,vz:-IMPACT_GRAVITY*age,z,rot:0,spin:0,t:age};
      n.state='launched';
    }else{
      n.launched=null;
      n.state=key==='cats'?'patrol':'downed';
      n.stun=n.downT=Math.max(0,1.6+Math.sqrt(2*Math.max(0,drop)/IMPACT_GRAVITY)-age);
      if(dest===G)resolveTile(n,key==='cats'?8:12);
    }
  }
  function arrive(id,level){
    const scope=id+':'+level;
    const entries=arriving.get(scope);
    if(!entries)return;
    arriving.delete(scope);
    for(const entry of entries){
      const {n,key}=entry;
      if(key==='items'||key==='foods'||key==='poops'){
        if(key==='poops')Stains.resume(n);
        G[key].push(n);
        continue;
      }
      landActor(entry,G,CITYGAME.floorBaseY()+CONTACT3.footing(n.x/TILE,n.y/TILE,0));
    }
  }
  function player(){
    if(G.inBuilding)return CITYGAME.dropFloor();
    if(!G.floor||G.inHole||G.fall||rat.stairway)return false;
    const x=rat.x/TILE,z=rat.y/TILE;
    if(beyondTerrace(x,z)){
      // 脚下离开楼板时接续抛物线，越过栏杆后沿外法线落到侧院或街面。
      const east=x>=TERRACE.x1+1,ux=east?1:0,uz=east?0:1;
      const height=FLOOR1_Y+rat.jumpY,speed=-rat.jumpVy;
      const distance=east?2.2:1.6;
      const duration=2*distance/Math.max(CFG.ratSpeed/TILE,(ux*rat.vx+uz*rat.vy)/TILE);
      switchFloor(0);
      playerSupport();
      rat.jumpY=rat.jumpVy=rat.jumpBuf=rat.coyoteT=rat.dashT=rat.glideT=0;
      G.fall={height,speed,launch:{x:rat.x,y:rat.y,ux,uz,distance,duration,lipEnd:0,t:0}};
      return true;
    }
    if(rat.jumpVy>0||rat.jumpY>.2||rat.onCar)return false;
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
    descend(plan.legacy?OldTownBuildings.home:G.inBuilding.building,plan.level,G,plan.loss);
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
  return {unsupported,streetBelow,landingLevel,galleryOpen,player,contents,arrive,update,reset(){arriving.clear();}};
})();
