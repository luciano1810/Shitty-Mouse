// 本地刚体索引的筛选范围与宿主数据协议。物体飞起后仍属于原基底。
const RigidBodies=(()=>{
  // Project cargo's three body axes into the same 2D contact space the
  // characters use. Tipped drums lie low, and the cart turns with its handle.
  function footprint(o,base){
    const [x,y,z,w]=o.rotation,[width,height,depth]=o.size;
    const a=width*.5,b=height*.5,d=depth*.5;
    const ux=a*(1-2*(y*y+z*z)),uy=a*2*(x*y+z*w),uz=a*2*(x*z-y*w);
    const vx=b*2*(x*y-z*w),vy=b*(1-2*(x*x+z*z)),vz=b*2*(y*z+x*w);
    const wx=d*2*(x*z+y*w),wy=d*2*(y*z-x*w),wz=d*(1-2*(x*x+y*y));
    const disc=o.kind==='drum'&&Math.abs(vy)>.98*b;
    const u=ux*ux+uz*uz,v=vx*vx+vz*vz,t=wx*wx+wz*wz;
    const norm=Math.sqrt(Math.max(u,v,t));
    const c=(u>=v&&u>=t?ux:v>=t?vx:wx)/norm,s=-(u>=v&&u>=t?uz:v>=t?vz:wz)/norm;
    const hw=disc?a:Math.abs(ux*c-uz*s)+Math.abs(vx*c-vz*s)+Math.abs(wx*c-wz*s);
    const hd=disc?a:Math.abs(ux*s+uz*c)+Math.abs(vx*s+vz*c)+Math.abs(wx*s+wz*c);
    const h=Math.abs(uy)+Math.abs(vy)+Math.abs(wy),mid=o.y-base;
    const rx=disc?a:Math.abs(hw*c)+Math.abs(hd*s),rz=disc?a:Math.abs(hw*s)+Math.abs(hd*c);
    return {kinetic:true,owner:o,x:o.x,z:o.z,hw,hd,low:mid-h,high:mid+h,c,s,disc,rx,rz};
  }
  function propMass(it){
    return clamp(it.half.x*it.half.y*it.half.z*28,.2,7.5);
  }

  function dynamicBodies(scope,x,z,base,stock,launched,fracture,detach,touch){
    const dynamic=[];
    for(const o of stock||[]){
      if(o.broken||fracture(o))continue;
      const distance=Math.hypot(o.x-x,o.z-z);
      if(distance>(o.awake?16:12)||Math.abs(o.base-base)>1.25)continue;
      // 坍塌后可能一直没有进入本地求解范围。第一次交给 Jolt 时扣除已过去的下落时间。
      if(o.dropAt!=null){
        const t=G.t-o.dropAt,low=footprint(o,o.base).low;
        const dy=(o.velocity[1]-.5*IMPACT_GRAVITY*t)*t;
        o.y+=Math.max(-low,dy);
        o.velocity[1]=dy<=-low?0:o.velocity[1]-IMPACT_GRAVITY*t;
        o.dropAt=null;
      }
      const [w,ht,d]=o.size;
      dynamic.push([o.id,o.kind,o.x,o.y,o.z,w,ht,d,o.mass,...o.rotation,...o.velocity,...o.spin,!!o.poured]);
      touch(o,distance);
    }
    for(const [id,it] of launched){
      if(it.dead){detach(it);continue;}
      if(it.joltScope!==scope||Math.hypot(it.x-x,it.z-z)>15||Math.abs(it.baseY-base)>1.25){
        detach(it);it.landed=false;continue;
      }
      const half=it.half;
      dynamic.push([id,'prop',it.x,it.y,it.z,half.x*2,half.y*2,half.z*2,propMass(it),
        it.q.x,it.q.y,it.q.z,it.q.w,it.vx,it.vy,it.vz,it.wx,it.wy,it.wz]);
    }
    return dynamic;
  }
  function predict(anchor,dynamic,x,z,base,time){
    const changed=!anchor||anchor.movers.length!==dynamic.length||
      dynamic.some((d,i)=>{
        const m=anchor.movers[i];
        return d[0]!==m[4]||Math.hypot(m[0]-d[2],m[1]-d[4])>1.52;
      });
    if(!changed&&Math.hypot(x-anchor.x,z-anchor.z)<=1.42&&Math.abs(base-anchor.y)<=.16&&
       time-anchor.time<=.48)return null;
    let radius=6.4;
    const movers=dynamic.map(a=>{
      const nx=a[2]+a[13]*.38,nz=a[4]+a[15]*.38;
      radius=Math.max(radius,Math.hypot(a[2]-x,a[4]-z)+3.2,Math.hypot(nx-x,nz-z)+1.5);
      return [a[2],a[4],nx,nz,a[0]];
    });
    return {x,z,y:base,movers,time,radius:Math.min(16,radius)};
  }
  function receive(frames,objects,launched,spill){
    for(const a of frames){
      const id=a[0],o=objects.get(id),it=launched.get(id);
      if(o){
        [o.x,o.y,o.z]=a.slice(1,4);o.rotation=a.slice(4,8);o.velocity=a.slice(8,11);o.spin=a.slice(11,14);o.awake=!a[14];
        if(o.kind==='bucket'&&1-2*(a[4]*a[4]+a[6]*a[6])<.47)spill(o);
      }else if(it&&!it.dead){
        it.x=a[1];it.y=a[2];it.z=a[3];it.q.set(a[4],a[5],a[6],a[7]);
        it.vx=a[8];it.vy=a[9];it.vz=a[10];
        it.wx=a[11];it.wy=a[12];it.wz=a[13];
        it.landed=!!a[14];if(it.o?.thrown)it.o.thrown.landed=it.landed;
      }
    }
  }
  return {footprint,propMass,dynamicBodies,predict,receive};
})();
