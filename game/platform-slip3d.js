/* 乘客踩到站台污渍后，临时脱离原来的步行路线。u 沿线路，w 从轨道中心
   指向本人所在的站台，均以米计。落地后沿地面走回队伍，保留同一个人。 */
const BAYFALL=(function(){
  'use strict';
  const edge=2.585, height=RailSection.profile.platform, gravity=10.5;
  const bound=(v,l,r)=>Math.max(l,Math.min(r,v));
  function begin(p,line){
    const n=p.actor,st=p.st;
    if(!st || n.railCar || n.railFall || n.state!=='slip' || !line)return;
    let u=0;
    for(let i=0;i<3;i++){
      const q=line.at(st.s+u);
      u+=(p.x-q.x)*q.dx+(p.z-q.z)*q.dz;
    }
    const q=line.at(st.s+u),v=(p.z-q.z)*q.dx-(p.x-q.x)*q.dz,side=Math.sign(v);
    if(Math.abs(p.y-q.y-height)>.12 || Math.abs(v)<edge || Math.abs(v)>7.32 || Math.abs(u)>18.8)return;
    const du=(n.slipVx*q.dx+n.slipVy*q.dz)/TILE;
    let dw=side*(n.slipVy*q.dx-n.slipVx*q.dz)/TILE;
    // 在黄线边沿轨道走时，失去支撑的一脚也可能滑出边缘。
    if(Math.abs(v)<3.83 && dw<.65)dw=Math.min(dw,-3.85);
    n.railFall={line,st,side,u,w:Math.abs(v),du,dw,homeU:u,homeW:Math.abs(v),
      phase:'slide',time:0,base:height,caused:n.ratIncidentUntil>G.t};
    n.canChat=n.railCanSee=false;
    if(n.meeting)npcEndMeeting(n);
  }
  function stage(f,name){f.time=0;f.phase=name;}
  function toss(n,f,car,q){
    const sign=Math.sign(car.dx*q.dx+car.dz*q.dz)||1;
    f.du=sign*bound(4+car.v*.36,4,9);
    f.dw=3.55;
    stage(f,'air');
    // 在回到站台高度的瞬间完成一周翻滚，落地后保持倒地姿势。
    const z=Math.max(.04,f.base),vz=5.7;
    f.flight=(vz+Math.sqrt(vz*vz-2*gravity*(height-z)))/gravity;
    npcLaunch(n,{vx:TILE*(q.dx*f.du-q.dz*f.side*f.dw),vy:TILE*(q.dz*f.du+q.dx*f.side*f.dw),
      z,vz,spin:sign*2*Math.PI/f.flight});
    n.launched.rot=-Math.PI*.48;
    f.base=0;
    if(f.caused){
      const fee=bookIncident('npcHitsMine','train',{source:n});
      G.npcHitsMine=(G.npcHitsMine||0)+1;
      popText(n.x,n.y-42,'行人事故 '+fee,'#ffd76a',28);
      questTick('npcroad',1);
    }
    G.shake=Math.max(G.shake,1.1);G.shakeT=.18;
    sfx.carHit();
  }
  function step(p,dt){
    const n=p.actor,f=n.railFall;
    const at=()=>f.line.at(f.st.s+f.u,f.side*f.w);
    f.time+=dt;
    if(f.phase==='slide'){
      const drag=Math.exp(-dt*2.65);
      const u=bound(f.u+f.du*dt,-18.5,18.5),w=bound(f.w+f.dw*dt,1.18,7.25);
      const blocked=w>=edge && f.st.platformSpace.blocked(u,f.side*w,.21,.54);
      if(!blocked){f.u=u;f.w=w;}
      f.du*=drag;f.dw*=drag;
      const q=at();
      if(f.w<edge){
        const wall=BAYTRACK.trainAt(q.x,q.z,q.y,.21,true);
        if(wall && wall.v<.06){
          f.w=edge+.16;stage(f,'rest');
        }else{
          f.w=bound(f.w,1.25,2.27);
          stage(f,'track');
        }
      }else if(blocked || f.time>.78)stage(f,'rest');
    }
    if(f.phase==='track'){
      const drag=Math.exp(-dt*4.8);
      f.w=bound(f.w+f.dw*dt,1.16,2.27);
      f.u=bound(f.u+f.du*dt,-18.6,18.6);
      f.du*=drag;f.dw*=drag;
      f.base=Math.max(RailSection.footing(f.w),height-5.7*f.time*f.time);
      const q=at(),car=BAYTRACK.trainAt(q.x,q.z,q.y+Math.min(.41,f.base),.24);
      if(car)toss(n,f,car,q);
      else if(f.time>3.4){
        f.w0=f.w;f.y0=f.base;stage(f,'climb');
      }
    }else if(f.phase==='air'){
      const a=n.launched;
      a.t+=dt;a.z+=(a.vz-gravity*dt*.5)*dt;a.vz-=gravity*dt;a.rot+=a.spin*dt;
      f.u=bound(f.u+f.du*dt,-18.45,18.45);f.w=Math.min(6.85,f.w+f.dw*dt);
      f.du*=Math.exp(-.96*dt);
      f.base=height*bound((f.w-edge+.25)/.5,0,1);
      if(a.t>=f.flight){
        n.launched=null;f.base=height;stage(f,'rest');
      }
    }else if(f.phase==='climb'){
      const k=Math.min(1,f.time/.86);
      f.w=f.w0+(3.18-f.w0)*k;f.base=f.y0+(height-f.y0)*Math.min(1,k*1.56);
      const q=at(),car=BAYTRACK.trainAt(q.x,q.z,q.y+f.base,.24);
      if(car)toss(n,f,car,q);
      else if(k===1)stage(f,'return');
    }else if(f.phase==='rest' && f.time>1.24)stage(f,'return');
    if(f.phase==='return'){
      const du=f.homeU-f.u,dw=f.homeW-f.w,d=Math.hypot(du,dw);
      const k=d ? Math.min(1,2.04*dt/d) : 1;
      f.u+=k*du;f.w+=k*dw;
      const q=at();
      n.ang=Math.atan2(q.dz*du+q.dx*f.side*dw,q.dx*du-q.dz*f.side*dw);
      n.walkSpeed=2.04*TILE;n.state='flee';
      humanStride(n,Math.min(d,dt*2.04),dt,0);
      if(k===1){
        n.railFall=null;n.fear=1;n.t=0;n.reactCd=.65;
        n.slipT=n.downT=0;n.ratIncidentUntil=0;
      }
    }else if(!n.launched){
      n.walkSpeed=0;
      n.state=f.phase==='slide' || f.phase==='track' && f.time<.52 ? 'slip':'downed';
      n.slipT=Math.max(0,n.slipT-dt);n.downT=1.2;
    }
    const q=at();
    p.x=q.x;p.z=q.z;p.y=q.y+f.base;
    p.walk=p.sit=p.pace=0;
    n.x=p.x*TILE;n.y=p.z*TILE;n.deckY=p.y;n.vx=n.vy=0;
    n.seatMix=n.grade=n.doorway=n.surge=0;n.brace=n.railCanSee=false;
    n.t+=dt;
  }
  function update(p,dt){
    if(!p.actor.railFall)return false;
    // 台阶落差小。分步积分使低帧率下也不会跳过站台边缘或车身。
    const steps=Math.ceil(dt/.025);
    for(let i=0;i<steps && p.actor.railFall;i++)step(p,dt/steps);
    return true;
  }
  return {begin,update};
})();
