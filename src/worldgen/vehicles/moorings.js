// 只读泊位，活动客轮仍由水运调度。
function moorings(cityRef,isWater){
  const PI=Math.PI,{east,south}=STREET_SPACE,boatList=[];
  const specs = [
    { type: 'fishing', x: 449.45, z: 146.65, yaw: 0, L: 5.2, B: 1.9, phase: 0.4 },
    { type: 'skiff', x: 448.35, z: 140.05, yaw: 0.05, L: 3.3, B: 1.3, phase: 2.1 },
    { type: 'barge', x: 471.55, z: 274.55, yaw: PI / 2, L: 6.0, B: 2.4, phase: 3.6 },
    { type: 'yacht', x: 486.15, z: 33.05, yaw: 0, L: 4.8, B: 1.8, phase: 5.2 }
  ];
  specs.push(
    {type:'fishing',x:530,z:187,yaw:-1.16,L:7.2,B:2.5,phase:.3},
    {type:'yacht',x:546,z:143,yaw:.92,L:6,B:2,phase:2.7},
    {type:'barge',x:239,z:375,yaw:.38,L:12,B:3.2,phase:3.3},
    {type:'skiff',x:183,z:397,yaw:-.4,L:4,B:1.45,phase:1.6},
    {type:'fishing',x:147,z:414,yaw:.45,L:5.8,B:2.3,phase:4.3},
    {type:'yacht',x:567,z:395,yaw:.65,L:8,B:2.4,phase:.6},
    {type:'barge',x:531,z:374,yaw:-.65,L:9,B:3,phase:3.4},
    {type:'barge',x:731,z:218,yaw:0,L:10,B:3,phase:.75}
  );
  // 只投影泊位。船体不缩放，旋转后的四角与船舷都要在水中。
  function berth(b,x,z){
    const c=Math.cos(b.yaw),s=Math.sin(b.yaw);
    for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
      const a=u*(b.L+.8),d=v*(b.B+.8),px=x+a*c+d*s,pz=z-a*s+d*c;
      if(!isWater(Math.floor(px),Math.floor(pz)) || cityRef.pierAt(px,pz) ||
          cityRef.bridgeAt(px,pz) || cityRef.site.airfield(px,pz))return false;
    }
    return !boatList.some(o=>Math.hypot(x-o.x,z-o.z)<(b.L+o.L)*.5+.4);
  }
  const jetty=cityRef.piers.find(p=>p.id==='pier-heron');
  if(jetty)specs.push(
    {type:'fishing',berth:[jetty.x1+3.4,jetty.y1-4],yaw:PI/2,L:6.4,B:2.2,phase:.83},
    {type:'skiff',berth:[jetty.x0-2,jetty.y1-7],yaw:-PI/2,L:3.6,B:1.35,phase:1.9}
  );
  for(const b of specs){
    const [x,z]=b.berth||[east(b.x),south(b.z)];
    for(let i=0;i<=96;i++){
      const r=Math.ceil(i/12),a=i*TAU/12;
      const u=x+r*Math.cos(a),v=z+r*Math.sin(a);
      if(!berth(b,u,v))continue;
      boatList.push({...b,x:u,z:v});
      break;
    }
  }
  return boatList;
}
