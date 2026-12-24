// 帆影汇。沿同层楼板切换轨道、商场和客运服务，不改变行走坐标、朝向和速度。
const TIDE_MARINA=(()=>{
  'use strict';
  const m=TIDE_MARINA_FORM,X=m.x0,Z=m.y0,{Kit,branch}=TIDE_KIT;
  const panes=Array.from({length:m.floors},()=>[]),doors=[],rails=[],opening=[],abutments=[],hallParts=[];
  let root,shell,lining,plaza,loaded=null,bridge=false,block=false;
  const open=()=>!!root&&!block&&!CITYBREACH.ruined(m.id);
  const {inside,inHall,shelter,extent,aperture}=marinaAccess(open,opening,
    ()=>BAYRAIL.active(),()=>BAYRAIL.marinaBridgeOpen());
  function register(p){
    const {level,width:w,nx,nz,dx,dz,yaw}=p,x=X+p.x,z=Z+p.z;
    const a=CITYPARTS.asset('glass','marina'),base=level*m.storey;
    const h={id:m.id,lv:level,base,cx:x,cz:z,nx,nz,dx,dz,yaw,w,
      x:Math.floor(x-.268*nx),z:Math.floor(z-.268*nz),index:p.n};
    a.bypassTile=true;a.pane=h;
    CITYPARTS.bounds(a,x,base,z,w*Math.abs(dx)+.074,3.14,w*Math.abs(dz)+.074);
    if(level===0)CONTACT3.cityPart(x,z,w+.015,.099,.013,3.13,yaw,false,a);
    panes[level].push(a);
    return a;
  }
  const {panelDistance}=MarinaFacade;
  function panels(level,x,z,r){
    const hits=[];
    for(const o of panes[level]||[]){
      if(o.broken||o._hidden)continue;
      const d=panelDistance(o.pane,x,z);
      if(d<=r)hits.push({d,o});
    }
    return hits.sort((a,b)=>a.d-b.d);
  }
  function closest(level,x,z){
    const a=panes[level];
    const exact=a.find(o=>o.pane.x===x&&o.pane.z===z);
    if(exact)return {...exact.pane};
    let near,dist=Infinity;
    for(const p of a){
      const d=panelDistance(p.pane,x,z);
      if(d<dist){near=p.pane;dist=d;}
    }
    return {...near};
  }
  function corner(x,z){
    const first=closest(0,x,z),a=panes[0],count=a.length;
    for(let i=1;i<count;i++){
      const next=a[(first.index+i)%count].pane;
      if(next.x!==first.x||next.z!==first.z)return [first,next];
    }
    return [first];
  }
  function section(cut,floor){
    SectionView.floorCuts(shell,floor,true);
    if(cut){
      shell.traverse(mesh=>BuildingCuts.aperture(mesh,cut));
      for(const o of panes[floor.level]){
        const h=o.pane;
        if(!o.broken&&floor.cleared(h.x,h.z))broken(h);
      }
    }
    if(loaded)clearPreview();
  }
  function broken(h){
    const p=panes[h.lv][h.index];
    if(!p||!CITYPARTS.remove(p))return;
    if(!h.lv)opening.push(h);
  }
  function strike(o,amount,indirect,fromRat,opts=null){
    const h=o.pane;
    return CITYBREACH.hit(CITY3D.getBuilding(m.id),h.x,h.z,amount,indirect,fromRat,h.lv,true,opts);
  }
  // The exterior and interior use the same batched facade. Only its opaque
  // backing is switched off in live rooms. No second pane behind a breach.
  function innerShell(group,b,level,plan){
    for(const o of panes[level]){
      const h=o.pane;
      CONTACT3.wall(plan,h.cx,1.568,h.cz,h.w+.012,3.136,.099,h.yaw,o);
    }
    if(level===3)TIDE_MARINA_GLASSHOUSE.contacts(plan);
    if(level===3)for(const r of rails)
      CONTACT3.wall(plan,X+r.x,.57,Z+r.z,r.width,.99,.14,r.yaw,null);
    if(level===0)for(const o of abutments)CONTACT3.wall(plan,o.x,.94,o.z,.39,1.88,.39,0,o);
    if(level===2)CONTACT3.wall(plan,m.axis,1.47,Z,6,2.93,.11,0,
      {bypassTile:true,get _hidden(){return BAYRAIL.marinaBridgeOpen();}});
  }
  function collapse(){
    clearPreview();block=true;
    if(shell)shell.visible=false;
    for(const o of [...panes.flat(),...abutments,...hallParts,...doors.map(d=>d.owner)])o._hidden=true;
    CONTACT3.marinas([]);
  }
  function reset(){
    block=false;bridge=false;opening.length=0;clearPreview();
    for(const o of [...panes.flat(),...abutments,...hallParts,...doors.map(d=>d.owner)])o._hidden=false;
    if(shell)shell.visible=true;
    for(const d of doors){d.k=0;d.clock=0;d.offset=d.g.width/4;}
    MarinaExterior.syncDoors(doors);
    CONTACT3.marinas([]);
  }
  function build(scene){
    if(root)return root;
    root=branch(scene,'帆影码头 · 城市换乘枢纽');
    plaza=branch(root,'滨海广场');MarinaExterior.quay(plaza,CITYPARTS,CONTACT3);
    shell=branch(root,m.name,X,0,Z);
    lining=TIDE_MARINA_SKIN.build(shell,register,(x,z,width,yaw)=>rails.push({x,z,width,yaw}));
    const kit=new Kit(shell,0);
    const addGate=g=>doors.push(MarinaExterior.addGate(g,kit,shell,CITYPARTS));
    for(const gate of m.gates)if(!gate.inside)addGate(gate);
    addGate({x:m.streetX-X,z:m.streetZ-Z,role:'street',width:6,side:'N',level:0});
    TIDE_MARINA_GARDEN.build(shell);
    TIDE_MARINA_GATEWAY.build(shell,hallParts,CITYPARTS);
    TIDE_MARINA_GLASSHOUSE.build(shell,hallParts);
    const hall=TIDE_MARINA_HALL.build(root,hallParts,{assets:CITYPARTS,contacts:CONTACT3,arcade:TIDE_MARINA_ARCADE});
    TIDE_MARINA_VISITORS.build(shell);
    // The wing uses world coordinates to align with the tracks. Reparent
    // with the inverse offset so a damaged complex hides as one building.
    hall.removeFromParent();shell.add(hall);hall.position.set(-X,0,-Z);
    kit.finish();
    for(const s of [-1,1]){
      const x=m.axis+4.12*s,z=Z+m.d+.19;
      const o={x,z,core:true};abutments.push(o);
      CONTACT3.cityPart(x,z,.435,.435,.022,2.38,0,true,o);
    }
    return root;
  }
  function clearPreview(){
    if(loaded?.built)loaded.built.dispose();
    loaded=null;
  }
  function stage(level,finish){
    if(loaded?.plan.level!==level){
      clearPreview();
      const b=CITY3D.getBuilding(m.id),plan=CITYDAMAGE.roomPlan(FloorPlans.generate(b,level));
      loaded={plan,built:null,advance:CI3.prepare(b,level,plan),prewarm:null};
      if(!finish)return loaded;
    }
    if(!loaded.built){
      loaded.built=loaded.advance(finish);
      if(loaded.built){
        DamagedRooms.bind(loaded.plan,loaded.built);
        R3.scene.add(loaded.built.group);
        loaded.built.group.visible=true;
        if(!finish){
          loaded.prewarm=SceneSubmit.createPrewarmer(loaded.built.group);
        }
      }
    }else if(loaded.prewarm){
      if(loaded.prewarm(1.6))loaded.prewarm=null;
    }
    return loaded;
  }
  function into(level){
    if(!open()||G.inBuilding)return false;
    const carry=stage(level,true);
    loaded=null;bridge=false;
    carry.built.group.removeFromParent();
    if(!CITYGAME.enterBuilding(m.id,level,{curb:carry})){
      carry.built.dispose();return false;
    }
    return true;
  }
  function previewBridge(visible){
    bridge=visible;
    if(!inside()&&visible&&open())stage(2,false);
    if(!visible&&loaded?.plan.level===2&&!inside())clearPreview();
  }
  function enterBridge(x,z){
    if(!open()||!BAYRAIL.marinaBridgeOpen()||Math.abs(x-m.axis)>2.76||Math.abs(z-Z)>.67)return false;
    const ok=into(2);
    if(ok){rat.x=x*TILE;rat.y=Math.max(Z+.004,z)*TILE;}
    return ok;
  }
  function out(l,x,z){
    if(l===2&&!BAYRAIL.marinaBridgeOpen())return false;
    const b=G.inBuilding.building;
    if(!CITYGAME.leaveBuilding({curb:true}))return false;
    Casebook.outside(b);
    if(l===2&&!BAYRAIL.marinaBridge(x,z)){
      rat.y=(Z+.21)*TILE;
      into(l);return false;
    }
    bridge=l===2;
    stage(l,true);
    return true;
  }
  function step(dt){
    if(!root||block)return;
    const x=rat.x/TILE,z=rat.y/TILE,here=inside(),l=here?G.inBuilding.level:bridge?2:0;
    if(!here&&(!extent(x,z)||G.inBuilding||G.floor||rat.stairway||rat.deck||G.inPipe||G.inHole||
      TIDE_FERRY.riding()||BAYRAIL.active()&&!bridge)){
      if(loaded)clearPreview();
      CONTACT3.marinas([]);
      return;
    }
    CONTACT3.marinas(slidingDoorPanels(doors,x,z,dt,l));
    MarinaExterior.syncDoors(doors);
    if(here&&(G.inBuilding.riding||CITYGAME.onStairs()))return;
    if(!here&&bridge){
      if(BAYRAIL.active()){stage(2,z>Z-2).built?.update(dt);return;}
      bridge=false;
    }
    const dx=Math.abs(x-m.axis),a=z-Z,b=Z+m.d-z;
    if(l===2){
      if(here&&dx<=2.76&&a<-.002&&a>-.75)out(l,x,z);
      return;
    }
    if(l)return;
    const d=Math.min(a,b),near=Math.hypot(dx,d);
    const breach=opening.find(h=>panelDistance(h,x,z)<1.25);
    if(!here){
      if(near<12||breach||m.inWing(x,z)||z>m.streetZ-3&&z<m.streetZ&&Math.abs(x-m.streetX)<4){
        const syncFinish=Tide.strictVerify&&(near<3.65||!!breach);
        stage(0,syncFinish||near<1.25).built?.update(dt);
      }
      else if(loaded)clearPreview();
    }
    if(dx<=(a<b?2.76:2.064)&&Math.abs(d)<.84){
      if(here&&d<-.003)out(0,x,z);
      else if(!here&&d>.003)into(0);
    }else if(breach){
      const u=x-breach.cx,v=z-breach.cz,gap=u*breach.nx+v*breach.nz;
      if(Math.abs(u*breach.dx+v*breach.dz)>breach.w*.5)return;
      if(here&&gap>.002)out(0,x,z);
      else if(!here&&gap<-.002)into(0);
    }
  }
  function update(eye){
    if(!root)return;
    const x=eye?.x??rat.x/TILE,z=eye?.z??rat.y/TILE;
    root.visible=Math.hypot(x-m.axis,z-640)<430||inside();
    if(!root.visible)return;
    const live=inside()?G.inBuilding.level:loaded?.built?loaded.plan.level:-1;
    const lamps=DAY3.view?.lamps||0;
    TIDE_MARINA_SKIN.update(lamps);
    TIDE_MARINA_HALL.update(CityTime.hour);
    TIDE_MARINA_VISITORS.update(live,x,z);
    TIDE_MARINA_GARDEN.update(live);
    TIDE_MARINA_GATEWAY.update(lamps);
    const climbLv=inside()?CITYGAME.stairPlan()?.level??-1:-1;
    for(let i=0;i<lining.length;i++)
      lining[i].visible=live!==i&&climbLv!==i&&!(i===1&&(live===0||climbLv===0));
    plaza.visible=Math.hypot(x-m.axis,z-654)<223;
  }
  function stats(){
    return {open:open(),panes:panes.map(list=>list.length),doors:doors.map(d=>[d.g.role,d.k]),
      rails:rails.length,entries:opening.length,preview:loaded?.plan.level};
  }
  return {build,step,update,innerShell,open,inHall,shelter,enterBridge,previewBridge,reset,aperture,closest,
    strike,panels,broken,corner,section,collapse,stats};
})();
