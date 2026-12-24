// 断墙和楼板共用近处断面实例。尺寸取自结构边界，随机外观只依赖坐标与层号。
const BreachTrim=(()=>{
  let trim,glass,dirty=false,lastLayer='',trimX=0,trimZ=0;
  function fracture(h,part,rec,inside,close){
    const {cx,cz,level}=h;
    const a=cx*2,b=cz*2+level*457;
    const drift=hash(a,b),rust=drift>.35?0x653a26:0x47372f;
    // 剖开整跨后，非当前楼层没有室内模型。把保留一侧的楼板接到本层顶，露出梁底和柱缝。
    if(h.bay&&rec.b.production==='standard'&&level>(inside?.level??0)){
      const top=rec.structure.floors[level+1]?.base??rec.b.height;
      const height=top-h.base;
      part(0,height*.5,-.072,1.004,height,.13,drift<.32?0x423c39:0x393533);
      part(0,height-.188,-.355,1.008,.37,.805,0x726860);
      if(close&&Math.floor(cx+cz)%4===0)part(0,height*.49,-.148,.235,height*.98,.353,0x81796d);
    }
    if(h.suspended){
      part(0,-.132,-.035,1.009,.215,.09,0x615750);
      if(!close)return;
      for(let i=-1;i<=1;i++){
        const grain=hash(a+i,b+81),height=.113+.103*grain;
        part(.337*i,-.022-height*.51,.009,.355,height,.12+grain*.19,
          i?0x918678:0xb1a897,(grain-.5)*.24);
        part(.322*i,-.12,.08+.075*grain,.157,.063,.061,0x756959,(grain-.5)*.55);
      }
      const tilt=.26+drift*.77;
      part(.25-drift*.54,-.097,.129,.032,.034,.32,rust);
      part(.25-drift*.54,-.097-.12*Math.sin(tilt),.28+.12*Math.cos(tilt),.032,.034,.24,rust,0,tilt);
    }else if(close){
      for(let i=0;i<4;i++){
        const k=hash(a+i+13,b+153),size=.072+.216*k*drift;
        const q=hash(a+i+76,b+311);
        part((i-1.5)*.26+q*.14,.18*size,.072+q*q*1.85,size,.58*size,.1+k*.15,
          i%2?0x766557:0xa29786,q-.5);
      }
    }
  }
  // 暗色凹槽放在外表面之后，断面和窗台留在原墙位。窗台只保留在非首层。
  function build(scene){
    if(trim){
      if(scene && trim.parent!==scene)scene.add(trim);
      return;
    }
    trim=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),3072);
    trim.name='wreck:wall-sections';trim.frustumCulled=false;trim.count=0;trim.visible=false;
    trim.castShadow=trim.receiveShadow=true;
    scene.add(trim);
  }
  // 同一面墙上相邻破口合并成连续断面。门洞中间不保留悬空门柱。
  const {states,beside}=BuildingDamage;
  function update(scope,portal){
    if(!trim)return;
    const px=rat.x/TILE,pz=rat.y/TILE;
    if(!dirty && scope===lastLayer && (!states.size || Math.abs(px-trimX)+Math.abs(pz-trimZ)<6))return;
    trimX=px;trimZ=pz;
    dirty=false;lastLayer=scope;trim.count=0;
    glass?.clear();
    const mat=new THREE.Matrix4(),scale=new THREE.Vector3(),c=new THREE.Color();
    const inside=G.inBuilding;
    const nearby=[];
    if(scope==='street'||scope==='attic'||inside)for(const rec of states.values()){
      if(rec.ruined||inside&&inside.id!==rec.b.id||scope==='attic'&&!rec.b.legacy)continue;
      function collect(h,limit){
        const [x,z]=rec.b.airport&&!inside?TerminalFrame.at(h.cx,h.cz):[h.cx,h.cz];
        const dy=h.base-(inside?rec.structure?.floors[inside.level]?.base??h.base:0);
        const d=(px-x)**2+(pz-z)**2+dy*dy;
        if(d<limit*limit)nearby.push({rec,h,d});
      }
      if(rec.structure)for(const floor of rec.structure.floors){
        if(!floor.removed||inside&&floor.level<inside.level)continue;
        for(const h of floor.outline)if(h.bay||rec.b.legacy||inside&&floor.level<=inside.level+1)collect(h,36);
      }
      if(rec.b.legacy)continue;
      for(const entries of [rec.holes,rec.wounds])for(const h of entries.values()){
        const level=h.lv+(rec.b.streetLevel||0);
        if(inside&&level!==inside.level||rec.structure?.floors[level]?.cleared(h.x,h.z))continue;
        collect(h,h.hp?22:48);
      }
    }
    // 大火留下的远处裂纹不能把近处的破洞挤出实例预算。
    nearby.sort((a,b)=>a.d-b.d);
    for(const {rec,h,d} of nearby){
        if(h.glassTop){
          glass??=glassFractures(trim.parent);
          glass.pane(h,inside,rec.b.airport&&!inside?TerminalView.fwd:null,d<14*14);
          continue;
        }
        if(trim.count>=trim.instanceMatrix.count)continue;
        const {cx,cz,nx,nz,base}=h;
        const part=(u,y,v,w,t,d,color,angle=0,pitch=0)=>{
          if(trim.count===trim.instanceMatrix.count)return;
          if(pitch){
            if(nx)mat.makeRotationZ(-nx*pitch);
            else mat.makeRotationX(nz*pitch);
            mat.scale(scale.set(nx?d:w,t,nx?w:d));
          }else if(angle){
            if(nx)mat.makeRotationX(nx*angle);
            else mat.makeRotationZ(-nz*angle);
            mat.scale(scale.set(nx?d:w,t,nx?w:d));
          }else mat.makeScale(nx?d:w,t,nx?w:d);
          mat.setPosition(cx+nx*v+nz*u,base+y,cz+nz*v+nx*u);
          if(rec.b.airport&&!inside)mat.premultiply(TerminalView.fwd);
          trim.setMatrixAt(trim.count,mat);
          trim.setColorAt(trim.count++,c.setHex(color));
        };
        if(h.slab){
          fracture(h,part,rec,inside,d<14*14);
          continue;
        }
        if(h.hp){
          // 裂缝随墙片失血延长，形状由格子决定，离开后重访仍然一致。
          const depth=inside?(rec.b.thin?-.074:-.666):.037;
          const phase=cx*7.13+cz*12.9;
          const {u:origin,y:height}=h.impact;
          for(const k of [-1,1]){
            let u=origin,y=height;
            for(let i=0;i<h.stage+1;i++){
              const du=clamp((i%2?-.093:.16)*k+.047*Math.sin(phase+i*3+k),-.48-u,.48-u);
              const dy=clamp((k<0&&i<2?-.19:.237)+.068*Math.cos(phase+i),.04-y,2.94-y);
              part(u+du*.5,y+dy*.5,depth,.033-i*.004,Math.hypot(du,dy)+.018,.052,0x352e29,Math.atan2(du,dy));
              u+=du;y+=dy;
            }
          }
          continue;
        }
        if(!inside && (portal?.id!==rec.b.id || h.lv))part(0,1.21,-.76,1.56,2.62,.052,0x141518);
        // 严格按建筑实际墙厚与层高生成撕裂断面：薄墙紧贴 0.135m 墙面，绝不往室内凸出成门框隧道；
        // 顶部残墙严密封到天花板（wallH），消除门框上方漏蓝天缝与漂浮小积木块。
        const thin=!!rec.b.thin;
        const wallH=thin?3.12:2.95;
        const wallD=thin?.135:.67;
        const wallV=thin?-.006:-.33;
        const seed=cx*7.13+cz*12.9+h.lv*3.7;
        const rnd=idx=>.5+.5*Math.sin(seed+idx*4.37+Math.cos(seed*.7+idx*2.13));
        const plaster=[0xcbbca6,0xc1b29b,0xb5a58e];
        const masonry=[0x8c634d,0x765c4d,0x5f5149];

        // 1. 顶部不规则拱形残墙（5 段连续咬合一直封顶到天花板，底部露出碎砖与弯折钢筋）
        const leftOpen=rec.holes.has(beside(h,-1)),rightOpen=rec.holes.has(beside(h,1));
        for(let i=0;i<5;i++){
          const u=(i-2)*.212;
          const arch=Math.abs(i-2);
          const edgeDrop=(i===0&&leftOpen||i===4&&rightOpen)?.18:0;
          const yBot=clamp(2.40-arch*.15+(rnd(i+1)-.5)*.22+edgeDrop,1.96,2.62);
          const segH=Math.max(.34,wallH+.03-yBot);
          const segW=.245+(i===0||i===4?.035:0);
          part(u,yBot+segH*.5,wallV,segW,segH,wallD,plaster[i%3]);
          if(i%2===0){
            const coreH=.09+.07*rnd(i+11);
            part(u,yBot+.02,wallV,segW*.84,coreH,wallD*.82,masonry[i%3],(rnd(i+21)-.5)*.22);
          }
        }
        // 顶部破口垂落的少量细弯折钢筋
        for(let r=0;r<2;r++){
          const ru=(r===0?-.18:.22)+(rnd(r+31)-.5)*.14;
          const ry=2.24+(rnd(r+35)-.5)*.14;
          part(ru,ry,wallV,.022,.22+.08*rnd(r+39),.022,0x3c3633,(r?1:-1)*(.35+.25*rnd(r+41)));
        }

        // 2. 两侧阶梯锯齿状撕裂墙缘（连续咬合覆盖全高，外抹灰+内砖芯，不再画直门框）
        for(const k of [-1,1]){
          if(rec.holes.has(beside(h,k)))continue;
          const steps=7;
          for(let i=0;i<steps;i++){
            const y0=i*.32,y1=Math.min(2.36,(i+1)*.32+.055);
            const t=y1-y0,yc=(y0+y1)*.5;
            const f=rnd(i*3+k*7+50);
            // 底部略宽贴合墙脚、中段收窄留净空、顶部过渡汇入拱形顶墙
            const curve=i===0?.07:i>=5?.05:0;
            const w=.12+.09*f+curve;
            const uCenter=(.52-w*.46)*k;
            part(uCenter,yc,wallV,w,t,wallD,plaster[(i+(k>0?1:0))%3]);
            // 内露砖芯/混凝土粗糙断茬紧贴墙芯咬合，不悬空
            if(i%2===1 || i===0){
              const cw=.065+.06*rnd(i+k*11+70),ch=t*.72;
              part((.52-w*.82)*k,yc+(f-.5)*.04,wallV,cw,ch,wallD*.78,masonry[(i+1)%3],(f-.5)*.26*k);
            }
          }
          // 从侧墙断茬内伸出的两根细弯折钢筋
          part(.38*k,1.56+.18*k,wallV,.20,.020,.020,0x3f3733,.24*k);
          part(.40*k,.92-.14*k,wallV,.16,.019,.019,0x4e423b,-.28*k);
        }

        // 3. 底部处理：1F 在两侧墙脚堆放自然碎石瓦砾（去掉生硬的扁平灰门槛板）；高楼层保留锯齿残窗台
        if(h.lv){
          for(let i=0;i<3;i++){
            const u=(i-1)*.34,sillH=.30+.14*rnd(i+90);
            part(u,sillH*.5,wallV,.38,sillH,wallD,i===1?masonry[0]:plaster[i%3]);
          }
        }else{
          for(const k of [-1,1]){
            if(rec.holes.has(beside(h,k)))continue;
            for(let j=0;j<3;j++){
              const f=rnd(j*5+k*13+110);
              const rw=.09+.11*f,rh=.045+.055*rnd(j+120),rd=.08+.10*rnd(j+130);
              const ru=(.36+.16*rnd(j+140))*k;
              const rv=wallV+(j===0?-.14:j===1?.12:-.05)+(f-.5)*.12;
              part(ru,rh*.45,rv,rw,rh,rd,j===1?masonry[j%3]:plaster[j%3],(f-.5)*.65*k);
            }
          }
        }
    }
    glass?.finish();
    trim.visible=trim.count>0;
    trim.instanceMatrix.needsUpdate=true;
    if(trim.instanceColor)trim.instanceColor.needsUpdate=true;
  }
  function invalidate(){dirty=true;}
  function hide(){if(trim)trim.visible=false;glass?.clear();}
  return {build,update,invalidate,hide};
})();
