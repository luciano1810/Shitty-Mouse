// 潮湾地下管网：地面井盖按城区接入，地下通道按独立里程铺设。
const TideSewer = (() => {
  'use strict';

  const T = typeof TILE !== 'undefined' ? TILE : 40;
  // 海角站南端以外的直线隧道，排水管贴道床东侧。位置沿实际轨道里程计算。
  const stop=CITY3D.railStops.find(st=>st.id==='old');
  const track=CITY3D.railways.find(line=>line.id===stop.lineId);
  const railDoor={station:stop.id,line:track.id,s:stop.s+23.7,half:.50,edge:2.43,x:-38.6};
  const mouth=track.at(railDoor.s,-railDoor.edge);
  const SEWER_Y=mouth.y+RailSection.footing(railDoor.edge);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const now = () => (typeof G !== 'undefined' && G ? G.t || 0 : 0);

  // 地下里程独立于街面。前三条边连接老城原有的检修厅和三条支道。
  const HUB_R = 3.65, CORR_HW = 1.92, ROOM_R = 7.3, MOUTH = 6.94;
  const nodes = [
    ['oldtown', 0, 0],
    ['neighbor', 0, -30],
    ['commercial', 32, 0],
    ['building', -28, 0],
    ['residential-west', -18, 33],
    ['residential-mid', 20, 42],
    ['downtown', 64, -15],
    ['civic-park', 60, 31],
    ['industrial', 0, 70],
    ['waterfront', 100, 10],
    ['sail-north', 123, -29],
    ['sail-city', 139, 14],
    ['sail-quay', 127, 55],
    ['cape-village', 32, 94],
    ['cape-park', 73, 85],
    ['cape-strand', 102, 75],
    ['plant', 160, -19],
    ['cat-island', 202, 16]
  ].map(([id,x,z],index)=>({id,x,z,index,angles:[]}));
  const links = [
    [0,1], [0,2], [0,3], [1,3], [1,2], [3,4], [4,5], [4,8], [2,5], [2,6],
    [5,7], [5,8], [6,7], [6,9], [6,10], [7,9], [7,14], [8,13], [5,13], [9,10],
    [9,11], [9,12], [10,11], [10,16], [11,12], [11,16], [12,15], [13,14],
    [14,15], [16,17], [11,17]
  ];
  const edges = links.map(([i,j])=>{
    const a=nodes[i], b=nodes[j], dx=b.x-a.x, dz=b.z-a.z;
    const length=Math.hypot(dx,dz), yaw=Math.atan2(dx,dz);
    a.angles.push(yaw);
    b.angles.push(Math.atan2(-dx,-dz));
    return {a,b,length,yaw,ux:dx/length,uz:dz/length};
  });
  nodes[3].angles.push(-Math.PI/2);
  // 把梯子放在最宽的实墙中央，避开所有斜向洞口。
  for (const n of nodes) {
    n.angles.sort((a,b)=>a-b);
    let gap=0;
    n.walls=n.angles.map((a,i)=>{
      const b=n.angles[i+1] ?? n.angles[0]+Math.PI*2;
      if (b-a>gap) { gap=b-a; n.ladder=(a+b)/2; }
      return [a,b];
    });
  }
  let entryNode = nodes[0];
  let surfaceCovers = [];
  let sections = [];
  let chart = null;

  let inSewer = false;
  let root = null;
  let homeCoverMesh = null;
  const originX=mouth.x-railDoor.x, originZ=mouth.z;
  const pipeEnd=nodes[3].x-MOUTH;
  let exits = [];
  let sewerPickups = [];
  let sewerBuddies = [];
  let waterMesh = null;
  let stations = [];
  let runOwner = null;
  let lastSplashT = 0;
  let fade = null; // { phase: 'out'|'hold'|'in', t: 0, outDur: 0.26, holdDur: 0.06, inDur: 0.30, alpha: 0, onPeak: fn }
  const savedVis = new Map();

  // 老城出生屋门口南侧保证有一个真实地面井盖入口
  const HOME_MANHOLE = { id: 'home-manhole', tx: 36, tz: 27, label: '老城街口井盖' };

  function onEdge(e,x,z,width) {
    const dx=x-e.a.x, dz=z-e.a.z;
    const s=dx*e.ux+dz*e.uz;
    return s>=0 && s<=e.length && Math.abs(dx*e.uz-dz*e.ux)<=width;
  }

  function insideTunnel(x,z,pad=0) {
    if (x>=railDoor.x-.04 && x<=nodes[3].x && Math.abs(z)<=railDoor.half-.17-pad) return true;
    if (Math.max(Math.abs(x),Math.abs(z))<=HUB_R-pad ||
        (Math.abs(x)<=CORR_HW-pad && z>=0 && z<=11.2-pad)) return true;
    const radius=ROOM_R-.42-pad;
    for (let i=1;i<nodes.length;i++) {
      const n=nodes[i];
      if ((x-n.x)**2+(z-n.z)**2<=radius*radius) return true;
    }
    return edges.some(e=>onEdge(e,x,z,CORR_HW-pad));
  }

  function inChannel(x,z) {
    if (Math.abs(x)<.78 && z>2.2 && z<12) return true;
    return edges.some(e=>{
      if (!onEdge(e,x,z,.78)) return false;
      const along=(x-e.a.x)*e.ux+(z-e.a.z)*e.uz;
      return along>(e.a.index?7.42:2.2) && along<e.length-7.42;
    });
  }

  function atPipe() {
    return inSewer && rat.x/T-originX<pipeEnd+.44 && Math.abs(rat.y/T-originZ)<.6;
  }

  function footing() {
    if (!inSewer) return SEWER_Y;
    const x=rat.x/T-originX, z=rat.y/T-originZ;
    if (x<pipeEnd-.45 && Math.abs(z)<.6) return SEWER_Y;
    const distance=Math.hypot(x,z);
    if (distance<1.06) return SEWER_Y+.11;
    if (distance<2.2) return SEWER_Y+.04;
    for (let i=1;i<nodes.length;i++) {
      const n=nodes[i],d2=(x-n.x)**2+(z-n.z)**2;
      if (d2<7.42**2) return SEWER_Y+(d2 < 1.85**2 ? .095 : .04);
    }
    return SEWER_Y+(inChannel(x,z)?-.045:.08);
  }

  function homeManholePos() {
    if (typeof MAP === 'undefined' || !MAP[0]?.grid) {
      return { x: (HOME_MANHOLE.tx + 0.5) * T, y: (HOME_MANHOLE.tz + 0.5) * T, wx: HOME_MANHOLE.tx + 0.5, wz: HOME_MANHOLE.tz + 0.5 };
    }
    for (let r = 0; r <= 6; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = HOME_MANHOLE.tx + dx, z = HOME_MANHOLE.tz + dz;
          const ch = MAP[0].grid[z]?.[x];
          if (ch && ['y', 'c', 'a', '.'].includes(ch) && !(typeof isBlockedAt === 'function' && isBlockedAt((x + 0.5) * T, (z + 0.5) * T, 14))) {
            return { x: (x + 0.5) * T, y: (z + 0.5) * T, wx: x + 0.5, wz: z + 0.5 };
          }
        }
      }
    }
    return { x: (HOME_MANHOLE.tx + 0.5) * T, y: (HOME_MANHOLE.tz + 0.5) * T, wx: HOME_MANHOLE.tx + 0.5, wz: HOME_MANHOLE.tz + 0.5 };
  }

  function ensureHomeCoverMesh() {
    if (homeCoverMesh || typeof R3 === 'undefined' || !R3.scene || typeof THREE === 'undefined' || typeof RIG === 'undefined') return;
    const parts = [];
    const cyl = (c, x, y, z, r, h) => RIG.addPart(parts, RIG.cylG(r, r, h, 14), c, x, y, z, 0, 0, 0);
    cyl(0x3a4048, 0, 0.03, 0, 0.58, 0.06);
    cyl(0x525a64, 0, 0.065, 0, 0.48, 0.04);
    cyl(0x23282e, 0, 0.088, 0, 0.12, 0.02);
    homeCoverMesh = new THREE.Group();
    const geo=RIG.bake(parts), mat=new THREE.MeshLambertMaterial({vertexColors:true});
    for (const p of covers()) {
      const cover=new THREE.Mesh(geo,mat);
      cover.name=p.label+'下水道井盖';
      p.base=CITYGAME.groundYAt(p.wx*T,p.wz*T)||0;
      cover.position.set(p.wx,p.base+.02,p.wz);
      homeCoverMesh.add(cover);
    }
    R3.scene.add(homeCoverMesh);
  }

  function findSafeStreetNear(cx, cz) {
    if (typeof MAP === 'undefined' || !MAP[0]?.grid) return null;
    const gx = Math.round(cx), gz = Math.round(cz);
    for (let r = 0; r <= 14; r += 2) {
      for (let dz = -r; dz <= r; dz += 2) {
        for (let dx = -r; dx <= r; dx += 2) {
          const x = gx + dx, z = gz + dz;
          const ch = MAP[0].grid[z]?.[x];
          if (ch && ['y', 'c', 'z', 'g', 'a'].includes(ch)) {
            if (!(typeof isBlockedAt === 'function' && isBlockedAt((x + 0.5) * T, (z + 0.5) * T, 14))) {
              return { x: x + 0.5, z: z + 0.5 };
            }
          }
        }
      }
    }
    return null;
  }

  // 白帆北的核电站保留独立检修口。
  const plantExit={id:'plant',name:TIDE_SITE.plant.name,labelX:TIDE_SITE.plant.gate[0]+12,labelY:116,color:'#6bbfb8'};
  const exitZoneAt=(x,z)=>TIDE_SITE.plantZone(x,z)?plantExit:CITY3D.districtAt(x,z);
  // 优先选区内靠近地名标注的完好井盖。没有市政井盖的区域另设检修口。
  function districtStreet(d) {
    const x=d.labelX, z=d.id==='cat-island'?TIDE_SITE.offshore.arrival:d.labelY;
    for (let r=0;r<=72;r++) {
      for (let i=-r;i<=r;i++) for (const [dx,dz] of [[i,-r],[i,r],[-r,i],[r,i]]) {
        const tx=Math.floor(x)+dx, tz=Math.floor(z)+dz;
        if (!['y','c','z','g','a','.'].includes(MAP[0].grid[tz]?.[tx])) continue;
        if (exitZoneAt(tx,tz)?.id!==d.id || isBlockedAt((tx+.5)*T,(tz+.5)*T,16)) continue;
        return {wx:tx+.5,wz:tz+.5,id:d.id,label:d.name};
      }
    }
    return null;
  }

  function covers() {
    if (!surfaceCovers.length) {
      surfaceCovers.push({...homeManholePos(),id:'oldtown',label:'老城'});
      for (const d of [CITY3D.districts.find(q=>q.id==='cat-island'),plantExit]) {
        const p=districtStreet(d);
        if (p) surfaceCovers.push(p);
      }
    }
    return surfaceCovers;
  }

  function resolveExits(entryX, entryZ) {
    const district=exitZoneAt(entryX,entryZ);
    entryNode=nodes.find(n=>n.id===district?.id)||nodes[0];
    const sites=new Map(covers().map(p=>[p.id,p]));
    let neighbor=null, nearestHole=Infinity;
    for (const r of CITYACT.outdoorRecs()) {
      if (r.type!=='manhole'||r.broken) continue;
      const wx=r.px/T, wz=r.py/T, d=exitZoneAt(wx,wz);
      if (!d) continue;
      const range=Math.hypot(wx-d.labelX,wz-d.labelY);
      if (range<(sites.get(d.id)?.range??Infinity) && d.id!=='oldtown') sites.set(d.id,{wx,wz,range});
      const delta=Math.hypot(wx-HOME_MANHOLE.tx,wz-HOME_MANHOLE.tz);
      if (delta>14 && delta<nearestHole && Math.hypot(wx-entryX,wz-entryZ)>2) {
        neighbor={wx,wz}; nearestHole=delta;
      }
    }
    const out=[];
    for (const n of nodes) {
      if (n.id==='building') continue;
      const d=n.id===plantExit.id?plantExit:CITY3D.districts.find(item=>item.id===n.id);
      const back=n===entryNode;
      const p=back ? {wx:entryX,wz:entryZ} : n.id==='neighbor' ? neighbor : sites.get(n.id) || (d && districtStreet(d));
      if (!p) continue;
      const sign=d?.name||'老城北街';
      out.push({
        id:back?'back':n.id==='commercial'?'trunk':n.id, node:n.index,
        kind:'street',tx:p.wx,tz:p.wz,sign,
        label:(back?'原路爬回 · ':'爬出井盖 · ')+sign,
        color:back?0xffdf71:parseInt(d?.color.slice(1)||'7df0c4',16)
      });
    }
    // 4) 西支道：附近可进入的建筑地漏，无可用建筑时通向街面。
    let building = null, nearest = Infinity;
    const buildings = typeof CITY3D !== 'undefined' && (CITY3D.allBuildings || CITY3D.buildings);
    for (const b of buildings || []) {
      if (!b.entrance || !b.floors?.length || (typeof CITYBREACH !== 'undefined' && CITYBREACH.ruined(b.id))) continue;
      const dist = Math.hypot(b.entrance.x - entryX, b.entrance.y - entryZ);
      if (dist < nearest) { building = b; nearest = dist; }
    }
    if (building) {
      out.push({
        id: 'building', node:3, kind: 'building', buildingId: building.id,
        tx: building.entrance.x + 0.5, tz: building.entrance.y + 0.5,
        label: '沿地漏潜入 · ' + building.name, sign: building.name, color: 0xffba82
      });
    } else {
      const street = findSafeStreetNear(entryX - 20, entryZ) || { x: entryX, z: entryZ };
      out.push({
        id: 'building', node:3, kind: 'street', tx: street.x, tz: street.z,
        label: '从西侧地漏钻出', sign: '街面地漏', color: 0xffba82
      });
    }
    for (const ex of out) {
      const n=nodes[ex.node];
      ex.lx=n.index ? n.x+6.35*Math.sin(n.ladder) : 3.15;
      ex.lz=n.index ? n.z+6.35*Math.cos(n.ladder) : -3.15;
    }
    chart={
      nodes:nodes.map(n=>[n.x,n.z,n.id==='building'?'街屋地漏':out.find(ex=>ex.node===n.index)?.sign||'检修厅']),
      links,metro:[railDoor.x,0],entry:entryNode.index,marks:out.map(ex=>[ex.lx,ex.lz]),player:[0,0]
    };
    return out;
  }

  function mapData() {
    if (!inSewer || !chart) return null;
    chart.player[0]=rat.x/T-originX;
    chart.player[1]=rat.y/T-originZ;
    chart.tasks=stations.filter(s=>s.id!=='crew'&&!s.done).map(s=>[s.lx,s.lz,s.name||'箱']);
    return chart;
  }

  function isolateScene(hide) {
    if (!hide) {
      for (const [obj, visible] of savedVis) obj.visible = visible;
      savedVis.clear();
      return;
    }
    if (!R3.scene) return;
    let player = G3.ratGroup?.();
    while (player?.parent && player.parent !== R3.scene) player = player.parent;
    for (const obj of R3.scene.children) {
      if (obj === root || obj === player || obj.isLight || obj.isCamera) continue;
      savedVis.set(obj, obj.visible);
      obj.visible = false;
    }
  }

  // 每次入井独立计进度，不依赖渲染场景是否已挂载。
  function makeStations() {
    // 使用本局实际选角，两个伙伴各自持有独立的待机姿态。
    const others = HERO3.roster.filter(hero => hero.id !== HERO3.active.id);
    sewerBuddies = others.map((hero,i) => ({
      id:'crew', hero, lx:i ? 1.2 : -1.1, lz:i ? 9.5 : 9.2,
      h:hero.body.height + .1, pose:{ang:0}, nextSay:0,
      line:i ? '东边能跨区，西边的地漏通向街屋。' : '在水渠里跑一跑，就能洗掉气味！'
    }));
    return [
      { id: 'north', name: '北', lx: -1.81, lz: -6.4, h: 1.25 },
      { id: 'east', name: '东', lx: 6.4, lz: -1.81, h: 1.25 },
      { id: 'cache', lx: -6.4, lz: 1.45, h: 0.82 },
      ...sewerBuddies
    ];
  }

  function remaining() {
    return stations.filter(s => s.name && !s.done).map(s => s.name).join('、');
  }

  function stationLabel(s) {
    if (s.name) return '打开' + s.name + '侧水阀';
    if (s.id === 'crew') return '向' + s.hero.name + '打听补给';
    return remaining() ? '查看补给箱锁扣' : '打开鼠帮补给箱';
  }

  function useStation(s) {
    if (!inSewer || !s || !stations.includes(s) || offer()?.ref !== s) return false;
    const hint = () => remaining() ? '还要打开' + remaining() + '侧水阀，沿墙找红色手轮。' : '锁已经开了，去西侧橙灯下拿补给！';
    if (s.id === 'crew' || (s.id === 'cache' && remaining())) {
      s.model?.playOnce('earTwitch');
      const reply = stations.find(item => item.id === 'cache').done ? '出井后有 30 秒轻步和除味。' : hint();
      UI3.toast((s.hero ? s.hero.name + ' · ' : '') + reply, 'info', 4);
      return true;
    }
    s.done = true;
    s.started = now();
    if (s.name) {
      sfx.click();
      UI3.toast(s.name + '阀已开 · ' + hint(), 'good', 4);
    } else {
      rat.stamina = CFG.staminaMax;
      const gain = Math.min(40, CFG.gutMax - rat.gut);
      rat.gut += gain;
      sfx.eat();
      UI3.toast('体力回满' + (gain>0 ? '，饱食 +' + Math.ceil(gain) : '') + ' · 出井后轻步、除味 30 秒', 'good', 4);
    }
    return true;
  }

  function buildStations() {
    const steel = 0x455459, brass = 0xe5ad56;
    const cube = new THREE.BoxGeometry(1,1,1);
    const piece = (list,c,x,y,z,w,h,d,a=0) => RIG.addPart(list,cube,c,x,y,z,0,0,a,w,h,d);
    function mesh(parent, list, y, z, unlit=false) {
      const Mat = unlit ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
      const obj = new THREE.Mesh(RIG.bake(list),new Mat({vertexColors:true}));
      obj.position.set(0,y,z);
      parent.add(obj);
      return obj;
    }
    for (const s of stations) {
      if (s.id === 'crew') continue;
      const group = new THREE.Group();
      group.position.set(s.lx,0,s.lz);
      group.rotation.y = s.id === 'north' ? Math.PI/2 : s.id === 'cache' ? Math.PI : 0;
      root.add(group);
      const fixed = [], moving = [], lamp = [];
      if (s.name) {
        // 手轮沿局部 Z 轴旋转，黄标显示角度。
        piece(fixed,steel,0,1.05,-0.22,0.17,2,0.2);
        for (const y of [0.26,0.86,1.64,1.98]) piece(fixed,brass,0,y,-0.22,0.24,0.08,0.26);
        RIG.addPart(fixed,RIG.cylG(.19,.19,.32,12),steel,0,.94,-.09,Math.PI/2);
        for (let i=0;i<16;i++) {
          const a=i*Math.PI/8;
          piece(moving,i===4?brass:0xed4830,.36*Math.cos(a),.36*Math.sin(a),0,.075,.16,.085,a);
        }
        for (let i=0;i<3;i++) piece(moving,0xe84222,0,0,0,.7,.049,.05,i*Math.PI/3);
        piece(moving,brass,0,0,.05,.14,.14,.09);
        s.moving=mesh(group,moving,.94,.11);
        piece(lamp,0xffffff,0,0,0,.19,.09,.06);
        s.lamp=mesh(group,lamp,1.49,-.09,true);
      } else {
        piece(fixed,0x754931,0,.34,0,1.18,.5,.69);
        piece(moving,0xb77843,0,0,.35,1.21,.16,.72);
        for (const side of [-1,1]) {
          piece(fixed,steel,side*.42,.34,0,.11,.54,.73);
          piece(moving,brass,side*.42,0,.35,.11,.18,.74);
        }
        piece(fixed,brass,0,.46,.37,.31,.25,.08);
        piece(lamp,0xffffff,0,0,0,.18,.085,.04);
        s.lamp=mesh(group,lamp,.46,.42,true);
        s.moving=mesh(group,moving,.67,-.35);
      }
      mesh(group,fixed,0,0);
      s.light=new THREE.PointLight(0xff6832,1.35,3.4);
      s.light.position.set(0,s.h,.57);
      group.add(s.light);
    }
  }

  function updateStations() {
    for (const s of stations) {
      if (!s.moving) continue;
      const open = s.name ? s.done : !remaining();
      const t = s.done ? clamp((now()-s.started)/.65,0,1) : 0;
      const angle = t*t*(3-2*t);
      if (s.name) s.moving.rotation.z = -angle*Math.PI*1.5;
      else s.moving.rotation.x = -angle*1.45;
      s.lamp.material.color.setHex(open ? 0x64ffbb : 0xff5b24);
      s.light.color.copy(s.lamp.material.color);
      s.light.intensity = open ? 2.4 : 1.35;
    }
  }

  function buildSewerGeometry() {
    if (typeof THREE === 'undefined' || typeof RIG === 'undefined' || typeof R3 === 'undefined' || !R3.scene) return;
    if (root) R3.scene.remove(root);
    root = new THREE.Group();
    root.name = '潮湾地下水道管网';
    root.position.set(originX, SEWER_Y, originZ);

    let parts = [], glowParts = [];
    const box = (c, x, y, z, w, h, d) => RIG.addPart(parts, RIG.boxG(w, h, d), c, x, y, z);
    const cyl = (c, x, y, z, r, h, ry = 0, rz = 0, rx = 0) => RIG.addPart(parts, RIG.cylG(r, r, h, 12), c, x, y, z, rx, ry, rz);
    const glowBox = (c, x, y, z, w, h, d) => RIG.addPart(glowParts, RIG.boxG(w, h, d), c, x, y, z);

    const brick = 0x454f4c, darkBrick = 0x2b3331, mortar = 0x353e3c;
    const stone = 0x5c6662, wetBed = 0x1e2b2a, pipeCol = 0x73523d, metal = 0x8697a0;

    box(stone, 0, -0.04, 0, 4.4, 0.16, 4.4);
    box(darkBrick, 0, 3.74, 0, 9.0, 0.30, 9.0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        box(brick, sx * 3.28, 1.80, sz * 4.12, 2.25, 4.10, 0.42);
        box(brick, sx * 4.12, 1.80, sz * 3.28, 0.42, 4.10, 2.25);
        box(mortar, sx * 3.92, 1.80, sz * 3.92, 0.45, 3.90, 0.45);
        if (sx !== 1 || sz !== -1) box(darkBrick, sx * 3.15, 3.40, sz * 3.15, 1.80, 0.45, 1.80);
      }
    }

    // 东北角返回井口竖井与壁挂铁梯
    cyl(0x1b2120, 3.15, 3.49, -3.15, 0.68, 0.22);
    glowBox(0xc9f5e6, 3.15, 3.37, -3.15, 0.85, 0.06, 0.85);
    for (let ry = 0.28; ry <= 3.35; ry += 0.40) box(metal, 3.15, ry, -3.72, 0.56, 0.05, 0.05);
    box(metal, 2.87, 1.82, -3.72, 0.05, 3.45, 0.05);
    box(metal, 3.43, 1.82, -3.72, 0.05, 3.45, 0.05);
    glowBox(0xffe07d, 3.15, 2.55, -3.86, 0.86, 0.22, 0.08);

    // 中央检修盖与四角铺石。水渠从洗味判定的边界开始。
    cyl(darkBrick, 0, 0.045, 0, 1.06, 0.04);
    cyl(0x77857c, 0, 0.066, 0, 0.98, 0.024);
    cyl(0x364744, 0, 0.081, 0, 0.89, 0.02);
    for (let i = -5; i <= 5; i++) {
      const z = i * 0.14;
      box(0x687872, 0, 0.096, z, 2 * Math.sqrt(0.72 - z*z), 0.028, 0.064);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      box(stone, sx * 3.12, -0.04, sz * 3.12, 1.86, 0.16, 1.86);
      for (const y of [0.19, 2.95]) {
        box(mortar, sx * 3.05, y, sz * 3.86, 1.7, 0.24, 0.16);
        box(mortar, sx * 3.86, y, sz * 3.05, 0.16, 0.24, 1.7);
      }
    }

    // 局部坐标 s 沿支道向外，u 横跨水渠。重复砖块共享简单几何，统一烘焙。
    const block = new THREE.BoxGeometry(1, 1, 1);
    const masonry = [0x635c50, 0x595b51, 0x696356, 0x565950, 0x605d54];
    let channels = [];
    function corridor(dx, dz, end, tint, tile=null) {
      const alongX = dx !== 0;
      const bed = tile ? 0 : 2.2;
      const start = tile ? 0 : 3.85, len = end - start, mid = start + len / 2;
      const x = (s, u) => alongX ? dx * s : u;
      const z = (s, u) => alongX ? u : dz * s;
      function slab(c, s, u, y, length, width, height, angle = 0, list = parts) {
        RIG.addPart(list, block, c, x(s,u), y, z(s,u),
          alongX ? angle : 0, 0, alongX ? 0 : -angle,
          alongX ? length : width, height, alongX ? width : length);
      }
      function pipe(c, s, u, y, r, length) {
        cyl(c, x(s,u), y, z(s,u), r, length, 0, alongX ? Math.PI/2 : 0, alongX ? 0 : Math.PI/2);
      }

      if (dz===1 && !tile) slab(darkBrick, end + 0.25, 0, 1.8, 0.52, 5.3, 4.2);
      slab(wetBed,(end+bed)/2,0,-.2,end-bed,4.5,.19);
      slab(darkBrick, mid, 0, 3.78, len + 0.4, 5.25, 0.4);
      // 连续筒拱与突出拱券共用圆心，拱脚落在墙垛上。
      function vault(s, depth, rib) {
        const step = 2.56 / 17, radius = rib ? 2.22 : 2.38;
        for (let i = -8; i <= 8; i++) {
          const a = i * step;
          const color = rib ? (i === 0 ? 0x978976 : i % 2 ? stone : 0x73756a)
                            : (i % 2 ? 0x424842 : 0x494e47);
          slab(color, s, radius * Math.sin(a), 1.23 + radius * Math.cos(a),
            depth, 2 * radius * Math.tan(step / 2) + 0.012, rib && !i ? 0.34 : 0.25, a);
        }
      }
      vault(mid, len + 0.12, false);
      const tiles = Math.ceil((end - bed) / 1.1), stride = (end - bed) / tiles;
      for (const side of [-1, 1]) {
        slab(mortar, mid, side * 2.42, 1.8, len + 0.16, 0.42, 4.1);
        for (let row = 0; row < 7; row++) {
          for (let a = start - (row % 2) * 0.43; a < end; a += 0.86) {
            const from = Math.max(start,a), to = Math.min(end,a + 0.86);
            if (to - from < 0.04) continue;
            const k = Math.abs(Math.floor(a * 13 + row * 7 + side));
            slab(row === 0 ? 0x394c45 : masonry[k % masonry.length],
              (from + to)/2, side * 2.21, 0.19 + row * 0.29, to - from - 0.018, 0.07, 0.274);
          }
        }
        slab(darkBrick, (end + bed)/2, side * 1.5, -0.06, end - bed, 1.44, 0.19);
        for (let i = 0; i < tiles; i++) {
          const s = bed + (i + 0.5) * stride;
          slab(i % 3 ? stone : 0x65706b, s, side * 1.58, 0.05, stride - 0.018, 1.24, 0.06);
          slab(i % 4 ? 0x81877c : 0x757d71, s, side * 0.865, 0.034, stride - 0.014, 0.17, 0.136);
        }
        pipe(side < 0 ? pipeCol : 0x477270, mid, side * 1.84, 2.12, 0.114, len);
        pipe(darkBrick, start, side * 1.84, 2.12, 0.15, 0.12);
      }
      for (let s = start + 0.18; s < end - 0.8; s += 4.2) {
        vault(s, 0.32, true);
        for (const side of [-1, 1]) {
          slab(stone, s, side * 2.12, 1, 0.32, 0.21, 2);
          for (const y of [0.22, 1.84]) slab(0x77796d, s, side * 2.1, y, 0.42, 0.26, 0.19);
          pipe(0x384241, s, side * 1.84, 2.12, 0.155, 0.16);
          pipe(metal, s - 0.06, side * 1.84, 2.12, 0.162, 0.032);
        }
        const light = new THREE.PointLight(tint, 2.8, 5.4);
        light.position.set(x(s,-1.48),1.46,z(s,-1.48));
        (tile||root).add(light);
        slab(0x243332, s, -1.99, 1.43, 0.29, 0.14, 0.54);
        slab(tint, s, -1.89, 1.43, 0.17, 0.1, 0.36, 0, glowParts);
        for (const y of [1.24, 1.43, 1.62]) slab(darkBrick, s, -1.88, y, 0.22, 0.16, 0.036);
      }

      slab(0x317b72, (end + bed)/2, 0, -0.06, end - bed, 1.56, 0.02, 0, channels);
    }
    corridor(0,-1,-nodes[1].z-MOUTH,0x9ef5dc);
    corridor(0,1,12,0xffd68e);
    corridor(1,0,nodes[2].x-MOUTH,0x9cc8ff);
    corridor(-1,0,-nodes[3].x-MOUTH,0xffba82);

    // 木箱桌、铜包角与荧光菇丛
    box(0x513728, 0, 0.25, 9.8, 1.14, 0.56, 0.74);
    for (let i = -2; i <= 2; i++) {
      box(i % 2 ? 0x93643e : 0xaa784e, i * 0.23, 0.54, 9.8, 0.224, 0.07, 0.8);
      box(0x87603d, i * 0.22, 0.27, 9.42, 0.21, 0.47, 0.05);
    }
    for (const x of [-0.51,0.51]) box(0xb59265, x, 0.27, 9.39, 0.07, 0.53, 0.06);
    function mushroom(list, x, y, z, r) {
      RIG.addPart(list, RIG.cylG(r*0.23,r*0.39,r*1.25,8), 0xadd2ad, x,y+r*0.6,z);
      RIG.addPart(list, RIG.sphG(r,8,6), 0x6fd8ac, x,y+r*1.35,z, 0,0,0, 1,0.59,1);
    }
    for (const [x,z] of [[-1.62,8.6],[1.55,9.2]]) {
      mushroom(glowParts,x,0.08,z,0.18);
      mushroom(glowParts,x-0.19,0.08,z-0.14,0.1);
      mushroom(glowParts,x+0.2,0.08,z-0.1,0.125);
    }

    const shellMesh = new THREE.Mesh(RIG.bake(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
    const glowMesh = new THREE.Mesh(RIG.bake(glowParts), new THREE.MeshBasicMaterial({ vertexColors: true }));
    root.add(shellMesh, glowMesh);

    shellMesh.material.sewerSurface = 'masonry';
    waterMesh = new THREE.Mesh(RIG.bake(channels), new THREE.MeshStandardMaterial({vertexColors:true, roughness:.23}));
    waterMesh.material.sewerSurface = 'water';
    root.add(waterMesh);

    // 每段复用同一套双跨拱券。仅沿行进方向缩放，斜巷的宽度和拱高保持一致。
    const waterMaterial=waterMesh.material;
    const lit=shellMesh.material, unlit=glowMesh.material;
    const tile=new THREE.Group();
    parts=[]; glowParts=[]; channels=[];
    corridor(0,1,8.4,0x94d9c9,tile);
    const kit=[
      [RIG.bake(parts),lit],[RIG.bake(glowParts),unlit],[RIG.bake(channels),waterMaterial]
    ];
    function addSection(group,x,z,radius) {
      group.position.set(x,0,z);
      root.add(group);
      sections.push({group,x,z,radius});
    }
    // 低矮排水管直接搭在道床边缘。弧形内衬和两端的砖券共用同一个净空。
    const access=new THREE.Group();
    const run=nodes[3].x-MOUTH-railDoor.x;
    const bore=railDoor.half, spring=.32;
    parts=[]; glowParts=[];
    const slab=(c,x,y,z,w,h,d,rx=0)=>RIG.addPart(parts,block,c,x,y,z,rx,0,0,w,h,d);
    const trackFace=3.62-railDoor.edge;
    slab(0x45514b,run/2,-.06,0,run+.06,.12,1.3);
    slab(0x263f39,run/2,.005,0,run,.009,.31);
    for (const side of [-1,1]) {
      slab(0x38433e,(trackFace+run)/2,spring/2,side*(bore+.06),run-trackFace+.06,spring+.02,.12);
      slab(0x725341,run-.16,.46,side*1.39,.33,.93,1.74);
      slab(mortar,run-.14,.18,side*1.39,.4,.35,1.74);
      for (const x of [trackFace,run]) {
        slab(0x795e49,x,.16,side*(bore+.09),.43,.32,.18);
      }
    }
    slab(brick,run-.16,2.22,0,.34,2.81,4.52);
    slab(darkBrick,run-.12,3.32,0,.52,.49,4.55);
    const step=Math.PI/15;
    for (let i=-7;i<=7;i++) {
      const angle=i*step;
      const arc=(c,x,r,depth,h)=>slab(c,x,spring+r*Math.cos(angle),r*Math.sin(angle),
        depth,h,2*r*Math.tan(step/2)+.01,angle);
      arc(0x36433e,(trackFace+run)/2,bore+.06,run-trackFace+.05,.13);
      for (const x of [trackFace,run]) {
        arc([0x986e52,0x705544,0x88654d][(i+9)%3],x,bore+.085,.42,.18);
      }
      if (i%2===0) arc(0x253a36,(trackFace+run)/2,bore-.008,.054,.04);
    }
    // 封住券肩背后的矩形余隙，留下粗糙的砖石轮廓。
    for (let i=-10;i<=10;i++) {
      const z=i*bore/10.5;
      // 取靠近拱顶一侧的边缘高度，避免填缝砖伸进内衬。
      const inner=Math.max(0,Math.abs(z)-bore/21);
      const y=spring+Math.sqrt(bore*bore-inner*inner)+.012;
      for (const x of [trackFace,run-.16]) slab(mortar,x,(y+.95)/2,z,.33,.95-y,bore/10.5+.002);
    }
    for (const x of [trackFace-.59,run+.64]) {
      const lamp=new THREE.PointLight(0xf5bc73,.56,2.55);
      lamp.position.set(x,.77,.52);
      access.add(lamp);
    }
    access.add(new THREE.Mesh(RIG.bake(parts),lit));
    addSection(access,railDoor.x,0,run);
    for (const e of edges) {
      if (!e.a.index) continue;
      const span=e.length-2*MOUTH;
      const count=Math.max(1,Math.round(span/8.4));
      const group=new THREE.Group();
      group.rotation.y=e.yaw;
      for (let i=0;i<count;i++) {
        const piece=new THREE.Group();
        for (const [geo,mat] of kit) piece.add(new THREE.Mesh(geo,mat));
        for (const lamp of tile.children) piece.add(lamp.clone());
        piece.scale.z=span/(count*8.4);
        piece.position.z=span*(i/count-.5);
        group.add(piece);
      }
      addSection(group,(e.a.x+e.b.x)/2,(e.a.z+e.b.z)/2,span/2);
    }

    // 圆厅外墙按实际支路方位切开。两侧的收口石与通道边缘相接。
    const opening=Math.atan2(2.18,MOUTH);
    for (const n of nodes.slice(1)) {
      const group=new THREE.Group();
      parts=[]; glowParts=[];
      const exit=exits.find(ex=>ex.node===n.index);
      const tint=exit?.color||0x96ccbc;
      function radial(c,a,r,y,w,h,d,list=parts) {
        RIG.addPart(list,block,c,Math.sin(a)*r,y,Math.cos(a)*r,0,a,0,w,h,d);
      }
      RIG.addPart(parts,RIG.cylG(7.42,7.42,.24,48),stone,0,-.08,0);
      RIG.addPart(parts,RIG.cylG(7.65,7.65,.3,48),darkBrick,0,3.72,0);
      cyl(mortar,0,.052,0,1.85,.04);
      cyl(0x3a524f,0,.077,0,1.62,.035);
      for (const [a,b] of n.walls) {
        const width=b-a-2*opening;
        const count=Math.ceil(width/.155), step=width/count;
        const w=2*ROOM_R*Math.tan(step/2)+.045;
        for (let i=0;i<count;i++) {
          const angle=a+opening+(i+.5)*step;
          radial(i%2?brick:0x505954,angle,ROOM_R+.16,1.78,w,3.85,.38);
          radial(mortar,angle,ROOM_R,.26,w,.48,.26);
          radial(0x333f3f,angle,ROOM_R,3.27,w,.64,.64);
          radial(tint,angle,ROOM_R-.13,2.54,w,.085,.07,glowParts);
          if (i%3===0) radial(0x384949,angle,ROOM_R,1.54,.19,3,.27);
        }
        radial(tint,a,1.32,.103,.18,.018,.74,glowParts);
        if (n.index!==3 || a!==-Math.PI/2) radial(tint,a,MOUTH,3.28,1.8,.09,.14,glowParts);
      }
      if (exit) {
        const a=n.ladder;
        for (const side of [-1,1]) radial(metal,a+side*.064,6.83,1.75,.09,3.4,.09);
        for (let y=.3;y<3.45;y+=.33) radial(0xd2b582,a,6.81,y,.88,.062,.08);
        radial(0x17272b,a,6.71,2.66,1.54,.48,.14);
        radial(tint,a,6.61,2.66,1.36,.31,.08,glowParts);
        const light=new THREE.PointLight(tint,5,7);
        light.position.set(5.2*Math.sin(a),2.3,5.2*Math.cos(a));
        group.add(light);
      }
      const lamp=new THREE.PointLight(0xffebc6,6,10);
      lamp.position.set(0,2.96,0);
      cyl(0x243936,0,3.52,0,.96,.22);
      RIG.addPart(glowParts,RIG.cylG(.77,.77,.09,24),0xffedbd,0,3.38,0);
      group.add(lamp,new THREE.Mesh(RIG.bake(parts),lit),new THREE.Mesh(RIG.bake(glowParts),unlit));
      addSection(group,n.x,n.z,ROOM_R);
    }

    // 支道末端补光
    if (THREE.PointLight) {
      const lights = [
        [0xffe5bc, 4.2, 8, 0, 2.8, 0],
        [0x9ef5dc, 3.6, 6, 0, 2.4, -18],
        [0xffd68e, 3.6, 6, 0, 2.4, 9.5],
        [0x9cc8ff, 3.6, 6, 20, 2.4, 0],
        [0xffba82, 3.6, 6, -16, 2.4, 0]
      ];
      for (const [col, int, dist, lx, ly, lz] of lights) {
        const pl = new THREE.PointLight(col, int, dist);
        pl.position.set(lx, ly, lz);
        root.add(pl);
      }
    }

    // 与玩家共用角色造型和动画，伙伴不参与玩家输入与碰撞。
    for (const b of sewerBuddies) {
      b.model = A3.createPlayer(b.hero.id);
      const group = b.model.group;
      group.name = 'sewerBuddy:' + b.hero.id;
      group.position.set(b.lx, .08, b.lz);
      group.rotation.y = Math.PI + Math.sign(b.lx)*.48;
      root.add(group);
    }

    // 10) 地下可拾取食材（荧光菇 + 奶酪）
    sewerPickups = [
      { lx: -1.55, lz: -9.5,  type: 'glow',   taken: false },
      { lx: 11.2,  lz: -1.55, type: 'glow',   taken: false },
      { lx: 0.0,   lz: 9.8,   type: 'cheese', taken: false }
    ];
    for (const pk of sewerPickups) {
      const food = [];
      if (pk.type === 'glow') {
        mushroom(food, 0, 0, 0, 0.17);
        mushroom(food, 0.15, 0, -0.12, 0.09);
      } else {
        RIG.addPart(food, RIG.boxG(0.39, 0.22, 0.28), 0xffcd51, 0, 0.11, 0);
        for (const [x,y,r] of [[-0.1,0.14,0.044],[0.06,0.08,0.032],[0.12,0.16,0.022]]) {
          RIG.addPart(food, RIG.sphG(r,8,6), 0xd88a32, x,y,-0.141, 0,0,0, 1,1,0.12);
        }
      }
      const pm = new THREE.Mesh(RIG.bake(food), new THREE.MeshBasicMaterial({ vertexColors: true }));
      pk.baseY = pk.type === 'glow' ? 0.14 : 0.65;
      pm.position.set(pk.lx, pk.baseY, pk.lz);
      root.add(pm);
      pk.mesh = pm;
    }

    buildStations();
    updateStations();
    R3.scene.add(root);
  }

  // 地下镜头防穿墙：沿镜头反方向步进检测，紧贴砖墙内侧 0.28m 收臂，保证主角始终清晰居中！
  function clampCamera(pivot, outPos, yaw, wantDist, pitch) {
    const ux = Math.sin(yaw) * Math.cos(pitch);
    const uy = Math.sin(pitch);
    const uz = Math.cos(yaw) * Math.cos(pitch);
    // 进管前降低镜头，接近洞壁时收臂。出口外可看到实际轨道和列车。
    const minDist = 0.12;
    let safeDist = wantDist;
    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const d = (wantDist * i) / steps;
      const lx = pivot.x + ux * d - originX;
      const lz = pivot.z + uz * d - originZ;
      const wy = pivot.y + uy * d;
      if (lx<pipeEnd+.15 && Math.abs(lz)<3 && lx>=railDoor.x+.86 && Math.abs(lz)>.38) {
        safeDist=Math.max(minDist,d-wantDist/steps-.075);
        break;
      }
      if (lx<railDoor.x+.86 && lx>railDoor.x-3.5 && Math.abs(lz)<3) continue;
      if (!insideTunnel(lx, lz, -0.06) || wy > SEWER_Y + 3.10 ||
          (wy > SEWER_Y + 1.8 && !insideTunnel(lx,lz,(wy-SEWER_Y-1.8)*.7))) {
        safeDist = Math.max(minDist, (wantDist * (i - 1)) / steps - 0.14);
        break;
      }
    }
    // 回程时主角先出洞，镜头还在拱顶下。视线两端都越过砖券后再恢复跟随高度。
    const eyeX=pivot.x+ux*safeDist;
    const clearance=Math.min(pivot.x,eyeX)-originX-pipeEnd;
    const open=THREE.MathUtils.smoothstep(clearance,.36,2.65);
    const normalY=clamp(pivot.y+uy*safeDist,SEWER_Y+.30,SEWER_Y+3.05);
    const lowY=Math.min(normalY,SEWER_Y+.54);
    outPos.set(eyeX,lowY+(normalY-lowY)*open,pivot.z+uz*safeDist);
    return safeDist;
  }

  function startFade(onPeak) {
    fade = { phase: 'out', t: 0, outDur: 0.24, holdDur: 0.06, inDur: 0.28, alpha: 0, onPeak };
    if (typeof rat !== 'undefined') { rat.vx = 0; rat.vy = 0; rat.dashT = 0; }
    return true;
  }

  function stepFade(dt) {
    if (!fade) return;
    fade.t += dt;
    if (fade.phase === 'out') {
      const k = clamp(fade.t / fade.outDur, 0, 1);
      fade.alpha = k * k * (3 - 2 * k);
      if (typeof rat !== 'undefined') { rat.vx *= 0.5; rat.vy *= 0.5; }
      if (k >= 1) {
        fade.alpha = 1;
        fade.phase = 'hold';
        fade.t = 0;
        const fn = fade.onPeak;
        fade.onPeak = null;
        if (typeof fn === 'function') fn();
      }
    } else if (fade.phase === 'hold') {
      fade.alpha = 1;
      if (fade.t >= fade.holdDur) {
        fade.phase = 'in';
        fade.t = 0;
      }
    } else if (fade.phase === 'in') {
      const k = clamp(fade.t / fade.inDur, 0, 1);
      fade.alpha = 1 - k * k * (3 - 2 * k);
      if (k >= 1) {
        fade = null;
      }
    }
  }

  function prepare(wx,wz) {
    exits = resolveExits(wx,wz);
    stations = makeStations();
    buildSewerGeometry();
  }

  function commitEnter(wx, wz) {
    inSewer = true;
    if (chart) clearNetwork();
    prepare(wx,wz);
    isolateScene(true);

    rat.x = (originX+entryNode.x)*T;
    rat.y = (originZ+entryNode.z)*T;
    rat.vx = rat.vy = rat.dashT = rat.slipT = 0;
    rat.jumpY = rat.jumpVy = 0;
    rat.onCar = false; rat.onPlatform = false; rat.rideCar = null;

    // 立刻洗掉警犬气味并彻底清掉地面猫/住户追击！
    G.washT = Math.max(G.washT || 0, 18);
    if (Array.isArray(G.cats)) {
      for (const c of G.cats) {
        c.vx = c.vy = 0;
        if (c.state === 'chase' || c.state === 'alert' || c.state === 'search') {
          c.state = 'patrol'; c.path = [];
        }
      }
    }
    if (Array.isArray(G.owners)) {
      for (const o of G.owners) {
        if (o.state === 'chase' || o.state === 'search') { o.state = 'patrol'; o.path = []; }
      }
    }
    return true;
  }

  function enterAt(wx, wz, opts = {}) {
    if (inSewer || fade || G.over || !G.running || G.inBuilding || BAYRAIL.active()) return false;
    if (typeof AU !== 'undefined' && AU.playEvent) AU.playEvent('manhole', { x: rat.x, y: rat.y, gain: 0.7 });
    if (opts.instant) return commitEnter(wx, wz);
    return startFade(() => commitEnter(wx, wz));
  }

  function enterFromManhole(rec, opts = {}) {
    if (!rec) return false;
    return enterAt(rec.px / T, rec.py / T, opts);
  }

  function releaseCrew() {
    for (const b of sewerBuddies) b.model?.dispose();
    sewerBuddies = [];
  }

  function clearNetwork() {
    if (root) {
      while (root.children.length) root.remove(root.children[0]);
      if (typeof R3 !== 'undefined' && R3.scene) R3.scene.remove(root);
      root = null;
    }
    waterMesh = null;
    sections = [];
    chart = null;
    stations = [];
    sewerPickups = [];
    releaseCrew();
    exits=[];
  }

  function grantSupplies() {
    const cache=stations.find(s=>s.id==='cache');
    if (cache?.done && !cache.claimed) {
      G.quietT = Math.max(G.quietT || 0, 30);
      G.washT = Math.max(G.washT || 0, 30);
      cache.claimed=true;
    }
  }

  // 轨道可见时管道已存在。跨过管口只交还移动控制权。
  function fromTrack() {
    if (!chart || inSewer || fade) return false;
    inSewer=true;
    if (root) root.visible=true;
    return true;
  }

  function commitExit(ex) {
    if (!inSewer || !ex) return false;
    inSewer = false;
    isolateScene(false);
    grantSupplies();
    clearNetwork();
    rat.vx = rat.vy = rat.jumpY = rat.jumpVy = 0;
    rat.inv = Math.max(rat.inv || 0, 1.2);

    if (ex.kind === 'building' && ex.buildingId && typeof CITYGAME !== 'undefined' && CITYGAME.enterBuilding) {
      rat.x = ex.tx * T;
      rat.y = ex.tz * T;
      const ok = CITYGAME.enterBuilding(ex.buildingId, 0);
      if (ok && typeof addText === 'function') {
        addText(rat.x, rat.y - 36, '从地漏钻进了 ' + ex.label.replace(/^沿地漏潜入 · /, '') + '！', '#ffbe78', 16);
      }
      return true;
    }
    rat.x = ex.tx * T;
    rat.y = ex.tz * T;
    if (typeof addText === 'function') {
      addText(rat.x, rat.y - 36, '掀开井盖爬出地面 · ' + ex.sign, '#9cffb0', 15);
    }
    return true;
  }

  function exitVia(ex, opts = {}) {
    if (!inSewer || fade || !ex || !exits.includes(ex)) return false;
    if (typeof AU !== 'undefined' && AU.playEvent) AU.playEvent('manhole', { x: ex.tx * T, y: ex.tz * T, gain: 0.7 });
    if (opts.instant) return commitExit(ex);
    return startFade(() => commitExit(ex));
  }

  // 短步推进，遇墙时将速度投影到通道切线，避免斜道卡角和冲刺穿墙。
  function move(r,dt) {
    if (!inSewer) return false;
    let lx=r.x/T-originX, lz=r.y/T-originZ;
    const steps=Math.max(1,Math.ceil(Math.hypot(r.vx,r.vy)*dt/(T*.32)));
    const dx=r.vx*dt/(T*steps), dz=r.vy*dt/(T*steps);
    for (let i=0;i<steps;i++) {
      if (lx+dx<=railDoor.x && Math.abs(lz+dz)<=railDoor.half-.17 && dx<0 &&
          BAYRAIL.fromDrain(lz+dz,railDoor.edge+lx+dx-railDoor.x)) {
        inSewer=false;
        isolateScene(false);
        grantSupplies();
        return true;
      }
      if (insideTunnel(lx+dx,lz+dz)) { lx+=dx; lz+=dz; continue; }
      let best=0, bx=0, bz=0;
      function slide(ux,uz) {
        const v=dx*ux+dz*uz;
        if (Math.abs(v)>best && insideTunnel(lx+v*ux,lz+v*uz)) {
          best=Math.abs(v); bx=v*ux; bz=v*uz;
        }
      }
      for (const e of edges) if (onEdge(e,lx,lz,CORR_HW+.01)) slide(e.ux,e.uz);
      if (lx<nodes[3].x-6.8) slide(1,0);
      if (!best) {
        const n=nodes.find(n=>n.index && Math.hypot(lx-n.x,lz-n.z)<ROOM_R);
        if (n) {
          const radius=Math.hypot(lx+dx-n.x,lz+dz-n.z);
          const scale=(ROOM_R-.421)/radius;
          const x=n.x+(lx+dx-n.x)*scale, z=n.z+(lz+dz-n.z)*scale;
          if (radius>ROOM_R-.42 && insideTunnel(x,z)) { bx=x-lx; bz=z-lz; }
        } else { slide(1,0); slide(0,1); }
      }
      lx+=bx; lz+=bz;
    }
    r.x=(originX+lx)*T;
    r.y=(originZ+lz)*T;
    const inWater=inChannel(lx,lz);
    if (inWater && Math.hypot(r.vx, r.vy) > 40) {
      G.washT = Math.max(G.washT || 0, 12);
      if (now() - lastSplashT > 0.55) {
        lastSplashT = now();
        if (typeof burst === 'function') burst(r.x, r.y, 5, '#6ec8bf', 60);
      }
    }
    return true;
  }

  function offer() {
    if (!G.running || G.over || fade) return null;
    if (inSewer) {
      const lx = rat.x / T - originX, lz = rat.y / T - originZ;
      let best = null, bestD = 2.6;
      for (const ex of exits) {
        const d = Math.hypot(lx - ex.lx, lz - ex.lz);
        if (d < bestD) {
          bestD = d;
          best = {
            kind: 'sewerExit', ref: ex, x: (originX + ex.lx) * T, y: (originZ + ex.lz) * T,
            r: 2.6 * T, label: ex.label, button: 'E',
            anchor: { x: originX + ex.lx, z: originZ + ex.lz, base: SEWER_Y, r: 0.65, h: 1.2 }
          };
        }
      }
      for (const s of stations) {
        if (s.done) continue;
        const d = Math.hypot(lx-s.lx,lz-s.lz);
        if (d >= Math.min(bestD, 2.1)) continue;
        bestD = d;
        const x = originX+s.lx, z = originZ+s.lz;
        best = { kind:'sewerAction', ref:s, x:x*T, y:z*T, r:2.1*T, label:stationLabel(s), button:'E',
          anchor:{ x,z,base:SEWER_Y,r:.42,h:s.h } };
      }
      return best;
    }
    if (!G.inBuilding && !G.floor) {
      ensureHomeCoverMesh();
      for (const p of covers()) {
        const x=p.wx*T,y=p.wz*T;
        if (Math.hypot(rat.x-x,rat.y-y)<2.2*T) return {
          kind:'sewerEntry',ref:p,x,y,r:2.2*T,
          label:'掀开'+p.label+'井盖 · 钻进下水道',button:'E',
          anchor:{x:p.wx,z:p.wz,base:p.base||0,r:.65,h:.35}
        };
      }
    }
    return null;
  }

  function use(t) {
    if (!t) return false;
    if (t.kind === 'sewerAction') return useStation(t.ref);
    if (t.kind === 'sewerExit') return exitVia(t.ref);
    if (t.kind === 'sewerEntry' && t.ref) return enterAt(t.ref.wx, t.ref.wz);
    return false;
  }

  function update(dt) {
    const owner = typeof G !== 'undefined' ? G.pursuit : null;
    if (owner && owner !== runOwner) { reset(); runOwner = owner; }
    if (!(dt > 0) || !G.running || G.over) return;

    stepFade(dt);

    // 从轨道看进排水口时也使用同一套距离裁剪。
    if (root) {
      const px=rat.x/T-originX, pz=rat.y/T-originZ;
      for (const s of sections) s.group.visible=(s.x-px)**2+(s.z-pz)**2<(74+s.radius)**2;
    }
    if (!inSewer) {
      const preview=BAYRAIL.nearDrain();
      if (preview && !chart) {
        const home=covers()[0];
        prepare(home.wx,home.wz);
      }
      if (root) root.visible=preview;
      if (chart && !BAYRAIL.active()) clearNetwork();
      if (!homeCoverMesh && !G.inBuilding && !G.floor && typeof rat !== 'undefined') {
        ensureHomeCoverMesh();
      }
      if (homeCoverMesh) homeCoverMesh.visible = !G.inBuilding && !G.floor;
      return;
    }
    if (homeCoverMesh) homeCoverMesh.visible = false;
    const px=rat.x/T-originX, pz=rat.y/T-originZ;
    const hide=px>railDoor.x+18 || Math.abs(pz)>12;
    if (hide!==!!savedVis.size) isolateScene(hide);
    updateStations();
    if (waterMesh) {
      const mat = waterMesh.material;
      mat.flow = 0;
      for (const s of stations) if (s.name && s.done) mat.flow += clamp((now()-s.started)/.8,0,1);
      mat.drift = (mat.drift || 0) + dt*(.26+.32*mat.flow);
    }

    const lx=px, lz=pz;
    for (const pk of sewerPickups) {
      if (pk.taken) continue;
      if (pk.mesh) pk.mesh.position.y = pk.baseY + Math.sin(now() * 3.5 + pk.lx) * 0.05;
      if (Math.hypot(lx - pk.lx, lz - pk.lz) < 1.15) {
        pk.taken = true;
        if (pk.mesh && root) root.remove(pk.mesh);
        if (typeof eatFood === 'function') {
          eatFood(pk.type, rat.x, rat.y);
        } else {
          rat.gut = Math.min(CFG.gutMax, (rat.gut || 0) + 34);
          if (typeof addText === 'function') addText(rat.x, rat.y - 30, '吃下地下' + (pk.type === 'glow' ? '荧光菇！' : '奶酪！'), '#6fd8ac', 14);
        }
      }
    }

    for (const b of sewerBuddies) {
      if (b.model) {
        b.pose.ang = Math.atan2(lz - b.lz, lx - b.lx);
        b.model.group.rotation.y = Math.PI/2 - b.pose.ang;
        b.model.update(b.pose, dt);
      }
      if (Math.hypot(lx - b.lx, lz - b.lz) < 3.4 && now() > b.nextSay) {
        b.nextSay = now() + 7.5;
        if (typeof addText === 'function') {
          addText((originX + b.lx) * T, (originZ + b.lz) * T - 32, b.line, '#b8f2dc', 13);
        }
      }
    }
  }

  function reset() {
    if (inSewer) isolateScene(false);
    inSewer = false;
    fade = null;
    clearNetwork();
    surfaceCovers = [];
    if (homeCoverMesh) {
      if (typeof R3 !== 'undefined' && R3.scene) R3.scene.remove(homeCoverMesh);
      homeCoverMesh = null;
    }
    runOwner = typeof G !== 'undefined' ? G.pursuit : null;
  }

  return {
    active: () => inSewer,
    transitioning: () => !!(fade && fade.phase !== 'in'),
    fadeAlpha: () => (fade ? fade.alpha : 0),
    height: footing,
    atPipe,
    lightBlend: () => THREE.MathUtils.smoothstep(rat.x/T-originX-railDoor.x,0,6),
    enterFromManhole,
    enterAt,
    exitVia,
    move,
    clampCamera,
    offer,
    mapData,
    railDoor,fromTrack,
    use,
    update,
    reset,
    exits: () => exits
  };
})();

if (typeof window !== 'undefined') window.TideSewer = TideSewer;
