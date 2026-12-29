// 普通楼上层的矩形外界。首层门洞、天台和特殊建筑各有自己的通行规则。
function outsideEnclosedFloor(plan,x,z){
  return plan?.production==='standard'&&plan.level>0&&plan.ceiling&&
    (x<plan.x0||x>=plan.x1+1||z<plan.y0||z>=plan.y1+1);
}

// 室内保留门牌的全局坐标，包括海角里位于原点以西、以北的街屋。
// 只复制这间房的行，其他行保持只读墙体。寻路用局部下标，避免全图扫描。
function interiorGrid(plan){
  const {w,h,x0,y0}=plan;
  const wall='#'.repeat(COLS);
  const grid=new Array(ROWS).fill(wall);
  for(let y=0;y<h;y++){
    const row=grid[y+y0]=new Array(COLS).fill('#');
    for(let x=0;x<w;x++)row[x+x0]=plan.grid[y][x];
  }
  if(plan.marina&&plan.level===3){
    // 四楼温室沿斜向站台伸到裙楼矩形外。只扩展真实可走地面，
    // 随机出生点和商场职员的巡回仍使用原有楼层范围。
    const f=TIDE_MARINA_FORM;
    for(let z=Math.floor(f.garden[0][1]);z<y0;z++){
      const row=grid[z]=new Array(COLS).fill('#');
      for(let x=Math.floor(f.garden.at(-1)[0]);x<Math.ceil(f.garden.at(-2)[0]);x++)
        if(f.inGarden(x+.5,z+.5))row[x]='c';
    }
  }
  const free=[], seen=new Uint8Array(w*h);
  function visit(x,y){
    if(x<0 || y<0 || x>=w || y>=h || seen[x+y*w] || BLOCK.has(plan.grid[y][x]))return;
    if(plan.loss?.gap(x+x0,y+y0))return;
    seen[x+y*w]=1;
    free.push({x:x+x0,y:y+y0});
  }
  const sx=plan.spawn.gx,sy=plan.spawn.gy;
  visit(sx,sy);
  if(!free.length){
    for(let r=1;r<Math.max(w,h) && !free.length;r++){
      for(let y=sy-r;y<=sy+r && !free.length;y++)
        for(let x=sx-r;x<=sx+r && !free.length;x++)visit(x,y);
    }
  }
  for(let i=0;i<free.length;i++){
    const x=free[i].x-x0,y=free[i].y-y0;
    visit(x-1,y);visit(x+1,y);visit(x,y-1);visit(x,y+1);
  }
  const p=free[0];
  const spawn=!p || (p.x===sx+x0 && p.y===sy+y0)?plan.spawn:{x:(p.x+.5)*TILE,y:(p.y+.5)*TILE};
  return {grid,free,spawn};
}
