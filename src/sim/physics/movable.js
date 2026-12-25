function projectedBodies({pieces,candidates,atTile,near,cell,solidTile,railActive}){
  const {min,max,abs}=Math;
  const {skin,distanceSq}=ContactMath;
  // 翻倒后按实例矩阵投影零件的三条轴。合并的外框仅用于粗筛、稳定落地和阻墙。
  const debris=new Map();
  function project(b,e,x,y,z,w,h,d,c,s){
    const ux=(e[0]*c-e[8]*s)*w,uz=(e[2]*c-e[10]*s)*w;
    const vx=e[4]*h,vz=e[6]*h;
    const wx=(e[0]*s+e[8]*c)*d,wz=(e[2]*s+e[10]*c)*d;
    const u=ux*ux+uz*uz,v=vx*vx+vz*vz,t=wx*wx+wz*wz;
    const r=1/Math.sqrt(max(1e-15,u,v,t));
    b.c=(u>=v&&u>=t ? ux : v>=t ? vx : wx)*r;
    b.s=-(u>=v&&u>=t ? uz : v>=t ? vz : wz)*r;
    b.hw=abs(ux*b.c-uz*b.s)+abs(vx*b.c-vz*b.s)+abs(wx*b.c-wz*b.s);
    b.hd=abs(ux*b.s+uz*b.c)+abs(vx*b.s+vz*b.c)+abs(wx*b.s+wz*b.c);
    const hy=abs(e[1]*c-e[9]*s)*w+abs(e[5])*h+abs(e[1]*s+e[9]*c)*d;
    b.x=x;b.z=z;b.low=y-hy;b.high=y+hy;
  }
  function stopAtWalls(it,b,rx,rz){
    // 地图在室内切换时临时替换，不能拿室内墙去推动街面的物件。
    if(G.inBuilding || b.low>=3 || !MAP[b.floor])return;
    let best=0,nx=0,nz=0;
    for(let j=Math.floor(b.z-rz);j<=Math.floor(b.z+rz);j++){
      for(let i=Math.floor(b.x-rx);i<=Math.floor(b.x+rx);i++){
        const ch=cell(i,j,b.floor);
        if(ch!=='#' && ch!=='V')continue;
        const dx=b.x-i-.5,dz=b.z-j-.5;
        const u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c;
        const {hw,hd}=atTile(i,j,b.floor);
        const a=rx+hw-abs(dx),d=rz+hd-abs(dz);
        const p=b.hw+hw*abs(b.c)+hd*abs(b.s)-abs(u);
        const q=b.hd+hd*abs(b.c)+hw*abs(b.s)-abs(v);
        const depth=min(a,d,p,q);
        if(depth<=best)continue;
        best=depth;
        if(depth===a){nx=dx<0?-1:1;nz=0;}
        else if(depth===d){nx=0;nz=dz<0?-1:1;}
        else if(depth===p){nx=u<0?-b.c:b.c;nz=u<0?b.s:-b.s;}
        else{nx=v<0?-b.s:b.s;nz=v<0?-b.c:b.c;}
      }
    }
    if(!best)return false;
    b.x=it.x+=nx*(best+skin);b.z=it.z+=nz*(best+skin);
    const speed=min(0,it.vx*nx+it.vz*nz)*1.22;
    it.vx-=speed*nx;it.vz-=speed*nz;
    return true;
  }
  function movable(it,e){
    const tpl=it.C0.tpl,a=tpl.half;
    let b=debris.get(it);
    if(!b){
      const parts=[];
      for(const p of pieces.get(tpl.collider)||[]){
        const h=(p.high-p.low)/2;
        parts.push({x0:p.x-tpl.cx,y0:p.low+h-tpl.cy,z0:p.z-tpl.cz,
          w:p.w/2,h,d:p.d/2,cos:Math.cos(p.yaw),sin:Math.sin(p.yaw),round:p.disc});
      }
      b={parts};
      b.dynamicDebris=true;
      for(const p of parts)p.dynamicDebris=true;
      debris.set(it,b);
    }
    b.floor=it.floor;
    const y=it.y-(b.floor?FLOOR1_Y:0);
    project(b,e,it.x,y,it.z,a.x,a.y,a.z,1,0);
    const rx=abs(b.c)*b.hw+abs(b.s)*b.hd,rz=abs(b.c)*b.hd+abs(b.s)*b.hw;
    if(it.mode!=='sway' && !it.jolt)for(let pass=0;pass<3;pass++)if(!stopAtWalls(it,b,rx,rz))break;
    e[12]=b.x;e[14]=b.z;
    b.x0=b.x-rx;b.x1=b.x+rx;b.z0=b.z-rz;b.z1=b.z+rz;
    for(const p of b.parts){
      const u=p.x0,v=p.y0,w=p.z0;
      project(p,e,b.x+e[0]*u+e[4]*v+e[8]*w,y+e[1]*u+e[5]*v+e[9]*w,
        b.z+e[2]*u+e[6]*v+e[10]*w,p.w,p.h,p.d,p.cos,p.sin);
      p.disc=p.round && abs(e[4])+abs(e[6])<.01;
    }
  }
  // The same surfaces supply a local Jolt collision island. Retain table
  // tops and chair legs separately, and never put a wall over a passable gap.
  function physicalScene(x,z,r,base,register,movers){
    const scenery=[],f=G.floor,up=G.inBuilding || f ? base:0;
    const metro=railActive();
    if(!metro && !rat.deck){
      for(let j=Math.floor(z-r);j<=Math.floor(z+r);j++)for(let i=Math.floor(x-r);i<=Math.floor(x+r);i++){
        const tile=cell(i,j,f);
        if((tile!=='#'&&tile!=='V'&&tile!=='X')||!solidTile(i,j,f))continue;
        const b=atTile(i,j,f);
        scenery.push([b.x,up+b.high*.5,b.z,b.hw*2,b.high,b.hd*2,0,0,tile==='#'?register(null,i,j):0]);
      }
      near(x-r,z-r,x+r,z+r,base-up-.5,base-up+3.6,f);
      const ranked=[];
      for(const b of candidates){
        if(b.dynamicDebris||b.owner?.jolt||b.kinetic)continue;
        const high=b.section?b.midY:b.high;
        const w=b.hw*2,d=b.hd*2,h=high-b.low,y=up+(high+b.low)*.5;
        if(!(w>.012 && d>.012 && h>.014) || y+h*.5<base+.018 || !Number.isFinite(w+d+y))continue;
        if(w*d>25 && h<.18)continue;
        const yaw=Math.atan2(b.s||0,b.c??1);
        // Include the contact patch around projected moving bodies, even
        // when an impact carries them beyond the player's camera.
        let score=distanceSq(b,x,z);
        for(const m of movers){
          score=Math.min(score,distanceSq(b,m[0],m[1]),distanceSq(b,m[2],m[3]));
          if(score<.01)break;
        }
        if(score>15.21)continue;
        ranked.push({score,values:[b.x,y,b.z,w,h,d,yaw,b.disc?1:0,b.owner?register(b.owner):0]});
      }
      if(ranked.length>378)ranked.sort((a,b)=>a.score-b.score);
      for(let i=0;i<ranked.length&&(i<378||ranked[i].score<1.5);i++)scenery.push(ranked[i].values);
    }
    return scenery;
  }
  return {debris, project, movable, physicalScene};
}
