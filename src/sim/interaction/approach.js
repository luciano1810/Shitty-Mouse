// 先取视线内离玩家最近的位置。若都被遮挡，再按与目标中心的距离选落脚点。
// 两种选择沿用同一圈候选，顺序固定为上下左右。
function interactionSpot(t){
  if(t.handle&&(t.kind==='building'||t.kind==='exit'))return t.handle;
  const center={x:t.x,y:t.y};
  if(t.kind==='street'||t.kind==='hole')return center;
  let box;
  if(t.kind==='stairs'){
    box=contactWorld.sourceBox(t.ref);
    if(!box)return center;
  }else if(t.kind==='source')box=sourceBox(t.ref);
  if(!box){
    const item=t.kind==='item'||t.kind==='npc'?t.ref:t;
    const half=t.kind==='npc'?20:TILE/2;
    box={x0:item.x-half,y0:item.y-half,x1:item.x+half,y1:item.y+half};
  }
  const radius=11,pad=radius+6;
  let seen,near,playerDistance=Infinity,objectDistance=Infinity;
  function consider(x,y){
    if(isBlockedAt(x,y,radius))return;
    const distance=dist(rat.x,rat.y,x,y);
    if(distance<playerDistance&&lineOfSight(rat.x,rat.y,x,y)){
      playerDistance=distance;seen={x,y};
    }else if(!seen){
      const d=dist(t.x,t.y,x,y);
      if(d<objectDistance){objectDistance=d;near={x,y};}
    }
  }
  for(let i=0;i<=6;i++){
    const k=i/6;
    const x=box.x0+(box.x1-box.x0)*k,y=box.y0+(box.y1-box.y0)*k;
    consider(x,box.y0-pad);consider(x,box.y1+pad);
    consider(box.x0-pad,y);consider(box.x1+pad,y);
  }
  return seen||near||center;
}

/* 食物源 → 它对应的容器矩形 */
function sourceBox(src){
  const o=src.obj;
  if(!o)return src.box||null;
  return contactWorld.sourceBox(o)||{
    x0:o.x*TILE,y0:o.y*TILE,
    x1:(o.x+(o.w||1))*TILE,y1:(o.y+(o.h||1))*TILE
  };
}

