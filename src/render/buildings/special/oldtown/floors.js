// 两层共用格子配色和破洞更新，只在一楼的完整地面画路标。
function oldTownFloors(partition){
  const GS=32;
  let groundCanvas,groundCtx;
  const BASE = {
    '.':  '#5e4530', ',':  '#625d55', 'o':  '#403b29', '=':  '#22232a',
    'y':  '#46464e', 't':  '#565550', '*':  '#433a2f', 'w':  '#3a3026',
    'b':  '#4e4235', 'r':  '#4f373a', 'c':  '#3c3b37', 'a':  '#34323a',
    'g':  '#4a4533', 'z':  '#3e5434', 'c2': '#554d43', 'k2': '#5f584d',
    'b2': '#4f4249', 'h2': '#4f4236', 'x':  '#2b2724', 'w2': '#2f4a58',
    'pit':'#171411', '#':  '#101014', 'X':  '#101014', 'V':  '#101014'
  };

  function baseColor(ch){
    return BASE[ch] || '#3d3b3a';
  }

  function shade(hex, k){
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.max(0, ((n >> 16) & 255) * k)) | 0;
    const g = Math.min(255, Math.max(0, ((n >> 8) & 255) * k)) | 0;
    const b = Math.min(255, Math.max(0, (n & 255) * k)) | 0;
    return `rgb(${r},${g},${b})`;
  }

  /* ---------- 地面贴图 ---------- */
  function drawTile(g, ch, px, py, s, x, y){
    g.fillStyle = baseColor(ch);
    g.fillRect(px, py, s, s);

    const v = 0.88 + hash(x, y) * 0.24;

    if (ch === '.' || ch === '*' || ch === 'w' || ch === 'b' || ch === 'h2' ||
        ch === 'c2' || ch === 'c' || ch === 'a' || ch === 'x'){
      // 拼缝在世界空间里按板宽生成，底色只保留连续的明暗。
      const warm = 1.075 + .026*Math.sin(x*.37+y*.12) + .016*Math.sin(y*.41-x*.07);
      g.fillStyle = shade(baseColor(ch),warm);
      g.fillRect(px,py,s,s);
    } else if (ch === ',' || ch === 'k2'){
      const hs = s / 2;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++){
        const vv = 0.9 + hash(x * 2 + i, y * 2 + j) * 0.18;
        g.fillStyle = shade(baseColor(ch), vv);
        g.fillRect(px + i * hs, py + j * hs, hs, hs);
      }
    } else if (ch === 'r' || ch === 'b2'){
      g.fillStyle = shade(baseColor(ch), v);
      g.fillRect(px, py, s, s);
      for (let i = 0; i < 26; i++){
        g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.05)';
        g.fillRect(px + Math.random() * s, py + Math.random() * s, 1, 2);
      }
    } else if (ch === 'z'){
      g.fillStyle = shade(baseColor(ch), v);
      g.fillRect(px, py, s, s);
      for (let i = 0; i < 14; i++){
        g.strokeStyle = Math.random() < 0.5 ? 'rgba(110,140,86,.28)' : 'rgba(40,58,34,.45)';
        const bx = px + Math.random() * s, by = py + Math.random() * s;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (Math.random() - 0.5) * 2, by - 2 - Math.random() * 3); g.stroke();
      }
    } else if (ch === 'o' || ch === 'g'){
      g.fillStyle = shade(baseColor(ch), v);
      g.fillRect(px, py, s, s);
      for (let i = 0; i < 10; i++){
        g.fillStyle = Math.random() < 0.5 ? 'rgba(110,96,58,.22)' : 'rgba(28,24,18,.24)';
        g.fillRect(px + Math.random() * s, py + Math.random() * s, 2, 2);
      }
    } else if (ch === '='){
      /* 湿沥青：逐格亮度差压到 ±2.5%，否则镜头一近就是一格格的铺装砖；
         大尺度的补丁用连续的正弦，跨格子不产生缝 */
      const patch = 0.955 + 0.035 * Math.sin(x * 0.21 + y * 0.13) +
                    0.022 * Math.sin(x * 0.061 - y * 0.097);
      g.fillStyle = shade(baseColor(ch), patch + (hash(x, y) - 0.5) * 0.05);
      g.fillRect(px, py, s, s);
      for (let i = 0; i < 18; i++){
        g.fillStyle = 'rgba(160,165,180,' + (0.010 + Math.random() * 0.026) + ')';
        g.fillRect(px + Math.random() * s, py + Math.random() * s, 1, 1);
      }
      /* 车辙：沿路一向的长条暗痕，湿路面才有的反光条纹底子 */
      const tr = hash(x + 3, y + 9);
      if (tr < 0.16){
        g.fillStyle = 'rgba(10,12,16,' + (0.10 + tr * 0.5) + ')';
        g.fillRect(px + 2, py + s * 0.24, s - 4, s * 0.16);
        g.fillRect(px + 2, py + s * 0.60, s - 4, s * 0.14);
      }
      if (tr > 0.92){
        g.fillStyle = 'rgba(150,170,190,.05)';
        g.fillRect(px + 3, py + s * 0.30, s - 6, s * 0.40);
      }
    } else if (ch === 'y' || ch === 't'){
      const hs = s / 2;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++){
        const vv = 0.85 + hash(x * 2 + i + 3, y * 2 + j + 5) * 0.22;
        g.fillStyle = shade(baseColor(ch), vv);
        g.fillRect(px + i * hs, py + j * hs, hs, hs);
        // 院砖接缝与浅色倒角边
        g.strokeStyle = 'rgba(20,24,28,.24)';
        g.lineWidth = 0.8;
        g.strokeRect(px + i * hs + 0.4, py + j * hs + 0.4, hs - 0.8, hs - 0.8);
        g.fillStyle = 'rgba(255,252,240,.055)';
        g.fillRect(px + i * hs + 1, py + j * hs + 1, hs - 2, 1.1);
      }
      if (hash(x + 11, y + 7) < 0.20){
        g.fillStyle = 'rgba(20,22,26,.22)';
        g.beginPath();
        g.ellipse(px + s * 0.5, py + s * 0.55, s * 0.34, s * 0.2, 0.6, 0, Math.PI * 2);
        g.fill();
      }
    } else if (ch === 'w2'){
      g.fillStyle = '#2f4a58';
      g.fillRect(px, py, s, s);
      g.strokeStyle = 'rgba(150,200,220,.12)';
      g.beginPath();
      g.moveTo(px, py + s * 0.45);
      g.lineTo(px + s, py + s * 0.55);
      g.stroke();
    } else if (ch === '#' || ch === 'V' || ch === 'X'){
      // 墙脚/建筑实体：压暗，但别黑成洞；'X' 是家具占位，家具会盖住
      g.fillStyle = ch === 'X' ? '#332b24' : '#121116';
      g.fillRect(px, py, s, s);
    } else if (ch === 'x'){
      g.fillStyle = '#221e1b';
      g.fillRect(px, py, s, s);
      for (let i = 0; i < 8; i++){
        g.fillStyle = 'rgba(120,104,84,' + (0.10 + Math.random() * 0.16) + ')';
        const r = 1 + Math.random() * 2.4;
        g.beginPath();
        g.arc(px + Math.random() * s, py + Math.random() * s, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  // X 标记的是摆放区域。桌下、床尾与柜子两侧都应延续房间地板。
  function floorGrid(level){
    const map=MAP[level],grid=map.grid.slice(0,WORLD_H).map(row=>row.slice(0,WORLD_W));
    for(const o of map.objs){
      if(!o || o.x>=WORLD_W || o.y>=WORLD_H)continue;
      for(let y=o.y;y<o.y+o.h;y++)for(let x=o.x;x<o.x+o.w;x++){
        if(grid[y]?.[x]==='X')grid[y][x]=o.floorCh || (level?'*':'.');
      }
    }
    // 薄墙仅占格子的中段，木地板与瓷砖铺到墙脚。
    for(let z=HOUSE.dy+1;z<=HOUSE.dy+15;z++)for(let x=HOUSE.dx+1;x<HOUSE.dx+25;x++){
      if(grid[z]?.[x]!=='#')continue;
      const {w,d}=partition(x,z,level);
      if(w===1 && d===1)continue;
      // 卫浴西、北两边的瓷砖一直铺到隔墙脚下。
      const bath=!level&&(x===HX(7)&&z===HY(9)||z===HY(8)&&x>=HX(8)&&x<=HX(11));
      const ch=bath?',':w===1?grid[z-1]?.[x]:grid[z][x-1];
      grid[z][x]=!ch||BLOCK.has(ch)?(level?'*':'.'):ch;
    }
    return grid;
  }
  function drawGroundCanvas(grid){
    const cw = WORLD_W * GS, chh = WORLD_H * GS;
    if (!groundCanvas){
      groundCanvas = inkCanvas(cw,chh);
      groundCtx = groundCanvas.getContext('2d');
    }
    const g = groundCtx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cw, chh);

    for (let y = 0; y < WORLD_H; y++){
      const row = grid[y];
      for (let x = 0; x < WORLD_W; x++){
        drawTile(g, row ? row[x] : '#', x * GS, y * GS, GS, x, y);
      }
    }

    /* 外圈的坡道和横道由 CR3 统一铺设，避免重复标线。 */
    const clearMark=(v,n)=>(v<1 || v+1>n-1);
    /* ---- 马路标线 ---- */
    g.save();
    for (const [a, b] of CITY.roadsX){
      if (a >= WORLD_W) continue;
      const cx = (a + (b - a + 1) / 2) * GS;
      for (let py = 0; py < chh; py += GS * 2.1){
        const cy = py / GS | 0;
        if (isRoadTileY(cy) || clearMark(py/GS,WORLD_H)) continue;
        g.fillStyle = 'rgba(214,208,184,.30)';
        g.fillRect(cx - 1.4, py, 2.8, GS * 1.0);
      }
    }
    for (const [a, b] of CITY.roadsY){
      if (a >= WORLD_H) continue;
      const cy = (a + (b - a + 1) / 2) * GS;
      for (let px = 0; px < cw; px += GS * 2.1){
        const cx = px / GS | 0;
        if (isRoadTileX(cx) || clearMark(px/GS,WORLD_W)) continue;
        g.fillStyle = 'rgba(214,208,184,.30)';
        g.fillRect(px, cy - 1.4, GS * 1.0, 2.8);
      }
    }

    /* ---- 人行横道：每个路口四条 ---- */
    for (const [xa, xb] of CITY.roadsX){
      if (xa >= WORLD_W) continue;
      for (const [ya, yb] of CITY.roadsY){
        if (ya >= WORLD_H) continue;
        // 横穿南北向马路（东西向走）：斑马线在路口北/南
        for (const edgeY of [ya - 1, yb + 1]){
          if (clearMark(edgeY,WORLD_H)) continue;
          for (let x = xa; x <= xb + 1; x += 0.55){
            g.fillStyle = 'rgba(226,222,206,.22)';
            g.fillRect(x * GS, edgeY * GS + 1, GS * 0.28, GS * 0.92);
          }
        }
        // 横穿东西向马路（南北向走）
        for (const edgeX of [xa - 1, xb + 1]){
          if (clearMark(edgeX,WORLD_W)) continue;
          for (let y = ya; y <= yb + 1; y += 0.55){
            g.fillStyle = 'rgba(226,222,206,.22)';
            g.fillRect(edgeX * GS + 1, y * GS, GS * 0.92, GS * 0.28);
          }
        }
      }
    }

    /* ---- 水洼 / 油渍 / 井盖 ---- */
    const rnd = rng3(20261213);
    for (let i = 0; i < 260; i++){
      const px = rnd() * cw, py = rnd() * chh;
      const cx = px / GS | 0, cy = py / GS | 0;
      const ch = (MAP[0].grid[cy] || [])[cx] || '#';
      if (ch === '#' || ch === 'X' || ch === 'V') continue;
      if (ch === '=' || ch === 'y' || ch === 'a' || ch === 'c'){
        const r = 4 + rnd() * 22;
        const gr = g.createRadialGradient(px, py, 1, px, py, r);
        gr.addColorStop(0, 'rgba(150,180,205,.13)');
        gr.addColorStop(0.7, 'rgba(90,120,150,.06)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.beginPath(); g.ellipse(px, py, r * 1.5, r * 0.7, rnd() * Math.PI, 0, Math.PI * 2); g.fill();
      }
    }
    for (let i = 0; i < 26; i++){
      const px = rnd() * cw, py = rnd() * chh;
      const cx = px / GS | 0, cy = py / GS | 0;
      if (!isRoadTileX(cx) && !isRoadTileY(cy)) continue;
      g.strokeStyle = 'rgba(180,180,190,.16)';
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(px, py, 5 + rnd() * 3, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(10,10,14,.5)';
      g.beginPath(); g.arc(px, py, 4 + rnd() * 2, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
  }

  function build(){
    const grid=floorGrid(0);
    drawGroundCanvas(grid);
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W,WORLD_H),
      new THREE.MeshStandardMaterial({map:texture(groundCanvas),roughness:.62,metalness:.10,color:0xc0c0c4}));
    // Keep the simulation grid and debris patches intact. Embed the room
    // coordinates in the render-only plan so the weave crosses tile edges.
    for(let j=0;j<6;j++)for(let i=0;i<12;i++){
      const x=HX(13+i),z=HY(9+j);
      if(grid[z][x]===',')grid[z][x]=256+i+j*16;
    }
    mount(mesh,grid,0,0,WORLD_W,WORLD_H,0);
    return mesh;
  }
  function texture(c){
    const tex=new THREE.CanvasTexture(c);
    tex.encoding=THREE.sRGBEncoding;
    tex.anisotropy=8;
    return tex;
  }
  function mount(mesh,grid,x,z,w,h,base){
    SURFACE3.ground(mesh.material,grid,x,z,w,h);
    mesh.rotation.x=-Math.PI/2;
    mesh.position.set(x+w/2,base,z+h/2);
    mesh.receiveShadow=true;
  }
  function drawAtticCanvas(grid){
    const w = HOUSE.iw + 1, h = TERRACE.r1 + 1 - HOUSE.dy;
    const c = inkCanvas(w*GS,h*GS);
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++){
      for (let x = 0; x < w; x++){
        const gx = HOUSE.dx + x, gy = HOUSE.dy + y;
        const ch = (grid[gy] || [])[gx] || '#';
        drawTile(g,ch,x*GS,y*GS,GS,gx,gy);
      }
    }
    return c;
  }

  function loft(geo){
    const w=HOUSE.iw+1,h=TERRACE.r1+1-HOUSE.dy;
    const grid=floorGrid(1);
    const map=texture(drawAtticCanvas(grid));
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map,roughness:.82,metalness:.02}));
    mount(mesh,grid,HOUSE.dx,HOUSE.dy,w,h,FLOOR1_Y);
    return mesh;
  }
  function breakTile(mesh,tile,level){
    const {x,y}=tile,mat=mesh.material;
    const u=level?x-HOUSE.dx:x,v=level?y-HOUSE.dy:y;
    drawTile(mat.map.image.getContext('2d'),'x',u*GS,v*GS,GS,x,y);
    mat.map.needsUpdate=true;
    SURFACE3.update(mat,x,y,'x');
  }
  return {build,loft,breakTile};
}
