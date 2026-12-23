// T1 uses unrotated floor coordinates. A transfer case moves along the clear
// east aisle between the two carousels. It never calls the floor/teleport APIs.
function terminalLuggage({game,inside,session,contacts,special,world,scanning,toast}){
  const t=TIDE_SITE.terminal,x=TIDE_T1.baggage,ends=TIDE_T1.feeds;
  const atFloor=lv=>inside()&&G.inBuilding.level===lv&&!G.inBuilding.riding&&!rat.stairway;
  const vip=(u,v)=>u>=55&&u<67&&v>=30&&v<40;
  const ready=n=>n&&NpcRoster.mobile(n)&&!['rage','chase','flee'].includes(n.state);
  const here=()=>[rat.x/TILE-t.x0,rat.y/TILE-t.y0];
  function state(s=session.state()){
    return s.luggage??={z:ends[0],to:1,ride:false,lift:0,belt:{},announce:0,called:false,scan:null,vipAt:-10};
  }
  function nearby(add){
    const a=state();
    add(a.ride?'unpack':'hideInBag',x,a.z,null,'',1.43,0,true);
  }
  function stop(a,note){
    a.ride=false;
    if(note)toast(note,'info',2.2);
  }
  function use(exit){
    const a=state(),[u,v]=here();
    if(!atFloor(0)||game.catchState()||Math.hypot(u-x,v-a.z)>1.55)return false;
    if(exit||a.ride){stop(a,'已从箱子溜走');return true;}
    a.ride=true;a.start=G.t;a.boarding=true;a.stuck=0;
    rat.vx=rat.vy=0;
    toast('混入托运行李，送往 '+(1+a.to)+' 号转盘。移动即可跳出。','info',2.5);
    sfx.click();
    return true;
  }
  function advance(a,dt){
    if(Math.hypot(rat.vx,rat.vy)>7||rat.dashT>0||rat.spray||rat.charging||game.catchState()||G.t-a.start>7){
      stop(a);return;
    }
    const [u,v]=here(),dest=a.boarding?a.z:ends[a.to],dx=x-u,dz=dest-v;
    const d=Math.hypot(dx,dz),step=Math.min(d,dt*(a.boarding?4.2:3.25));
    if(d>.001){
      rat.ang=Math.atan2(dz,dx);
      contacts.move(rat,dx/d*step*TILE,dz/d*step*TILE,11);
    }
    const [nx,nz]=here();
    a.stuck=Math.hypot(nx-u,nz-v)<step*.2?a.stuck+dt:0;
    if(a.stuck>.32||Math.abs(nx-x)>.35&&!a.boarding){stop(a,'托运通道受阻，行李就地开箱。');return;}
    if(!a.boarding)a.z=nz;
    if(Math.hypot(nx-x,nz-dest)<.035){
      if(a.boarding){a.boarding=false;sfx.click();}
      else{
        stop(a,(a.to+1)+' 号转盘已送达。请本人领取本人。');
        a.to=1-a.to;sfx.click();
        special('bagTrip');
      }
    }
    if(!a.boarding)rat.hidden=Math.max(rat.hidden||0,.18);
  }
  function lift(){
    return atFloor(0)?state().lift:0;
  }
  function say(n,line){
    if(!ready(n))return;
    n.bubble={txt:line,life:2.6,max:2.6};
  }
  function staff(plan){
    const passengers=G.npcs.filter(n=>n.dailyRole==='passenger');
    if(!plan.level){
      const host=passengers.filter(n=>n.kindName==='接机人').at(-1);
      if(host){
        host.welcomesMouse=true;host.post.phone=false;
        host.floorRole[2]='鼠先生？您本人比证件照小得多。';
      }
      for(const n of passengers)if(n.kindName==='提取行李的旅客'){
        n.claimNumber=n.y/TILE-plan.y0<21?1:2;
      }
      return;
    }
    const guest=passengers.find(n=>vip(n.x/TILE-plan.x0,n.y/TILE-plan.y0));
    if(!guest)return;
    guest.loungeGuest=true;guest.persona=NPC_PERSONAS.cold;
    guest.floorRole[2]='商务舱可以改签，体面不行。';
    Object.assign(guest.look,{top:'suit',topLabel:TOP_TYPES.suit.label,shirt:'#22384e',pants:'#212937',
      pattern:'solid',prop:'none',hasUmb:false,bag:false,phone:false,apron:false});
    guest.look.sig=npcLookKey(guest.look);
  }
  function deposit(p){
    const u=p.x/TILE-t.x0,v=p.y/TILE-t.y0;
    const a=state();
    if(atFloor(1)&&vip(u,v)){
      if(G.t-a.vipAt<6)return;
      a.vipAt=G.t;
      const n=G.npcs.find(n=>n.loungeGuest);
      if(ready(n)){
        npcLook(n,p.x,p.y,.62,2.5);
        say(n,'不要紧，皮鞋可以抛光。');
      }
      toast('贵宾休息室   「麻烦换一块地毯。照旧，记公司账。」','info',3.6);
    }else if(atFloor(0)){
      const o=world.current()?.plan?.objs.find(o=>o.terminal==='carousel'&&!o.broken&&!o._hidden&&
        Math.hypot(Math.max(0,Math.abs(p.x/TILE-o.x-o.w/2)-TerminalCarousel.l),p.y/TILE-o.y-o.h/2)<3.63);
      if(!o||a.belt[o.number])return;
      const i=G.poops.indexOf(p);
      if(i<0)return;
      // The original pile leaves the walkable floor. No second drop, fee or hit.
      G.poops.splice(i,1);
      a.belt[o.number]={at:G.t,u:u-50.5,v:v-ends[o.number-1],next:G.t+1,count:0};
      toast(o.number+' 号转盘   新增一件无主行李','info',2.2);
    }
  }
  function emit(kind,data){
    if(!inside()||!G.running||G.over)return;
    if(kind==='drop'&&data.p&&!data.escaping)deposit(data.p);
    if(kind==='npcSlip'&&data.n?.loungeGuest)toast('「刚才只是换了个坐姿。」','info',2.6);
  }
  function scan(){
    const a=state(),[u]=here();
    a.scan={at:G.t,lane:TIDE_T1.screening.reduce((best,lane)=>Math.abs(u-lane)<Math.abs(u-best)?lane:best)};
  }
  function call(){
    const a=state();
    if(a.called)return;
    a.called=true;a.announce=G.t+3.7;
  }
  function update(dt){
    if(!G.running||G.over||game.paused||!inside()||dt<=0)return;
    const a=state();
    if(!atFloor(0)){a.ride=false;a.lift=0;}
    if(a.ride)advance(a,dt);
    a.lift=clamp(a.lift+(a.ride&&!a.boarding?1:-1)*dt*1.86,0,.315);
    if(a.announce&&G.t>=a.announce){
      a.announce=0;
      if(atFloor(1)){
        const now=AU.now();
        for(const [i,f] of [659,880,1319].entries())AU.tone(now+i*.145,f,f,.31,'sine',.067,AU.bus('ui'));
        toast('登机广播   寻找身高约十五厘米、未穿衣物的旅客。','info',5);
      }
    }
    if(!atFloor(0))return;
    for(const number of [1,2]){
      const b=a.belt[number];
      if(!b||G.t<b.next||b.count>=3||b.x==null)continue;
      b.next=G.t+4;
      const n=G.npcs.find(n=>n.claimNumber===number);
      if(!ready(n))continue;
      npcLook(n,(t.x0+50.5+b.x)*TILE,(t.y0+ends[number-1]+b.z)*TILE,.52,2.1);
      say(n,['棕色。一个。对得上。','等等，我的有轮子。','再看一圈，保险点。'][b.count++]);
    }
  }
  const {arrivals,scanner,carousel}=luggageModel({state,atFloor,ready,scanning});
  return {update,emit,call,scan,vip,staff,nearby,use,lift,arrivals,scanner,carousel};
}
