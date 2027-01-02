function marketModel(o){
  return !!o.retail;
}

// 固定商品和可以抽出的那一格使用完全相同的间距。
function shelfSlots(L){
  const n=Math.max(3,Math.min(18,Math.floor((L-.08)/.244)));
  return {n,slot:Math.floor(n*.36),at:i=>(i+.5-n/2)*(L-.112)/n};
}

// 货架开口朝 +Z，竖排时朝 +X。沿长边的距离保持旧货位顺序。
function marketAxis(K){
  return (id,t,y,off,sx,sy,sz)=>K.lmodel(MarketModels.model(id),t,y,off,sx,sy,sz);
}

function stockRack(place,L,depth,rows,seed,reserve){
  const {n,slot,at}=shelfSlots(L);
  place('rack',0,0,0,L/1.88,1,depth/.62);
  place('daily',0,1.607,.323*depth/.62);
  const products=['juice','soda','oats','peach','milk','sardine'];
  function put(i,s,back){
    const t=at(i)+(back?.016:0),z=rows===1?0:back?-.088:.115;
    // Rotate the range per shelf. Keep adjacent facings together and the pickup slot free.
    const group=Math.floor((i+((seed>>s)&1))/2);
    const id=products[(group+seed+s*(seed%2?2:1)+(back?2:0))%products.length];
    const scale=back?.84:s===2?.88:1;
    const y=.325+s*.52;
    place(id,t,y,z,scale,scale,scale);
    if(s<2&&!back&&(id==='sardine'||id==='soda')){
      place(id,t,y+(id==='sardine'?.16:.213),z);
    }
  }
  for(let s=0;s<3;s++)for(let i=0;i<n;i++){
    if(!reserve||s!==1||i!==slot)put(i,s,false);
    if(rows>1&&(i+s)%3!==2)put(i,s,true);
  }
}

function marketShelf(K){
  const L=K.L-.12,place=marketAxis(K);
  const seed=((Math.round(K.o.x*4)*31)^(Math.round(K.o.y*4)*17)^(K.seed>>>5))>>>0;
  stockRack(place,L,Math.min(K.S-.10,.62),2,seed%97,true);
  if(K.b.solid){
    const {slot,at}=shelfSlots(L);
    place('berry',at(slot),.94,.115);
  }
}

function marketFreezer(K,L,D){
  const place=marketAxis(K),bays=Math.max(1,Math.round(L/2)),width=L/bays;
  for(let i=0;i<bays;i++){
    const u=(i+.5-bays/2)*width;
    place('iceBox',u,0,0,width/1.88,1,D/.824);
    place('chillLabel',u-width*.16,.475,D/2+.02,Math.min(1,width*.74));
  }
  const n=Math.max(2,Math.floor((width-.136)/.245)),span=(width-.136)/n;
  const goods=['frozenFish','frozenPeach','frozenPeas'];
  for(let j=0;j<bays;j++)for(let i=0;i<n;i++)for(const s of [-1,1]){
    const t=(j+.5-bays/2)*width+(i+.5-n/2)*span;
    const h=.098+.049*K.r();
    place(goods[(j+i+s+3)%3],t,.717,s*(D-.16)*.235,span*.92/.22,h/.12,(D-.18)*.434/.26);
  }
}
