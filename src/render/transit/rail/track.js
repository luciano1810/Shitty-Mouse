// 轨道实体在构建时登记实例。损毁只隐藏对应部件，新局恢复原矩阵。
function trackDisplay(restores){
  let assets;
  function hideItem(item){
    if(!item?.mesh||item._hiddenTrack)return false;
    item._hiddenTrack=true;
    const m=new THREE.Matrix4();
    m.makeScale(0,0,0);
    item.mesh.setMatrixAt(item.index,m);
    item.mesh.instanceMatrix.needsUpdate=true;
    restores.push(()=>{
      item._hiddenTrack=false;
      const orig=new THREE.Matrix4().fromArray(item.m);
      item.mesh.setMatrixAt(item.index,orig);
      item.mesh.instanceMatrix.needsUpdate=true;
    });
    return true;
  }
  function build(env){
    const batch=(shape,mat,n)=>{
      const mesh=new THREE.InstancedMesh(shape,mat,n);
      mesh.name='track:effects';mesh.visible=false;mesh.frustumCulled=false;mesh.count=0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);env.root.add(mesh);
      return mesh;
    };
    const rock=new THREE.IcosahedronGeometry(1,0);
    assets={tint:env.color,smoke:batch(rock,env.body,640),debris:batch(env.cube,env.body,1600),
      flash:batch(rock,env.luminous,320),scale:new THREE.Vector3(),matrix:new THREE.Matrix4(),
      rotX:new THREE.Matrix4(),rotZ:new THREE.Matrix4()};
  }
  function reset(){
    if(assets)for(const m of [assets.smoke,assets.debris,assets.flash])m.visible=false;
  }
  function render(data,clock,liveTrains,near,impacts){
    const {profile,spread,pathOffset}=RailSection;
    const {lanes,slides,fallingSpans,faults,stationRuins,viaductGaps,edgeBreaches,arcs,bursts}=data;
    const {scale,matrix,rotX,rotZ,tint,smoke,debris,flash}=assets;
    smoke.count=debris.count=flash.count=0;
    const part=(m,x,y,z,w,h,d,c,yaw=0,spin=0,pitch=0)=>{
      if(m.count>=m.instanceMatrix.count || Math.abs(x-rat.x/TILE)>88 || Math.abs(z-rat.y/TILE)>88)return;
      matrix.makeRotationY(yaw);
      if(pitch)matrix.multiply(rotX.makeRotationX(pitch));
      if(spin)matrix.multiply(rotZ.makeRotationZ(spin));
      matrix.scale(scale.set(w,h,d));matrix.setPosition(x,y,z);
      m.setMatrixAt(m.count,matrix);m.setColorAt(m.count++,tint(c));
    };
    // 打滑或冲向断桥紧急制动时产生轮下飞溅、白烟和擦轨火星。
    for(const a of slides){
      const t=a.train,u=(clock-a.start)/a.duration;
      const p=t.line.at(t.s+a.axle.offset,pathOffset(t,t.s+a.axle.offset));
      if(!near(p))continue;
      const yaw=Math.atan2(-p.dz,p.dx),v=Math.max(.12,Math.sin(Math.PI*u));
      for(let j=0;j<16;j++){
        const k=(u*3.8+j*.618)%1,side=j%2?1:-1;
        const r=side*(profile.halfGauge+.44*k),d=-a.dir*k*(1.1+.075*a.speed);
        const x=p.x+d*p.dx-r*p.dz,z=p.z+d*p.dz+r*p.dx;
        const y=p.y+profile.railTop+.042+(.18+.035*(j%4))*Math.sin(Math.PI*k);
        if(j%4===0)part(smoke,x,y,z,.2*v,.14*v,.156*v,'#a69d8d',yaw);
        else if(u<.25)part(debris,x,y,z,.072,.061,.066,'#866032',yaw,k*4);
        else part(flash,x,y,z,(.052+.13*v)*(1-k),.015,.017,j%3?'#ffb445':'#fff2ac',yaw,k*.51);
      }
    }
    for(const t of liveTrains)if(t.approachingGap&&!t.disabled){
      const p=t.line.at(t.s,pathOffset(t,t.s));
      const yaw=Math.atan2(-p.dz,p.dx);
      for(let j=0;j<12;j++){
        const k=(clock*4.2+j*.37)%1,side=j%2?1:-1;
        const r=side*profile.halfGauge,d=-t.dir*k*2.6;
        part(j%3?flash:smoke,p.x+d*p.dx-r*p.dz,p.y+.18+.14*Math.sin(Math.PI*k),p.z+d*p.dz+r*p.dx,
          j%3?.16:.24,j%3?.022:.16,j%3?.024:.18,j%3?'#ffbe4f':'#b5aba0',yaw);
      }
    }
    // 坠落中及落地的混凝土箱梁、纵梁与胸墙断块。
    for(const c of fallingSpans){
      if(c.age<=c.delay)continue;
      part(debris,c.x,c.y,c.z,c.w,c.h,c.d,c.c,c.yaw,c.roll,c.pitch);
    }
    // 坍塌车站 / 坍塌地铁口的立体废墟堆（倾斜顶板、碎混凝土块、焦黑尘基与扭曲钢筋）。
    for(const r of stationRuins){
      const ca=Math.cos(r.yaw),sa=-Math.sin(r.yaw);
      const put=(m,u,y,v,w,h,d,col,dyaw=0,spin=0,pitch=0)=>{
        part(m,r.x+u*ca-v*sa,r.y+y,r.z+u*sa+v*ca,w,h,d,col,r.yaw+dyaw,spin,pitch);
      };
      put(smoke,0,.06,0,r.w*.92,.14,r.d*.88,'#312c29');
      const cols=Math.max(2,Math.min(6,Math.round(r.w/5.5)));
      for(let i=0;i<cols;i++){
        const u=((i+.5)/cols-.5)*r.w*.78;
        const v=(i%2?1:-1)*r.d*.22;
        put(debris,u,.52+(i%3)*.22,v,Math.min(5.2,r.w/cols*1.05),.42,Math.min(5.8,r.d*.52),
          i%3===0?'#6e7478':i%2?'#988e80':'#4b4844',(i%2?.18:-.22),(i%2?.26:-.31),(i%3-.9)*.18);
        put(debris,u+1.1,.95,-v*.7,.14,1.65,.14,'#383e45',.3*i,.52*(i%2?1:-1),.34);
      }
    }
    // 断桥两端的箱梁残茬、外露扭曲钢筋与下垂断轨。
    for(const g of viaductGaps){
      for(const [endSign,endS] of [[-1,g.lo],[1,g.hi]]){
        const ep=g.line.at(endS),yaw=Math.atan2(-ep.dz,ep.dx);
        part(debris,ep.x-endSign*.22*ep.dx,ep.y-.46,ep.z-endSign*.22*ep.dz,.48,.68,5.68,'#6a767c',yaw);
        part(smoke,ep.x+endSign*.35*ep.dx,ep.y-.18,ep.z+endSign*.35*ep.dz,.95,.32,4.6,'#2d2825',yaw);
        for(let k=-2;k<=2;k++){
          const off=k*1.12,bx=ep.x+endSign*.38*ep.dx-off*ep.dz,bz=ep.z+endSign*.38*ep.dz+off*ep.dx;
          part(debris,bx,ep.y-.38+(k%2)*.12,bz,.82,.042,.042,'#363d42',yaw,-endSign*.28);
        }
      }
    }
    // 被列车撞碎的高架防撞胸墙锯齿状豁口残茬。
    for(const b of edgeBreaches){
      for(const endS of [b.lo,b.hi]){
        const ep=b.line.at(endS,2.84*b.side),yaw=Math.atan2(-ep.dz,ep.dx);
        part(debris,ep.x,ep.y+.05,ep.z,.36,.32,.21,'#7d8789',yaw,.22*b.side);
        part(debris,ep.x,ep.y+.18,ep.z,.52,.032,.032,'#383f45',yaw,-.31*b.side);
      }
    }
    // 接触网断线电弧爆闪。
    for(let i=arcs.length-1;i>=0;i--){
      const a=arcs[i];
      if(clock>a.until){arcs.splice(i,1);continue;}
      if(Math.sin(clock*31+a.phase*3)>.15){
        part(flash,a.x,a.y,a.z,.24,.24,.24,Math.sin(clock*47)>0?'#a8ecff':'#ffd478',clock*5);
      }
    }
    for(const f of faults){
      if(f.station||f.viaduct)continue;
      const p=f.p,a=Math.atan2(-p.dz,p.dx);
      part(smoke,p.x,p.y-.06,p.z,3.42,.18,1.25,'#332922',a);
      for(const k of lanes){
        const d=f.d+3*k,q=f.line.at(d,(1.36+spread(f.line,d))*f.lane);
        for(const m of lanes)part(debris,q.x-.62*m*p.dz,q.y+.13,q.z+.62*m*p.dx,
          1.23,.16,.083,'#645e59',a,-k*.36);
        part(flash,q.x,q.y+.39,q.z,.11,.135,.11,Math.sin(clock*11)>0?'#ff803a':'#e4bc53');
      }
    }
    impacts(part,smoke,debris,flash);
    for(let i=bursts.length-1;i>=0;i--){
      const {p,start,train}=bursts[i],t=clock-start;
      if(t>2.1){bursts.splice(i,1);continue;}
      const r=(train?2.85:1.59)*Math.sin(Math.min(1,t*1.32+.06)*Math.PI);
      if(r>.01)part(flash,p.x,p.y+.44,p.z,r,r*1.43,r,'#fff3a6');
      for(let j=0;j<34;j++){
        const a=2.399*j,v=1.65+(j%6)*.83,k=t*v;
        const x=p.x+Math.cos(a)*k,z=p.z+Math.sin(a)*k;
        const y=p.y+.24+(2.23+j%8)*t-6.8*t*t;
        if(y<p.y-.6)continue;
        part(j%4?flash:debris,x,y,z,.093,.15,.105,j%4?'#ff8a29':'#534842',a,t*j);
      }
    }
    for(const m of [smoke,debris,flash]){
      m.visible=m.count>0;if(!m.visible)continue;
      m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
    }
  }
  return {hideItem,build,render,reset};
}
