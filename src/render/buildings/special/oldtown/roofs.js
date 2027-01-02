// 天花板、屋面设施与阁楼脚下的开口来自同一份楼板。
function oldTownRoofs({WALL_H,ATTIC_H,OUTDOOR,isWallChar,building,partition}){
  let root,atticFloor,roofMat,ceilingLightMat;
  // 阁楼仅在实际木梯上方留出贯通梯井。
  function stairOpening(){
    const s=OldStairs.shape(HOUSE_STAIRS);
    return [[s.mid-s.width,s.z,s.mid+s.width,s.end]];
  }
  function atticSurface(w,h,gaps){
    const pos=[],uv=[],idx=[],{dx,dy}=HOUSE;
    slabPanels3(dx,dy,dx+w,dy+h,gaps,(l,t,r,b)=>{
      const n=pos.length/3;
      for(const z of [t,b])for(const x of [l,r]){
        const u=x-dx,v=z-dy;
        pos.push(u-w/2,h/2-v,0);uv.push(u/w,1-v/h);
      }
      idx.push(n,n+2,n+1,n+1,n+2,n+3);
    });
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    return geo;
  }

  // 旧城各栋楼连续存在于街道场景中。只有封闭房间有顶，户外地块不参与。
  const roofHeight=new Float32Array(WORLD_W*WORLD_H);
  const slabs=[];
  const oldRoofs=[];
  const fixtures=new Map();
  let accessMesh;
  const hidden=new THREE.Matrix4().makeScale(0,0,0);
  function syncFixtures(r){
    if(!r)return;
    for(const o of r.items){
      const range=fixtures.get(o);
      if(!range||BuildingDamage.roofFixture(r,o))continue;
      for(let i=range.start;i<range.end;i++)accessMesh.setMatrixAt(i,hidden);
      accessMesh.instanceMatrix.needsUpdate=true;
      fixtures.delete(o);
    }
  }
  const roofCells=new Array(WORLD_W*WORLD_H);
  const roofAt=(x,z)=>x>=0&&x<WORLD_W&&z>=0&&z<WORLD_H?roofCells[Math.floor(z)*WORLD_W+Math.floor(x)]:null;
  function registerRoof(b,y){
    const {x0,z0,x1,z1}=b;
    const r=RoofPlan.create(b,y,(x,z)=>x>=x0&&x<x1&&z>=z0&&z<z1?y:null,0);
    for(let j=z0;j<z1;j++)roofCells.fill(r,j*WORLD_W+x0,j*WORLD_W+x1);
    oldRoofs.push(r);
  }
  // 临街黄梯只保留模型和梯顶支撑面，不作为屋顶检修口。
  function buildRoofAccess(){
    const boxes=[];
    fixtures.clear();
    function box(x,y,z,w,h,d,color){boxes.push({x,y,z,w,h,d,color});}
    for(const r of oldRoofs){
      const {x0,z0,x1,z1,shop}=r.b,y=r.base;
      const faces=[[0,1],[0,-1],[1,0],[-1,0]];
      search:for(const [dx,dz] of faces){
        const n=dx?z1-z0:x1-x0;
        for(let s=0;s<n-2;s++){
          const k=1+(s+3)%(n-2);
          const i=dx?(dx>0?x1-1:x0):x0+k,j=dz?(dz>0?z1-1:z0):z0+k;
          const ch=MAP[0].grid[j+dz]?.[i+dx];
          if(!isWallChar(MAP[0].grid[j][i])||!OUTDOOR.has(ch)||BLOCK.has(ch))continue;
          const x=i+.5,z=j+.5;
          if(r.items.some(o=>Math.hypot(o.x-x,o.z-z)<.95))continue;
          if(MAP[0].objs.some(o=>!o.broken&&i+dx>=o.x&&i+dx<o.x+(o.w||1)&&
              j+dz>=o.y&&j+dz<o.y+(o.h||1)))continue;
          const part=RoofPlan.item(r,'ladder',x,z,.7,.7,y+.055);
          r.ladder={x:x+dx,z:z+dz,part};
          const start=boxes.length;
          const section=partition(i,j);
          const offset=(dx?section.w:section.d)*.5+.13;
          const rail=(u,v,h,w,d,t,col)=>box(x+dz*u+dx*v,h,z+dx*u+dz*v,dx?d:w,t,dx?w:d,col);
          for(const side of [-1,1]){
            rail(side*.285,offset,y/2+.24,.064,.084,y+.48,0xffbc24);
            rail(side*.285,offset/2,y+.45,.064,offset+.07,.072,0xffbc24);
            rail(side*.285,.03,y+.24,.064,.07,.48,0xffbc24);
          }
          const count=Math.ceil(y/.27);
          for(let a=1;a<=count;a++)rail(0,offset,y*a/count,.56,.085,.054,0xf5d165);
          rail(0,0,y+.025,.74,.78,.05,0x39444c);
          for(let a=-1;a<=1;a++)rail(0,a*.22,y+.055,.49,.065,.012,0xffbc24);
          fixtures.set(part,{start,end:boxes.length});
          break search;
        }
      }
      const types=shop?['fan','food']:['food','bell','fan'];
      for(const item of RoofPlan.furnish(r,r.b,types)){
        const start=boxes.length;
        RoofFixtures.drawFixture(item,box);
        fixtures.set(item.part,{start,end:boxes.length});
      }
    }
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.71}),boxes.length);
    const matrix=new THREE.Matrix4(),color=new THREE.Color();
    boxes.forEach(({x,y,z,w,h,d,color:c},i)=>{
      mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
      mesh.setColorAt(i,color.setHex(c).convertSRGBToLinear());
    });
    accessMesh=mesh;
    mesh.name='w3:roof-access';mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
  }
  function ceilingAt(x,z,level=0){
    if(level===1)return !BuildingDamage.roofMissing(OldTownBuildings.home,x,z)&&x>=HOUSE.dx && x<HOUSE.dx+HOUSE.iw+1 &&
      z>=HOUSE.dy && z<HOUSE.dy+HOUSE.ih+1 ? FLOOR1_Y+ATTIC_H : Infinity;
    if(x<0 || z<0 || x>=WORLD_W || z>=WORLD_H)return Infinity;
    return roofHeight[Math.floor(z)*WORLD_W+Math.floor(x)]||Infinity;
  }
  // 只在建模时用于定位屋面上的设施。
  function roofTop(x,z){
    let y=WALL_H;
    for(const b of slabs){
      if(b.high>y && Math.abs(x-b.x)<=b.hw && Math.abs(z-b.z)<=b.hd)y=b.high;
    }
    return y;
  }

  let slabMesh,ceilingPanels;
  function mountSlabs(geo){
    const slab=new THREE.InstancedMesh(geo,roofMat,slabs.length);
    slab.name='w3:ceilings';
    slab.frustumCulled=false;slab.castShadow=slab.receiveShadow=true;
    const m=new THREE.Matrix4();
    slabs.forEach(({x,z,hw,hd,low,high},i)=>{
      m.makeScale(2*hw,high-low,2*hd).setPosition(x,(low+high)/2,z);
      slab.setMatrixAt(i,m);
    });
    slab.instanceMatrix.needsUpdate=true;
    root.add(slab);

    return slab;
  }

  // 支撑变化不重建整个老城。屋顶、阁楼木面和相机碰撞一起裁切，灯和梯井仍归原楼层。
  function removeFloor(b,floor){
    syncFixtures(roofAt(b.x0,b.z0));
    if(!slabMesh||b.kind==='house'&&!floor.level)return;
    const home=b.kind==='house';
    const all=[],roof=[];
    // 顶棚与实际楼板的开口不同。整跨裁切覆盖井道边缘，局部爆破只影响楼板。
    for(const r of floor.bays.concat(floor.sections.filter(s=>!s.bay))){
      const gap=[r.x0,r.z0,r.x1,r.z1];
      all.push(gap);
      if(r.bay)roof.push(gap);
      for(let j=r.z0;j<r.z1;j++)roofHeight.fill(0,j*WORLD_W+r.x0,j*WORLD_W+r.x1);
    }
    let next=trimSlabs3(slabs,all,s=>!home||s.low<FLOOR1_Y);
    if(home){
      if(roof.length)next=trimSlabs3(next,roof,s=>s.low>=FLOOR1_Y);
      atticFloor.geometry.dispose();
      atticFloor.geometry=atticSurface(HOUSE.iw+1,TERRACE.r1+1-HOUSE.dy,stairOpening().concat(all));
    }
    slabs.splice(0,slabs.length,...next);
    const geo=slabMesh.geometry;
    slabMesh.removeFromParent();
    slabMesh.dispose();
    slabMesh=mountSlabs(geo);
    ceilingPanels.lightBars.forEach((light,i)=>{
      if(light.disabled)return;
      if(floor.cleared(light.x,light.z)||!light.legacyFloor&&floor.lost(light.x,light.z)){
        light.disabled=true;
        ceilingPanels.setMatrixAt(i,hidden);
      }
    });
    ceilingPanels.instanceMatrix.needsUpdate=true;
  };

  function buildRoofs(gaps){
    const lights=[];
    const {dx,dy,iw,ih}=HOUSE;
    roofHeight.fill(0);
    function box(l,t,r,b,lo,hi){
      slabs.push(slabBox3(l,t,r,b,lo,hi));
    }
    function cover(l,t,r,b,y,top,openings=[]){
      for(let row=t;row<b;row++)roofHeight.fill(y,row*WORLD_W+l,row*WORLD_W+r);
      slabPanels3(l,t,r,b,openings,(x,z,u,v)=>box(x,z,u,v,y,top));
    }
    // 楼板侧边封住墙顶与楼上地板间的半米高差，顶面和阁楼木地板错开。
    // 楼板与二楼地面一起延伸到露台外沿，阁楼屋顶仍止于外墙。
    cover(dx,dy,dx+iw+1,TERRACE.r1+1,WALL_H,FLOOR1_Y-.003,gaps);
    const top=FLOOR1_Y+ATTIC_H;
    box(dx,dy,dx+iw+1,dy+ih+1,top,top+.13);
    registerRoof(OldTownBuildings.home,top+.13);
    for(const lot of [...RESIDENCES,...SUPERMARKETS]){
      const {bx0,by0,bx1,by1}=lot;
      cover(bx0,by0,bx1+1,by1+1,WALL_H,WALL_H+.13);
      registerRoof(building(lot.buildingId),WALL_H+.13);
    }

    // 商场的整层挑高，夹层上方保留抬头和转动镜头所需的净空。
    for(const mall of OldTownBuildings.buildings){
      if(mall.kind!=='mall')continue;
      const {x0:l,x1:r,z0:t,z1:b}=mall;
      const y=4.42;
      cover(l,t,r,b,y,y+.14);
      registerRoof(mall,y+.14);
      for(const z of [t,b-1])box(l,z,r,z+1,WALL_H,y);
      for(const x of [l,r-1])box(x,t+1,x+1,b-1,WALL_H,y);
      for(let x=l+3;x<r-1;x+=5)for(const z of [t+3,b-3])lights.push([x,y,z,1.8]);
    }
    for(const m of SUPERMARKETS)for(let x=m.bx0+3;x<m.bx1;x+=4)
      for(let z=m.by0+2;z<m.by1;z+=4)lights.push([x,WALL_H,z,1.5]);
    for(const h of RESIDENCES)lights.push([(h.ix0+h.ix1+1)/2,WALL_H,h.iy1-1,.85]);
    // 一楼灯位随活动区布置。梯井上方留空，卫浴和玄关分别照明。
    const homeLights=[
      [3.9,4.75,.68],[8.35,3.41,.68],[9.18,6.51,.48],
      [15,2.46,.84],[19.68,2.46,.84],[17,5.33,.68],[23,6,.48],
      [3.36,9.58,.52],[6,13.37,.52],[9.48,14.19,.5],[9.73,10.38,.55],
      [15,10.19,.64],[18.98,12,1.04],[22,12,1.04]
    ];
    for(const [x,z,w] of homeLights)lights.push([dx+x,WALL_H,dy+z,w]);
    // The loft has its own partitions. Keep warm, compact ceiling lights off
    // the reading nook, the headboard and the laundry room pendant.
    for(const [u,v,width,depth,ch] of LOFT_ROOMS){
      const count=Math.ceil(width/5);
      for(let i=0;i<count;i++){
        const x=dx+u+width*(i+.5)/count,z=dy+v+depth/2;
        if(ch==='b'&&i===1)continue;
        if(ch==='*'&&i===0)lights.push([dx+2.5,top,dy+13.84,.52]);
        else lights.push([x,top,z,.46]);
      }
    }

    const geo=new THREE.BoxGeometry(),normal=geo.attributes.normal;
    const colors=[],color=new THREE.Color();
    for(let i=0;i<normal.count;i++){
      const y=normal.getY(i);
      color.setHex(y<-.5?0xeee7db:y>.5?0x837e79:0xb6ab9c).convertSRGBToLinear();
      colors.push(color.r,color.g,color.b);
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    slabMesh=mountSlabs(geo);
    const m=new THREE.Matrix4();
    // 使用同一张实例表生成灯罩与下表面光源，避免家具或角色代替顶灯。
    const panels=new THREE.InstancedMesh(new THREE.BoxGeometry(),ceilingLightMat,lights.length);
    ceilingPanels=panels;
    panels.name='w3:ceiling-lights';panels.frustumCulled=false;
    lights.forEach(([x,y,z,w],i)=>{
      panels.setMatrixAt(i,m.makeScale(w,.036,y===top?w:.29).setPosition(x,y-.017,z));
      const drop=y===top?ATTIC_H:y;
      const light=LIGHT3.bar(panels,x,y-.055,z,w,0,1.84,null,null,drop+.34);
      light.color=0xffe4ba;
      light.legacyFloor=y===top?1:0;
    });
    panels.instanceMatrix.needsUpdate=true;
    root.add(panels);
  }

  function build(group){
    root=group;
    roofCells.fill(null);
    slabs.length=oldRoofs.length=0;
    if(!roofMat){
      roofMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:0});
      ceilingLightMat=new THREE.MeshBasicMaterial({color:0xffe4ba,toneMapped:false});
      roofMat.__keep=ceilingLightMat.__keep=true;
      SURFACE3.apply(roofMat,'plaster');
    }
    const gaps=stairOpening();
    buildRoofs(gaps);
    return gaps;
  }
  function loft(floors,gaps){
    atticFloor=floors.loft(atticSurface(HOUSE.iw+1,TERRACE.r1+1-HOUSE.dy,gaps));
    return atticFloor;
  }
  return {build,loft,buildRoofAccess,slabs,oldRoofs,ceilingAt,roofAt,roofTop,removeFloor,syncFixtures};
}
