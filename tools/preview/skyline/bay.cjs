// The balcony edge travels along the facade. Guest-room walls stay orthogonal behind it.
module.exports=function bay(k,s){
  const {rect,floors,entry,slab,halo,box,points,grow}=k;
  const stone=0xdcd8c9,wood=0x9d7758,dark=0x415351;
  const glass={glass:0x476768,spandrel:0x435858,frame:0x7f6a57,sill:.17,lintel:.23,
    trim:wood,bar:.076,pitch:1.88,edge:.1};
  const podium=rect(22.65,18.8,2.55);
  floors(0,3,()=>podium,{...glass,pitch:2.24,glass:0x365356});
  entry(22.65,18.8,stone,wood,1);
  for(const y of [3.2,6.4])slab(stone,grow(podium,.93),y-.3,.3);
  const rooms=rect(20.22,13.85,1.62);
  floors(3,s.floors,()=>rooms,glass);
  function ripple(i){
    const edge=(x,q)=>q*(8.94+1.32*Math.cos(x*.285+i*.39+.6*q));
    const side=q=>points(23,j=>{
      const x=q*(10.58-j*21.16/22);
      return [x,edge(x,q)];
    }).concat(points(12,j=>{
      const t=(j+1)*Math.PI/13;
      const h=2.16*Math.sin(t);
      const z0=edge(-q*10.58,q),z1=edge(-q*10.58,-q);
      return [-q*(10.58+h*.92),.5*(z0+z1)+.5*Math.cos(t)*(z0-z1)];
    }));
    return [...side(-1),...side(1)];
  }
  for(let i=3;i<=s.floors;i++){
    const y=s.levels[i]?.y??s.roof,lip=ripple(i);
    slab(stone,lip,y-.34,.34);
    slab(wood,grow(lip,-.26),y-.41,.078);
    halo(stone,grow(lip,-.06),y+.61,.18,.23);
    halo(0x8e9b92,grow(lip,-.073),y+.86,.082,.059);
    for(let j=0;j<lip.length;j+=2){
      const [x,z]=lip[j];
      box(0x94a49f,x,y+.42,z,.055,.86,.053);
    }
    if(i===s.floors)continue;
    k.plans[i].decks.push(lip);
    for(const q of [-1,1]){
      for(const u of [-8,-4,4,8])box(wood,u,y+1.48,q*7.25,.11,2.96,.74);
      if(i%3!==1){
        const sweep=lip.slice(q===-1?1:36,q===-1?22:57);
        const [x,z]=sweep.reduce((a,b)=>q*a[1]>q*b[1]?a:b);
        k.garden(x*.91,y,q*(Math.abs(z)-1.05),2.52,.75,1.87);
      }
      for(let j=0;j<9;j++)box(wood,q*10.37,y+1.48,q*(j*.36-3.94),.51,2.96,.105,'metal');
    }
  }
  // The rooftop deck is shaded by an offset timber pergola.
  for(const q of [-1,1])for(const p of [-1,1])
    box(dark,5+q*3.34,s.roof+1.55,3.02+p*2.28,.135,3.1,.135);
  for(let i=0;i<21;i++)box(wood,1.13+i*.382,s.roof+3.11,3.02,.21,.25,5.71);
  slab(0x50969a,rect(14.6,3.89,.9,-1,-4.25),s.roof,.18,'glass');
  k.garden(-8.4,s.roof,3.68,1.52,6.18,2.88);
};
