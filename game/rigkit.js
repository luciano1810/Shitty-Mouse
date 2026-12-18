/* =========================================================
   rigkit —— 角色绑骨/烘焙小工具（老鼠、猫、人共用）
   ---------------------------------------------------------
   从 actors3d.js 抽出的公共部分：几何缓存、按颜色烘焙、材质、阴影、
   摆姿态用的缓动。各 rig 文件直接用 RIG.xxx，不要在别处再抄一份。

   约定：1 单位 = 1 格 = 40px；模型默认面朝 +Z；脚底 y = 0。
   ========================================================= */
const RIG = (function(){

  const V3 = THREE.Vector3;
  const Q4 = THREE.Quaternion;
  const M4 = THREE.Matrix4;
  const TAU3 = Math.PI * 2;

  /* ---------------- 小工具 ---------------- */

  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function num(v, d){ return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function hexOf(c, fallback){
    if (c === undefined || c === null || c === '') return fallback;
    return c;
  }
  function colorOf(c, fallback){
    try { return new THREE.Color(hexOf(c, fallback)).convertSRGBToLinear(); }
    catch (e){ return new THREE.Color(fallback).convertSRGBToLinear(); }
  }

  /* 几何缓存：同名同尺寸只建一次，烘焙时再克隆 */
  const geoCache = Object.create(null);
  function cachedGeo(key, make){
    const g = geoCache[key];
    if (g) return g;
    const made = make();
    geoCache[key] = made;
    return made;
  }
  function boxG(w, h, d){
    return cachedGeo('b' + w + ',' + h + ',' + d, () =>
      Math.min(w,h,d)>=.032 && Math.max(w,h,d)>.08
        ? FORM3.bevel(w,h,d,Math.min(.038,Math.min(w,h,d)*.28)) : new THREE.BoxGeometry(w,h,d));
  }
  function sphG(r, sw, sh){
    sw = sw ? Math.max(5, Math.min(sw, 14)) : (r < .03 ? 8 : 12);
    sh = sh ? Math.max(4, Math.min(sh, 10)) : (r < .03 ? 6 : 8);
    return cachedGeo('s' + r + ',' + sw + ',' + sh, () => new THREE.SphereGeometry(r, sw, sh));
  }
  function sphCapG(r, sw, sh, theta){
    sw = sw ? Math.max(6, Math.min(sw, 14)) : 12;
    sh = sh ? Math.max(4, Math.min(sh, 8)) : 8;
    return cachedGeo('sc' + r + ',' + sw + ',' + sh + ',' + theta,
      () => new THREE.SphereGeometry(r, sw, sh, 0, Math.PI * 2, 0, theta));
  }
  function cylG(rt, rb, h, seg){
    seg = seg ? Math.max(6, Math.min(seg, 14)) : (Math.max(rt, rb) < .05 ? 8 : 12);
    return cachedGeo('c' + rt + ',' + rb + ',' + h + ',' + seg,
      () => new THREE.CylinderGeometry(rt, rb, h, seg));
  }
  function coneG(r, h, seg){
    seg = seg ? Math.max(6, Math.min(seg, 14)) : (r < .05 ? 8 : 12);
    return cachedGeo('k' + r + ',' + h + ',' + seg, () => new THREE.ConeGeometry(r, h, seg));
  }
  function torusG(r, tube, rs, ts){
    return cachedGeo('t' + r + ',' + tube + ',' + rs + ',' + ts,
      () => new THREE.TorusGeometry(r, tube, rs, ts));
  }

  // 躯干的纵向截面从臀部排列至颈根。只在建模时细分，保留原始截面的最大宽度。
  // 两侧的肌肉沿肩胛与后髋隆起，脊椎两旁各有一条浅沟，腹线在腰后收紧。
  function trunk(rows,sides,power,paint,definition=1){
    const sections=[];
    for(let i=0;i<rows.length-1;i++){
      const a=rows[i],b=rows[i+1],prev=rows[Math.max(0,i-1)],next=rows[Math.min(rows.length-1,i+2)];
      sections.push(a,a.map((v,k)=>{
        const middle=(v+b[k])*.5;
        return k===0?middle:clamp(middle+(v+b[k]-prev[k]-next[k])/16,Math.min(v,b[k]),Math.max(v,b[k]));
      }));
    }
    sections.push(rows[rows.length-1]);
    const g=FORM3.loft('z',sections,sides,power,(i,x,y,j)=>paint(i*.5,x,y,j));
    const {position:p,color:c}=g.attributes;
    const halfWidth=Math.max(...rows.map(row=>row[1]));
    const bell=(v,w)=>Math.exp(-((v/w)**2));
    for(let i=0;i<sections.length;i++){
      const [z,rx,ry,,cy]=sections[i];
      const t=(z-rows[0][0])/(rows[rows.length-1][0]-rows[0][0]);
      const k=definition*.56*clamp(Math.min(t,1-t)*10,0,1);
      if(k===0)continue;
      for(let j=0;j<sides;j++){
        const v=i*sides+j,x=p.getX(v),a=Math.abs(x)/rx,b=(p.getY(v)-cy)/ry;
        const hip=bell(t-.235+.057*b,.146),shoulder=bell(t-.795+.085*b,.104);
        const loin=bell(t-.47,.19),back=Math.max(0,b);
        const fold=bell(a-.29,.17)*back,side=bell(b-.11,.61);
        const wide=(.058*hip+.065*shoulder-.035*loin)*side;
        const rise=.042*loin*Math.max(0,-b)+(.041*hip+.038*shoulder)*back-.029*fold;
        p.setXYZ(v,x*Math.min(halfWidth/rx,1+k*wide),p.getY(v)+k*ry*rise,z);
        const light=1+k*(.56*wide-.077*fold-.092*bell(t-.91,.065)*side);
        c.setXYZ(v,c.getX(v)*light,c.getY(v)*light,c.getZ(v)*light);
      }
    }
    g.computeVertexNormals();
    return FORM3.spherize ? FORM3.spherize(g,.22,.03) : g;
  }

  const _apE = new THREE.Euler(0, 0, 0, 'XYZ'), _apQ = new Q4(), _apP = new V3(), _apS = new V3();
  /* 往烘焙列表里塞一块几何：位置 / 欧拉角 / 缩放 */
  function addPart(list, geo, color, x, y, z, rx, ry, rz, sx, sy, sz){
    _apE.set(rx || 0, ry || 0, rz || 0, 'XYZ');
    _apQ.setFromEuler(_apE);
    _apP.set(x || 0, y || 0, z || 0);
    _apS.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz);
    const m = new M4().compose(_apP, _apQ, _apS);
    list.push({ g: geo, c: color, m });
  }

  /* 两点之间一根锥形管（尾巴 / 拖把杆 / 关节） */
  function addSeg(list, p0, p1, r0, r1, color, seg){
    const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
    const len = Math.hypot(dx, dy, dz) || 0.0001;
    _apP.set(0, 1, 0);
    _apS.set(dx / len, dy / len, dz / len);
    _apQ.setFromUnitVectors(_apP, _apS);
    _apP.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
    _apS.set(1, 1, 1);
    const m = new M4().compose(_apP, _apQ, _apS);
    list.push({ g: cylG(r1, r0, len, seg || 6), c: color, m });
  }

  const _bakeNm = new THREE.Matrix3();
  /* 把许多块几何烘成一块：带顶点色，一个材质画完 */
  function bake(parts){
    // 保留索引和顶点色渐变，按传入次序写入，便于关联关节。
    let vertices=0,indices=0,hasFinish=false;
    for(let pi=0;pi<parts.length;pi++){
      const part=parts[pi],g=part.g;
      vertices+=g.attributes.position.count;
      indices+=g.index?g.index.count:g.attributes.position.count;
      if(part.finish!=null)hasFinish=true;
    }
    const pos=new Float32Array(vertices*3),nor=new Float32Array(vertices*3);
    const col=new Float32Array(vertices*3);
    const finishes=hasFinish?new Float32Array(vertices*2):null;
    const index=vertices>=65535?new Uint32Array(indices):new Uint16Array(indices);
    let base=0,at=0;
    for(let pi=0;pi<parts.length;pi++){
      const part=parts[pi],geo=part.g,attrs=geo.attributes;
      const pa=attrs.position,na=attrs.normal,ca=attrs.color;
      const pCount=pa.count,pArr=pa.array,nArr=na?na.array:null,cArr=ca?ca.array:null;
      const cStride=ca?ca.itemSize:0;
      const c=colorOf(part.c,'#808080'),cr=c.r,cg=c.g,cb=c.b;
      if(finishes){
        const id=part.finish??SURFACE3.codes.matte;
        for(let i=base,end=base+pCount;i<end;i++)finishes[i*2]=id;
      }
      const pm=part.m;
      if(pm){
        const e=pm.elements;
        const m0=e[0],m1=e[1],m2=e[2],m4=e[4],m5=e[5],m6=e[6],m8=e[8],m9=e[9],m10=e[10],m12=e[12],m13=e[13],m14=e[14];
        _bakeNm.getNormalMatrix(pm);
        const ne=_bakeNm.elements;
        const n0=ne[0],n1=ne[1],n2=ne[2],n3=ne[3],n4=ne[4],n5=ne[5],n6=ne[6],n7=ne[7],n8=ne[8];
        for(let i=0,j=0,k=base*3;i<pCount;i++,j+=3,k+=3){
          const px=pArr[j],py=pArr[j+1],pz=pArr[j+2];
          pos[k]=m0*px+m4*py+m8*pz+m12;
          pos[k+1]=m1*px+m5*py+m9*pz+m13;
          pos[k+2]=m2*px+m6*py+m10*pz+m14;
          if(nArr){
            const nx=nArr[j],ny=nArr[j+1],nz=nArr[j+2];
            let rx=n0*nx+n3*ny+n6*nz,ry=n1*nx+n4*ny+n7*nz,rz=n2*nx+n5*ny+n8*nz;
            const rl=1/(Math.sqrt(rx*rx+ry*ry+rz*rz)||1);
            nor[k]=rx*rl;nor[k+1]=ry*rl;nor[k+2]=rz*rl;
          }else nor[k+1]=1;
          if(cArr){
            const ci=i*cStride;
            col[k]=cr*cArr[ci];col[k+1]=cg*cArr[ci+1];col[k+2]=cb*cArr[ci+2];
          }else{
            col[k]=cr;col[k+1]=cg;col[k+2]=cb;
          }
        }
      }else{
        for(let i=0,j=0,k=base*3;i<pCount;i++,j+=3,k+=3){
          pos[k]=pArr[j];pos[k+1]=pArr[j+1];pos[k+2]=pArr[j+2];
          if(nArr){nor[k]=nArr[j];nor[k+1]=nArr[j+1];nor[k+2]=nArr[j+2];}
          else nor[k+1]=1;
          if(cArr){
            const ci=i*cStride;
            col[k]=cr*cArr[ci];col[k+1]=cg*cArr[ci+1];col[k+2]=cb*cArr[ci+2];
          }else{
            col[k]=cr;col[k+1]=cg;col[k+2]=cb;
          }
        }
      }
      if(geo.index){
        const iArr=geo.index.array,iLen=geo.index.count;
        for(let i=0;i<iLen;i++)index[at++]=base+iArr[i];
      }else{
        for(let i=0;i<pCount;i++)index[at++]=base+i;
      }
      base+=pCount;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
    g.setAttribute('color',new THREE.BufferAttribute(col,3));
    if(finishes)g.setAttribute('uv',new THREE.BufferAttribute(finishes,2));
    g.setIndex(new THREE.BufferAttribute(index,1));
    g.computeBoundingSphere();
    return g;
  }

  function meshOf(parts, mat){
    const m = new THREE.Mesh(bake(parts), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  // 每组的局部顶点随一个原有关节刚性运动。关节仍控制表情、手持物等子节点。
  function skinOf(segments, mat){
    const geo = bake(segments.flatMap(s => s.parts));
    const count = geo.attributes.position.count;
    const indices = new Uint16Array(count * 4);
    const weights = new Uint8Array(count * 4);
    let v = 0;
    const bones = segments.map(({ joint, parts }, i) => {
      const bone = new THREE.Bone();
      joint.add(bone);
      for (const { g } of parts){
        const end = v + g.attributes.position.count;
        for (; v < end; v++){
          indices[v * 4] = i;
          weights[v * 4] = 255;
        }
      }
      return bone;
    });
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
    // 旧版 Three 用静态包围球做裁剪。覆盖站立、俯身和摆臂，不用局部原点的烘焙边界。
    geo.boundingSphere = new THREE.Sphere(new V3(0, .86, 0), 1.6);
    geo.boundingBox = new THREE.Box3(new V3(-.52, -.06, -.45), new V3(.52, 2.02, .45));
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = 'human:body';
    mesh.castShadow = mesh.receiveShadow = true;
    // 顶点已在对应关节局部空间，无需再从绑定姿态反变换一次。
    mesh.bind(new THREE.Skeleton(bones, bones.map(() => new M4())), new M4());
    return mesh;
  }

  /* ---------------- 共享材质 ---------------- */

  const MATS = Object.create(null);

  function matFur(){
    if (!MATS.fur){
      MATS.fur = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94,metalness:0});
      window.SURFACE3?.apply(MATS.fur,'fur',true);
      MATS.fur.__keep=true;
    }
    return MATS.fur;
  }
  function matBody(){
    if (!MATS.body){
      MATS.body = new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: .88, metalness: .02, flatShading: false
      });
      window.SURFACE3?.apply(MATS.body,'matte',true);
      MATS.body.__keep = true;
    }
    return MATS.body;
  }
  function matSkin(){
    if (!MATS.skin){
      MATS.skin=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:0});
      window.SURFACE3?.apply(MATS.skin,'skin',true);
      MATS.skin.__keep=true;
    }
    return MATS.skin;
  }
  function matCloth(){
    if (!MATS.cloth){
      MATS.cloth = new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: .94, metalness: 0, flatShading: false
      });
      window.SURFACE3?.apply(MATS.cloth,'cloth',true);
      MATS.cloth.__keep = true;
    }
    return MATS.cloth;
  }
  function matMetal(){
    if (!MATS.metal){
      MATS.metal = new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: .44, metalness: .52, flatShading: false
      });
      window.SURFACE3?.apply(MATS.metal,'metal',true);
      MATS.metal.__keep = true;
    }
    return MATS.metal;
  }
  function matGloss(){
    if (!MATS.gloss){
      MATS.gloss = new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: .22, metalness: .5, flatShading: false
      });
      window.SURFACE3?.apply(MATS.gloss,'gloss',true);
      MATS.gloss.__keep = true;
    }
    return MATS.gloss;
  }
  // 角膜和湿润的鼻尖反射周围光线，保持非金属的暗部和虹膜本色。
  function matCornea(){
    if(!MATS.cornea){
      MATS.cornea=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.135,metalness:0});
      window.SURFACE3?.apply(MATS.cornea,'eye',true);
      MATS.cornea.__keep=true;
    }
    return MATS.cornea;
  }
  function matGlow(){
    if (!MATS.glow){
      MATS.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
      MATS.glow.__keep = true;
    }
    return MATS.glow;
  }
  function matSteam(){
    if (!MATS.steam){
      MATS.steam = new THREE.MeshBasicMaterial({
        color: 0xd8d2c4, transparent: true, opacity: .16, depthWrite: false
      });
      MATS.steam.__keep = true;
    }
    return MATS.steam;
  }

  /* 实体销毁：只销毁自己的几何与精灵材质，共享材质留着 */
  function disposeModel(group){
    disposeObject(group);
    if (group.parent) group.parent.remove(group);
  }

  function makeModel(group, update, extra){
    const mdl = { group, update: update || function(){}, dispose(){ disposeModel(group); } };
    if (extra) for (const k in extra) mdl[k] = extra[k];
    return mdl;
  }

  /* 颜色乘系数：给同一块布料做明暗 */
  function shadeHex(hex, k){
    try {
      const c = new THREE.Color(hex);
      c.multiplyScalar(k);
      return '#' + c.getHexString();
    } catch (e){ return hex; }
  }

  /* ---------------- 动作层公用小工具 ---------------- */

  /* 帧率无关的指数趋近：把 cur 拉向 target，rate 越大越快 */
  function damp(cur, target, rate, dt){
    return cur + (target - cur) * (1 - Math.exp(-rate * dt));
  }

  /* 0→1→0 的脉冲，用于"眨一下""抖一下"这类一次性小动作 */
  function pulse(t, dur){
    if (dur <= 0) return 0;
    const k = t / dur;
    if (k <= 0 || k >= 1) return 0;
    return Math.sin(k * Math.PI);
  }

  /* 可复现的伪随机：[0,1) */
  function rand(seed){
    let s = (seed | 0) || 1;
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  }

  /* 待机小动作调度器：每隔 gap 秒挑一个动作，返回当前动作与进度 */
  function idleScheduler(seed, gaps){
    let t = rand(seed) * 3;
    let cur = null, curT = 0, curDur = 0, next = 0.6 + rand(seed + 7) * 1.6;
    return {
      update(dt, actions){
        t += dt; curT += dt;
        if (cur && curT >= curDur){ cur = null; next = gaps[0] + rand((seed + (t * 97)) | 0) * (gaps[1] - gaps[0]); }
        if (!cur){
          next -= dt;
          if (next <= 0 && actions && actions.length){
            cur = actions[(rand((seed + (t * 131)) | 0) * actions.length) | 0];
            curT = 0; curDur = cur.dur || 1.2;
          }
        }
        return { name: cur ? cur.id : null, k: cur ? clamp(curT / curDur, 0, 1) : 0, t: curT };
      },
      reset(){ cur = null; curT = 0; next = 0.8; }
    };
  }

  /* 眨眼：返回 0..1 的眼皮闭合量 */
  function blink(t, seed){
    const period = 3.1 + rand(seed) * 2.6;
    const ph = (t + rand(seed + 3) * period) % period;
    return ph < 0.13 ? Math.sin((ph / 0.13) * Math.PI) : 0;
  }

  /* ---------------- 惯性 / 反应层公用小工具 ---------------- */

  /* 角度折到 [-π, π]：算「头要转多少度看目标」时用 */
  function wrapPi(a){
    a = num(a, 0);
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  /* 一阶滞后：给定输入，输出永远慢半拍。
     耳朵、尾巴、手臂的「被动跟随」全走这里 —— 只吃运动量，不掺随机噪声。 */
  function lag1(init, rate){
    return {
      v: num(init, 0),
      rate: rate || 10,
      step(target, dt, k){
        const r = (k === undefined ? this.rate : k) || 0;
        this.v += (num(target, 0) - this.v) * (1 - Math.exp(-r * Math.max(0, num(dt, 0))));
        return this.v;
      },
      reset(v){ this.v = num(v, 0); return this.v; }
    };
  }

  /* 运动计：把模拟层的逐帧位置/速度变成「加速度、被挡住」这类可用信号。
     单位与模拟层一致（px、px/s、px/s²）；输出对象复用，每帧不 new。 */
  function motionMeter(){
    const out = {
      speed: 0, speed0: 0, decel: 0,
      accelF: 0, accelL: 0,
      moved: 0, expect: 0, blocked: false
    };
    let lx = 0, ly = 0, lvx = 0, lvy = 0, lsp = 0, has = false;

    function step(x, y, vx, vy, ang, dt){
      x = num(x, 0); y = num(y, 0);
      vx = num(vx, 0); vy = num(vy, 0);
      const sp = Math.hypot(vx, vy);
      out.speed = sp;

      if (!has){
        has = true;
        out.speed0 = sp; out.decel = 0;
        out.accelF = 0; out.accelL = 0;
        out.moved = 0; out.expect = 0; out.blocked = false;
        lx = x; ly = y; lvx = vx; lvy = vy; lsp = sp;
        return out;
      }

      const d = Math.max(0.001, num(dt, 0.016));
      const dx = x - lx, dy = y - ly;
      out.speed0 = lsp;
      out.moved = Math.hypot(dx, dy);
      out.expect = sp * d;
      /* 速度说有这么快、实际几乎没挪 —— 顶着墙/被挡住 */
      out.blocked = sp > 90 && out.moved < out.expect * 0.30 && out.moved < 1.2;
      out.decel = (lsp - sp) / d;

      const c = Math.cos(num(ang, 0)), s = Math.sin(num(ang, 0));
      const dvx = vx - lvx, dvy = vy - lvy;
      out.accelF = (dvx * c + dvy * s) / d;      // 朝前为正
      out.accelL = (dvx * s - dvy * c) / d;      // 朝模型右手为正

      lx = x; ly = y; lvx = vx; lvy = vy; lsp = sp;
      return out;
    }

    return { out, step };
  }

  return {
    V3, Q4, M4, TAU3, clamp, num, hexOf, colorOf, cachedGeo,
    boxG, sphG, sphCapG, cylG, coneG, torusG, trunk, matCornea,
    addPart, addSeg, bake, meshOf, skinOf,
    matBody, matSkin, matFur, matCloth, matMetal, matGloss, matGlow, matSteam,
    disposeModel, makeModel, shadeHex,
    damp, pulse, rand, idleScheduler, blink,
    wrapPi, lag1, motionMeter
  };
})();

window.RIG = RIG;
