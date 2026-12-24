// 路面沉降、桥面缺口和桥板的运动状态。高度和断口查询均使用实际标高。
const RoadCuts=(()=>{
  let revision=0;
  const sites=[],capacity=32;
  const clamp01=x=>Math.min(1,Math.max(0,x));
  function smooth(x){
    x=clamp01(x);return x*x*(3-2*x);
  }
  function noise(i,j){
    const f=Math.sin(i*34.57+j*17.71)*43758.5453;
    return f-Math.floor(f);
  }
  // Same fractured outline as the road and ocean cutout in surface.txt.
  function distance(s,x,z){
    const u=(x-s.x)/s.r,v=(z-s.z)/s.r;
    return Math.hypot(u,v)+.093*Math.sin(6*u+3*v+s.dx)+.066*Math.sin(11*v-5*u+s.dz)
      +.035*Math.sin(22*u+19*v+s.dx);
  }
  function profile(s,d){
    // A shallow, uneven bed of fines, then the steeper exposed road base.
    const q=d/s.front;
    return s.y-s.depth*s.sink*(1-.18*smooth((q-.26)/.48)-.82*smooth((q-.56)/.43));
  }
  function craterDistance(s,x,z){
    if(s.bridge||Math.abs(x-s.x)>1.2*s.r||Math.abs(z-s.z)>1.2*s.r)return Infinity;
    return distance(s,x,z);
  }
  // 车身坐标可能已经随地面沉到坑底。按同一条不规则坑沿和本层高度区间判断。
  function craterAt(x,z,y){
    for(const s of sites){
      if(s.bridge||y>s.y+.4||y<s.y-s.depth-.4)continue;
      if(craterDistance(s,x,z)<s.front)return s;
    }
    return null;
  }
  function near(x,z,pad){
    for(const s of sites)if(!s.bridge&&Math.abs(x-s.x)<1.2*s.r+pad&&Math.abs(z-s.z)<1.2*s.r+pad)return true;
    return false;
  }
  function height(x,z,y){
    if(y==null)return y;
    let h=y;
    for(const s of sites){
      if(Math.abs(y-s.y)>.4)continue;
      const d=craterDistance(s,x,z);
      if(d<s.front)h=Math.min(h,profile(s,d));
    }
    return h;
  }
  function inside(s,x,z){
    const u=x-s.x,v=z-s.z;
    return Math.abs(u*s.dx+v*s.dz)<s.r&&Math.abs(v*s.dx-u*s.dz)<s.half;
  }
  function gap(x,z,y){
    for(const s of sites)if(s.bridge&&Math.abs(y-s.y)<1.9){
      if(inside(s,x,z))return s;
    }
    return null;
  }
  function insert(s){
    revision++;
    sites.push(s);
    return sites.length>capacity?sites.shift():null;
  }
  function crater(x,y,z,r,depth){
    return {x,y,z,dx:noise(x,z)*6.28,dz:noise(z,x)*6.28,r,depth,age:0,front:.2,sink:.04};
  }
  function settle(dt){
    let changed=false;
    if(dt>0)for(const s of sites)if(!s.bridge&&s.age<.52){
      s.age=Math.min(.52,s.age+dt);
      // Fast excavation under the expanding fireball, slower settling behind it.
      s.front=1-.8*(1-clamp01(s.age/.34))**3;
      s.sink=.04+.96*smooth(s.age/.52);
      changed=true;
    }
    if(changed)revision++;
    return changed;
  }
  function slabs(s,fromRat){
    const {dx,dz,y}=s,parts=[];
    for(let i=0;i<9;i++){
      const col=i%3,row=Math.floor(i/3);
      const beam=row===1;
      const u=(col-1)*s.r*.62,v=(row-1)*s.half*.56;
      const sx=s.r*(beam?.72:.58+.08*(i%2)),sy=beam?.38:.48,sz=s.half*(beam?.32:.62);
      const wx=s.x+u*dx-v*dz,wz=s.z+u*dz+v*dx,wy=y-(beam?.58:.27);
      parts.push({x:wx,y:wy,z:wz,yaw:-Math.atan2(dz,dx),tilt:0,pitch:0,row,sx,sz,
        t:-.055*(i%4),vy:-.45-.35*(i%3),
        vx:(u*.24+(noise(i,wx)-.5)*1.4)*dx-(v*.22)*dz,
        vz:(u*.24+(noise(i,wz)-.5)*1.4)*dz+(v*.22)*dx,
        spin:(i%2?1:-1)*(.62+.17*i),pitchSpin:(.42+.11*(i%4))*(col-1||.6),
        thick:sy,fromRat,primary:i===4,spanR:s.r,landed:false,settle:0});
    }
    return parts;
  }
  function advance(f,dt,isSea,ground,land){
    f.t+=dt;
    if(f.t<=0)return true;
    if(f.landed){
      if(f.sea){
        f.y-=dt*2.8;
        return f.y>=-3.5;
      }
      f.settle-=dt;
      if(f.settle<.65)f.y-=dt*.55;
      return f.settle>0;
    }
    f.vy-=12.4*dt;
    f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;
    f.tilt+=dt*f.spin;f.pitch+=dt*f.pitchSpin;
    const sea=isSea(f.x,f.z),y=sea?-.12:ground(f.x,f.z);
    if(f.y<=y+f.thick*.36&&f.vy<0){
      f.landed=true;
      f.sea=sea;
      if(!sea){
        f.y=y+f.thick*.36+.04;
        f.vy=0;f.vx*=.22;f.vz*=.22;f.settle=4.8;
      }
      land(f,y);
      return true;
    }
    return f.y>=-4&&f.t<=3.6;
  }
  function reset(){sites.length=0;revision++;}
  return {sites,near,reset,get revision(){return revision;},capacity,insert,crater,craterAt,height,gap,inside,settle,slabs,advance,distance,profile,smooth,noise};
})();
