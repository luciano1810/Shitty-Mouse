// 将世界坐标投影到本层车站的轨道切线，弯道上不能直接使用站房偏航角。
function platformPoint(x,z,st,line){
  let u=0;
  for(let i=0;i<3;i++){
    const q=line.at(st.s+u);
    u+=(x-q.x)*q.dx+(z-q.z)*q.dz;
  }
  const q=line.at(st.s+u),v=(z-q.z)*q.dx-(x-q.x)*q.dz;
  return {u,v,q};
}

/* 乘客踩到站台污渍后，临时脱离原来的步行路线。u 沿线路，w 从轨道中心
   指向本人所在的站台，均以米计。落地后沿地面走回队伍，保留同一个人。 */
function platformSlip(actions){
  'use strict';
  const {trainAt,stopMeeting,impact}=actions;
  const {platform:height,platformEnd}=RailSection.profile;
  const {islandSpan,islandEdge}=RailSection.station;
  const gravity=10.5;
  const lateral=(f,w)=>f.side*(f.island?islandSpan-w:w);
  function clear(f,u,w){
    const v=lateral(f,w);
    return FallBody.clear(f.space,f.body,u,v,f.c,f.s,f.body.length);
  }
  const bound=(v,l,r)=>Math.max(l,Math.min(r,v));
  function begin(p,line){
    const n=p.actor,st=p.st;
    const slip=n.state==='slip';
    const {u,v,q}=platformPoint(p.x,p.z,st,line);
    const hall=Math.abs(p.y-st.hallHeight)<.12;
    if(!hall&&Math.abs(p.y-q.y-height)>.12)return;
    const island=!hall&&st.island,side=Math.sign(v)||1;
    const edge=island?islandSpan-islandEdge-.18:2.585;
    const w=island?islandSpan-Math.abs(v):Math.abs(v);
    if(!hall&&(w<edge||w>7.32||Math.abs(u)>18.8))return;
    const vx=slip?n.slipVx:n.vx,vy=slip?n.slipVy:n.vy;
    const du=(vx*q.dx+vy*q.dz)/TILE;
    let dw=(island?-side:side)*(vy*q.dx-vx*q.dz)/TILE;
    if(!hall&&slip&&w<3.83&&dw<.65)dw=Math.min(dw,-3.85);
    const body=FallBody.size(n);
    const f=n.railFall={line,st,side,u,w,du,dw,homeU:u,homeW:w,hall,island,edge,body,
      space:hall?st.hallSpace:st.platformSpace,elapsed:0,phase:'slide',time:0,base:height,caused:n.ratIncidentUntil>G.t};
    // 一开始便为躺平后的全身寻找方向，通道窄时沿扶手或长椅侧面落地；均受阻时向开阔过道微移。
    let placed=false;
    for(const angle of [0,.52,-.52,1.05,-1.05,Math.PI/2]){
      f.c=Math.cos(angle);f.s=Math.sin(angle);
      if(clear(f,u,w)){placed=true;break;}
    }
    if(!placed){
      const wMax=f.island?islandSpan:7.2,uMax=f.hall?f.st.hallRight-.6:platformEnd-.6;
      const uMin=f.hall?f.st.hallLeft+.6:-platformEnd+.6;
      search:for(let d=.12;d<=.85;d+=.12){
        for(const [du0,dw0] of [[0,d],[d,d],[-d,d],[d,0],[-d,0],[0,-d]]){
          const nu=bound(u+du0,uMin,uMax),nw=bound(w+dw0,f.hall?-7.1:edge,wMax);
          for(const angle of [0,Math.PI/2,.52,-.52]){
            f.c=Math.cos(angle);f.s=Math.sin(angle);
            if(clear(f,nu,nw)){f.u=nu;f.w=nw;placed=true;break search;}
          }
        }
      }
    }
    f.face=(vx*(q.dx*f.c-q.dz*f.s)+vy*(q.dz*f.c+q.dx*f.s))<0?Math.PI:0;
    n.vx=n.vy=n.slipVx=n.slipVy=n.walkSpeed=0;
    n.canChat=n.railCanSee=false;
    if(n.meeting)stopMeeting(n);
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
    const dv=(f.island?-f.side:f.side)*f.dw;
    // 站台局部坐标在 air 阶段独占移动权，世界坐标只用于受击和绘制。
    n.launched={vx:TILE*(q.dx*f.du-q.dz*dv),vy:TILE*(q.dz*f.du+q.dx*dv),
      z,vz,spin:sign*TAU/f.flight,rot:-Math.PI*.48,t:0};
    n.state='launched';n.t=0;n.path=[];n.slipT=0;
    n.fear=1.5;n.culpritT=Math.max(n.culpritT||0,9);
    f.base=0;
    impact(n,f.caused);
  }
  function step(p,dt){
    const n=p.actor,f=n.railFall;
    const {edge}=f;
    const at=()=>f.line.at(f.st.s+f.u,lateral(f,f.w));
    f.elapsed+=dt;
    f.time+=dt;
    if(f.phase==='slide'){
      const drag=Math.exp(-dt*2.65);
      const extent=f.body.length+f.body.radius;
      const u=bound(f.u+f.du*dt,f.hall?f.st.hallLeft+extent:extent-platformEnd,
        f.hall?f.st.hallRight-extent:platformEnd-extent);
      const w=bound(f.w+f.dw*dt,f.hall?-7.12:1.18,f.island?islandSpan:7.25);
      const blocked=(f.hall||w>=edge)&&!clear(f,u,w);
      if(!blocked){f.u=u;f.w=w;}
      f.du*=drag;f.dw*=drag;
      const q=at();
      if(!f.hall&&f.w<edge){
        const wall=trainAt(q.x,q.z,q.y,.21,true);
        if(wall && wall.v<.06){
          f.w=edge+f.body.radius;stage(f,'rest');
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
      f.base=Math.max(RailSection.footing(lateral(f,f.w),f.island?3.6:0),height-5.7*f.time*f.time);
      const q=at(),car=trainAt(q.x,q.z,q.y+Math.min(.41,f.base),.24);
      if(car)toss(n,f,car,q);
      else if(f.time>3.4){
        f.w0=f.w;f.y0=f.base;stage(f,'climb');
      }
    }else if(f.phase==='air'){
      const a=n.launched;
      a.t+=dt;a.z+=(a.vz-gravity*dt*.5)*dt;a.vz-=gravity*dt;a.rot+=a.spin*dt;
      const u=bound(f.u+f.du*dt,1.15-platformEnd,platformEnd-1.15);
      const w=Math.min(f.island?islandSpan:6.85,f.w+f.dw*dt);
      if(w<edge||clear(f,u,w)){f.u=u;f.w=w;}
      f.du*=Math.exp(-.96*dt);
      f.base=height*bound((f.w-edge+.25)/.5,0,1);
      if(a.t>=f.flight){
        n.launched=null;
        if(!f.hall&&f.w<edge){stage(f,'track');}
        else{f.base=height;stage(f,'rest');}
      }
    }else if(f.phase==='climb'){
      const k=Math.min(1,f.time/.86);
      f.w=f.w0+(3.18-f.w0)*k;f.base=f.y0+(height-f.y0)*Math.min(1,k*1.56);
      const q=at(),car=trainAt(q.x,q.z,q.y+f.base,.24);
      if(car)toss(n,f,car,q);
      else if(k===1)stage(f,'return');
    }else if(f.phase==='rest' && f.time>1.24)stage(f,'return');
    if(f.phase==='return'){
      const du=f.homeU-f.u,dw=f.homeW-f.w,d=Math.hypot(du,dw);
      const k=d ? Math.min(1,2.04*dt/d) : 1;
      const oldU=f.u,oldW=f.w;
      let nu=f.u+k*du,nw=f.w+k*dw;
      if(f.space?.blocked(nu,lateral(f,nw),.22)){
        const steer=2.04*dt;
        const alts=[
          [f.u+k*du,f.w],[f.u,f.w+k*dw],
          [f.u+k*du,f.w+steer],[f.u+k*du,f.w-steer],
          [f.u+steer,f.w+k*dw],[f.u-steer,f.w+k*dw]
        ];
        const ok=alts.find(([tu,tw])=>(f.hall||tw>=edge)&&!f.space.blocked(tu,lateral(f,tw),.22));
        if(ok){[nu,nw]=ok;}
        else{nu=f.u;nw=f.w;}
      }
      f.u=nu;f.w=nw;
      const q=at();
      const dv=(f.island?-f.side:f.side)*dw;
      n.ang=Math.atan2(q.dz*du+q.dx*dv,q.dx*du-q.dz*dv);
      const moved=Math.hypot(nu-oldU,nw-oldW);
      n.walkSpeed=dt?moved*TILE/dt:0;n.state='flee';
      humanStride(n,moved,dt,0);
      if(Math.hypot(f.homeU-nu,f.homeW-nw)<1e-5){
        n.railFall=null;n.fear=1;n.t=0;n.reactCd=.65;
        n.slipT=n.downT=0;n.ratIncidentUntil=0;
      }
    }else if(!n.launched){
      n.walkSpeed=0;
      const left=f.phase==='rest'?1.24-f.time:f.phase==='climb'?.86-f.time:1;
      FallBody.pose(f.body,f.elapsed,left);
      n.state=n.state==='slip'&&(f.phase==='slide'||f.phase==='track'&&f.time<.52)?'slip':'downed';
      n.slipT=Math.max(0,n.slipT-dt);n.downT=1.2;
    }
    const q=at();
    if(f.phase!=='return')n.ang=Math.atan2(q.dz,q.dx)+Math.atan2(f.s,f.c)+f.face;
    p.x=q.x;p.z=q.z;p.y=f.hall?f.st.hallHeight:q.y+f.base;
    p.yaw=Math.PI/2-n.ang;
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
}
