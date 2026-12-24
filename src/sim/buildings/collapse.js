// 倾倒轨迹和逐段落点独立于相机与外墙是否已加载。近景逐帧推进，远景一次结清相同的落点。
const CollapseMotion=(()=>{
  const ease=CityMath.smooth01;
  const heightOf=b=>b.height||b.floors.length*3.2;
  function begin(b,centre,h){
    const height=Math.max(5.5,heightOf(b));
    const topple=b.floors.length>=5;
    const dir=Math.atan2(h.nz,h.nx);
    const reach=topple?clamp(height*.45,7,24):4.2;
    const steps=Math.floor((reach-1.5)/4.2)+1;
    return {b,cx:centre.x,cz:centre.z,dir,height,topple,steps,
      duration:clamp(1.52+height*.018,1.62,2.42),elapsed:0,nextFloor:1,nextStep:0};
  }
  function advance(job,dt){
    job.elapsed+=dt;
    const u=job.elapsed/job.duration;
    if(u>=1)return null;
    // 前 18% 高频震颤屈曲；矮房原地坐塌，中高楼朝受损侧 37°~54° 定向侧倾并分段砸出砸落带。
    const shudder=(1-ease(u/.85))*Math.sin(job.elapsed*54)*(.07+.08*Math.min(1,u*5));
    const dropPhase=Math.max(0,(u-.09)/.91);
    const drop=job.height*(job.topple?.72:.92)*Math.pow(dropPhase,2.05);
    const maxLean=job.topple?clamp(.62+job.height*.004,.65,.94):Math.min(.33,9.4/Math.max(6,job.height));
    const lean=ease(u*1.12)*maxLean;
    return {lean,drop,shudder,progress:clamp((u-.42)/.55,0,1)};
  }
  function corridor(job,progress,hit){
    const end=Math.ceil(progress*job.steps);
    if(job.nextStep>=end)return;
    const {b,cx,cz,dir,fromRat}=job;
    const ux=Math.cos(dir),uz=Math.sin(dir);
    const halfSpan=(Math.abs(ux)*b.w+Math.abs(uz)*b.d)*.5;
    const r=clamp(Math.min(b.w,b.d)*.42,2.6,4.8);
    while(job.nextStep<end){
      const d=halfSpan+1.5+4.2*job.nextStep++;
      hit(job,{x:cx+ux*d,z:cz+uz*d,y:.45,base:0,scope:'street',fromRat},r);
    }
  }
  function shock(at,r,dir,playerBase,sameLevel){
    const {x:ax,z:az}=at;
    if(!G.over&&!G.inHole&&!G.inPipe&&sameSurface(at,'street',playerBase,1.3)){
      const rdx=rat.x/TILE-ax,rdz=rat.y/TILE-az,rd=Math.hypot(rdx,rdz);
      if(rd<r+1.6){
        const a=rd>.05?Math.atan2(rdz,rdx):dir;
        const k=1-rd/(r+1.6);
        rat.vx+=Math.cos(a)*(260+220*k);
        rat.vy+=Math.sin(a)*(260+220*k);
        rat.dazed=Math.max(rat.dazed||0,.78);
        G.shake=Math.max(G.shake,1.15);G.shakeT=.32;
      }
    }
    const x=ax*TILE,y=az*TILE,rad=(r+1.2)*TILE;
    for(const list of [G.npcs,G.cats,G.owners])for(const e of list){
      if(e.dead||e.vehicleSeat||Math.hypot(e.x-x,e.y-y)>rad||!sameLevel(e,at,1.3))continue;
      const a=Math.atan2(e.y-y,e.x-x);
      launchImpulse(e,{vx:Math.cos(a)*260,vy:Math.sin(a)*260,vz:4.6,z:.2,spin:5,rot:0,t:0});
      e.state=e.houseId!==undefined?'downed':'launched';
      if(e.downT!==undefined)e.downT=Math.max(e.downT,2.6);
      if(e.stun!==undefined)e.stun=Math.max(e.stun,1.8);
    }
  }
  return {heightOf,begin,advance,corridor,shock};
})();
