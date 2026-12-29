// 房间、平台和交通核共享地块原点。整格索引用于地图和库存，移动接触始终使用真实斜边。
function skylineLayout(p,b,rec){
  const {site,frames}=SkylinePlan.get(b),design=SkylinePlan.layout(b,p.level);
  Object.assign(p,{skyline:b.skyline,site,design,liveInterior:true,kit:rec.theme,programLabel:design.name,
    ceiling:true,ceilY:p.floorY+rec.height-.16,surfaceY:p.level?0:.016,hours:rec.hours,shopDevices:[],fittings:[],
    lanes:new Uint8Array(p.w*p.h),reservedContacts:[],_featureRooms:[],directoryLabels:b.floors.map(f=>f.label)});
  RoomLayout.openRoom(p,{...b,core:null});
  skylineLandings(p,b,rec);
  skylineFixtures(p);
  for(const m of design.zones){
    const w=Math.abs(m.c)*m.w+Math.abs(m.s)*m.d,h=Math.abs(m.s)*m.w+Math.abs(m.c)*m.d;
    p._featureRooms.push({feature:true,label:m.name,kind:m.type,x:site.x+m.x-p.x0-w/2,y:site.z+m.z-p.y0-h/2,w,h});
  }
  p.fittings.push(...frames[p.level]);
  p.skyPanels=SkylinePlan.panels(b,p.level);
  const loops=design.parts.map(part=>part.loop);
  for(const deck of design.decks){
    for(let i=0;i<deck.length;i++){
      const [x,z]=deck[i],[u,v]=deck[(i+1)%deck.length];
      const len=Math.hypot(u-x,v-z),count=Math.ceil(len/.6);
      for(let j=0;j<count;j++){
        const t=(j+.5)/count,a=x+t*(u-x),c=z+t*(v-z);
        if(loops.some(poly=>SkylinePlan.contains(poly,a,c)))continue;
        if(design.portals.some(q=>Math.hypot(q.x-a,q.z-c)<q.w*.57))continue;
        p.fittings.push({type:'rail',x:site.x+a,z:site.z+c,w:len/count+.01,d:.116,
          low:0,h:.91,yaw:-Math.atan2(v-z,u-x)});
      }
    }
  }
  loops.push(...design.decks);
  const cells=new Map();
  for(const f of p.fittings){
    if(f.low>1.1||f.h<.23)continue;
    const c=Math.cos(f.yaw),s=Math.sin(f.yaw),r=Math.hypot(f.w,f.d)/2+.2;
    for(let x=Math.floor(f.x-r);x<=f.x+r;x++)for(let z=Math.floor(f.z-r);z<=f.z+r;z++){
      const u=x+.5-f.x,v=z+.5-f.z;
      if(f.round?Math.hypot(u,v)>f.w/2+.1:
        Math.abs(c*u-s*v)>f.w/2+.1||Math.abs(s*u+c*v)>f.d/2+.1)continue;
      const key=x+z*2048;
      if(!cells.has(key))cells.set(key,new Set());
      cells.get(key).add(f.slot);
    }
  }
  const cores=[p.stairs,p.arrivalStairs,...p.skyElevators].filter(Boolean);
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    const x=p.x0+i,z=p.y0+j,u=x+.5-site.x,v=z+.5-site.z;
    const inside=loops.some(poly=>SkylinePlan.contains(poly,u,v));
    if(inside)p.lanes[j*p.w+i]=1;
    const hits=cells.get(x+z*2048);
    const core=cores.some(c=>i>=c.gx&&j>=c.gy&&i<c.gx+c.w&&j<c.gy+c.h);
    if(!inside||core||hits){
      const fixed=!inside||core||hits?.has(undefined)||hits?.has(null);
      p.grid[j][i]=fixed?'#':'X';
      if(!fixed){
        const slots=Array.from(hits);
        for(const slot of slots)p.objs[slot].occupiedCells.push({x,z,slots});
      }
      p.reservedContacts.push([x,z]);
    }
  }
  skylineActivities(p,b,rec);
  RoomLayout.finishPlan(p);
}
if(typeof module!=='undefined')module.exports=skylineLayout;
