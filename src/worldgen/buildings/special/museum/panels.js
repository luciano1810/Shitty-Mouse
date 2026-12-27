// 幕墙、扶栏及岛台由同一平面提供实测轮廓，楼板挡镜头的范围也扣除实际挑空。
function museumPanels(p,contacts){
  const {cx,cz,panels,upper,voidRing,stairCuts,liftCut,gates}=MuseumPlan;
  const h=p.ceilY-p.floorY;
  for(const q of panels(p.level))
    contacts.wall(p,q.cx,h/2,q.cz,q.w,h,.111,q.yaw,PartIndex.recordPanel(p,q.x,q.z,true));
  if(!p.level)for(const g of gates){
    for(const s of [-1,1]){
      contacts.wall(p,g.cx+s*(g.width/2-.48),1.54,g.cz,.99,3.07,.13,0,null);
      contacts.wall(p,g.cx+s*g.width/2,h/2,g.cz,.155,h,.33,0,null);
    }
    contacts.wall(p,g.cx,(h+3)/2,g.cz,g.width,h-3,.18,0,null);
  }
  const room=contacts.room(p);
  for(const o of p.objs)if(o.fixtureName)contacts.resetParts(o);
  for(const f of p.fittings){
    if(f.slot==null){
      const owner=f.type==='support'?{get broken(){return p.folded;}}:null;
      contacts.bayFixture(p,f.x,f.z,f.w,f.d,f.low,f.h,f.yaw,f.round,owner);
    }else{
      const o=p.slots[f.slot];
      if(!o.broken)contacts.record(o,f.x,f.z,f.w,f.d,f.low,f.h,f.yaw,f.round);
    }
  }
  for(const o of p.objs)if(o.fixtureName&&!o.broken)room.object(o);
  if(p.level===1){
    p.boneCells=[];
    for(let j=0;j<24;j++)for(let i=0;i<62;i++){
      const cell=contacts.bayFixture(p,cx+(i-33.5)/4,cz+(j-11.5)/4,.25,.25,0,0,0,false);
      cell.owner={get broken(){return !(cell.high>0);}};
      p.boneCells.push(cell);
    }
  }
  // 在楼梯上，跟拍只检查上下两层的世界坐标盒。把端墙、平台、踏步和扶手
  // 也交给同一条镜头射线，否则回头时镜头能绕到楼号墙背面。
  for(const s of [p.flight,p.arrivalFlight]){
    const span=(a,b,u,v,lo,hi)=>{
      const left=s.origin+s.axis*a,right=s.origin+s.axis*b;
      p.slabs.push(slabBox3(Math.min(left,right),s.x+u,Math.max(left,right),s.x+v,lo,hi));
    };
    const start=-s.front,turn=-s.turn,end=-s.back;
    span(-s.board,end+.052,-1.295,1.295,p.floorY,p.ceilY+.29);
    for(const side of [-1,1]){
      const z=s.half*side;
      span(11.87,16.69,z-.057,z+.057,p.floorY,p.floorY+1.104);
    }
    const stair=LANDING3.segment(p,s,1);
    if(!stair)continue;
    const rise=stair.rise/2,mid=p.floorY+rise,step=s.run/s.count;
    span(turn,end-.055,-1.222,1.222,mid-.236,mid);
    for(const lane of [-1,1]){
      const z=lane*s.mid,center=(start+turn)/2;
      for(let i=0;i<s.count;i++){
        const a=start+i*step;
        const top=mid+lane*rise*(1-(i+(lane<0?1:0))/s.count);
        span(a-.007,a+step+.007,z-.597,z+.597,top-.214,top+.012);
      }
      // 斜栏杆按实际爬升倾斜，不在平台入口留下挡镜头的方柱。
      for(const edge of [-1,1])ContactMath.inclinedBox(p.slabs,p.slabs.length,
        {x:s.origin+s.axis*center,y:mid+lane*rise/2+.535,z:s.x+z+edge*.558},
        Math.hypot(s.run,rise),.866,.096,0,0,-lane*s.axis*Math.atan2(rise,s.run));
    }
  }
  const holes=p.level<3?[liftCut,...stairCuts].map(a=>{
    const x=a.map(q=>cx+q[0]),z=a.map(q=>cz+q[1]);
    return [Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)];
  }):[];
  const emit=(x,z,u,v)=>p.slabs.push(slabBox3(x,z,u,v,p.ceilY,p.ceilY+.29));
  for(let j=-26;j<36;j++){
    const z=j/4+.125,xs=[];
    for(const outline of p.level===1?[upper,voidRing]:[upper]){
      for(let k=0;k<outline.length;k++){
        const [x,a]=outline[k],[u,b]=outline[(k+1)%outline.length];
        if((a>z)!==(b>z))xs.push(cx+x+(u-x)*(z-a)/(b-a));
      }
    }
    xs.sort((a,b)=>a-b);
    for(let i=1;i<xs.length;i+=2)
      slabPanels3(xs[i-1],cz+z-.125,xs[i],cz+z+.125,holes,emit);
  }
}
