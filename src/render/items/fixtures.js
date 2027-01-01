// 街具在首帧或进入视距时建模，模型与部件索引使用同一组变换。
function fixtureModels({capture,captureModel,fixture,releaseFixture,record}){
  const GB = {};
  function baseGeo(){
    if (GB.box) return GB;
    GB.box = new THREE.BoxGeometry(1, 1, 1);
    GB.cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
    GB.cyl6 = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
    GB.cone = new THREE.ConeGeometry(0.5, 1, 10);
    GB.sphere = new THREE.SphereGeometry(0.5, 8, 6);
    GB.plane = new THREE.PlaneGeometry(1, 1);
    GB.circle = new THREE.CircleGeometry(0.5, 14);
    GB.torus = new THREE.TorusGeometry(0.5, 0.075, 5, 14);
    return GB;
  }

  const _m4 = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _v = new THREE.Vector3();
  const _s = new THREE.Vector3();
  function Kit(){
    baseGeo();
    this.p = []; this.n = []; this.c = [];
  }
  Kit.prototype.add = function(geo, x, y, z, sx, sy, sz, rx, ry, rz, color){
    baseGeo();
    _e.set(rx || 0, ry || 0, rz || 0, 'YXZ');
    _q.setFromEuler(_e);
    _v.set(x, y, z);
    _s.set(sx, sy, sz);
    _m4.compose(_v, _q, _s);
    if(geo===GB.box || geo===GB.cyl || geo===GB.cyl6 || geo===GB.cone)
      capture(this,_m4,geo===GB.box?0:.5);
    if(geo===GB.box && Math.min(sx,sy,sz)>.016 && Math.max(sx,sy,sz)>.06){
      geo=FORM3.bevel(sx,sy,sz);
      _m4.compose(_v,_q,_s.set(1,1,1));
    }
    MeshKit.append({pos:this.p,nor:this.n,col:this.c},geo,_m4,color,{mode:'multiply'});
    return this;
  };
  Kit.prototype.box = function(w, h, d, x, y, z, color, ry, rx, rz){
    return this.add(GB.box, x, y, z, w, h, d, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.cyl = function(r, h, x, y, z, color, seg, ry, rx, rz){
    return this.add(seg === 6 ? GB.cyl6 : GB.cyl, x, y, z, r * 2, h, r * 2, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.cone = function(r, h, x, y, z, color, ry, rx, rz){
    return this.add(GB.cone, x, y, z, r * 2, h, r * 2, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.sphere = function(r, x, y, z, color){
    return this.add(GB.sphere, x, y, z, r * 2, r * 2, r * 2, 0, 0, 0, color);
  };
  Kit.prototype.ring = function(r, x, y, z, color, ry, rx, rz){
    return this.add(GB.torus, x, y, z, r * 2, r * 2, r * 2, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.plane = function(w, h, x, y, z, color, ry, rx){
    return this.add(GB.plane, x, y, z, w, h, 1, rx || 0, ry || 0, 0, color);
  };
  Kit.prototype.circle = function(r, x, y, z, color, rx){
    return this.add(GB.circle, x, y, z, r * 2, r * 2, 1, rx == null ? -Math.PI / 2 : rx, 0, 0, color);
  };
  Kit.prototype.empty = function(){ return this.p.length === 0; };

  const MAT = {};
  function materials(){
    if (MAT.solid) return MAT;
    MAT.solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness:.66, metalness:.09 });
    MAT.glass = new THREE.MeshStandardMaterial({ roughness:.17,metalness:.12,
      vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false,
      side: THREE.DoubleSide
    });
    MAT.retail = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.14});
    SURFACE3.group(MAT,{solid:'plaster',glass:'glass',retail:'mixedProp'},true);
    MAT.glow = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.96, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide
    });
    return MAT;
  }
  function kitMesh(kit, mat, name){
    if (!kit || kit.empty()) return null;
    const geo=MeshKit.geometry({position:kit.p,normal:kit.n,color:kit.c,uv:kit.uv});
    const m = new THREE.Mesh(geo, mat);
    m.name = name || '';
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }

  /* 地面光池：径向渐变贴图 + 加色，obj 内最多 1 个 draw call */
  let poolTex = null;
  const poolMats = {};
  function poolTexture(){
    if (poolTex) return poolTex;
    const cv = inkCanvas(64,64);
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.38)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    poolTex = new THREE.CanvasTexture(cv);
    poolTex.encoding = THREE.sRGBEncoding;
    return poolTex;
  }
  function addPool(group, color, size, y){
    const key = String(color);
    let mat = poolMats[key];
    if (!mat){
      mat = new THREE.MeshBasicMaterial({
        map: poolTexture(), color: color, transparent: true, opacity: 0.5,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      });
      poolMats[key] = mat;
    }
    const mesh = new THREE.Mesh(GB.plane, mat);
    mesh.scale.set(size, size, 1);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, (y == null ? 0.015 : y), 0);
    mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  }

  /* =========================================================
     室外 15 种：造型 / 发光 / 可动件
     ---------------------------------------------------------
     统一约定：原点在占地中心、y=0 是地面、正面朝 +Z。
     ========================================================= */
  const C = {
    ink: 0x141b21, body: 0x24313a, body2: 0x2f3d46, metal: 0x8a99a4,
    warm: 0xffce8a, amber: 0xffb45e, cream: 0xf4efe4, cyan: 0x6fd6ff,
    acid: 0xd9ff57, green: 0x9cffb0, red: 0xff6b4a, deep: 0xa83b2c,
    wood: 0x4a3325, wood2: 0x6b4a33, paper: 0xe8dfc8, glass: 0x9fd6e8
  };

  function newParts(){ return { solid: new Kit(), glow: new Kit(), glass: new Kit() }; }

  // 烤漆、铝件、印刷层共用一次实体提交。细小装饰不单独生成碰撞体。
  function retailKit(P,sx=1,sy=1,sz=1){
    P.solid.uv=[];
    const scale=new THREE.Matrix4().makeScale(sx,sy,sz);
    return RetailModels.kit((mat,geo,color,x,y,z,w,h,d,rx,ry,rz)=>{
      const k=mat==='glass'?P.glass:mat==='glow'?P.glow:P.solid;
      const finish=mat==='solid'?(geo.type==='PlaneGeometry'?'matte':'gloss'):mat;
      _q.setFromEuler(_e.set(rx,ry,rz,'YXZ'));
      _m4.compose(_v.set(x,y,z),_q,_s.set(w,h,d));
      _m4.premultiply(scale);
      MeshKit.append({pos:k.p,nor:k.n,col:k.c,uv:k.uv},geo,_m4,color,
        {linear:THREE.ColorManagement.legacyMode,surface:SURFACE3.codes[finish]});
    });
  }

  function buildVending(rec,P){
    const indoor=rec.type==='vendingIndoor',v=rec.variant.tint;
    const w=indoor?.80:.96,h=indoor?1.70:1.95,d=indoor?.58:.68;
    record(P.solid,0,0,w,d,0,h);
    record(P.solid,0,d/2,w*.90,.07,.18,h-.1);
    const paint={snack:0xab3629,umbrella:0x604880}[rec.variant.key]||0x13678c;
    RetailModels.vending(retailKit(P,w/.90,h/1.98,d/.66),paint,rec.variant.key);
    addPool(P.group,v,indoor?1.9:2.1,.02);
    return {pool:v};
  }

  const snackGear={track:.62,offset:.45,radius:.201};
  const grillGear={track:.674,offset:.404,radius:.201};
  const cartGear=key=>key==='seafood'||key==='skewer'?grillGear:snackGear;
  function cartWheels(rec,P,kit,ink,steel,trim,brass){
    const {part,cyl,box}=kit,{track,offset,radius}=cartGear(rec.variant.key);
    const tyre=RIG.cachedGeo('stall:tyre',()=>FORM3.loft('z',[
      [-.044,.157,.157],[-.036,.186,.186],[-.019,radius,radius],[.019,radius,radius],
      [.036,.186,.186],[.044,.157,.157]],28));
    const disc=RIG.cachedGeo('stall:hub',()=>new THREE.CylinderGeometry(1,1,1,24));
    let index=0;
    for(const s of [-1,1])for(const t of [-1,1]){
      const x=s*track,z=t*offset,y=radius+(rec.wheelOffsets?.[index++]??0);
      // On uneven paving each short axle has its own bracket under the sill.
      box(x,(.288+y)/2,z-t*.095,.061,.288-y,.052,ink,'metal');
      cyl(x,y,z-.049*t,.032,.145,ink,Math.PI/2);
      record(P.solid,x,z,2*radius,.088,y-radius,y+radius);
      part('metal',tyre,0x242730,x,y,z,1,1,1,0,0,0);
      const hub=(d,r,h,c)=>part('metal',disc,c,x,y,z+d*t,r,h,r,Math.PI/2,0,0);
      hub(.041,.135,.019,steel);
      hub(.053,.097,.012,trim);
      hub(.065,.043,.022,brass);
    }
  }
  // 两种热食摊共用轮架和折篷。只登记车身、台面、支撑杆、轮子和雨篷。
  function grillCart(rec,P){
    const fish=rec.variant.key==='seafood';
    const kit=retailKit(P),{part,box,cyl,oval,tube,print,light}=kit;
    const ink=0x192736,cream=0xffebbd,brass=0xf0af49,steel=0xb5cace;
    const paint=fish?0x146b7b:0xab3223,dark=fish?0x143f56:0x592224;
    const wood=0x986239,hot=0xfa7737;
    record(P.solid,0,0,1.72,.82,.084,.986);
    record(P.solid,0,0,1.8,.91,.979,1.075);
    record(P.solid,-.186,.03,1.201,.58,1.061,1.227);
    record(P.solid,0,-.031,1.87,1.062,1.9,2.13);
    cartWheels(rec,P,kit,ink,steel,dark,brass);
    box(0,.556,0,1.688,.824,.788,dark);
    box(0,.178,0,1.724,.085,.822,ink,'metal');
    box(0,1.005,0,1.804,.106,.908,wood,'wood');
    box(0,1.065,0,1.81,.028,.913,steel,'metal');
    for(const k of [-1,1]){
      const x=.831*k;
      record(P.solid,x,-.348,.065,.065,1.045,2.055);
      cyl(x,1.565,-.348,.031,1.033,steel);
      tube(ink,.019,[[x,1.679,-.349],[x,1.952,.259],[x,1.958,.44]]);
      box(x,1.995,-.018,.06,.058,1.021,ink,'metal',.14);
      box(k*.851,.602,0,.032,.655,.706,paint);
      for(let j=0;j<5;j++)box(k*.871,.65+j*.043,0,.016,.019,.437,ink,'metal');
      box(0,.636,k*.402,1.567,.534,.032,paint);
      for(const y of [.392,.875])box(0,y,k*.421,1.528,.016,.012,brass,'metal');
      for(let j=0;j<3;j++)print(k*(.477+j*.083),.641,.423,.04,.248,cream,-.34);
      // 纸灯笼和吊线
      const lx=k*.736;
      cyl(lx,1.88,.269,.008,.186,ink);
      oval(lx,1.681,.269,.093,.148,.093,fish?cream:hot);
      for(const y of [1.536,1.824])cyl(lx,y,.269,.05,.028,ink);
      for(let j=-2;j<=2;j++)cyl(lx,1.681+j*.047,.095-.01*Math.abs(j),.007,brass);
      light(lx,1.673,.363,.023,.105,fish?0xffab52:0xffcd6a);
    }
    for(let i=0;i<11;i++){
      const x=(i-5)*.17,c=i%2?cream:paint;
      box(x,2.048,-.029,.171,.053,1.063,c,'cloth',.14);
      box(x,1.922,.49,.171,.114,.036,c,'cloth');
      oval(x,1.867,.49,.085,.045,.018,c);
    }
    box(0,1.951,.191,1.29,.046,.077,ink,'metal');
    box(0,1.923,.191,1.205,.018,.056,cream,'glow');
    box(0,1.56,-.338,1.65,.038,.139,wood,'wood');
    for(let i=0;i<5;i++){
      const x=.209+i*.124;
      cyl(x,1.679,-.324,.048,.196,i%2?hot:cream);
      cyl(x,1.794,-.324,.026,.039,ink);
      print(x,1.672,-.274,.062,.074,i%2?cream:paint);
    }
    const badge=(x,y,z,w,h,c,r=0)=>print(x,y,z,w,h,c,r,true);
    box(-.294,1.144,.04,.989,.131,.594,ink,'metal');
    box(-.294,1.213,.04,1.008,.04,.611,steel,'metal');
    box(-.294,1.232,.04,.964,.022,.571,0x39404a,'metal');
    for(const x of [-.625,-.506,-.387]){
      cyl(x,1.147,.349,.039,.034,steel,Math.PI/2);
      print(x,1.147,.369,.009,.047,ink,.25);
    }
    box(.525,1.123,.043,.531,.089,.575,fish?0x76bac4:wood);
    if(fish){
      // 正面的鱼形珐琅标，冰盘里的整鱼和铁板上的鱿鱼。
      badge(.033,.635,.429,.49,.241,cream);
      for(const k of [-1,1]){
        badge(-.251,.637+k*.051,.43,.179,.081,cream,-k*.68);
        print(.025,.635+k*.14,.428,.108,.059,brass,k*.33);
      }
      badge(.171,.653,.433,.034,.034,ink);
      for(let j=0;j<3;j++)print(-.075+.064*j,.63,.435,.02,.127,paint,.27);
      for(let i=0;i<14;i++)box(.317+.068*(i%7),1.18,i<7?-.163:.252,.066,.044,.076,
        i%2?cream:0xa3d5de,'glass',.23,i*.51);
      for(let j=0;j<3;j++){
        const z=-.084+.126*j;
        oval(.538,1.211,z,.154,.057,.061,j===1?0xe4854e:0x6197a8);
        for(const k of [-1,1])oval(.363,1.221,z+k*.025,.055,.018,.033,steel);
        oval(.638,1.247,z+.029,.013,.013,.013,ink);
        const x=-.611+j*.308;
        oval(x,1.281,-.042,.099,.051,.159,0xf3c291);
        for(let i=0;i<4;i++){
          const t=x+(i-1.5)*.041;
          tube(0xd78051,.014,[[t,1.28,.066],[t,1.269,.161],[t+.032,1.259,.207],[t+.022,1.262,.247]]);
          box(x,1.327,-.101+.044*i,.122,.008,.012,0xb96838,'solid',0,-.12);
        }
      }
    }else{
      // 炭火在格栅下方。两种肉串穿插青椒和葱段，签尾伸出台面。
      for(const k of [-1,0,1]){
        print(k*.164,.624,.429,.015,.399,cream,-.36);
        for(let j=0;j<3;j++)print(k*.164+(j-1)*.029,.631+(j-1)*.078,.434,.124,.055,j===1?brass:cream,-.36);
      }
      for(let i=0;i<9;i++)light(-.706+.1*i,1.145,.34,.054,.016,hot);
      for(let i=0;i<12;i++)box(-.74+.081*i,1.251,.047,.012,.018,.565,steel,'metal');
      for(let i=0;i<7;i++){
        const x=-.692+.132*i;
        cyl(x,1.296,.124,.009,.68,cream,Math.PI/2);
        for(let j=0;j<5;j++){
          const veg=(j+i)%3===0;
          box(x,1.299,-.147+.089*j,.091,.078,veg?.047:.081,veg?(i%2?0x80a83a:cream):
            ((j+i)%2?0xb84422:0xed8335),'solid',.11,((j+i)%3-1)*.21);
          if(!veg)box(x,1.339,-.147+.089*j,.053,.004,.011,0x71251c,'solid',0,.15);
        }
      }
      for(let i=0;i<3;i++){
        const x=.358+i*.165;
        cyl(x,1.287,.043,.069,.228,[hot,cream,paint][i]);
        cyl(x,1.413,.043,.052,.028,ink);
        cyl(x,1.457,.043,.017,.066,brass);
        print(x,1.3,.115,.082,.077,ink);
        print(x,1.3,.117,.052,.034,cream);
      }
    }
    return {pool:rec.variant.tint};
  }

  function buildFoodStall(rec, P){
    if(['seafood','skewer'].includes(rec.variant.key))return grillCart(rec,P);
    const v=rec.variant.tint,coffee=rec.variant.key==='coffee',pancake=rec.variant.key==='pancake';
    const kit=retailKit(P),{box,cyl,print,oval,tube}=kit;
    const half=Math.PI/2,ink=0x213040,steel=0xb0c2c4,brass=0xe0ae68,trim=0x4b6479;
    // Keep a continuous gameplay proxy. The recessed chassis clears both pairs of wheels.
    record(P.solid,0,0,1.72,.82,.06,.98);
    record(P.solid,0,0,1.80,.90,.98,1.06);
    record(P.solid,0,0,1.30,.55,1.06,1.34);
    record(P.solid,0,-.04,1.85,1.05,1.91,2.11);
    box(0,.614,0,1.704,.739,.79,C.body,'metal');
    box(0,.256,0,1.718,.073,.805,ink,'metal');
    box(0,1.02,0,1.8,.08,.90,C.wood2,'wood');
    box(0,1.068,0,1.813,.021,.904,steel,'metal');
    cartWheels(rec,P,kit,ink,steel,trim,brass);
    for(const s of [-1,1]){
      record(P.solid,s*.84,-.34,.055,.055,1.06,2.06);
      cyl(s*.84,1.577,-.34,.026,1.05,steel);
      tube(ink,.02,[[s*.84,1.699,-.34],[s*.84,1.992,.173],[s*.84,1.968,.46]]);
      box(s*.84,2.015,-.04,.052,.047,1.051,steel,'metal',.106);
      box(s*.858,.616,0,.018,.639,.633,trim,'metal');
      for(let i=0;i<6;i++)box(s*.874,.441+i*.054,0,.024,.025,.445,ink,'metal',.09);
      for(const t of [-1,1]){
        box(s*.397,.633,.398*t,.775,.609,.018,ink,'metal');
        box(s*.397,.628,.41*t,.749,.574,.019,C.body,'metal');
        box(s*.124,.843,.433*t,.143,.028,.031,steel,'metal');
        box(s*.81,.642,.398*t,.037,.685,.039,steel,'metal');
      }
      box(s*.276,1.931,.421,.022,.164,.028,ink,'metal');
    }
    for(let i=-2;i<=2;i++){
      const c=i%2?C.cream:v;
      box(.37*i,2.05,-.04,.371,.047,1.061,c,'cloth',.106);
      box(.37*i,1.953,.484,.37,.09,.026,c,'cloth');
      oval(.37*i,1.911,.484,.185,.046,.013,c);
    }
    box(0,1.803,.441,.946,.222,.043,ink,'metal');
    box(0,1.803,.469,.883,.177,.022,v,'glow');
    // A cup or a griddle pictogram on the fascia, registered to the serving side.
    print(0,1.817,.483,.144,.077,ink);
    print(0,1.757,.483,.196,.014,ink);
    if(coffee){
      print(.078,1.818,.484,.069,.056,ink,0,true);
      print(.078,1.818,.485,.034,.031,v,0,true);
      for(const x of [-.27,-.21,.21,.27])print(x,1.799,.483,.034,.067,trim,-.54,true);
    }
    box(-.265,1.12,.009,.666,.084,.411,ink,'metal');
    if(coffee){
      box(-.265,1.329,-.104,.53,.35,.161,trim,'metal');
      box(-.265,1.463,.017,.565,.141,.334,steel,'metal');
      box(-.265,1.465,.186,.502,.09,.013,ink,'metal');
      for(const x of [-.42,-.237]){
        cyl(x,1.37,.087,.067,.052,brass);
        cyl(x,1.323,.087,.016,.04,steel);
        cyl(x,1.221,.087,.059,.113,C.cream);
        cyl(x,1.28,.087,.051,.008,0x613725);
        cyl(x,1.464,.203,.027,.022,brass,half);
      }
      tube(steel,.009,[[-.056,1.408,.118],[-.018,1.361,.142],[-.018,1.198,.174]]);
      cyl(-.259,1.601,-.035,.103,.153,0x654332);
      cyl(-.259,1.686,-.035,.111,.018,ink);
    }else{
      cyl(-.265,1.173,.009,.221,.029,0x393f42);
      cyl(-.265,1.194,.009,.207,.016,ink);
      if(pancake)for(let j=0;j<3;j++)cyl(-.26+j*.004,1.218+j*.027,.009,.163-j*.006,.027,j%2?0xe9a448:0xf7c379);
      tube(steel,.014,[[-.44,1.177,.089],[-.531,1.186,.149],[-.681,1.213,.243]]);
    }
    cyl(.231,1.182,-.062,.157,.203,steel);
    oval(.231,1.289,-.062,.165,.044,.165,trim);
    cyl(.231,1.35,-.062,.04,.041,ink);
    for(const s of [-1,1])box(.231+s*.178,1.219,-.061,.075,.034,.051,ink);
    for(let i=0;i<3;i++){
      cyl(.185+i*.116,1.156,.199,.049,.155,C.cream);
      cyl(.185+i*.116,1.235,.199,.053,.016,brass);
    }
    return { pool: v };
  }

  function buildTrash(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.29, 0.82, 0, 0.47, 0, 0x2c3b3e, 10);
    s.cyl(0.31, 0.06, 0, 0.90, 0, 0x1a2326, 10);
    s.cyl(0.26, 0.05, 0, 0.94, 0, 0x3d4a44, 10);
    s.box(0.10, 0.10, 0.02, 0, 0.98, 0.24, C.ink);
    g.box(0.34, 0.10, 0.02, 0, 0.58, 0.285, C.green);
    s.cyl(0.16, 0.20, 0.24, 1.02, 0.06, 0x1f2a26, 8, 0, 0.2, 0.5);
    s.box(0.06, 0.86, 0.06, 0.26, 0.44, 0.20, 0x39454a);
    s.cyl(0.24, 0.02, 0, 0.03, 0, 0x151a1c, 12);
    rec.parts.lid = null;
    addPool(P.group, C.green, 1.5, 0.02);
    return { pool: C.green };
  }

  function buildMailbox(rec,P){
    const {box,cyl,print,part,light,tube}=retailKit(P);
    const body=0x14587a,trim=0xf3b955,navy=0x0e2b40,cream=0xffedca;
    record(P.solid,0,0,.62,.5,.276,.347);
    record(P.solid,0,0,.55,.46,.346,1.24);
    box(0,.312,0,.62,.067,.5,navy,'metal');
    box(0,.355,0,.563,.024,.455,trim,'metal');
    box(0,.681,0,.54,.634,.438,body);
    // 筒形拱顶与两道压筋，正面投信口带挡雨檐。
    const roof=new THREE.CylinderGeometry(1,1,1,24);
    part('solid',roof,body,0,.987,0,.271,.442,.253,Math.PI/2,0,0);
    for(const t of [-1,1]){
      record(P.solid,t*.2,0,.069,.07,.015,.301);
      box(t*.2,.167,0,.067,.276,.073,navy,'metal');
      box(t*.2,.031,0,.114,.062,.343,navy,'metal');
      box(t*.2,.246,0,.082,.043,.089,trim,'metal');
      const arc=[];
      for(let i=0;i<=16;i++)arc.push([.272*Math.cos(i*Math.PI/16),.987+.253*Math.sin(i*Math.PI/16),t*.189]);
      tube(trim,.009,arc);
      box(.269*t,.665,0,.013,.51,.352,navy);
      box(.277*t,.666,0,.012,.479,.318,body);
      for(let j=0;j<3;j++)box(.285*t,.71-j*.037,0,.007,.012,.205,trim,'metal');
    }
    box(0,.951,.227,.467,.103,.026,navy);
    box(0,1.016,.25,.491,.031,.1,trim,'metal',.19);
    box(0,.953,.243,.38,.044,.011,C.ink);
    light(0,.921,.245,.348,.008,trim);
    box(0,.611,.221,.45,.418,.019,navy);
    box(0,.611,.235,.418,.384,.02,body);
    for(const y of [.49,.73])cyl(-.205,y,.253,.016,.077,trim);
    cyl(.154,.571,.25,.033,.019,trim,Math.PI/2);
    print(.154,.571,.261,.008,.03,navy);
    print(0,.719,.247,.226,.138,cream);
    for(const k of [-1,1]){
      print(.053*k,.744,.25,.133,.013,body,k*.604);
      print(.076*k,.68,.249,.078,.009,body,-k*.695);
    }
    box(-.028,.536,.25,.224,.098,.012,cream);
    for(let i=0;i<3;i++)print(-.028,.557-i*.022,.258,.166-i*.02,.008,i?navy:0xc34734);
    RetailModels.word(print,'POST',0,1.116,.224,.076,cream);
    addPool(P.group,C.amber,1.5,.02);
    return {pool:C.amber};
  }

  function buildParcel(rec, P){
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(1.58, 1.96, 0.62, 0, 1.02, 0, 0x22313a);
    s.box(1.64, 0.10, 0.68, 0, 2.04, 0, C.ink);
    const doorCols = [0x2f444f, 0x344a55, 0x2a3d47, 0x38505a];
    for (let r = 0; r < 4; r++){
      for (let c = 0; c < 4; c++){
        const w = 0.31, h = 0.33;
        s.box(w, h, 0.04, -0.54 + c * 0.36, 0.42 + r * 0.40, 0.33, doorCols[(r + c) % 4]);
        s.box(0.20, 0.025, 0.02, -0.54 + c * 0.36, 0.29 + r * 0.40, 0.36, C.metal);
      }
    }
    glass.box(0.40, 0.24, 0.03, 0.36, 1.62, 0.34, C.glass);
    g.box(0.34, 0.16, 0.02, 0.36, 1.62, 0.37, C.cyan);
    /* 可弹开的小柜门（命中帧开，动画结束自己合上） */
    const door = new THREE.Group();
    door.position.set(0.23, 1.34, 0.355);
    const dk = new Kit();
    dk.box(0.26, 0.20, 0.03, 0.13, 0, 0, 0x2f444f);
    dk.box(0.06, 0.025, 0.02, 0.22, 0, 0.03, C.metal);
    const dm = kitMesh(dk, MAT.solid, 'parcelDoor');
    if (dm) door.add(dm);
    P.group.add(door);
    rec.parts.door = door;
    for (let i = 0; i < 5; i++) s.box(0.06, 0.02, 0.02, -0.58 + i * 0.07, 1.84, 0.35, C.metal);
    addPool(P.group, C.cyan, 2.4, 0.02);
    return { pool: C.cyan };
  }

  function buildBike(rec, P){
    const s=P.solid,g=P.glow,v=rec.variant.tint;
    s.add(RoadModels.bicycle(v,record,s,.12,0),.12,0,0,1,1,1,0,0,0,0xffffff);
    // 车筐和座杆之间留出前轮的转向空间。
    s.box(.304,.019,.25,.12,.708,.525,0x475451);
    for(const k of [-1,1]){
      s.box(.306,.015,.017,.12,.905,.525+k*.123,0x475451);
      s.box(.017,.015,.259,.12+k*.146,.905,.525,0x475451);
      for(let j=-2;j<=2;j++){
        s.box(.009,.204,.008,.12+j*.072,.805,.525+k*.123,0x536160);
        s.box(.008,.204,.009,.12+k*.146,.805,.525+j*.054,0x536160);
      }
    }
    s.box(.056,.056,.124,.12,.745,.373,0x475451);
    g.box(.083,.045,.024,.12,.883,.667,C.warm);
    // 停车桩
    s.box(0.22, 0.72, 0.22, 0.62, 0.38, 0.04, 0x2a343a);
    g.box(0.14, 0.12, 0.02, 0.62, 0.58, 0.16, C.acid);
    s.box(0.06, 0.36, 0.04, 0.44, 0.42, 0.04, C.metal);
    addPool(P.group, v, 2.2, 0.02);
    return { pool: v };
  }

  function buildHydrant(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.13, 0.52, 0, 0.34, 0, C.deep, 10);
    s.cyl(0.19, 0.08, 0, 0.08, 0, 0x7a2a20, 10);
    s.sphere(0.15, 0, 0.64, 0, C.deep);
    s.cyl(0.07, 0.09, 0, 0.72, 0, 0x6a241c, 8);
    s.cyl(0.06, 0.28, 0, 0.44, 0, C.deep, 8, 0, 0, Math.PI / 2);
    s.cyl(0.09, 0.04, -0.17, 0.44, 0, 0x8a3a2c, 8, 0, 0, Math.PI / 2);
    s.cyl(0.09, 0.04, 0.17, 0.44, 0, 0x8a3a2c, 8, 0, 0, Math.PI / 2);
    g.box(0.10, 0.05, 0.02, 0, 0.52, 0.14, C.warm);
    // 水柱（默认隐藏）
    const jet = new THREE.Group();
    jet.position.set(0.0, 0.55, 0.18);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.09, 1.1, 8, 1, true), new THREE.MeshBasicMaterial({
      color: 0xbfe8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    }));
    mesh.position.y = 0.55;
    mesh.rotation.x = 0.32;
    jet.add(mesh);
    jet.visible = false;
    P.group.add(jet);
    rec.parts.jet = jet;
    // 积水
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), new THREE.MeshBasicMaterial({
      color: 0x2a5a72, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false
    }));
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.y = 0.035;
    puddle.visible = false;
    P.group.add(puddle);
    rec.parts.puddle = puddle;
    addPool(P.group, C.cyan, 1.8, 0.02);
    return { pool: C.cyan };
  }

  function buildCone(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.34, 0.05, 0.34, 0, 0.03, 0, 0x2a2018);
    s.cone(0.17, 0.62, 0, 0.36, 0, 0xd9742a);
    s.cyl(0.115, 0.09, 0, 0.42, 0, C.cream, 10);
    g.box(0.05, 0.05, 0.02, 0, 0.20, 0.15, C.amber);
    addPool(P.group, C.amber, 1.2, 0.02);
    return { pool: C.amber };
  }

  function buildPhone(rec,P){
    record(P.solid,0,0,.95,.94,0,.14);
    record(P.solid,0,0,1,1,2.17,2.5);
    for(const k of [-1,1]){
      record(P.solid,0,.42*k,.91,.08,.14,2.17);
      record(P.solid,-.42,.42*k,.08,.08,.14,2.17);
    }
    record(P.solid,.42,0,.08,.8,.14,2.17);
    record(P.solid,0,-.248,.615,.292,.93,1.905);
    RetailModels.phone(retailKit(P),0xb52c2c);
    addPool(P.group,C.warm,2.2,.02);
    return {pool:C.warm};
  }

  function buildATM(rec,P){
    const {box,cyl,print,light}=retailKit(P);
    const navy=0x173346,edge=0x0c202e,alloy=0x96b1bd,mint=0x50ecc1,trim=0x128882;
    record(P.solid,0,0,.86,.68,0,1.82);
    record(P.solid,0,.35,.82,.16,.65,1.09);
    record(P.solid,0,0,.92,.74,1.76,1.89);
    // 上半部退进机身，左右折边和檐口围出屏幕遮光罩。
    box(0,.06,0,.824,.12,.62,edge,'metal');
    box(0,.539,-.006,.86,.938,.668,navy);
    box(0,1.367,-.065,.86,.812,.55,navy);
    box(0,1.367,.216,.752,.612,.045,alloy,'metal');
    box(0,1.847,0,.92,.086,.74,edge);
    box(0,1.722,.291,.883,.168,.165,trim);
    RetailModels.word(print,'ATM',0,1.723,.377,.115,0xf7ffef);
    for(const s of [-1,1]){
      box(.396*s,1.35,.262,.071,.674,.202,navy);
      box(.396*s,1.35,.364,.024,.627,.011,alloy,'metal');
      light(s*.292,1.723,.377,.143,.015,mint);
      box(s*.43,1.721,-.031,.012,.162,.586,trim);
      box(s*.431,.595,-.072,.011,.714,.444,edge);
      box(s*.437,.595,-.072,.01,.683,.409,navy);
      for(let j=0;j<6;j++)box(s*.445,.727+.027*j,-.072,.009,.012,.31,edge);
    }
    light(0,1.612,.259,.622,.019,0xdff9e4);
    box(-.072,1.35,.251,.528,.398,.057,edge);
    print(-.072,1.35,.282,.408,.318,0x085979);
    print(-.072,1.463,.284,.408,.092,0x107e95);
    print(-.231,1.463,.286,.049,.034,0xe9faff);
    print(-.231,1.47,.288,.049,.008,edge);
    print(-.121,1.471,.286,.128,.013,0xe9faff);
    print(-.14,1.446,.286,.09,.008,mint);
    print(.081,1.463,.286,.036,.036,mint,0,true);
    for(const s of [-1,1])for(let j=0;j<3;j++){
      const y=1.384-j*.078;
      box(-.072+s*.235,y,.287,.036,.038,.018,alloy,'metal');
      print(-.072+s*.114,y,.284,.148,.054,0x1797ac);
      print(-.072+s*.129,y,.286,.085-j*.018,.012,0xd5f4f3);
      for(const t of [-1,1])print(-.072+s*.071,y+t*.005,.286,.017,.006,mint,s*t*.78);
    }
    print(-.072,1.35,.29,.41,.32,0x316a82,0,false,0,'glass');
    // 凭条口、银行卡导向槽和读卡指示灯
    for(const y of [1.472,1.263]){
      box(.272,y,.253,.153,.096,.045,navy);
      box(.272,y,.281,.132,.057,.023,y>1.4?alloy:trim);
      print(.272,y,.295,.111,.016,edge);
      light(.272,y+.052,.277,.091,.009,mint);
    }
    box(.272,1.441,.312,.088,.005,.055,C.paper,'solid',.59);
    // 斜面键盘。按键沿同一个斜面排布，左右有遮挡板。
    const a=.36,cs=Math.cos(a),sn=Math.sin(a);
    box(0,1.013,.327,.793,.079,.249,edge,'metal',a);
    for(const s of [-1,1])box(s*.181,1.092,.333,.023,.132,.209,navy,'solid',a);
    const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
    const segments={a:[0,1],b:[1,.5],c:[1,-.5],d:[0,-1],e:[-1,-.5],f:[-1,.5],g:[0,0]};
    for(let j=0;j<4;j++)for(let k=0;k<4;k++){
      const t=(j-1.5)*.05,x=(k-1.5)*.076;
      const c=k<3?0xbecdd1:[0xec493a,0xf7ba43,alloy,0x42c581][j];
      box(x,1.013+.049*cs-t*sn,.327+.049*sn+t*cs,.059,.021,.038,c,'metal',a);
      const digit=k===3?null:j<3?j*3+k+1:k===1?0:null;
      if(digit==null)continue;
      for(const segment of digits[digit]){
        const [dx,dy]=segments[segment],z=t-dy*.011;
        print(x+dx*.007,1.013+.061*cs-z*sn,.327+.061*sn+z*cs,
          dx?.0035:.016,dx?.012:.0035,edge,0,false,0,'solid',a-Math.PI/2);
      }
    }
    // 保险柜门、铰链、出钞挡板与锁芯
    box(0,.522,.33,.77,.766,.029,edge);
    box(0,.521,.347,.73,.72,.019,0x28495b,'metal');
    for(const y of [.286,.764])cyl(-.363,y,.363,.019,.109,alloy);
    box(0,.726,.373,.542,.167,.048,edge);
    box(0,.733,.402,.467,.087,.019,0x061117);
    box(0,.683,.411,.484,.022,.064,alloy,'metal');
    light(0,.798,.399,.362,.013,mint);
    cyl(.274,.424,.363,.045,.025,alloy,Math.PI/2);
    print(.274,.424,.378,.011,.042,edge);
    box(-.196,.336,.36,.195,.095,.009,alloy,'metal');
    for(let j=0;j<3;j++)print(-.196,.313+.022*j,.367,j===2?.109:.157,.009,edge);
    box(0,.91,-.346,.724,1.462,.025,edge,'metal');
    box(0,.91,-.361,.683,1.42,.016,0x365262,'metal');
    for(let j=0;j<7;j++)box(0,1.216+j*.034,-.372,.44,.015,.008,edge);
    addPool(P.group,C.cyan,2.2,.02);
    return {pool:C.cyan};
  }

  function buildPiano(rec,P){
    const {box,cyl,light,tube,print}=retailKit(P);
    const oak=0x7e4027,walnut=0x49221c,black=0x21171b,gilt=0xe0ac5e,ivory=0xffefd2;
    record(P.solid,0,-.128,1.36,.539,.055,1.29);
    record(P.solid,0,.268,1.398,.314,.64,.805);
    box(0,.683,-.132,1.346,1.182,.51,walnut,'wood');
    box(0,1.292,-.127,1.433,.067,.586,oak,'wood');
    box(0,1.251,-.119,1.405,.021,.555,gilt,'metal');
    box(0,.136,-.114,1.39,.1,.558,oak,'wood');
    for(const [y,h] of [[.414,.401],[1.046,.312]]){
      box(0,y,.126,1.179,h,.034,black,'wood');
      box(0,y,.144,1.148,h-.033,.024,oak,'wood');
      box(0,y,.159,1.098,h-.077,.012,walnut,'wood');
    }
    for(const k of [-1,1]){
      const x=k*.639;
      record(P.solid,x,.316,.095,.125,.054,.698);
      box(x,.109,.022,.117,.103,.762,walnut,'wood');
      box(x,.383,.312,.078,.476,.083,oak,'wood');
      for(const y of [.194,.566,.621])box(x,y,.312,.094,.023,.099,gilt,'metal');
      for(const z of [-.322,.331])cyl(x,.056,z,.054,.071,gilt,0,Math.PI/2);
      box(x,.703,.254,.108,.172,.314,oak,'wood');
      box(x,.989,.149,.094,.489,.108,oak,'wood');
      box(x,.994,.206,.026,.422,.014,gilt,'metal');
      box(k*.67,.705,-.12,.025,.979,.389,oak,'wood');
      box(k*.684,.704,-.12,.011,.918,.326,walnut,'wood');
    }
    for(let i=-2;i<=2;i++)box(i*.282,.686,-.397,.064,1.077,.047,oak,'wood');
    // 从 A0 到 C8。黑键位于相邻白键之间，B/C 和 E/F 之间留空。
    box(0,.68,.268,1.393,.083,.326,walnut,'wood');
    box(0,.715,.429,1.37,.015,.014,gilt,'metal');
    box(0,.8,.164,1.193,.127,.056,black);
    box(0,.753,.196,1.167,.024,.012,0xaf2538,'cloth');
    const pitch=1.162/52;
    for(let i=0;i<52;i++){
      const x=(i-25.5)*pitch;
      box(x,.74,.302,pitch-.0014,.031,.218,ivory);
      if(i<51&&i%7!==1&&i%7!==4)box(x+pitch/2,.773,.263,.0129,.037,.129,black);
    }
    for(const k of [-1,0,1]){
      box(k*.067,.148,.178,.044,.041,.073,black);
      box(k*.067,.135,.23,.036,.026,.136,gilt,'metal',.1);
      box(k*.067,.124,.298,.05,.021,.059,gilt,'metal');
    }
    // 黄铜谱架、展开的乐谱夹与遮光琴灯。
    box(0,.888,.206,.674,.032,.124,oak,'wood');
    box(0,1.026,.187,.517,.257,.027,black,'wood');
    for(const k of [-1,1]){
      box(k*.119,1.026,.206,.231,.24,.012,ivory);
      for(let j=0;j<3;j++)for(let i=0;i<5;i++)
        print(k*.119,1.113-j*.073-i*.008,.214,.187,.002,0x775530);
    }
    tube(gilt,.012,[[0,1.321,-.063],[0,1.407,-.048],[0,1.456,.03],[0,1.456,.209]]);
    box(0,1.44,.212,.442,.077,.111,0x175749,'metal');
    light(0,1.411,.269,.389,.014,C.warm);
    addPool(P.group,C.warm,2.6,.02);
    return {pool:C.warm};
  }

  function buildNewsstand(rec,P){
    const {box,cyl,print,light}=retailKit(P);
    const body=0x285456,dark=0x15343c,oak=0xa15e32,brass=0xe3ae58,cream=0xffedc7;
    record(P.solid,0,0,1.9,.86,0,1.93);
    record(P.solid,0,.456,1.78,.112,.36,1.6);
    record(P.solid,0,.491,1.91,.315,1.76,1.94);
    record(P.solid,0,0,1.96,.92,1.93,2.07);
    box(0,.074,0,1.901,.148,.857,dark,'metal');
    box(0,1,-.113,1.89,1.821,.634,body);
    box(0,.266,.312,1.889,.346,.236,body);
    box(0,1.753,.313,1.891,.372,.234,body);
    box(0,1.011,.216,1.753,1.21,.032,dark,'wood');
    for(const s of [-1,1]){
      box(s*.892,1.009,.318,.114,1.77,.242,body);
      box(s*.9,1.007,.445,.025,1.667,.018,brass,'metal');
      box(s*.946,1.066,-.022,.025,1.238,.633,dark);
      box(s*.96,1.066,-.022,.018,1.172,.581,oak,'wood');
      // 侧面的橱窗海报
      const side=(x,y,z,w,h,c,r,disc)=>print(s*(.971+z),y,-.022-s*x,w,h,c,r,disc,s*Math.PI/2);
      RetailModels.cover(side,s<0?2:1,0,1.066,0,.524,.791);
      for(const y of [.596,1.532])box(s*.971,y,-.022,.023,.034,.577,brass,'metal');
      for(const z of [-.403,.407])box(s*.941,.997,z,.036,1.8,.047,dark,'metal');
      box(s*.436,.997,-.441,.832,1.654,.031,dark);
      box(s*.436,.997,-.464,.773,1.593,.021,body);
      box(s*.436,1.277,-.48,.631,.682,.013,0x193344);
      box(s*.436,1.277,-.493,.032,.682,.018,brass);
      box(s*.109,.826,-.491,.047,.151,.034,brass,'metal');
      box(s*.429,.253,.436,.811,.188,.021,dark);
      box(s*.429,.253,.451,.768,.149,.013,body);
      box(s*.429,.282,.469,.147,.021,.029,brass,'metal');
    }
    // 三层阶梯陈列架。前沿有挡杆，下层是整摞对折的日报。
    for(let r=0;r<3;r++){
      const y=.411+.399*r,z=.421-.048*r;
      box(0,y,z-.046,1.714,.042,.228,oak,'wood');
      box(0,y,z+.071,1.717,.025,.018,brass,'metal');
      for(let i=0;i<4;i++){
        const x=(i-1.5)*.408,id=[[0,4,2,0],[3,2,5,4],[1,0,3,2]][r][i];
        const h=.313+.014*((i+2*r)%3),w=.291+.016*((r+i)%2);
        box(x,y+.021+h/2,z-.046,w,h,.091,C.paper);
        if(!r)for(let k=0;k<3;k++)box(x,y+.019+h/2,z-.081+k*.027,w+.008,h-.027,.004,0xbdaa86);
        RetailModels.cover(print,id,x,y+.021+h/2,z+.002,w,h);
      }
      cyl(0,y+.079,z+.046,.009,1.652,brass,0,Math.PI/2);
      for(const s of [-1,1])box(s*.817,y+.055,z+.045,.022,.082,.027,brass,'metal');
    }
    // 灯泡装在檐底，招牌与条纹布篷分别占一层。
    box(0,1.989,.018,1.962,.158,.987,dark,'metal');
    box(0,2.069,.019,1.989,.036,1.015,brass,'metal');
    box(0,1.995,.524,1.775,.139,.04,body);
    RetailModels.word(print,'NEWS',0,1.994,.549,.107,cream);
    for(const s of [-1,1])light(s*.535,1.994,.549,.437,.013,brass);
    for(let i=0;i<9;i++){
      const x=(i-4)*.208,c=i%2?cream:0xd7642d;
      box(x,1.857,.512,.208,.039,.323,c,'solid',.32);
      box(x,1.775,.659,.208,.078,.024,c);
      print(x,1.738,.672,.207,.071,c,0,true);
    }
    for(let i=0;i<6;i++){
      const x=(i-2.5)*.298;
      cyl(x,1.744,.478,.018,.257,dark);
      cyl(x,1.608,.478,.034,.032,brass);
      P.glow.sphere(.031,x,1.575,.478,C.warm);
    }
    addPool(P.group,C.amber,3,.02);
    return {pool:C.amber};
  }

  function buildManhole(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.52, 0.06, 0, 0.03, 0, 0x262c2e, 16);
    const cover = new THREE.Group();
    const ck = new Kit();
    ck.cyl(0.42, 0.05, 0, 0, 0, 0x3a4245, 16);
    for (let i = 0; i < 5; i++) ck.box(0.36, 0.015, 0.03, 0, 0.03, -0.18 + i * 0.09, 0x1c2224);
    const cm = kitMesh(ck, MAT.solid, 'cover');
    if (cm) cover.add(cm);
    cover.position.set(0, 0.07, 0);
    P.group.add(cover);
    rec.parts.cover = cover;
    const glowRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.52, 20), new THREE.MeshBasicMaterial({
      color: 0x7dffb0, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    }));
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.08;
    P.group.add(glowRing);
    rec.parts.ring = glowRing;
    g.box(0.06, 0.03, 0.02, 0, 0.08, 0.50, C.green);
    addPool(P.group, C.green, 1.6, 0.02);
    return { pool: C.green };
  }

  function buildBarrier(rec, P){
    const s = P.solid, g = P.glow;
    const v = 0xd9742a;
    for (const dx of [-0.62, 0.62]){
      s.box(0.08, 0.90, 0.08, dx, 0.45, 0, 0x3a4448);
      s.box(0.36, 0.06, 0.10, dx, 0.04, 0, 0x222a2e);
    }
    for (let i = 0; i < 4; i++) s.box(0.34, 0.20, 0.07, -0.51 + i * 0.34, 0.76, 0, i % 2 ? C.cream : v);
    s.box(1.40, 0.05, 0.09, 0, 0.60, 0, 0x3a4448);
    g.box(0.10, 0.10, 0.02, 0.62, 0.94, 0.06, C.amber);
    g.box(0.04, 0.04, 0.02, -0.62, 0.94, 0.06, C.red);
    addPool(P.group, v, 1.8, 0.02);
    return { pool: v };
  }
  function buildShopCounter(rec,P){
    const s=P.solid,v=rec.variant.tint,wood=0x935635,porcelain=0xfff2d6;
    s.box(1.72,.88,.68,0,.44,0,wood);
    for(let i=-4;i<=4;i++)s.box(.16,.68,.04,i*.18,.46,.35,v);
    s.box(1.85,.08,.8,0,.92,0,0x402e28);
    if(rec.variant.key==='bao'){
      for(const x of [-.51,0,.51]){
        const n=x===0?1:2;
        for(let i=0;i<n;i++){
          s.cyl(.227,.14,x,1.03+i*.14,0,0xe6ae64,16);
          s.cyl(.236,.022,x,1.09+i*.14,0,wood,16);
        }
        for(const [dx,dz] of [[-.09,.06],[.09,.06],[0,-.095]]){
          s.sphere(.082,x+dx,.99+n*.14,dz,porcelain);
          s.cone(.043,.05,x+dx,1.075+n*.14,dz,porcelain);
        }
      }
    }else if(rec.variant.key==='tea'){
      s.box(1.34,.055,.56,0,.99,0,0xb87742);
      s.sphere(.16,-.33,1.15,0,0x9b4933);
      s.cyl(.115,.04,-.33,1.29,0,wood,12);
      s.sphere(.036,-.33,1.33,0,wood);
      s.cyl(.047,.23,-.13,1.19,0,0x9b4933,8,0,0,-1);
      s.ring(.102,-.51,1.16,0,wood,0,Math.PI/2);
      for(const x of [.12,.33,.54])for(const z of [-.12,.12]){
        s.cyl(.072,.078,x,1.055,z,porcelain,12);
        s.cyl(.061,.006,x,1.095,z,0xb06328,12);
      }
    }else{
      for(const x of [-.52,0,.52]){
        s.cyl(.19,.13,x,1.03,0,v,14);
        s.sphere(.17,x,1.11,0,0xe8faff);
        for(let i=0;i<7;i++)s.sphere(.031,x+.09*Math.cos(i),1.26,.09*Math.sin(i),0x902c43);
        s.cyl(.014,.29,x+.13,1.32,0,0xed8298,6,0,0,-.36);
      }
      P.glass.box(1.78,.47,.025,0,1.2,.34,0xbdedfa);
    }
    P.glow.box(1.62,.032,.02,0,.84,.38,v);
    addPool(P.group,v,1.7,.02);
  }

  function buildCoffeeCounter(rec, P){
    if(rec.variant.effect)return buildShopCounter(rec,P);
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(1.28, 0.92, 0.62, 0, 0.48, 0, C.wood2);
    s.box(1.22, 0.62, 0.04, 0, 0.46, 0.33, 0x3a281c);
    s.box(1.44, 0.06, 0.76, 0, 0.99, 0.02, 0x2a2018);
    /* 两把高脚凳：让它在 390 竖屏里也读成“咖啡吧台”，不是售货机 */
    for (const dx of [-0.38, 0.38]){
      s.cyl(0.15, 0.05, dx, 0.34, 0.62, 0x2a2018, 10);
      s.cyl(0.045, 0.30, dx, 0.17, 0.62, 0x5a4a3a, 8);
      s.cyl(0.13, 0.04, dx, 0.05, 0.62, 0x1a1512, 10);
    }
    s.box(0.52, 0.42, 0.40, -0.28, 1.20, -0.02, C.metal);
    s.box(0.42, 0.10, 0.32, -0.28, 1.42, -0.02, 0x2c363c);
    g.box(0.30, 0.06, 0.02, -0.28, 1.36, 0.18, C.warm);
    s.cyl(0.04, 0.16, -0.10, 1.14, 0.18, C.metal);
    s.box(0.12, 0.06, 0.10, -0.10, 1.05, 0.18, 0x1a1e20);
    for (let i = 0; i < 3; i++) s.cyl(0.05, 0.13, 0.18 + i * 0.12, 1.06, 0.10, C.cream);
    s.box(0.30, 0.06, 0.30, 0.34, 1.00, -0.10, 0x2a3a40);
    g.box(1.10, 0.05, 0.03, 0, 1.02, 0.34, C.warm);
    glass.box(0.50, 0.30, 0.03, -0.28, 1.20, 0.19, 0xcfe8f0);
    /* 后吧台 + 菜单灯箱 + 甜点柜：390 宽下也能一眼认出是咖啡柜台 */
    s.box(0.05, 0.72, 0.05, -0.54, 1.33, -0.20, C.wood);
    s.box(0.05, 0.72, 0.05, 0.54, 1.33, -0.20, C.wood);
    s.box(1.16, 0.05, 0.26, 0, 1.69, -0.20, C.wood2);
    g.box(0.96, 0.24, 0.02, 0, 1.82, -0.07, C.warm);
    s.box(1.00, 0.30, 0.04, 0, 1.82, -0.09, 0x241a12);
    for (let i = 0; i < 3; i++) s.cyl(0.045, 0.10, -0.30 + i * 0.12, 1.77, -0.18, C.cream);
    s.box(0.40, 0.12, 0.34, 0.32, 1.03, 0.12, 0x2a3032);
    glass.box(0.42, 0.28, 0.36, 0.32, 1.22, 0.12, 0xcfe8f0);
    s.box(0.10, 0.06, 0.10, 0.25, 1.12, 0.14, C.amber);
    s.box(0.10, 0.05, 0.10, 0.39, 1.11, 0.14, 0xd8b48a);
    addPool(P.group, C.warm, 2.2, 0.02);
    return { pool: C.warm };
  }
  function buildNewsRack(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.78, 1.10, 0.30, 0, 0.62, 0, 0x3a4042);
    for (let r = 0; r < 3; r++){
      s.box(0.72, 0.04, 0.28, 0, 0.38 + r * 0.30, 0.02, 0x2a3032);
      for (let c = 0; c < 2; c++) s.plane(0.28, 0.24, -0.18 + c * 0.36, 0.54 + r * 0.30, 0.16, c ? 0xd8c8a8 : 0xe8dfc8, 0, -0.22);
    }
    g.box(0.60, 0.10, 0.02, 0, 1.10, 0.16, C.amber);
    s.box(0.82, 0.05, 0.34, 0, 1.18, 0, 0x22282a);
    addPool(P.group, C.amber, 1.6, 0.02);
    return { pool: C.amber };
  }
  function buildPowerBank(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.66, 1.46, 0.34, 0, 0.76, 0, 0x25313a);
    s.box(0.70, 0.08, 0.38, 0, 1.52, 0, C.ink);
    for (let r = 0; r < 4; r++){
      s.box(0.46, 0.08, 0.05, 0, 0.42 + r * 0.22, 0.18, 0x11181c);
      g.box(0.10, 0.03, 0.02, -0.14, 0.42 + r * 0.22, 0.21, C.green);
    }
    g.box(0.40, 0.16, 0.02, 0, 1.22, 0.18, C.cyan);
    s.box(0.46, 0.20, 0.06, 0, 1.22, 0.15, 0x101a20);
    const door = new THREE.Group();
    door.position.set(-0.28, 0.30, 0.195);
    const dk = new Kit();
    dk.box(0.56, 0.34, 0.025, 0.28, 0, 0, 0x1a252c);
    dk.box(0.10, 0.03, 0.02, 0.48, 0, 0.02, C.green);
    const dm = kitMesh(dk, MAT.solid, 'bankDoor');
    if (dm) door.add(dm);
    P.group.add(door);
    rec.parts.door = door;
    addPool(P.group, C.cyan, 1.6, 0.02);
    return { pool: C.cyan };
  }
  function buildDoorButton(rec, P){
    const s = P.solid, g = P.glow;
    if(rec.mounted){
      // 嵌在靠门把手一侧的门框内，盖板不伸到开口中间。
      s.box(.098,.194,.036,0,1.12,0,C.ink);
      s.box(.078,.095,.016,0,1.108,.019,0x24323b);
      g.cyl(.027,.009,0,1.108,.03,C.green,12,0,Math.PI/2,0);
      g.box(.043,.008,.005,0,1.185,.021,C.warm);
      return;
    }
    s.box(0.24, 0.34, 0.07, 0, 1.25, 0, 0x2e3a42);
    s.box(0.16, 0.16, 0.03, 0, 1.25, 0.045, 0x151d22);
    g.cyl(0.055, 0.035, 0, 1.25, 0.075, C.green, 12, 0, Math.PI / 2, 0);
    g.box(0.10, 0.03, 0.02, 0, 1.37, 0.05, C.warm);
    /* 不是每个门边都有可贴的墙：加一根细立柱，按钮不会悬空 */
    s.box(0.07, 1.12, 0.07, 0, 0.56, -0.01, 0x1a2226);
    s.cyl(0.14, 0.05, 0, 0.025, -0.01, 0x2a3034, 10);
  }
  function buildFireCabinet(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.78, 1.02, 0.32, 0, 0.54, 0, 0xa83b2c);
    s.box(0.82, 0.06, 0.36, 0, 1.07, 0, 0x7a2a20);
    s.cyl(0.10, 0.52, -0.16, 0.55, 0.02, 0xd94a3a, 10);
    s.cyl(0.05, 0.12, -0.16, 0.86, 0.02, 0x2a3032, 8);
    s.box(0.22, 0.06, 0.16, -0.16, 0.30, 0.02, 0x2a3032);
    g.box(0.20, 0.08, 0.02, 0, 1.02, 0.19, C.cream);
    s.box(0.04, 0.18, 0.04, 0.30, 0.62, 0.18, C.metal);
    g.box(0.46, 0.04, 0.02, 0, 0.16, 0.19, C.red);
    /* 玻璃门：左侧合页，命中后弹开 */
    const door = new THREE.Group();
    door.position.set(-0.39, 0.56, 0.17);
    const dk = new Kit();
    dk.box(0.72, 0.84, 0.03, 0.36, 0.02, 0, 0xcfe8f0);
    dk.box(0.04, 0.84, 0.04, 0.02, 0.02, 0, C.cream);
    dk.box(0.04, 0.84, 0.04, 0.70, 0.02, 0, C.cream);
    dk.box(0.72, 0.04, 0.04, 0.36, 0.42, 0, C.cream);
    dk.box(0.72, 0.04, 0.04, 0.36, -0.38, 0, C.cream);
    dk.box(0.06, 0.16, 0.04, 0.60, 0.04, 0.04, C.metal);
    const dm = kitMesh(dk, MAT.glass, 'fireDoor');
    if (dm) door.add(dm);
    P.group.add(door);
    rec.parts.door = door;
    addPool(P.group, C.red, 1.8, 0.02);
    return { pool: C.red };
  }
  function buildElevatorButton(rec, P){
    if(rec.form==='gallery'){
      P.glow.box(.067,.205,.037,0,1.435,0,0xffda8e);
      return;
    }
    const s = P.solid, g = P.glow;
    if(rec.mounted){
      // CI3 已把召唤面板装在门套上。这里只点亮原有两枚按键。
      for(const dy of [-1,1])g.box(.034,.032,.003,0,.879+dy*.05,.002,C.warm);
      return;
    }
    s.box(0.20, 0.42, 0.07, 0, 1.30, 0, 0x2e3a42);
    s.box(0.12, 0.10, 0.04, 0, 1.38, 0.05, 0x151d22);
    s.box(0.12, 0.10, 0.04, 0, 1.22, 0.05, 0x151d22);
    g.box(0.10, 0.045, 0.02, 0, 1.40, 0.08, C.amber);
    g.box(0.10, 0.045, 0.02, 0, 1.22, 0.08, C.warm);
    g.box(0.05, 0.05, 0.02, 0, 1.30, 0.08, C.green);
    s.box(0.06, 1.20, 0.06, 0, 0.60, -0.01, 0x1a2226);
    s.cyl(0.13, 0.05, 0, 0.025, -0.01, 0x2a3034, 10);
  }
  function buildPlantPot(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.26, 0.40, 0, 0.22, 0, 0x8a5a3a, 10);
    s.cyl(0.29, 0.06, 0, 0.44, 0, 0xa8764e, 10);
    s.cyl(0.23, 0.04, 0, 0.46, 0, 0x3a2a1e, 10);
    s.cyl(0.04, 0.42, 0, 0.66, 0, 0x5a4030, 6);
    for (let i = 0; i < 7; i++){
      const a = i / 7 * Math.PI * 2;
      s.cone(0.13, 0.44, Math.cos(a) * 0.16, 0.90 + (i % 2) * 0.10, Math.sin(a) * 0.16, i % 2 ? 0x4a7a4a : 0x5a8a52, a, 0, 0.8);
    }
    if(rec.variant.key==='rose'||rec.variant.key==='daisy'){
      for(let i=0;i<5;i++){
        const x=.18*Math.cos(i*1.257),z=.18*Math.sin(i*1.257),y=1.1+.08*(i%2);
        s.cyl(.014,.36,x,y-.18,z,0x448449,5);
        for(let j=0;j<6;j++)s.sphere(.044,x+.063*Math.cos(j*1.047),y,z+.063*Math.sin(j*1.047),rec.variant.tint);
        g.sphere(.046,x,y+.026,z,0xffae36);
      }
    }else g.sphere(0.05, 0, 1.14, 0, 0x9cffb0);
    addPool(P.group, 0x7fd6a8, 1.4, 0.02);
    return { pool: 0x7fd6a8 };
  }
  function buildDeskBell(rec, P){
    const s = P.solid, g = P.glow;
    /* 落地小台座，保证从站立视角也看得见；不是悬空的小点 */
    s.cyl(0.24, 0.05, 0, 0.025, 0, 0x2a2018, 14);
    s.cyl(0.13, 0.34, 0, 0.22, 0, 0x3a2a1e, 10);
    s.cyl(0.21, 0.04, 0, 0.41, 0, 0x2a2018, 14);
    s.sphere(0.17, 0, 0.50, 0, 0xc8a040);
    s.cyl(0.045, 0.09, 0, 0.65, 0, 0x8a6a20, 8);
    g.ring(0.13, 0, 0.51, 0, 0xffd27a, 0, Math.PI / 2, 0);
  }
  function buildDrawerUnit(rec, P){
    const s = P.solid;
    s.box(0.78, 0.92, 0.50, 0, 0.48, 0, 0x3a4042);
    s.box(0.82, 0.05, 0.54, 0, 0.95, 0, 0x2a3032);
    s.box(0.06, 0.92, 0.06, -0.40, 0.48, -0.20, C.metal);
    s.box(0.06, 0.92, 0.06, 0.40, 0.48, -0.20, C.metal);
    /* 三层抽屉做成独立子件：命中后整组滑出 */
    const drawer = new THREE.Group();
    const dk = new Kit(), dg = new Kit();
    for (let i = 0; i < 3; i++){
      dk.box(0.66, 0.22, 0.04, 0, 0.28 + i * 0.26, 0.26, i === 1 ? 0x4a5254 : 0x424a4c);
      dk.box(0.20, 0.035, 0.03, 0, 0.28 + i * 0.26, 0.30, C.metal);
      dg.box(0.06, 0.02, 0.02, 0.24, 0.34 + i * 0.26, 0.29, C.amber);
    }
    const dm = kitMesh(dk, MAT.solid, 'drawers');
    if (dm) drawer.add(dm);
    const dgm = kitMesh(dg, MAT.glow, 'drawerGlow');
    if (dgm) drawer.add(dgm);
    P.group.add(drawer);
    rec.parts.drawer = drawer;
    addPool(P.group, C.amber, 1.6, 0.02);
    return { pool: C.amber };
  }
  function buildWaterDispenser(rec, P){
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(0.50, 1.02, 0.48, 0, 0.53, 0, 0xdfe4e2);
    s.box(0.54, 0.06, 0.52, 0, 1.06, 0, 0xb8c0bc);
    glass.cyl(0.20, 0.44, 0, 1.28, 0, 0x8fd6e8, 12);
    s.cyl(0.06, 0.08, 0, 1.52, 0, 0x4a6a78, 8);
    s.box(0.20, 0.14, 0.06, 0, 0.86, 0.26, 0x2a3438);
    s.box(0.06, 0.10, 0.04, -0.05, 0.74, 0.28, C.red);
    s.box(0.06, 0.10, 0.04, 0.05, 0.74, 0.28, 0x3a7ac8);
    g.box(0.10, 0.04, 0.02, 0, 0.94, 0.30, C.green);
    s.box(0.30, 0.03, 0.22, 0, 0.62, 0.30, 0x9aa4a8);
    addPool(P.group, 0x7fd6ff, 1.6, 0.02);
    return { pool: 0x7fd6ff };
  }

  function buildActivity(rec,P){
    if(rec.form==='gallery')return PlanningFit.device(rec,P);
    const s=P.solid,g=P.glow,{model,tint:v}=rec.variant;
    if(model==='scope'&&rec.form==='binocular'){
      const color=c=>parseInt(c.slice(1),16);
      observationBinoculars({
        d:(c,x,y,z,r,h,n)=>s.cyl(r,h,x,y,z,color(c),n),
        b:(c,x,y,z,w,h,d)=>s.box(w,h,d,x,y,z,color(c)),
        tube(c,[x,y,z],[u,v,w],r,n){
          const dx=u-x,dy=v-y,dz=w-z;
          s.cyl(r,Math.hypot(dx,dy,dz),(u+x)/2,(v+y)/2,(w+z)/2,color(c),n,
            Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy));
        }
      });
      return;
    }
    // 电视塔靠窗的茶炉和托车仍是同一件可撞翻的 brew 街具。
    if(model==='pot'&&rec.form==='teaCart'){
      const oak=0xa8683e,brass=0xdeac67,ink=0x193b40,china=0xfff1d8,jade=0x489088;
      for(const x of [-.332,.332])for(const z of [-.268,.268]){
        s.cyl(.056,.038,x,.056,z,ink,10,0,Math.PI/2);
        s.cyl(.018,.72,x,.423,z,brass);
      }
      for(const y of [.162,.49,.78]){
        s.box(.78,.051,.67,0,y,0,oak);
        s.box(.786,.012,.676,0,y-.007,0,brass);
      }
      for(let i=-1;i<=1;i++){
        const x=i*.222;
        s.cyl(.091,.206,x,.291,.119,[jade,china,ink][i+1]);
        s.cyl(.095,.029,x,.409,.119,brass);
        s.box(.063,.09,.01,x,.3,.21,china);
        for(let j=0;j<3;j++)s.cyl(.095,.026,x,.532+j*.033,.114,china);
      }
      s.box(.8,.034,.69,0,.821,0,ink);
      s.cyl(.16,.035,-.107,.855,0,brass);
      g.cyl(.142,.01,-.107,.875,0,0xff9336);
      s.ring(.136,-.107,1.049,0,oak);
      s.cyl(.104,.055,-.107,.904,0,jade);
      s.sphere(.131,-.107,.991,0,jade);
      s.cyl(.11,.032,-.107,1.072,0,brass);
      s.sphere(.031,-.107,1.119,0,ink);
      s.cyl(.037,.18,-.264,1.013,0,jade,10,0,0,.98);
      s.cyl(.04,.013,-.339,1.064,0,brass,10,0,0,.98);
      for(const z of [-.145,0,.145]){
        s.cyl(.072,.018,.225,.847,z,oak);
        s.cyl(.056,.069,.225,.891,z,china);
        s.cyl(.046,.007,.225,.925,z,0xad5628);
      }
      return;
    }
    if(model==='books'||model==='records'||model==='turntable'){
      const source=ReadingRoomModels.cabinet(rec.variant);
      P.pivot.add(modelMesh(source));
      captureModel(s,source,_m4.identity());
      if(model==='turntable'&&rec.variant.key!=='record'){
        // 原唱臂占用区带一个绕 Y 轴的旋转，单独保留这枚接触代理。
        capture(s,_m4.makeRotationY(.4).scale(_s.set(.045,.045,.32)).setPosition(.158,1.026,0));
      }
      return;
    }
    const dark=0x293946,cream=0xfff0ce,wood=0xa36b48,metal=0xaabfc8;
    const box=(...args)=>s.box(...args),disc=(r,h,x,y,z,c)=>s.cyl(r,h,x,y,z,c,12);
    box(.72,.12,.61,0,.08,0,dark);
    box(.68,.64,.56,0,.44,0,['garden','flowers','steam'].includes(model)?wood:dark);
    box(.61,.52,.04,0,.44,.285,v);
    box(.8,.075,.69,0,.8,0,cream);
    g.box(.31,.033,.022,0,.65,.315,cream);
    switch(model){
      case 'sack':
        for(const x of [-.176,.176]){
          s.sphere(.18,x,1,0,0xdba96e);disc(.138,.145,x,1.13,0,0xdba96e);
          disc(.15,.025,x,1.2,0,wood);s.sphere(.128,x,1.18,0,cream);
        }
        break;
      case 'mill':
        disc(.21,.31,0,1,0,v);disc(.24,.055,0,1.17,0,dark);
        s.cone(.17,.23,0,1.3,0,metal,0,0,Math.PI);
        box(.2,.035,.04,.23,1.18,0,metal);disc(.035,.14,.32,1.25,0,wood);break;
      case 'steam':
        for(let i=0;i<3;i++){disc(.283,.107,0,.895+i*.114,0,wood);disc(.29,.025,0,.94+i*.114,0,v);}
        for(const x of [-.1,.1])for(const z of [-.1,.1])s.sphere(.092,x,1.21,z,cream);
        break;
      case 'flowers':case 'garden':
        for(const x of [-.22,0,.22]){
          disc(.096,.15,x,.915,0,model==='flowers'?cream:wood);
          for(const dx of [-.058,.049]){
            const h=dx<0?.24:.34;
            disc(.012,h,x+dx,.99+h/2,0,0x308445);
            s.sphere(.071,x+dx,.99+h,0,dx<0?v:0xffc23f);
            s.sphere(.048,x+dx*.6,1.09,.035,0x659849);
          }
        }break;
      case 'bottles':
        for(const [i,x] of [-.23,0,.23].entries()){
          disc(.084,.29,x,.99,0,[v,0xeaa61e,0x59be87][i]);disc(.047,.16,x,1.19,0,cream);
          disc(.089,.087,x,1,0,cream);disc(.052,.047,x,1.28,0,dark);
        }break;
      case 'pot':
        disc(.238,.06,0,.88,0,dark);disc(.215,.198,0,1.006,0,v);
        disc(.226,.038,0,1.125,0,metal);s.sphere(.048,0,1.17,0,dark);
        for(const x of [-.26,.26])box(.12,.043,.06,x,1.06,0,dark);
        break;
      case 'press':
        box(.56,.052,.45,0,.87,0,metal);box(.12,.47,.19,-.2,1.11,-.1,v);
        box(.44,.117,.24,-.035,1.3,-.04,v);disc(.042,.185,.114,1.16,0,metal);
        disc(.081,.037,.114,1.06,0,dark);box(.33,.018,.27,.083,.92,.036,cream);break;
      case 'printer':case 'oven':
        box(.65,.411,.52,0,1.05,0,metal);box(.58,.25,.04,0,1.03,.26,dark);
        if(model==='printer'){
          box(.37,.031,.23,0,1,.315,cream);box(.42,.19,.032,0,1.32,-.165,cream);
        }else{
          g.box(.48,.13,.02,0,1.035,.29,v);box(.45,.032,.06,0,1.207,.29,dark);
        }
        g.box(.095,.044,.04,.215,1.21,.26,v);break;
      case 'fan':case 'projector':
        box(.63,.48,.35,0,1.083,0,v);
        for(const x of model==='fan'?[0]:[-.17,.17]){
          const r=model==='fan'?.21:.14,y=model==='fan'?1.08:1.33;
          s.cyl(r,.088,x,y,.195,dark,14,0,Math.PI/2);
          for(let i=0;i<3;i++)box(r*1.55,.032,.024,x,y,.248,metal,0,0,i*Math.PI/3);
        }
        if(model==='projector')g.sphere(.096,0,1.02,.192,cream);
        break;
      case 'chalk':
        box(.57,.09,.35,0,.88,0,wood);
        for(let i=-2;i<=2;i++)box(.058,.058,.29,i*.1,.95,0,[cream,0xf5c668,v][(i+2)%3]);
        break;
      case 'bell':
        disc(.24,.09,0,.88,0,dark);s.sphere(.19,0,.99,0,v);disc(.05,.09,0,1.19,0,metal);break;
      case 'clay':
        disc(.22,.06,0,.87,0,wood);s.sphere(.2,0,1.07,0,v);
        disc(.11,.14,0,1.25,0,v);disc(.15,.04,0,1.32,0,cream);break;
      case 'blocks':
        for(let i=-1;i<=1;i++)box(.19,.2,.19,i*.21,.94,0,[v,0x4087ac,0xcc6641][i+1]);
        box(.2,.2,.2,0,1.14,0,0x76bb7e);s.cone(.15,.23,0,1.35,0,v);break;
      case 'frame':
        box(.12,.61,.12,0,1.13,-.08,wood);box(.64,.49,.08,0,1.18,0,wood);
        box(.57,.42,.035,0,1.18,.05,cream);box(.51,.18,.035,0,1.11,.08,v);
        s.sphere(.066,.13,1.29,.075,0xf69042);break;
      case 'fossil':
        box(.62,.08,.4,0,.89,0,v);box(.41,.08,.09,0,1,0,cream);
        for(const x of [-.21,.21])for(const z of [-.06,.06])s.sphere(.085,x,1,z,cream);
        break;
      case 'gauze':
        for(const x of [-.17,.17]){
          disc(.137,.31,x,1,0,cream);disc(.055,.012,x,1.16,0,wood);
          disc(.14,.085,x,1,0,v);
        }
        break;
      case 'tray':
        for(let i=0;i<4;i++)box(.61,.05,.41,i%2*.05,.87+i*.065,0,i%2?metal:v);
        disc(.094,.16,-.14,1.18,0,cream);break;
      case 'ship':
        box(.56,.115,.185,0,.93,0,wood);disc(.014,.48,-.01,1.19,0,dark);
        s.cone(.17,.33,.05,1.231,0,cream);P.glass.box(.715,.64,.47,0,1.16,0,0xaadcec);break;
      case 'scope':
        disc(.22,.055,0,.87,0,dark);disc(.041,.38,0,1.06,0,metal);
        s.cyl(.089,.475,0,1.28,0,v,10,0,1.16);s.cyl(.064,.093,0,1.163,-.245,dark,10,0,1.16);break;
      case 'scale':
        box(.57,.18,.47,0,.932,0,v);disc(.248,.038,0,1.05,0,metal);
        box(.25,.11,.03,0,.942,.247,dark);g.box(.17,.046,.017,0,.942,.268,cream);break;
      case 'screen':
        box(.55,.421,.121,0,1.166,-.11,dark);box(.12,.14,.108,0,.91,-.11,metal);
        for(let i=0;i<6;i++){
          const h=.07+(.045*((i*5+rec.variant.key.length)%4));
          g.box(.048,h,.02,(i-2.5)*.075,1.04+h/2,-.041,v);
        }
        box(.43,.043,.169,0,.87,.144,metal);break;
    }
  }

  const BUILDERS = {
    activity: buildActivity,
    vending: buildVending, foodStall: buildFoodStall, trash: buildTrash, mailbox: buildMailbox,
    parcel: buildParcel, bike: buildBike, hydrant: buildHydrant, cone: buildCone,
    phone: buildPhone, atm: buildATM, piano: buildPiano, newsstand: buildNewsstand,
    manhole: buildManhole, barrier: buildBarrier,
    coffeeCounter: buildCoffeeCounter, newsRack: buildNewsRack, powerBank: buildPowerBank,
    doorButton: buildDoorButton, fireCabinet: buildFireCabinet, elevatorButton: buildElevatorButton,
    plantPot: buildPlantPot, deskBell: buildDeskBell, drawerUnit: buildDrawerUnit,
    waterDispenser: buildWaterDispenser, vendingIndoor: buildVending
  };
  function buildRec(rec,parent,plan){
    rec.gone=false;
    const group = new THREE.Group();
    group.name = 'cityact:' + rec.id;
    const pivot = new THREE.Group();
    group.add(pivot);
    rec.group = group;
    rec.pivot = pivot;
    materials();
    const parts = newParts();
    const P = { solid: parts.solid, glow: parts.glow, glass: parts.glass, group: group, pivot: pivot, rec: rec };
    if(!rec.resident)BUILDERS[rec.type](rec,P);
    if (parts.solid && !parts.solid.empty()){
      const m = kitMesh(parts.solid, parts.solid.uv?MAT.retail:MAT.solid, 'solid');
      if (m){
        if(rec.type==='foodStall')m.castShadow=m.receiveShadow=true;
        pivot.add(m);
      }
    }
    if (parts.glass && !parts.glass.empty()){
      const m = kitMesh(parts.glass, MAT.glass, 'glass');
      if (m) { m.renderOrder = 1; pivot.add(m); }
    }
    if (parts.glow && !parts.glow.empty()){
      const m = kitMesh(parts.glow, MAT.glow, 'glow');
      if (m) { m.renderOrder = 2; pivot.add(m); }
    }
    group.position.set(w3x(rec.px), rec.baseY, w3z(rec.py));
    group.rotation.y = rec.rot;
    group.matrixAutoUpdate = false;
    group.updateMatrix();
    group._cullSphere = new THREE.Sphere(new THREE.Vector3(w3x(rec.px), rec.baseY + 1.15, w3z(rec.py)), 2.9);
    group.userData.cityact = rec;
    fixture(rec,[parts.solid,parts.glass],plan);
    if (parent) parent.add(group);
    return group;
  }

  function disposeGroup(group){
    if(!group)return;
    group.removeFromParent();
    group.traverse(o=>{
      const rec=o.userData.cityact;
      if(rec){
        releaseFixture(rec);
        if(rec.anim?.mode==='topple')rec.toppled=true;
        rec.parts={};rec.anim=null;
        rec.group=rec.pivot=null;
        rec.gone=true;
      }
      if(o.isMesh&&!o.geometry.__shared)o.geometry.dispose();
    });
  }
  return {C,baseGeo,materials,buildRec,disposeGroup,cartGear};
}
