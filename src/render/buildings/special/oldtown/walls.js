function oldTownWalls(partition,WALL_H,ATTIC_H){
  const STYLES = ['brick', 'concrete', 'tile', 'wood', 'shop', 'neon'];
  const STYLE_COL = {
    brick:    0x9a5a45,
    concrete: 0x8e8c84,
    tile:     0xa8a08e,
    wood:     0x6e4c30,
    shop:     0x54525a,
    neon:     0x3a3448
  };
  let BLOCK_STYLE = [];
  /* ---------- 墙体 ---------- */
  function isWallChar(ch){ return ch === '#' || ch === 'V'; }

  function collectWalls(grid, filter){
    const out = [];
    for (let y = 1; y < WORLD_H - 1; y++){
      const row = grid[y];
      if (!row) continue;
      for (let x = 1; x < WORLD_W - 1; x++){
        const ch = row[x];
        if (!isWallChar(ch)) continue;
        if (filter && !filter(x, y)) continue;
        const {w,d}=partition(x,y);
        out.push({x,y,ch,w,d});
      }
    }
    return out;
  }

  function wallColor(x, y, ch, style){
    const r = hash(x * 3 + 7, y * 5 + 11);
    const pal = STYLE_COL[style] || STYLE_COL.concrete;
    const c = new THREE.Color(ch === 'V' ? 0x8e7f70 : pal);
    c.multiplyScalar(0.86 + r * 0.22);
    return c;
  }

  function buildWallInstances(tiles,baseY,h,material,interior){
    const geo = new THREE.BoxGeometry(1, h, 1);
    // 窗下墙沿用原编号。上沿和左右两根窗柱追加在同一批次末尾。
    let next=tiles.length;
    const mesh = new THREE.InstancedMesh(geo, material, next+3*tiles.reduce((n,t)=>n+!!t.window,0));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const m = new THREE.Matrix4();
    const previousRow=[];
    for (let i = 0; i < tiles.length; i++){
      const t = tiles[i];
      m.makeScale(t.w,1,t.d).setPosition(t.x+.5,baseY+h/2,t.y+.5);
      mesh.setMatrixAt(i, m);
      const c = interior
        ? new THREE.Color(0xfffcf5).multiplyScalar(.976+hash(t.x,t.y)*.026)
        : wallColor(t.x, t.y, t.ch, t.style);
      t.col = c.clone();
      t.mesh = mesh;
      t.slot = i;
      // 连续墙砖在接缝处共享半格遮挡范围。隔断厚度不同或隔着门洞时不连接。
      const west=tiles[i-1],north=previousRow[t.x];
      previousRow[t.x]=t;
      if(t.w===1&&west?.y===t.y&&west.x===t.x-1&&west.w===1&&west.d===t.d)t.west=west;
      if(t.d===1&&north?.y===t.y-1&&north.d===1&&north.w===t.w)t.north=north;
      t.cover=new THREE.Box3(
        new THREE.Vector3(t.x+.5-t.w/2,baseY,t.y+.5-t.d/2),
        new THREE.Vector3(t.x+.5+t.w/2,baseY+h,t.y+.5+t.d/2)
      ).expandByScalar(-.01);
      mesh.setColorAt(i, c);
      if(t.window){
        const {wy,nx}=t.window,low=wy-.43,high=wy+.43;
        function section(slot,u,y,width,height){
          m.makeScale(nx?t.w:width,height/h,nx?width:t.d)
            .setPosition(t.x+.5+(nx?0:u),y,t.y+.5+(nx?u:0));
          mesh.setMatrixAt(slot,m);
          mesh.setColorAt(slot,c);
        }
        t.jambs=next;
        section(i,0,low/2,1,low);
        section(next++,0,(high+h)/2,1,h-high);
        for(const side of [-1,1])section(next++,side*.405,wy,.19,.86);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return mesh;
  }

  function hideWall(mesh, tiles, i, slot=i){
    const m = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
    m.setPosition(tiles[i].x + 0.5, -50, tiles[i].y + 0.5);
    mesh.setMatrixAt(slot, m);
    mesh.instanceMatrix.needsUpdate = true;
  }

  // 下踢脚线与护墙板压顶共用墙面的实例序号和破坏逻辑。每段保留独立面法线。
  function houseTrim(){
    const sections=[[0,.5,.5],[.072,.5,.5],[.079,.494,.494],[.088,.503,.503],
      [.097,.5,.5],[.103,.45,.45],[.754,.45,.45],[.754,.494,.494],[.778,.499,.499],
      [.782,.506,.506],[.812,.506,.506],[.825,.499,.499],[.829,.45,.45]];
    const positions=[],indices=[];
    for(const [depth,w,h] of sections){
      const start=positions.length/3;
      for(const [u,v] of [[-w,-h],[-w,h],[w,h],[w,-h]]){
        positions.push(u,depth-.0485,v);
      }
      if(!start)continue;
      for(let k=0;k<4;k++){
        const a=start+k,b=start+(k+1)%4;
        indices.push(a-4,b-4,b,a-4,b,a);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setIndex(indices);
    const out=g.toNonIndexed();
    out.computeVertexNormals();
    return out;
  }

  function computeBlockStyles(){
    BLOCK_STYLE = [];
    for (let bi = 0; bi < CITY.blocksX.length; bi++){
      for (let bj = 0; bj < CITY.blocksY.length; bj++){
        const [x0, x1] = CITY.blocksX[bi];
        const [y0, y1] = CITY.blocksY[bj];
        let style = STYLES[(bi * 5 + bj * 7 + ((bi + bj) % 3)) % STYLES.length];
        if (bi === 0 && bj === 0) style = 'brick';       // 玩家自己家：红砖
        BLOCK_STYLE.push({ x0, x1, y0, y1, style });
      }
    }
  }

  function styleAt(x, y){
    for (let i = 0; i < BLOCK_STYLE.length; i++){
      const b = BLOCK_STYLE[i];
      if (x >= b.x0 - 1 && x <= b.x1 + 1 && y >= b.y0 - 1 && y <= b.y1 + 1) return b.style;
    }
    return 'concrete';
  }

  function applyStyles(tiles){
    for (let i = 0; i < tiles.length; i++) tiles[i].style = styleAt(tiles[i].x, tiles[i].y);
  }

  // 老城街墙共用原抹灰纹理。整个街区只生成一次。
  let stucco;
  function plaster(){
    if(stucco)return stucco;
    const c = inkCanvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#8a7d70'; g.fillRect(0,0,256,256);
    for (let i=0;i<5200;i++){
      const v = 0.92 + Math.random()*0.16;
      g.fillStyle = `rgba(${(138*v)|0},${(125*v)|0},${(112*v)|0},.5)`;
      g.fillRect(Math.random()*256, Math.random()*256, 1, 1);
    }
    // 极淡的抹灰痕
    g.strokeStyle = 'rgba(255,255,255,.02)';
    for (let i=0;i<22;i++){
      const y = Math.random()*256;
      g.beginPath(); g.moveTo(0,y);
      g.bezierCurveTo(80,y+6,170,y-6,256,y+2); g.stroke();
    }
    g.fillStyle = 'rgba(40,34,28,.05)';
    for (let i=0;i<9;i++){
      g.beginPath();
      g.ellipse(Math.random()*256, Math.random()*256, 20+Math.random()*40, 14+Math.random()*30, Math.random()*3, 0, Math.PI*2);
      g.fill();
    }
    stucco=new THREE.CanvasTexture(c);
    stucco.wrapS=stucco.wrapT=THREE.RepeatWrapping;
    stucco.encoding=THREE.sRGBEncoding;
    stucco.anisotropy=8;
    return stucco;
  }

  function build(root,openings=[]){
    const wallMat=new THREE.MeshStandardMaterial({map:plaster(),color:0xcbbba8,roughness:.93});
    const houseMat=new THREE.MeshStandardMaterial({color:0xd3c7ad,roughness:.88});
    SURFACE3.apply(wallMat,'plaster');
    SURFACE3.apply(houseMat,'interior');
    const allWalls = collectWalls(MAP[0].grid);
    const inHouse = t => t.x >= HOUSE.dx && t.x <= HOUSE.dx + HOUSE.iw &&
                         t.y >= HOUSE.dy && t.y <= HOUSE.dy + 17;
    const wallTiles = allWalls.filter(t => !inHouse(t));
    const houseWallTiles = allWalls.filter(t => inHouse(t));
    const byCell=new Map(openings.map(it=>[it.y*WORLD_W+it.x,it]));
    for(const tile of wallTiles)tile.window=byCell.get(tile.y*WORLD_W+tile.x);
    computeBlockStyles();
    applyStyles(wallTiles);
    applyStyles(houseWallTiles);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x513827, roughness: 0.68 });

    SURFACE3.apply(baseMat,'wood');
    function makeWallSet(tiles){
      const grp = new THREE.Group();
      const wall = buildWallInstances(tiles,0,WALL_H,tiles===houseWallTiles?houseMat:wallMat,tiles===houseWallTiles);
      grp.add(wall);

      const bgeo = tiles===houseWallTiles?houseTrim():new THREE.BoxGeometry(1, .097, 1);
      const base = new THREE.InstancedMesh(bgeo, baseMat, tiles.length);
      base.frustumCulled = false;
      base.receiveShadow = true;
      const m = new THREE.Matrix4();
      for (let i = 0; i < tiles.length; i++){
        const t = tiles[i];
        m.makeScale(t.w+.017,1,t.d+.017).setPosition(t.x+.5,.0485,t.y+.5);
        base.setMatrixAt(i, m);
      }
      base.instanceMatrix.needsUpdate = true;
      grp.add(base);

      return {group:grp,tiles,wall,base};
    }

    const street=makeWallSet(wallTiles),house=makeWallSet(houseWallTiles);
    root.add(street.group,house.group);
    return {street,house,tiles:wallTiles.concat(houseWallTiles)};
  }
  function loft(root,w,h){
    const tiles=collectWalls(MAP[1].grid,(x,y)=>
      x>=HOUSE.dx && x<HOUSE.dx+w && y>=HOUSE.dy && y<HOUSE.dy+h);
    const mat=new THREE.MeshStandardMaterial({color:0xbbab91,roughness:.91});
    SURFACE3.apply(mat,'loftWall');
    const wall=buildWallInstances(tiles,FLOOR1_Y,ATTIC_H,mat,true);
    root.add(wall);
    return {tiles,wall};
  }
  function sync({tiles,wall,base},grid,broken){
    for(let i=0;i<tiles.length;i++){
      const tile=tiles[i];
      if(tile.dead||isWallChar(grid[tile.y][tile.x]))continue;
      tile.dead=true;
      hideWall(wall,tiles,i);
      if(tile.jambs!=null)for(let j=0;j<3;j++)hideWall(wall,tiles,i,tile.jambs+j);
      if(base)hideWall(base,tiles,i);
      broken(tile);
    }
  }
  const joint=new THREE.Box3();
  function prepareCover({tiles,wall}){
    if(!wall.visible||!wall.parent.visible||BuildingCuts.pierced(wall))return;
    for(const t of tiles){
      if(t.dead||t.window)continue;
      VISIBILITY3.wall(t.cover);
      // 两条边分开算，不能用拐角两块砖的外包矩形填上空缺的对角格。
      if(t.west&&!t.west.dead&&!t.west.window){
        joint.copy(t.cover).min.x-=.5;
        VISIBILITY3.wall(joint);
      }
      if(t.north&&!t.north.dead&&!t.north.window){
        joint.copy(t.cover).min.z-=.5;
        VISIBILITY3.wall(joint);
      }
    }
  }
  return {isWallChar,build,loft,sync,prepareCover};
}
