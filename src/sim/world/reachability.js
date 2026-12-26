// 城市通行格。开局从家里出发，局部破坏只从已连通区域旁边的新格出发。
// 同一张地图的尺寸和街道净空固定。两层复用格子坐标、栈与原有的后进先出顺序。
function cityReachability(clearway){
  const count=COLS*ROWS;
  const seen=[new Uint8Array(count),new Uint8Array(count)];
  const clearance=new Uint8Array(count),blocked=new Uint8Array(128);
  for(const ch of BLOCK)blocked[ch.charCodeAt(0)]=1;
  const props=new Map(),index=new Int32Array(count),cells=[];
  let stack=new Int32Array(1<<20);

  function seeds(rects,visited,slab){
    let sp=0;
    for(const [x0,y0,x1,y1] of rects){
      const ax=Math.max(1,x0|0),ay=Math.max(1,y0|0),bx=Math.min(COLS-2,x1|0),by=Math.min(ROWS-2,y1|0);
      for(let y=ay;y<=by;y++){
        const row=y*COLS;
        for(let x=ax;x<=bx;x++){
          const cur=row+x;
          if(slab&&slab.lost(x,y)){visited[cur]=0;continue;}
          if(!visited[cur]&&(visited[cur-1]||visited[cur+1]||visited[cur-COLS]||visited[cur+COLS])){
            stack[sp++]=cur;
          }
        }
      }
    }
    return sp;
  }

  function available(cur,x,y){
    const prop=props.get(cur);
    if(prop&&!prop.broken)return false;
    // 1 为保留的出入口、步道等，2 为可放置物件的格子。
    if(!clearance[cur])clearance[cur]=clearway(x,y)?1:2;
    return clearance[cur]===2;
  }

  return function refreshFree(floor,rects=null,slab=null){
    const layer=floor?MAP.attic:MAP.ground,visited=seen[floor];
    const grid=layer.grid;
    let sp=0;
    if(rects){
      sp=seeds(rects,visited,slab);
    }else{
      const sx=HOUSE.dx+18,sy=HOUSE.dy+(floor?11:12);
      if(slab&&slab.lost(sx,sy)){
        // 原来的起算格本身也可能被炸穿，从上一轮仍有支撑的可达格继续。
        const origin=layer.free.find(p=>!slab.lost(p.x,p.y));
        if(origin)stack[sp++]=origin.y*COLS+origin.x;
      }else stack[sp++]=sy*COLS+sx;
      layer.free=[];
      visited.fill(0);
      if(!floor){
        props.clear();
        for(const o of CITY_OBJS){
          if(o.solid||o.broken||o.floor||o.kind==='parkingline')continue;
          for(let y=o.y;y<o.y+o.h;y++)for(let x=o.x;x<o.x+o.w;x++)props.set(y*COLS+x,o);
        }
      }
    }
    const out=layer.free;
    while(sp){
      const cur=stack[--sp];
      if(visited[cur])continue;
      const y=(cur/COLS)|0,x=cur-y*COLS;
      if(x<1||y<1||x>COLS-2||y>ROWS-2)continue;
      const ch=grid[y][x];
      if(ch&&(ch.charCodeAt(0)<128?blocked[ch.charCodeAt(0)]:BLOCK.has(ch)))continue;
      if(slab&&slab.lost(x,y))continue;
      visited[cur]=1;
      if(floor||available(cur,x,y)){
        if(!index[cur])index[cur]=cells.push({x,y});
        out.push(cells[index[cur]-1]);
      }
      if(sp+4>stack.length){
        const bigger=new Int32Array(stack.length*2);
        bigger.set(stack);stack=bigger;
      }
      if(!visited[cur+1])stack[sp++]=cur+1;
      if(!visited[cur-1])stack[sp++]=cur-1;
      if(!visited[cur+COLS])stack[sp++]=cur+COLS;
      if(!visited[cur-COLS])stack[sp++]=cur-COLS;
    }
  };
}

// 只在跨海通道受损时查岛间连通性。普通路坑仍可步行，运营停摆也不表示道床已经断开。
function islandPassages(city,ports,track){
  const {bridges,landAt,stationIndex}=city;
  const {lines,hubOf,physical}=stationIndex;
  const at=(x,z)=>landAt(x,z)?.id;
  const shore=hub=>at(hub.entrance.x,hub.entrance.y);
  const ferry=ports.map(p=>at(p.x,p.land-1));
  let roads,rail;
  const paths=new Map();
  function path(from,to){
    if(!from||!to||from===to)return [];
    if(roads!==RoadCuts.revision||rail!==track.passageRevision){
      paths.clear();
      roads=RoadCuts.revision;
      rail=track.passageRevision;
    }
    if(!paths.has(from))paths.set(from,connections(from));
    return paths.get(from).get(to);
  }
  function connections(origin){
    const routes=new Map([[origin,[]]]);
    const edges=[];
    function join(a,b,forward,reverse){
      if(!a||!b||a===b)return;
      edges.push({from:a,to:b,via:forward},{from:b,to:a,via:reverse});
    }
    function expand(){
      for(const [island,steps] of routes){
        for(const e of edges)if(island===e.from&&!routes.has(e.to))routes.set(e.to,steps.concat(e.via));
      }
    }
    for(const b of bridges){
      const span=RoadCuts.crossing(b);
      if(span)join(b.from,b.to,span,span);
    }
    join(ferry[0],ferry[1],{ferry:true},{ferry:true});
    expand();
    // 先保留可直接走通的路线。列车和步行换乘都依赖实际站口、站台与区间。
    if(bridges.every(b=>routes.has(b.from)&&routes.has(b.to)))return routes;
    for(const line of lines.values()){
      let prev;
      for(const st of line.stations){
        const hub=hubOf(st);
        if(hub._entryRuined||physical(st)._ruined)continue;
        if(prev&&!track.gapAt(line,prev.s,st.s)){
          const last=hubOf(prev);
          join(shore(last),shore(hub),{line,start:last,end:hub},{line,start:hub,end:last});
        }
        prev=st;
      }
    }
    expand();
    return routes;
  }
  return {at,shore,path};
}
