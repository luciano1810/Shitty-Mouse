// Two opposing folded curtain walls with a narrow incision at the ridge.
module.exports=function dawn(k,s){
  const {rect,floors,entry,slab,beam,at,windows,halo,loft}=k;
  const {roof}=s,steel=0xb8c4cb,ink=0x314453;
  const wall={glass:0x627f95,frame:0x637985,spandrel:0x4b687b,sill:.17,lintel:.12,edge:.068,
    trim:0x93a4af,pitch:1.37,bar:.05};
  const podium=rect(19.1,20.9,2.3);
  floors(0,2,()=>podium,{...wall,glass:0x324b60,pitch:2.1});
  slab(ink,k.grow(podium,.47),6.07,.33);
  entry(19.1,20.9,steel,ink);
  const start=6.4;
  function outline(y){
    const t=(y-start)/(roof-start),a=-9.6+3.7*t,b=8.5+1.2*t,m=-4.7+10.3*t;
    return [[a,-6.8],[m,-10.81],[b,-7.56+t*2],[b,7.2-t*2.2],[-m*.58,10.2],[a,7.68]];
  }
  floors(2,s.floors,outline,wall);
  const peak=(x,z)=>roof+1.2+(x+6)*.84;
  const path=outline(roof);
  windows(at(path,roof),at(path,peak),{...wall,glass:0x49677f,bar:.098,frame:steel,lit:.09});
  loft(ink,at(path,(x,z)=>peak(x,z)-.49),at(path,peak),'metal');
  halo(steel,k.grow(path,.14),peak,.28,.26);
  for(const [i,[x,z]] of path.entries()){
    const [u,v]=outline(start)[i];
    const width=i===1||i===4?.61:.29;
    beam(steel,[u,start,v],[x,roof,z],width);
    beam(steel,[x,roof,z],[x,peak(x,z),z],width);
    if(i!==1&&i!==4)continue;
    const sign=Math.sign(z);
    beam(ink,[u+.48,start,v],[x+.48,roof,z],.34);
    beam(ink,[x+.48,roof,z],[x+.48,peak(x,z),z],.34);
    beam(0xffedcc,[u+.18,start,v+sign*.31],[x+.18,roof,z+sign*.31],.077,.077,'light',.64);
  }
  k.fins(outline,start,roof,0xabb8bd,1.32,.086,.053,i=>[0,2,3,5].includes(i));
};
