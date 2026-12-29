// 路面沉降、桥面缺口和桥板的运动状态。高度和断口查询均使用实际标高。
const RoadCuts=(()=>{
  // Curbs and route closures only use the footprint. Ground height also changes
  // during the final settling phase, after the footprint has stopped growing.
  let revision=0,edgeRevision=0;
  const sites=[],bridges=[];
  // Only front and sink move. Keep a conservative broad phase for the common
  // case of sampling intact ground well away from all the craters.
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  function outside(x,z,pad=0){
    return x<minX-pad||x>maxX+pad||z<minZ-pad||z>maxZ+pad;
  }
  const {clamp01,smooth01:smooth}=CityMath;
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
    if(outside(x,z))return null;
    for(const s of sites){
      if(s.bridge||y>s.y+.4||y<s.y-s.depth-.4)continue;
      if(craterDistance(s,x,z)<s.front)return s;
    }
    return null;
  }
  function near(x,z,pad){
    if(outside(x,z,pad))return false;
    for(const s of sites)if(!s.bridge&&Math.abs(x-s.x)<1.2*s.r+pad&&Math.abs(z-s.z)<1.2*s.r+pad)return true;
    return false;
  }
  function height(x,z,y){
    if(y==null||outside(x,z))return y;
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
    for(const s of bridges)if(Math.abs(y-s.y)<1.9){
      if(inside(s,x,z))return s;
    }
    return null;
  }
  function crossing(b){
    let low=true,high=true;
    for(const s of bridges){
      const d=b.along(s.x,s.z);
      if(d<=0||d>=b.length)continue;
      const p=b.point(d);
      if(!inside(s,p.x,p.z))continue;
      if(Math.abs(s.y-b.height(d))<1.9)low=false;
      if(Math.abs(s.y-b.roadY(d))<1.9)high=false;
      if(!low&&!high)return null;
    }
    return {bridge:b,upper:!low};
  }
  function insert(s){
    revision++;edgeRevision++;
    sites.push(s);
    if(s.bridge)bridges.push(s);
    else{
      const r=1.2*s.r+.01;
      minX=Math.min(minX,s.x-r);maxX=Math.max(maxX,s.x+r);
      minZ=Math.min(minZ,s.z-r);maxZ=Math.max(maxZ,s.z+r);
    }
  }
  function crater(x,y,z,r,depth){
    return {x,y,z,dx:noise(x,z)*6.28,dz:noise(z,x)*6.28,r,depth,age:0,front:.2,sink:.04};
  }
  function settle(dt){
    let changed=false;
    if(dt>0)for(const s of sites)if(!s.bridge&&s.age<.52){
      s.age=Math.min(.52,s.age+dt);
      // Fast excavation under the expanding fireball, slower settling behind it.
      const front=1-.8*(1-clamp01(s.age/.34))**3;
      if(front!==s.front)edgeRevision++;
      s.front=front;
      s.sink=.04+.96*smooth(s.age/.52);
      changed=true;
    }
    if(changed)revision++;
    return changed;
  }
  // 爆炸、断索、塌塔从同一桥梁里程取两层桥面的位置、方向和高度。
  function bridgeCut(b,along,upper,r,fromRat){
    const {x,z}=b.point(along);
    return {x,z,y:upper?b.roadY(along):b.height(along),dx:b.dx,dz:b.dz,half:b.half+.35,r,fromRat,
      seaBridge:b,upperSea:upper,bridgeAlong:along};
  }
  function slabs(s,fromRat){
    const {dx,dz,y}=s,parts=[];
    for(let i=0;i<9;i++){
      const col=i%3,row=Math.floor(i/3);
      const beam=row===1;
      const u=(col-1)*s.r*.62,v=(row-1)*s.half*.56;
      const sx=s.r*(beam?.72:.58+.08*(i%2)),sy=beam?.38:.48,sz=s.half*(beam?.32:.62);
      const wx=s.x+u*dx-v*dz,wz=s.z+u*dz+v*dx,wy=y-(beam?.58:.27);
      parts.push({x:wx,y:wy,z:wz,yaw:-Math.atan2(dz,dx),roll:0,pitch:0,row,w:sx,d:sz,h:sy,
        delay:.055*(i%4),age:0,vy:-.45-.35*(i%3),
        vx:(u*.24+(noise(i,wx)-.5)*1.4)*dx-(v*.22)*dz,
        vz:(u*.24+(noise(i,wz)-.5)*1.4)*dz+(v*.22)*dx,
        spin:(i%2?1:-1)*(.62+.17*i),pitchSpin:(.42+.11*(i%4))*(col-1||.6),
        fromRat,primary:i===4,spanR:s.r});
    }
    return parts;
  }
  function reset(){
    sites.length=bridges.length=0;
    minX=minZ=Infinity;maxX=maxZ=-Infinity;
    revision++;edgeRevision++;
  }
  return {sites,near,reset,get revision(){return revision;},get edgeRevision(){return edgeRevision;},
    get hasBridge(){return bridges.length>0;},
    insert,crater,craterAt,height,gap,inside,crossing,settle,bridgeCut,slabs,distance,profile,smooth,noise};
})();
