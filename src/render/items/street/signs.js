function streetSigns(kit,STREET){
  const {PI, _e, _m4, _p, _q, _s, initPoolMesh} = kit;
  /* =========================================================
     街边立式招牌：MAP 里没有 sign 物件，但“招牌摇摆”需要一个
     真的能动的东西。这里在人行道空地生成 8~12 块自发光招牌，
     双柱、双面搪瓷字牌和方位箭头各共用一批，爆点和大风只改矩阵。
     ========================================================= */
  const SIGNS = { group: null, list: [], mesh: null, geo: null, t: 0, total: 0 };

  // 一张图集按原牌面的 3:1 排版。双面各自排字，背面不镜像。
  function lettering(){
    const canvas=inkCanvas(512,512),g=canvas.getContext('2d');
    const ink='#173345',cream='#fff6d9';
    const position=[],uv=[],index=[];
    const rows=[['地铁站','METRO','#ea7874'],['休息区','REST AREA','#6ac5a8'],['超市','MARKET','#efb760']];
    for(let i=0;i<3;i++){
      const [label,sub,bg]=rows[i],oy=6+i*168;
      g.save();g.translate(16,oy+4);
      g.fillStyle=bg;g.fillRect(-5,-4,490,168);
      g.strokeStyle=ink;g.lineWidth=3;g.strokeRect(6,6,468,148);
      g.fillStyle=ink;g.fillRect(19,19,114,122);
      g.fillStyle=cream;g.strokeStyle=cream;g.lineWidth=7;
      g.lineCap='round';g.lineJoin='round';
      function path(...xy){
        g.beginPath();g.moveTo(xy[0],xy[1]);
        for(let j=2;j<xy.length;j+=2)g.lineTo(xy[j],xy[j+1]);
        g.stroke();
      }
      function dot(x,y,r){g.beginPath();g.arc(x,y,r,0,2*PI);g.fill();}
      if(i===0){
        g.strokeRect(46,45,60,56);g.fillRect(52,55,48,19);
        dot(58,88,5);dot(94,88,5);path(58,103,44,118);path(94,103,108,118);
        path(65,36,87,36);
      }else if(i===1){
        g.fillRect(41,63,70,10);g.fillRect(41,78,70,10);path(38,96,114,96);
        path(51,94,51,110);path(101,94,101,110);
        path(76,53,76,36);path(67,53,57,43);path(85,53,95,43);
      }else{
        path(37,48,49,48,60,93,101,93,112,61,54,61);
        path(59,76,104,76);path(75,63,77,92);path(94,64,90,92);
        dot(67,109,7);dot(97,109,7);
      }
      g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';
      g.font='bold 61px "PingFang SC","Microsoft YaHei",sans-serif';
      g.fillText(label,246,65,187);
      g.font='bold 23px Arial,sans-serif';g.fillText(sub,246,116,187);
      g.fillRect(352,28,3,104);
      g.fillStyle=cream;dot(413,80,43);g.restore();
      for(const s of [-1,1]){
        const n=position.length/3;
        for(const j of [-1,1])for(const k of [-1,1]){
          position.push(s*k*.348,1.88+i*.30+j*.116,s*.098);
          uv.push((256+k*240)/512,1-(oy+84-j*80)/512);
        }
        index.push(n,n+1,n+2,n+1,n+3,n+2);
      }
    }
    const map=new THREE.CanvasTexture(canvas);
    map.encoding=THREE.sRGBEncoding;map.anisotropy=4;map._releaseCanvas=true;
    return [MeshKit.geometry({position,uv,index}),new THREE.MeshBasicMaterial({map,toneMapped:false})];
  }
  const faceTransform=new THREE.Matrix4();
  function bearing(s,targets){
    return targets.flatMap(list=>{
      let a=0,b=0,best=Infinity;
      for(const [x,z] of list){
        const dx=x-s.x,dz=z-s.z,dist=dx*dx+dz*dz;
        if(dist>=best)continue;
        best=dist;a=dx;b=dz;
      }
      const right=a*Math.cos(s.yaw)-b*Math.sin(s.yaw);
      const toward=a*Math.sin(s.yaw)+b*Math.cos(s.yaw);
      if(!Number.isFinite(best))return [-1,1].map(()=>new THREE.Matrix4().makeScale(0,0,0));
      return [-1,1].map(side=>new THREE.Matrix4().makeRotationY(side>0?0:PI)
        .multiply(faceTransform.makeRotationZ(Math.atan2(-toward*side,right*side))));
    });
  }

  function buildSignRig(objs){
    const grid = MAP[0].grid;
    const free = MAP[0].free;
    const chosen = [];
    const freeSet = new Set();
    for (let i = 0; i < free.length; i++) freeSet.add(free[i].x + ',' + free[i].y);
    const valid = (f) => {
      if (!f || f.x < 5 || f.y < 5 || f.x > COLS - 6 || f.y > ROWS - 6) return false;
      if (!freeSet.has(f.x + ',' + f.y) || STREET_SPACE.clearway(f.x+.5,f.y+.5)) return false;
      const ch = (grid[f.y] || [])[f.x];
      if (ch !== 'y' && ch !== 'c' && ch !== 't') return false;
      for (let k = 0; k < chosen.length; k++){
        if (Math.hypot(chosen[k].x - f.x, chosen[k].y - f.y) < 4.5) return false;
      }
      for (let k = 0; k < objs.length; k++){
        const o = objs[k];
        if (!o) continue;
        if (Math.abs((Number(o.x) || 0) + 0.5 - f.x) < 1.6 &&
            Math.abs((Number(o.y) || 0) + 0.5 - f.y) < 1.6) return false;
      }
      return true;
    };
    /* 每个街区先保证一块：爆点落在任意街角附近都能看到招牌摇摆 */
    if (CITY.blocksX && CITY.blocksY){
      for (let bi = 0; bi < CITY.blocksX.length; bi++){
        for (let bj = 0; bj < CITY.blocksY.length; bj++){
          const bx = CITY.blocksX[bi], by = CITY.blocksY[bj];
          const cand = [
            { x: bx[0], y: by[0] }, { x: bx[1], y: by[0] },
            { x: bx[0], y: by[1] }, { x: bx[1], y: by[1] },
            { x: bx[0] + 1, y: by[0] }, { x: bx[1] - 1, y: by[1] },
            { x: bx[0], y: by[0] + 1 }, { x: bx[1], y: by[1] - 1 },
            { x: bx[0], y: by[0] - 1 }, { x: bx[1], y: by[1] + 1 }
          ];
          for (let k = 0; k < cand.length; k++){
            const f = cand[(k + bi + bj) % cand.length];
            if (valid(f)){ chosen.push(f); break; }
          }
        }
      }
    }
    /* 再补一些散点，让长街中段也有招牌 */
    for (let i = 0; i < free.length && chosen.length < 26; i++){
      const f = free[i];
      if (hash(f.x * 7 + 3, f.y * 11 + 5) > 0.22) continue;
      if (valid(f)) chosen.push(f);
    }
    if (!chosen.length) return null;

    const frame=STREET.sign.template(),geo=frame.geometry;
    const grp = new THREE.Group(); grp.name = 'p3:signs';
    function batch(name,g,m,n){
      const mesh=new THREE.InstancedMesh(g,m,n);
      mesh.name='p3:'+name;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow=false;mesh.receiveShadow=m===frame.material;
      initPoolMesh(mesh,n);
      mesh.visible=true;grp.add(mesh);
      return mesh;
    }
    const mesh=batch('signSway',geo,frame.material,chosen.length);
    SIGNS.plates=batch('wayplates',...lettering(),chosen.length);
    const arrow=MeshKit.geometry({position:[
      -.036,-.008,0, .003,-.008,0, .003,-.023,0, .037,0,0, .003,.023,0, .003,.008,0, -.036,.008,0],
      index:[0,1,5,0,5,6,2,3,4]});
    SIGNS.arrows=batch('wayarrows',arrow,new THREE.MeshBasicMaterial({color:0x173345,toneMapped:false}),chosen.length*6);
    // 标示直线方位。超市用朝停车场的四格门洞中心，地铁用站口，休息区用最近的长椅。
    const targets=[CITY3D.stations.map(st=>[st.entrance.x,st.entrance.y]),
      objs.filter(o=>o.kind==='bench').map(o=>[o.x+(o.w||1)*.5,o.y+(o.h||1)*.5]),
      SUPERMARKETS.map(({bx0,bx1,by1})=>[bx0+Math.floor((bx1-bx0)/2)+1,by1+.5])];
    SIGNS.list.length = 0;
    for (let i = 0; i < chosen.length; i++){
      const f = chosen[i];
      const seed = hash(f.x * 3 + 1, f.y * 5 + 2);
      SIGNS.list.push({
        x: f.x + 0.5, z: f.y + 0.5,
        yaw: (seed * 4 | 0) * PI / 2 + (seed - 0.5) * 0.25,
        amp: 0, t: 0, phase: seed * PI * 2,
        base: 0.0
      });
      const entry=SIGNS.list[i];
      entry.arrows=bearing(entry,targets);
      entry.arrows.forEach((m,j)=>m.setPosition((j%2?1:-1)*.251,1.88+.30*(j>>1),(j%2?1:-1)*.101));
    }
    SIGNS.mesh = mesh; SIGNS.geo = geo; SIGNS.group = grp; SIGNS.total = chosen.length;
    SIGNS.update(0.016, 0, true);
    return grp;
  }

  SIGNS.shakeNear = function(x, z, r, power){
    if (!SIGNS.list.length) return;
    let hit = 0;
    for (let i = 0; i < SIGNS.list.length; i++){
      const s = SIGNS.list[i];
      const d = Math.hypot(s.x - x, s.z - z);
      if (d <= r + 0.9){
        const k = 1 - Math.min(1, d / Math.max(0.1, r + 0.9));
        s.amp = Math.min(0.34, s.amp + 0.08 + k * 0.24 * Math.min(1.5, power || 1));
        s.t = 0;
        hit++;
      }
    }
    /* 冲击波也会传到最近的招牌：哪怕爆点边上没有立牌，
       最近的两块也该轻轻晃一下，不能“炸完招牌纹丝不动” */
    if (!hit){
      let a = null, b = null, da = 1e9, db = 1e9;
      for (let i = 0; i < SIGNS.list.length; i++){
        const s = SIGNS.list[i];
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < da){ b = a; db = da; a = s; da = d; }
        else if (d < db){ b = s; db = d; }
      }
      if (a && da < 26){ a.amp = Math.min(0.22, a.amp + 0.045 + 0.02 * Math.min(1.5, power || 1)); a.t = 0; }
      if (b && db < 26){ b.amp = Math.min(0.18, b.amp + 0.030 + 0.014 * Math.min(1.5, power || 1)); b.t = 0; }
    }
  };

  SIGNS.update = function(dt, wind, force){
    if (!SIGNS.mesh || !SIGNS.list.length) return;
    const ws = wind ? Math.hypot(wind.x || 0, wind.y || 0) : 0;
    const gust = Math.min(0.10, ws * 0.010);
    let any = false;
    for (let i = 0; i < SIGNS.list.length; i++){
      const s = SIGNS.list[i];
      if (!force && s.amp < 0.0004 && gust < 0.003) continue;
      s.t += dt;
      s.amp *= Math.exp(-dt * 0.75);
      if (s.amp < 0.0003) s.amp = 0;
      const swing = Math.sin(s.t * 5.4 + s.phase) * s.amp +
                    Math.sin(s.t * 1.6 + s.phase * 1.7) * gust;
      _p.set(s.x, 0, s.z);
      _q.setFromEuler(_e.set(swing * 0.75, s.yaw, swing * 0.52));
      _s.set(1, 1, 1);
      _m4.compose(_p, _q, _s);
      (s.center??=new THREE.Vector3()).set(0,2.18,0).applyMatrix4(_m4);
      SIGNS.mesh.setMatrixAt(i, _m4);
      SIGNS.plates.setMatrixAt(i,_m4);
      for(let j=0;j<6;j++)SIGNS.arrows.setMatrixAt(i*6+j,faceTransform.multiplyMatrices(_m4,s.arrows[j]));
      any = true;
    }
    if(any)for(const mesh of [SIGNS.mesh,SIGNS.plates,SIGNS.arrows])mesh.instanceMatrix.needsUpdate=true;
  };

  function build(objs){
    SIGNS.list.length=0;
    SIGNS.mesh=SIGNS.group=SIGNS.plates=SIGNS.arrows=null;
    return buildSignRig(objs);
  }
  return Object.assign(SIGNS,{build});
}
