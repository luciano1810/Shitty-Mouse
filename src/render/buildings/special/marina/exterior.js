const MarinaExterior = (() => {
  'use strict';
  const m=TIDE_MARINA_FORM,X=m.x0,Z=m.y0,{Kit,branch,PI}=TIDE_KIT;
  const ink=0x19394a,brass=0xb88346,milk=0xf6edd7,lit=0xffe3a9;
  function addGate(g,k,shell,assets){
    const {level,width:w,role,x,z}=g,y=m.storey*level,vertical=g.side==='E'||g.side==='W';
    const yaw=({N:PI,S:0,E:PI/2,W:-PI/2})[g.side],half=w/2;
    const mount=branch(shell,'自动门 · '+role,x,y,z,yaw);
    const owner=assets.asset('glassDoor','marinaDoor');
    owner.group=branch(mount,'滑门');owner.bypassTile=true;
    assets.bounds(owner,X+x,y,Z+z,vertical?.15:w,2.52,vertical?w:.15);
    const depth=.093,leaves=[];
    k.at(x,y,z,yaw,()=>{
      k.box(0,2.873,0,w+.29,.645,.181,ink,'metal');
      for(const s of [-1,1]){
        k.box(s*(half+.035),1.408,0,.098,2.81,.175,brass,'metal');
        k.box(s*(half+.037),1.37,.094,.021,2.634,.016,lit,'emit');
        const leaf=branch(owner.group,'滑动玻璃',s*w/4,0,depth);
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
    return {g,owner,leaves,x:X+x,z:Z+z,vertical,c:Math.cos(yaw),s:Math.sin(yaw),depth,
      k:0,clock:0,offset:w/4};
  }
  function syncDoors(doors){
    for(const d of doors){
      d.owner.group.visible=!d.owner.broken;
      if(!d.owner.broken)for(const {leaf,s} of d.leaves)leaf.position.x=s*d.offset;
    }
  }

  // Exterior paving is separate from the terrain. Its only overlaps are
  // tucked below the real curbs. Thresholds finish at the indoor floor.
  function quay(parent,assets,contacts){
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
      const z=683.28,o=assets.asset('planter','city');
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
      assets.bounds(o,x,.016,z,4.21,3.601,1.15);
      contacts.cityPart(x,z,4.21,1.14,.016,.751,0,false,o);
      contacts.cityPart(x,z,.16,.16,.674,2.94,0,true,o);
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

  return {addGate, syncDoors, quay};
})();
