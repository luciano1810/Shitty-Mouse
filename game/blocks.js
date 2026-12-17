/* 旧城室外布置。供角色通行的格子也可能已经种树或放了长椅。
   布置单独记录完整占地，不能拿格子是否阻挡角色来判断还有没有位置。 */
function outdoorLayout(g, x0, y0, x1, y1) {
  const placed = [];
  const city = typeof CITY3D === 'undefined' ? null : CITY3D;
  return function place(kind, x, y, w=1, h=1, gap=1, extra){
    if(x <= x0 || x+w > x1 || y <= y0 || y+h > y1) return false;
    for(let j=y; j<y+h; j++) for(let i=x; i<x+w; i++){
      if(occupied(i,j) || g[j][i]==='=' || city?.stationApproachAt?.(i+.5,j+.5)) return false;
    }
    for(const p of placed){
      const dx=Math.max(p.x-(x+w),x-(p.x+p.w),0);
      const dy=Math.max(p.y-(y+h),y-(p.y+p.h),0);
      const minGap=kind==='tree' && p.kind==='tree' ? 2.4 : Math.max(gap,p.gap);
      if(dx*dx+dy*dy<minGap*minGap) return false;
    }
    placed.push({kind,x,y,w,h,gap});
    // 保留被破坏前的真实地面，拆掉花箱后可重新从草地通过。
    if(kind==='pond') carve(g,x,y,w,h,'w2');
    if(kind==='parkedcar') addProp('parkingline',x,y,w,h,{solid:false});
    addProp(kind,x,y,w,h,{floorCh:g[y][x],...extra});
    return true;
  };
}

function fillPark(g, bi, bj, x0, y0, x1, y1, w, h){
  const R=i=>hash(bi*131+i*17,bj*97+i*29);
  const place=outdoorLayout(g,x0,y0,x1,y1);
  const cx=x0+(w>>1),cy=y0+(h>>1);
  // 十字步道对准四边出口，两格净宽。长椅按两人座布置在步道北侧。
  carve(g,x0,cy-1,w,2,'c');
  carve(g,cx-1,y0,2,h,'c');
  if(w>20 && h>10)place('pond',x0+3,y0+2,4,3,1,{solid:false});
  for(let x=x0+3; x<x1-2; x+=7){
    if(x+1<cx-1 || x>cx) place('bench',x,cy-2,2,1);
  }
  place('lamp',x0+1,cy+1);
  place('lamp',x1-1,cy-2);
  place('trash',x1-2,cy+1);
  // 以短绿篱框住草坪的角，避免围死入口和占用沿街人行道。
  for(const y of [y0+1,y1-1]){
    for(const x of [x0+2,x1-3])place('hedge',x,y,2,1);
  }
  // 路口先留出成对花箱的位置，落石靠草地边。
  place('planter',cx-3,cy+1,2,1);
  place('planter',cx+1,cy+1,2,1);
  place('rock',cx+2,y1-2);
  let canopy=0;
  for(let i=0; i<w*h && canopy<Math.round(w*h/32); i++){
    const x=x0+2+Math.floor(R(i*3)*(w-4));
    const y=y0+2+Math.floor(R(i*3+1)*(h-4));
    if(x===cx-1 || x===cx || y===cy-1 || y===cy)continue;
    if(place('tree',x,y))canopy++;
  }
}

function fillSquare(g, bi, bj, x0, y0, x1, y1, w, h){
  const place=outdoorLayout(g,x0,y0,x1,y1);
  const cx=x0+(w>>1),cy=y0+(h>>1);
  // 中心喷泉四面留出可绕行的净空，座椅成对朝向喷泉。
  place('fountain',cx-1,cy-1,3,3,2);
  for(const x of [x0+2,x1-3]){
    place('bench',x,cy-3,2,1);
    place('planter',x,cy+3,2,1);
    for(const y of [y0+1,y1-1])place('tree',x,y);
  }
  place('lamp',cx-3,y0+1);
  place('lamp',cx+3,y1-1);
  place('trash',x0+1,cy+1);
  place('trash',x1-1,cy-1);
}

function fillLot(g, bi, bj, x0, y0, x1, y1, w, h){
  const place=outdoorLayout(g,x0,y0,x1,y1);
  // 平行车位、掉头通道和装卸区分列南北，成组放置可破坏的货物。
  for(let x=x0+1; x+4<=x1; x+=5){
    place('parkedcar',x,y0+1,4,2,1,{solid:false,breakable:true,hp:9,maxHp:9});
  }
  const top=y0+Math.max(6,Math.floor(h*.46));
  const left=x0+1,right=x1-1,mid=x0+(w>>1);
  const reversed=hash(bi*173,bj*151)>.5;
  const near=reversed ? right-2:left,far=reversed ? left:right-2;
  place('container',near,top,3,2);
  place('crate',far,top,2,1);
  place('barrel',far+1,top+2);
  place('bricks',near,top+3,2,1);
  place('junk',near+3,top+4);
  place('sand',mid-1,top+3,2,2,1,{solid:false});
  place('crate',mid+1,top,2,1);
  place('barrel',mid-2,top);
  place('barrel',far+2,top+4);
}

function fillConstruction(g, bi, bj, x0, y0, x1, y1, w, h){
  const R = (i) => hash(bi*191 + i*29, bj*109 + i*37);

  // 围挡：只沿三条边，留南边当入口（不然进不来）
  for (let x = x0+1; x < x1; x += 3){
    addProp('fence', x, y0+1, 1, 1, { breakable:true, hp:3 });
  }
  for (let y = y0+2; y < y1-1; y += 3){
    addProp('fence', x0+1, y, 1, 1, { breakable:true, hp:3 });
    addProp('fence', x1-1, y, 1, 1, { breakable:true, hp:3 });
  }

  // 基坑：占中间一大块，非常显眼
  const px0 = x0 + Math.floor(w*0.18);
  const py0 = y0 + Math.floor(h*0.30);
  const pw = Math.max(4, Math.floor(w*0.52));
  const ph = Math.max(3, Math.floor(h*0.34));
  carve(g, px0, py0, pw, ph, 'pit');
  addProp('pitmark', px0, py0, pw, ph, { solid:false });

  // 脚手架：只沿着基坑两侧竖两条（不是铺满）
  const sy0 = py0;
  const sh = ph;
  if (pw + 3 < w) addProp('scaffold', px0+pw+1, sy0, 1, sh, { breakable:true, hp:8 });
  if (px0-2 > x0) addProp('scaffold', px0-2, sy0, 1, sh, { breakable:true, hp:8 });

  // 塔吊底座 + 吊臂（一条长横梁，视觉焦点）
  const craneX = x0 + Math.floor(w*0.74);
  const craneY = y0 + Math.floor(h*0.22);
  addProp('crane', craneX, craneY, 1, 1, { breakable:true, hp:10 });

  // 少量砖堆（成组，不铺满），堆在基坑边上
  for (let i=0;i<3;i++){
    const bx2 = px0 + i*3;
    if (bx2 + 1 < x1 && !occupied(bx2, py0-2)){
      addProp('bricks', bx2, py0-2, 2, 1, { breakable:true, hp:4 });
    }
  }

  // 沙土堆：两处，成块
  for (let i=0;i<2;i++){
    const sx2 = x0 + 3 + i*Math.floor(w*0.4);
    const sy2 = y1 - 3;
    if (sx2 + 2 < x1 && !occupied(sx2, sy2)) addProp('sand', sx2, sy2, 3, 2, { solid:false });
  }

  // 木料/桶/箱子：零散几处
  const spots = [
    [x0+2, y0+5], [x1-3, y0+4], [x1-4, y1-2], [x0+5, y1-2], [x0+3, y0+9]
  ];
  for (const [tx, ty] of spots){
    if (tx < x1-1 && ty < y1-1 && !occupied(tx, ty)){
      const r = R(tx*7 + ty*3);
      addProp(r < 0.4 ? 'crate' : (r < 0.75 ? 'barrel' : 'junk'),
              tx, ty, 1, 1, { breakable:true, hp:4 });
    }
  }

  // 工地的路灯与围栏外的塔吊信号灯
  if (x0+2 < x1) addProp('lamp', x0+2, y0+2);
  if (x1-2 > x0) addProp('trash', x1-2, y0+2);
}

/* 判断某格是否已经被占（物件或被墙挡） */
function occupied(tx, ty){
  const g = CURRENT_GRID;
  if (!g || !g[ty]) return true;
  if (tx < 1 || tx > COLS-2) return true;
  const ch = g[ty][tx];
  return ch === 'X' || ch === '#';
}
