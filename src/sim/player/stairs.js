// 每次踏上真实台阶时才接管纵向运动。梯下、侧墙和落脚处由普通地面碰撞约束。
function stairMotion({shape,local,point,walk},world){
  let routes=[];
  function bind(){
    rat.stairway=null;
    routes=MAP[0].objs.filter(o=>o.kind==='stairs'||o.kind==='escalator').map(shape);
  }
  function hint(){
    const a=rat.stairway;
    if(a){
      const {s,u}=a;
      if(s.mall)return u>=s.run?'商场夹层 · 沿原路下楼':'扶梯 · 通往商场夹层';
      if(u>=s.flight&&u<=s.run-s.flight)return '半层平台 · 从另一侧折返';
      return '木梯 · 一楼与二楼';
    }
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
  function advance(a,dx,dz){
    const {s}=a;
    const r=world.body().waist+.006;
    let u=a.u+dx,v=a.v+dz;
    if(s.mall){
      const end=s.run+s.deck-.05-r;
      if(a.u>=s.run && u<s.run+.05+r && Math.abs(v)>s.side-r){
        if(Math.abs(a.v)<=s.side-r)v=clamp(v,r-s.side,s.side-r);
        else u=s.run+.05+r;
      }
      u=Math.min(u,end);
      const margin=u>s.run+.05+r?s.span-.055-r:s.side-r;
      v=clamp(v,-margin,margin);
    }else{
      ({u,v}=walk(s,rat.x/TILE,rat.y/TILE,dx,dz,r));
    }
    a.u=u;a.v=v;
    const p=point(s,u,v);
    a.y=p.y;rat.x=p.x*TILE;rat.y=p.z*TILE;
    if(u<=0 && (s.mall?dx:dz)<0)exit(a,0);
    else if(!s.mall && u>=s.run && dz<0)exit(a,1);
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
    const upstairs=G.floor===1;
    if(!s){
      s=routes.find(f=>{
        if(f.mall && G.floor || f.o.broken)return false;
        const {u,v}=local(f,rat.x/TILE,rat.y/TILE);
        const distance=upstairs?u-f.run:-u,du=f.mall?dx:dz;
        return distance>=-.005 && distance<=Math.max(0,du)+body.reach+.03 &&
          Math.abs(v)<=f.side-body.waist;
      });
      if(!s)return false;
    }
    const entering=!rat.stairway && (s.mall?dx:dz)>0;
    return walkSurface(dx,dz,(du,dv)=>{
      if(rat.stairway)return advance(rat.stairway,du,dv);
      const oldX=rat.x,oldZ=rat.y;
      world.move(rat,du*TILE,dv*TILE,11,s.o);
      if(!entering)return;
      const next=local(s,rat.x/TILE,rat.y/TILE);
      if(Math.abs(next.v)>s.side-body.waist){
        rat.x=oldX;rat.y=oldZ;
        return false;
      }
      if(upstairs?next.u<=s.run:next.u>=0){
        const a=rat.stairway={s,...next,y:G.floor?FLOOR1_Y:0,from:G.floor,cats:world.cats()};
        advance(a,0,0);
      }
    });
  }
  function pitch(yaw){
    const {s,u}=rat.stairway;
    if(s.mall)return clamp(Math.min(u,s.run-u)/.187,0,1)*Math.sin(yaw)*s.rise/s.run;
    const d=Math.min(u,s.run-u),fade=clamp(Math.min(d,s.flight-d)/.187,0,1);
    return (u<s.flight?1:-1)*fade*Math.cos(yaw)*s.rise/(2*s.flight);
  }
  function tail(p,r){
    const {s}=rat.stairway;
    const {u,v}=s.mall?local(s,p.x,p.z):walk(s,p.x,p.z,0,0,r);
    const side=s.mall&&u>s.run?s.span-.04:s.side;
    const q=point(s,u,s.mall?clamp(v,r-side,side-r):v);
    p.x=q.x;p.z=q.z;
    p.y=Math.max(p.y,Math.ceil(q.y*s.steps/s.rise-.00001)*s.rise/s.steps+r+.009);
  }
  return {bind,move,hint,pitch,tail};
}
