/* 楼房的实际损坏层。规划数据、可复用的户型、合批几何都不直接写死损伤。
   一个破口同时连接室内墙片、外墙渲染、街面占格和出入楼逻辑。 */
const CITYBREACH=(()=>{
  'use strict';
  const states=new Map(),patches=new Map(),restores=[],passages=[],unstable=new Set();
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const key=(lv,x,z)=>lv+':'+x+','+z;
  const open=(id,lv,x,z)=>!!states.get(id)?.holes.has(key(lv,x,z));
  const ruined=id=>!!states.get(id)?.ruined;
  let trim,dirty=false,lastLayer='',portal=null,trimX=0,trimZ=0;
  const portalBounds={value:new THREE.Vector4()};
  const initialCapacity=4;
  const breaksFor=b=>b.marina?16:b.airport?12:Math.min(6,2+Math.ceil((b.floorCount||b.floors.length)/4));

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
        'uniform vec4 uBreaches['+cap+'];\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\n'+
          'for(int k=0;k<'+cap+';k++){if(k>=uHoleCount)break;'+
          'vec4 a=uBreaches[k];vec3 d=abs(a.xyz-vBreach);'+
          'float t=a.w>0.0?d.z:d.x;float dep=a.w>0.0?d.x:d.z;'+
          'if(abs(a.w)>1.5){'+
          'if(t<.812 && dep<1.52 && d.y<1.211)discard;'+
          'if(vBreach.y<3.12 && vBreach.y>0.002 && all(greaterThan(vBreach.xz,uLobby.xy))'+
          '&&all(lessThan(vBreach.xz,uLobby.zw)))discard;continue;}'+
          'if(t<.555+.04*sin(floor(vBreach.y*8.0)*4.07) && dep<1.03 && d.y<1.24)discard;}\n');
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
  function aperture(mesh,h){
    if(!mesh?.isMesh || !mesh.material)return;
    let m=patches.get(mesh);
    if(!m){
      m={base:mesh.material,holes:new Set(),vectors:[],clones:[],n:{value:0},cap:0};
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
      mesh.material=Array.isArray(m.base)?m.base.map(create):create(m.base);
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
        for(const mat of m.clones)mat.dispose();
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
    portalBounds.value.set(b.x0+.036,b.y0+.036,b.x1+.964,b.y1+.964);
    const shell=CBAY.shellFor(b.id);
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
    if(!st)states.set(b.id,st={b,wounds:new Map(),holes:new Map(),ruined:false,pending:null});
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
    if(rec)for(const h of rec.holes.values())if(plan.level===h.lv)clearPanel(plan,h);
  }
  // 暗色凹槽放在外表面之后，断面和窗台留在原墙位。窗台只保留在非首层。
  function build(scene){
    if(trim)return;
    trim=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),1024);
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
        if(inside && h.lv!==inside.level)continue;
        const [x,z]=rec.b.airport&&!inside?TIDE_FRAME.at(h.cx,h.cz):[h.cx,h.cz];
        const d=(px-x)**2+(pz-z)**2;
        if(d<(h.hp?22:45)**2)nearby.push({rec,h,d});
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
        if(!inside && (portal?.id!==rec.b.id || h.lv))part(0,1.21,-.76,1.52,2.58,.052,0x16181b);
        for(const k of [-1,1]){
          if(rec.holes.has(beside(h,k)))continue;
          part(.56*k,1.17,-.32,.116,2.38,.84,0x5a4c41);
          part(.53*k,1.06+k*.42,.11,.104,.31,.17,0x9c8c77);
          // 碎砖与露出的短钢筋留在墙面边缘，门洞仍能通行。
          for(let i=0;i<4;i++){
            const f=.5+.5*Math.cos(cx*7.13+cz*12.9+i*5.21+k);
            part((.52+.049*f)*k,.31+i*.56+.13*f,.08,.11+.07*f,.08+.16*f,.14+.13*f,
              i%2?0x8f5440:0xaa8769);
          }
          part(.44*k,1.61+.31*k,-.12,.26,.021,.023,0x644735);
          part(.428*k,1.67+.31*k,-.19,.28,.016,.019,0x79614e);
        }
        part(0,2.4,-.28,1.23,.18,.85,0x483c37);
        if(h.lv)part(0,.245,-.19,1.14,.49,.62,0x655c54);
        else part(0,.016,-.32,1.14,.032,1.4,0x746969);
    }
    trim.visible=trim.count>0;
    trim.instanceMatrix.needsUpdate=true;
    if(trim.instanceColor)trim.instanceColor.needsUpdate=true;
  }
  function point(b,h){
    const inside=G.inBuilding?.id===b.id && G.inBuilding.level===h.lv;
    // 碎片要从命中面弹回。厚墙室内侧比地块边界退进约 65 厘米。
    const offset=inside?(b.thin?-.13:-.73):.086,side=inside?-1:1;
    const p={x:h.cx+h.nx*offset,y:h.base+.42,z:h.cz+h.nz*offset,base:h.base,
      scope:inside?b.id+':'+h.lv:'street',dx:side*h.nx,dz:side*h.nz};
    return b.airport&&!inside?TIDE_FRAME.streetPoint(p):p;
  }
  const durability=b=>b.infill||b.fringe?4:6;
  // 每栋只排下一次失稳。承重墙连续被打穿两格，或墙片两侧都被掏空时，
  // 剩余强度不超过一半的邻板会在短暂停顿后剥落，不在爆炸遍历中递归拆楼。
  function stress(rec,h,indirect,fromRat){
    const {b}=rec;
    if(rec.holes.size>=breaksFor(b)){
      rec.pending={cause:Evidence.active,collapse:true,at:G.t+.76,h,indirect,fromRat};
      unstable.add(rec);
      const p=point(b,h);
      if(p.scope===WRECK3.layer() && Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<26){
        for(const opening of rec.holes.values()){
          const q=point(b,opening);
          if(q.scope===p.scope)WRECK3.plume({...q,y:q.base+1.56},'dust',1.34,1.65);
        }
        window.TideDynamics?.emit(b.airport?'panel_glass':'panel_stone',{...p,y:p.base+2.42},6,1.74);
        G.shake=Math.max(G.shake,.55);G.shakeT=.29;
        sfx.crashBreak();
      }
      return;
    }
    if(rec.pending || rec.holes.size<2)return;
    for(const w of rec.wounds.values()){
      if(w.lv!==h.lv || w.nx!==h.nx || w.nz!==h.nz || w.hp>durability(b)*.5)continue;
      const gone=k=>rec.holes.has(beside(w,k));
      if(!(gone(-1)&&(gone(-2)||gone(1)) || gone(1)&&gone(2)))continue;
      rec.pending={cause:Evidence.active,at:G.t+.29,h:w,indirect:true,fromRat};
      unstable.add(rec);
      WRECK3.plume(point(b,w),'dust',.55,.77);
      return;
    }
  }
  function collapse(rec,{h,indirect,fromRat,wave=false}){
    const {b}=rec;
    rec.ruined=true;dirty=true;
    for(const opening of rec.holes.values())unpatch(opening);
    if(portal?.id===b.id)setPortal(null);
    CB3.ruin(b.id,true);CBAY.ruin(b.id,true);
    if(b.airport||b.marina)for(const [i,j] of b.groundCells)clearTile(i,j);
    else for(let j=b.y0;j<=b.y1;j++)for(let i=b.x0;i<=b.x1;i++)clearTile(i,j);
    CITYDAMAGE.dirtyFloor(0);
    if(G.inBuilding?.id===b.id){
      const height=CITYGAME.floorBaseY()+(b.airport&&G.inBuilding.level===1?TIDE_T1.deck(rat.y/TILE-b.y0,rat.x/TILE-b.x0):0);
      if(b.airport)TIDE_FRAME.transfer(rat,false);
      CITYGAME.leaveBuilding({collapse:true});
      rat.vx=rat.vy=rat.dashT=0;
      if(height>.01)G.fall={height,speed:0};
    }
    CITYUI.invalidateDamage(b);
    WRECK3.collapse(b,wave);
    if(b.airport)TIDE_STRUCTURE.collapse();
    if(b.marina)TIDE_MARINA.collapse();
    const centre=b.airport?{x:b.cx,z:b.cy}:{x:(b.x0+b.x1+1)/2,z:(b.y0+b.y1+1)/2};
    CITYDAMAGE.record('building',centre,indirect,fromRat,rec);
    if(wave)return;
    if(WRECK3.layer()!=='street')return;
    const p=point(b,h);
    if(Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<38){
      G.shake=Math.max(G.shake,1.1);G.shakeT=.48;
      UI3.toast((b.name||'楼房')+' · 坍塌，本局无法进入','warn');
      sfx.crashBreak();addNoise(29,p.x*TILE,p.z*TILE);
    }
    // 碎墙沿最后的破口砸向人行道，不把整圈街道或相邻楼房当成冲击点。
    if(fromRat&&!b.airport){
      const at={x:p.x+.78*p.dx,z:p.z+.78*p.dz,y:.28,base:0,scope:'street'};
      CITYDAMAGE.area(at,1.8,fromRat,{amount:4});
    }
  }
  // The citywide collapse crosses a district in one pass. Keep the normal
  // damage flags, entrances, map and claims, but no remote physics blasts.
  function sweep(b){
    if(ruined(b.id))return;
    const rec=state(b);
    unstable.delete(rec);rec.pending=null;
    collapse(rec,{indirect:true,fromRat:true,wave:true});
  }
  function hit(b,x,z,amount,indirect,fromRat,lv=0,planSpace=false){
    if(!b||ruined(b.id)||states.get(b.id)?.pending?.collapse||!(amount>0))return false;
    if(b.airport&&!planSpace&&!TIDE_FRAME.inside())[x,z]=TIDE_FRAME.plan(x,z);
    const h=edge(b,x,z,lv);
    const tag=key(lv,h.x,h.z),rec=state(b);
    if(rec.holes.has(tag))return false;
    const previous=rec.wounds.get(tag),hp=(previous?.hp??durability(b))-amount;
    const t=G.inBuilding?.id===b.id && G.inBuilding.level===lv;
    const pos=point(b,h),material=(b.airport||b.marina)?'glass':'stone';
    if(hp>0){
      h.hp=hp;h.stage=1+Math.floor(3*(1-hp/durability(b)));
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
    // 墙脚有小碎屑，窗线和过梁另掉下可碰撞的整块断面。
    WRECK3.scatter({...pos,y:h.base+1.14},'glass',b.airport?24:11,1.63);
    WRECK3.scatter(pos,b.airport?'metal':'stone',b.airport?8:19,1.42);
    window.TideDynamics?.emit('panel_'+material,{...pos,y:h.base+1.87},4,1.27);
    WRECK3.plume(pos,'dust',1.2,1.1);
    WRECK3.scar(pos,material);
    CITYDAMAGE.record('wall',pos,indirect,fromRat,rec);
    stress(rec,h,indirect,fromRat);
    if(!rec.pending?.collapse && !indirect && !lv)UI3.teach('breach','可以从墙上的破口进出');
    return true;
  }
  // 按距爆心最近的墙片向两侧衰减。温度只传给最近一片尚未烧穿的墙。
  const pressure=[[8,2,2],[9,7,3,2],[10,8,7,3,3]];
  function spread(p,r,fromRat,profile,thermal){
    if(!(r>0) || !Number.isFinite(p.x+p.z+r))return 0;
    const indoor=p.scope && p.scope!=='street';
    function strike(b,x,z,lv){
      if(ruined(b.id)||states.get(b.id)?.pending?.collapse)return 0;
      if(b.marina){
        const targets=TIDE_MARINA.panels(lv,x,z,r);
        let n=0;
        for(let i=0;i<Math.min(profile.length,targets.length);i++){
          const {o,d}=targets[i],fade=1-.55*clamp((d/r-.6)/.4,0,1);
          if(TIDE_MARINA.strike(o,profile[i]*fade,true,fromRat))n++;
        }
        return n;
      }
      const h=nearestPanel(b,x,z,lv),targets=[];
      const normal=h.nx?x-h.cx:z-h.cz;
      if(Math.abs(normal)>r)return 0;
      for(let k=-2;k<=2;k++){
        const tx=h.x+h.nz*k,tz=h.z+h.nx*k;
        if(h.nx?(tz<=b.y0||tz>=b.y1):(tx<=b.x0||tx>=b.x1))continue;
        if(open(b.id,lv,tx,tz))continue;
        // 主入口有单独的玻璃门、碰撞和赔付，不另算作一段外墙。
        if(!lv && b.entrance?.x===tx+h.nx && b.entrance.y===tz+h.nz)continue;
        if(b.airport && !TIDE_STRUCTURE.hasPane(lv,tx,tz))continue;
        if(indoor && !CITYGAME.current()?.plan.panels?.get(tx+','+tz)?.outer)continue;
        const along=Math.abs(h.nx?z-tz-.5:x-tx-.5);
        const d=Math.hypot(normal,Math.max(0,along-.5));
        if(d<=r)targets.push({tx,tz,along,d});
      }
      targets.sort((a,b)=>a.along-b.along);
      let n=0;
      for(let i=0;i<Math.min(targets.length,profile.length);i++){
        const {tx,tz,d}=targets[i];
        const fade=thermal?1:1-.55*clamp((d/r-.6)/.4,0,1);
        if(hit(b,tx,tz,profile[i]*fade,true,fromRat,lv,true))n++;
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
    return spread(p,r,fromRat,pressure[force>=3?2:force>1?1:0],false);
  }
  function heat(p,r,fromRat,amount=1){
    return spread(p,r,fromRat,[amount],true);
  }
  function update(){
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
    edges(WRECK3.layer());
  }
  function nearby(x,z){
    let best=null,d2=15;
    for(const h of passages){
      if(ruined(h.id)||h.id===TIDE_SITE.terminal.id)continue;
      const dx=x-h.cx,dz=z-h.cz,dist=dx*dx+dz*dz;
      if(dist<d2){best=h;d2=dist;}
    }
    return best;
  }
  function reset(){
    setPortal(null);
    for(const [mesh,m] of patches){
      mesh.material=m.base;
      for(const a of m.clones)a.dispose();
    }
    patches.clear();
    for(const rec of states.values())if(rec.ruined){
      CB3.ruin(rec.b.id,false);CBAY.ruin(rec.b.id,false);
    }
    for(const fn of restores)fn();
    restores.length=passages.length=0;
    if(states.size)CITYUI.invalidateDamage();
    states.clear();unstable.clear();dirty=true;
    if(trim)trim.visible=false;
  }
  return {open,ruined,sync,hit,sweep,impact,heat,update,applyRoom,build,reset,setPortal,prepareMaterials,nearby,
    entrances:id=>passages.filter(h=>h.id===id && !ruined(id)),
    stats:()=>({damaged:states.size,holes:passages.length,unstable:unstable.size,ruins:[...states.values()].filter(r=>r.ruined).length})};
})();
