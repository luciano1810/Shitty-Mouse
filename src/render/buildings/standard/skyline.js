function facadeFar(state,materials,geometry,features,roofs){
  const {lod1Tint}=materials;
  const {mixHex, shade} = ColorHex;
  const hidden=new THREE.Matrix4().makeScale(0,0,0),transform=new THREE.Matrix4();
  // 普通楼的远景只保留从高处仍能分辨的轮廓和色块。所有楼共用按形状分组的实例。
  function ordinaryRoof(b,bb,y,cx,cz,place){
    const box=(...args)=>place('block','wall',...args);
    if(b.relief)facadeRelief(b.raw,b.relief,box,b);
    if(b.kind==='parking'){
      geometry.parkingPortal(b,2,box);
      for(let f=0;f<=b.floorCount;f++){
        const roof=f===b.floorCount,h=f&&!roof?1.29:.28;
        box(b.cx,f*FLOOR1_Y-.28+h*.5,b.cz,b.w,h,b.d,roof?0x98a5ac:0xd4cab5);
      }
      for(const x of [-1,1])for(const z of [-1,1])
        box(b.cx+x*(b.w*.5-.64),b.height*.5,b.cz+z*(b.d*.5-.64),.55,b.height,.55,0xbfc1be);
      for(const s of [-1,1]){
        box(cx,y+.28,cz+s*(b.d*.5-.1),b.w,.56,.2,0xbfc1be);
        box(cx+s*(b.w*.5-.1),y+.28,cz,.2,.56,b.d-.4,0xbfc1be);
      }
    }
    const {w,d,x0,z0}=bb,along=w>=d,turn=along?0:Math.PI*.5;
    const saw=b.style.roof==='saw';
    if(saw){
      const span=Math.min(w,d),n=CityMath.clamp(Math.floor(span/3.2),2,8);
      const len=Math.max(w,d),seg=span/n;
      for(let i=0;i<n;i++){
        const u=(i+.5)*seg;
        place('ridge','wall',along?cx:x0+u,y+.1,along?z0+u:cz,len,1.35,seg,ridgeTone(b),turn);
        // 天窗和光伏板共用一片斜面实例，颜色独立于屋面底漆。
        ridgeLights(b,i,n,(u0,u1,v0,v1,color)=>{
          const a=len*(u0+u1)*.5,v=seg*(i+(v0+v1)*.5);
          place('ridgeLight','wall',x0+(along?a:v),y+.148+1.35*v0,z0+(along?v:a),
            len*(u1-u0),1.35*(v1-v0),seg*(v1-v0),color,turn);
        });
      }
    }
    if(b.kind==='factory'){
      const x=x0+w*(saw?.22:.24),z=z0+d*(saw?.25:.28),h=10+b.seed%6;
      box(x,y+h*.5,z,1.48,h,1.48,0x9e7261);
      for(const t of [h-2.8,h-1.3])box(x,y+t+.36,z,1.51,.72,1.51,0xe6d8bc);
      if(!saw)for(const k of [.54,.81])place('tank','wall',x0+w*k,y,z,1,.94,1,0xffffff);
      return;
    }
    if(saw)return;
    if(b.style.roof==='garden'){
      if(b.gardenDesign&&b.gardenDesign!=='cross')return roofs.gardens(b,b.tiers.at(-1),null,place);
      box(cx,y+.04,cz,w*.94,.08,d*.94,0x486737);
      box(cx,y+.12,cz,w-.9,.08,.82,0xb38a5e);
      box(cx,y+.13,cz,.82,.08,d-.9,0xb38a5e);
      for(const sx of [-1,1])for(const sz of [-1,1]){
        const x=cx+sx*(w*.5-1),z=cz+sz*(d*.5-1);
        place('tree','wall',x,y,z,1,1,1,0xffffff);
        if(roofs.rockBed(b,sx,sz)&&Math.min(w,d)>10.7)
          place('gravel','wall',cx+sx*w*.25,y+.11,cz+sz*d*.25,(w-5)*.17,1,(d-6)*.17,0xffffff);
      }
      return;
    }
    if(!b.roofPreview)return;
    place('deck','wall',cx,y+.064,cz,Math.max(w,d),1,Math.min(w,d),shade(roofs.deckTone(b),.93),turn);
    roofs.courts(b,y,null,place);
    const {access,units,tank}=b.roofPreview;
    if(access?.face){
      box(access.x,y+1.23,access.z,2.18,2.38,2.62,shade(lod1Tint(b),.75));
      box(access.x,y+2.48,access.z,2.4,.12,2.85,0x486067);
    }else if(access)box(access.x,y+.163,access.z,1.12,.24,1.34,0x486067);
    if(tank)place('tank','wall',tank.x,y,tank.z,tank.r,(1.18+tank.h+tank.r*.6)/3.145,tank.r,tank.paint);
    for(const unit of units)place('fan','wall',unit.x,y,unit.z,unit.w,(unit.h+.25)/1.12,unit.d,0xffffff);
  }

  function ordinaryShape(shape,bucket){
    const box=(...a)=>geometry.boxC(bucket,...a);
    const round=(y,r0,r1,h,col)=>geometry.cylY(bucket,0,y,0,r0,r1,h,col,1,7);
    if(shape==='block')box(0,0,0,1,1,1,0xffffff);
    else if(shape==='deck')roofs.deckStrips(bucket,0,0,0,1,1,0xaaaaaa);
    else if(shape==='fan'){
      box(0,.53,0,1,.96,1,0x697575);
      box(0,1.064,0,.79,.11,.79,0x27373d);
    }else if(shape==='tree'){
      round(.08,.21,.14,1.28,0x63513b);
      round(1.36,.54,.94,.66,0x3c7240);
      round(2.02,.94,.39,.85,0x73a64b);
    }else if(shape==='gravel'){
      round(0,1,1,.02,0xd7c6a3);
      round(.02,.28,.175,.63,0x596563);
    }else if(shape==='shade'){
      round(.10,.048,.038,2.64,0x5d4a36);
      round(2.09,1,1,.16,0xffffe1);
      round(2.25,1,.02,.55,0xffffff);
    }else if(shape==='tank'){
      round(.08,.82,.82,.78,0x486067);
      round(.86,1,1,2.03,0xffffff);
      round(2.89,1,.33,.255,0x86959b);
    }else if(shape==='ridge'||shape==='ridgeLight'){
      const tone=shape==='ridge'?.8:.91;
      bucket.quad(-.5,0,-.5,-.5,1,.5,.5,1,.5,.5,0,-.5,0,0,1,1,tone,tone,tone,0,.707,-.707);
      if(shape==='ridge')bucket.quad(-.5,0,.5,.5,0,.5,.5,1,.5,-.5,1,.5,0,0,1,1,.61,.88,1,0,0,1);
    }else return false;
    return true;
  }

  // 地标的楼冠、灯带和天线同时服务中远景，普通楼的中景设备已经合进各自的楼体。
  function registerRoof(groups,b,kind){
    const top=b.tiers.at(-1),bb=FacadeShape.polyBBox(top.poly),y=top.y1;
    const cx=(bb.x0+bb.x1)/2,cz=(bb.z0+bb.z1)/2;
    b.crownParts=[];
    const place=(shape,finish,x,y,z,w,h,d,color,turn=0)=>{
      const key=shape+':'+finish;
      if(!groups.has(key))groups.set(key,{shape,finish,items:[]});
      const {items}=groups.get(key);
      const matrix=new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z);
      const slot={matrix,slot:items.length,color};
      b.crownParts.push(slot);
      items.push(slot);
    };
    const emit=(...a)=>place('bar','neon',...a);
    const metal=(...a)=>place('bar','metal',...a);
    if(b.generatedRoof)return ordinaryRoof(b,bb,y,cx,cz,place);
    if(!kind){
      // 预设中庭、规划馆等仍用原有的两级收分屋面。
      const cap=(w,h,d,color)=>place('cap','plaster',b.cx,b.height,b.cz,w,h,d,color);
      if(b.raw.complex){
        const w=b.w-2*Math.max(3,Math.floor(b.w*.32)),d=b.d-2*Math.max(3,Math.floor(b.d*.32));
        cap(w+.7,.81,d+.7,0x7fc5cc);
      }else if(b.style.roof==='garden')cap(b.w*.71,.68,b.d*.71,0x83ae62);
      else cap(b.w*.56,Math.min(12,Math.max(1.2,b.height*.08)),b.d*.56,shade(lod1Tint(b),.52));
      return;
    }
    if(kind==='helipad'){
      const r=features.padRadius(bb);
      for(const part of ['wall','neon'])place('pad',part,cx,y,cz,r,1,r,0xffffff);
      features.padLights(cx,cz,y,r,emit);
      metal(bb.x0+.75,y+1.41,bb.z0+.75,.102,2.7,.102,0x8a9094);
      emit(bb.x0+1.17,y+2.5,bb.z0+.75,.78,.2,.06,0xff7a3a);
      return;
    }
    if(kind==='hotel'||kind==='spire'){
      const r=Math.min(bb.w,bb.d)*.3;
      for(const part of ['glass','metal'])
        place(kind,part,cx,y,cz,r,1,r,kind==='spire'&&part==='metal'?b.style.trim:0xffffff);
    }
    crownSilhouette(b,kind,kind==='landmark'?(...a)=>place('bar','wall',...a):metal);
    crownBands(b,kind,emit);
    const mast=roofMast(b,kind);
    if(mast){
      const bottom=y+mast.base;
      place('mast','metal',cx,bottom,cz,1,mast.h,1,0x69727a);
      for(let i=1;i<=3;i++){
        const t=bottom+mast.h*(.36+i*.16),span=3.4*(1-i*.18);
        metal(cx,t,cz,span,.055,.055,0x4e565c);
        metal(cx,t,cz,.055,.055,span,0x4e565c);
      }
      place('bar','beacon',cx,bottom+mast.h+.12,cz,.18,.18,.18,0xffffff);
    }
  }
  function roofInstances(groups){
    const shapes=new Map(),color=new THREE.Color();
    for(const [key,{shape,finish,items}] of groups){
      if(!shapes.has(shape)){
        const R={};
        for(const kind of ['wall','metal','glass','neon'])R[kind]=new geometry.Bucket();
        if(shape==='cap'){
          const geo=R.shared=FORM3.loft('y',[[0,.5,.5],[.62,.5,.5],[.62,.359,.359],[1,.359,.359]],8,.14).toNonIndexed();
          geo.computeVertexNormals();
          geo.computeBoundingSphere();
          geo.lods=[{pixels:35,geometry:geo},{pixels:0,geometry:new THREE.BoxGeometry(1,1,1).translate(0,.5,0)}];
          R.mat=new THREE.MeshStandardMaterial({color:0x626b72,roughness:.68,metalness:.20});
          SURFACE3.apply(R.mat,'plaster');
        }else if(ordinaryShape(shape,R.wall)){
          R.shared=geometry.buildingGeometry(R.wall);
          // 复用投影裁剪，零矩阵、镜头外和不足一像素的设备不用提交。
          R.shared.lods=[{pixels:0,geometry:R.shared}];
        }else if(shape==='bar'||shape==='mast'){
          if(shape==='bar')geometry.boxC(R.wall,0,0,0,1,1,1,0xffffff,1,0);
          else geometry.cylY(R.wall,0,0,0,.18,.055,1,0xffffff,1,6);
          R.shared=geometry.buildingGeometry(R.wall);
        }else if(shape==='pad')features.pad(R,0,0,0,1,20,false);
        else lanternShell(geometry.cylY,R,shape,0,0,0,1,0xffffff);
        shapes.set(shape,R);
      }
      const R=shapes.get(shape),geo=R.shared||geometry.buildingGeometry(R[finish]);
      const mesh=new THREE.InstancedMesh(geo,R.mat||state.mats[finish],items.length);
      mesh.name='cb3-roof-profile:'+key;
      // 远景设备只在楼栋切档或销毁时换矩阵，用版本号刷新预计算的包围球。
      if(!geo.lods)mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled=mesh.visible=false;
      mesh.receiveShadow=!geo.lods&&finish!=='neon'&&finish!=='beacon';
      mesh.userData.farLOD=true;
      for(const item of items){
        item.mesh=mesh;
        mesh.setMatrixAt(item.slot,hidden);
        mesh.setColorAt(item.slot,shape==='cap'?color.setHex(item.color):color.fromArray(geometry.col3(item.color,1)));
      }
      mesh.instanceColor.needsUpdate=true;
      state.root.add(mesh);
    }
  }
  function setRoof(b,visible){
    if(!b.crownParts)return;
    const local=visible&&!!b.collapsing;
    if(local&&!b.fallingCrown){
      // 短时倾覆复用静态原件，并让每一批跟随楼体变换。
      const groups=new Map(),color=new THREE.Color();
      for(const part of b.crownParts){
        if(!groups.has(part.mesh))groups.set(part.mesh,[]);
        groups.get(part.mesh).push(part);
      }
      b.fallingCrown=new THREE.Group();
      for(const [mesh,parts] of groups){
        const copy=new THREE.InstancedMesh(mesh.geometry,mesh.material,parts.length);
        for(const [i,part] of parts.entries()){
          copy.setMatrixAt(i,part.matrix);
          mesh.getColorAt(part.slot,color);
          copy.setColorAt(i,color);
        }
        b.fallingCrown.add(copy);
      }
      b.lod1.add(b.fallingCrown);
    }
    if(b.fallingCrown)b.fallingCrown.visible=local;
    visible=visible&&!local;
    if(!!b.crownVisible===visible)return;
    b.crownVisible=visible;
    for(const {mesh,slot,matrix} of b.crownParts){
      mesh.setMatrixAt(slot,visible?matrix:hidden);
      mesh.instanceMatrix.needsUpdate=true;
      mesh.userData.active=(mesh.userData.active||0)+(visible?1:-1);
      mesh.visible=mesh.userData.active>0;
    }
  }

  function buildFarInstances(){
    const n = state.buildings.length;
    if (!n) return;
    // Shared parapet returns keep the sky edge distinct at map scale.
    const geo=MeshKit.merge([[1,1,1,0,.5,0],
      ...[-1,1].flatMap(s=>[[1.014,.034,.026,0,1.017,.488*s],[.026,.034,.97,.488*s,1.017,0]])]
      .map(([w,h,d,x,y,z])=>new THREE.BoxGeometry(w,h,d).translate(x,y,z)),{withUV:true,dispose:true});
    // 远景建筑按世界坐标平铺窗格与层高（不随盒体拉伸），并保留楼底到楼顶的轻微天光渐变。
    const p=geo.attributes.position, tones=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const sky=p.getY(i);
      tones.set([.82+.18*sky,.85+.15*sky,.89+.11*sky],i*3);
    }
    geo.setAttribute('color',new THREE.BufferAttribute(tones,3));
    geo.computeBoundingSphere();
    // Let ModelProjection drop zeroed and off-camera slots. Small silhouettes
    // retain the same window spacing and roof trim without four sub-pixel parapet boxes.
    const block=new THREE.BoxGeometry(1,1,1).translate(0,.5,0).toNonIndexed();
    block.setAttribute('color',new THREE.BufferAttribute(tones.slice(0,block.attributes.position.count*3),3));
    geo.lods=[{pixels:124,geometry:geo},{pixels:0,geometry:block}];
    const wallOptions = {
      color: 0xb8babb,
      emissive: 0xffffff,
      emissiveIntensity: .86,
      roughness: 0.76,
      metalness: 0.08,
      vertexColors: true
    };
    // 楼身和退台共享同一开间规格和整格灯色。冠顶仍按楼栋索引更新。
    const ornaments=new Map(),profiles=new Map();
    for(const b of state.buildings){
      const profile=FacadeLayout.windowProfile(b);
      if(!profiles.has(profile))profiles.set(profile,{slots:0,active:0,mesh:null});
      const batch=b.farBatch=profiles.get(profile);
      b.bodySlot=batch.slots++;
      const extra=[];
      if(b.kind!=='parking'&&!b.raw.complex&&b.tiers.length>1){
        for(const tier of b.tiers.slice(1)){
          const bb=FacadeShape.polyBBox(tier.poly);
          extra.push({slot:batch.slots++,color:lod1Tint(b),
            matrix:new THREE.Matrix4().makeScale(bb.w,tier.y1-tier.y0,bb.d)
              .setPosition((bb.x0+bb.x1)*.5,tier.y0,(bb.z0+bb.z1)*.5)});
        }
      }
      registerRoof(ornaments,b,b.farCap);
      if(extra.length)b.farParts=extra;
    }
    roofInstances(ornaments);
    state.farBatches=[...profiles.values()];
    for(const [profile,batch] of profiles){
      const mat=new THREE.MeshStandardMaterial(wallOptions);
      SURFACE3.apply(mat,'plaster');
      mat.tideSurface.facade=profile;
      const body=batch.mesh=new THREE.InstancedMesh(geo,mat,batch.slots);
      body.name='cb3-far-bodies:'+profile.pitch;
      // 楼身与入口只在切档或损毁时改写。下方 needsUpdate 同步刷新投影缓存。
      body.frustumCulled=false;
      body.castShadow=body.receiveShadow=body.visible=false;
      body.userData.farLOD=true;
      state.root.add(body);
    }

    // 中远景共用入口的原材质和投影分档，门板不再乘上墙体色。
    const doors=new Map();
    for(const b of state.buildings){
      if(!b.entranceEdge)continue;
      const source=EntryPanels.model(b.raw);
      if(!doors.has(source))doors.set(source,[]);
      doors.get(source).push(b);
    }
    for(const [source,lots] of doors){
      const mesh=new THREE.InstancedMesh(source.geometry,source.material,lots.length);
      mesh.name='cb3-'+source.name;
      mesh.frustumCulled=false;
      mesh.receiveShadow=true;
      for(const [slot,b] of lots.entries()){
        const {px,pz,nx,nz}=BuildingDoors.mounting(b.raw);
        const matrix=new THREE.Matrix4().makeRotationY(Math.atan2(nx,nz)).setPosition(px,0,pz);
        mesh.setMatrixAt(slot,hidden);
        b.entryInstance={mesh,matrix,slot,visible:false};
      }
      state.root.add(mesh);
    }
    const col = new THREE.Color();
    for (let i = 0; i < n; i++){
      const b = state.buildings[i];
      const tint = lod1Tint(b);
      const accents=[0x8bb6ae,0xdca776,0x899eae,0xedd5ba,0x9ba782,0xbb8a74];
      col.setHex(mixHex(tint,accents[(b.seed>>>6)%accents.length],.32));
      const body=b.farBatch.mesh;
      StreetExposure.tint(b.exposure,b.exposure.mean*.145,col);
      body.setColorAt(b.bodySlot,col);
      body.setMatrixAt(b.bodySlot,hidden);
      if(b.farParts)for(const item of b.farParts){
        body.setColorAt(item.slot,col.setHex(item.color));
        body.setMatrixAt(item.slot,hidden);
      }
      b._farActive=false;
    }
    for(const batch of state.farBatches)batch.mesh.instanceColor.needsUpdate=true;
  }

  function setEntry(b,visible){
    const item=b.entryInstance;
    if(!item)return;
    const {mesh,slot,matrix}=item;
    // 倾倒中的中景门跟随楼体，不能留在原地。恢复后重新使用共享槽位。
    if(visible&&b.collapsing){
      if(!item.local){
        item.local=new THREE.Mesh(mesh.geometry,mesh.material);
        item.local.applyMatrix4(matrix);
        b.lod1.add(item.local);
      }
      item.local.visible=true;
      visible=false;
    }else if(item.local)item.local.visible=false;
    if(item.visible===visible)return;
    item.visible=visible;
    mesh.setMatrixAt(slot,visible?matrix:hidden);
    mesh.instanceMatrix.needsUpdate=true;
  }
  function setFarMatrix(b,active){
    const visible=active||b.group.visible&&b.lod===1;
    setEntry(b,visible);
    setRoof(b,b.farCap?visible:active);
    if(b._farActive===active)return;
    b._farActive=active;
    const batch=b.farBatch;
    batch.active+=active?1:-1;
    batch.dirty=true;
    if(active){
      if(b.kind==='parking'&&!b.raw.complex){
        const w=Math.min(3.8,b.w*.22),d=Math.min(3.8,b.d*.22);
        transform.makeScale(w,b.height,d).setPosition(b.x0+.4+w/2,0,b.z0+.4+d/2);
      }else{
        transform.makeScale(b.w,b.farParts?b.tiers[0].y1:b.height,b.d).setPosition(b.cx,0,b.cz);
        // 两档远景都含有这块实心楼身。只用首段，不把退台、挑檐或停车楼算入。
        if(!b.farCover&&b.kind!=='parking'){
          b.farCover=new THREE.Box3(new THREE.Vector3(-.5,0,-.5),new THREE.Vector3(.5,1,.5))
            .applyMatrix4(transform).expandByScalar(-.07);
        }
      }
      batch.mesh.setMatrixAt(b.bodySlot,transform);
    }else batch.mesh.setMatrixAt(b.bodySlot,hidden);
    if(b.farParts)for(const item of b.farParts)
      batch.mesh.setMatrixAt(item.slot,active?item.matrix:hidden);
    state.farDirty=true;
  }
  // 远景和冠顶是独立实例批次。倒塌、进屋和替换都要同时提交两组变换。
  function flushSkyline(){
    if(!state.farDirty)return;
    for(const batch of state.farBatches){
      if(!batch.dirty)continue;
      batch.mesh.visible=batch.active>0;
      batch.mesh.instanceMatrix.needsUpdate=true;
      batch.dirty=false;
    }
    state.farDirty=false;
  }
  return {buildFarInstances, flushSkyline, setFarMatrix, setEntry};
}
