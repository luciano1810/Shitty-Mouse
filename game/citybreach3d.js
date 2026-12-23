/* 楼房的实际损坏层。规划数据、可复用的户型、合批几何都不直接写死损伤。
   一个破口同时连接室内墙片、外墙渲染、街面占格和出入楼逻辑。 */
const CITYBREACH=(()=>{
  'use strict';
  const states=new Map(),patches=new Map(),portalPool=new Map(),restores=[],passages=[],unstable=new Set(),collapsing=[];
  const PORTAL_POOL_MAX=32;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const ease=t=>{const x=clamp(t,0,1);return x*x*(3-2*x);};
  const key=(lv,x,z)=>lv+':'+x+','+z;
  const open=(id,lv,x,z)=>!!states.get(id)?.holes.has(key(lv,x,z));
  const ruined=id=>!!states.get(id)?.ruined;
  let trim,dirty=false,lastLayer='',portal=null,trimX=0,trimZ=0;
  const portalBounds={value:new THREE.Vector4()};
  const initialCapacity=4;
  const fallMat=new THREE.Matrix4(),tiltMat=new THREE.Matrix4(),pivotMat=new THREE.Matrix4(),tiltAxis=new THREE.Vector3();
  // 小房子（老街屋、边区小楼或 <=4 层普通建筑）在大型爆炸/列车/高架坠落直击时会直接坍塌。
  const isSmallBuilding=b=>!!(b && !b.airport && !b.marina && !b.complex && !b.landmark &&
    (b.infill || b.fringe || (b.floorCount||b.floors?.length||1)<=4));
  // 现代钢筋混凝土建筑的外墙仅允许卡皮巴拉、爆炸或列车破坏；老鼠/金丝熊只能打穿老街屋薄墙与玻璃幕墙。
  const isThinWall=b=>!!(b && (b.infill || b.fringe || b.airport || b.marina));
  const bearingCache=new WeakMap();
  // 外围承重墙标记（默认 1F 四角外围；每处承重角覆盖相邻两条外墙端格，从任一街侧炸毁均计为该承重角损毁）。
  function bearingInfo(b){
    let info=bearingCache.get(b);
    if(info)return info;
    const zones=new Map(),cellToZones=new Map();
    const bind=(id,tx,tz)=>{
      const k=key(0,tx,tz);
      let z=zones.get(id);
      if(!z)zones.set(id,z=new Set());
      z.add(k);
      let list=cellToZones.get(k);
      if(!list)cellToZones.set(k,list=[]);
      if(!list.includes(id))list.push(id);
    };
    if(b.newBay){
      for(const [label,x] of [['w',b.x0+7],['e',b.x1-7]])for(const [end,z] of [['n',b.y0],['s',b.y1]])
        for(const offset of [-1,0,1])bind(label+end,x+offset,z);
    }else if(b.marina && typeof TIDE_MARINA!=='undefined'){
      const corners=[['nw',b.x0,b.y0],['ne',b.x1,b.y0],['sw',b.x0,b.y1],['se',b.x1,b.y1]];
      for(const [id,cx,cz] of corners){
        const h=TIDE_MARINA.closest(0,cx,cz);
        if(h)bind(id,h.x,h.z);
      }
    }else if(b.airport && typeof TIDE_STRUCTURE!=='undefined'){
      const corners=[['nw',b.x0,b.y0],['ne',b.x1,b.y0],['sw',b.x0,b.y1],['se',b.x1,b.y1]];
      for(const [id,cx,cz] of corners){
        let best=null,bestD=Infinity;
        for(let tx=b.x0+1;tx<b.x1;tx++)for(const tz of [b.y0,b.y1]){
          if(!TIDE_STRUCTURE.hasPane(0,tx,tz))continue;
          const d=Math.hypot(tx-cx,tz-cz);
          if(d<bestD){bestD=d;best=[tx,tz];}
        }
        for(let tz=b.y0+1;tz<b.y1;tz++)for(const tx of [b.x0,b.x1]){
          if(!TIDE_STRUCTURE.hasPane(0,tx,tz))continue;
          const d=Math.hypot(tx-cx,tz-cz);
          if(d<bestD){bestD=d;best=[tx,tz];}
        }
        if(best)bind(id,best[0],best[1]);
      }
    }else{
      const xL=b.x0,xR=b.x1,yT=b.y0,yB=b.y1;
      const xInL=Math.min(xL+1,xR),xInR=Math.max(xR-1,xL);
      const yInT=Math.min(yT+1,yB),yInB=Math.max(yB-1,yT);
      const ok=(tx,tz,nx,nz)=>!(b.entrance && b.entrance.x===tx+nx && b.entrance.y===tz+nz);
      const addCorner=(id,cands)=>{
        let added=0;
        for(const [tx,tz,nx,nz] of cands){
          if(tx<xL||tx>xR||tz<yT||tz>yB)continue;
          if(ok(tx,tz,nx,nz)){bind(id,tx,tz);added++;}
        }
        if(!added){
          for(const [tx,tz] of cands){
            if(tx>=xL&&tx<=xR&&tz>=yT&&tz<=yB){bind(id,tx,tz);break;}
          }
        }
      };
      addCorner('nw',[[xL,yInT,-1,0],[xInL,yT,0,-1]]);
      addCorner('ne',[[xR,yInT,1,0],[xInR,yT,0,-1]]);
      addCorner('sw',[[xL,yInB,-1,0],[xInL,yB,0,1]]);
      addCorner('se',[[xR,yInB,1,0],[xInR,yB,0,1]]);
      // 普通建筑四面外围整面墙清单（1F）；任意一整面外墙全毁同样引发坍塌。
      const faceList=(pts)=>{
        const arr=[];
        for(const [tx,tz,nx,nz] of pts){
          if(ok(tx,tz,nx,nz))arr.push(key(0,tx,tz));
        }
        return arr;
      };
      const nPts=[],sPts=[],wPts=[],ePts=[];
      for(let tx=xL+1;tx<=xR-1;tx++){nPts.push([tx,yT,0,-1]);sPts.push([tx,yB,0,1]);}
      for(let tz=yT+1;tz<=yB-1;tz++){wPts.push([xL,tz,-1,0]);ePts.push([xR,tz,1,0]);}
      const faces=[faceList(nPts),faceList(sPts),faceList(wPts),faceList(ePts)].filter(f=>f.length>0);
      const perimeterCells=[...new Set(faces.flat())];
      info={zones,cellToZones,faces,perimeterCells,perimeterTotal:perimeterCells.length,total:zones.size||4};
      bearingCache.set(b,info);
      return info;
    }
    info={zones,cellToZones,faces:[],perimeterCells:[],perimeterTotal:0,total:zones.size||4};
    bearingCache.set(b,info);
    return info;
  }
  const isBearingPanel=(b,lv,x,z)=>lv===0 && !!bearingInfo(b).cellToZones.has(key(0,x,z));
  const breaksFor=b=>bearingInfo(b).total;

  function openingMaterial(original,m){
    const material=original.clone(),cap=m.cap;
    material.tidePortal={m,lobby:portalBounds};material.tideSurface=original.tideSurface;
    const hook=original.onBeforeCompile,baseKey=original.customProgramCacheKey();
    material.customProgramCacheKey=()=>baseKey+'|bay-opening-'+cap;
    material.onBeforeCompile=function(sh,renderer){
      hook.call(this,sh,renderer);
      sh.uniforms.uHoleCount=m.n;
      sh.uniforms.uLobby=portalBounds;
      sh.uniforms.uBreaches={value:m.vectors};
      sh.vertexShader='varying vec3 vBreach;\n'+sh.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvec4 qBreach=vec4(transformed,1.0);\n'+
        '#ifdef USE_INSTANCING\n qBreach=instanceMatrix*qBreach;\n#endif\n'+
        'vBreach=(modelMatrix*qBreach).xyz;');
      sh.fragmentShader='varying vec3 vBreach;\nuniform int uHoleCount;\nuniform vec4 uLobby;\n'+
        'uniform vec4 uBreaches['+cap+'];\n'+
        'float smBreachHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n'+
        sh.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\n'+
          'float smScorch=0.0;\n'+
          'for(int k=0;k<'+cap+';k++){if(k>=uHoleCount)break;'+
          'vec4 a=uBreaches[k];vec3 d=abs(a.xyz-vBreach);'+
          'float t=a.w>0.0?d.z:d.x;float dep=a.w>0.0?d.x:d.z;'+
          'if(abs(a.w)>1.5){'+
          'if(t<.812 && dep<1.52 && d.y<1.211)discard;'+
          'if(vBreach.y<3.12 && vBreach.y>0.002 && all(greaterThan(vBreach.xz,uLobby.xy))'+
          '&&all(lessThan(vBreach.xz,uLobby.zw)))discard;continue;}'+
          'if(dep<1.16){'+
          'float u=(a.w>0.0?vBreach.z-a.z:vBreach.x-a.x),v=vBreach.y-a.y;'+
          'float brick=(smBreachHash(vec2(floor(vBreach.y*5.5),floor(u*2.8)+floor(a.x+a.z)))-.5)*.19;'+
          'float jag=sin(u*6.3+a.x*1.7)*cos(v*5.1+a.z*1.3)*.13+sin(u*17.1-v*13.7)*.055+brick;'+
          'vec2 bd=abs(vec2(u,v))-vec2(.50,1.08);'+
          'float ed=length(max(bd,vec2(0.0)))+min(max(bd.x,bd.y),0.0)-.11-jag;'+
          'if(dep<1.04 && ((abs(u)<.44 && abs(v)<1.02) || ed<0.0))discard;'+
          'if(ed<0.48)smScorch=max(smScorch,(1.0-smoothstep(0.0,0.34+0.20*clamp(v+.5,0.0,1.0),ed)));}}\n')
        .replace('#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb*=1.0-0.66*clamp(smScorch,0.0,0.9);\n');
    };
    return material;
  }

  // 普通外墙与带实例色的街屋使用不同的宏。只预编译材质，不触碰实际门洞或损坏记录。
  function prepareMaterials(group){
    const sample={n:{value:0},vectors:Array.from({length:initialCapacity},()=>new THREE.Vector4()),cap:initialCapacity};
    const create=mat=>openingMaterial(mat,sample);
    const geo=new THREE.BufferGeometry();
    group.add(new THREE.Mesh(geo,CB3.facadeMaterials().map(create)));
    const bay=new THREE.InstancedMesh(geo,CBAY.facadeMaterials().map(create),1);
    bay.setColorAt(0,new THREE.Color());
    group.add(bay);
  }

  // 仅给真正受损的外壳增加局部裁切。保留材质的贴图、夜灯及原有着色钩子。
  // 街屋可能共用一个实例网格，裁切范围因此以世界坐标描述。
  function touchesGroundDoor(mesh){
    if(mesh.isInstancedMesh)return true;
    const g=mesh.geometry;
    if(!g?.attributes?.position)return false;
    if(mesh.name && /roof|beacon|bill/i.test(mesh.name))return false;
    if(!g.boundingBox)g.computeBoundingBox();
    const bb=g.boundingBox;
    if(!bb)return true;
    const wy=(mesh.matrixWorld?.elements?.[13]||0)+bb.min.y;
    return wy<=3.25;
  }
  function aperture(mesh,h){
    if(!mesh?.isMesh || !mesh.material)return;
    if(h.door && !touchesGroundDoor(mesh))return;
    let m=patches.get(mesh);
    if(!m){
      const pooled=portalPool.get(mesh);
      if(pooled && pooled.base===mesh.material){
        portalPool.delete(mesh);
        m=pooled;
        mesh.material=m.patched;
      }else{
        if(pooled){portalPool.delete(mesh);for(const mat of pooled.clones)mat.dispose();}
        m={base:mesh.material,patched:null,holes:new Set(),vectors:[],clones:[],n:{value:0},cap:0};
      }
      patches.set(mesh,m);
    }
    if(m.holes.has(h))return;
    m.holes.add(h);
    const i=m.n.value++;
    if(i>=m.cap){
      m.cap=Math.max(initialCapacity,m.cap*2);
      while(m.vectors.length<m.cap)m.vectors.push(new THREE.Vector4());
      for(const mat of m.clones)mat.dispose();
      m.clones=[];
      const create=original=>{
        const material=openingMaterial(original,m);
        m.clones.push(material);
        return material;
      };
      m.patched=Array.isArray(m.base)?m.base.map(create):create(m.base);
      mesh.material=m.patched;
    }
    m.vectors[i].set(h.cx,h.door?1.19:h.base+1.22,h.cz,(h.nx?1:-1)*(h.door?2:1));
    (h.meshes??=new Set()).add(mesh);
  }
  function sync(id,root){
    const rec=states.get(id);
    const lobby=portal?.id===id;
    if(lobby || rec && !rec.ruined && rec.holes.size)root.traverse(m=>{
      if(lobby)aperture(m,portal);
      if(rec)for(const h of rec.holes.values())aperture(m,h);
    });
  }

  // 一组街屋共用实例材质。楼塌后释放其裁切位置，避免旧洞继续占用着色器的槽位。
  function unpatch(h){
    for(const mesh of h.meshes||[]){
      const m=patches.get(mesh);
      if(!m || !m.holes.has(h))continue;
      const index=[...m.holes].indexOf(h);
      m.holes.delete(h);
      m.n.value--;
      for(let i=index;i<m.n.value;i++)m.vectors[i].copy(m.vectors[i+1]);
      if(!m.n.value){
        mesh.material=m.base;patches.delete(mesh);
        if(m.cap===initialCapacity && m.patched){
          portalPool.delete(mesh);
          portalPool.set(mesh,m);
          while(portalPool.size>PORTAL_POOL_MAX){
            const oldest=portalPool.keys().next().value;
            const evict=portalPool.get(oldest);
            portalPool.delete(oldest);
            for(const mat of evict.clones)mat.dispose();
          }
        }else{
          for(const mat of m.clones)mat.dispose();
        }
      }
    }
    h.meshes?.clear();
  }
  // 只有当前可见大堂临时切开静态门面。门洞与永久破口分开登记，关门不会补墙。
  function setPortal(b,door){
    if(portal && b?.id===portal.id)return;
    if(portal)unpatch(portal);
    portal=null;dirty=true;
    if(!b || ruined(b.id))return;
    portal={...door,door:true,id:b.id,meshes:new Set()};
    const shell=CBAY.shellFor(b.id);
    const pad=shell?.length?.085:.036;
    portalBounds.value.set(b.x0+pad,b.y0+pad,b.x1+1-pad,b.y1+1-pad);
    if(shell)for(const it of shell)aperture(it.mesh,portal);
    else{
      const model=CB3.buildingAt(b.id);
      if(model)sync(b.id,model.group);
    }
  }
  function clearTile(x,z){
    if(x<0 || z<0){
      const f=CITY3D.fringe;
      if(f.cell(x,z)!=='#')return;
      f.setCell(x,z,'c');
      restores.push(()=>f.setCell(x,z,'#'));
    }else{
      const row=MAP.ground.grid[z];
      if(row?.[x]!=='#')return;
      row[x]='c';
      restores.push(()=>{if(row[x]==='c')row[x]='#';});
    }
  }
  function state(b){
    let st=states.get(b.id);
    if(!st)states.set(b.id,st={b,wounds:new Map(),holes:new Map(),bearingBroken:new Set(),ruined:false,pending:null});
    return st;
  }
  function edge(b,x,z,lv){
    if(b.marina)return TIDE_MARINA.closest(lv,x,z);
    x=clamp(Math.floor(x),b.x0,b.x1);z=clamp(Math.floor(z),b.y0,b.y1);
    const d=Math.min(x-b.x0,b.x1-x,z-b.y0,b.y1-z);
    let nx=0,nz=0;
    if(d===x-b.x0){x=b.x0;nx=-1;}
    else if(d===b.x1-x){x=b.x1;nx=1;}
    else if(d===z-b.y0){z=b.y0;nz=-1;}
    else {z=b.y1;nz=1;}
    if(nx)z=clamp(z,b.y0+1,b.y1-1);
    else x=clamp(x,b.x0+1,b.x1-1);
    return {x,z,nx,nz,cx:x+.5+nx*.5,cz:z+.5+nz*.5,id:b.id,lv,base:lv*(b.floorHeight||3.2)};
  }
  // 在转角附近可能同时碰到两面墙。比较到实际墙段的距离，不把冲击点先吸到整格。
  function nearestPanel(b,x,z,lv){
    const left=x<=b.x0+b.w/2,top=z<=b.y0+b.d/2;
    const px=clamp(x,b.x0+1,b.x1),pz=clamp(z,b.y0+1,b.y1);
    const dx=x-(left?b.x0:b.x1+1),dz=z-(top?b.y0:b.y1+1);
    return dx*dx+(pz-z)**2<=dz*dz+(px-x)**2
      ?edge(b,left?b.x0:b.x1,Math.min(pz,b.y1-1),lv)
      :edge(b,Math.min(px,b.x1-1),top?b.y0:b.y1,lv);
  }
  function clearPanel(plan,h){
    const panel=plan.panels?.get(h.x+','+h.z);
    if(panel){
      for(const {positions,start,end} of panel.ranges){
        positions.array.fill(0,start,end);positions.needsUpdate=true;
      }
      panel.broken=true;
    }
    if(h.lv===0){
      const row=plan.grid[h.z-plan.y0];
      if(row[h.x-plan.x0]==='#'){
        row[h.x-plan.x0]='x';
        if(plan===CITYGAME.current()?.plan)MAP[0].grid[h.z][h.x]='x';
      }
    }
  }
  function applyRoom(plan){
    if(plan.marina)return;
    const rec=states.get(plan.buildingId);
    if(rec)for(const h of rec.holes.values())if(plan.level===h.lv+(plan.newBay?2:0))clearPanel(plan,h);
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
  const beside=(h,k)=>key(h.lv,h.x+h.nz*k,h.z+h.nx*k);
  function edges(scope){
    if(!trim)return;
    const px=rat.x/TILE,pz=rat.y/TILE;
    if(!dirty && scope===lastLayer && (!states.size || Math.abs(px-trimX)+Math.abs(pz-trimZ)<6))return;
    trimX=px;trimZ=pz;
    dirty=false;lastLayer=scope;trim.count=0;
    const mat=new THREE.Matrix4(),scale=new THREE.Vector3(),c=new THREE.Color();
    const inside=G.inBuilding;
    const nearby=[];
    if(scope==='street'||inside)for(const rec of states.values()){
      if(rec.ruined || inside && inside.id!==rec.b.id)continue;
      for(const entries of [rec.holes,rec.wounds])for(const h of entries.values()){
        if(inside && h.lv+(rec.b.newBay?2:0)!==inside.level)continue;
        const [x,z]=rec.b.airport&&!inside?TIDE_FRAME.at(h.cx,h.cz):[h.cx,h.cz];
        const d=(px-x)**2+(pz-z)**2;
        if(d<(h.hp?22:48)**2)nearby.push({rec,h,d});
      }
    }
    // 大火留下的远处裂纹不能把近处的破洞挤出实例预算。
    nearby.sort((a,b)=>a.d-b.d);
    for(const {rec,h} of nearby){
        if(trim.count>=trim.instanceMatrix.count)break;
        const {cx,cz,nx,nz,base}=h;
        const part=(u,y,v,w,t,d,color,angle=0)=>{
          if(trim.count===trim.instanceMatrix.count)return;
          if(angle){
            if(nx)mat.makeRotationX(nx*angle);
            else mat.makeRotationZ(-nz*angle);
            mat.scale(scale.set(nx?d:w,t,nx?w:d));
          }else mat.makeScale(nx?d:w,t,nx?w:d);
          mat.setPosition(cx+nx*v+nz*u,base+y,cz+nz*v+nx*u);
          if(rec.b.airport&&!inside)mat.premultiply(TIDE_FRAME.fwd);
          trim.setMatrixAt(trim.count,mat);
          trim.setColorAt(trim.count++,c.setHex(color));
        };
        if(h.hp){
          // 裂缝随墙片失血延长，形状由格子决定，离开后重访仍然一致。
          const depth=inside?(rec.b.thin?-.074:-.666):.037;
          const phase=cx*7.13+cz*12.9;
          const bias=Math.sin(phase)*.09;
          for(const k of [-1,1]){
            let u=bias,y=.64;
            for(let i=0;i<h.stage+1;i++){
              const du=(i%2?-.093:.16)*k+.047*Math.sin(phase+i*3+k);
              const dy=(k<0&&i<2?-.19:.237)+.068*Math.cos(phase+i);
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
    trim.visible=trim.count>0;
    trim.instanceMatrix.needsUpdate=true;
    if(trim.instanceColor)trim.instanceColor.needsUpdate=true;
  }
  function point(b,h){
    const inside=G.inBuilding?.id===b.id && G.inBuilding.level===h.lv+(b.newBay?2:0);
    // 碎片要从命中面弹回。厚墙室内侧比地块边界退进约 65 厘米。
    const offset=inside?(b.thin?-.13:-.73):.086,side=inside?-1:1;
    const p={x:h.cx+h.nx*offset,y:h.base+.42,z:h.cz+h.nz*offset,base:h.base,
      scope:inside?b.id+':'+G.inBuilding.level:'street',dx:side*h.nx,dz:side*h.nz};
    return b.airport&&!inside?TIDE_FRAME.streetPoint(p):p;
  }
  function durability(b,bearing=false){
    let base;
    if(b.infill||b.fringe)base=5;
    else if(b.airport||b.marina)base=6;
    else if(b.landmark||b.complex||(b.floorCount||b.floors?.length||1)>=13)base=13;
    else base=9;
    return bearing?Math.round(base*1.3):base;
  }
  const MAX_DOMINO_DEPTH=4;
  function scheduleCollapse(rec,h,indirect,fromRat,chainDepth=0){
    if(rec.ruined || rec.pending?.collapse)return;
    const {b}=rec;
    rec.pending={cause:Evidence.active,collapse:true,at:G.t+.62,h,indirect,fromRat,chainDepth};
    unstable.add(rec);
    const p=point(b,h);
    if(p.scope===WRECK3.layer() && Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<28){
      for(const opening of rec.holes.values()){
        const q=point(b,opening);
        if(q.scope===p.scope)WRECK3.plume({...q,y:q.base+1.56},'dust',1.45,1.75);
      }
      window.TideDynamics?.emit(b.airport?'panel_glass':'panel_stone',{...p,y:p.base+2.42},8,1.88);
      G.shake=Math.max(G.shake,.62);G.shakeT=.32;
      sfx.crashBreak();
    }
  }
  // 外围所有承重墙全部被破坏、普通建筑任意一整面外墙全毁，或外围结构严重失衡（3/4 承重角损毁且 45% 以上外墙破损，或 65% 以上外墙破损）时触发整栋坍塌；
  // 非承重隔板仍可局部剥落，不会自动拆毁完好承重墙。
  function stress(rec,h,indirect,fromRat){
    const {b}=rec;
    const info=bearingInfo(b);
    const ordinary=!b.airport && !b.marina;
    const fullFaceGone=ordinary && info.faces?.some(face=>face.length>0 && face.every(k=>rec.holes.has(k)));
    let severeImbalance=false;
    if(ordinary && info.perimeterTotal>0 && !fullFaceGone && rec.bearingBroken.size<info.total){
      let perimBroken=0;
      for(const k of info.perimeterCells)if(rec.holes.has(k))perimBroken++;
      const ratio=perimBroken/info.perimeterTotal;
      if((rec.bearingBroken.size>=info.total-1 && ratio>=.45) || ratio>=.65)severeImbalance=true;
    }
    if(rec.bearingBroken.size>=info.total || fullFaceGone || severeImbalance){
      if(rec.bearingBroken.size<info.total){
        const p=point(b,h);
        if(p.scope===WRECK3.layer() && Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<42){
          addText(p.x*TILE,p.z*TILE-42,fullFaceGone?'整面外墙失稳！':'建筑结构失衡！','#ff8a42',17);
        }
      }
      scheduleCollapse(rec,h,indirect,fromRat,dominoDepth);
      return;
    }
    if(rec.pending || rec.holes.size<2)return;
    for(const w of rec.wounds.values()){
      if(w.lv!==h.lv || w.nx!==h.nx || w.nz!==h.nz)continue;
      if(isBearingPanel(b,w.lv,w.x,w.z))continue;
      if(w.hp>durability(b,false)*.4)continue;
      const gone=k=>rec.holes.has(beside(w,k));
      if(!(gone(-1)&&gone(1)))continue;
      rec.pending={cause:Evidence.active,at:G.t+.26,h:w,indirect:true,fromRat};
      unstable.add(rec);
      WRECK3.plume(point(b,w),'dust',.55,.77);
      return;
    }
  }
  // 高楼倾倒砸落带与多米诺：沿倾倒轴分段砸毁路面、车流、高架、地铁站与邻栋建筑；
  // 玩家在砸落带内被气浪掀飞眩晕但不秒杀。
  function crushCorridorStep(job,distOut){
    const {b,cx,cz,dir,height,fromRat,chainDepth=0}=job;
    const ux=Math.cos(dir),uz=Math.sin(dir);
    const halfSpan=(Math.abs(ux)*(b.w||6)+Math.abs(uz)*(b.d||6))*.5;
    const ax=cx+ux*(halfSpan+distOut),az=cz+uz*(halfSpan+distOut);
    const r=clamp(Math.min(b.w||6,b.d||6)*.42,2.6,4.8);
    const at={x:ax,z:az,y:.45,base:0,scope:'street',fromRat};
    const run=()=>{
      if(WRECK3.layer()==='street'){
        WRECK3.plume(at,'dust',2.2,2.35);
        WRECK3.scatter({...at,y:1.1},'stone',16,1.65);
        WRECK3.scar(at,'stone');
      }
      // 砸穿路面及上方经过的高架公路/轨道高架
      if(typeof RoadDamage!=='undefined'){
        RoadDamage.blast(at,Math.min(4.6,r),1.78);
        if(typeof CITYDECK!=='undefined'){
          const deck=CITYDECK.below(ax,az,Math.max(height,12));
          if(deck && deck.y>=2.2 && deck.y<=height+1.5){
            RoadDamage.blast({...at,y:deck.y+.4,base:deck.y},4.6,1.85);
          }
        }
      }
      if(typeof BAYTRACK!=='undefined')BAYTRACK.blastAt?.({...at,y:Math.min(height,8),base:Math.min(height,7)},Math.max(3.6,r),1.82,fromRat);
      // 压毁沿途车辆、街具及露天地铁站承重结构（不在此处自动 facades，邻楼多米诺单独受深度与体量控制）
      CITYDAMAGE.area(at,r,fromRat,{blast:1.75,amount:20,cars:true,guards:true,facades:0});
      // 气浪掀飞玩家（不致死），击飞路人/猫/追兵
      if(WRECK3.layer()==='street' && typeof rat!=='undefined' && !G.over && !G.inHole && !G.inPipe){
        const rdx=rat.x/TILE-ax,rdz=rat.y/TILE-az,rd=Math.hypot(rdx,rdz);
        if(rd<r+1.6){
          const a=rd>.05?Math.atan2(rdz,rdx):dir;
          const k=1-rd/(r+1.6);
          rat.vx+=Math.cos(a)*(260+220*k);
          rat.vy+=Math.sin(a)*(260+220*k);
          rat.dazed=Math.max(rat.dazed||0,.78);
          G.shake=Math.max(G.shake,1.15);G.shakeT=.32;
        }
      }
      if(WRECK3.layer()==='street' && typeof CX!=='undefined'){
        const px=ax*TILE,py=az*TILE,rad=(r+1.2)*TILE;
        for(const list of [G.npcs,G.cats,G.owners]){
          for(const e of list||[]){
            if(!e||e.dead||(e.floor||0)!==0||e.deckY>.55)continue;
            const d=Math.hypot(e.x-px,e.y-py);
            if(d>rad)continue;
            const a=Math.atan2(e.y-py,e.x-px);
            e.launched={vx:Math.cos(a)*260,vy:Math.sin(a)*260,vz:4.6,z:.2,spin:5,rot:0,t:0};
            if(e.state!==undefined)e.state=e.houseId!==undefined?'downed':'launched';
            if(e.downT!==undefined)e.downT=Math.max(e.downT||0,2.6);
            if(e.stun!==undefined)e.stun=Math.max(e.stun||0,1.8);
          }
        }
      }
      // 多米诺砸击邻栋建筑（最大连锁深度 4 级 + 体量压制）
      if(chainDepth<MAX_DOMINO_DEPTH){
        const hitBlds=new Set();
        for(let j=Math.floor(az-r);j<=az+r;j++)for(let i=Math.floor(ax-r);i<=ax+r;i++){
          const nb=CITY3D.buildingAt(i,j);
          if(!nb || nb.id===b.id || hitBlds.has(nb.id) || ruined(nb.id) || states.get(nb.id)?.pending?.collapse)continue;
          hitBlds.add(nb.id);
          const nHeight=nb.height||(nb.floorCount||nb.floors?.length||2)*3.2;
          if(isSmallBuilding(nb)){
            const nh=nearestPanel(nb,ax,az,0);
            const nrec=state(nb);
            for(const zid of bearingInfo(nb).zones.keys())nrec.bearingBroken.add(zid);
            scheduleCollapse(nrec,nh,true,fromRat,chainDepth+1);
          }else if(height>=Math.max(15,nHeight*.55)){
            const prevDepth=dominoDepth;
            dominoDepth=chainDepth+1;
            try{impact({...at,y:Math.min(3.5,height*.35)},Math.max(4.5,r+1.2),fromRat,3);}
            finally{dominoDepth=prevDepth;}
          }
        }
      }
    };
    if(job.cause && typeof Evidence!=='undefined')Evidence.within(job.cause,run);
    else run();
  }
  let dominoDepth=0;
  function finalizeRuin(job){
    const {b,rec,cb3Model,shell,rows,p,fromRat}=job;
    if(shell){shell.matrix.identity();shell.matrixWorldNeedsUpdate=true;}
    if(rows)CBAY.moveShell(rows,null);
    if(cb3Model)cb3Model.collapsing=false;
    for(const opening of rec.holes.values())unpatch(opening);
    CB3.ruin(b.id,true);CBAY.ruin(b.id,true);
    WRECK3.collapse(b,false);
    if(!b.airport && !b.marina){
      // 补完尚未触发的砸落走廊步进（例如远景无动画坍塌或动画最后一段）
      if(job.corridorSteps?.length){
        while(job.nextStep<job.corridorSteps.length){
          crushCorridorStep(job,job.corridorSteps[job.nextStep++]);
        }
      }else if(fromRat){
        const reach=job.topple?clamp((job.height||16)*.45,7,24):4.2;
        for(let d=1.5;d<=reach;d+=4.2)crushCorridorStep(job,d);
      }
    }
    if(WRECK3.layer()==='street' && p){
      if(Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<48){
        G.shake=Math.max(G.shake,1.28);G.shakeT=.52;
        G.hitStop=Math.max(G.hitStop||0,.046);
        if(typeof C3!=='undefined'&&C3.kick)C3.kick(1.45,.42);
        sfx.crashBreak();addNoise(31,p.x*TILE,p.z*TILE);
      }
    }
  }
  function collapse(rec,{h,indirect,fromRat,wave=false,chainDepth=0}){
    const {b}=rec;
    rec.ruined=true;dirty=true;
    CITYGAME.invalidateRooms(b.id);
    if(portal?.id===b.id)setPortal(null);
    if(b.airport||b.marina){
      let mx0=1e9,my0=1e9,mx1=-1e9,my1=-1e9;
      for(const [i,j] of b.groundCells){clearTile(i,j);if(i<mx0)mx0=i;if(j<my0)my0=j;if(i>mx1)mx1=i;if(j>my1)my1=j;}
      CITYDAMAGE.dirtyFloor(0,mx0,my0,mx1,my1);
    }else{
      for(let j=b.y0;j<=b.y1;j++)for(let i=b.x0;i<=b.x1;i++)clearTile(i,j);
      CITYDAMAGE.dirtyFloor(0,b.x0,b.y0,b.x1,b.y1);
    }
    if(G.inBuilding?.id===b.id){
      const height=CITYGAME.floorBaseY()+(b.airport&&G.inBuilding.level===1?TIDE_T1.deck(rat.y/TILE-b.y0,rat.x/TILE-b.x0):0);
      if(b.airport)TIDE_FRAME.transfer(rat,false);
      CITYGAME.leaveBuilding({collapse:true});
      rat.vx=rat.vy=rat.dashT=0;
      if(height>.01)G.fall={height,speed:0};
    }
    CITYUI.invalidateDamage(b);
    const centre=b.airport?{x:b.cx,z:b.cy}:{x:(b.x0+b.x1+1)/2,z:(b.y0+b.y1+1)/2};
    CITYDAMAGE.record('building',centre,indirect,fromRat,rec);
    if(wave || b.airport || b.marina || b.newBay){
      for(const opening of rec.holes.values())unpatch(opening);
      CB3.ruin(b.id,true);CBAY.ruin(b.id,true);
      WRECK3.collapse(b,wave);
      if(b.airport)TIDE_STRUCTURE.collapse();
      if(b.marina)TIDE_MARINA.collapse();
      return;
    }
    const p=h?point(b,h):{x:centre.x,z:centre.z,y:.4,base:0,scope:'street',dx:1,dz:0};
    const cb3Model=CB3.buildingAt(b.id),shell=cb3Model?.group,rows=CBAY.shellFor(b.id);
    const nearPlayer=WRECK3.layer()==='street' && Math.hypot(centre.x-rat.x/TILE,centre.z-rat.y/TILE)<165;
    const height=Math.max(5.5,b.height||(b.floorCount||b.floors?.length||2)*3.2);
    const topple=(b.floorCount||b.floors?.length||1)>=5;
    const dir=h&&(h.nx||h.nz)?Math.atan2(h.nz,h.nx):Math.atan2((rat.y/TILE)-centre.z,(rat.x/TILE)-centre.x);
    const reach=topple?clamp(height*.45,7,24):4.2;
    const corridorSteps=[];
    for(let d=1.5;d<=reach;d+=4.2)corridorSteps.push(d);
    const cause=typeof Evidence!=='undefined'?Evidence.active:null;
    if((shell||rows) && nearPlayer){
      if(cb3Model)cb3Model.collapsing=true;
      const duration=clamp(1.52+height*.018,1.62,2.42);
      if(Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<48){
        G.shake=Math.max(G.shake,.88);G.shakeT=.45;
        if(typeof C3!=='undefined'&&C3.kick)C3.kick(.92,.32);
        if(typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking){
          CITY_NEWS.breaking((b.name||'楼房')+(topple?'正在向受损侧倾倒！':'结构失稳正在坍塌！'),
            '现场剧烈震动，周边市民紧急避让',{topic:'building',where:b.name||'潮湾市'});
        }
        sfx.crashBreak();addNoise(26,p.x*TILE,p.z*TILE);
      }
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3;
        WRECK3.plume({x:centre.x+Math.cos(a)*(b.w||6)*.45,z:centre.z+Math.sin(a)*(b.d||6)*.45,y:.35,base:0,scope:'street'},'dust',1.9,1.85);
      }
      collapsing.push({b,rec,cb3Model,shell,rows,cx:centre.x,cz:centre.z,dir,height,topple,duration,elapsed:0,nextFloor:1,
        corridorSteps,nextStep:0,chainDepth,cause,p,fromRat});
      return;
    }
    finalizeRuin({b,rec,cb3Model,shell,rows,cx:centre.x,cz:centre.z,dir,height,topple,corridorSteps,nextStep:0,chainDepth,cause,p,fromRat});
  }
  function stepCollapsing(dt){
    if(!collapsing.length || !(dt>0))return;
    for(let i=collapsing.length-1;i>=0;i--){
      const job=collapsing[i];
      job.elapsed+=dt;
      const u=job.elapsed/job.duration;
      if(u>=1){
        collapsing.splice(i,1);
        finalizeRuin(job);
        continue;
      }
      // 前 18% 高频震颤屈曲；矮房原地坐塌，中高楼朝受损侧 37°~54° 定向侧倾并分段砸出砸落带。
      const shudder=(1-smoothstep01(u/.85))*Math.sin(job.elapsed*54)*(.07+.08*Math.min(1,u*5));
      const dropPhase=Math.max(0,(u-.09)/.91);
      const drop=job.height*(job.topple?.72:.92)*Math.pow(dropPhase,2.05);
      const maxLean=job.topple?clamp(.62+job.height*.004,.65,.94):Math.min(.33,9.4/Math.max(6,job.height));
      const lean=ease(u*1.12)*maxLean;
      tiltAxis.set(Math.sin(job.dir),0,-Math.cos(job.dir));
      tiltMat.makeRotationAxis(tiltAxis,lean);
      fallMat.makeTranslation(job.cx+Math.cos(job.dir*3)*shudder,-drop,job.cz+Math.sin(job.dir*3)*shudder)
        .multiply(tiltMat)
        .multiply(pivotMat.makeTranslation(-job.cx,0,-job.cz));
      if(job.shell){job.shell.matrix.copy(fallMat);job.shell.matrixWorldNeedsUpdate=true;}
      if(job.rows)CBAY.moveShell(job.rows,fallMat);
      // 在倒塌后半段按倾倒进度由近及远逐段砸击沿途路面、车流、高架与邻楼
      if(u>=.42 && job.corridorSteps?.length){
        const frac=clamp((u-.42)/.55,0,1);
        const targetSteps=Math.ceil(frac*job.corridorSteps.length);
        while(job.nextStep<targetSteps && job.nextStep<job.corridorSteps.length){
          crushCorridorStep(job,job.corridorSteps[job.nextStep++]);
        }
      }
      const floorStep=3.2;
      while(drop>=job.nextFloor*floorStep && job.nextFloor<=14){
        job.nextFloor++;
        if(WRECK3.layer()==='street' && Math.hypot(job.cx-rat.x/TILE,job.cz-rat.y/TILE)<68){
          const w=job.b.w||8,d=job.b.d||8;
          for(let k=0;k<4;k++){
            const a=job.dir+k*Math.PI*.5+.35*job.nextFloor;
            const px=job.cx+Math.cos(a)*w*.52,pz=job.cz+Math.sin(a)*d*.52;
            WRECK3.plume({x:px,z:pz,y:.34,base:0,scope:'street'},'dust',2.15,2.25);
            WRECK3.scatter({x:px,z:pz,y:1.2,base:0,scope:'street',dx:Math.cos(a),dz:Math.sin(a)},k%2?'glass':'stone',8,1.45);
          }
          window.TideDynamics?.emit('collapse',{x:job.cx+Math.cos(job.dir)*w*.38,y:Math.max(1.4,job.height-drop)*.45,
            z:job.cz+Math.sin(job.dir)*d*.38,base:0,scope:'street',dx:Math.cos(job.dir),dz:Math.sin(job.dir)},12,Math.min(9,w));
          if(Math.hypot(job.cx-rat.x/TILE,job.cz-rat.y/TILE)<36)G.shake=Math.max(G.shake,.55);
        }
      }
    }
  }
  function smoothstep01(x){const t=clamp(x,0,1);return t*t*(3-2*t);}
  // The citywide collapse crosses a district in one pass. Keep the normal
  // damage flags, entrances, map and claims, but no remote physics blasts.
  function sweep(b){
    if(ruined(b.id))return;
    const rec=state(b);
    unstable.delete(rec);rec.pending=null;
    collapse(rec,{indirect:true,fromRat:true,wave:true});
  }
  function hit(b,x,z,amount,indirect,fromRat,lv=0,planSpace=false,opts=null){
    if(!b||ruined(b.id)||states.get(b.id)?.pending?.collapse||!(amount>0))return false;
    if(b.airport&&!planSpace&&!TIDE_FRAME.inside())[x,z]=TIDE_FRAME.plan(x,z);
    // Damage layers count up from the pavement. Commercial plans also include B2 and B1.
    if(b.newBay&&G.inBuilding?.id===b.id&&lv===G.inBuilding.level)lv-=b.streetLevel;
    const h=edge(b,x,z,lv);
    if(b.newBay)h.base=b.floors[lv+b.streetLevel]?.y??h.base;
    const tag=key(lv,h.x,h.z),rec=state(b);
    if(rec.holes.has(tag))return false;
    const bearing=isBearingPanel(b,lv,h.x,h.z);
    const maxHp=durability(b,bearing);
    const previous=rec.wounds.get(tag),beforeHp=previous?.hp??maxHp;
    const t=G.inBuilding?.id===b.id && G.inBuilding.level===lv+(b.newBay?2:0);
    const pos=point(b,h),material=(b.airport||b.marina)?'glass':'stone';
    const thin=isThinWall(b);
    // 所有主角都可以撞穿外墙；卡皮巴拉对现代钢筋混凝土外墙享受 1.8 倍拆墙加成。
    const isCapy = !indirect && fromRat && !thin && typeof rat!=='undefined' && rat.hero==='capybara';
    const effAmount = isCapy ? amount * 1.8 : amount;
    // 火焰烧墙：老街屋和玻璃幕墙可直接烧穿，现代外墙持续炙烤也会逐渐弱化。
    const thermalBlocked=!!opts?.thermal && !thin;
    let hp=beforeHp-effAmount;
    if(thermalBlocked){
      const floorHp=Math.max(1,Math.ceil(maxHp*.2));
      if(hp<=floorHp){
        hp=Math.min(beforeHp,floorHp);
        h.hp=hp;h.stage=1+Math.floor(3*(1-hp/maxHp));
        rec.wounds.set(tag,h);
        if(previous?.stage!==h.stage){
          dirty=true;
          WRECK3.scatter(pos,material,2,.48);
        }
        return false;
      }
    }
    if(hp>0){
      h.hp=hp;h.stage=1+Math.floor(3*(1-hp/maxHp));
      rec.wounds.set(tag,h);
      if(previous?.stage!==h.stage)dirty=true;
      if(indirect && previous?.stage===h.stage)WRECK3.scatter(pos,material,2,.54);
      else CITYDAMAGE.chip(pos,material,hp,indirect);
      stress(rec,h,indirect,fromRat);
      return false;
    }
    if(rec.pending && tag===key(rec.pending.h.lv,rec.pending.h.x,rec.pending.h.z)){
      rec.pending=null;unstable.delete(rec);
    }
    rec.wounds.delete(tag);
    rec.holes.set(tag,h);dirty=true;
    if(b.newBay){
      const restore=NEWBAY.breach(h);
      if(restore)restores.push(restore);
    }
    // 若破口属于外围承重墙，登记已毁承重角并提示进度
    const zones=bearingInfo(b).cellToZones.get(tag);
    if(zones){
      let newlyBroken=false;
      for(const zid of zones){
        if(!rec.bearingBroken.has(zid)){
          rec.bearingBroken.add(zid);
          newlyBroken=true;
        }
      }
      if(newlyBroken && pos.scope===WRECK3.layer() && Math.hypot(pos.x-rat.x/TILE,pos.z-rat.y/TILE)<38){
        const total=bearingInfo(b).total;
        addText(pos.x*TILE,pos.z*TILE-36,'承重墙损毁 '+rec.bearingBroken.size+'/'+total,'#ffae52',16);
      }
    }
    if(!lv&&!b.marina){
      if(!b.airport)clearTile(h.x,h.z);
      passages.push(h);
    }
    if(t&&!b.marina)clearPanel(CITYGAME.current().plan,h);
    else if(!lv && CITYGAME.previewPlan()?.buildingId===b.id)clearPanel(CITYGAME.previewPlan(),h);
    if(b.marina)TIDE_MARINA.broken(h);
    else if(b.airport){
      TIDE_TERMINAL.changeExterior(h);
      const p=TIDE_AIRPORT.preview()?.plan;
      if(p?.level===lv)clearPanel(p,h);
    }
    else{
      const shell=CBAY.shellFor(b.id);
      if(shell){
        for(const it of shell)aperture(it.mesh,h);
      }else{
        const model=CB3.buildingAt(b.id);
        if(model)sync(b.id,model.group);
      }
    }
    // 墙脚碎屑、窗线断面以及从室内随气浪喷出的家具木片与物理杂物。
    WRECK3.scatter({...pos,y:h.base+1.14},'glass',b.airport?26:14,1.72);
    WRECK3.scatter(pos,b.airport?'metal':'stone',b.airport?10:21,1.52);
    WRECK3.scatter({...pos,y:h.base+.85},'wood',7,1.45);
    window.TideDynamics?.emit('panel_'+material,{...pos,y:h.base+1.87},5,1.42);
    if(pos.scope==='street' && lv<=1)window.TideDynamics?.ejectFromBreach?.(pos,b.id+':'+tag,fromRat);
    WRECK3.plume(pos,'dust',1.45,1.32);
    WRECK3.scar(pos,material);
    CITYDAMAGE.record('wall',pos,indirect,fromRat,rec);
    stress(rec,h,indirect,fromRat);
    if(!rec.pending?.collapse && !indirect && !lv)UI3.teach('breach','可以从墙上的破口进出');
    return true;
  }
  // 小爆炸/油桶：3 格；普通车爆炸：5 格；大型车爆炸/列车/高架坠落：小房子直接坍塌，大房子重创 7 格并可击毁命中承重墙。
  const pressure=[
    [9, 6, 3],
    [16, 12, 8, 5, 3],
    [28, 22, 16, 11, 8, 5, 3]
  ];
  function spread(p,r,fromRat,profile,thermal,forceLevel=1){
    if(!(r>0) || !Number.isFinite(p.x+p.z+r))return 0;
    const indoor=p.scope && p.scope!=='street';
    const span=profile.length>=7?3:profile.length>=5?2:1;
    function strike(b,x,z,lv){
      if(ruined(b.id)||states.get(b.id)?.pending?.collapse)return 0;
      // 大型车爆炸 / 列车砸墙 / 高架坠落命中 1F/低层小房子时直接触发整栋坍塌！
      if(!thermal && forceLevel>=3 && isSmallBuilding(b)){
        const h=nearestPanel(b,x,z,lv);
        const normal=h.nx?x-h.cx:z-h.cz;
        if(Math.abs(normal)<=r+1.1){
          let n=0;
          for(let k=-1;k<=1;k++){
            const tx=h.x+h.nz*k,tz=h.z+h.nx*k;
            if(h.nx?(tz<=b.y0||tz>=b.y1):(tx<=b.x0||tx>=b.x1))continue;
            if(hit(b,tx,tz,24,true,fromRat,lv,true))n++;
          }
          const rec=state(b);
          if(!rec.ruined && !rec.pending?.collapse){
            for(const zid of bearingInfo(b).zones.keys())rec.bearingBroken.add(zid);
            scheduleCollapse(rec,h,true,fromRat,dominoDepth);
          }
          return Math.max(1,n);
        }
      }
      if(b.marina){
        const targets=TIDE_MARINA.panels(lv,x,z,r);
        let n=0;
        for(let i=0;i<Math.min(profile.length,targets.length);i++){
          const {o,d}=targets[i],fade=thermal?1:1-.45*clamp((d/r-.6)/.4,0,1);
          if(TIDE_MARINA.strike(o,profile[i]*fade,true,fromRat,thermal?{thermal:true}:null))n++;
        }
        return n;
      }
      const h=nearestPanel(b,x,z,lv),targets=[];
      const normal=h.nx?x-h.cx:z-h.cz;
      if(Math.abs(normal)>r)return 0;
      for(let k=-span;k<=span;k++){
        const tx=h.x+h.nz*k,tz=h.z+h.nx*k;
        if(h.nx?(tz<=b.y0||tz>=b.y1):(tx<=b.x0||tx>=b.x1))continue;
        if(open(b.id,lv,tx,tz))continue;
        // 主入口有单独的玻璃门、碰撞和赔付，不另算作一段外墙。
        if(!lv && b.entrance?.x===tx+h.nx && b.entrance.y===tz+h.nz)continue;
        if(b.airport && !TIDE_STRUCTURE.hasPane(lv,tx,tz))continue;
        if(indoor && !CITYGAME.current()?.plan.panels?.get(tx+','+tz)?.outer)continue;
        const along=Math.abs(h.nx?z-tz-.5:x-tx-.5);
        const d=Math.hypot(normal,Math.max(0,along-.5));
        const reachPad=thermal?.55:.55+(Math.random()-.35)*.55;
        if(d<=r+reachPad)targets.push({tx,tz,along:along+(thermal?0:(Math.random()-.5)*.45),d});
      }
      targets.sort((a,b)=>a.along-b.along);
      let n=0;
      for(let i=0;i<Math.min(targets.length,profile.length);i++){
        const {tx,tz,d}=targets[i];
        const fade=thermal?1:1-.42*clamp((d/r-.6)/.4,0,1);
        const jitter=thermal?1:.85+Math.random()*.30;
        if(hit(b,tx,tz,profile[i]*fade*jitter,true,fromRat,lv,true,thermal?{thermal:true}:null))n++;
      }
      return n;
    }
    if(indoor){
      if(!G.inBuilding || p.scope!==WRECK3.layer())return 0;
      return strike(G.inBuilding.building,p.x,p.z,G.inBuilding.level);
    }
    const seen=new Set(),y=p.y??p.base??0;
    let count=0;
    for(let j=Math.floor(p.z-r);j<=p.z+r;j++)for(let i=Math.floor(p.x-r);i<=p.x+r;i++){
      const b=CITY3D.buildingAt(i,j);
      if(!b || seen.has(b.id) || y>b.height+.32 || y<-.52)continue;
      seen.add(b.id);
      const [x,z]=b.airport?TIDE_FRAME.plan(p.x,p.z):[p.x,p.z];
      const lv=clamp(Math.floor(y/(b.floorHeight||3.2)),0,b.floors.length-1);
      count+=strike(b,x,z,lv);
    }
    return count;
  }
  function impact(p,r,fromRat,force=1){
    const level=force>=3?3:force>1?2:1;
    return spread(p,r,fromRat,pressure[level-1],false,level);
  }
  function heat(p,r,fromRat,amount=1){
    return spread(p,r,fromRat,[amount],true,1);
  }
  function update(dt=1/60){
    let budget=3;
    for(const rec of unstable){
      const pending=rec.pending;
      if(G.t<pending.at)continue;
      unstable.delete(rec);rec.pending=null;
      if(pending.collapse)Evidence.within(pending.cause,collapse,rec,pending);
      else{
        const {h,fromRat}=pending;
        Evidence.within(pending.cause,hit,rec.b,h.x,h.z,durability(rec.b),true,fromRat,h.lv,true);
      }
      if(!--budget)break;
    }
    stepCollapsing(dt);
    edges(WRECK3.layer());
  }
  function nearby(x,z){
    let best=null,d2=42;
    for(const h of passages){
      if(ruined(h.id)||h.id===TIDE_SITE.terminal.id)continue;
      const dx=x-h.cx,dz=z-h.cz,dist=dx*dx+dz*dz;
      if(dist<d2){best=h;d2=dist;}
    }
    return best;
  }
  function reset(){
    setPortal(null);
    for(const job of collapsing){
      if(job.shell){job.shell.matrix.identity();job.shell.matrixWorldNeedsUpdate=true;}
      if(job.rows)CBAY.moveShell(job.rows,null);
      if(job.cb3Model)job.cb3Model.collapsing=false;
    }
    collapsing.length=0;
    for(const [mesh,m] of patches){
      mesh.material=m.base;
      for(const a of m.clones)a.dispose();
    }
    patches.clear();
    for(const m of portalPool.values())for(const a of m.clones)a.dispose();
    portalPool.clear();
    for(const rec of states.values())if(rec.ruined){
      CB3.ruin(rec.b.id,false);CBAY.ruin(rec.b.id,false);
    }
    for(const fn of restores.reverse())fn();
    restores.length=passages.length=0;
    if(states.size)CITYUI.invalidateDamage();
    states.clear();unstable.clear();dirty=true;
    if(trim)trim.visible=false;
  }
  return {open,ruined,sync,hit,sweep,impact,heat,update,applyRoom,build,reset,setPortal,prepareMaterials,nearby,
    isCollapsing:id=>collapsing.some(j=>j.b.id===id),
    bearingStatus:b=>{
      const info=bearingInfo(b),rec=states.get(b.id);
      return {total:info.total,broken:rec?.bearingBroken.size||0,zones:[...info.zones.entries()].map(([id,cells])=>({id,cells:[...cells],broken:!!rec?.bearingBroken.has(id)}))};
    },
    entrances:id=>passages.filter(h=>h.id===id && !ruined(id)),
    stats:()=>({damaged:states.size,holes:passages.length,unstable:unstable.size,collapsing:collapsing.length,
      ruins:[...states.values()].filter(r=>r.ruined).length})};
})();
