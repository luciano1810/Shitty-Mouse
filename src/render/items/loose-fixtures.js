function looseFixtures(kit,state,CONTACT3,STREET,FURN){
  const {Bake, Kit, PI, _c, _e, _m4, _p, _q, _s, initPoolMesh} = kit;
  /* ---------- 动态物件池（≤48，同类共用 InstancedMesh） ---------- */
  const DYN_CAP = 48;
  const DYN = { items: [], cats: {}, byObj: new WeakMap() };
  const mDyn = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.82, metalness: 0.04
  });
  SURFACE3.apply(mDyn,'mixedProp',true);

  const DYN_DEF = {
    seat:   { kind: 'bench',       w: 1.8, h: 0.8, cap: 14 },
    table:  { kind: 'diningtable', w: 1.8, h: 1.0, cap: 10 },
    case:   { kind: 'fridge',      w: 0.9, h: 0.9, cap: 10 },
    bin:    { kind: 'trash',       w: 0.9, h: 0.9, cap: 14 },
    sign:   { kind: 'sign',        w: 1.2, h: 0.8, cap: 8 },
    generic:{ kind: 'crate',       w: 1.0, h: 1.0, cap: 14 }
  };

  const DYN_CAT = {
    bench: 'seat', chair: 'seat', stool: 'seat', sofa: 'seat', armchair: 'seat',
    diningtable: 'table', table: 'table', desk: 'table', deskL: 'table',
    coffee: 'table', island: 'table',
    fridge: 'case', wardrobe: 'case', cabinet: 'case', shelf: 'case',
    bookshelf: 'case', sideboard: 'case', tv: 'case', counter: 'case',
    counter2: 'case', freezer: 'case',
    trash: 'bin', bin: 'bin', barrel: 'bin', basket: 'bin', cart: 'bin',
    box: 'bin', junk: 'bin', planter: 'bin',
    sign: 'sign', traffic: 'sign'
  };

  function dynCatOf(kind){ return DYN_CAT[kind] || 'generic'; }

  function buildDynGeo(kind,w,h,retail=false){
    const b = new Bake();
    b.solid = true;
    b.origin(0, 0, 0);
    const o = b.collider = {kind,retail,x:0,y:0,w,h,_dyn:1};
    const fn=FURN[kind]||STREET[kind]||STREET.__fallback;
    fn(new Kit(b,w,h,o));
    b.origin(0, 0, 0);
    const g = b.finish('dyn:' + kind);
    g.updateMatrixWorld(true);
    const bounds=MeshKit.bounds(g,new THREE.Box3());
    if(bounds.isEmpty())return null;
    const {x:cx,y:cy,z:cz}=bounds.getCenter(new THREE.Vector3());
    const half=bounds.getSize(new THREE.Vector3()).multiplyScalar(.5).clampScalar(.06,Infinity);
    const center=new THREE.Matrix4().makeTranslation(-cx,-cy,-cz);
    const instances=new FixtureInstances();
    for(const child of g.children)if(child.isMesh){
      if(!child.geometry.lods)child.material=mDyn;
      instances.add(child,null,child.matrixWorld.premultiply(center));
    }
    return {instances,collider:o,cx,cy,cz,half,w,h};
  }

  // 原刚体落地后的高度仍取物理模板。燃尽的软包露出弹簧、断开的榫和焦木，
  // 残片共享该尺寸的一个实例池，不在每次起火时复制整件家具。
  function remains(C0,kind,scaleY){
    const pools=C0.ash??=new Map();
    // 火势逐渐烧塌的矮架和被火焰直接打碎的高架，各自沿用当前接触体高度。
    const key=kind+'@'+scaleY;
    if(pools.has(key))return pools.get(key);
    const {w,h,half}=C0.tpl,along=w>=h;
    const b=new Bake();b.solid=true;
    const L=2*(along?half.x:half.z),D=2*(along?half.z:half.x),H=2*half.y*scaleY;
    const slot=(x,y,z)=>new THREE.Vector3(along?x:z,y-H*.5,along?z:-x);
    function piece(geo,color,fin,x,y,z,tilt=0,turn=0,lean=0,l=1,t=1,d=1){
      const p=slot(x,y,z);
      b.add(geo,color,fin,p.x,p.y,p.z,along?lean:-tilt,turn+(along?0:PI/2),along?tilt:lean,l,t,d);
    }
    const wood=0x604439,burnt=0x342927,ash=0x998e81,steel=0x84807a;
    const plank=(l,t,d,x,y,z,color,a=0,q=0)=>piece(FORM3.bevel(l,t,d,.005),color,'wood',x,y,z,a,q);
    const split=(l,t,d,x,y,z,color,a,q,mat='wood')=>piece(FORM3.tornPiece(mat),color,mat,x,y,z,a,q,0,l,t,d);
    const upholstered=kind!=='coffee',standing=scaleY>.5;
    const h0=H*(upholstered?.19:standing?.56:.32);
    // 短脚、边框和承托横档给下陷的软包、斜放的板条留出厚度。
    for(const s of [-1,1]){
      for(const dir of [-1,1])plank(.06,h0,.06,s*(L*.5-.068),h0*.5,dir*(D*.5-.075),burnt);
      plank(.067,.047,D-.10,s*(L*.5-.064),h0+.019,0,burnt);
      split(L*.465,.043,.055,s*L*.262,h0+.021,D*.5-.061,wood,s*.028,s>0?PI:0);
    }
    plank(L-.067,.056,.068,0,h0+.025,-D*.5+.067,wood);
    if(upholstered){
      const seats=Math.max(1,Math.round((L-.24)/.65)),pitch=(L-.25)/seats;
      const gap=Math.floor(seats/2);
      // 被撕开的座位露出背部断榫、固定弹簧的扁铁和两侧填充布。
      for(const s of [-1,1]){
        const edge=s*(L*.5-.071);
        const post=standing?H*(s<0?.77:.63):H*.54;
        plank(.063,post,.066,edge,h0+post*.5,-D*.5+.081,burnt);
        split(L*.449,.063,.078,s*L*.264,h0+post-.036,-D*.5+.09,s===1?wood:burnt,s*.078,s>0?PI:0);
        piece(FORM3.cushion(.114,.109,D*.77),0x533f3c,'cloth',edge,h0+.089,0,s*.10,.035*s);
        piece(FORM3.bevel(L-.25,.026,.035,.003),steel,'metal',0,h0+.053,s*D*.37);
      }
      for(let i=0;i<seats;i++){
        const u=(i-(seats-1)*.5)*pitch;
        if(standing){
          // 直接烧断时保留一边高靠背。斜靠的半片布仍钉在背框上，露出木撑。
          const z=-D*.5+.11,a=i===gap?.36:.57;
          plank(.042,H*a,.043,u-pitch*.29,h0+H*a*.5,z,wood);
          if(i!==gap){
            piece(FORM3.cushion(pitch-.062,H*.427,.126),i<gap?0x604643:0x493939,
              'cloth',u,h0+H*.423,z+.095,i<gap?-.129:.082,.061,-.181);
            piece(FORM3.tornPiece('cloth'),0x9a8672,'cloth',u-pitch*.117,h0+H*.42,z+.157,
              .265,.197,PI/2-.181,pitch*.46,.041,H*.225);
          }else{
            piece(FORM3.tornPiece('cloth'),0x72554d,'cloth',u-pitch*.267,h0+H*.267,z+.03,
              .14,.07,PI/2-.093,pitch*.43,.032,H*.312);
          }
        }
        if(i!==gap){
          plank(pitch-.045,.022,D*.758,u,h0+.054,0,wood);
          piece(FORM3.cushion(pitch-.034,.101,D*.647),i===0?0x76564e:0x534444,'cloth',
            u,h0+.109,.033,i===0?-.063:.065,-.066,.089);
          split(pitch*.67,.027,.123,u,h0+.163,.19,0x9b8877,.024,.13+i*PI,'cloth');
        }else{
          for(const s of [-1,0,1]){
            const points=[];
            for(let j=0;j<=14;j++)points.push(slot(u+s*pitch*.253+(j%2?-.029:.029),
              h0+.053+(.049+.014*s)*Math.sin(j*PI/14),D*(j/14-.5)*.74));
            b.add(FORM3.tube(points,.008,5),steel,'metal',0,0,0);
          }
          for(const s of [-1,1]){
            split(pitch*.226,.047,D*.62,u+s*pitch*.418,h0+.073,.006,
              s<0?0x907861:0x594846,.17*s,s>0?PI:0,'cloth');
          }
        }
      }
    }else{
      // 茶几保留矮架，长边两片向断口倾斜，裂缝中能看到下层搁板。
      plank(L-.143,.022,D-.152,0,.022,0,wood);
      for(const s of [-1,1]){
        const l=L*(s<0?.53:.44);
        split(l,.031,D-.036,s*(L-l)*.5,h0+.046,0,s<0?0x774e32:wood,s*.048,s>0?PI-.024:.037);
      }
      // 烧剩的半圈釉边和散落瓷片，保留原桌面果盘、杯子的颜色。
      const x=-L*.30,y=h0+.061;
      const rim=[];
      for(let i=0;i<=10;i++){
        const a=.71+i*.337;
        rim.push(slot(x+Math.cos(a)*.078,y+.017,.04+Math.sin(a)*.078));
      }
      b.add(FORM3.tube(rim,.009,5),0xc9b59b,'ceramic',0,0,0);
      split(.101,.027,.088,x,y+.008,.04,0xd3bd9d,-.031,.23,'ceramic');
      split(.094,.037,.073,L*.28,y+.016,-.107,0x497685,.035,-1.29,'ceramic');
      split(.073,.026,.102,L*.34,y+.011,.04,0xb9ad9e,.04,1.27,'ceramic');
    }
    // 余烬在框架下和断口旁，不能均匀悬在原来坐垫或桌板的高度。
    for(let i=0;i<12;i++){
      const x=L*(hash(i,9)-.5)*.83,z=D*(hash(21,i)-.5)*.84;
      const t=.012+.016*hash(i,92);
      split(.063+.117*hash(i,61),t,.037,x,t*.5+.003,z,i%4?burnt:ash,0,i*1.82);
    }
    const m=b.finish('ash:'+kind).userData.meshes.rough;
    m.material=mDyn;
    const instances=new FixtureInstances();
    instances.add(m,null,new THREE.Matrix4().makeScale(1,1/scaleY,1));
    const pool=instances.pool(state.scene,'p3:ash:'+kind,C0.items.length,initPoolMesh);
    pools.set(key,pool);
    return pool;
  }

  function ensureDynCat(cat,kind,w,h,retail){
    if (!state.scene) return null;
    const id=(retail?'market:':'')+kind+'@'+w+'x'+h;
    if(DYN.cats[id])return DYN.cats[id];
    // 同种同尺寸共用一批实例，保留原来的桌脚、沙发靠背和衣柜比例。
    const exact=retail||w>0 && w<=6 && h>0 && h<=6 && Object.keys(DYN.cats).length<40 &&
      !!(STREET[kind]||FURN[kind]);
    const key=exact?id:cat;
    let C0 = DYN.cats[key];
    if (C0) return C0;
    const def = DYN_DEF[cat] || DYN_DEF.generic;
    const template=exact?buildDynGeo(kind,w,h,retail):buildDynGeo(def.kind,def.w,def.h);
    if(!template)return null;
    const {instances,...tpl}=template;
    const pool=instances.pool(state.scene,'p3:dyn:'+key,def.cap,initPoolMesh);
    C0={tpl,pool,items:new Array(def.cap).fill(null),next:0,exact};
    DYN.cats[key] = C0;
    return C0;
  }

  const orientation=new THREE.Matrix4(),up=new THREE.Vector3(0,1,0),face=new THREE.Vector3();
  function restRotation(q){
    // 以最接近水平的一个面着地，保留绕竖轴的旋转。
    face.copy(up).applyQuaternion(_q.copy(q).invert());
    const x=Math.abs(face.x),y=Math.abs(face.y),z=Math.abs(face.z);
    if(x>y && x>z)face.set(Math.sign(face.x),0,0);
    else if(y>z)face.set(0,Math.sign(face.y),0);
    else face.set(0,0,Math.sign(face.z));
    return new THREE.Quaternion().setFromUnitVectors(face.applyQuaternion(q),up).multiply(q).normalize();
  }
  function supportY(q, half){
    const e = orientation.makeRotationFromQuaternion(q).elements;
    return Math.abs(e[1]) * half.x + Math.abs(e[5]) * half.y + Math.abs(e[9]) * half.z;
  }

  function dynRemove(item){
    if (!item || item.dead) return;
    item.dead = true;
    state.dynamics.detach(item);
    CONTACT3.removeMovable(item);
    const C0 = item.C0;
    item.display.move(item.slot,null);
    C0.items[item.slot]=null;
    if(!C0.items.some(it=>it?.display===item.display))item.display.hide();
    const i = DYN.items.indexOf(item);
    if (i >= 0) DYN.items.splice(i, 1);
    if (item.o) DYN.byObj.delete(item.o);
  }

  function dynEvictFarthest(x, z){
    let best = null, bd = -1;
    for (let i = 0; i < DYN.items.length; i++){
      const it = DYN.items[i];
      const d = (it.x - x) * (it.x - x) + (it.z - z) * (it.z - z);
      if (d > bd){ bd = d; best = it; }
    }
    if(best)dynRemove(best);
  }

  function looseColor(char){
    const k=1-char*.62;
    return char?_c.setRGB(k,k*.94,k*.9):_c.setRGB(1,1,1);
  }
  function dynSpawn(o, opts){
    opts = opts || {};
    if (!o || !state.scene) return null;
    if (DYN.byObj.has(o)) return DYN.byObj.get(o);
    if (DYN.items.length >= DYN_CAP){
      const bx = opts.bx === undefined ? 0 : opts.bx;
      const bz = opts.bz === undefined ? 0 : opts.bz;
      dynEvictFarthest(bx, bz);
    }
    const kind = o.kind || opts.kind || 'crate';
    const cat = opts.cat || dynCatOf(kind);
    const C0 = ensureDynCat(cat,kind,Number(o.w)||1,Number(o.h)||1,marketModel(o));
    if (!C0) return null;

    let slot = -1;
    for (let i = 0; i < C0.items.length; i++){
      const s = (C0.next + i) % C0.items.length;
      if (!C0.items[s]){ slot = s; C0.next = s + 1; break; }
    }
    if (slot < 0){ slot = C0.next % C0.items.length; const old = C0.items[slot]; if (old) dynRemove(old); C0.next = slot + 1; }

    const baseY = opts.baseY === undefined ? 0 : opts.baseY;
    const tpl = C0.tpl;
    const sw = Number(o.w) > 0 ? Number(o.w) : 1;
    const sh = Number(o.h) > 0 ? Number(o.h) : 1;
    const sx = Math.max(0.55, Math.min(1.9, sw / tpl.w));
    const sz = Math.max(0.55, Math.min(1.9, sh / tpl.h));
    const syScale = Math.max(0.18, Math.min(1.4, opts.sy === undefined ? 1 : opts.sy));
    const yaw = C0.exact ? 0 : (hash((o.x | 0) * 3 + 1, (o.y | 0) * 7 + 5) * PI * 2);

    let x, z, y, vx = 0, vy = 0, vz = 0, spin = 0;
    const th = o.thrown;
    if (th && th.x !== undefined){
      x = th.x/ TILE; z = th.y/ TILE;
      vx = (th.vx || 0)/ TILE; vz = (th.vy || 0)/ TILE; vy = th.vz || 0;
      spin = th.spin || 0;
      y = baseY + Math.max(0, th.z || 0) + tpl.half.y * syScale;
    } else {
      x = opts.x === undefined ? (Number(o.x) || 0) + sw / 2 : opts.x;
      z = opts.z === undefined ? (Number(o.y) || 0) + sh / 2 : opts.z;
      vx = opts.vx || 0; vz = opts.vz || 0; vy = opts.vy || 0;
      spin = opts.spin || 0;
      y = baseY + tpl.half.y * syScale;
    }

    if(C0.exact){x+=tpl.cx;z+=tpl.cz;}
    _q.setFromEuler(_e.set(0, yaw, 0));
    const residue=o.charred>=1&&!!fixtureBurnFinish(kind);
    const display=residue?remains(C0,kind,syScale):C0.pool;
    const item = {
      o: o, C0: C0, slot: slot, cat: cat, display, residue,
      flip:residue&&o.flip&&kind!=='coffee',
      x,z,y,baseY,floor:o.floor||0,
      vx: vx, vy: vy, vz: vz,
      q: new THREE.Quaternion(_q.x, _q.y, _q.z, _q.w),
      wx: (hash(slot + 3, 7) - 0.5) * spin * 2,
      wy: (hash(slot + 9, 2) - 0.5) * spin * 2,
      wz: spin,
      sx: sx, sy: syScale, sz: sz,
      half: { x: tpl.half.x * sx, y: tpl.half.y * syScale, z: tpl.half.z * sz },
      mode: opts.mode || 'phys',
      swayT: 0, swayAmp: opts.swayAmp || 0.18, yaw: yaw,
      landed:false,char:residue?0:o.charred||0,age:0,dead:false
    };
    if (item.mode === 'sway'){
      item.y = baseY + tpl.half.y * syScale;
      item.vx = item.vy = item.vz = 0;
    }
    C0.items[slot] = item;
    DYN.items.push(item);
    DYN.byObj.set(o, item);
    if(item.mode!=='sway')state.dynamics.syncSupport(item,true);


    _p.set(item.x, item.y, item.z);
    _s.set(item.sx, item.sy, item.sz);
    _m4.compose(_p, item.q, _s);
    CONTACT3.movable(item,_m4);
    paint(item);
    return item;
  }

  // 静态座椅按 flip 绕中心旋转。沿用相同的局部转向，不改变接触体、角速度或支撑。
  const reverse=new THREE.Matrix4().makeRotationY(PI);
  function paint(it){
    if(it.flip)_m4.multiply(reverse);
    // 炭化的各部分已有独立颜色，落地后不要再用整件家具的黑色叠乘。
    it.display.move(it.slot,_m4,looseColor(it.residue?0:it.char));
  }

  const advance=looseFixtureMotion({
    swing(it,ax,az){it.q.setFromEuler(_e.set(ax,it.yaw,az));},
    spin(it,dt){it.q.multiply(_q.setFromEuler(_e.set(it.wx*dt,it.wy*dt,it.wz*dt))).normalize();},
    settle(it,t){it.q.slerp(it.rest,t);},
    restRotation,supportY
  });
  function updateDyn(dt,wind,near){
    if (!DYN.items.length) return;
    for (let i = DYN.items.length - 1; i >= 0; i--){
      const it = DYN.items[i];
      if (it.dead){ DYN.items.splice(i, 1); continue; }
      if(it.floor)state.dynamics.syncSupport(it);
      // 离开物理活动区后继续积分到落地。静止物件与风摆装饰无需在远处重复提交。
      if(!near&&(it.landed||it.mode==='sway'))continue;
      advance(it,dt,wind);
      _p.set(it.x, it.y, it.z);
      _s.set(it.sx, it.sy, it.sz);
      _m4.compose(_p, it.q, _s);
      CONTACT3.movable(it,_m4);
      const th=it.o?.thrown;
      if(th){
        th.x=it.x*TILE;th.y=it.z*TILE;
        th.z=Math.max(0,it.y-supportY(it.q,it.half)-it.baseY);
        th.vx=it.vx*TILE;th.vy=it.vz*TILE;th.vz=it.vy;
      }
      paint(it);
    }
  }

  function dynClear(){
    for (let i = DYN.items.length - 1; i >= 0; i--) dynRemove(DYN.items[i]);
  }
  return {spawn:dynSpawn,reset:dynClear,update:updateDyn};
}
