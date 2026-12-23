/* =========================================================
   cityinteriors3d.js —— 可进入楼层 / 程序化室内 / 无缝电梯
   ---------------------------------------------------------
   接口：
     FloorPlans.generate(building, level)  -> { w,h,grid,objs,spawn,elevator,
                                     stairs,exit,program,tenant,floorLabel }
     CI3.build(scene,building,level,plan)
                                -> { group, update, dispose, setVisible }
     CI3.prepare(building,level,plan) -> advance(finish) 分段准备同一份楼层
     CI3.buildElevatorRig(scene,building,plan)
                                -> { group, setDoor, setCarY, setLevel,
                                     update, dispose }
     CI3.stats()

   约定：
     · plan.grid 是 building footprint 的局部网格（w×d，外层 '#'），
       地板只用 . , r c a g；主控把它拷进全尺寸碰撞网格。
     · plan.objs 的 x/y 是世界格左上角；elevator/stairs/exit 的
       x/y 是世界格中心，wx/wz 是 40px 模拟坐标。
     · plan.spawn 是 40px 世界坐标，落在电梯/入口旁的可走格。
     · build 的 group 使用绝对世界 X/Z，group.y = level*3.2；
       不弹加载层/黑幕，不依赖网络图片。
     · 家具优先复用 F3.furnitureMesh（共享材质），缺失的在本文件
       用程序化低模补齐；同一层所有自建家具合并成 5 个大网格。
   ========================================================= */

const CI3 = (function(){
  'use strict';

  const api = {};
  const {PROGRAMS,FLOOR_H,clamp,num,hashStr}=FloorPlans;
  const PI = Math.PI;
  function nowMs(){
    return (typeof performance !== 'undefined' && performance && performance.now)
      ? performance.now() : Date.now();
  }
  const STATS = {
    builds: 0, lastBuildMs: 0, maxBuildMs: 0, totalBuildMs: 0,
    objects: 0, meshes: 0, tris: 0, elevators: 0, lastKinds: 0
  };
  /* =========================================================
     材质 / 几何 / 合批
     ========================================================= */
  const C = {
    wood: 0x7a5836, woodL: 0x9c7a4e, woodD: 0x4a3520,
    metal: 0x7a7e86, metalL: 0xa8b0b8, metalD: 0x3a3d44,
    steel: 0x8e98a2, rust: 0x8a4f34, brick: 0x8e5a48,
    concrete: 0x8a8880, concreteD: 0x5e5c56, concreteL: 0xaaa69a,
    black: 0x1a1c20, plastic: 0x2e323a, glass: 0x7a95a8,
    white: 0xd8d6cc, cream: 0xc8b89a, ceramic: 0xe2dfd4,
    cloth: 0x6a5a62, clothD: 0x4a3f48, clothR: 0x80453e,
    blue: 0x3f5a7a, red: 0x9a342e, green: 0x35592f, greenL: 0x4a6c36,
    gold: 0xb08a4a, cardboard: 0x8a6a44, sand: 0xa89468,
    warm: 0xffc07a, cold: 0xbfe0ff, neonPink: 0xff5f7a, neonTeal: 0x59e0c0,
    seam: 0x14100c
  };

  const GEO = {};
  function ensureGeo(){
    if (!GEO.box){
      GEO.box = new THREE.BoxGeometry(1, 1, 1);
      GEO.cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
      GEO.cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6);
      GEO.plane = new THREE.PlaneGeometry(1, 1);
      GEO.ico = new THREE.IcosahedronGeometry(1, 1);
    }
    return GEO;
  }

  const MATS = {};
  function ensureMats(){
    if (MATS.rough) return MATS;
    MATS.rough = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .84, metalness: .04
    });
    MATS.metal = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .36, metalness: .72
    });
    MATS.gloss = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .20, metalness: .22
    });
    MATS.glass = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .10, metalness: .12,
      transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true
    });
    MATS.emit = new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false
    });
    window.SURFACE3?.group(MATS,{rough:'mixedProp',metal:'metal',gloss:'gloss',glass:'glass'});
    return MATS;
  }

  const _v = new THREE.Vector3();
  const _n = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  const _m4 = new THREE.Matrix4();
  function Batch(){
    this.b = {
      rough: { pos: [], nor: [], uv: [], col: [] },
      metal: { pos: [], nor: [], uv: [], col: [] },
      gloss: { pos: [], nor: [], uv: [], col: [] },
      glass: { pos: [], nor: [], uv: [], col: [] },
      emit:  { pos: [], nor: [], uv: [], col: [] }
    };
    this.tris = 0;
  }
  Batch.prototype.add = function(geo, color, fin, x, y, z, rx, ry, rz, sx, sy, sz, decorative=false){
    const key = this.b[fin] ? fin : 'rough';
    const surface=key==='rough' ? P3.kit.partFinish(fin,color,SURFACE3.codes.plaster) : 0;
    const b = this.b[key];
    const M = _m4.compose(
      _v.set(x || 0, y || 0, z || 0),
      _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)),
      _s.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz)
    );
    if(!decorative && this.collider && fin!=='emit' && geo!==GEO.plane && geo!==GEO.ico){
      window.CONTACT3?.capture(this.collider,M,geo===GEO.box?0:1);
    }
    if(!decorative && this.shellPlan && geo===GEO.box && fin!=='emit'){
      window.CONTACT3?.wall(this.shellPlan,x,y,z,sx,sy,sz,ry,this.partition);
    } else if(fin!=='emit' && geo===GEO.box && Math.min(sx,sy,sz)>=.048 && Math.max(sx,sy,sz)>.14 && Math.max(sx,sy,sz)<3.5){
      geo=FORM3.bevel(sx,sy,sz);
      M.compose(_v,_q,_s.set(1,1,1));
    }
    const start=b.pos.length;
    const total=MeshKit.append(b,geo,M,color,{linear:true,mode:'paint',surface,
      shade:key!=='emit'&&key!=='floor'&&key!=='glass'});
    if(this.partition||this.collider){
      (b.cuts??=[]).push({panel:this.partition,o:this.collider,start,end:b.pos.length});
    }
    this.tris += total / 3;
  };
  Batch.prototype.box = function(color, bw, bh, bd, x, y, z, fin, ry, rx, rz){
    this.add(ensureGeo().box, color, fin || 'rough', x, y, z, rx || 0, ry || 0, rz || 0, bw, bh, bd);
  };
  Batch.prototype.cyl = function(color, rad, h, x, y, z, fin, seg){
    this.add(seg === 6 ? ensureGeo().cyl6 : ensureGeo().cyl, color, fin || 'rough',
      x, y, z, 0, 0, 0, rad, h, rad);
  };
  Batch.prototype.plane = function(color, pw, ph, x, y, z, rx, ry, fin){
    this.add(ensureGeo().plane, color, fin || 'rough', x, y, z, rx || 0, ry || 0, 0, pw, ph, 1);
  };

  function finishBatch(batch, name, owned){
    const mats = ensureMats();
    const group = new THREE.Group();
    group.name = name;
    let meshes = 0, tris = 0;
    for (const k in batch.b){
      const b = batch.b[k];
      if (!b.pos.length) continue;
      const geo=MeshKit.geometry({position:b.pos,normal:b.nor,uv:b.uv,color:b.col});
      if(b.cuts)for(const cut of b.cuts){
        const {panel,start,end}=cut;
        if(cut.o)CITYPARTS.bind(cut.o,geo.attributes.position,start,end,geo.attributes.color);
        else panel.ranges.push({positions:geo.attributes.position,start,end});
      }
      const mat = k==='floor' ? batch.floorMat : mats[k];
      if(k==='floor')owned.mats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name + ':' + k;
      mesh.castShadow = (k !== 'glass' && k !== 'emit');
      mesh.receiveShadow = (k !== 'glass' && k !== 'emit');
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
      owned.geos.push(geo);
      meshes++;
      tris += b.pos.length / 9;
    }
    group.userData.meshes = meshes;
    group.userData.tris = tris;
    return group;
  }

  /* 把 F3.furnitureMesh 的若干零件按共享材质合并，避免每件家具一次 draw call。 */
  function mergeFurnitureRoots(roots, owned, keepGeoms){
    const group = new THREE.Group();
    group.name = 'ci3:furniture';
    const buckets = new Map();
    const extras = [];
    for (const root of roots){
      root.position.y = 0;
      root.updateMatrixWorld(true);
      root.traverse(obj => {
        if (!obj.isMesh || !obj.geometry) return;
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        if (!mat) return;
        if (mat.map || mat.transparent && mat.opacity < 0.05){
          extras.push(obj);
          return;
        }
        const key = mat.uuid;
        let bucket = buckets.get(key);
        if (!bucket){
          bucket = { mat: mat, pos: [], nor: [], uv: [], col: [] };
          buckets.set(key, bucket);
        }
        MeshKit.append(bucket,obj.geometry,obj.matrixWorld,mat.color?.getHex(),{linear:true});
      });
    }
    for (const bucket of buckets.values()){
      const geo=MeshKit.geometry({position:bucket.pos,normal:bucket.nor,uv:bucket.uv,color:bucket.col});
      const mesh = new THREE.Mesh(geo, bucket.mat);
      mesh.name = 'ci3:furn';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
      owned.geos.push(geo);
    }
    /* 极少数带贴图的零件不合并，直接克隆到场景（家具里基本没有）。 */
    for (const obj of extras){
      const clone = obj.clone(true);
      clone.matrixAutoUpdate = false;
      clone.matrix.copy(obj.matrixWorld);
      group.add(clone);
    }
    /* 原 F3 几何只用于合并，合并完释放；共享材质留给全局。 */
    if (!keepGeoms && !extras.length){
      for (const root of roots){
        root.traverse(obj => {
          if (obj.isMesh && obj.geometry) try { obj.geometry.dispose(); } catch (e){}
        });
      }
    }
    group.userData.merged = buckets.size;
    return group;
  }

  /* =========================================================
     build(scene, building, level, plan)
     ========================================================= */
  api.build = function(scene, building, level, plan){
    return api.prepare(building, level, plan)(true);
  };

  // 临近入口可逐帧推进，直接进楼和提前按键则一次完成剩余步骤。
  // 在独立的 plan 上操作，挂到场景和启用碰撞仍由 CITYGAME 负责。
  api.prepare = function(building, level, plan){
    let elapsed=0,start;
    const steps=assemble(building,level,plan,()=>elapsed+(nowMs()-start));
    return function advance(finish=false){
      start=nowMs();
      let result;
      do { result=steps.next(); } while(finish && !result.done);
      elapsed+=nowMs()-start;
      return result.value;
    };
  };

  function* assemble(building, level, plan, buildTime){
    ensureMats();
    building = building || {};
    level = Math.max(0, Math.round(num(level, 0)));
    if (!plan || !plan.grid) plan = FloorPlans.generate(building, level);
    const owned = { geos: [], texs: [], mats: [] };
    const group = new THREE.Group();
    group.name = 'ci3:' + (plan.buildingId || 'b') + ':f' + plan.level;
    group.position.set(0, plan.floorY, 0);
    if(plan.airport){
      CONTACT3.beginRoom(plan);
      LANDING3.setup(plan);
      plan.panels=new Map();plan.slabs=[];
      yield;
      const landing=new Batch();
      buildLanding(plan.lift,landing);
      buildStairs(plan,group,landing,owned);
      buildStairs(plan,group,landing,owned,plan.arrivalFlight);
      group.add(finishBatch(landing,'T1 · 交通核心',owned));
      yield;
      const animate=TIDE_LOBBY.build(group,plan);
      const lights=addLights(plan,group);
      group.userData={lights,plan};
      STATS.builds++;STATS.lastBuildMs=buildTime();
      let disposed=false;
      return {group,plan,update(dt){if(!disposed)animate(dt);},
        setVisible(v){group.visible=!!v;},
        dispose(){
          if(disposed)return;
          disposed=true;
          group.removeFromParent();
          for(const v of [...owned.texs,...owned.mats,...owned.geos])v.dispose();
        }};
    }

    const batch = new Batch();
    if(!plan.newBay)buildFloor(plan, group, batch);
    yield;
    window.CONTACT3?.beginRoom(plan);
    LANDING3.setup(plan);
    plan.panels=new Map();
    batch.shellPlan=plan;
    let updateMarina;
    if(plan.newBay){
      NEWBAY.contacts(plan);
      if(plan.level>=2&&plan.level<=4){
        for(let x=plan.x0+1;x<plan.x1;x++)for(const z of [plan.y0,plan.y1]){
          if(plan.exit&&Math.abs(x-(z===plan.y0?624:619))<2)continue;
          recordPanel(plan,x,z,true);
        }
        for(let z=plan.y0+1;z<plan.y1;z++)for(const x of [plan.x0,plan.x1])recordPanel(plan,x,z,true);
      }
    }else if(plan.marina){
      updateMarina=TIDE_MARINA.innerShell(group,building,plan.level,plan,owned);
      TIDE_MARINA_LAYOUT.shell(plan,batch,recordPanel);
    }else{
      if(plan.meta.thinWalls&&!plan.newBay)buildThinEnvelope(plan,batch);
      if(!plan.meta.thinWalls || (!plan.atrium&&plan.doors.length)){
        buildWalls(plan,group,batch);
        batch.partition=null;
        buildDoorFrames(plan,group,batch);
      }
    }
    batch.shellPlan=null;
    yield;
    plan.slabs=[];
    if(plan.newBay&&plan.level>=5){
      const top=plan.ceilY;
      slabPanels3(597,224.2,642,236.45,plan.level===5?newBayCore:[],(l,t,r,b)=>
        plan.slabs.push(slabBox3(l,t,r,b,top,top+.12)));
    }
    if(plan.newBay&&plan.level===4){
      slabPanels3(595.64,209.88,643.29,223.12,[[627.91,215.26,630.39,217.74]],
        (l,t,r,b)=>plan.slabs.push(slabBox3(l,t,r,b,9.814,9.878)));
    }
    if(plan.newBay&&plan.level<2){
      const {left,right,north,south}=newBayRoads.basement;
      slabPanels3(left,north,right,plan.level?south:newBayRoads.basement.marketSouth,verticalOpenings(plan,true),(l,t,r,b)=>
        plan.slabs.push(slabBox3(l,t,r,b,plan.floorY+3.18,plan.floorY+3.6)));
      if(plan.level===1)plan.slabs.push(slabBox3(613,south,643,249,-.41,-.21));
    }
    if(plan.marina)yield* TIDE_MARINA_LAYOUT.fitOut(plan,group,batch,owned,
      {Batch,finishBatch,mallFountain,verticalOpenings,makeCanvas});
    else if(plan.atrium)yield* buildAtrium(plan,group,batch,owned);
    else if(!plan.newBay)buildCeiling(plan,batch);
    if(plan.elevator){
      const doors=new Batch();
      buildLanding(plan.lift,doors);
      group.add(finishBatch(doors,'ci3:lift-shell',owned));
      if(plan.ceiling)buildLiftTransom(plan,batch);
    }
    if(plan.flight)buildStairs(plan,group,batch,owned);
    // 无电梯小楼在顶层留检修标记，避开出入口、家具和楼梯。
    plan.roofAccess=null;
    if(!plan.elevator && plan.level===plan.storeys-1 && typeof ROOFS3!=='undefined' &&
       ROOFS3.roof(building)?.items.some(o=>o.kind==='hatch')){
      outer:for(let j=0;j<plan.h;j++)for(let i=0;i<plan.w;i++){
        if('#XV~'.includes(plan.grid[j][i])||plan.exit?.gx===i&&plan.exit?.gy===j)continue;
        const x=plan.x0+i+.5,z=plan.y0+j+.5;
        if(CONTACT3.roomBlocked(plan,x,z,.35))continue;
        plan.roofAccess={x,z};
        batch.box(0x323b43,.62,.016,.64,x,.015,z,'metal');
        for(const s of [-1,1])batch.box(0xffc553,.06,.012,.52,x+s*.21,.03,z,'emit');
        for(let k=-1;k<=1;k++)batch.box(0xffc553,.41,.012,.045,x,.03,z+k*.16,'emit');
        break outer;
      }
    }
    yield;
    const shell = finishBatch(batch, 'ci3:shell', owned);
    group.add(shell);
    yield;

    const furniture = yield* buildFurnitureSteps(plan, owned);
    if (furniture) group.add(furniture);
    yield;

    const updateBay=plan.newBay&&NEWBAY.decorate(group,plan);
    const sign = plan.marina || plan.newBay ? null : buildSign(plan, owned);
    if (sign) group.add(sign);

    const lights = addLights(plan, group);
    group.userData.lights = lights;
    group.userData.plan = plan;

    const dtMs = buildTime();
    STATS.builds++;
    STATS.lastBuildMs = dtMs;
    STATS.maxBuildMs = Math.max(STATS.maxBuildMs, dtMs);
    STATS.totalBuildMs += dtMs;
    STATS.lastKinds = plan.meta ? plan.meta.kinds : 0;
    let meshCount = 0, triCount = 0;
    group.traverse(o => {
      if (o.isMesh && o.geometry){
        meshCount++;
        const g = o.geometry;
        triCount += (g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0)) / 3;
      }
    });
    STATS.meshes = meshCount;
    STATS.tris = triCount;
    STATS.objects = plan.objs ? plan.objs.length : 0;

    let t = 0, disposed = false;
    const built = {
      group: group,
      plan: plan,
      update: function(dt){
        if (disposed) return;
        t += dt || 0.016;
        if(typeof updateMarina==='function')updateMarina(dt);
        if(updateBay)updateBay(t);
        const atrium=group.userData.gallery?.group;
        if(atrium?.visible)atrium.userData.ripples?.(t);
      },
      dispose: function(){
        if (disposed) return;
        disposed = true;
        if (group.parent) group.parent.remove(group);
        // 家具模板的网格和材质复用，但每次进楼都会分配本层的实例矩阵。
        if(furniture)for(const mesh of furniture.children)if(mesh.isInstancedMesh)mesh.dispose();
        for (const tex of owned.texs) try { tex.dispose(); } catch (e){}
        for (const mat of owned.mats) try { mat.dispose(); } catch (e){}
        for (const geo of owned.geos) try { geo.dispose(); } catch (e){}
        for (const l of lights) try { if (l.parent) l.parent.remove(l); } catch (e){}
      },
      setVisible: function(v){ group.visible = !!v; },
      stats: function(){
        return { meshes: meshCount, tris: triCount, ms: dtMs, objs: plan.objs.length };
      }
    };
    return built;
  }

  function floorColor(plan, ch, x, y){
    const p = plan.program;
    const base = {
      '.': 0x6e5438, ',': 0x8a8a80, 'r': 0x665660,
      'c': 0x707876, 'a': 0x3e464a, 'g': 0x5c5e54
    }[ch] !== undefined ? {
      '.': 0x6e5438, ',': 0x8a8a80, 'r': 0x665660,
      'c': 0x707876, 'a': 0x3e464a, 'g': 0x5c5e54
    }[ch] : 0x6e5438;
    let tint = 0;
    if (p === 'office') tint = 0x181c20;
    else if (p === 'hotel' || p === 'apartment' || p === 'lobby') tint = 0x140e08;
    else if (p === 'data' || p === 'mechanical') tint = 0x0c1820;
    else if (p === 'parking' || p === 'industrial') tint = 0x0a0c0c;
    else if (p === 'roof') tint = 0x101408;
    else if (p === 'gym') tint = 0x0c1414;
    const n = ((hashStr(x + ':' + y + ':' + plan.seed) >>> 0) & 7) / 7;
    const f = ch==='.' ? .97+n*.05 : .94+n*.10;
    return shade(mixHex(base, tint, 0.22), f);
  }

  function mixHex(a, b, t){
    const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return ((Math.round(ar + (br - ar) * t) & 255) << 16) |
      ((Math.round(ag + (bg - ag) * t) & 255) << 8) |
      (Math.round(ab + (bb - ab) * t) & 255);
  }
  function shade(hex, f){
    let r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
    r = clamp(Math.round(r * f), 0, 255);
    g = clamp(Math.round(g * f), 0, 255);
    b = clamp(Math.round(b * f), 0, 255);
    return (r << 16) | (g << 8) | b;
  }

  // 街屋墙线沿真实地块边缘收口，不再用一整格厚的墙挤占小户型。
  function recordPanel(p,x,z,outer){
    const panel={tx:x,tz:z,outer,ranges:[]};
    p.panels.set(x+','+z,panel);
    return panel;
  }
  function buildThinEnvelope(p,batch,put){
    const {x0,y0,w,h,exit:e}=p;
    const mall=!!p.atrium, oak=mall?0x9c6038:0x805d47,edge=mall?0xb89155:0x605246;
    const pal=PROGRAMS[p.program],wall=mall?0xd9cbb5:mixHex(pal.wall,0xe6d7c3,.43);
    for(const [side,x,z,dx,dz,len] of [
      ['S',x0,y0+h,1,0,w],['N',x0,y0,1,0,w],
      ['W',x0,y0,0,1,h],['E',x0+w,y0,0,1,h]
    ]){
      const inward=(side==='W'||side==='N')?1:-1;
      function pane(u,off,y,l,d,ht,col,mat){
        batch?.box(col,dx?l:d,ht,dx?d:l,x+dx*u+dz*off*inward,y,z+dz*u+dx*off*inward,mat);
      }
      // 玻璃、压条和帘片跟随所在墙板破坏，不扩大窗台或影响通行。
      const yaw=Math.atan2(dz*inward,dx*inward);
      function finish(u,off,y,w,h,col,mat='rough',tilt=0){
        batch.plane(col,w,h,x+dx*u+dz*off*inward,y,z+dz*u+dx*off*inward,0,yaw+tilt,mat);
      }
      const fabric=p.program==='hotel'||p.program==='apartment';
      const opening=e?.side===side?(dx?e.gx:e.gy):-1;
      const inShaft=(tx,tz)=>[p.stairs,p.elevator].some(k=>k &&
        tx>=x0+k.gx && tx<x0+k.gx+k.w && tz>=y0+k.gy && tz<y0+k.gy+k.h);
      const tileAt=i=>[x+dx*i-(side==='E'?1:0),z+dz*i-(side==='S'?1:0)];
      const solidRuns=[];
      let runStart=-1;
      for(let i=0;i<len;i++){
        const u=i+.5;
        if(batch)batch.partition=null;
        const [tx,tz]=tileAt(i);
        const shaft=inShaft(tx,tz);
        if(!shaft){
          if(runStart<0)runStart=i;
        }else if(runStart>=0){
          solidRuns.push([runStart,i]);
          runStart=-1;
        }
        if(!batch)continue;
        if(p.program==='roof' && !shaft){
          if(i && i<len-1){
            if(CITYBREACH.open(p.buildingId,p.level,tx,tz))continue;
            batch.partition=recordPanel(p,tx,tz,true);
          }
          buildParapet(p,batch,tx-x0,tz-y0,x+dx*u,z+dz*u,!!dx);
          continue;
        }
        if(i===opening){
          pane(u,0,2.76,1,.12,.68,wall);
          for(const j of [-1,1])pane(u+j*.47,.052,1.19,.06,.10,2.4,edge,'metal');
          pane(u,.052,2.39,1,.115,.085,edge,'metal');
          pane(u,.084,2.57,.53,.04,.116,0x55be8b,'emit');
          pane(u,.102,2.57,.34,.012,.029,0xf5ffe2,'emit');
          continue;
        }
        if(i && i<len-1){
          if(CITYBREACH.open(p.buildingId,p.level,tx,tz))continue;
          batch.partition=recordPanel(p,tx,tz,true);
        }
        if(p.newBay){
          pane(u,0,1.48,1,.11,2.96,wall);
          continue;
        }
        if(shaft){
          // 井道贴外墙时只保留退到围板之外的外墙皮，避免踢脚线、窗台和灯槽穿进楼梯间或电梯井。
          pane(u,-.018,1.56,1,.056,3.12,wall);
          continue;
        }
        // 井道紧贴外墙时留平整的出口，凸窗台会挡住镜头并误触钻桌底的低视角。
        const s=p.stairs;
        const landing=s && tz===y0+s.gy+s.h && tx>=x0+s.gx && tx<x0+s.gx+s.w;
        const win=!mall && !landing && i>0 && i<len-1 && (side==='W'||side==='E'||i%3===1);
        pane(u,.0,1.56,1,.092,3.12,wall);
        pane(u,.052,.071,1,.054,.135,oak,'wood');
        if(mall || fabric){
          const panel=mall?mixHex(wall,0xb99f82,.31):mixHex(oak,wall,.63);
          finish(u,.048,.478,.988,.687,panel,mall?'stone':'wood');
          finish(u,.05,.798,.988,.018,edge,'metal');
          if(mall){
            finish(u,.049,1.821,.989,1.984,mixHex(wall,0xf1e5d5,.12));
            finish(i+.008,.052,1.49,.016,2.692,edge,'metal');
          }
        }
        if(win){
          pane(u,.061,1.58,.92,.066,1.43,edge,'metal');
          // 大气远景与沿街楼顶分层，窗口朝向和楼层决定各栋的相对高度。
          finish(u,.108,1.58,.832,1.33,0x597b90,'emit');
          finish(u,.115,1.289,.831,.742,0x45586a,'emit');
          const seed=hashStr(p.buildingId+side+i);
          for(let j=0;j<4;j++){
            const t=u+(j-1.5)*.205;
            const ht=.19+.062*((seed>>>(j*3))&7)-Math.min(p.level,4)*.031;
            finish(t,.121,.919+ht*.5,.207,ht,0x263847,'emit');
            if(ht>.24)finish(t,.132,.849+ht,.093,.024,0xd9ab78,'emit');
          }
          finish(u,.14,1.58,.833,1.331,0xa8c9cf,'glass');
          pane(u,.163,1.58,.036,.052,1.39,edge);
          pane(u,.127,.87,1,.185,.068,oak,'wood');
          if(fabric){
            const fabricColor=p.program==='hotel'?0xa5896b:0xc1b397;
            for(const side of [-1,1]){
              for(let k=0;k<5;k++)finish(u+side*(.29+k*.038),.183,1.598,.048,1.388,
                shade(fabricColor,k%2?.88:1),'cloth',k%2?.64:-.64);
            }
          }else{
            const n=2+(seed&3);
            for(let j=0;j<n;j++)finish(u,.192,2.218-j*.047,.842,.041,
              j===n-1?0x71695a:0xd4d0bd);
          }
        }
      }
      if(runStart>=0)solidRuns.push([runStart,len]);
      if(batch)batch.partition=null;
      if(p.program==='roof')continue;
      for(const [a,b] of solidRuns){
        let start=a,end=b;
        if(dz){
          const cx=side==='E'?x0+w-1:x0;
          if(start===0 && !inShaft(cx,y0))start+=.184;
          if(end===len && !inShaft(cx,y0+h-1))end-=.184;
        }
        const span=end-start;
        if(span<=.02)continue;
        const mid=(start+end)/2;
        pane(mid,.089,2.95,span,.19,.165,edge,'metal');
        if(span>.12){
          const length=span-.10,off=.18;
          pane(mid,off,2.87,length,.05,.042,0xffe0a6,'emit');
          put?.(x-x0+dx*mid+dz*off*inward,z-y0+dz*mid+dx*off*inward,
            2.83,4.6,.38,null,null,false,dx*length,dz*length);
        }
      }
    }
  }

  function storeSigns(p,group,owned){
    const canvas=makeCanvas(1024,512),g=canvas.getContext('2d');
    if(!g)return;
    const pos=[],uv=[],idx=[];
    function plaque(title,sub,x,z,y,dx,dz,w,h,bg,fg){
      const index=pos.length/12,u=(index%2)*512,v=(index>>1)*256;
      g.save();g.translate(u,v);g.fillStyle=bg;g.fillRect(0,0,512,256);
      g.fillStyle=fg;
      g.fillRect(26,53,80,4);g.fillRect(406,53,80,4);
      g.textAlign='center';g.textBaseline='middle';
      g.font='500 31px sans-serif';g.fillText(p.label+'   •   0'+(index+1),256,48,275);
      g.font='bold 80px "PingFang SC","Microsoft YaHei",sans-serif';g.fillText(title,256,126,468);
      g.font='500 36px "PingFang SC",sans-serif';g.fillText(sub,256,210,474);
      g.restore();
      const n=pos.length/3;
      for(const b of [-1,1])for(const a of [-1,1]){
        pos.push(x+a*dz*w*.5,y+b*h*.5,z-a*dx*w*.5);
        uv.push((u+256+a*253)/1024,1-(v+128-b*126)/512);
      }
      idx.push(n,n+1,n+2,n+1,n+3,n+2);
    }
    const palette=[['#21423f','#ffe8b0'],['#7c322d','#ffe4b7'],['#192e47','#f2d596']];
    p.atrium.stores.forEach((s,i)=>{
      const {x,y,ix,iy,name}=s;
      plaque(name,p.tenant,p.x0+x+.5+.64*ix,p.y0+y+.5+.64*iy,2.22,ix,iy,
        Math.min(s.span*2+.15,2.74),.87,...palette[i]);
    });
    const tex=new THREE.CanvasTexture(canvas);
    tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;
    const mat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
    const geo=MeshKit.geometry({position:pos,uv,index:idx,sphere:false});
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name='ci3:store-directory';group.add(mesh);
    owned.texs.push(tex);owned.geos.push(geo);owned.mats.push(mat);
  }

  // 弧形水柱与池面共用同一组落点。水面使用顶点色，整池只需要一个动态网格。
  function mallFountain(p,X,Z,bottom,group,batch,owned){
    const {w,h}=p.atrium, width=w>=4?w-2:w;
    const brass=0xd3a867,porcelain=0xe8d5b4,water=0x4c9b99;
    const fw=width-.33,fd=h-.33,r=Math.min(fw,fd)*.223;
    batch.box(0x755344,width,.244,h,X,bottom+.125,Z,'gloss');
    for(const k of [-1,1]){
      for(const [t,sz,y,inset,c,mat] of [[.16,.13,.282,.063,porcelain,'gloss'],[.016,.113,.201,.05,brass,'metal'],[.019,.065,.14,.028,0xffda8e,'emit']]){
        // 金边比石材外挑几毫米，灯槽留在石沿下方。
        batch.box(c,width-2*inset+sz,t,sz,X,bottom+y,Z+k*(h/2-inset),mat);
        batch.box(c,sz,t,h-2*inset-sz,X+k*(width/2-inset),bottom+y,Z,mat);
      }
    }
    const cyl=new THREE.CylinderGeometry(1,1,1,48);
    const bowl=(y,rad,height,c,mat)=>batch.add(cyl,c,mat,X,bottom+y,Z,0,0,0,rad,height,rad);
    bowl(.337,r,.115,0x927651,'metal');
    bowl(.409,r*1.07,.043,porcelain,'gloss');
    bowl(.436,r*.918,.032,water,'emit');
    bowl(.604,r*.38,.35,brass,'metal');
    bowl(.769,r*.675,.08,porcelain,'gloss');
    bowl(.827,r*.693,.037,brass,'metal');
    bowl(.852,r*.609,.024,0x71c4bd,'emit');
    bowl(.91,r*.125,.15,brass,'metal');
    cyl.dispose();

    const falls=[], path=new THREE.QuadraticBezierCurve3();
    const ripple=new THREE.TorusGeometry(1,.045,4,24);
    const base=bottom+.269;
    for(let i=0;i<8;i++){
      const phi=(i+.5)*PI/4,dx=Math.cos(phi),dz=Math.sin(phi);
      const x=dx*fw*.388,z=dz*fd*.388;
      const t=i%2?.39:.28;
      path.v0.set(dx*r*t,.855,dz*r*t);
      path.v1.set(x*.44,i%2?1.84:2.13,z*.44);
      path.v2.set(x,.27,z);
      const stream=new THREE.TubeGeometry(path,16,.0115,5,false);
      batch.add(stream,0xace5e0,'emit',X,bottom,Z);
      stream.dispose();
      const reach=Math.min(.165,r*.23);
      for (const f of [1,.59]) {
        const size=reach*f;
        batch.add(ripple,f===1?0x7dccca:0xb3eeeb,'emit',X+x,base+.014,Z+z,PI/2,0,0,size,size,size);
      }
      falls.push({x,z});
    }
    ripple.dispose();
    const pool=new THREE.PlaneGeometry(width-.22,h-.22,30,30);
    pool.rotateX(-PI*.5);
    const v=pool.attributes.position;
    const color=new THREE.BufferAttribute(new Float32Array(v.count*3),3);
    pool.setAttribute('color',color);
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    const surface=new THREE.Mesh(pool,mat);
    surface.position.set(X,base,Z);
    surface.name='ci3:pool';
    group.add(surface);owned.geos.push(pool);owned.mats.push(mat);
    if(batch.collider)batch.collider.group=surface;
    const dist=[],edge=[];
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),z=v.getZ(i);
      dist.push(Math.min(...falls.map(f=>Math.hypot(x-f.x,z-f.z))));
      edge.push(Math.max(0,Math.min(1,Math.min(fw/2-Math.abs(x),fd/2-Math.abs(z))*2.8)));
    }
    let last=-1;
    group.userData.ripples=function(time){
      if(!surface.visible || time-last<1/24)return;
      last=time;
      for(let i=0;i<v.count;i++){
        const a=Math.sin(dist[i]*18-time*4.15);
        const b=Math.sin(v.getX(i)*7.64-v.getZ(i)*8.4+time*2.32);
        const c=.52+.44*edge[i]+a*.092+b*.045;
        const high=Math.max(0,a+b-1.47)*.18+Math.max(0,.24-dist[i])*.66;
        v.setY(i,(a+b)*.005);
        color.setXYZ(i,.038*c+high,.306*c+high,.325*c+high);
      }
      color.needsUpdate=v.needsUpdate=true;
    };
    group.userData.ripples(0);
  }

  // 远层只画可以从中庭看见的楼板、店面和栏杆；物品与碰撞只存在于玩家所在层。
  function* buildAtrium(p,group,front,owned){
    const a=p.atrium,X=p.x0+p.w/2,Z=p.y0+p.h/2;
    const brass=0xd2aa61,stone=0xd1b996,pine=0x234440,glow=0xffd78b;
    const shades=[0x214746,0x843426,0x29364e];
    const Y=l=>(l-p.level)*FLOOR_H;
    // 挑空和远层店面与本层分批绘制，楼梯过渡时用真实目标层替换对应的简模。
    const gallery=new THREE.Group();
    gallery.name='ci3:atrium';
    group.add(gallery);
    const backdrops=[],slabs=[];
    group.userData.gallery={group:gallery,levels:backdrops,slabs:slabs};
    let batch=new Batch();
    function emitSlab(dst,l){
      const y=Y(l);
      // 地表也有铺装，首层的浅色瓷砖要与实际站立时的地板在同一高度。
      const holes=l && l<a.levels?verticalOpenings(p,true):[];
      const pad=(x,z,w,d)=>slabPanels3(x-w/2,z-d/2,x+w/2,z+d/2,holes,(left,t,r,b)=>{
        const cx=(left+r)/2,cz=(t+b)/2;
        dst.box(stone,r-left,.2,b-t,cx,y-.096,cz);
        if(l===p.level+1)p.slabs.push(slabBox3(left,t,r,b,p.floorY+y-.196,p.floorY+y+.004));
      });
      if(!l)pad(X,Z,p.w,p.h);
      else for(const i of [-1,1]){
        pad(X,Z+i*(p.h-a.y)*.5,p.w,a.y);
        pad(X+i*(p.w-a.x)*.5,Z,a.x,a.h);
      }
    }
    // 本层天花板直接并入本层主体网格，爬梯隐藏目标层简模时不会透视消失。
    emitSlab(front,p.level+1);
    function backdrop(l){
      const y=Y(l);
      if(l!==p.level+1){
        const sb=new Batch();
        emitSlab(sb,l);
        const sm=finishBatch(sb,'ci3:gallery-slab-f'+l,owned);
        slabs[l]=sm;
        gallery.add(sm);
      }
      if(l>=a.levels)return;
      const bg=new Batch();
      const holes=l && l<a.levels?verticalOpenings(p,true):[];
      const pad=(x,z,w,d)=>slabPanels3(x-w/2,z-d/2,x+w/2,z+d/2,holes,(left,t,r,b)=>{
        const cx=(left+r)/2,cz=(t+b)/2;
        bg.box(l===0?0xb69d83:0xb8a38b,r-left,.009,b-t,cx,y+.008,cz,'emit');
      });
      if(!l)pad(X,Z,p.w,p.h);
      else for(const i of [-1,1]){
        pad(X,Z+i*(p.h-a.y)*.5,p.w,a.y);
        pad(X+i*(p.w-a.x)*.5,Z,a.x,a.h);
      }
      for(const side of [-1,1]){
        bg.box(0xaa9075,p.w,3.12,.18,X,y+1.55,Z+side*(p.h/2-.1),'emit');
        bg.box(0xae977f,.18,3.12,p.h,X+side*(p.w/2-.1),y+1.55,Z,'emit');
      }
      a.stores.forEach(({x,ix,iy,span,y:sy},index)=>{
        const len=2*span+.91;
        const panel=(u,v,h,w,t,d,c)=>bg.box(c,ix?d:w,t,ix?w:d,
          p.x0+x+.5+u*iy+v*ix,y+h,p.y0+sy+.5-u*ix+v*iy,'emit');
        const ink=shades[(index+l)%shades.length];
        panel(0,.22,1.4,len,2.75,.39,ink);
        panel(0,.46,2.2,len*.39,.093,.032,0xffedc8);
        panel(0,.47,1.81,len,.048,.096,glow);
        for(let k=-span;k<=span;k++){
          panel(k,.45,.96,.92,1.55,.16,(k+index+l)%2?0xf3c18c:0xe19d68);
          panel(k,.556,.415,.84,.38,.11,0x71513e);
          panel(k-.18,.571,.76,.233,.39,.067,ink);
          panel(k+.12,.563,.87,.239,.51,.085,0xb65738);
          panel(k+.25,.568,.714,.20,.23,.092,0xefd899);
        }
      });
      const g=finishBatch(bg,'ci3:gallery-f'+l,owned);
      backdrops[l]=g;
      gallery.add(g);
    }

    function ring(y,t,depth,inset,c,mat){
      const w=a.w+2*inset,d=a.h+2*inset;
      for(const dir of [-1,1]){
        batch.box(c,w+depth,t,depth,X,y,Z+dir*d/2,mat);
        batch.box(c,depth,t,d-depth,X+dir*w/2,y,Z,mat);
      }
    }
    const deck=(l,ceil)=>{
      const y=Y(l);
      if(l!==p.level)backdrop(l);
      ring(y-.072,.215,.105,0,0x674733);
      ring(y-.165,.036,.113,0,glow,'emit');
      if(l>0 && !ceil){
        ring(y+.48,.84,.052,0,0x90bfb8,'glass');
        ring(y+.945,.054,.083,0,brass,'metal');
        for(let i=0;i<=a.w;i++)for(const k of [-1,1])
          batch.box(brass,.042,.96,.042,X-a.w/2+i,y+.47,Z+k*a.h/2,'metal');
        for(let i=1;i<a.h;i++)for(const k of [-1,1])
          batch.box(brass,.042,.96,.042,X+k*a.w/2,y+.47,Z-a.h/2+i,'metal');
      }
      if(!ceil){
        ring(y+.031,.018,.066,.4,brass,'metal');
        ring(y+.036,.017,.028,.5,0x79452b);
      }
    };
    for(let j=0;j<=a.levels;j++){
      const y=Y(j);
      deck(j,j===a.levels);
      yield;
      if(j===a.levels)continue;
      // 连续的回廊檐边、暗槽与圆柱。
      ring(y+2.914,.12,.23,.43,0xe1c8a2);
      ring(y+2.84,.025,.092,.43,0xffedc7,'emit');
      for(const i of [-1,1])for(const k of [-1,1]){
        batch.cyl(brass,.094,3.18,X+i*(a.w/2-.13),y+1.52,Z+k*(a.h/2-.13),'metal');
      }
    }
    const top=Y(a.levels);
    batch.box(0x78949e,a.w,.075,a.h,X,top+.21,Z,'emit');
    for(let i=0;i<=a.w;i++)
      batch.box(pine,.16,.11,a.h,X-a.w/2+i,top+.093,Z,'metal');
    for(let i=0;i<=a.h;i++)
      batch.box(pine,a.w,.18,.10,X,top+.093,Z-a.h/2+i,'metal');

    // 水景池与高低错落的环形吊灯都位于正中央，在底层和顶层仍是同一套高度。
    if(!CITYDAMAGE.destroyed(p.buildingId+':pool')){
      const basin=p.objs.find(o=>o.fixture && o.kind==='fountain');
      if(basin){
        basin.fragments=[];
        batch.collider=basin;
        window.CONTACT3?.resetParts(basin);
      }
      mallFountain(p,X,Z,Y(0),gallery,batch,owned);
      if(basin){
        batch.collider=null;
        window.CONTACT3?.room(p).object(basin);
      }
    }
    yield;
    const rad=Math.min(a.w,a.h)*.315;
    for(let j=0;j<a.levels+1;j++){
      const y=top-1.45-j*2.14,ang=j*1.27;
      const cx=X+Math.cos(ang)*rad*.36,cz=Z+Math.sin(ang)*rad*.36,r=rad*(.52+.2*Math.cos(j));
      for(let i=0;i<32;i++){
        const t=i*PI/16,x=cx+r*Math.cos(t),z=cz+r*Math.sin(t);
        batch.box(i%8?0xffdc90:brass,.201*r,.06,.058,x,y,z,i%8?'emit':'metal',-t-PI/2);
        if(i%16===0)batch.cyl(brass,.009,top-y,x,(top+y)/2,z,'metal');
      }
    }
    gallery.add(finishBatch(batch,'ci3:atrium-trim',owned));
    yield;
    batch=front;
    p.atrium.stores.forEach(({x,y,ix,iy,span},i)=>{
      const sx=p.x0+x+.5,sz=p.y0+y+.5,len=2*span+.91;
      function bar(u,v,h,w,t,d,c,m){
        batch.box(c,ix?d:w,t,ix?w:d,sx+u*iy+v*ix,h,sz-u*ix+v*iy,m);
      }
      bar(0,.37,2.27,len,1.02,.47,shades[i]);
      bar(0,.55,1.78,len,.046,.175,glow,'emit');
      bar(0,.55,2.78,len,.08,.175,brass,'metal');
      for(const k of [-1,1]){
        bar(k*(len/2-.1),.45,1.36,.13,2.72,.22,brass,'metal');
        bar(k*(len/2-.1),.57,1.36,.044,2.68,.036,glow,'emit');
      }
    });
    storeSigns(p,group,owned);
  }

  function buildFloor(plan, group, batch){
    const g = plan.grid, w = plan.w, h = plan.h;
    // 首层铺装略高于室外简化底图（.013），门槛和地毯仍铺在地面之上。
    const baseY = plan.level ? .012 : .016;
    plan.surfaceY=baseY;
    const floorChar = PROGRAMS[plan.program].floor;
    batch.b.floor={pos:[],nor:[],uv:[],col:[]};
    batch.floorMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.025});
    const code=plan.atrium?',':floorChar==='g'?'c':floorChar;
    // 内墙是薄墙，地板经过整格，遮蔽只沿外沿添加。
    const mask=Array.from({length:h},()=>Array(w).fill(code));
    // 材料只改变铺装，不影响通行、破坏后的底图或商场中庭。仍共用同一批地板网格。
    const finishes={bath:',',kitchen:',',locker:',',stock:'c',office:'r',studio:'a',meeting:'r'};
    for(const r of [...(plan._featureRooms||[]),...(plan.finishes||[])]){
      const finish=r.finish||finishes[r.kind];
      if(!finish)continue;
      for(let y=r.y;y<Math.min(r.y+r.h,h);y++)for(let x=r.x;x<Math.min(r.x+r.w,w);x++)
        mask[y][x]=finish;
    }
    window.SURFACE3?.ground(batch.floorMat,mask,0,0,w,h,plan.x0,plan.y0);
    for (let y = 0; y < h; y++){
      for (let x = 0; x < w; x++){
        const a=plan.atrium,s=plan.stairs,e=plan.elevator;
        if(plan.marina && TIDE_MARINA_LAYOUT.isVoid(plan.level,x,y))continue;
        if(plan.level && ((a && x>=a.x && x<a.x+a.w && y>=a.y && y<a.y+a.h) ||
          (s && x>=s.gx && x<s.gx+s.w && y>=s.gy && y<s.gy+s.h) ||
          (e && x>=e.gx && x<e.gx+e.w && y>=e.gy && y<e.gy+e.h))) continue;
        // 薄隔墙两侧现在可通行，地板在墙底连续铺设。
        const wx = plan.x0 + x + 0.5, wz = plan.y0 + y + 0.5;
        const color=plan.marina ? TIDE_MARINA_LAYOUT.floorColor(plan,x,y,mask[y][x]) :
          a?((x+y)%2?0xd7c7b1:0xcab9a8):floorColor(plan,mask[y][x]===code?floorChar:mask[y][x],x,y);
        if(plan.marina && TIDE_MARINA_LAYOUT.trimTile(plan,batch,x,y,color))continue;
        batch.add(ensureGeo().plane, color, 'floor', wx, baseY, wz, -PI / 2, 0, 0, 1, 1, 1);
      }
    }
    /* 入口脚垫随门方向旋转，橡胶收边、嵌条与防滑肋合批。 */
    if (plan.exit && !plan.marina){
      const ex = plan.exit.x, ez = plan.exit.y;
      const vertical=/[WE]/.test(plan.exit.side||plan.entrance?.dir||'');
      const col=mixHex(PROGRAMS[plan.program].accent,0x48382b,.41);
      function strip(width,depth,height,off,y,tint,finish){
        batch.box(tint,vertical?depth:width,height,vertical?width:depth,
          ex+(vertical?off:0),y,ez+(vertical?0:off),finish);
      }
      strip(1.25,.78,.011,0,.022,0x302e2c,'rubber');
      strip(1.168,.694,.005,0,.029,col,'cloth');
      for(const s of [-1,1])strip(1.19,.013,.005,s*.351,.029,0x8b806e,'metal');
      for(let i=-6;i<=6;i++)strip(1.138,.023,.004,i*.05,.033,shade(col,.76),'cloth');
    }
  }

  function isOuterWall(plan, x, y){
    return x === 0 || y === 0 || x === plan.w - 1 || y === plan.h - 1;
  }

  function entranceWallTile(plan, x, y){
    if (!plan.entrance || !plan.exit) return false;
    const d = plan.entrance.dir;
    if (d === 'S') return y === plan.h - 1 && x === plan.exit.gx;
    if (d === 'N') return y === 0 && x === plan.exit.gx;
    if (d === 'E') return x === plan.w - 1 && y === plan.exit.gy;
    if (d === 'W') return x === 0 && y === plan.exit.gy;
    return false;
  }

  function buildWalls(plan, group, batch){
    const g = plan.grid, w = plan.w, h = plan.h;
    const pal = PROGRAMS[plan.program];
    const roof = plan.program === 'roof';
    for (let y = 0; y < h; y++){
      for (let x = 0; x < w; x++){
        if (g[y][x] !== '#') continue;
        batch.partition=null;
        const edge=isOuterWall(plan,x,y);
        const outer = edge && !plan.meta.thinWalls;
        const wx = plan.x0 + x + 0.5;
        const wz = plan.y0 + y + 0.5;
        if (outer && entranceWallTile(plan, x, y) && !roof){
          buildEntranceWall(plan, batch, x, y, wx, wz);
          continue;
        }
        if (!outer){
          /* 内墙按邻接方向拉通：直墙 1.0×0.20，丁字口两根薄墙交叉，
             既没有柱缝，也不会变成 1 格厚的碉堡墙。 */
          // 薄外墙与隔断端部同格时共享墙板破坏记录，不能覆盖可从街面穿入的外墙。
          if(edge && CITYBREACH.open(plan.buildingId,plan.level,plan.x0+x,plan.y0+y))continue;
          batch.partition=(edge&&plan.panels.get((plan.x0+x)+','+(plan.y0+y)))||
            recordPanel(plan,plan.x0+x,plan.y0+y,false);
          const col = shade(mixHex(pal.wall,0xe7dfd2,.43), 1.00 + ((x * 7 + y * 3) % 5) * 0.009);
          const lw=g[y][x-1]==='#'||plan.doors.some(d=>d.axis==='h'&&d.gy===y&&d.gx+d.w===x);
          const rw=g[y][x+1]==='#'||plan.doors.some(d=>d.axis==='h'&&d.gy===y&&d.gx===x+1);
          const uw=g[y-1]?.[x]==='#'||plan.doors.some(d=>d.axis==='v'&&d.gx===x&&d.gy+d.h===y);
          const dw=g[y+1]?.[x]==='#'||plan.doors.some(d=>d.axis==='v'&&d.gx===x&&d.gy===y+1);
          const H = 2.95;
          const isolated = !lw && !rw && !uw && !dw;
          if (isolated){
            batch.box(col, 0.28, H, 0.28, wx, H / 2, wz, 'rough');
          } else {
            // Stop the short arm at the plaster face of a T intersection.
            // A door frame or the outer skin still needs the entire half span.
            if(lw||rw){
              const l=lw||x===0 ? .5 : .10,r=rw||x===w-1 ? .5 : .10,px=wx+(r-l)/2;
              batch.box(col,l+r,H,.20,px,H/2,wz,'rough');
              batch.box(shade(col,.70),l+r,.09,.24,px,.045,wz,'rough');
            }
            if(uw||dw){
              const a=uw||y===0 ? .5 : .10,b=dw||y===h-1 ? .5 : .10,pz=wz+(b-a)/2;
              batch.box(col,.20,H,a+b,wx,H/2,pz,'rough');
              batch.box(shade(col,.70),.24,.09,a+b,wx,.045,pz,'rough');
            }
          }
          batch.partition=null;
          continue;
        }
        const cornerPost=(x===0||x===w-1)&&(y===0||y===h-1);
        if(!cornerPost){
          if(CITYBREACH.open(plan.buildingId,plan.level,plan.x0+x,plan.y0+y))continue;
          batch.partition=recordPanel(plan,plan.x0+x,plan.y0+y,true);
        }
        if (roof){
          buildParapet(plan, batch, x, y, wx, wz);
          continue;
        }
        const horizontal = (y === 0 || y === h - 1);
        const corner = (x === 0 || x === w - 1) && (y === 0 || y === h - 1);
        if (corner){
          const col = shade(pal.outer, 0.92);
          batch.box(col, 0.34, 2.95, 0.34, wx, 1.475, wz, 'rough');
          // 角柱到两面外墙各有 .33 格间隙，补齐至墙顶。
          batch.box(col,.34,2.95,.3,wx+(x===0?.33:-.33),1.475,wz,'rough');
          batch.box(col,.3,2.95,.34,wx,1.475,wz+(y===0?.33:-.33),'rough');
          continue;
        }
        /* 外墙：入口面做真正能看穿城市的冲孔窗，其余三面是实墙 +
           内嵌蓝玻璃窗。这样从街上能看到城市，室内又不会出现一圈
           栅栏式的柱子。 */
        const wallCol = shade(pal.outer, 0.92 + ((x + y) % 4) * 0.02);
        const glassCol = 0x9fc4d8;
        const entranceSide = plan.entrance && plan.entrance.dir ? plan.entrance.dir : 'S';
        const side = (y === 0) ? 'N' : (y === h - 1) ? 'S' : (x === 0) ? 'W' : 'E';
        if (side !== entranceSide){
          batch.box(wallCol, horizontal ? 1.0 : 0.30, 2.95, horizontal ? 0.30 : 1.0,
            wx, 1.475, wz, 'rough');
          /* 每 4 格才嵌一扇窗，其余是连续实墙，避免“一圈柱子”的错觉。 */
          if (((horizontal ? x : y) % 4) === 0){
            const ix = (side === 'W') ? 0.17 : (side === 'E') ? -0.17 : 0;
            const iz = (side === 'N') ? 0.17 : (side === 'S') ? -0.17 : 0;
            if (horizontal){
              batch.add(ensureGeo().box, glassCol, 'glass', wx, 1.62, wz + iz,
                0, 0, 0, 0.86, 1.40, 0.03);
              batch.box(shade(wallCol, 0.78), 0.94, 0.06, 0.36, wx, 0.92, wz, 'metal');
              batch.box(shade(wallCol, 0.78), 0.94, 0.05, 0.36, wx, 2.32, wz, 'metal');
            } else {
              batch.add(ensureGeo().box, glassCol, 'glass', wx + ix, 1.62, wz,
                0, 0, 0, 0.03, 1.40, 0.86);
              batch.box(shade(wallCol, 0.78), 0.36, 0.06, 0.94, wx, 0.92, wz, 'metal');
              batch.box(shade(wallCol, 0.78), 0.36, 0.05, 0.94, wx, 2.32, wz, 'metal');
            }
          }
          continue;
        }
        /* 入口面只开一条连续的大窗带（6 格/5 格），不在每格之间
           留柱子；其余位置是连续实墙。 */
        let inBand = false, bandStart = 1, bandEnd = 0;
        if (side === 'S' || side === 'N'){
          const c = plan.exit ? plan.exit.gx : Math.floor(w / 2);
          bandStart = clamp(c - 3, 1, Math.max(1, w - 7));
          bandEnd = Math.min(w - 2, bandStart + 5);
          inBand = x >= bandStart && x <= bandEnd;
        } else {
          const c = plan.exit ? plan.exit.gy : Math.floor(h / 2);
          bandStart = clamp(c - 2, 1, Math.max(1, h - 6));
          bandEnd = Math.min(h - 2, bandStart + 4);
          inBand = y >= bandStart && y <= bandEnd;
        }
        if (!inBand){
          batch.box(wallCol, horizontal ? 1.0 : 0.30, 2.95, horizontal ? 0.30 : 1.0,
            wx, 1.475, wz, 'rough');
          continue;
        }
        if (horizontal){
          batch.box(wallCol, 1.0, 0.72, 0.30, wx, 0.36, wz, 'rough');
          batch.box(wallCol, 1.0, 0.40, 0.30, wx, 2.75, wz, 'rough');
          batch.add(ensureGeo().box, glassCol, 'glass', wx, 1.66, wz, 0, 0, 0, 0.98, 1.70, 0.05);
          batch.box(shade(wallCol, 0.78), 1.0, 0.06, 0.36, wx, 0.76, wz, 'metal');
          batch.box(shade(wallCol, 0.78), 1.0, 0.05, 0.36, wx, 2.56, wz, 'metal');
          if (x === bandStart) batch.box(wallCol, 0.12, 1.72, 0.32, wx - 0.46, 1.66, wz, 'rough');
          if (x === bandEnd) batch.box(wallCol, 0.12, 1.72, 0.32, wx + 0.46, 1.66, wz, 'rough');
        } else {
          batch.box(wallCol, 0.30, 0.72, 1.0, wx, 0.36, wz, 'rough');
          batch.box(wallCol, 0.30, 0.40, 1.0, wx, 2.75, wz, 'rough');
          batch.add(ensureGeo().box, glassCol, 'glass', wx, 1.66, wz, 0, 0, 0, 0.05, 1.70, 0.98);
          batch.box(shade(wallCol, 0.78), 0.36, 0.06, 1.0, wx, 0.76, wz, 'metal');
          batch.box(shade(wallCol, 0.78), 0.36, 0.05, 1.0, wx, 2.56, wz, 'metal');
          if (y === bandStart) batch.box(wallCol, 0.32, 1.72, 0.12, wx, 1.66, wz - 0.46, 'rough');
          if (y === bandEnd) batch.box(wallCol, 0.32, 1.72, 0.12, wx, 1.66, wz + 0.46, 'rough');
        }
      }
    }
  }

  function buildParapet(plan, batch, x, y, wx, wz, horizontal = y===0 || y===plan.h-1){
    const pal = PROGRAMS[plan.program];
    if(batch.partition)batch.partition.parapet=true;
    batch.box(shade(pal.outer, 0.9), horizontal ? 1.0 : 0.28, 0.92, horizontal ? 0.28 : 1.0,
      wx, 0.46, wz, 'rough');
    batch.box(shade(pal.outer, 0.72), horizontal ? 1.02 : 0.34, 0.08, horizontal ? 0.34 : 1.02,
      wx, 0.95, wz, 'rough');
    if ((x + y) % 2 === 0){
      batch.add(ensureGeo().box, 0x8fb4c8, 'glass', wx, 0.5, wz, 0, 0, 0,
        horizontal ? 0.72 : 0.04, 0.62, horizontal ? 0.04 : 0.72);
    }
  }

  function buildEntranceWall(plan, batch, x, y, wx, wz){
    const pal = PROGRAMS[plan.program];
    const horizontal = (y === 0 || y === plan.h - 1);
    const col = shade(pal.outer, 0.9);
    const prog = plan.program || '';
    const isWood = prog === 'apartment' || prog === 'hotel' || prog === 'restaurant' || prog === 'retail';
    const isInd = prog === 'factory' || prog === 'warehouse' || prog === 'parking';
    const jambCol = isInd ? 0x353c42 : isWood ? mixHex(0x6b452a, pal.accent, 0.25) : shade(col, 0.7);
    const jambFin = isWood ? 'rough' : 'metal';
    const headerCol = isInd ? 0xd4aa3a : shade(pal.accent, 1.0);
    if (horizontal){
      batch.box(col, 1.0, 0.55, 0.30, wx, 2.67, wz, 'rough');
      batch.box(jambCol, 0.12, 2.25, 0.34, wx - 0.46, 1.125, wz, jambFin);
      batch.box(jambCol, 0.12, 2.25, 0.34, wx + 0.46, 1.125, wz, jambFin);
      batch.box(headerCol, 1.0, 0.10, 0.40, wx, 2.34, wz, jambFin);
    } else {
      batch.box(col, 0.30, 0.55, 1.0, wx, 2.67, wz, 'rough');
      batch.box(jambCol, 0.34, 2.25, 0.12, wx, 1.125, wz - 0.46, jambFin);
      batch.box(jambCol, 0.34, 2.25, 0.12, wx, 1.125, wz + 0.46, jambFin);
      batch.box(headerCol, 0.40, 0.10, 1.0, wx, 2.34, wz, jambFin);
    }
  }

  // 和轿厢、楼梯共用净口尺寸。楼梯洞口退入围板中线，既避免楼板切面与井壁内侧共面闪烁，也不留边缝。
  function verticalOpenings(plan,up){
    const holes=[],g=plan.lift,s=plan.flight;
    if(g)holes.push([g.left,g.rear,g.right,g.door]);
    if(s && up){
      const inset=s.side*.5;
      holes.push([s.x-s.lane-inset,s.back+inset,s.x+s.lane+inset,s.front]);
    }
    return holes;
  }

  function buildCeiling(plan,batch){
    if(!plan.ceiling)return;
    const {w,h,x0,y0,lift:g}=plan;
    const border=plan.meta.thinWalls?0:.5;
    const up=plan.level+1<plan.storeys;
    const holes=verticalOpenings(plan,up);
    const bottom=plan.ceilY-plan.floorY-.005;
    const thick=FLOOR_H-bottom;
    const pal=PROGRAMS[plan.program];
    const plaster=plan.work?0xb4bec6:mixHex(0xeeeae0,pal.wall,.19);
    // 实心板从外墙顶接到上一层地面。首层预览也用这份模型，不随相机朝向剖切。
    slabPanels3(x0+border,y0+border,x0+w-border,y0+h-border,holes,(l,t,r,b)=>{
      batch.box(plaster,r-l,thick,b-t,(l+r)/2,bottom+thick/2,(t+b)/2);
      plan.slabs.push(slabBox3(l,t,r,b,plan.floorY+bottom,plan.floorY+FLOOR_H));
    });

    ceilingPanels(plan,batch);
  }

  // 轿厢顶高 2.45 米，厅门上方封边，井内仍可自由升降。所有带电梯的楼宇共用。
  function buildLiftTransom(plan,batch){
    const g=plan.lift;
    if(!g)return;
    const bottom=plan.ceilY-plan.floorY-.005,d=bottom-2.44;
    if(d<=.01)return;
    const y=(2.44+bottom)/2;
    for(const x of [g.left,g.right])batch.box(C.metalD,.045,d,2*g.deep,x,y,g.z,'metal');
    for(const z of [g.rear,g.door])batch.box(C.metalD,2*g.half,d,.045,g.x,y,z,'metal');
  }

  // Geometry and layout share the same mask, including the stair and lift cores.
  function ceilingPanels(plan,batch,put){
    const {w,h,x0,y0}=plan,border=plan.meta.thinWalls?0:.5;
    const bottom=plan.ceilY-plan.floorY-.005,pal=PROGRAMS[plan.program];
    const plaster=plan.work?0xb4bec6:mixHex(0xeeeae0,pal.wall,.19);
    const inCore=(x,z)=>[plan.stairs,plan.elevator].some(k=>k &&
      x>=k.gx && x<k.gx+k.w && z>=k.gy && z<k.gy+k.h);
    if(plan.work){
      for(let z=0;z<h;z++)for(let x=0;x<w;x++){
        if(inCore(x,z))continue;
        const l=Math.max(x,border),r=Math.min(x+1,w-border);
        const t=Math.max(z,border),b=Math.min(z+1,h-border);
        const cx=x0+(l+r)/2,cz=y0+(t+b)/2;
        batch?.plane(0xdde2e2,r-l-.014,b-t-.014,cx,bottom-.007,cz,PI/2,0,'rough');
        if(x%3===2 && z%3===2 && x<w-1 && z<h-1){
          batch?.plane(pal.light,.82,.48,cx,bottom-.016,cz,PI/2,0,'emit');
          put?.(cx-x0,cz-y0,bottom-.07,5.2,1.13,null,null,false,.82,0);
        }
      }
      return;
    }
    const industrial=plan.program==='industrial';
    const trim=industrial?C.metalD:mixHex(plaster,0x7e7563,.4);
    const clear=(x,z)=>x>=0&&z>=0&&x<w&&z<h&&!inCore(x,z)&&
      !['#','V','~'].includes(plan.grid[Math.floor(z)][Math.floor(x)]);
    function lamp(x,z,dx,dz,power){
      const drop=industrial?.20:0,y=bottom-drop;
      const width=industrial?.24:.17;
      const rods=drop?Math.max(2,Math.ceil((dx+dz)/3)):0;
      for(let i=0;i<rods;i++){
        const t=(i+.5)/rods-.5;
        batch?.box(trim,.025,drop,.025,x0+x+t*dx,y+drop/2,y0+z+t*dz,'metal');
      }
      batch?.box(trim,(dx||width)+.07,.06,(dz||width)+.07,x0+x,y-.03,y0+z,'metal');
      batch?.box(pal.light,dx||width,.022,dz||width,x0+x,y-.071,y0+z,'emit');
      put?.(x,z,y-.10,5.6,power,null,null,false,dx,dz);
    }

    // Short fittings follow dining tables and rooms. Fill the remaining open space.
    if(['restaurant','apartment','hotel'].includes(plan.program)){
      const placed=[];
      function panel(x,z,gap){
        if(placed.some(([u,v])=>(u-x)**2+(v-z)**2<gap*gap))return;
        for(const len of [1.6,.76])for(const dx of [len,0]){
          const dz=len-dx;
          if(![-1,0,1].every(i=>[-1,0,1].every(j=>clear(x+i*(dx||.24)/2,z+j*(dz||.24)/2))))continue;
          lamp(x,z,dx,dz,1.95);
          placed.push([x,z]);
          return;
        }
      }
      for(const o of plan.objs)if(o.kind==='diningtable')
        panel(o.x-x0+o.w/2,o.y-y0+o.h/2,2);
      for(const r of plan.rooms)panel(r.x+r.w/2,r.y+r.h/2,2.5);
      const cols=Math.ceil(w/4.5),rows=Math.ceil(h/4.5);
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
        panel((i+.5)*w/cols,(j+.5)*h/rows,3.1);
      return;
    }

    // Keep continuous runs parallel to shelf fronts or across parking bays.
    const shelves=plan.objs.filter(o=>o.kind==='shelf');
    const horizontal=plan.program==='parking'||(shelves.length?
      shelves.reduce((sum,o)=>sum+o.w-o.h,0)>=0:w>=h);
    const across=horizontal?h:w,along=horizontal?w:h;
    const lanes=Math.max(1,Math.round(across/4));
    const overShelf=v=>shelves.some(o=>horizontal?
      v>=o.y-y0&&v<o.y-y0+o.h:v>=o.x-x0&&v<o.x-x0+o.w);
    for(let i=0;i<lanes;i++){
      const center=(i+.5)*across/lanes;
      const v=[center,center-1,center+1].find(t=>t>=1&&t<=across-1&&!overShelf(t))??center;
      let start=-1;
      for(let u=0;u<=along;u++){
        if(u<along&&[-.13,.13].every(d=>horizontal?clear(u+.5,v+d):clear(v+d,u+.5))){
          if(start<0)start=u;
        }else if(start>=0){
          const mid=(start+u)/2,len=u-start-Math.min(1.2,(u-start)*.35);
          lamp(horizontal?mid:v,horizontal?v:mid,horizontal?len:0,horizontal?0:len,industrial?1.35:1.2);
          start=-1;
        }
      }
    }
  }

  // 预览挂在梯段下。下行梯段已整体下移一层，围墙使用梯段本地坐标。
  // 踏入楼梯后，CITYGAME 用完整楼层接替这段围护，再从原路退回时复原。
  function landingPreview(s,owned,up){
    const batch=new Batch(),h=s.rise,y=up?h*1.5:h/2;
    const z=(s.front+s.back)/2,d=s.front-s.back,w=s.half*2;
    for(const side of [-1,1]){
      batch.box(0xb4a699,s.side,h,d,s.x+side*(s.half-s.side/2),y,z);
      batch.box(0xb4a699,s.lane*2,h,s.side,s.x,y,z+side*(d-s.side)/2);
    }
    batch.box(0xddd6c9,w,.09,d,s.x,up?2*h-.045:-.045,z);
    if(up)batch.box(0xffe4b8,w*.55,.03,.21,s.x,2*h-.101,z,'emit');
    return finishBatch(batch,up?'ci3:landing-preview':'ci3:lower-preview',owned);
  }

  function buildDoorFrames(plan, group, batch){
    const pal = PROGRAMS[plan.program];
    const prog = plan.program || '';
    const isWood = prog === 'apartment' || prog === 'hotel' || prog === 'restaurant';
    const isInd = prog === 'factory' || prog === 'warehouse' || prog === 'parking';
    const isClinic = prog === 'hospital' || prog === 'clinic';
    const isLuxury = prog === 'hotel' || prog === 'lobby' || prog === 'mall' || prog === 'gallery';
    const frame = isWood ? 0x6b462b : isInd ? 0x353c42 : isClinic ? 0x8ea8b0 : shade(pal.wall, 0.68);
    const fin = isWood ? 'rough' : 'metal';
    const headerAccent = isInd ? 0xd4aa3a : isLuxury ? 0xc8a862 : shade(frame, 0.85);
    for (const d of plan.doors){
      const across=d.axis==='h',span=(across?d.w:d.h)||1;
      const trim=(col,t,y,width,height,depth,finish='rough')=>batch.box(col,across?width:depth,
        height,across?depth:width,d.x+(across?t:0),y,d.y+(across?0:t),finish);
      if (isLuxury && span >= 1.5){
        // 高挑玻璃亮窗门楣 + 黄铜细压条
        trim(mixHex(pal.wall,0xe7dfd2,.43),0,2.76,span,.38,.20);
        trim(0x9fc4d8,0,2.39,span-.14,.34,.04,'glass');
        trim(headerAccent,0,2.56,span,.05,.28,'metal');
        trim(headerAccent,0,2.19,span,.07,.28,'metal');
      } else {
        trim(mixHex(pal.wall,0xe7dfd2,.43),0,2.57,span,.76,.20);
        trim(frame,0,2.19,span,.085,.27,fin);
        if (isWood) trim(shade(frame,1.14),0,2.27,span+.08,.055,.30,'rough');
        else if (isInd) trim(headerAccent,0,2.26,span-.08,.05,.29,'metal');
      }
      for(const s of [-1,1]){
        trim(shade(frame,isWood?1.08:1.18),s*(span/2-.034),1.08,.072,2.16,.27,fin);
        if (isWood || isLuxury) trim(headerAccent,s*(span/2-.034),.08,.082,.16,.29,isLuxury?'metal':'rough');
      }
    }
  }

  // 从街面看进大堂，或从另一层的楼梯向下看时，井道仍有一副关闭的厅门。
  function buildLanding(g,batch){
    batch.box(0x364044,g.half*2,2.45,g.deep*2,g.x,1.225,g.z,'metal');
    for(const sign of [-1,1]){
      batch.box(0x858d8c,g.gap-.006,2.24,.038,g.x+sign*g.gap/2,1.13,g.front+.016,'metal');
      batch.box(0xb19a71,.022,2.27,.025,g.x+sign*g.gap,1.14,g.front+.035,'metal');
    }
    batch.box(0x2e4545,g.gap*1.8,.19,.06,g.x,2.346,g.front+.038,'metal');
    batch.box(0xffd180,.17,.023,.065,g.x,2.346,g.front+.045,'emit');
  }

  function buildStairs(plan,group,batch,owned,s=plan.flight){
    const stone=plan.atrium?0xb39879:0x928e83,steel=0x474e4f,trim=0xc7a86b;
    const low=plan.level>0,high=plan.level<plan.storeys-1;
    const {front,back,turn,run,width,lane,mid,side,half}=s;
    // 导视独立于商铺牌，按两侧实际连通的楼层标示去向。窄楼里也能读到层号。
    const canvas=makeCanvas(512,108),ink=canvas.getContext('2d');
    ink.fillStyle='#1c3033';ink.fillRect(0,0,512,108);
    ink.strokeStyle='#86775f';ink.lineWidth=3;ink.strokeRect(3,3,506,102);
    ink.fillStyle='#64736b';ink.fillRect(255,17,2,74);
    ink.font='600 44px "PingFang SC","Microsoft YaHei",sans-serif';
    ink.textAlign='center';ink.textBaseline='middle';
    ink.fillStyle=high?'#94e6ce':'#a1a7a1';
    ink.fillText(s.arrivals?(high?'只出':'到达'):high?'↑  '+(plan.directoryLabels?.[plan.level+1]||((plan.level+2)+'F')):'顶层',128,57);
    ink.fillStyle=low?'#ffda8f':'#a1a7a1';
    ink.fillText(low?'↓  '+(plan.directoryLabels?.[plan.level-1]||(plan.level+'F')):s.arrivals?'出口':plan.newBay?'底层':'首层',384,57);
    const map=new THREE.CanvasTexture(canvas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
    const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
    const geometry=new THREE.PlaneGeometry(half*2,half*.422);
    const placard=new THREE.Mesh(geometry,material);
    placard.name='ci3:stair-directory';placard.position.set(s.x,2.66,front+.022);
    group.add(placard);group.userData.stairLabel=placard;
    owned.texs.push(map);owned.geos.push(geometry);owned.mats.push(material);
    // 侧板和后壁围住井道，面前两道入口与中间平台保持敞开。
    const depth=front-back;
    for(const sign of [-1,1]){
      const x=s.x+sign*(half-side/2);
      batch.box(0x807e72,side,s.rise,depth,x,s.rise*.5,front-depth/2,'rough');
      batch.box(trim,side+.005,s.rise,.027,x,s.rise*.5,front,'metal');
      const cx=s.x+sign*mid,open=sign<0?high:low;
      if(!open){
        batch.box(steel,width,.83,.066,cx,.425,front-.035,'metal');
        batch.box(trim,width,.046,.076,cx,.864,front-.035,'metal');
        batch.box(0xd4ceba,width*.55,.026,.015,cx,.51,front+.003,'rough');
      }else{
        const light=sign<0?0x78dac6:0xffc971;
        batch.box(light,width-.03,.012,.027,cx,.022,front+.022,'emit');
        for(const k of [-1,1]){
          batch.box(light,.021,.007,.143,cx+k*.042,.019,front+.157,'emit',k*.69);
        }
      }
    }
    batch.box(0x827b70,2*lane,s.rise,side,s.x,s.rise/2,back+side/2,'rough');
    // 地板按整格挖洞，井壁向内缩进了少量距离。补齐条止于围板中线，避免内壁共面闪烁。
    if(low && !plan.airport){
      const edge=plan.stairs.w/2,d=plan.stairs.h,wallMid=half-side*.5,rear=back+side*.5-(front-d);
      for(const sign of [-1,1])batch.box(stone,edge-wallMid,.04,d,
        s.x+sign*(edge+wallMid)/2,plan.surfaceY-.02,front-d/2,'rough');
      batch.box(stone,2*wallMid,.04,rear,s.x,plan.surfaceY-.02,front-d+rear/2,'rough');
    }
    if(!low || !high)batch.box(steel,2*s.center,.89,.066,s.x,.445,front-.035,'metal');
    if(!low)batch.box(stone,2*lane,.08,depth,s.x,-.029,(front+back)*.5,'rough');
    // 每段只画一次。上层俯视能看见下行踏步，楼顶不会多出一跑通往空中。
    function between(up){
      const pitch=up?s.rise:(plan.stairs.downRise??s.rise);
      const count=plan.newBay&&!up?LANDING3.flight({...plan.stairs,rise:pitch}).count:s.count;
      const flight=new Batch(),rise=pitch*.5,dh=rise/count,dz=run/count;
      const angle=Math.atan2(rise,run),length=Math.hypot(rise,run);
      for(const sign of [-1,1]){
        const x=s.x+sign*mid;
        const start=sign<0?0:rise;
        for(let i=0;i<count;i++){
          const y=start+(i+1)*dh,z=(sign<0?front:turn)+sign*(i+.5)*dz;
          flight.box(stone,width,dh+.013,dz+.003,x,y-dh*.5,z,'rough');
          flight.box(0xdec385,width,.014,Math.min(.032,dz*.3),x,y+.006,z-sign*dz*.36,'metal');
        }
        // 两侧封边、扶手和扶手柱都沿踏步的实际斜度摆放，扶手止于转角前。
        for(const k of [-1,1]){
          const a=x+k*width*.5,center=(turn+front)*.5;
          flight.box(steel,.027,.118,length,a,start+rise*.5-.046,center,'metal',0,-sign*angle);
          flight.box(trim,.033,.039,length,a,start+rise*.5+.72,center,'metal',0,-sign*angle);
          for(const f of [.025,.5,.975]){
            flight.box(steel,.027,.73,.029,a,start+f*rise+.35,
              (sign<0?front:turn)+sign*run*f,'metal');
          }
        }
      }
      flight.box(stone,lane*2,.112,turn-back,s.x,rise-.056,(turn+back)/2,'rough');
      flight.box(0xffefd3,lane*1.57,.059,.026,s.x,rise+.25,back+side+.012,'emit');
      const mesh=finishBatch(flight,up?'ci3:stairs-up':'ci3:stairs-down',owned);
      if(s.arrivals)mesh.name+=':arrivals';
      if(!plan.airport&&!plan.newBay)mesh.add(landingPreview({...s,rise:pitch},owned,up));
      mesh.position.y=up?0:-pitch;
      group.add(mesh);
    }
    if(high)between(true);
    if(low)between(false);
  }

  // Shared floor-local fixture positions. The renderer chooses power and budget.
  api.lightLayout = function(p){
    const out=[];
    function put(x,z,height,range,power,gate,owner,outdoor=false,dx=0,dz=0){
      out.push({x,z,height,range,power,gate,owner,outdoor,dx,dz});
    }
    if(p.airport){
      const {rows,centers,ceiling}=TIDE_T1.hallLights;
      // Clear the underside of each diffuser. The cone reaches the midpoint
      // of the widest aisle even on the lower arrivals ceiling.
      const height=ceiling(p.level)-.32;
      for(const z of rows)for(const x of centers){
        out.push({x,z,height,range:12,power:p.level?.86:.68,downBeam:1.26,stripLength:TIDE_T1.hallLights.length});
      }
      if(p.level)for(const g of TIDE_T1.gates){
        const {hall,landing,drop}=TIDE_T1;
        for(const t of [.16,.5,.84])
          put(g.x,hall+(landing-1.6-hall)*t,2.39-drop*t,5,.52,g.id);
        const rampX=g.x-TIDE_T1.ramp.offset;
        for(const z of [51,57,60.5])put(rampX,z,TIDE_T1.deck(z,rampX)+2.1,4.8,.42,g.id);
        put(g.x+2,landing,2.33-drop,5,.51,g.id);
        for(const z of [59.5,65,71,77,82.5])put(g.axis,z,1.96-drop,4.3,.42,g.id);
      }
    }else if(p.marina){
      TIDE_MARINA_LAYOUT.lighting(p,put);
    }else if(p.atrium){
      const w=p.atrium.w+.86,d=p.atrium.h+.86;
      for(const sign of [-1,1]){
        put(p.w/2,p.h/2+sign*d/2,2.80,5.2,.82,null,null,false,w+.092,0);
        put(p.w/2+sign*w/2,p.h/2,2.80,5.2,.82,null,null,false,0,d-.092);
      }
    }else if(p.ceiling){
      ceilingPanels(p,null,put);
      if(p.meta.thinWalls&&!p.newBay)buildThinEnvelope(p,null,put);
    }
    if(!p.airport&&out.length){
      // Tighten overlapping ranges while retaining the nearest light at every
      // accessible tile. A margin keeps the floor out of the attenuation tail.
      for(let z=0;z<p.h;z++)for(let x=0;x<p.w;x++){
        if(['#','X','V','~'].includes(p.grid[z][x]))continue;
        const terrace=p.terrace&&!TIDE_MARINA_FORM.inside(p.level,x+.5,z+.5,0);
        let best,d2=Infinity;
        for(const l of out){
          if(p.terrace&&terrace!==l.outdoor)continue;
          const d=Math.max(0,Math.abs(l.x-x-.5)-l.dx/2)**2+
            Math.max(0,Math.abs(l.z-z-.5)-l.dz/2)**2+l.height**2;
          if(d<d2){best=l;d2=d;}
        }
        if(best)best.range=Math.max(best.range,Math.sqrt(d2)+1.6);
      }
    }
    return out;
  };

  function addLights(plan, group){
    const list = [];
    const color = PROGRAMS[plan.program].light;
    for(const fixture of api.lightLayout(plan)){
      if(fixture.dx||fixture.dz){
        LIGHT3.bar(group,plan.x0+fixture.x,fixture.height,plan.y0+fixture.z,fixture.dx,fixture.dz,fixture.power);
        continue;
      }
      const l = new THREE.PointLight(color,fixture.power,fixture.range,2);
      l.position.set(plan.x0+fixture.x,fixture.height,plan.y0+fixture.z);
      if(fixture.downBeam)l.userData.downBeam=fixture.downBeam;
      else if(!plan.airport&&(!fixture.outdoor||['bar','cafe'].includes(fixture.owner?.gardenRole)))
        l.userData.downBeam=1.32;
      l.floorFixture=fixture;
      group.add(l);
      list.push(l);
    }
    return list;
  }

  /* =========================================================
     广告牌 / 楼层牌（canvas 程序化）
     ========================================================= */
  function makeCanvas(w, h){
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function buildSign(plan, owned){
    // 住宅只有外墙门牌。商铺楼上的住家也不展示租户和房间说明。
    if(plan.program==='apartment'||plan.kind==='house'||plan.kind==='apartment')return null;
    if (typeof document === 'undefined') return null;
    const c = makeCanvas(512, 128);
    const g = c.getContext('2d');
    const pal = PROGRAMS[plan.program];
    const accent = '#' + ('000000' + pal.accent.toString(16)).slice(-6);
    const light = '#' + ('000000' + pal.light.toString(16)).slice(-6);
    const grd = g.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, 'rgba(12,14,20,.96)');
    grd.addColorStop(1, 'rgba(24,20,16,.96)');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = accent; g.lineWidth = 5; g.strokeRect(3, 3, 506, 122);
    g.fillStyle = accent; g.fillRect(18, 22, 7, 84);
    g.fillStyle = '#f2e8d8';
    g.font = 'bold 42px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    g.textBaseline = 'middle';
    let name = plan.buildingName || plan.tenant || 'CITY';
    if (g.measureText(name).width > 410){
      g.font = 'bold 30px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    }
    g.fillText(name, 40, 48);
    g.fillStyle = light;
    g.font = 'bold 24px "SF Mono",Menlo,Consolas,monospace';
    g.fillText((plan.floorLabel || '') + '  ·  ' + plan.programLabel + '  ·  ' + plan.tenant, 40, 92, 446);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
    const geo = new THREE.PlaneGeometry(2.6, 0.65);
    const mesh = new THREE.Mesh(geo, mat);
    const e = plan.elevator;
    if(e){
      const ew=Number.isFinite(e.w)?e.w:2, eh=Number.isFinite(e.h)?e.h:2;
      const width=Math.min(2.42,ew+.52);
      mesh.scale.setScalar(width/2.6);
      mesh.position.set(e.x,2.72,e.y+eh*.5+.135);
    }else{
      mesh.scale.setScalar(.72);
      mesh.position.set(plan.x0+plan.w/2,2.5,plan.y0+.225);
    }
    mesh.name = 'ci3:sign';
    mesh.renderOrder = 5;
    owned.texs.push(tex);
    owned.mats.push(mat);
    owned.geos.push(geo);
    return mesh;
  }

  /* =========================================================
     家具：优先 F3，缺失/特殊件用本文件的低模
     ========================================================= */
  // 楼层模板和旧城区使用同一套家具尺寸、材质和零件碰撞，保留车库管线等专用模型。
  const OWN_KINDS={ivStand:1,fossilStand:1,cinemaScreen:1,cinemaBank:1,displayCase:1,rug:1,pipe:1,stairs:1,elevator:1};
  const streetModels={car:'parkedcar',bench:'bench',crate:'crate'};
  const F3_TEMPLATE_CACHE = new Map();

  /* 把最常用的 F3 室内家具在模块加载/后台准备阶段预热模板，
     避免首次开门时在主线程临时构建常见家具几何而卡顿。 */
  (function prewarmF3Furniture(){
    if (typeof F3 === 'undefined' || !F3 || !F3.furnitureMesh) return;
    const specs = [
      ['bed', 2, 2], ['wardrobe', 1, 1], ['sofa', 2, 1], ['sofa', 1, 2], ['tub', 2, 1],
      ['desk', 2, 1], ['desk', 1, 2], ['chair', 1, 1], ['table', 2, 2], ['table', 2, 1],
      ['counter', 2, 1], ['counter', 1, 2], ['shelf', 2, 1], ['shelf', 1, 2],
      ['fridge', 1, 1], ['cabinet', 1, 1], ['sink', 1, 1], ['tv', 2, 1],
      ['plantbig', 1, 1], ['boxes', 1, 1]
    ];
    for (const s of specs){
      if (F3.FURN && !F3.FURN[s[0]]) continue;
      const key = s[0] + '|' + s[1] + '|' + s[2];
      if (F3_TEMPLATE_CACHE.has(key)) continue;
      try {
        const t = F3.furnitureMesh(s[0], s[1], s[2], { x: 0, y: 0 });
        t.updateMatrixWorld(true);
        F3_TEMPLATE_CACHE.set(key, { template: t });
      } catch (e){}
    }
  })();

  const NEWBAY_WORKBENCH=new Set(['weigh','sound','listen','mix','print','review','draft','dispatch','bind','map','brew','cook','meal','prep']);
  function* buildFurnitureSteps(plan, owned){
    const batch = new Batch();
    const used = new Map();
    let f3Count = 0, ownCount = 0, processed = 0;
    for (const o of plan.objs){
      if (!o || !o.kind) continue;
      if (o.broken || o.core || o.fixture || o.kind === 'elevator' || o.kind === 'stairs') continue;
      o.fragments=[];
      const w = Math.max(1, o.w || 1), h = Math.max(1, o.h || 1);
      let done = false;
      const streetModel=streetModels[o.kind],kind=o.kind==='planter'?'plantbig':o.kind;
      if(!o.showcase && !NEWBAY_WORKBENCH.has(o.bayKey) && !OWN_KINDS[kind] && (streetModel || F3.FURN[kind])){
        try {
          /* F3 家具按 kind+尺寸缓存模板，再用 InstancedMesh 批量画。
             使用本地 used 映射收集实例，允许跨帧分段让出主线程而不互相干扰。 */
          const key = o.kind + '|' + w + '|' + h;
          let rec = F3_TEMPLATE_CACHE.get(key);
          if (!rec){
            const template=streetModel?P3.propMesh(streetModel,w,h):F3.furnitureMesh(kind,w,h);
            template.updateMatrixWorld(true);
            rec = { template: template };
            F3_TEMPLATE_CACHE.set(key, rec);
          }
          const x=o.seatX??o.centerX??o.x+w/2,z=o.seatZ??o.centerZ??o.y+h/2;
          const model=rec.template.userData.bake.collider;
          F3.placeEmitter(o,model,x,z);
          window.CONTACT3?.room(plan).object(o,model,x,z,!!o.flip);
          let list = used.get(rec);
          if (!list){ list = []; used.set(rec, list); }
          list.push({o,x,z});
          f3Count++;
          done=true;
        } catch(e){ console.warn('家具模板生成失败',o.kind,e); }
      }
      if (!done){
        batch.collider=o;
        window.CONTACT3?.resetParts(o);
        try {
          buildOwnFurniture(o, batch); ownCount++;
          window.CONTACT3?.room(plan).object(o);
        } catch(e){ console.warn('家具生成失败',o.kind,e); }
        finally { batch.collider=null; }
      }
      if (++processed % 8 === 0) yield;
    }
    const group = new THREE.Group();
    group.name = 'ci3:furniture-group';
    if (ownCount){
      const own = finishBatch(batch, 'ci3:own-furniture', owned);
      group.add(own);
      yield;
    }
    let instMeshCount = 0, instStepT = nowMs();
    for (const [rec, items] of used){
      if (!items.length) continue;
      rec.template.updateMatrixWorld(true);
      rec.template.traverse(obj => {
        if (!obj.isMesh || !obj.geometry) return;
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        if (!mat) return;
        const im = new THREE.InstancedMesh(obj.geometry, mat, items.length);
        for (let i = 0; i < items.length; i++){
          const it = items[i];
          if(it.o.flip)_m4.makeRotationY(PI).setPosition(it.x,0,it.z);
          else _m4.makeTranslation(it.x,0,it.z);
          _m4.multiply(obj.matrixWorld);
          im.setMatrixAt(i, _m4);
          CITYPARTS.bind(it.o,im.instanceMatrix,i*16,i*16+16);
        }
        im.instanceMatrix.needsUpdate = true;
        im.castShadow=obj.castShadow;
        im.receiveShadow=obj.receiveShadow;
        im.frustumCulled = false;
        group.add(im);
        instMeshCount++;
      });
      if (nowMs() - instStepT >= 2.5){ yield; instStepT = nowMs(); }
    }
    group.userData.f3 = f3Count;
    group.userData.own = ownCount;
    group.userData.instanced = instMeshCount;
    return group;
  }

  // 临中庭一侧的玻璃展柜。面向店口建模，以便在不同朝向的店铺里拿到同一件货。
  function buildShowcase(o,b){
    const {ix,iy,name,side}=o.showcase, x=o.x+.5,z=o.y+.5;
    const gold=0xc99d5c,teak=0x693e2c,linen=0xfae6bf,ink=0x273439;
    const box=(u,v,y,w,d,h,c,m)=>b.box(c,ix?d:w,h,ix?w:d,x+u*iy+v*ix,y,z-u*ix+v*iy,m);
    const orb=(u,v,y,w,d,h,c)=>b.add(ensureGeo().ico,c,'gloss',x+u*iy+v*ix,y,z-u*ix+v*iy,
      0,0,0,ix?d:w,h,ix?w:d);
    box(0,-.02,.171,.966,.82,.334,teak);
    box(0,-.02,.345,.976,.835,.04,gold,'metal');
    box(0,-.382,1.018,.95,.074,1.345,ink);
    box(0,-.34,1.04,.848,.019,1.21,side>0?0x85543b:0x3e615e,'emit');
    box(0,-.025,1.698,.97,.86,.082,teak);
    box(0,.19,1.644,.84,.19,.02,0xffebbc,'emit');
    for(const i of [-1,1])box(i*.47,.367,1.02,.032,.042,1.34,gold,'metal');
    if(/服饰|运动装备|户外/.test(name)){
      const suit=side>0?0xc95536:0x568581;
      box(0,0,.398,.43,.41,.055,linen);
      box(0,0,.66,.044,.044,.5,gold,'metal');
      // 衣服沿颈、肩、腰和下摆收放。物品留在玻璃展柜碰撞范围内。
      const geo=ensureGeo(),rot=Math.atan2(ix,iy);
      geo.tunic??=FORM3.loft('y',[[.705,.189,.118],[.739,.19,.12],[.92,.137,.09],
        [1.118,.188,.125],[1.202,.196,.104],[1.255,.092,.078],[1.278,.078,.069]],12,.76);
      geo.sleeve??=FORM3.loft('y',[[.953,.069,.075,.265],[.987,.074,.082,.261],
        [1.156,.074,.09,.212],[1.21,.063,.066,.163]],9);
      const garment=(shape,turn,tint)=>b.add(shape,tint,'rough',x,0,z,0,turn,0,1,1,1,true);
      garment(geo.tunic,rot,suit);
      for(const i of [-1,1])garment(geo.sleeve,rot+(i<0?PI:0),suit);
      box(0,.121,1.125,.01,.011,.164,linen);
      orb(0,0,1.297,.066,.066,.103,linen);
      orb(0,0,1.439,.095,.1,.139,linen);
    }else if(/书局|数码|香氛|灯饰|家居/.test(name)){
      const chips=[0xd2b260,0x668aa5,0x80aa95,0xc85e44,0xf3deba];
      for(let row=0;row<3;row++){
        const y=.4+row*.4,books=name.includes('书局'),n=books?8:3;
        box(0,0,y,.88,.6,.032,linen);
        for(let i=0;i<n;i++){
          const h=.18+(i+row*3)%4*.042, u=((i+.5)/n-.5)*.86;
          box(u,.087,y+.018+h/2,.72/n,.157,h,chips[(i+row*2)%5]);
          box(u,.173,y+h-.042,.57/n,.011,.021,linen,'emit');
        }
      }
    }else if(/花房/.test(name)){
      for(let i=-1;i<=1;i++){
        const u=i*.24,y=i===0?1.42:1.12;
        box(u,0,.588,.192,.221,.437,linen,'gloss');
        box(u,0,(y+.8)*.5,.017,.019,y-.8,0x50834f);
        for(let k=0;k<5;k++){
          const phi=PI*.4*k;
          orb(u+.076*Math.cos(phi),.078*Math.sin(phi),y+.047*(k%2),.08,.077,.097,
            [0xf5ce75,0xf88a74,0xb87da4][i+1]);
        }
        orb(u,.02,y-.18,.113,.09,.055,0x50834f);
      }
    }else if(/咖啡|烘焙|餐厅|爆米花/.test(name)){
      for(let i=0;i<3;i++){
        const y=.427+.373*i;
        box(0,0,y,.844,.54,.044,linen);
        for(let k=-1;k<=1;k++)orb(k*.252,.03,y+.103,.117,.145,.09,
          [0xfbb954,0xbd6739,0xeaa16c][i]);
      }
    }else{
      for(let i=-1;i<=1;i++){
        const y=i===0?.99:.75,u=i*.266;
        box(u,0,(y+.37)/2,.222,.278,y-.37,0xdac6a3);
        box(u,0,y,.236,.291,.052,gold,'metal');
        orb(u,0,y+.149,.114,.095,.139,i?0x579688:0xd57664);
        box(u,.187,y-.065,.161,.024,.069,linen,'emit');
      }
    }
    box(0,.379,1.01,.903,.019,1.263,0xb4d2d0,'glass');
  }

  function buildOwnFurniture(o, batch){
    if(o.showcase)return buildShowcase(o,batch);
    const G = ensureGeo();
    const w = Math.max(1, o.w || 1), h = Math.max(1, o.h || 1);
    const wx = o.x + w / 2, wz = o.y + h / 2;
    const W = Math.max(0.7, w - 0.14), D = Math.max(0.6, h - 0.14);
    const kind = o.kind;
    const bx = (color, bw, bh, bd, ox, oy, oz, fin, ry) =>
      batch.add(G.box, color, fin || 'rough', wx + ox, oy + bh / 2, wz + oz,
        0, ry || 0, 0, bw, bh, bd);
    const cy = (color, rad, bh, ox, oy, oz, fin, seg) =>
      batch.add(seg === 6 ? G.cyl6 : G.cyl, color, fin || 'rough',
        wx + ox, oy + bh / 2, wz + oz, 0, 0, 0, rad, bh, rad);
    const pl = (color, pw, ph, ox, oy, oz, rx, ry, fin) =>
      batch.add(G.plane, color, fin || 'rough', wx + ox, oy, wz + oz,
        rx || 0, ry || 0, 0, pw, ph, 1);

    if(NEWBAY_WORKBENCH.has(o.bayKey))return NEWBAY.workbench(o,bx,cy);
    if(kind==='ivStand'){
      cy(0x516568,.28,.07,0,0,0);cy(0x9cb8bd,.028,1.85,0,.04,0);
      bx(0x80999f,.49,.04,.04,0,1.86,0);bx(0xbbe1e6,.23,.38,.13,.16,1.48,0);
      bx(0xf5fbec,.17,.14,.02,.16,1.59,.07);cy(0x58a6b7,.012,.83,.16,.65,0);
    }else if(kind==='fossilStand'){
      bx(0x425753,W,.64,D,0,0,0);bx(0xc39e6a,W,.09,D,0,.64,0);
      for(const x of [-.5,.5])cy(0x594538,.024,.43,x,.73,0);
      for(let i=-4;i<=4;i++){
        const y=1.22-i*i*.011;
        bx(0xedd8ad,.17,.12,.12,i*.16,y,0);
        if(Math.abs(i)<4)for(const sign of [-1,1])bx(0xe6cf9c,.064,.27,.08,i*.16,y-.18,sign*.15);
      }
      bx(0xf9e9c3,.33,.24,.36,.72,1.01,0);
    }else if(kind==='cinemaScreen'){
      bx(0x252735,W,2.5,.24,0,0,0);
      bx(0xfff6dc,W-.5,1.9,.045,0,.37,-.145);
      for(const sign of [-1,1])bx(0x802936,.21,2.52,.42,sign*(W/2-.11),0,0);
    }else if(kind==='cinemaBank'){
      const rise=.1+.12*(o.tier||0);
      bx(0x383346,W,rise,D,0,0,0);
      for(let i=0;i<w;i++){
        const x=i-(w-1)/2;
        bx(0x582b39,.76,.28,.65,x,rise,0);
        bx(0xc53f42,.76,.16,.62,x,rise+.28,.07);
        bx(0x982d3e,.77,.79,.18,x,rise+.21,-.3);
        for(const sign of [-1,1])bx(0x372d3a,.08,.48,.59,x+sign*.4,rise+.12,0);
      }
    }else if(kind==='displayCase'){
      bx(0x355056,W,.72,D,0,0,0);bx(0xf6dfae,W,.09,D,0,.72,0);
      for(const sign of [-1,1]){
        cy(0xbd753e,.2,.21,sign*.43,.81,0);
        cy(0x348481,.13,.19,sign*.43,1.02,0);
      }
    }else if (kind === 'rug'){
      const col = o.color || (o.seed % 3 === 0 ? 0x6a4a44 : o.seed % 3 === 1 ? 0x46586a : 0x6a5a3a);
      bx(col,W,.023,D,0,0,0);
      for(const sign of [-1,1]){
        bx(shade(col,.65),W-.043,.003,.037,0,.023,sign*(D/2-.052));
        bx(shade(col,.65),.037,.003,D-.14,sign*(W/2-.052),.023,0);
      }
    } else if (kind === 'parkingline'){
      const col = 0xd8c85a;
      if (w >= h){
        /* 沿长边画两条细线，而不是两块大方块 */
        pl(col, W * 0.94, 0.08, 0, 0.04, -D * 0.32, -PI / 2, 0, 'rough');
        pl(col, W * 0.94, 0.08, 0, 0.04, D * 0.32, -PI / 2, 0, 'rough');
        bx(col, 0.08, 0.012, D * 0.72, -W * 0.42, 0.041, 0);
      } else {
        pl(col, 0.08, D * 0.94, -W * 0.32, 0.04, 0, -PI / 2, 0, 'rough');
        pl(col, 0.08, D * 0.94, W * 0.32, 0.04, 0, -PI / 2, 0, 'rough');
        bx(col, W * 0.72, 0.012, 0.08, 0, 0.041, -D * 0.42);
      }
    } else if (kind === 'planter'){
      const pot = o.seed % 2 ? 0x8a5a3a : 0x6a6a68;
      cy(pot, W * 0.30, 0.48, 0, 0, 0, 'rough', 10);
      cy(shade(pot, 1.18), W * 0.32, 0.08, 0, 0.47, 0, 'rough', 10);
      cy(0x3a2a1a, W * 0.25, 0.04, 0, 0.50, 0, 'rough', 10);
      batch.add(G.ico, C.green, 'rough', wx, 0.75, wz, 0, 0, 0, W * 0.40, 0.50, W * 0.40);
      batch.add(G.ico, C.greenL, 'rough', wx + W * 0.18, 0.88, wz - W * 0.08,
        0.3, 0.5, 0.2, W * 0.25, 0.40, W * 0.25);
    } else if (kind === 'bench'){
      const col = C.wood;
      bx(col, W, 0.10, D * 0.7, 0, 0.40, 0);
      bx(shade(col, 0.8), W, 0.48, 0.08, 0, 0.48, -D * 0.30);
      bx(C.metalD, 0.08, 0.40, 0.08, -W * 0.38, 0, -D * 0.22, 'metal');
      bx(C.metalD, 0.08, 0.40, 0.08, W * 0.38, 0, -D * 0.22, 'metal');
      bx(C.metalD, 0.08, 0.40, 0.08, -W * 0.38, 0, D * 0.22, 'metal');
      bx(C.metalD, 0.08, 0.40, 0.08, W * 0.38, 0, D * 0.22, 'metal');
    } else if (kind === 'locker'){
      const n = w >= 2 ? 2 : 1;
      const lw = W / n;
      for (let i = 0; i < n; i++){
        const ox = -W / 2 + lw * (i + 0.5);
        bx(0x6a7480, lw * 0.96, 1.92, D * 0.85, ox, 0, 0, 'metal');
        bx(0x4a525c, lw * 0.82, 0.82, 0.03, ox, 0.98, D * 0.44, 'metal');
        bx(0x4a525c, lw * 0.82, 0.82, 0.03, ox, 0.10, D * 0.44, 'metal');
        bx(C.metalL, 0.04, 0.24, 0.04, ox + lw * 0.28, 0.62, D * 0.46, 'metal');
        for (let k = 0; k < 3; k++) bx(0x2e343a, lw * 0.56, 0.025, 0.01, ox, 1.55 + k * 0.065, D * 0.45);
      }
    } else if (kind === 'pallet'){
      for (let i = 0; i < 3; i++) bx(C.woodL, W, 0.06, D * 0.24, 0, 0.02 + i * 0.10, 0);
      for (let i = 0; i < 3; i++) bx(C.woodD, 0.10, 0.09, D, -W * 0.40 + i * W * 0.40, 0, 0);
    } else if (kind === 'tank'){
      cy(0x8a9298, W * 0.42, 1.35, 0, 0.18, 0, 'metal', 12);
      batch.add(G.ico, 0x9aa2a8, 'metal', wx, 1.53, wz, 0, 0, 0, W * 0.40, 0.20, W * 0.40);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.10, 0.22, 0.10, sx * W * 0.28, 0, sz * D * 0.28, 'metal');
      cy(C.metalD, 0.06, 1.2, W * 0.44, 0.25, 0, 'metal', 6);
      bx(C.rust, W * 0.82, 0.06, 0.06, 0, 0.55, D * 0.42, 'metal');
    } else if (kind === 'server'){
      bx(0x2a3038, W * 0.82, 1.92, D * 0.82, 0, 0, 0, 'metal');
      bx(0x141820, W * 0.70, 1.72, 0.03, 0, 0.08, D * 0.42, 'metal');
      for (let i = 0; i < 8; i++){
        bx(0x1e242c, W * 0.66, 0.10, 0.04, 0, 0.16 + i * 0.19, D * 0.44, 'metal');
        bx(i % 3 === 0 ? 0x59e0c0 : i % 3 === 1 ? 0x5fa8ff : 0xffb45e,
          W * 0.05, 0.03, 0.02, -W * 0.24, 0.20 + i * 0.19, D * 0.47, 'emit');
      }
      bx(0x3a4450, W * 0.86, 0.06, D * 0.86, 0, 1.94, 0, 'metal');
    } else if (kind === 'rack'){
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.07, 1.90, 0.07, sx * W * 0.40, 0, sz * D * 0.36, 'metal');
      for (let i = 0; i < 3; i++){
        bx(0x343c46, W * 0.82, 0.05, D * 0.72, 0, 0.32 + i * 0.50, 0, 'metal');
        bx(0x1c222a, W * 0.74, 0.28, D * 0.62, 0, 0.37 + i * 0.50, 0, 'metal');
        for (let k = 0; k < 4; k++)
          bx(k % 2 ? 0x59e0c0 : 0xffb45e, 0.03, 0.025, 0.02,
            -W * 0.28 + k * W * 0.18, 0.42 + i * 0.50, D * 0.33, 'emit');
      }
    } else if (kind === 'treadmill'){
      bx(0x2a2e34, W * 0.86, 0.18, D * 0.90, 0, 0, 0, 'metal');
      bx(0x101316, W * 0.62, 0.06, D * 0.72, 0, 0.18, 0, 'metal');
      for (const sx of [-1, 1]) bx(C.metal, 0.06, 0.06, D * 0.86, sx * W * 0.38, 0.18, 0, 'metal');
      bx(C.metalD, 0.06, 1.05, 0.06, -W * 0.34, 0.18, -D * 0.36, 'metal');
      bx(C.metalD, 0.06, 1.05, 0.06, W * 0.34, 0.18, -D * 0.36, 'metal');
      bx(0x1a1e22, W * 0.64, 0.30, 0.10, 0, 1.06, -D * 0.38, 'metal');
      bx(0x59e0c0, W * 0.50, 0.20, 0.02, 0, 1.11, -D * 0.43, 'emit');
    } else if (kind === 'weights'){
      bx(C.metalD, W * 0.90, 0.10, D * 0.30, 0, 0.02, -D * 0.30, 'metal');
      for (const sx of [-1, 1]) bx(C.metalD, 0.08, 1.0, 0.08, sx * W * 0.40, 0, -D * 0.30, 'metal');
      for (let i = 0; i < 3; i++){
        batch.add(G.cyl, 0x22262a, 'metal', wx - W * 0.28 + i * W * 0.28, 0.45, wz + D * 0.12,
          0, 0, PI / 2, 0.26, 0.12, 0.26);
        batch.add(G.cyl, 0x3a3e44, 'metal', wx - W * 0.28 + i * W * 0.28, 0.45, wz + D * 0.12,
          0, 0, PI / 2, 0.10, 0.16, 0.10);
      }
    } else if (kind === 'barstool'){
      cy(0x7a4a3a, W * 0.30, 0.08, 0, 0.68, 0, 'rough', 10);
      cy(C.metalD, 0.035, 0.68, 0, 0, 0, 'metal', 6);
      cy(C.metalD, W * 0.26, 0.05, 0, 0.01, 0, 'metal', 10);
      batch.add(G.cyl, C.metalD, 'metal', wx, 0.30, wz, 0, 0, 0, W * 0.24, 0.03, W * 0.24);
    } else if (kind === 'hoststand'){
      bx(C.woodD, W * 0.62, 1.02, D * 0.62, 0, 0, 0);
      bx(C.woodL, W * 0.72, 0.07, D * 0.72, 0, 1.02, 0);
      bx(0xd8d0c0, W * 0.36, 0.26, 0.03, 0, 0.78, D * 0.34);
      bx(C.gold, W * 0.20, 0.05, 0.03, 0, 1.10, D * 0.20, 'metal');
    } else if(kind==='workstation'){
      const f=o.front;
      bx(0xd5b18a,W,.045,.72,0,.72,0);
      for(const s of [-1,1]){
        bx(0x414f59,.052,.72,.61,s*(W/2-.07),0,0,'metal');
        bx(0x556d7c,.035,.24,.7,s*(W/2-.025),.765,0);
      }
      bx(0x465d6d,W,.34,.04,0,.765,-f*.34);
      // 显示器底座、窗口、键盘和鼠标。
      bx(0x303944,.25,.018,.17,0,.765,-f*.14);
      bx(0x303944,.05,.25,.05,0,.78,-f*.17);
      bx(0x172432,.59,.35,.04,0,.94,-f*.15);
      bx(0x294966,.55,.31,.008,0,.96,-f*.126);
      for(let i=0;i<5;i++)bx(i===0?0x79d8d2:0xa3c5dc,.31-i*.032,.012,.006,
        -.065,1.204-i*.044,-f*.12,'emit');
      bx(0x323a40,.39,.024,.14,0,.765,f*.17);
      bx(0x465868,.066,.033,.095,.29,.765,f*.17);
      if(w>1){
        bx(0x586775,.39,.65,.55,.58,.04,0,'metal');
        for(let i=0;i<3;i++)bx(0xbac6c8,.14,.025,.03,.58,.19+i*.2,f*.28,'metal');
        cy(0xe8ded1,.047,.105,-.55,.765,.08);
      }
    } else if(kind==='files'){
      bx(0x546474,W,.075,.46,0,0,0,'metal');
      bx(0x435869,W,1.79,.04,0,.075,-o.front*.2);
      for(const side of [-1,1])bx(0x718493,.035,1.79,.46,side*(W/2-.02),.075,0,'metal');
      for(let i=0;i<5;i++){
        const y=.075+i*.44;
        bx(0x98a7ad,W,.03,.46,0,y,0,'metal');
        if(i===4)break;
        for(let j=0;j<8;j++){
          const x=-.33+j*.09;
          bx([0x295575,0xa96545,0x396d72][(i+j+o.seed)%3],.082,.348,.31,x,y+.03,0);
          bx(0xe6deb8,.056,.093,.01,x,y+.226,o.front*.157);
        }
      }
    } else if (kind === 'meeting'){
      bx(C.woodL, W * 0.92, 0.08, D * 0.70, 0, 0.72, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.08, 0.72, 0.08, sx * W * 0.38, 0, sz * D * 0.26, 'metal');
      bx(0xd8d0c0, 0.26, 0.02, 0.20, -W * 0.18, 0.80, 0);
      bx(0xd8d0c0, 0.24, 0.02, 0.18, W * 0.15, 0.80, 0.04);
      cy(0xd8d0c0, 0.05, 0.08, 0, 0.80, -D * 0.20, 'rough', 8);
    } else if (kind === 'reception'){
      bx(C.woodD, W * 0.90, 0.98, D * 0.55, 0, 0, D * 0.12);
      bx(C.woodL, W * 0.96, 0.07, D * 0.62, 0, 0.98, D * 0.12);
      bx(0xb08a4a, W * 0.90, 0.05, 0.04, 0, 0.72, D * 0.42, 'metal');
      bx(0x1a1c20, W * 0.24, 0.30, 0.05, -W * 0.18, 1.05, D * 0.05);
      bx(0x59e0c0, W * 0.19, 0.23, 0.01, -W * 0.18, 1.08, D * 0.03, 'emit');
      bx(0xd8d0c0, W * 0.16, 0.02, 0.12, W * 0.20, 1.00, D * 0.10);
    } else if (kind === 'luggage'){
      bx(0x8a3a32, W * 0.58, 0.32, D * 0.42, 0, 0.06, 0, 'gloss');
      bx(0x6a2a24, W * 0.54, 0.04, D * 0.38, 0, 0.38, 0, 'gloss');
      bx(C.metalL, 0.05, 0.28, 0.04, -W * 0.16, 0.30, -D * 0.18, 'metal');
      bx(C.metalL, 0.05, 0.28, 0.04, W * 0.16, 0.30, -D * 0.18, 'metal');
      bx(C.metalL, W * 0.36, 0.04, 0.04, 0, 0.57, -D * 0.18, 'metal');
      for (const sx of [-1, 1]) bx(0x1a1c20, 0.07, 0.07, 0.07, sx * W * 0.20, 0, D * 0.14, 'metal');
    } else if (kind === 'minibar'){
      bx(C.woodD, W * 0.70, 0.92, D * 0.52, 0, 0, 0);
      bx(0x24303a, W * 0.58, 0.68, 0.03, 0, 0.10, D * 0.28, 'glass');
      for (let i = 0; i < 3; i++)
        cy(i === 0 ? 0x8a4a2a : i === 1 ? 0x4a6a3a : 0x5a7a9a, 0.035, 0.22,
          -W * 0.16 + i * W * 0.16, 0.18, D * 0.18, 'glass', 8);
      bx(0xb08a4a, 0.03, 0.12, 0.03, W * 0.24, 0.42, D * 0.30, 'metal');
    } else if (kind === 'car'){
      const body = 0x8a3a3a;
      bx(body, W * 0.88, 0.34, D * 0.82, 0, 0.18, 0, 'gloss');
      bx(body, W * 0.62, 0.30, D * 0.42, 0, 0.52, -D * 0.04, 'gloss');
      bx(0x1a2630, W * 0.56, 0.22, D * 0.40, 0, 0.56, -D * 0.04, 'glass');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]){
        batch.add(G.cyl, 0x141618, 'metal', wx + sx * W * 0.40, 0.17, wz + sz * D * 0.26,
          0, 0, PI / 2, 0.16, 0.10, 0.16);
      }
      bx(0xffe0a0, W * 0.12, 0.10, 0.04, -W * 0.30, 0.30, D * 0.42, 'emit');
      bx(0xffe0a0, W * 0.12, 0.10, 0.04, W * 0.30, 0.30, D * 0.42, 'emit');
      bx(0x9a2a2a, W * 0.12, 0.08, 0.04, -W * 0.30, 0.30, -D * 0.42, 'emit');
      bx(0x9a2a2a, W * 0.12, 0.08, 0.04, W * 0.30, 0.30, -D * 0.42, 'emit');
    } else if (kind === 'pipe'){
      const alongX = w >= h;
      const len = (alongX ? W : D) * 0.94;
      batch.add(G.cyl, 0x8a7a5a, 'metal',
        wx,.34,wz,alongX?0:PI/2,0,alongX?PI/2:0,.13,len,.13);
      for (const t of [-0.36, 0.36]){
        batch.add(G.cyl, 0x6a5a44, 'metal',
          wx + (alongX ? len * t : 0), 0.34, wz + (alongX ? 0 : len * t),
          alongX?0:PI/2,0,alongX?PI/2:0,.18,.10,.18);
        bx(C.metalD,alongX?.081:.23,.182,alongX?.23:.081,alongX?len*t:0,0,alongX?0:len*t,'metal');
      }
      bx(C.metalD, alongX ? len : 0.10, 0.10, alongX ? 0.10 : len, 0, 0, 0, 'metal');
    } else if (kind === 'crate'){
      bx(C.wood, W * 0.80, 0.78, D * 0.80, 0, 0, 0);
      bx(C.woodD, W * 0.84, 0.07, D * 0.84, 0, 0.72, 0);
      bx(C.woodD, W * 0.84, 0.07, D * 0.84, 0, 0.02, 0);
      bx(C.woodL, W * 0.84, 0.06, 0.06, 0, 0.36, D * 0.41);
      bx(C.woodL, 0.06, 0.06, D * 0.84, W * 0.41, 0.36, 0);
    } else if (kind === 'boxes'){
      bx(C.cardboard, W * 0.56, 0.36, D * 0.52, -W * 0.16, 0, D * 0.10);
      bx(shade(C.cardboard, 1.12), W * 0.48, 0.30, D * 0.44, W * 0.16, 0, -D * 0.12);
      bx(shade(C.cardboard, 0.86), W * 0.40, 0.24, D * 0.36, -W * 0.06, 0.36, 0.02);
      bx(0xa89060, W * 0.10, 0.02, D * 0.52, -W * 0.16, 0.37, D * 0.10);
      bx(0xa89060, W * 0.48, 0.02, 0.10, W * 0.16, 0.31, -D * 0.12);
    } else if (kind === 'shelf'){
      const shelves = 3;
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.06, 1.82, 0.06, sx * W * 0.44, 0, sz * D * 0.38, 'metal');
      for (let i = 0; i < shelves; i++){
        bx(C.woodL, W * 0.90, 0.05, D * 0.80, 0, 0.12 + i * 0.56, 0);
        for (let k = 0; k < 4; k++){
          if ((i + k) % 3 === 0) continue;
          bx([0x8a4a3a, 0x4a6a7a, 0x7a6a3a, 0x5a7a5a][(i + k) % 4],
            W * 0.16, 0.24, D * 0.42, -W * 0.32 + k * W * 0.21, 0.17 + i * 0.56, 0);
        }
      }
    } else if (kind === 'counter'){
      bx(C.woodD, W * 0.90, 0.88, D * 0.68, 0, 0, 0);
      bx(0xcfc8b8, W * 0.96, 0.07, D * 0.76, 0, 0.88, 0, 'gloss');
      bx(shade(C.woodD, 0.8), W * 0.82, 0.04, 0.02, 0, 0.55, D * 0.35);
      bx(C.metalL, W * 0.10, 0.035, 0.03, 0, 0.62, D * 0.36, 'metal');
      if (h >= 2) bx(C.woodD, W * 0.40, 0.88, D * 0.60, -W * 0.22, 0, -D * 0.36);
    } else if (kind === 'fridge'){
      bx(0xb8bcc0, W * 0.76, 1.88, D * 0.66, 0, 0, 0, 'gloss');
      bx(0x8a8e92, W * 0.70, 0.88, 0.03, 0, 0.94, D * 0.34, 'gloss');
      bx(0x8a8e92, W * 0.70, 0.82, 0.03, 0, 0.06, D * 0.34, 'gloss');
      bx(C.metalL, 0.03, 0.28, 0.04, W * 0.28, 1.12, D * 0.36, 'metal');
      bx(C.metalL, 0.03, 0.24, 0.04, W * 0.28, 0.36, D * 0.36, 'metal');
      bx(0x2a2e32, W * 0.50, 0.03, 0.02, 0, 0.84, D * 0.35);
    } else if (kind === 'freezer'){
      bx(0xc8ccd0, W * 0.82, 0.78, D * 0.72, 0, 0, 0, 'gloss');
      bx(0xa8acb0, W * 0.84, 0.07, D * 0.74, 0, 0.78, 0, 'gloss');
      bx(C.metalL, W * 0.34, 0.04, 0.05, 0, 0.86, D * 0.30, 'metal');
      bx(0x59e0c0, W * 0.10, 0.04, 0.02, -W * 0.28, 0.58, D * 0.37, 'emit');
    } else if (kind === 'tub'){
      bx(C.ceramic, W * 0.86, 0.54, D * 0.78, 0, 0, 0, 'gloss');
      bx(0x8a9898, W * 0.70, 0.38, D * 0.60, 0, 0.16, 0, 'gloss');
      bx(0x4a5a5a, W * 0.62, 0.30, D * 0.52, 0, 0.18, 0, 'gloss');
      cy(C.metalL, 0.03, 0.22, -W * 0.30, 0.54, -D * 0.24, 'metal', 6);
    } else if (kind === 'sink'){
      bx(C.woodD, W * 0.66, 0.76, D * 0.52, 0, 0, 0);
      bx(C.ceramic, W * 0.70, 0.10, D * 0.56, 0, 0.76, 0, 'gloss');
      bx(0x7a8a8a, W * 0.44, 0.07, D * 0.34, 0, 0.82, 0, 'gloss');
      cy(C.metalL, 0.025, 0.20, 0, 0.82, -D * 0.20, 'metal', 6);
      bx(C.glass, W * 0.58, 0.52, 0.03, 0, 1.15, -D * 0.26, 'glass');
    } else if (kind === 'tv'){
      bx(C.black, W * 0.60, 0.06, D * 0.40, 0, 0, 0);
      bx(C.metalD, 0.08, 0.28, 0.08, 0, 0.06, 0, 'metal');
      bx(0x14171c, W * 0.86, 0.46, 0.06, 0, 0.38, 0);
      bx(0x22303a, W * 0.78, 0.38, 0.02, 0, 0.42, D * 0.04);
      bx(0x59a8d8, W * 0.30, 0.04, 0.01, -W * 0.20, 0.58, D * 0.06, 'emit');
    } else if (kind === 'desk'){
      bx(C.woodL, W * 0.86, 0.06, D * 0.52, 0, 0.72, 0);
      bx(C.woodD, 0.06, 0.72, 0.06, -W * 0.36, 0, -D * 0.20, 'metal');
      bx(C.woodD, 0.06, 0.72, 0.06, W * 0.36, 0, -D * 0.20, 'metal');
      bx(C.woodD, 0.06, 0.72, 0.06, -W * 0.36, 0, D * 0.20, 'metal');
      bx(C.woodD, 0.06, 0.72, 0.06, W * 0.36, 0, D * 0.20, 'metal');
      bx(C.woodD, W * 0.30, 0.38, D * 0.36, W * 0.24, 0.10, 0);
      bx(0x1a1c20, W * 0.30, 0.22, 0.03, -W * 0.10, 0.86, -D * 0.04);
      bx(0x59a8d8, W * 0.25, 0.16, 0.01, -W * 0.10, 0.89, -D * 0.02, 'emit');
      bx(0xd8d0c0, 0.24, 0.02, 0.18, W * 0.05, 0.79, D * 0.10);
    } else if (kind === 'chair'){
      bx(C.wood, W * 0.42, 0.06, D * 0.42, 0, 0.40, 0);
      bx(C.woodD, W * 0.42, 0.42, 0.05, 0, 0.46, -D * 0.18);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.045, 0.40, 0.045, sx * W * 0.18, 0, sz * D * 0.18, 'metal');
    } else if (kind === 'table'){
      bx(C.woodL, W * 0.82, 0.07, D * 0.74, 0, 0.70, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.woodD, 0.07, 0.70, 0.07, sx * W * 0.33, 0, sz * D * 0.28, 'metal');
      bx(0xd8d0c0, 0.20, 0.02, 0.16, 0, 0.77, 0);
      cy(0xd8d0c0, 0.045, 0.09, 0.16, 0.77, 0.10, 'gloss', 8);
    } else if (kind === 'sofa'){
      bx(C.clothD, W * 0.86, 0.24, D * 0.72, 0, 0.10, 0);
      bx(C.cloth, W * 0.84, 0.32, D * 0.28, 0, 0.34, -D * 0.20);
      bx(C.cloth, W * 0.16, 0.42, D * 0.70, -W * 0.36, 0.22, 0);
      bx(C.cloth, W * 0.16, 0.42, D * 0.70, W * 0.36, 0.22, 0);
      for (let i = 0; i < 2; i++)
        bx(i ? C.clothR : C.cream, W * 0.32, 0.10, D * 0.42, -W * 0.18 + i * W * 0.34, 0.40, 0.02);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.woodD, 0.06, 0.10, 0.06, sx * W * 0.38, 0, sz * D * 0.28);
    } else if (kind === 'bed'){
      bx(C.woodD, W * 0.88, 0.26, D * 0.88, 0, 0, 0);
      bx(C.cream, W * 0.82, 0.24, D * 0.82, 0, 0.26, 0.02);
      bx(C.clothR, W * 0.62, 0.08, D * 0.78, W * 0.10, 0.48, 0.02);
      bx(C.white, W * 0.30, 0.14, D * 0.32, -W * 0.26, 0.50, D * 0.18);
      bx(C.cream, W * 0.30, 0.13, D * 0.30, -W * 0.26, 0.50, -D * 0.20);
      bx(C.wood, W * 0.92, 0.70, 0.12, 0, 0.20, -D * 0.46);
      bx(C.woodL, W * 0.92, 0.06, 0.16, 0, 0.92, -D * 0.46);
    } else if (kind === 'wardrobe'){
      bx(C.woodD, W * 0.78, 2.02, D * 0.58, 0, 0, 0);
      bx(C.wood, W * 0.36, 1.86, 0.04, -W * 0.19, 0.08, D * 0.30);
      bx(C.wood, W * 0.36, 1.86, 0.04, W * 0.19, 0.08, D * 0.30);
      bx(C.metalL, 0.03, 0.22, 0.03, -W * 0.03, 0.92, D * 0.33, 'metal');
      bx(C.metalL, 0.03, 0.22, 0.03, W * 0.03, 0.92, D * 0.33, 'metal');
      bx(C.woodL, W * 0.82, 0.06, D * 0.62, 0, 2.02, 0);
    } else if (kind === 'whiteboard'){
      bx(C.metalL, W * 0.90, 0.78, 0.05, 0, 0.82, 0, 'gloss');
      bx(0xe8e8e0, W * 0.84, 0.70, 0.02, 0, 0.86, 0.035, 'gloss');
      bx(C.metalD, W * 0.90, 0.04, 0.10, 0, 0.80, 0.03, 'metal');
      bx(0x9a342e, 0.10, 0.03, 0.03, -W * 0.18, 0.815, 0.08);
      bx(0x3f5a7a, 0.10, 0.03, 0.03, -W * 0.04, 0.815, 0.08);
    } else if (kind === 'telescope'){
      for (let i = 0; i < 3; i++){
        const a = i * PI * 2 / 3;
        batch.add(G.cyl, C.metalD, 'metal', wx + Math.cos(a) * W * 0.22, 0.35,
          wz + Math.sin(a) * W * 0.22, Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25,
          0.035, 0.75, 0.035);
      }
      batch.add(G.cyl, 0x6a7a8a, 'gloss', wx, 0.92, wz, PI / 2.6, 0, 0.2, 0.28, 1.15, 0.28);
      bx(C.metalD, 0.08, 0.30, 0.08, 0, 0.66, 0, 'metal');
    } else {
      /* 未知 kind 的兜底：矮柜 + 台面，不能抛错。 */
      bx(C.woodD, W * 0.78, 0.72, D * 0.70, 0, 0, 0);
      bx(C.woodL, W * 0.84, 0.06, D * 0.76, 0, 0.72, 0);
      bx(shade(C.woodL, 0.8), W * 0.34, 0.05, 0.02, 0, 0.48, D * 0.36);
    }
  }

  /* =========================================================
     无缝电梯：轿厢 / 双开门 / 楼层数码牌
     ---------------------------------------------------------
     rig.group 放在 plan.elevator 的世界格中心，y 基准 0；
     主控在门关后调用 setCarY(level*3.2) + setLevel(n)，再开门。
     不弹加载层、不黑幕。
     ========================================================= */
  const SEG7 = {
    '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
    '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd',
    '-': 'g', ' ': ''
  };

  function drawSevenSeg(g, str, x0, y0, dw, dh, color){
    const t = Math.max(2, Math.round(dw * 0.16));
    const gap = Math.max(2, Math.round(dw * 0.10));
    const chars = String(str);
    for (let ci = 0; ci < chars.length; ci++){
      const ox = x0 + ci * (dw + gap);
      const seg = {
        a: [ox + t, y0, dw - 2 * t, t],
        b: [ox + dw - t, y0 + t, t, dh / 2 - t - gap / 2],
        c: [ox + dw - t, y0 + dh / 2 + gap / 2, t, dh / 2 - t - gap / 2],
        d: [ox + t, y0 + dh - t, dw - 2 * t, t],
        e: [ox, y0 + dh / 2 + gap / 2, t, dh / 2 - t - gap / 2],
        f: [ox, y0 + t, t, dh / 2 - t - gap / 2],
        g: [ox + t, y0 + dh / 2 - t / 2, dw - 2 * t, t]
      };
      const ch = chars[ci];
      if (ch === '1'){
        /* 1 画成一根通高竖条，小尺寸下不会被误读成两个点 */
        g.fillStyle = color;
        g.fillRect(ox + dw - t, y0 + t, t, dh - 2 * t);
        continue;
      }
      const on = SEG7[ch] || '';
      for (const k in seg){
        if (on.indexOf(k) < 0) continue;
        g.fillStyle = color;
        const s = seg[k];
        g.fillRect(s[0], s[1], s[2], s[3]);
      }
    }
  }

  api.buildElevatorRig = function(scene, building, plan){
    if (!plan || !plan.elevator) plan = FloorPlans.generate(building, 0);
    if(!plan.elevator)return null;
    ensureMats();
    const e = plan.elevator;
    const owned = { geos: [], texs: [], mats: [] };
    const group = new THREE.Group();
    group.name = 'ci3:elevator';
    group.position.set(e.x, 0, e.y);

    const shape=plan.lift||LANDING3.lift(e);
    const {half,deep,wall,gap,inner}=shape,carH=2.45,carW=2*half,carD=2*deep;
    const frontZ=deep,doorZ=shape.door-shape.z;
    const batch=new Batch(),G=ensureGeo();
    // 地坎与室内地坪齐平，避免走进轿厢时脚底陷入踢脚板。
    batch.box(0x4e5757,carW,.067,carD,0,-.018,0,'metal');
    batch.box(0x917d64,inner*2-.024,.006,carD-.112,0,.017,-.005,'rough');
    batch.box(0x2e3739,carW,.058,carD,0,carH-.029,0,'metal');
    batch.box(0x6b7477,carW,carH,wall,0,carH/2,-deep+wall/2,'metal');
    for(const sign of [-1,1]){
      const x=sign*(half-wall*.5);
      batch.box(0x7c8586,wall,carH,carD,x,carH/2,0,'metal');
      batch.box(0x354445,.016,.111,carD-wall,sign*(inner-.008),.068,0,'metal');
      batch.box(0x4a5457,half-gap,carH,.105,sign*(half+gap)*.5,carH/2,deep,'metal');
      batch.box(0xd6b880,.016,2.258,.012,sign*(gap+.013),1.14,deep+.055,'metal');
      batch.add(G.cyl,0xbda16d,'metal',sign*(inner-.046),.914,0,PI/2,0,0,.024,carD-.24,.024);
      for(const k of [-1,0,1]){
        batch.box(0x515958,.008,2.3,.011,sign*inner,1.224,k*deep*.59,'metal');
      }
      batch.box(0xfff1d6,.031,2.038,.016,sign*(inner-.028),1.252,-deep+wall+.009,'emit');
    }
    const rear=-deep+wall;
    batch.box(0x354445,2*inner,.112,.014,0,.068,rear+.007,'metal');
    batch.add(G.cyl,0xbda16d,'metal',0,.914,rear+.051,0,0,PI/2,.024,carW-.246,.024);
    for(const k of [-1,0,1])batch.box(0x4b5252,.009,2.28,.009,k*inner*.61,1.231,rear+.004,'metal');
    batch.box(0xffefd9,inner*1.37,.04,deep*1.22,0,carH-.067,0,'emit');
    batch.box(0x303a3e,carW,.191,.114,0,2.355,frontZ,'metal');
    batch.box(0x95876d,gap*2,.022,.147,0,.012,frontZ,'metal');
    for(const k of [-1,1])batch.box(0x4b4c48,gap*2,.004,.011,0,.025,frontZ+k*.039,'rough');
    // 呼梯键、轿内选层板与低位地灯。
    const buttonX=(half+gap)*.5;
    batch.box(0x1b292d,.092,.272,.024,buttonX,.879,frontZ+.063,'metal');
    for(const dy of [-1,1])batch.box(0xffce83,.047,.045,.012,buttonX,.879+dy*.05,frontZ+.079,'emit');
    batch.box(0x263236,.017,.522,.139,inner-.008,1.158,deep*.55,'metal');
    for(let i=0;i<5;i++)for(const k of [-1,1])
      batch.box(0xe1d3ab,.008,.032,.032,inner-.019,1.01+.068*i,deep*.55+k*.031,'emit');
    batch.box(0x7cd9bb,2*gap,.006,.024,0,.018,frontZ+.118,'emit');
    const carBody=finishBatch(batch,'ci3:elevator-body',owned);
    group.add(carBody);
    // 电梯沿用楼层井道灯，打开厅门无需重新编译全场材质。

    const doorMat=new THREE.MeshStandardMaterial({color:0x959d9e,roughness:.36,metalness:.59});
    window.SURFACE3?.apply(doorMat,'metal',true);
    const seamMat=new THREE.MeshBasicMaterial({color:0x4b4841});
    owned.mats.push(doorMat,seamMat);
    const doorGeo=new THREE.BoxGeometry(1,1,1);
    owned.geos.push(doorGeo);
    const doorL=new THREE.Mesh(doorGeo,doorMat);
    const doorR=new THREE.Mesh(doorGeo,doorMat);
    for(const [i,leaf] of [doorL,doorR].entries()){
      leaf.scale.set(gap,2.24,.044);
      leaf.position.set((i*2-1)*gap/2,1.143,doorZ);
      leaf.name=i?'ci3:lift-right':'ci3:lift-left';
      const seam=new THREE.Mesh(doorGeo,seamMat);
      seam.scale.set(.013,1,1.07);seam.position.x=i?-.492:.492;
      leaf.add(seam);
      group.add(leaf);
    }

    /* 楼层数码牌：canvas 7 段数字 */
    const cv = makeCanvas(128, 40);
    const cx2 = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    const indMat = new THREE.MeshBasicMaterial({ map: tex, transparent: false, toneMapped: false });
    const indGeo = new THREE.PlaneGeometry(.514,.162);
    const indicator = new THREE.Mesh(indGeo, indMat);
    indicator.position.set(0,2.354,frontZ+.062);
    indicator.renderOrder = 6;
    group.add(indicator);
    const innerDisplay=indicator.clone();
    innerDisplay.position.set(0,1.53,rear+.01);
    group.add(innerDisplay);

    let level = 0;
    function paintLevel(){
      cx2.clearRect(0, 0, 128, 40);
      cx2.fillStyle = '#0b0d10';
      cx2.fillRect(0, 0, 128, 40);
      cx2.strokeStyle = '#3a3020';
      cx2.lineWidth = 2;
      cx2.strokeRect(1, 1, 126, 38);
      const txt = String(Math.max(1, Math.min(99, Math.round(level)+1)));
      if(building.newBay){
        cx2.fillStyle='#ffb45e';cx2.font='bold 30px sans-serif';
        cx2.fillText(building.floors[level]?.label||'',24,31);
      }else drawSevenSeg(cx2, txt, txt.length > 1 ? 12 : 32, 6, 32, 28, '#ffb45e');
      /* 方向小三角 */
      cx2.fillStyle = '#59e0c0';
      cx2.beginPath();
      cx2.moveTo(105, 13); cx2.lineTo(113, 13); cx2.lineTo(109, 6);
      cx2.closePath(); cx2.fill();
      cx2.fillStyle = '#7a5a3a';
      cx2.beginPath();
      cx2.moveTo(105, 27); cx2.lineTo(113, 27); cx2.lineTo(109, 34);
      cx2.closePath(); cx2.fill();
      tex.needsUpdate = true;
    }
    paintLevel();

    let doorTarget = 0, doorK = 0;
    function applyDoor(){
      const p=LANDING3.panels(shape,doorK);
      doorL.scale.x=doorR.scale.x=p.width;
      doorL.position.x=-p.center;doorR.position.x=p.center;
      doorL.visible=doorR.visible=doorK<1;
    }
    applyDoor();

    let t = 0, disposed = false;
    const rig = {
      group: group,
      car: carBody,
      doors: [doorL, doorR],
      indicator: indicator,
      setDoor: function(v, snap){
        doorTarget = clamp(num(v, 0), 0, 1);
        if (snap){ doorK = doorTarget; applyDoor(); }
      },
      setCarY: function(y){
        group.position.y = num(y, 0);
      },
      setLevel: function(n){
        level = num(n, 0);
        rig.level = level;
        paintLevel();
      },
      update: function(dt){
        if (disposed) return;
        t += dt || 0.016;
        doorK += (doorTarget - doorK) * Math.min(1, (dt || 0.016) * 8.5);
        if (Math.abs(doorTarget - doorK) < 0.001) doorK = doorTarget;
        applyDoor();
        /* 顶灯轻呼吸 + 门缝/数码牌不闪 */
        carBody.userData.flicker = 0.98 + 0.02 * Math.sin(t * 4.2);
      },
      getDoor: function(){ return doorK; },
      dispose: function(){
        if (disposed) return;
        disposed = true;
        if (group.parent) group.parent.remove(group);
        for (const tex2 of owned.texs) try { tex2.dispose(); } catch (e){}
        for (const mat of owned.mats) try { mat.dispose(); } catch (e){}
        for (const geo of owned.geos) try { geo.dispose(); } catch (e){}
        try { tex.dispose(); } catch (e){}
        try { indMat.dispose(); } catch (e){}
        try { indGeo.dispose(); } catch (e){}
      }
    };
    rig.level = level;
    STATS.elevators++;
    if (scene && scene.add) scene.add(group);
    return rig;
  };

  /* =========================================================
     stats / 暴露
     ========================================================= */
  api.stats = function(){
    return {
      plans: FloorPlans.count,
      builds: STATS.builds,
      lastBuildMs: Math.round(STATS.lastBuildMs * 100) / 100,
      maxBuildMs: Math.round(STATS.maxBuildMs * 100) / 100,
      avgBuildMs: STATS.builds ? Math.round(STATS.totalBuildMs / STATS.builds * 100) / 100 : 0,
      objects: STATS.objects,
      meshes: STATS.meshes,
      tris: STATS.tris,
      elevators: STATS.elevators,
      lastKinds: STATS.lastKinds,
      programs: Object.keys(PROGRAMS)
    };
  };

  return api;
})();

window.CI3 = CI3;
