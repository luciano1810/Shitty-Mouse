// 帆影汇。沿同层楼板切换轨道、商场和客运服务，不改变行走坐标、朝向和速度。
const TIDE_MARINA=(()=>{
  'use strict';
  const m=TIDE_MARINA_FORM,X=m.x0,Z=m.y0,{Kit,branch,PI}=TIDE_KIT;
  const panes=Array.from({length:m.floors},()=>[]),doors=[],rails=[],opening=[],abutments=[],hallParts=[];
  const ink=0x19394a,brass=0xb88346,milk=0xf6edd7,lit=0xffe3a9;
  let root,shell,lining,plaza,loaded=null,bridge=false,block=false;
  const open=()=>!!root&&!block&&!CITYBREACH.ruined(m.id);
  const inside=()=>G.inBuilding?.id===m.id;
  // Street crowds can be in the north lobby while the player is on a
  // train or outside. Their rain cover must be local to each pedestrian.
  const inHall=(x,z)=>m.inWing(x,z)&&open();
  const extent=(x,z)=>x>X-10&&x<X+m.w+10&&z>m.streetZ-6&&z<Z+m.d+13;

  // The north wing has no street tile transition until the player reaches
  // the shops. Use the footprint for sound, light and precipitation there.
  // null leaves all other buildings, stations and streets to their own rules.
  function shelter(x,z){
    if(x<X-7||x>X+m.w+1||z<583||z>Z+m.d+.04||!open())return null;
    if(inside()){
      if(G.inBuilding.level!==3)return true;
      if(m.inGarden(x,z)||m.inside(3,x-X,z-Z))return true;
      return x>=1285.13&&x<=1312.85&&z>=Z&&z<=Z+5.01;
    }
    if(G.inBuilding||G.floor||rat.deck)return null;
    if(m.inWing(x,z))return true;
    if(typeof BAYRAIL!=='undefined'&&BAYRAIL.active()){
      const dx=x-m.shaft.x,dz=z-m.shaft.z,f=m.facing;
      const a=dx*f.x+dz*f.z,b=dz*f.x-dx*f.z;
      if(a>=-19.284&&a<=19.48&&Math.abs(b)<=19.31)return true;
    }
    return null;
  }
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
  function panelDistance(h,x,z){
    const u=x-h.cx,v=z-h.cz;
    return Math.hypot(u*h.nx+v*h.nz,Math.max(0,Math.abs(u*h.dx+v*h.dz)-h.w/2));
  }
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
  function aperture(x,z,level){
    if(level===3&&z<Z&&m.inGarden(x+.5,z+.5,-.63))return true;
    if(x<X-2||x>X+m.w+1||z<Z-2||z>Z+m.d+1)return false;
    const n=z===Z-1,s=z===Z+m.d;
    const offset=Math.abs(x+.5-m.axis);
    if(n&&offset<3.1&&(!level||level===2&&BAYRAIL.marinaBridgeOpen()))return true;
    if(!level&&s&&offset<2.15)return true;
    if(!level)for(const h of opening)if(panelDistance(h,x+.5,z+.5)<1.03)return true;
    if(level===3){
      // Interior planning uses a one-cell wall around the workspaces for
      // pathfinding. At player scale the oriented glass is the real wall.
      const u=x+.5-X,v=z+.5-Z;
      if(m.inside(3,u,v)&&!m.inside(3,u,v,1.01))return true;
    }
    return false;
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
    for(const d of doors){d.k=0;d.clock=0;}
    CONTACT3.marinas([]);
  }

  function addGate(g,k){
    const {level,width:w,role,x,z}=g,y=m.storey*level,vertical=g.side==='E'||g.side==='W';
    const yaw=({N:PI,S:0,E:PI/2,W:-PI/2})[g.side],half=w/2;
    const mount=branch(shell,'自动门 · '+role,x,y,z,yaw);
    const owner=CITYPARTS.asset('glassDoor','marinaDoor');
    owner.group=branch(mount,'滑门');owner.bypassTile=true;
    CITYPARTS.bounds(owner,X+x,y,Z+z,vertical?.15:w,2.52,vertical?w:.15);
    const leaves=[];
    k.at(x,y,z,yaw,()=>{
      k.box(0,2.873,0,w+.29,.645,.181,ink,'metal');
      for(const s of [-1,1]){
        k.box(s*(half+.035),1.408,0,.098,2.81,.175,brass,'metal');
        k.box(s*(half+.037),1.37,.094,.021,2.634,.016,lit,'emit');
        const leaf=branch(owner.group,'滑动玻璃',s*w/4,0,.093);
        const a=new Kit(leaf,0);
        a.box(0,1.283,0,half-.035,2.482,.032,0x7bc4d7,'glass');
        a.box(-s*(half/2-.021),1.29,0,.043,2.544,.068,brass,'metal');
        a.box(0,.142,0,half,.141,.054,ink,'metal');
        a.box(0,1.015,0,half-.01,.07,.043,milk,'metal');
        for(let i=0;i<5;i++)a.box((i-2)*half/5,1.128,0,half*.149,.046,.044,brass,'metal');
        a.finish();leaves.push({leaf,s});
      }
      const [front,back]=role==='street'?['帆影汇  ·  R  A  F','环岛路  ·  北门出口 ↑']:
        role==='pier'?['帆影汇  ·  轨道换乘 ↑','帆影码头  ·  外海客轮 ↑']:
        ['航务中心',g.side==='N'?'列车花园   ↗':'观海露台'];
      k.sign(0,2.855,.104,w-.075,.528,front,role==='terrace'?'OFFICES':'FAN YING  ·  '+(level+1)+'F',0);
      k.sign(0,2.855,-.104,w-.075,.528,back,role==='terrace'?(g.side==='N'?'SKY GARDEN':'TERRACE'):'TRANSFER',PI);
      k.box(0,2.546,0,w,.028,.201,lit,'emit');
    });
    doors.push({g,owner,leaves,x:X+x,z:Z+z,vertical,yaw,k:0,clock:0});
  }
  function animateDoors(x,z,dt,l){
    const panels=[];
    for(const d of doors){
      const {g,vertical,owner}=d,h=g.width/2;
      const lateral=Math.abs(vertical?z-d.z:x-d.x),normal=Math.abs(vertical?x-d.x:z-d.z);
      const active=l===g.level&&lateral<h+1.1&&normal<3.72;
      if(owner.broken){owner.group.visible=false;continue;}
      owner.group.visible=true;
      d.clock=active?.84:Math.max(0,d.clock-dt);
      d.k=Math.min(1,Math.max(0,d.k+(d.clock>0?3.95:-1.57)*dt));
      const f=d.k*d.k*(3-2*d.k);
      for(const {leaf,s} of d.leaves){
        leaf.position.x=s*(h*.5+(h+.055)*f);
        if(l!==g.level||normal>5||lateral>g.width+1)continue;
        const a=leaf.position.x,b=leaf.position.z,u=Math.cos(d.yaw),v=Math.sin(d.yaw);
        panels.push({owner,x:d.x+a*u+b*v,z:d.z-a*v+b*u,hw:h*.5,hd:.031,
          c:u,s:v,low:0,high:2.525});
      }
    }
    CONTACT3.marinas(panels);
  }

  // Exterior paving is separate from the terrain. Its only overlaps are
  // tucked below the real curbs. Thresholds finish at the indoor floor.
  function quay(parent){
    const k=new Kit(parent,32),tile=0xb8b4a4,edge=0x63777b,grey=0xa3a7a1;
    const line=(x,z,w,d,y=.065,c=edge)=>k.box(x,y+.001,z,w,.002,d,c,'stone');
    for(const p of m.paving){
      k.panel(p.corners.map(([x,y,z])=>[x,y-.017,z]),[0,1,0],.034,p.shade?grey:tile,'stone');
    }
    for(const offset of [-9,9]){
      for(const u of [-1.6,0,1.6])line(1289+offset+u,680.75,.017,8.5,.16);
      for(const z of [677.3,679,680.7,682.4,684.1])line(1289+offset,z,5.99,.016,.16);
    }
    for(const [x,z0] of [[1248,610],[1331,631]]){
      for(const s of [-1,1])line(x+1.654*s,(z0+681.5)*.5,.064,681.5-z0);
      for(let z=z0+1;z<681;z+=2)line(x,z,3.3,.022);
    }
    for(const [x0,x1,z] of [[1250,1275,679.5],[1303,1329,679.5],[1315,1329,632.8]]){
      for(const s of [-1,1])line((x0+x1)/2,z+s*1.654,x1-x0,.065);
      for(let x=x0+1;x<x1;x+=2)line(x,z,.021,3.27);
    }
    // Waterside lighting and planters leave both alternative routes clear.
    for(const x of [1251,1259,1267,1275,1304,1312,1320,1328]){
      const z=683.28,o=CITYPARTS.asset('planter','city');
      k.object(o,()=>{
        k.box(x,.286,z,4.2,.511,1.11,0xcdbda6,'stone');
        k.box(x,.545,z,4.29,.105,1.16,0xa5754c,'wood');
        for(let i=0;i<9;i++){
          const a=x+(i-4)*.458,b=z+.12*Math.cos(i);
          k.ellipse(a,.674,b,.749,.571+.21*Math.sin(i+x),.897,[0x527852,0x699052,0x366d54][i%3],'matte');
        }
        k.cyl(x,1.867,z,.053,2.669,ink);
        k.cyl(x,3.24,z,.194,.545,lit,'emit');
        k.cyl(x,3.554,z,.294,.117,ink,'metal');
      });
      CITYPARTS.bounds(o,x,.016,z,4.21,3.601,1.15);
      CONTACT3.cityPart(x,z,4.21,1.14,.016,.751,0,false,o);
      CONTACT3.cityPart(x,z,.16,.16,.674,2.94,0,true,o);
    }
    for(const [x,z,yaw] of [[1248,642,0],[1331,646,0],[1321,632.8,PI/2],[1262,679.5,-PI/2],[1316,679.5,PI/2]]){
      k.at(x,.067,z,yaw,()=>{
        for(const s of [-1,1]){
          k.box(s*.456,.0005,0,.073,.003,2.85,s<0?0x3e7869:brass,'metal');
          for(const t of [-1,1])k.box(s*.456+t*.116,.0007,s*1.345,.369,.003,.065,ink,'metal',s*t*.87);
        }
      });
    }
    k.finish();
  }
  function build(scene,city){
    if(root)return root;
    root=branch(scene,'帆影码头 · 城市换乘枢纽');
    plaza=branch(root,'滨海广场');quay(plaza);
    shell=branch(root,m.name,X,0,Z);
    lining=TIDE_MARINA_SKIN.build(shell,register,(x,z,width,yaw)=>rails.push({x,z,width,yaw}));
    const kit=new Kit(shell,0);
    for(const gate of m.gates)if(!gate.inside)addGate(gate,kit);
    addGate({x:m.streetX-X,z:m.streetZ-Z,role:'street',width:6,side:'N',level:0},kit);
    TIDE_MARINA_GARDEN.build(shell);
    TIDE_MARINA_GATEWAY.build(shell,hallParts);
    TIDE_MARINA_GLASSHOUSE.build(shell,hallParts);
    const hall=TIDE_MARINA_HALL.build(root,hallParts);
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
        R3.scene.add(loaded.built.group);
        loaded.built.group.visible=true;
        if(!finish && typeof Tide!=='undefined' && Tide.createPrewarmer){
          loaded.prewarm=Tide.createPrewarmer(loaded.built.group);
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
    animateDoors(x,z,dt,l);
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
        const syncFinish=!!(typeof Tide!=='undefined'&&Tide.strictVerify)&&(near<3.65||!!breach);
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
    TIDE_MARINA_SKIN.update();
    TIDE_MARINA_HALL.update();
    TIDE_MARINA_VISITORS.update(live,x,z);
    TIDE_MARINA_GARDEN.update(live);
    TIDE_MARINA_GATEWAY.update(live,x,z);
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
    strike,panels,broken,collapse,stats};
})();
