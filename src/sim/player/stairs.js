// 每次踏上真实台阶时才接管纵向运动。梯下、侧墙和落脚处由普通地面碰撞约束。
function stairMotion({shape,local,point},world){
  let routes=[];
  function bind(){
    rat.stairway=null;
    routes=MAP[0].objs.filter(o=>o.kind==='stairs'||o.kind==='escalator').map(shape);
  }
  function hint(){
    const a=rat.stairway;
    if(a)return a.s.mall?(a.u>=a.s.run?'商场夹层 · 沿原路下楼':'扶梯 · 通往商场夹层'):'木梯 · 一楼与阁楼';
    return '';
  }
  function exit(a,to){
    if(to!==G.floor){
      world.switchFloor(to);
      rat.inv=Math.max(rat.inv,.8);
    }
    world.disembark(a);
    rat.stairway=null;
  }
  function advance(a,du,dv){
    const {s}=a;
    const r=world.body().waist+.006;
    let u=a.u+du,v=a.v+dv;
    if(s.mall){
      const end=s.run+s.deck-.05-r;
      if(a.u>=s.run && u<s.run+.05+r && Math.abs(v)>s.side-r){
        if(Math.abs(a.v)<=s.side-r)v=clamp(v,r-s.side,s.side-r);
        else u=s.run+.05+r;
      }
      u=Math.min(u,end);
    }
    const margin=s.mall && u>s.run+.05+r?s.span-.055-r:s.side-r;
    v=clamp(v,-margin,margin);
    a.u=u;a.v=v;
    const p=point(s,u,v);
    a.y=p.y;rat.x=p.x*TILE;rat.y=p.z*TILE;
    if(u<=0 && du<0)exit(a,0);
    else if(!s.mall && u>=s.run && du>0)exit(a,1);
  }
  function move(dt){
    if(G.inBuilding || rat.deck)return false;
    const dx=rat.vx*dt/TILE,dz=rat.vy*dt/TILE;
    const body=world.body();
    let s=rat.stairway?.s;
    if(s?.o.broken){
      rat.jumpY=(rat.jumpY||0)+rat.stairway.y;rat.jumpVy=0;
      rat.stairway=null;
      return false;
    }
    const dir=G.floor?-1:1;
    if(!s){
      s=routes.find(f=>{
        if(f.mall && G.floor || f.o.broken)return false;
        const {u,v}=local(f,rat.x/TILE,rat.y/TILE);
        const distance=G.floor?u-f.run:-u,du=f.mall?dx:dz;
        return distance>=-.005 && distance<=Math.max(0,dir*du)+body.reach+.03 &&
          Math.abs(v)<=f.side-body.waist;
      });
      if(!s)return false;
    }
    const entering=!rat.stairway && dir*(s.mall?dx:dz)>0;
    return walkSurface(dx,dz,(du,dv)=>{
      if(rat.stairway)return advance(rat.stairway,s.mall?du:dv,s.mall?dv:du);
      const oldX=rat.x,oldZ=rat.y;
      world.move(rat,du*TILE,dv*TILE,11,s.o);
      if(!entering)return;
      const next=local(s,rat.x/TILE,rat.y/TILE);
      if(Math.abs(next.v)>s.side-body.waist){
        rat.x=oldX;rat.y=oldZ;
        return false;
      }
      if(dir>0?next.u>=0:next.u<=s.run){
        const a=rat.stairway={s,...next,y:G.floor?FLOOR1_Y:0,from:G.floor,cats:world.cats()};
        advance(a,0,0);
      }
    });
  }
  function pitch(yaw){
    const {s,u}=rat.stairway;
    return clamp(Math.min(u,s.run-u)/.187,0,1)*(s.mall?Math.sin(yaw):Math.cos(yaw))*s.rise/s.run;
  }
  function tail(p,r){
    const {s}=rat.stairway;
    const {u,v}=local(s,p.x,p.z);
    const side=s.mall && u>s.run?s.span-.04-r:s.side-r;
    const q=point(s,u,clamp(v,-side,side));
    p.x=q.x;p.z=q.z;
    p.y=Math.max(p.y,Math.ceil(q.y*s.steps/s.rise-.00001)*s.rise/s.steps+r+.009);
  }
  return {bind,move,hint,pitch,tail};
}
