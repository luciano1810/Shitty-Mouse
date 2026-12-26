// 新湾城。受击点不动，连续走过近景、远景以及遮挡恢复。
// views skylinebay-front skylinebay-pane skylinebay-by-night skylinebay-layer skylinebay-corner-rain skylinebay-fracture=160 skylinebay-desk skylinebay-survey=70 skylinebay-back
// views edge-hit=162 edge-post edge-into edge-desk edge-return edge-afar
// views mouth-shop=164 mouth-bin mouth-park=153 mouth-level mouth-entry=146 mouth-south mouth-lane mouth-ramp
// views wing-solar wing-tiles wing-west wing-east-rain wing-orange-night wing-pavilion wing-windows wing-side
// views ribbon-first ribbon-blast=196 ribbon-land ribbon-exit ribbon-ceiling ribbon-mid ribbon-back ribbon-zoom=64
// views bore-shop=165 bore-low bore-park=152 bore-level bore-entry=150 bore-south bore-lane bore-ramp
// views curtain-run curtain-reveal curtain-corner curtain-inner curtain-lamps-night curtain-rain curtain-terrain curtain-clip curtain-sky
// views curve-front curve-broken=110 curve-wide curve-zoom=68 curve-after curve-far curve-reverse-rain
// views ceiling-sill ceiling-breach=88 ceiling-below ceiling-across ceiling-stored ceiling-outer
// views cutway-shop cutway-shoplow cutway-shopup cutway-bay cutway-lane cutway-van cutway-entry cutway-incline cutway-road
{
  const {x:cx,z:cz}=newBayFrame,id='xinwancheng',easting=cx+17.85;
  function park(x,z){
    CITYGAME.goto(x-.5,z-.5);
    Object.assign(rat,{x:x*TILE,y:z*TILE,inv:120,vx:0,vy:0,ang:Math.PI/2});
    CITYGAME.update(0);
  }
  routes.curtain=angle=>{
    park(easting,198);
    const x=easting,z=cz-21.6;
    if(angle==='corner')return look([cx+32,4.32,cz-23.67],[cx+26.88,2.96,cz-17.94],63);
    if(angle==='reveal')return look([x-3.13,1.64,z-.43],[x+.43,1.86,z+1.7],59);
    if(angle==='inner')return look([x+.6,5.67,z-.21],[x-1.26,5.31,z+1.41],61);
    if(angle==='terrain')return look([cx-27.7,23.27,cz-9.26],[cx-18,17.74,cz-2.94],56);
    if(angle==='clip')return look([cx+25.46,16.4,cz+21.6],[cx+18.48,13.54,cz+14.27],48);
    if(angle==='sky'){
      VisualSettings.setHour(12.07);
      return look([cx+29.41,40.13,cz+23.52],[cx+2,18.04,cz-.09],56);
    }
    if(angle==='lamps')return look([cx-19.56,2.13,cz-24.53],[cx-15.36,3.1,cz-18.55],64);
    if(angle==='rain')return look([cx+34.26,4.3,cz-26.25],[cx+24.1,4.36,cz-17.17],51);
    look([x-.37,2.28,z-3.42],[x+.4,2.54,z+1.68],58);
  };
  routes.curve=angle=>{
    park(easting,198);
    const b=CITY3D.getBuilding(id),x=Math.round(easting),z=b.y0;
    const wide=angle==='wide'||angle==='reverse',near=angle==='broken'||angle==='front';
    if(angle==='broken'){
      let hit=false;
      for(let i=0;i<7&&!hit;i++)hit=CITYBREACH.hit(b,x,z,14,false,true,0);
      check(hit,'curve breach');CITYBREACH.update();
    }
    const mall=CITYGAME.groups().newBay.userData.mall;
    const coarse=()=>mall.children.at(-1).visible;
    if(angle==='zoom'){
      const changes=[];
      drive=t=>{
        const u=t<.5?2*t:2-2*t,d=8+168*u,tele=Math.max(0,1-Math.abs(t-.5)*16);
        look([x+.314*d,1.34+d*.292,z-3.41-d],[cx+16-14*u,2+5*u,cz-21+19*u],58-38*tele);
        const v=coarse();
        if(changes.at(-1)?.[1]!==v)changes.push([frames,v]);
      };
      report=()=>{
        note('bands',{changes,near:!coarse(),loss:BuildingDamage.states.get(id)?.holes.size});
        check(!coarse()&&changes.some(v=>v[1])&&changes.length<=5,'detail unstable');
      };
    }else{
      if(wide)look([cx+21,12.7,cz-42.76],[cx+10,4.46,cz-18.4],50);
      else if(angle==='far')look([cx+57,49.32,cz-162],[cx,6.65,cz],49);
      else look([x+.34,near?1.47:1.1,z-7.13],[x+.6,1.37,z-2.38],61);
      report=()=>{
        note('band',{coarse:coarse(),x,z,loss:BuildingDamage.states.get(id)?.holes.size});
        check(coarse()===(angle==='far'),'wrong band');
      };
    }
  };
  function basement(level,key,x,z){
    if(G.inBuilding?.level!==level&&G.inBuilding)CITYGAME.leaveBuilding();
    if(!G.inBuilding&&!CITYGAME.enterBuilding(id,level))throw Error('mount '+level);
    storage={kind:key};
    Object.assign(rat,{x:x*TILE,y:z*TILE,inv:90,vx:0,vy:0});
  }
  routes.ceiling=(angle,key)=>{
    const x=cx-10.8,z=225;
    basement(angle==='outer'?1:0,key,x-.31,z+1.35);
    if(angle==='breach')check(StructuralDamage.addFloorBreach(id,1,x,z,1.65,false,true),'no floor');
    if(angle==='sill'||angle==='breach')look([x-1.067,-6.14,z+1.87],[x,-4.11,z-.49],76);
    if(angle==='below')look([x+.56,-2.28,z+.373],[x,-6.47,z],76);
    if(angle==='across')look([x+.041,-4.78,z+.612],[x,-3.24,z-.24],73);
    if(angle==='stored')look([x-1.92,-6.39,z+1.8],[x,-6.4,z-.29],60);
    if(angle==='outer')look([x-1.3,-1.21,z+1.38],[x,-4.72,z],72);
    report=()=>note('floor',{x,z,lost:BuildingDamage.floor(id,1)?.removed,store:CITYGAME.groups().newBay.getObjectByName('新湾城 · 地上店铺').visible});
  };
  routes.wing=angle=>{
    park(640,202);
    if(angle==='side')return look([cx+31.42,4.26,cz-22.32],[cx+24,3.72,cz-18.2],56);
    if(angle==='windows')return look([easting-2.06,5.29,cz-25.17],[easting,5.61,cz-20],49);
    if(angle==='pavilion')return look([easting+.127,1.25,cz-22.864],[easting-.841,1.74,cz-19.93],52);
    const {roofPlan,shoulder}=newBayRoofSections(),s=angle==='east'||angle==='solar'?-1:1;
    const at=(u,v,dy)=>{
      const [x,y,z]=roofPlan(shoulder(s,u,v,dy));
      const w=Math.cos(.122)*x+Math.sin(.122)*z,d=Math.cos(.122)*z-Math.sin(.122)*x;
      const factor=Math.min(1,Math.max(0,(Math.abs(d)-7)/7));
      return [cx-w+.258*Math.sign(d)*factor,y,cz-d];
    };
    if(angle==='solar')return look(at(.519,.384,2.711),at(.405,.48,.12),53);
    if(angle==='tiles')return look(at(.661,.23,1.96),at(.494,.324,.1),58);
    if(angle==='west')VisualSettings.setHour(12.33);
    look([cx-35*s,40,cz+25],[cx-5*s,20.2,cz],52);
  };
  routes.ribbon=angle=>{
    const b=CITY3D.getBuilding(id),x=637,z=b.y0;
    park(x,198.57);
    if(angle==='blast'){
      let struck=false;
      for(let i=0;i<7&&!struck;i++)struck=CITYBREACH.hit(b,x,z,14,false,true,0);
      check(struck,'skin not removed');CITYBREACH.update();
    }
    const mall=CITYGAME.groups().newBay.userData.mall;
    if(angle==='land')look([x-1.307,1.12,z-4.75],[x+.436,1.27,z-2.12],68);
    else if(angle==='exit')look([x+.48,.872,z+1.52],[x+.51,1.36,z-1.9],67);
    else if(angle==='ceiling')look([cx+44,91,cz-110],[cx,9,cz],32);
    else if(angle==='mid')look([cx+36,30,cz-50],[cx,8,cz],49);
    else if(angle==='back')look([cx+21.2,8.97,cz-34.76],[cx+15.3,4.26,cz-16.24],55);
    else if(angle==='zoom'){
      const timeline=[];
      drive=u=>{
        const v=1-Math.abs(2*u-1),d=12+106*v;
        look([x+(d-12)*.24,3.1+.775*(d-12),z-d],[cx+16*(1-v),3.25+4*v,cz-19+19*v],47);
        const pass=mall.children.at(-1).visible;
        if(timeline.at(-1)?.[1]!==pass)timeline.push([frames,pass]);
      };
      report=()=>{
        note('sweep',{timeline,lost:BuildingDamage.states.get(id)?.holes.size});
        check(timeline.length===3&&!timeline.at(-1)[1],'double switching');
      };
    }else look([x-.33,1.23,z-6.12],[x+.516,1.46,z-2.71],57);
    if(angle!=='zoom')report=()=>note('storey',{coarse:mall.children.at(-1).visible,lost:BuildingDamage.states.get(id)?.holes.size});
  };
  function rayLayers(x,z,bottom=-4.6){
    const ray=new THREE.Raycaster(new THREE.Vector3(x,2.77,z),new THREE.Vector3(0,-1,0),0,2.77-bottom);
    const hits=[],seen=new Set();
    R3.scene.traverseVisible(o=>{
      if(o.isMesh&&!o.isInstancedMesh)hits.push(o);
    });
    const planes=[];
    for(const h of ray.intersectObjects(hits,false)){
      const m=h.object;
      const name=[m.parent?.parent?.name,m.parent?.name,m.name,Math.round(h.point.y*1e3)/1e3,!!m.material?.tidePortal].join('/');
      if(!seen.has(name))planes.push(name);
      seen.add(name);
      if(planes.length===19)break;
    }
    note('surfaces',planes);
  }
  routes.skylinebay=angle=>{
    const x=637.5,z=203;
    const mall=CITYGAME.groups().newBay.userData.mall;
    park(x-.5,198.93);
    if(angle==='front')look([x-.52,1.4,z-6.69],[x+.06,1.49,z-2.16],58);
    if(angle==='pane'||angle==='by')look([x-1.52,1.65,z-4.12],[x+.27,1.86,z-2.71],54);
    if(angle==='layer')look([x+2.54,1.39,z-4.86],[x-.46,1.68,z-2.57],51);
    if(angle==='corner')look([x+8.17,4.65,z-8.35],[x+1.76,3.56,z-3.57],56);
    if(angle==='fracture')routes.edge('hit');
    if(angle==='desk')routes.edge('desk');
    if(angle==='survey'){
      const track=[];
      drive=t=>{
        const u=1-Math.abs(2*t-1);
        look([x+6.06*u,3.1+137*u,z-9.33-16*u],[x+(cx-x)*u,2.16+9*u,z-2.61+20.61*u],51);
        const pass=mall.children.at(-1).visible;
        if(track.at(-1)?.[1]!==pass)track.push([frames,pass]);
      };
      report=()=>{
        note('sweep',{track,lost:BuildingDamage.states.get(id)?.holes.size});
        check(track.length===3&&!track.at(-1)[1],'survey switching');
      };
    }
    if(angle==='back')look([x-1.13,1.12,z-5.65],[x+.68,1.46,z+.53],69);
  };
  routes.edge=angle=>{
    const x=637.5,z=203,entry=CITY3D.getBuilding(id);
    park(x-.5,198.93);
    if(angle==='hit'){
      let struck=false;
      for(let i=0;i<7&&!struck;i++)struck=CITYBREACH.hit(entry,x-.5,z,14,false,true,0);
      check(struck,'no opening');CITYBREACH.update();
    }
    look(...({
      hit:[[x+.318,1.35,z-6.54],[x+.16,1.46,z-1.77],57],
      post:[[x+1.932,1.22,z-4.35],[x-.31,1.24,z+.55],71],
      into:[[x+.14,1.13,z-1.23],[x+.1,1.41,z+6.15],70],
      desk:[[x-.17,1.07,z+2.33],[x+.34,1.3,z-3.62],66],
      return:[[x-.27,1.36,z-6.26],[x+.14,1.32,z-2.35],64],
      afar:[[x+4.12,62.45,z-80.27],[cx,8,cz],45]
    })[angle]);
    if(angle!=='hit')return;
    report=()=>{
      const h=Array.from(BuildingDamage.states.get(id).holes.values())[0];
      note('plot',[h.cx,h.cz,h.nx,h.nz,h.base]);
      const ray=new THREE.Raycaster(new THREE.Vector3(x,1.6,z-7),new THREE.Vector3(0,0,1),0,16);
      const probes=[];
      R3.scene.traverseVisible(o=>{if(o.isMesh&&!o.isInstancedMesh)probes.push(o);});
      note('depth',ray.intersectObjects(probes,false).slice(0,32).map(({object:m,point:p})=>
        [m.parent.name,m.name,Math.round(p.z*100)/100,!!m.material?.tidePortal]));
    };
  };
  routes.mouth=(angle,key)=>{
    routes.bore(angle==='bin'?'low':angle,key);
    if(angle==='park')look([632.22,1.62,236.21],[632.41,-2.12,235.04],79);
    if(angle==='bin')look([635.32,.83,221.26],[635.51,-2.53,223.6],73);
  };
  routes.bore=(angle,key)=>{
    const where=angle==='shop'||angle==='low'?[635.45,222.34]:angle==='park'||angle==='level'?[632.41,235.32]:[623.5,232.28];
    const [x,z]=where,down=['low','level','lane','ramp'].includes(angle);
    basement(down?1:2,key,x+2.93,z-.349);
    if(['shop','park','entry'].includes(angle))check(StructuralDamage.addFloorBreach(id,2,x,z,2.62,false,true),'no floor');
    if(angle==='low')look([x-.84,-2.27,z+.71],[x+.031,.16,z+.37],73);
    else if(angle==='level')look([x-.58,-2.32,z+3.06],[x,-.208,z-.18],69);
    else if(angle==='entry')look([x-.375,1.83,z-1.04],[x,-2.26,z+1.57],75);
    else if(angle==='south')look([x+.136,1.12,z+.4],[x,-2.96,z+3.76],78);
    else if(angle==='lane')look([x+.22,-2.26,z+3.55],[x,.27,z],77);
    else if(angle==='ramp')look([x+.084,-2.67,z-1.62],[x,-2.26,z+4.12],69);
    else look([x+.62,2.116,z+1.029],[x-.04,-2.75,z-.084],73);
    report=()=>{
      note('baycut',{angle,x,z,lost:BuildingDamage.missing(id,2,x,z)});
      if(['shop','park','entry'].includes(angle))rayLayers(x,z);
    };
  };
  routes.cutway=(angle,key)=>{
    const section=angle.startsWith('shop')?'shop':['bay','lane','van'].includes(angle)?'bay':'entry';
    const [x,z]=({shop:[635.6,222.2],bay:[632.48,235.36],entry:[623.54,232.18]})[section];
    const low=angle==='shoplow'||angle==='van'||angle==='road';
    basement(low?1:2,key,x+2.7,z+.526);
    if(angle===section)check(StructuralDamage.addFloorBreach(id,2,x,z,2.39,false,true),'no opening over '+section);
    if(angle==='shop')look([x+.6,1.99,z+1.12],[x,-1.67,z-.061],76);
    if(angle==='shoplow')look([x-.34,-2.16,z+1.2],[x,1.12,z-.32],73);
    if(angle==='shopup')look([x+.18,.93,z+.427],[x-.46,-3.31,z+.18],77);
    if(angle==='bay')look([x+.35,1.82,z+.61],[x,-2.18,z],73);
    if(angle==='lane')look([x+1.36,1.23,z-.86],[x-1.39,-3.09,z+.74],84);
    if(angle==='van')look([x-.652,-2.7,z+3.5],[x,-.18,z],74);
    if(angle==='entry')look([x-.31,1.175,z-1.35],[x,-1.84,z+1.46],72);
    if(angle==='incline')look([x-.461,.901,z+.475],[x+.2,-2.82,z+3.87],81);
    if(angle==='road')look([x+.021,-2.26,z+4.13],[x+.01,.23,z],78);
    report=()=>note('void',{section,x,z,removed:BuildingDamage.floor(id,2)?.removed,gap:BuildingDamage.missing(id,2,x,z)});
  };
}
