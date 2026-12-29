// 两条闸外通道共用站厅的灯光、材质、门牌和局部碰撞。按每条边的实际斜率
// 登记侧墙，梯井落地平台与通道的开口都取自 StationEntry。
function buildJinghuPassage(entry,env,localSpace){
  const {city,segment,panel}=env;
  const rows=StationEntry.branchRows(entry),hall=entry.accessLevels[0].y;
  const stadium=entry.branch==='stadium',side=entry.face;
  const {color}=StationEntry.jinghu[entry.branch];
  const decor=StationInterior.theme(entry);
  const {wall:stone,ink,base:slate}=decor,brass='#d99b5e',lit='#fff6da';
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
    panel(name,sub,at(-.062),-dx,-dz,width-.08,.613,way,lit,null,true);
    panel('↑  镜湖站  B04','中央线  ·  南湾大道',at(.062),dx,dz,width-.08,.613,'#1e5b90',lit,null,true);
  };
  // 里程牌只记到电梯前室。站厅、上楼和场馆内的路程不计入。
  let distance=0;
  for(let i=1;i<rows.length;i++)distance+=Math.hypot(rows[i].x-rows[i-1].x,rows[i].z-rows[i-1].z);
  entry.distance=distance;
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],len=Math.hypot(b.x-a.x,b.z-a.z);
    const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
    const pt=(d,v=0)=>({x:a.x+dx*d-dz*v,z:a.z+dz*d+dx*v});
    // 依墙线斜切一副板模，地面、吊顶共用。两段只在同一条边相接，
    // 不以等宽的矩形搭接，收口段和直角弯都不会出现重叠面。
    const geometry=new THREE.BoxGeometry(1,1,1),pos=geometry.attributes.position;
    const width=2*(Math.max(a.r,b.r)+.12);
    for(let j=0;j<pos.count;j++){
      const row=pos.getX(j)<0?a:b,p=row.at(Math.sign(pos.getZ(j))*(row.r+.12));
      const x=p.x-a.x,z=p.z-a.z;
      pos.setXYZ(j,(x*dx+z*dz)/len-.5,pos.getY(j),(z*dx-x*dz)/width);
    }
    geometry.computeVertexNormals();
    const form={name:entry.id+'-passage-'+i,geometry,padding:width*.5};
    segment(floor(a,-.133),floor(b,-.133),width,.26,'#cbc9bc',false,false,form);
    segment(floor(a,3.139),floor(b,3.139),width,.228,'#cec9b8',false,false,form);
    if(i===1){
      // 门套跨过站厅矮墙，后衬一直封到结构顶板。方向牌装在门梁前方。
      for(const sign of [-1,1]){
        const jamb=sign*(a.r+.104);
        beam(pt(-.22,jamb),pt(.32,jamb),1.99,.25,4.12,stone);
        beam(pt(-.23,jamb),pt(-.19,jamb),1.52,.23,3.04,ink);
        beam(pt(-.24,jamb),pt(-.23,jamb),1.50,.18,.15,color,true);
        const span=stadium&&sign>0?.65:1.82;
        beam(pt(.07,jamb),pt(.07,sign*(a.r+span)),2.59,.17,2.99,stone);
      }
      const edge=a.r+.24;
      beam(pt(0,-edge),pt(0,edge),3.54,.49,1.10,stone);
      beam(pt(-.09,-edge),pt(-.09,edge),2.98,.35,.13,ink);
      beam(pt(-.27,-edge),pt(-.27,edge),3.05,.028,.062,color,true);
      beam(pt(-.04,-a.r),pt(-.04,a.r),-.038,.23,.088,slate);
    }
    beam(a,b,.019,.148,.033,brass);
    for(const s of [-1,1]){
      const start=a.at(s*(a.r+.07));
      wall(start,b.at(s*(b.r+.07)));
      // 转弯的外角用实心压条收边，避免斜视时从两块侧板之间看见室外。
      if(i>1)env.post(start,hall-.03,hall+3.07,.175,slate);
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
  beam(local(2.67,lo),local(2.67,hi),-.137,2.82,.268,stone);
  beam(local(2.67,lo),local(2.67,hi),3.139,2.82,.228,stone);
  wall(local(4.07,lo),local(4.07,hi));
  const back=stadium?hi:lo;
  wall(local(1.36,back),local(4.07,back));
  for(const d of [1.48,4.07])env.post(local(d,stadium?lo:hi),hall-.04,hall+3.09,.19,slate);
  beam(local(2.8,stadium?lo:hi),local(2.8,stadium?2.23:0),.019,.152,.037,brass);
  for(const v of [0,2.23])beam(local(2.8,v),local(v?.77*side:1.4,v),.023,.15,.035,brass);
  lamp(beam(local(3.27,lo+.28),local(3.27,hi-.28),2.913,.16,.105,lit,true),hall,1.35);
  panel('↑  '+entry.label,'楼梯  ·  无障碍电梯',floor(local(2.78,back+(stadium?-.089:.089)),1.79),0,1,2.2,.64,way);
  panel('镜湖站  B04','中央线站厅  ↓',floor(local(3.98,1.36),1.66),1,0,2.53,.66,'#19538d');
}
