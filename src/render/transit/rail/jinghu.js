// 两条闸外通道共用站厅的灯光、材质、门牌和局部碰撞。按每条边的实际斜率
// 登记侧墙，梯井落地平台与通道的开口都取自 StationEntry。
function buildJinghuPassage(entry,env,localSpace){
  const {city,segment,panel}=env;
  const rows=StationEntry.branchRows(entry),hall=entry.accessLevels[0].y;
  const stadium=entry.branch==='stadium',side=entry.face;
  const {color}=StationEntry.jinghu[entry.branch];
  const stone='#e1dbcb',brass='#d99b5e',ink='#153841',lit='#fff6da',slate='#385560';
  const way=stadium?'#854520':'#15544e';
  const space=entry.space=localSpace(),lamp=env.stationLights(env.root,null,entry);
  const floor=(p,h)=>({x:p.x,y:hall+h,z:p.z});
  const beam=(p,q,h,w,t,c,lit=false)=>segment(floor(p,h),floor(q,h),w,t,c,lit);
  const wall=(p,q)=>{
    const dx=q.x-p.x,dz=q.z-p.z,L=Math.hypot(dx,dz);
    space.box((p.x+q.x)*.5,(p.z+q.z)*.5,L+.025,.14,0,3.13,false,null,-Math.atan2(dz,dx));
    beam(p,q,1.52,.14,3.15,stone);
    beam(p,q,.29,.153,.58,slate);
    beam(p,q,.63,.16,.09,color,true);
    beam(p,q,1.53,.151,.16,color);
    beam(p,q,2.95,.178,.16,ink);
    const n=Math.ceil(L/3.6);
    for(let i=1;i<n;i++){
      const a={x:p.x+dx*i/n,z:p.z+dz*i/n};
      beam(a,{x:a.x+dx*.042/L,z:a.z+dz*.042/L},1.74,.155,2.17,'#9b9e91');
    }
  };
  const arrow=(pt,u,w,dir)=>{
    for(const k of [-1,1])beam(pt(u-.29*dir,w+.17*k),pt(u+.14*dir,w),.032,.066,.021,lit,true);
  };
  const guide=(p,dx,dz,name,sub,width)=>{
    const at=h=>floor({x:p.x+h*dx,z:p.z+h*dz},2.51);
    const left={x:p.x-dz*width/2,z:p.z+dx*width/2},right={x:p.x+dz*width/2,z:p.z-dx*width/2};
    beam(left,right,2.51,.11,.68,ink);
    for(const end of [left,right])segment(floor(end,2.83),floor(end,3.05),.064,.064,ink);
    panel(name,sub,at(-.062),-dx,-dz,width-.08,.613,way);
    panel('↑  镜湖站  B04','中央线  ·  南湾大道',at(.062),dx,dz,width-.08,.613,'#1e5b90');
  };
  // 里程牌只记到电梯前室。站厅、上楼和场馆内的路程不计入。
  let distance=0;
  for(let i=1;i<rows.length;i++)distance+=Math.hypot(rows[i].x-rows[i-1].x,rows[i].z-rows[i-1].z);
  entry.distance=distance;
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],len=Math.hypot(b.x-a.x,b.z-a.z);
    const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
    const pt=(d,v=0)=>({x:a.x+dx*d-dz*v,z:a.z+dz*d+dx*v});
    const cover=q=>q.r*Math.abs(dx*q.nx+dz*q.nz)+.026;
    const pad=Math.max(a.r,b.r)+.13;
    const start=pt(-cover(a)),end=pt(len+cover(b));
    // 接缝延至外角。装饰带和实际墙身均收至夹角平分线，转弯处不横生短墙。
    beam(start,end,-.133,pad*2,.26,'#cbc9bc');
    beam(start,end,3.139,pad*2,.228,'#cec9b8');
    beam(a,b,.019,.148,.033,brass);
    for(const s of [-1,1]){
      wall(a.at(s*(a.r+.07)),b.at(s*(b.r+.07)));
      beam(a.at(s*(a.r-.21)),b.at(s*(b.r-.21)),.011,.152,.024,color,true);
    }
    const bars=Math.ceil(len/4.9);
    for(let j=0;j<bars;j++){
      const u=len*(j+.5)/bars;
      const span=Math.min(1.46,len/bars*.36);
      lamp(beam(pt(u-span),pt(u+span),2.975,.35,.078,lit,true),hall,1.49);
      for(const sign of [-1,1])arrow(pt,u,sign*.63,sign);
    }
    if(len>14){
      const count=Math.ceil(len/26);
      for(let j=0;j<count;j++){
        const d=len*(j+.5)/count;
        guide(pt(d),dx,dz,'↑  '+entry.label,'前室约 '+Math.round(distance-d)+' 米',2.64);
      }
    }
    distance-=len;
  }

  const local=(a,b)=>city.entryPoint(entry,a*side,b);
  const lo=-1.41,hi=StationEntry.bottom;
  beam(local(2.68,lo),local(2.68,hi),-.137,2.74,.268,stone);
  beam(local(2.68,lo),local(2.68,hi),3.139,2.74,.228,stone);
  wall(local(4.07,lo),local(4.07,hi));
  const back=stadium?hi:lo;
  wall(local(1.42,back),local(4.07,back));
  beam(local(2.8,stadium?lo:hi),local(2.8,stadium?2.23:0),.019,.152,.037,brass);
  for(const v of [0,2.23])beam(local(2.8,v),local(v?-.77*side:1.4,v),.021,.15,.033,brass);
  lamp(beam(local(3.27,lo+.28),local(3.27,hi-.28),2.913,.16,.105,lit,true),hall,1.35);
  panel('↑  '+entry.label,'楼梯  ·  无障碍电梯',floor(local(2.78,back+(stadium?-.089:.089)),1.79),0,1,2.2,.64,way);
  panel('镜湖站  B04','中央线站厅  ↓',floor(local(3.98,1.36),1.66),1,0,2.53,.66,'#19538d');
}
