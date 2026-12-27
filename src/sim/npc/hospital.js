// 病床占用跟随真实楼层名单。预览和进门共用一轮收治，连续可见期间不换人。
const HospitalCare=(()=>{
  const cases={
    surgery:[.55,'手术患者',''],
    scan:[.45,'检查患者',''],
    emergency:[.64,'急诊患者','家里人已经去办手续了。'],
    treatment:[.56,'治疗患者','护士刚才来换过药了。'],
    observation:[.62,'留观患者','我还要在这里观察一会儿。'],
    day:[.68,'日间患者','输完这袋液就可以回家了。'],
    ward:[.67,'住院患者','家属在楼下取药，我在这儿歇会儿。']
  };
  // 病床、CT 滑台和手术台的承载面均以楼板为零。朝向指向脚端。
  function berth(o){
    const op=o.care==='surgery',scan=o.care==='scan';
    return {x:o.centerX,z:o.centerZ-(scan?.86:0),ang:op?Math.PI/2:-Math.PI/2,
      height:op?1.0725:scan?1.144:o.care==='emergency'?.832:.956};
  }
  function attending(n){
    const job=n.post,patient=job?.patient;
    return !!(patient&&patient.post?.type==='patient'&&!patient.post.leaving&&!patient.post.drop&&
      RoomShifts.onDuty(patient)&&RoomShifts.onDuty(n)&&!n.shiftExit&&
      Math.hypot(n.x-job.x,n.y-job.y)<.18*TILE);
  }
  // 卧床者仍走通用的情绪、伤害和感知更新。躺着时由病床承载，不从地面解碰撞。
  function patient(n,dt,background){
    const j=n.post;
    if(!j.fixture||j.fixture.thrown||j.fixture._hidden||j.fixture.destroyed||AssetDamage.broken(j.fixture)){
      // 担架被挪走或击毁，沿原高度下落，交还通用倒地和起身流程。
      j.drop=(j.drop||0)+dt;
      if(j.height>4.9*j.drop*j.drop)return true;
      n.post=null;n.activity=null;
      if(!n.burning&&!n.onFire){
        n.state='downed';n.downT=1.55;n.getUp=0;n.t=0;
      }
      return false;
    }
    if(j.leaving||n.burning||n.onFire||n.state!=='walk'){
      // 从床上撑起、移到预留落脚点，再交回寻路。始终使用同一名 NPC。
      j.leaving=Math.min(1,(j.leaving||0)+dt*1.16);
      const k=clamp((j.leaving-.28)/.6,0,1),u=k*k*(3-2*k);
      n.x=j.x+(j.exitX-j.x)*u;n.y=j.y+(j.exitY-j.y)*u;
      n.ang=j.ang+Math.atan2(Math.sin(j.exitAng-j.ang),Math.cos(j.exitAng-j.ang))*u;
      if(j.leaving<1)return true;
      n.post=null;n.activity=null;n.path=[];n.pathT=0;n.vx=n.vy=0;
      return false;
    }
    n.vx=n.vy=n.walkSpeed=0;n.ang=j.ang;
    if(j.asleep)n.alarm=null;
    j.clock+=dt;
    n.activity=j.care;
    if(!j.asleep&&!background){
      const d=Math.hypot(n.x-rat.x,n.y-rat.y);
      npcObserve(n,d,dt,d<170&&!G.inHole&&G.floor===n.floor);
      if(n.seesRat&&n.evidence>=1)npcLook(n,rat.x,rat.y,.28,.6);
    }
    return true;
  }
  function height(j){
    const k=clamp(((j.leaving||0)-.58)/.42,0,1);
    return Math.max(0,j.height*(1-k*k*(3-2*k))-4.9*(j.drop||0)**2);
  }
  return {cases,berth,attending,patient,height};
})();
