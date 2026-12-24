// 货架开口朝 +Z，竖排时朝 +X。中层的抽取位属于原来的铰链模型。
function marketShelf(K,shelfSlots){
  const L=K.L-.12,d=Math.min(K.S-.10,.62),turn=K.alongX?0:Math.PI*.5;
  const {n,slot,at}=shelfSlots(L);
  K.b.model('rack',0,0,0,turn,L/1.88,1,d/.62);
  const products=['juice','soda','oats','peach','milk','sardine'];
  function put(i,s,back){
    const t=at(i)+(back?.016:0),z=back?-.088:.115;
    const id=products[(3*s+Math.floor(i/2)+(back?2:0))%products.length];
    const scale=back?.84:s===2?.88:1;
    K.b.model(id,K.alongX?t:z,.325+s*.52,K.alongX?z:t,turn,scale,scale,scale);
  }
  for(let s=0;s<3;s++)for(let i=0;i<n;i++){
    if(s!==1||i!==slot)put(i,s,false);
    if((i+s)%3!==2)put(i,s,true);
  }
}
