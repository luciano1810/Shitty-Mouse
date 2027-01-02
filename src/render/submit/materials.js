// 贴图序号和材质变体跨帧复用。门户、路坑、水面和动画材质独立刷新。
function surfaceUpload(gpu,world){
  let textureSerial=0,materialSerial=0;
  const white=new THREE.Color(1,1,1), black=new THREE.Color(0,0,0);
  const knobs=new Float32Array(40);
  function texture(t){
    if(!t?.image || !t.image.width || !t.image.height)return 0;
    if(!t._nativeTex)t._nativeTex=gpu.track(3,{id:++textureSerial,version:-1});
    const a=t._nativeTex,img=t.image;
    if(a.version!==t.version){
      const t0=gpu.nowCamera?performance.now():0;
      const canvas=portableInk && img.getContext;
      const data=canvas?img.getContext('2d').getImageData(0,0,img.width,img.height).data:img.png||img.data||img.ink;
      if(!data)return 0;
      const mip=canvas||(img.png||t.isDataTexture||t.isCanvasTexture)&&t.generateMipmaps;
      __bridge(3,a.id,img.width,img.height,data,+t.flipY,+!!img.png,+!!mip);
      a.version=t.version;
      if(t._releaseCanvas)releaseInk(img);
      if(t0)gpu.coldUploadMs+=performance.now()-t0;
    }
    return a.id;
  }
  function material(m,vertex,order,extra,feather,road,windowPass=0){
    // 同一源材质可以同时出现在近窗、远窗和普通玻璃上。各通道独立缓存原生材质。
    const opaque=windowPass===2;
    const key=order*64+windowPass*16+(road?8:0)+(vertex?1:0)+(extra?2:0)+(feather?4:0);
    let entry=key===0?m._tideM0:key===1?m._tideM1:m._tideMats?.get(key);
    if(entry?.last===gpu.frame)return entry.id;
    if(!entry){
      const variants=m._tideMats??=new Map();
      entry=variants.get(key);
      if(!entry){entry=gpu.track(2,{id:++materialSerial,prev:new Float32Array(40)});variants.set(key,entry);}
      if(key===0)m._tideM0=entry;else if(key===1)m._tideM1=entry;
    }
    else if(entry.fast){
      const c=m.color||white,glow=m.emissive||black,op=m.opacity??1,ei=m.emissiveIntensity??1,rg=m.roughness??.81;
      const mv=m.version||0,tv=m.map?m.map.version:-1,ev=m.emissiveMap?m.emissiveMap.version:-1;
      const roadCuts=road&&world.roads.count?world.roads.holes:null;
      if(entry.mv===mv&&entry.tv===tv&&entry.ev===ev&&entry.holes===roadCuts&&
         entry.tex===m.map&&entry.emap===m.emissiveMap&&entry.metal===m.metalness&&
         entry.surface===m.tideSurface&&entry.kind===m.tideSurface?.kind&&
         entry.cr===c.r&&entry.cg===c.g&&entry.cb===c.b&&entry.op===op&&
         entry.er===glow.r&&entry.eg===glow.g&&entry.eb===glow.b&&entry.ei===ei&&entry.rg===rg){
        entry.last=gpu.frame;
        return entry.id;
      }
    }
    const un=m.uniforms||{},core=m.tideSurface,mask=m.tidePortal;
    let type=SURFACE3.codes[core?.kind]||0;
    // Asset painters can supply their own finish. Keep legacy solid meshes
    // on the same lighting path, but leave labels, masks and effects alone.
    const solid=m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial;
    if(!type&&solid&&!m.transparent){
      type=m.metalness>=.48?7:m.roughness<=.32?8:20;
    }
    if(core?.plan)type=13;
    if(un.halfArc)type=15;
    if(un.gain||un.uColor&&!un.uMap)type=17;
    // Use the spare emission slot for the shared four-channel detail atlas.
    // Atlas and emission are mutually exclusive, floor codes stay unfiltered.
    const detail=((type>0&&type<=13)||type===24||type===23||type===21||type===20||
      type===26||type===27||type===28)&&!m.emissiveMap&&!core?.packed&&!core?.facade;
    const map=m.map||un.uMap?.value,tex=texture(map),floor=texture(core?.plan?.tex);
    const emit=texture(type===19?m.normalMap:detail?SURFACE3.detail():core?.packed||m.emissiveMap);
    const c=m.color||un.uColor?.value||white,glow=m.emissive||black;
    const u=knobs;
    u.fill(0);
    u[0]=c.r;u[1]=c.g;u[2]=c.b;u[3]=un.uOpacity?.value??(un.gain?un.gain.value*.10:m.opacity??1);
    u[4]=glow.r;u[5]=glow.g;u[6]=glow.b;u[7]=m.emissiveIntensity??1;
    u[8]=m.roughness??.81;u[9]=m.metalness??0;u[10]=m.alphaTest||0;u[11]=type;
    u[12]=map?.repeat?.x??1;u[13]=map?.repeat?.y??1;u[14]=map?.offset?.x??0;u[15]=map?.offset?.y??0;
    u[16]=+(m.isMeshBasicMaterial||m.isSpriteMaterial||m.isLineBasicMaterial||m.isPointsMaterial||m.isShaderMaterial||false);
    u[17]=+(vertex||extra);u[18]=+(map?.encoding===THREE.sRGBEncoding);u[19]=+(core?.local??!core);
    if(detail)u[20]=1;
    if(core?.packed){
      // 图集的第二张图为线性法线 XY、粗糙度和遮蔽。表面编号与 UV 分离。
      u[20]=2;
      u[24]=core.normal;u[25]=core.rough;u[26]=core.ao;u[27]=core.family;
    }
    if(feather)u[21]=1;
    // Fur uses signed width (mm) and local snout length (m). Skin uses a ring count.
    if(core?.fibreMM){u[22]=core.fibreMM;u[23]=core.snout||0;}
    if(core?.tailBands)u[22]=core.tailBands;
    if(un.halfArc){u[20]=un.progress.value;u[21]=un.phase.value;u[22]=un.halfArc.value;u[23]=un.suction.value;}
    if(type===18)u[3]=.64;
    if(core?.plan)core.plan.area.toArray(u,24);
    if(type===19){
      const b=world.ferry.boat(),dir=b.from?-1:1;
      // The water uses the simulation clock so pause also freezes the sea.
      u[20]=core.patch;u[21]=b.y;u[22]=G.t;
      u[24]=b.x;u[25]=b.z;u[26]=dir*Math.cos(b.yaw);u[27]=-dir*Math.sin(b.yaw);
      if(b.berth<0){
        u[23]=Math.sqrt(Math.max(0,4*b.f*(1-b.f)))*(b.throttle??1);
        const at=b.from*world.ferry.period*.5+b.elapsed;
        const near=world.ferry.sample(at-.52),far=world.ferry.sample(at-1.18);
        u[12]=near.x-b.x;u[13]=near.z-b.z;u[14]=far.x-b.x;u[15]=far.z-b.z;
      }
    }
    // Negative warning.w tags sewer surfaces, independent of the ocean shader.
    if(m.sewerSurface){
      u[23]=m.sewerSurface==='water'?-2:-1;
      u[22]=m.drift||0;
      u[24]=m.flow||0;
    }
    if(core?.facade){
      // 中景直接使用几何中的开间坐标，远景按实例宽度和标准节距求开间。
      u[13]=1/FLOOR1_Y;
      u[22]=core.facade.pitch;
      u[23]=8+core.facade.strip;
    }
    if(core?.gutter)u[23]=1;
    if(core?.puddle)u[23]=2;
    if(core?.poolSurface)u[23]=5.5;
    if(core?.wear&&!map)u[23]=5;
    if(core?.curtainWall)u[23]=6;
    if(core?.lobbyPane)u[23]=1;
    if(core?.clinicPane)u[22]=-5.5; // keep the landmark fade in warning.w
    if(core?.housePanel)u[23]=7;
    if(core?.vehicle)u[23]=7.5;
    if(core?.window){
      u[23]=3;
      u[24]=core.window.clear;u[25]=core.window.opaque;
      // 正常街宽内首层橱窗保持本色，仍在原来的距离切回不透明批次。
      u[26]=windowPass===3?OPEN_ROOM_FADE.clear:Math.min(8,core.window.opaque-.5);
      u[27]=windowPass===3?OPEN_ROOM_FADE.opaque:core.window.opaque;
    }
    // Reserve the extended near pass for the old house's four clear panes.
    // Sliding door glass follows the same curve without an instance batch.
    if(core?.courtyard&&(!core.window||windowPass===3)){
      u[23]=2;u[24]=OPEN_ROOM_FADE.clear;u[25]=OPEN_ROOM_FADE.opaque;
    }
    if(windowPass===1){
      // 地标保留各自的玻璃颜色、粗糙度和夜间灯光，仅渐变透明度。
      u[23]=4;u[24]=WINDOW_FADE.clear;u[25]=WINDOW_FADE.opaque;
    }
    if(opaque)u[3]=1;
    const maskData=mask?BuildingCuts.data(mask):null;
    const maskN=maskData?maskData.length/4:0;
    const maskActive=maskN>0;
    if(maskActive)mask.lobby.toArray(u,28);
    u[32]=tex;u[33]=emit;u[34]=floor;u[35]=maskN;
    u[36]=order;u[37]=map?.wrapS===THREE.RepeatWrapping?1:0;
    u[38]=+(m.side===THREE.BackSide);u[39]=m.polygonOffset?Math.min(.002,-(m.polygonOffsetFactor||0)*.00021):0;
    const cut=(road||type===19)&&!maskActive&&world.roads.count>0;
    if(cut){u[28]=-9999;u[35]=world.roads.count*2;}
    const flags=(!opaque&&(m.transparent||u[3]<.999||m.blending===THREE.AdditiveBlending)?1:0)|
      (m.blending===THREE.AdditiveBlending?2:0)|(m.side!==THREE.FrontSide?4:0)|(m.depthTest===false?8:0)|
      (maskActive||cut?16:0);
    let send=entry.flags!==flags;
    for(let i=0;i<u.length&&!send;i++){
      if(entry.prev[i]===u[i])continue;
      if(i===3 && type!==15 && u[3]>.005 && u[3]<.995 && Math.abs(entry.prev[3]-u[3])<.0025)continue;
      send=true;
    }
    const holes=cut?world.roads.holes:maskData;
    if(entry.holes!==holes)send=true;
    if(send){
      __bridge(2,entry.id,flags,u,holes);
      entry.flags=flags;entry.prev.set(u);entry.holes=holes;
    }
    if(Tide.frameFinishes)Tide.frameFinishes[type]=(Tide.frameFinishes[type]||0)+1;
    if(!Tide.frameFinishes&&!m.uniforms&&!mask&&type!==19&&m.sewerSurface!=='water'&&!core?.plan&&!core?.packed){
      entry.fast=true;
      entry.mv=m.version||0;entry.tv=m.map?m.map.version:-1;entry.ev=m.emissiveMap?m.emissiveMap.version:-1;
      entry.tex=m.map;entry.emap=m.emissiveMap;entry.metal=m.metalness;
      entry.surface=core;entry.kind=core?.kind;
      entry.cr=c.r;entry.cg=c.g;entry.cb=c.b;entry.op=m.opacity??1;
      entry.er=glow.r;entry.eg=glow.g;entry.eb=glow.b;entry.ei=m.emissiveIntensity??1;entry.rg=m.roughness??.81;
    }else entry.fast=false;
    entry.last=gpu.frame;
    return entry.id;
  }

  function warm(m){
    texture(m.map||m.uniforms?.uMap?.value);
    texture(m.emissiveMap);
    texture(m.normalMap);
    texture(m.tideSurface?.plan?.tex);
    texture(m.tideSurface?.packed);
  }
  return {texture,material,warm};
}
