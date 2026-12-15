/* 老宅是一跑直梯，老商场是带夹层的扶梯。u 沿上行方向、v 横跨踏步。
   走在梯下时仍用模型真实的下沿碰撞，只有从正确一端踏入才接手高度。 */
const OLDSTAIRS3=(function(){
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  let routes=[];
  function shape(o){
    const mall=o.kind==='escalator',run=Math.max(o.w,o.h)-.12;
    const width=Math.min(Math.min(o.w,o.h)-.109,mall?1.163:.92);
    const x=o.x+o.w*.5,z=o.y+o.h*.5;
    return {o,mall,run,width,side:width/2-.062,steps:mall?13:18,
      rise:mall?2.15:FLOOR1_Y,x:x-(mall?run/2:0),z:z-(mall?0:run/2),
      deck:mall?1.645:0,span:mall?1.55:0};
  }
  function bind(){
    rat.stairway=null;
    routes=MAP[0].objs.filter(o=>o.kind==='stairs'||o.kind==='escalator').map(shape);
  }
  function local(s,x,z){
    return s.mall?{u:x-s.x,v:z-s.z}:{u:z-s.z,v:x-s.x};
  }
  function point(s,u,v){
    return {x:s.x+(s.mall?u:v),z:s.z+(s.mall?v:u),y:clamp(u/s.run,0,1)*s.rise};
  }
  function hint(){
    const a=rat.stairway;
    if(a)return a.s.mall?(a.u>=a.s.run?'商场夹层 · 沿原路下楼':'扶梯 · 通往商场夹层'):'木梯 · 一楼与阁楼';
    if(G.inBuilding || G.inPipe || rat.deck || BAYRAIL.active())return '';
    for(const s of routes){
      if(s.mall && G.floor)continue;
      const {u,v}=local(s,rat.x/TILE,rat.y/TILE);
      const d=G.floor?u-s.run:-u;
      if(d>-.018 && d<.91 && Math.abs(v)<s.side+.13)
        return s.mall?'走上扶梯 · 通往夹层':G.floor?'沿木梯走下一楼':'沿木梯走上阁楼';
    }
    return '';
  }
  function exit(a,to){
    if(to!==G.floor){
      switchFloor(to);
      rat.inv=Math.max(rat.inv,.8);
    }
    CITYGAME.finishFootway(a);
    rat.stairway=null;
  }
  function advance(a,du,dv){
    const {s}=a;
    const r=HERO3.active.body.waist+.006;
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
  function move(dt,input){
    if(G.inBuilding || G.inPipe || rat.deck)return false;
    const a=rat.stairway;
    if(a){
      const {s}=a;
      const k=(input.run?3.3:2.28)*CFG.stairSpeedScale;
      const grade=a.u<s.run?s.rise/s.run:0;
      const du=(s.mall?input.x:input.y)*k/Math.hypot(1,grade);
      const dv=(s.mall?input.y:input.x)*k;
      rat.vx=(s.mall?du:dv)*TILE;rat.vy=(s.mall?dv:du)*TILE;rat.dashT=0;
      const n=Math.max(1,Math.ceil(Math.hypot(du,dv)*dt/.048));
      for(let i=0;i<n && rat.stairway;i++)advance(a,du*dt/n,dv*dt/n);
      return true;
    }
    const dx=rat.vx*dt/TILE,dz=rat.vy*dt/TILE;
    const body=HERO3.active.body;
    for(const s of routes){
      if(s.mall && G.floor || s.o.broken)continue;
      const {u,v}=local(s,rat.x/TILE,rat.y/TILE);
      const du=s.mall?dx:dz,dir=G.floor?-1:1;
      const distance=G.floor?u-s.run:-u;
      if(distance<-.005 || distance>Math.max(0,dir*du)+body.reach+.03 ||
         Math.abs(v)>s.side-body.waist)continue;
      if(dir*du<=0){
        // 刚离开梯脚时后脚仍在第一级，不能让立板将角色朝外弹开。
        CONTACT3.move(rat,dx*TILE,dz*TILE,11,s.o);
        return true;
      }
      const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.045));
      for(let i=0;i<n;i++){
        const oldX=rat.x,oldZ=rat.y;
        // 只在踏步正前方略过这一段的立板。浴缸、货架和其余障碍照常阻挡。
        CONTACT3.move(rat,dx*TILE/n,dz*TILE/n,11,s.o);
        const next=local(s,rat.x/TILE,rat.y/TILE);
        if(Math.abs(next.v)>s.side-body.waist){
          rat.x=oldX;rat.y=oldZ;break;
        }
        if(dir>0?next.u>=0:next.u<=s.run){
          const a=rat.stairway={s,...next,y:G.floor?FLOOR1_Y:0,from:G.floor,
            cats:CITYGAME.footwayCats()};
          advance(a,0,0);rat.dashT=0;
          break;
        }
      }
      return true;
    }
    return false;
  }
  function view(x,z){
    if(rat.stairway)return rat.stairway;
    if(G.inBuilding || G.inPipe || rat.deck || BAYRAIL.active())return null;
    for(const s of routes){
      if(s.o.broken || s.mall && G.floor)continue;
      const {u,v}=local(s,x,z),gap=G.floor?u-s.run:-u;
      // 只在正对入口的地面上过渡。人在木梯下面走动时继续用净空镜头。
      if(gap>=0 && gap<1.2 && Math.abs(v)<s.side+.15)return {s,u,v,gap};
    }
    return null;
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
  return {bind,move,shape,hint,view,pitch,tail,point};
})();
