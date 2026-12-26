// 管网实体按段裁剪。进出轨道只切换可见性，离开整个网络才释放资源。
function sewerView(scene,playerGroup){
  const {originX,originZ,SEWER_Y,nodes,edges,railDoor,ROOM_R,MOUTH}=SewerLayout;
  let root,homeCoverMesh,waterMesh;
  const sections=[],fittings=[],crew=new Map(),pickups=new Map(),savedVis=new Map();
  function buildCovers(covers){
    const parts = [];
    const cyl = (c, x, y, z, r, h) => RIG.addPart(parts, RIG.cylG(r, r, h, 14), c, x, y, z, 0, 0, 0);
    cyl(0x3a4048, 0, 0.03, 0, 0.58, 0.06);
    cyl(0x525a64, 0, 0.065, 0, 0.48, 0.04);
    cyl(0x23282e, 0, 0.088, 0, 0.12, 0.02);
    homeCoverMesh = new THREE.Group();
    const geo=RIG.bake(parts), mat=new THREE.MeshLambertMaterial({vertexColors:true});
    for (const p of covers) {
      const cover=new THREE.Mesh(geo,mat);
      cover.name=p.label+'下水道井盖';
      cover.position.set(p.wx,p.base+.02,p.wz);
      homeCoverMesh.add(cover);
    }
    scene.add(homeCoverMesh);
  }
  function surface(visible,covers){
    if(!homeCoverMesh&&visible)buildCovers(covers);
    if(homeCoverMesh)homeCoverMesh.visible=visible;
  }
  function isolateScene(hide) {
    if (!hide) {
      for (const [obj, visible] of savedVis) obj.visible = visible;
      savedVis.clear();
      return;
    }
    let player = playerGroup();
    while (player?.parent && player.parent !== scene) player = player.parent;
    for (const obj of scene.children) {
      if (obj === root || obj === player || obj.isLight || obj.isCamera) continue;
      savedVis.set(obj, obj.visible);
      obj.visible = false;
    }
  }
  function buildStations(stations) {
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
      const part={station:s};
      fittings.push(part);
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
        part.moving=mesh(group,moving,.94,.11);
        piece(lamp,0xffffff,0,0,0,.19,.09,.06);
        part.lamp=mesh(group,lamp,1.49,-.09,true);
      } else {
        piece(fixed,0x754931,0,.34,0,1.18,.5,.69);
        piece(moving,0xb77843,0,0,.35,1.21,.16,.72);
        for (const side of [-1,1]) {
          piece(fixed,steel,side*.42,.34,0,.11,.54,.73);
          piece(moving,brass,side*.42,0,.35,.11,.18,.74);
        }
        piece(fixed,brass,0,.46,.37,.31,.25,.08);
        piece(lamp,0xffffff,0,0,0,.18,.085,.04);
        part.lamp=mesh(group,lamp,.46,.42,true);
        part.moving=mesh(group,moving,.67,-.35);
      }
      mesh(group,fixed,0,0);
      part.light=new THREE.PointLight(0xff6832,.36,2.1);
      part.light.position.copy(part.lamp.position);
      part.light.position.z+=.075;
      group.add(part.light);
    }
  }

  function updateStations(unlocked){
    const mat=waterMesh.material;
    mat.flow=0;
    for(const {station:s,moving,light,lamp} of fittings){
      const open=s.name?s.done:unlocked;
      const age=s.done?G.t-s.started:0;
      const angle=CityMath.smooth01(age/.65);
      moving.rotation[s.name?'z':'x']=-angle*(s.name?Math.PI*1.5:1.45);
      if(s.name)mat.flow+=clamp(age/.8,0,1);
      lamp.material.color.setHex(open?0x64ffbb:0xff5b24);
      light.color.copy(lamp.material.color);
      light.intensity=open?.60:.36;
    }
  }
  function build({exits,stations,buddies,food:items,remaining}){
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

    // 灯头略低于发光面，圆厅和中心检修区共用一套灯具。
    function ceilingLamp(group){
      cyl(0x243936,0,3.52,0,.96,.22);
      RIG.addPart(glowParts,RIG.cylG(.77,.77,.09,24),0xffedbd,0,3.38,0);
      const lamp=new THREE.PointLight(0xffedbd,LIGHT3.downlight(3.28,.42),7.8);
      lamp.position.set(0,3.28,0);
      lamp.userData.downBeam=1.26;
      group.add(lamp);
    }
    ceilingLamp(root);
    // 东北角返回井口竖井与壁挂铁梯
    cyl(0x1b2120, 3.15, 3.49, -3.15, 0.68, 0.22);
    glowBox(0xc9f5e6, 3.15, 3.37, -3.15, 0.85, 0.06, 0.85);
    const shaftLamp=new THREE.PointLight(0xc9f5e6,LIGHT3.downlight(3.26,.27),6.8);
    shaftLamp.position.set(3.15,3.26,-3.15);
    shaftLamp.userData.downBeam=.84;
    root.add(shaftLamp);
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
        const light = new THREE.PointLight(tint, 1.32, 5.1);
        light.position.set(x(s,-1.76),1.43,z(s,-1.76));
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
      const bioluminescence=new THREE.PointLight(0x6fd8ac,.22,1.65);
      bioluminescence.position.set(x,.43,z);
      root.add(bioluminescence);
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
    for (const x of [trackFace,run-.18]) {
      const h=spring+bore-.1;
      glowBox(0xf5bc73,x,h,0,.24,.044,.16);
      const lamp=new THREE.PointLight(0xf5bc73,.38,2.55);
      lamp.position.set(x,h-.065,0);
      access.add(lamp);
    }
    access.add(new THREE.Mesh(RIG.bake(parts),lit),new THREE.Mesh(RIG.bake(glowParts),unlit));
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
        const light=new THREE.PointLight(tint,1.65,5.6);
        light.position.set(6.46*Math.sin(a),2.66,6.46*Math.cos(a));
        group.add(light);
      }
      ceilingLamp(group);
      group.add(new THREE.Mesh(RIG.bake(parts),lit),new THREE.Mesh(RIG.bake(glowParts),unlit));
      addSection(group,n.x,n.z,ROOM_R);
    }

    // 与玩家共用角色造型和动画，伙伴不参与玩家输入与碰撞。
    for(const b of buddies){
      const model=playerModel(b.hero.id),group=model.group;
      crew.set(b,{model,pose:{ang:0}});
      group.name = 'sewerBuddy:' + b.hero.id;
      group.position.set(b.lx, .08, b.lz);
      group.rotation.y = Math.PI + Math.sign(b.lx)*.48;
      root.add(group);
    }

    // 10) 地下可拾取食材（荧光菇 + 奶酪）
    for(const pk of items){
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
      const baseY=pk.type==='glow'?.14:.65;
      pm.position.set(pk.lx,baseY,pk.lz);
      root.add(pm);
      pickups.set(pk,{mesh:pm,baseY});
    }
    buildStations(stations);
    updateStations(!remaining());
    scene.add(root);
  }
  function reveal(visible){
    root.visible=visible;
    if(!visible)return;
    const px=rat.x/TILE-originX,pz=rat.y/TILE-originZ;
    for(const s of sections)s.group.visible=(s.x-px)**2+(s.z-pz)**2<(74+s.radius)**2;
  }
  function draw(dt,x,z,unlocked,item){
    const hide=x>railDoor.x+18||Math.abs(z)>12;
    if(hide!==!!savedVis.size)isolateScene(hide);
    updateStations(unlocked);
    const mat=waterMesh.material;
    mat.drift=(mat.drift||0)+dt*(.26+.32*mat.flow);
    if(item){
      pickups.get(item).mesh.visible=false;
      pickups.delete(item);
    }
    for(const [pk,{mesh,baseY}] of pickups)mesh.position.y=baseY+Math.sin(G.t*3.5+pk.lx)*.05;
    for(const [b,{pose,model}] of crew){
      pose.ang=Math.atan2(z-b.lz,x-b.lx);
      model.group.rotation.y=Math.PI/2-pose.ang;
      model.update(pose,dt);
    }
  }
  function clear(){
    if(!root)return;
    isolateScene(false);
    RIG.disposeModel(root);
    root=waterMesh=null;
    fittings.length=sections.length=0;
    crew.clear();pickups.clear();
  }
  function reset(){
    clear();
    if(homeCoverMesh)RIG.disposeModel(homeCoverMesh);
    homeCoverMesh=null;
  }
  return {surface,build,reveal,draw,clear,reset,isolateScene,
    acknowledge:b=>crew.get(b).model.playOnce('earTwitch')};
}
