// 轨道实体在构建时登记实例。损毁只隐藏对应部件，新局恢复原矩阵。
function trackDisplay(restores,gapAt){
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
    // One shared broken concrete deck. It has a stone face, aggregate
    // edges and a tapered crack, as on the city's fallen floor plates.
    const skin=rubbleSkin();
    skin.slab({x:0,z:0,d:3.2,low:0,top:.68,rise:.41,solidShape:{c:1,s:0},
      id:'viaduct-deck',type:'stoneSlab',edges:[[-1.68,1.86,-1.6],[-2.14,2.24,-1.06],
        [-2.28,2.08,.35],[-2.17,1.82,1.29],[-1.44,1.91,1.6]]
        .map(([left,right,v])=>({left,right,v}))},ruinPalette({high:9,style:{facade:'metal'}}));
    const slab=batch(skin.geometry(),SURFACE3.apply(new THREE.MeshStandardMaterial({
      vertexColors:true,roughness:.88}),'stone',true),124);
    slab.name='track:broken-deck';slab.receiveShadow=slab.castShadow=true;
    assets={slab,chip:batch(FORM3.fracture(),env.body,368),tint:env.color,smoke:batch(rock,env.body,640),debris:batch(env.cube,env.body,1600),
      flash:batch(rock,env.luminous,320),scale:new THREE.Vector3(),matrix:new THREE.Matrix4(),
      rotX:new THREE.Matrix4(),rotZ:new THREE.Matrix4()};
  }
  function reset(){
    if(assets)for(const m of [assets.smoke,assets.debris,assets.flash,assets.slab,assets.chip])m.visible=false;
  }
  function render(data,clock,liveTrains,near,impacts){
    const {profile,spread,pathOffset}=RailSection;
    const {lanes,slides,fallingSpans,faults,stationRuins,viaductGaps,edgeBreaches,arcs,bursts}=data;
    const {scale,matrix,rotX,rotZ,tint,smoke,debris,flash,slab,chip}=assets;
    smoke.count=debris.count=flash.count=slab.count=chip.count=0;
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
      part(c.d>.21?chip:debris,c.x,c.y,c.z,c.w,c.h,c.d,c.c,c.yaw,c.roll,c.pitch);
    }
    // 坍塌车站 / 坍塌地铁口的立体废墟堆（倾斜顶板、碎混凝土块、焦黑尘基与扭曲钢筋）。
    for(const r of stationRuins){
      const ca=Math.cos(r.yaw),sa=-Math.sin(r.yaw);
      const put=(m,u,y,v,w,h,d,col,dyaw=0,spin=0,pitch=0)=>{
        part(m,r.x+u*ca-v*sa,r.y+y,r.z+u*sa+v*ca,w,h,d,col,r.yaw+dyaw,spin,pitch);
      };
      const cols=Math.max(2,Math.min(8,Math.round(r.w/4.76)));
      const close=(r.x-rat.x/TILE)**2+(r.z-rat.y/TILE)**2<49**2;
      const seed=CityMath.mulberry32(Math.floor(r.x*31+r.z*13));
      for(let i=0;i<cols;i++){
        const k=seed(),s=i%2?1:-1,u=((i+.61-k*.29)/cols-.5)*r.w*.89;
        const v=r.d*(seed()*.217+.023)*s;
        // smoke is a radius-one icosahedron, unlike the unit-width beam.
        // Separate dust patches let the paving and road marks show through.
        const w=Math.min(1.12,r.w/cols/4.2);
        put(smoke,u,.021,v,2.35*w,.021,1.89*w,i%2?'#615954':'#71655a',k*.82);
        put(slab,u,.023,v,w,.83+.74*k,.91*w,i%2?'#ffebce':'#e1ebeb',s*(.23+k*.61));
        put(slab,u-.51,.025,-v*.56,w*.77,.68+k*.39,.52*w,'#a7b6c2',s*1.73);
        for(let j=0;j<7;j++){
          const a=seed()*5.32,d=.31+.65*seed(),h=.08+seed()*.22;
          put(smoke,u+Math.cos(a)*2.3*w,h*.47,v+Math.sin(a)*1.46*w,
            d*.67,h,d*.5,j%3?'#a69b87':'#676762',a,.12);
        }
        if(!close)continue;
        // Crushed awning rails and a partly buried stripe of enamel cladding.
        const tip=u-.39,lip=-.56*v;
        put(debris,tip,.35,lip,3.17*w,.146,.206,'#394957',0,s*.17);
        put(debris,tip,.438,lip,3.19*w,.031,.234,'#ac9575',0,s*.17);
        for(let j=0;j<4;j++){
          put(debris,u+(j-1.5)*.32,.41+.05*j,v-.91*w,.042,.041,1.5*w,
            j%2?'#594c40':'#765a4b',s*.23,-.2,.14+seed()*.49);
        }
      }
    }
    // 断桥两端的箱梁残茬、外露扭曲钢筋与下垂断轨。
    // 按实例中心移除的整段钢轨与箱梁，其可见断面在最外侧保留轨段的端点。
    const cutEdge=(line,s,side)=>{
      const step=line.drawEnd/Math.ceil(line.drawEnd/1.25);
      return (side<0?Math.ceil(s/step-.5):Math.floor(s/step+.5))*step;
    };
    function bentRail(line,s,end,lane){
      const off=(1.36+spread(line,s))*lane;
      for(const m of lanes){
        const p=line.at(s,off+m*profile.halfGauge),a=Math.atan2(-p.dz,p.dx);
        const dir=m*lane===1?.137:-.16;
        const along=-end*.33;
        part(debris,p.x+p.dx*along,p.y+.078,p.z+p.dz*along,.82,.112,.088,'#5d5752',a,-end*dir);
        part(debris,p.x+p.dx*along,p.y+.13,p.z+p.dz*along,.81,.034,.119,'#c4baa4',a,-end*dir);
      }
    }
    for(const g of viaductGaps){
      if(!near(g.p))continue;
      for(const [endSign,endS] of [[-1,g.lo],[1,g.hi]]){
        // 连锁坍塌会吞掉旧断面。只有外侧还留着箱梁时才画断茬、焦痕和钢筋。
        if(gapAt(g.line,endS+endSign*.35))continue;
        const d=cutEdge(g.line,endS,endSign),ep=g.line.at(d),yaw=Math.atan2(-ep.dz,ep.dx);
        const offset=spread(g.line,d);
        const finish=(m,u,h,v,w,height,depth,c,spin=0)=>
          part(m,ep.x+ep.dx*u-ep.dz*v,ep.y+h,ep.z+ep.dz*u+ep.dx*v,w,height,depth,c,yaw,spin);
        finish(debris,endSign*.019,-.495,0,.116,.59,5.67+2*offset,'#42474b');
        const half=2.84+offset,random=CityMath.mulberry32(Math.floor(d*29+endSign));
        // 断茬复用倒塌楼板的剖面。沿断宽错开上下层、露筋和箱梁孔位。
        for(let v=-half;v<half-.03;){
          const size=Math.min(half-v,.45+random()*1.15),mid=v+size*.5;
          const web=Math.abs(Math.abs(mid)-1.94-offset)<size*.51;
          const up=.18+random()*.17,down=.112+random()*.118;
          finish(slab,-endSign*.046,-.106-up,mid,.067+random()*.103,up/.68,size/3.2,
            random()<.5?'#c8bdb1':'#e5dbcc',endSign*(.153-random()*.32));
          finish(slab,-endSign*.03,-.79,mid,.081+random()*.086,down/.68,size/3.2,
            '#aaa7a3',endSign*(random()*.42-.19));
          if(web)finish(chip,-endSign*.071,-.589,mid,.383,.65,.218,'#7c7a72',-endSign*.18);
          const len=.41+random()*.57,h=-.373-random()*.218;
          finish(debris,-endSign*(len*.5-.042),h,mid-.101,len,.028,.031,'#594134',endSign*.12);
          finish(debris,-endSign*(len+.061),h-.061*len-.085,mid-.101,.31,.028,.031,'#76503c',endSign*.61);
          v+=size;
        }
        for(const lane of lanes)bentRail(g.line,d,endSign,lane);
      }
    }
    // 被列车撞碎的高架防撞胸墙锯齿状豁口残茬。
    for(const b of edgeBreaches){
      for(const endS of [b.lo,b.hi]){
        const d=cutEdge(b.line,endS,endS===b.lo?-1:1);
        if(gapAt(b.line,d))continue;
        const ep=b.line.at(d,(2.84+spread(b.line,d))*b.side),yaw=Math.atan2(-ep.dz,ep.dx);
        part(chip,ep.x,ep.y+.025,ep.z,.36,.32,.21,'#7d8789',yaw,.22*b.side);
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
        const end=f.d+(k===1?f.cutAhead:-f.cutBack);
        const d=cutEdge(f.line,end,k);
        if(gapAt(f.line,d))continue;
        const q=f.line.at(d,(1.36+spread(f.line,d))*f.lane);
        bentRail(f.line,d,k,f.lane);
        for(const m of lanes)part(chip,q.x-.72*m*q.dz,q.y-.022,q.z+.72*m*q.dx,
          .26,.161,.93,'#786355',a+k*.32,-k*.19);
        part(flash,q.x,q.y+.132,q.z,.096,.076,.094,Math.sin(clock*11)>0?'#ff803a':'#e4bc53');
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
    for(const m of [smoke,debris,flash,slab,chip]){
      m.visible=m.count>0;if(!m.visible)continue;
      m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
    }
  }
  return {hideItem,build,render,reset};
}
