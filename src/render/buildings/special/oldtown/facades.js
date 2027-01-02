function oldTownFacades(OUTDOOR,kit){
  let facadeGroup = null;
  let FACADE_OVERHANGS = [];
  let signAtlasTex = null, signMat = null, signGeos = null;
  /* =========================================================
     街区立面：6 种风格 + 阳台/空调/落水管/水箱/消防梯/晾衣绳/
     藤蔓/涂鸦/店招/雨棚
     ---------------------------------------------------------
     墙体仍然是一个 InstancedMesh，风格用逐实例颜色区分；所有
     立面小件按材质通道合并成 2~3 个网格，draw call 不随件数涨。
     ========================================================= */
  /* ---------- 招牌/涂鸦图集 ---------- */
  function makeSignAtlas(){
    if (signAtlasTex) return signAtlasTex;
    const S = 512, H = 256, T = 128;
    const c = inkCanvas(S, H), g = c.getContext('2d');
    g.clearRect(0, 0, S, H);
    const glyph = (g, x, y, w, h, col) => {
      g.fillStyle = col;
      const n = 2 + ((x + y) % 3);
      for (let i = 0; i < n; i++){
        const bx = x + i * (w / n);
        g.fillRect(bx, y, Math.max(2, w / n - 3), h * (0.45 + ((i * 7) % 5) * 0.1));
        g.fillRect(bx + 1, y + h * 0.62, Math.max(2, w / n - 5), h * 0.18);
      }
    };
    const tile = (i, fn) => {
      g.save();
      g.translate((i % 4) * T, ((i / 4) | 0) * T);
      fn();
      g.restore();
    };
    /* 0 霓虹店招 */
    tile(0, () => {
      g.fillStyle = '#14121a'; g.fillRect(3, 3, T - 6, T - 6);
      g.strokeStyle = '#ff5f7a'; g.lineWidth = 4; g.strokeRect(8, 8, T - 16, T - 16);
      g.strokeStyle = 'rgba(255,95,122,.45)'; g.lineWidth = 10; g.strokeRect(11, 11, T - 22, T - 22);
      glyph(g, 22, 30, 84, 26, '#ffd2dc');
      glyph(g, 22, 70, 84, 22, '#ffc07a');
      g.fillStyle = '#59e0c0'; g.fillRect(22, 102, 84, 5);
    });
    /* 1 红色促销海报 */
    tile(1, () => {
      g.fillStyle = '#8e2a2a'; g.fillRect(8, 8, T - 16, T - 16);
      g.fillStyle = '#e8d6b0'; g.fillRect(18, 22, 92, 13);
      g.fillRect(18, 42, 70, 9);
      g.fillStyle = '#ffd05a'; g.beginPath(); g.arc(86, 86, 22, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3a1010'; glyph(g, 24, 76, 48, 18, '#3a1010');
    });
    /* 2/3 涂鸦 */
    for (const [i, col] of [[2, '#ff5f7a'], [3, '#59e0c0']]){
      tile(i, () => {
        g.strokeStyle = col; g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath();
        let x = 14, y = 74;
        g.moveTo(x, y);
        for (let k = 0; k < 9; k++){
          x += 10 + (k % 3) * 4;
          y += (k % 2 ? -1 : 1) * (14 + (k * 7) % 18);
          g.quadraticCurveTo(x - 8, y + 12, x, y);
        }
        g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(20, 40); g.lineTo(104, 92); g.stroke();
      });
    }
    /* 4 暖光店铺 */
    tile(4, () => {
      g.fillStyle = '#1a1712'; g.fillRect(3, 3, T - 6, T - 6);
      g.strokeStyle = '#ffc07a'; g.lineWidth = 3; g.strokeRect(7, 7, T - 14, T - 14);
      for (let i = 0; i < 8; i++){
        g.fillStyle = i % 2 ? '#ffd9a0' : '#ff9a4e';
        g.beginPath(); g.arc(12 + i * 15, 14, 2.5, 0, Math.PI * 2); g.fill();
      }
      glyph(g, 20, 34, 88, 30, '#ffe6bc');
      glyph(g, 28, 78, 72, 18, '#ffc07a');
    });
    /* 5 青色面馆 */
    tile(5, () => {
      g.fillStyle = '#10201e'; g.fillRect(3, 3, T - 6, T - 6);
      g.strokeStyle = '#59e0c0'; g.lineWidth = 4; g.strokeRect(8, 8, T - 16, T - 16);
      glyph(g, 22, 26, 84, 28, '#bcffe9');
      g.fillStyle = '#ffcf7a';
      for (let i = 0; i < 3; i++) g.fillRect(24 + i * 28, 70, 20, 5);
      g.fillStyle = 'rgba(255,255,255,.25)';
      for (let i = 0; i < 6; i++) g.fillRect(16 + i * 17, 94, 12, 3);
    });
    /* 6 黄黑警示牌 */
    tile(6, () => {
      g.fillStyle = '#d8b83a'; g.fillRect(8, 8, T - 16, T - 16);
      g.fillStyle = '#16140e';
      g.save(); g.beginPath(); g.rect(8, 8, T - 16, T - 16); g.clip();
      for (let i = -4; i < 8; i++){
        g.save(); g.translate(i * 26, 30); g.rotate(-0.6); g.fillRect(0, 0, 10, 70); g.restore();
      }
      g.restore();
      g.fillStyle = '#16140e'; glyph(g, 34, 48, 60, 30, '#16140e');
    });
    /* 7 旧金属牌 */
    tile(7, () => {
      g.fillStyle = '#6a6d72'; g.fillRect(8, 8, T - 16, T - 16);
      g.fillStyle = '#4a4d52';
      for (const [x, y] of [[16,16],[T-16,16],[16,T-16],[T-16,T-16]]){
        g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#2e3034'; glyph(g, 22, 34, 84, 22, '#2e3034');
      glyph(g, 22, 68, 62, 16, '#2e3034');
    });
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    signAtlasTex = t;
    return t;
  }

  function buildSignGeos(){
    if (signGeos) return signGeos;
    const out = [];
    for (let i = 0; i < 8; i++){
      const geo = new THREE.PlaneGeometry(1, 1);
      const uv = geo.attributes.uv;
      const cx = (i % 4) / 4;
      const cy = 1 - (((i / 4) | 0) + 1) / 2;
      for (let j = 0; j < uv.count; j++){
        uv.setXY(j, cx + uv.getX(j) * 0.25, cy + uv.getY(j) * 0.5);
      }
      uv.needsUpdate = true;
      out.push(geo);
    }
    signGeos = out;
    return out;
  }

  function ensureSignChannel(){
    if (!signMat){
      signMat = new THREE.MeshBasicMaterial({
        map: makeSignAtlas(), vertexColors: true, alphaTest: 0.10,
        side: THREE.DoubleSide, toneMapped: false
      });
    }
    signMat.__keep=true;
    kit.FIN.sign = { mat: signMat, shadow: false, receive: false };
  }

  // Fold the linen over the cord. A visible back and a hem survive a grazing view.
  function towel(){
    const position=[],index=[],color=[];
    const rows=[[.57,-.032],[0,-.008],[-.034,0],[0,.008],[.83,.022],[.9,.025],[.96,.028],[1,.029]];
    for(let j=0;j<rows.length;j++){
      const [drop,z]=rows[j];
      for(let i=0;i<=8;i++){
        const u=i/8-.5,v=position.length/3;
        position.push(u,-drop+.035*Math.sin(i*1.4)*drop,z+.019*Math.cos(i*1.75)*drop);
        const k=j===5?.5:.92+.08*Math.cos(i*1.6);
        color.push(k,k,k);
        if(i&&j)index.push(v-10,v-1,v,v-10,v,v-9);
      }
    }
    const g=MeshKit.geometry({position,color,index});
    g.computeVertexNormals();
    return g;
  }

  // 叶柄在局部原点，主脉隆起，叶片卷边。整架爬藤只烘焙三种长势。
  const climbers=[];
  function trellis(seed){
    if(climbers[seed])return climbers[seed];
    const leafForms=new Map();
    function blade(size,lod){
      const id=size+lod*4;
      if(leafForms.has(id))return leafForms.get(id);
      const l=[.096,.134,.168,.204][size];
      const edges=lod===2?[[0,0],[.52,.16],[.36,.62],[0,1],[-.45,.56],[-.5,.10]]:
        [[0,0],[.31,-.072],[.49,.048],[.572,.326],[.395,.299],[.481,.578],
          [.263,.547],[0,1],[-.291,.561],[-.479,.604],[-.391,.32],[-.586,.36],[-.492,.082],[-.32,-.075]];
      const position=[0,.366*l,.20*l],color=[1.14,1.12,.93],index=[];
      for(let i=0;i<edges.length;i++){
        const [x,y]=edges[i],k=.70+y*.33+x*.17;
        position.push(l*x,l*y,l*(.044+.067*Math.sin(x*6+y*5)));
        color.push(k,k+.035,k*.90);
        index.push(0,i+1,1+(i+1)%edges.length);
      }
      if(!lod){
        // 主脉贴在两片向外折的叶面交界，叶基至尖端逐渐收窄。
        const p=position.length/3;
        position.push(0,0,.045*l,-.026*l,.366*l,.202*l,.026*l,.366*l,.202*l,0,l,.001*l);
        for(let i=0;i<4;i++)color.push(1.52,1.32,.87);
        index.push(p,p+2,p+1,p+1,p+2,p+3);
      }
      const g=MeshKit.geometry({position,color,index});
      g.computeVertexNormals();leafForms.set(id,g);return g;
    }
    const model=StoryProps.fixture(({box,part,lod})=>{
      const timber=0x836044,shadow=0x513e32,bronze=0x5c6658;
      const greens=[0x387353,0x65944a,0x477f4d,0x236043,0x749b50,0x548f59];
      const wood=(x,y,z,w,h,d,c=timber)=>box(c,x,y,z,w,h,d,'wood');
      const stem=(pts,r,c)=>part(FORM3.tube(pts.map(p=>new THREE.Vector3(...p)),r,lod?3:5),c,0,0,0,'wood');
      for(const x of [-.3,0,.3])wood(x,1.061,.029,.032,1.862,.027,x?shadow:timber);
      for(const y of [.28,.82,1.36,1.90]){
        if(lod===2&&y<1.8&&y>.3)continue;
        wood(0,y,.056,.828,.028,.032);
        if(lod)continue;
        for(const x of [-.3,.3]){
          box(bronze,x,y,.031,.05,.055,.065,'metal');
          part(RIG.cylG(.009,.009,.013,6),0xb09864,x,y,.075,'metal',Math.PI/2);
        }
      }
      // 槽底与托臂相接。枝条自土面沿木格攀升，细小侧藤穿过横撑。
      wood(0,.147,.088,.826,.161,.173,0x8e533a);
      wood(0,.227,.091,.863,.033,.194,0xb36d45);
      box(0x392d27,0,.245,.092,.794,.012,.134,'rough');
      for(const x of [-.3,.3]){
        box(bronze,x,.052,.084,.043,.035,.175,'metal');
        if(!lod)box(bronze,x,.137,.179,.035,.171,.011,'metal');
      }
      for(let k=0;k<3;k++){
        const path=[],count=9+((seed+k*2)%3),span=1.59+.267*hash(4+seed,k*13);
        const phase=seed*1.36+k*2.29;
        for(let i=0;i<=count;i++){
          const u=i/count,a=phase+i*1.47;
          const x=(k-1)*.263+Math.sin(a)*.055+.043*Math.sin(a*.55);
          const y=.244+span*u+.037*Math.sin(i*2.7)*u;
          const z=.086+.012*Math.sin(i*1.9+phase);
          path.push([x,y,z]);
          if(!i||lod===2&&i%2===0)continue;
          const side=(i+k+seed)%2?1:-1;
          for(let j=0;j<(lod===0||lod===1&&i%3===0?2:1);j++){
            const r=hash(seed*83+k*17+j*3,i*11+3),dir=j?-side:side;
            const outer=x*dir>.275;
            const size=outer||j?i%2:1+((k+i*2+seed)%3);
            const angle=dir*(.58+r*1.4+(j?.47:0));
            const base=[x+dir*(outer?.014:.026),y+.019*(j?1:-1),z+.027+j*.012];
            if(!lod)stem([[x,y,z],base],.0032,0x71834a);
            part(blade(size,lod),greens[(i*3+k*2+seed+j)%greens.length],
              ...(lod?[x,y,z]:base),'foliage',.06+r*.17,(r-.5)*.43,-angle);
          }
        }
        if(lod<2)stem(path,.008,0x556d3d);
        if(!lod){
          const [x,y,z]=path[count];
          stem([[x,y,z],[x+.033,y+.078,z+.017],[x+.088,y+.092,z+.022],
            [x+.111,y+.063,z+.022],[x+.084,y+.044,z+.022]],.0036,0x89a951);
        }
      }
    },.78);
    for(const {geometry:g} of model.geometry.lods)g.__keep=g.__shared=true;
    // 仍以三根原支条作为命中代理。整架由墙格的实例索引接管，破墙时同步移除。
    return climbers[seed]={name:'oldtown:trellis:'+seed,geometry:model.geometry,material:model.material,
      boxes:[-.30,0,.30].map(x=>[x,1.05,.015,.035,1.85,.025]),castShadow:true,receiveShadow:true};
  }

  function buildFacades(tiles,openings,{roofAt,roofTop}){

    let count=0;
    FACADE_OVERHANGS.length=0;
    ensureSignChannel();
    const {Bake,GEO,C}=kit;
    const b=new Bake();
    b.origin(0, 0, 0);
    const S = buildSignGeos();
    const dirs = [
      { nx: 0, nz: 1, ry: 0, tx: -1, tz: 0 },
      { nx: 0, nz: -1, ry: Math.PI, tx: 1, tz: 0 },
      { nx: 1, nz: 0, ry: Math.PI / 2, tx: 0, tz: 1 },
      { nx: -1, nz: 0, ry: -Math.PI / 2, tx: 0, tz: -1 }
    ];
    const grid = MAP[0].grid;
    const put = (w, h, d, color, fin, x, y, z, ry, rx, rz) =>
      b.add(GEO.box, color, fin || 'rough', x, y, z, rx || 0, ry || 0, rz || 0, w, h, d);
    const sign = (idx, x, y, z, ry, w, h) =>
      b.add(S[idx], 0xffffff, 'sign', x, y, z, 0, ry, 0, w, h, 1);
    const cloth=towel(),tube=(r,path)=>FORM3.tube(path.map(p=>new THREE.Vector3(...p)),r,6);
    const brace=tube(.014,[[0,1.535,.014],[0,1.727,.245]]);
    const drain=tube(.013,[[.09,1.855,.095],[.156,1.855,.095],[.192,1.81,.04],
      [.192,1.205,.04],[.192,1.16,.063],[.192,1.148,.112]]);
    const elbow=tube(.032,[[0,.12,.048],[0,.074,.048],[0,.058,.071],[0,.058,.145]]);
    const supply=tube(.018,[[.09,1.967,.13],[.159,1.967,.13],[.209,1.994,.088],[.209,1.994,-.006]]);
    // Distance v is measured from the masonry face, not from the centre of a grid cell.
    // All ranges stay on the current wall tile (or its occludable balcony).
    function hardware(x,z,d){
      const p=(u,y,v)=>[x+d.nz*u+d.nx*(v-.015),y,z-d.nx*u+d.nz*(v-.015)];
      const bar=(u,y,v,w,h,depth,col=C.metalD,finish='metal')=>
        put(w,h,depth,col,finish,...p(u,y,v),d.ry);
      const part=(g,col,u=0,y=0,v=0)=>b.add(g,col,'metal',...p(u,y,v),0,d.ry,0,1,1,1);
      function unit(){
        b.model(AtelierModels.model('condenser'),...p(-.12,1.92,.144),d.ry,.58,.57,.59);
        for(const s of [-1,1]){
          const u=-.12+s*.1653;
          bar(u,1.637,.011,.047,.263,.026);
          bar(u,1.735,.145,.044,.025,.293);
          part(brace,C.metal,u);
          for(const h of [1.546,1.697])bar(u,h,.027,.017,.017,.011,C.metalL);
        }
        // Rubber isolators sit between the condenser feet and their braces.
        for(const u of [-.2853,.0453])for(const v of [.065,.235])
          bar(u,1.755,v,.051,.019,.061,0x303037,'rubber');
        part(supply,0xae8b5e);
        part(drain,0xb6b4a2);
        for(const h of [1.27,1.71])bar(.192,h,.027,.043,.022,.061);
      }
      function line(height,depth,towels){
        for(const s of [-1,1]){
          bar(.425*s,height-.039,.009,.054,.13,.025);
          bar(.425*s,height-.021,depth/2,.024,.024,depth+.031);
          bar(.425*s,height,depth,.031,.057,.037,C.metal);
        }
        bar(0,height,depth,.85,.01,.01,0xc8b89a,'rough');
        for(const [u,w,h,col] of towels){
          b.add(cloth,col,'cloth',...p(u,height,depth),0,d.ry,0,w,h,1);
          for(const s of [-1,1]){
            const pin=u+s*w*.345;
            bar(pin,height+.002,depth,.013,.061,.024,C.wood,'wood');
            bar(pin,height+.004,depth,.015,.01,.029,C.metal);
          }
        }
      }
      function spout(){
        b.model(AtelierModels.model('spout'),...p(-.38,1.30,.048),d.ry,.52,2.42,.52);
        for(const h of [.405,2.195]){
          bar(-.38,h,.012,.094,.074,.031);
          bar(-.38,h,.056,.087,.021,.077,C.metal);
          for(const s of [-1,1])bar(-.38+.036*s,h,.097,.012,.014,.009,C.metalL);
        }
        part(elbow,C.metalD,-.38);
      }
      return {unit,line,spout};
    }
    const windows=new Map();
    for(const it of openings){
      windows.set((it.y*WORLD_W+it.x)*4+dirs.findIndex(d=>d.nx===it.nx && d.nz===it.nz),it);
    }

    for (let ti = 0; ti < tiles.length; ti++){
      const t = tiles[ti];
      const style = t.style || 'concrete';
      const cx = t.x + 0.5, cz = t.y + 0.5;
      /* 记录这一格墙的所有立面小件：墙被打穿时整段藏掉，避免悬空 */
      b.beginObj(t);
      /* 屋顶水箱：每格最多一个，按哈希稀疏摆放 */
      if (hash(t.x * 5 + 1, t.y * 7 + 3) < 0.022 && style !== 'neon'){
        const ty = roofTop(cx,cz);
        const rr = 0.34 + hash(t.x, t.y) * 0.16;
        const site=roofAt(cx,cz);
        if(site)RoofPlan.item(site,'tank',cx,cz,rr*2,rr*2,ty+.87).wall=t;
        b.add(GEO.cyl, style === 'wood' ? C.wood : C.rust, style === 'wood' ? 'wood' : 'metal', cx, ty + 0.42, cz, 0, 0, 0, rr, 0.78, rr);
        b.add(GEO.cyl, C.metalD, 'metal', cx, ty + 0.84, cz, 0, 0, 0, rr * 0.9, 0.06, rr * 0.9);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]){
          put(0.05, 0.34, 0.05, C.metalD, 'metal', cx + sx * rr * 0.62, ty + 0.17, cz + sz * rr * 0.62, 0);
        }
        put(0.04, 0.62, 0.04, C.metalD, 'metal', cx + rr + 0.06, ty + 0.42, cz, 0);
        count++;
      }
      for (let di = 0; di < 4; di++){
        const d = dirs[di];
        const nch = (grid[t.y + d.nz] || [])[t.x + d.nx];
        if (!OUTDOOR.has(nch)) continue;
        const win=windows.get((t.y*WORLD_W+t.x)*4+di);
        if(win){
          const frame=FrontageModels.model(style==='wood'?'cedarWindow':'bayWindow');
          b.model(frame,win.wx,win.wy,win.wz,d.ry,1,1,1);
          // 玻璃破碎时保留窗套。墙面击穿后，整套线脚随宿主墙格一同移除。
          continue;
        }
        if (count > 620) continue;
        const r = hash(t.x * 17 + di * 37, t.y * 23 + di * 11);
        const rs = hash(t.x * 5 + di * 3, t.y * 9 + di * 7);
        const fx = cx + d.nx * 0.515;
        const fz = cz + d.nz * 0.515;
        const ox = d.tx, oz = d.tz;
        const road = (nch === '=' || nch === 'y' || nch === 't');

        /* 风格底纹：砖缝 / 瓷砖缝 / 木板条 */
        if (rs < 0.26){
          if (style === 'brick'){
            for (let k = 0; k < 4; k++) put(0.92, 0.012, 0.012, 0x4a3328, 'rough', fx, 0.42 + k * 0.42, fz, d.ry);
            for (let k = 0; k < 5; k++) put(0.012, 0.26, 0.012, 0x4a3328, 'rough',
              fx + ox * (-0.38 + k * 0.19), 0.56 + (k % 2) * 0.42, fz + oz * (-0.38 + k * 0.19), d.ry);
            count++;
          } else if (style === 'tile'){
            for (let k = 0; k < 5; k++){
              put(0.92, 0.008, 0.010, 0x5e5a50, 'rough', fx, 0.25 + k * 0.48, fz, d.ry);
              put(0.008, 2.2, 0.010, 0x5e5a50, 'rough', fx + ox * (-0.4 + k * 0.2), 1.35, fz + oz * (-0.4 + k * 0.2), d.ry);
            }
            count++;
          } else if (style === 'wood'){
            for (let k = 0; k < 6; k++) put(0.026, 2.25, 0.018, 0x3e2a18, 'wood',
              fx + ox * (-0.42 + k * 0.168), 1.26, fz + oz * (-0.42 + k * 0.168), d.ry);
            count++;
          }
        }

        /* 空调外机 + 支架 + 落水管 */
        if (r < 0.055){
          hardware(fx,fz,d).unit();
          count++;
        } else if (r < 0.075){
          hardware(fx,fz,d).spout();
          count++;
        } else if (r < 0.098 && style !== 'shop' && style !== 'neon'){
          /* 阳台：板 + 栏杆 + 晾衣绳 + 花箱 */
          const ovKey = { ov: 'balcony', tile: t };
          b.beginObj(ovKey);
          put(0.98, 0.08, 0.42, C.concreteL, 'rough', fx + d.nx * 0.16, 1.64, fz + d.nz * 0.16, d.ry);
          for (let k = 0; k < 5; k++){
            put(0.035, 0.36, 0.035, C.metalD, 'metal',
              fx + d.nx * 0.34 + ox * (-0.42 + k * 0.21), 1.86, fz + d.nz * 0.34 + oz * (-0.42 + k * 0.21), d.ry);
          }
          put(0.96, 0.035, 0.035, C.metalD, 'metal', fx + d.nx * 0.34, 2.04, fz + d.nz * 0.34, d.ry);
          hardware(fx,fz,d).line(2.18,.413,[[.18,.185,.29,k3hashC(t.x*3+1,t.y*5+2)],[-.22,.161,.24,C.clothR]]);
          put(0.46, 0.16, 0.18, C.woodD, 'rough', fx + d.nx * 0.20, 1.70, fz + d.nz * 0.20, d.ry);
          for (let k = 0; k < 3; k++){
            b.add(GEO.ico0, C.green, 'foliage',
              fx + d.nx * 0.20 + ox * (-0.14 + k * 0.14), 1.82, fz + d.nz * 0.20 + oz * (-0.14 + k * 0.14),
              0, 0, 0, 0.11, 0.13, 0.11);
          }
          FACADE_OVERHANGS.push({ key: ovKey, owner: t, x: fx + d.nx * 0.22, z: fz + d.nz * 0.22, y: 1.61, hw: 0.72, hd: 0.52, hidden: false });
          b.beginObj(t);
          count++;
        } else if (r < 0.118 && (style === 'brick' || style === 'concrete')){
          /* 消防梯：两层平台 + 斜梯 + 栏杆 */
          for (let lev = 0; lev < 2; lev++){
            const y = 1.30 + lev * 0.92;
            put(0.96, 0.06, 0.34, C.metalD, 'metal', fx + d.nx * 0.18, y, fz + d.nz * 0.18, d.ry);
            for (let k = 0; k < 4; k++){
              put(0.028, 0.46, 0.028, C.metalD, 'metal',
                fx + d.nx * 0.33 + ox * (-0.42 + k * 0.28), y + 0.24, fz + d.nz * 0.33 + oz * (-0.42 + k * 0.28), d.ry);
            }
            put(0.92, 0.028, 0.028, C.metalD, 'metal', fx + d.nx * 0.33, y + 0.46, fz + d.nz * 0.33, d.ry);
          }
          put(0.05, 1.05, 0.05, C.metalD, 'metal', fx + ox * 0.40, 1.88, fz + oz * 0.40, d.ry, 0, 0.34);
          put(0.05, 1.05, 0.05, C.metalD, 'metal', fx + ox * 0.40, 1.88, fz + oz * 0.40, d.ry, 0, -0.34);
          count++;
        } else if (r < 0.145 && (style === 'brick' || style === 'wood' || style === 'tile')){
          b.model(trellis(Math.floor(rs*3)),cx+d.nx*.5,0,cz+d.nz*.5,d.ry,1,1,1);
          count++;
        } else if (r < 0.160){
          /* 涂鸦 / 海报 */
          if (hash(t.x + 2, t.y + 8) < 0.58){
            sign(hash(t.x, t.y) < 0.5 ? 2 : 3,
              fx + d.nx * 0.012, 0.62 + hash(t.x, t.y) * 0.28, fz + d.nz * 0.012, d.ry,
              0.82 + hash(t.x, t.y + 1) * 0.30, 0.44 + hash(t.x + 1, t.y) * 0.16);
          } else {
            sign(1 + ((hash(t.x, t.y) * 3) | 0) * 2,
              fx + d.nx * 0.012, 1.04, fz + d.nz * 0.012, d.ry, 0.46, 0.62);
          }
          count++;
        } else if (r < 0.205){
          /* 窗台 + 小花箱 */
          put(0.68, 0.05, 0.14, C.concreteL, 'rough', fx + d.nx * 0.07, 1.47, fz + d.nz * 0.07, d.ry);
          put(0.48, 0.14, 0.15, C.woodD, 'rough', fx + d.nx * 0.11, 1.52, fz + d.nz * 0.11, d.ry);
          for (let k = 0; k < 3; k++){
            b.add(GEO.ico0, k % 2 ? C.green : C.leaf, 'foliage',
              fx + d.nx * 0.11 + ox * (-0.15 + k * 0.15), 1.64, fz + d.nz * 0.11 + oz * (-0.15 + k * 0.15),
              0, 0, 0, 0.09, 0.10, 0.09);
          }
          count++;
        }

        /* 店面/霓虹：大玻璃、雨棚、店招、霓虹条。用独立哈希稀疏化，
           否则一条街会变成连排大排档 */
        const shopR = hash(t.x * 29 + di * 7, t.y * 31 + di * 13);
        // Keep wall-mounted racks, condensers and drains clear of the blind and sign.
        const occupied=r<.098||r>=.212&&r<.232;
        if (!occupied && (style === 'shop' || style === 'neon') && road && shopR < 0.24){
          const warm = style === 'neon' ? 0x59e0c0 : 0xffc07a;
          /* 店面：黑框 + 暖光橱窗 + 竖棂 + 柜台剪影 + 雨棚 + 店招 */
          put(0.96, 1.30, 0.055, 0x15171d, 'rough', fx + d.nx * 0.035, 1.00, fz + d.nz * 0.035, d.ry);
          put(0.80, 0.94, 0.020, warm, 'emit', fx + d.nx * 0.075, 0.96, fz + d.nz * 0.075, d.ry);
          b.model(FrontageModels.model('shopWindow'),fx,0,fz,d.ry,1,1,1);
          /* 雨棚：四条斜板，交替色，能看出是布棚 */
          const ovKey = { ov: 'awning', tile: t };
          b.beginObj(ovKey);
          for (let k = 0; k < 4; k++){
            const col = k % 2 ? (style === 'neon' ? 0x2a2438 : 0x6a3a34) : (style === 'neon' ? 0x59e0c0 : 0xa89468);
            put(0.245, 0.055, 0.54, col, 'cloth',
              fx + d.nx * 0.29 + ox * (-0.36 + k * 0.24), 1.63, fz + d.nz * 0.29 + oz * (-0.36 + k * 0.24),
              d.ry, 0.20);
          }
          // Fold the leading edge down over the roller and seat the rail
          // against the wall. Keep all parts in this awning's removal range.
          put(.98,.035,.035,C.metalD,'metal',fx+d.nx*.037,1.695,fz+d.nz*.037,d.ry);
          put(.968,.037,.034,C.metalD,'metal',fx+d.nx*.536,1.553,fz+d.nz*.536,d.ry);
          for(const s of [-1,1]){
            put(.046,.097,.068,C.metalD,'metal',fx+d.nx*.058+s*.4*ox,1.667,fz+d.nz*.058+s*.4*oz,d.ry);
            put(.033,.032,.51,C.metal,'metal',fx+d.nx*.292+s*.4*ox,1.594,fz+d.nz*.292+s*.4*oz,d.ry,.20);
          }
          put(0.035, 0.40, 0.035, C.metalD, 'metal', fx + d.nx * 0.44 + ox * -0.40, 1.56, fz + d.nz * 0.44 + oz * -0.40, d.ry);
          put(0.035, 0.40, 0.035, C.metalD, 'metal', fx + d.nx * 0.44 + ox * 0.40, 1.56, fz + d.nz * 0.44 + oz * 0.40, d.ry);
          b.beginObj(t);
          FACADE_OVERHANGS.push({ key: ovKey, owner: t, x: fx + d.nx * 0.30, z: fz + d.nz * 0.30, y: 1.60, hw: 0.72, hd: 0.55, hidden: false });
          sign(style === 'neon' ? 0 : 4, fx + d.nx * 0.065, 1.95, fz + d.nz * 0.065, d.ry, 0.94, 0.38);
          if (style === 'neon'){
            put(0.92, 0.028, 0.030, C.neonTeal, 'emit', fx + d.nx * 0.10, 1.48, fz + d.nz * 0.10, d.ry);
            put(0.028, 1.24, 0.030, C.neonPink, 'emit', fx + d.nx * 0.10 + ox * 0.47, 1.00, fz + d.nz * 0.10 + oz * 0.47, d.ry);
            put(0.028, 1.24, 0.030, C.neonPink, 'emit', fx + d.nx * 0.10 + ox * -0.47, 1.00, fz + d.nz * 0.10 + oz * -0.47, d.ry);
          }
          count++;
        }

        /* 屋顶/阳台晾衣绳 */
        if (r >= 0.212 && r < 0.232){
          hardware(fx,fz,d).line(2.18,.275,[[.27,.175,.277,C.cloth],[0,.211,.21,C.clothR],[-.27,.162,.296,C.cream]]);
          count++;
        }
      }
      b.endObj();
    }
    b.origin(0, 0, 0);
    const group = b.finish('facade');
    group.traverse(o => {
      if (o.isMesh){
        // 只让结构件投影，避免霓虹贴片和玻璃遮住天光。
        o.castShadow = !!o.geometry.lods || /:(rough|wood|metal|cloth)$/.test(o.name);
        o.receiveShadow = true;
        if (o.name.indexOf(':sign') >= 0) o.renderOrder = 2;
        if (o.name.indexOf(':emit') >= 0) o.renderOrder = 2;
      }
    });
    facadeGroup = group;
    return group;
  }

  /* 稳定的彩色布条：避免每帧 Math.random */
  function k3hashC(a, b){
    const cols = [0x6a5a62, 0x80453e, 0x3f5a7a, 0xa89468, 0x4a6c36, 0x8a4f34];
    return cols[(hash(a, b) * cols.length) | 0];
  }

  function update(){
    kit.occlude(facadeGroup,FACADE_OVERHANGS,.35);
  }
  function remove(tile){
    kit.removeParts(facadeGroup,tile,FACADE_OVERHANGS);
  }
  return {build:buildFacades,update,remove,overhangs:FACADE_OVERHANGS};
}
