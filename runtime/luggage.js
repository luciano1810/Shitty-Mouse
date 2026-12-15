// T1 uses unrotated floor coordinates. A transfer case moves along the clear
// east aisle between the two carousels. It never calls the floor/teleport APIs.
const Luggage=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT,t=TIDE_SITE.terminal;
  const x=TIDE_T1.baggage,ends=TIDE_T1.feeds,ivory=0xf9e9c8,blue=0x14364a,amber=0xf8b63a;
  const atFloor=lv=>TIDE_FRAME.inside()&&G.inBuilding.level===lv&&!G.inBuilding.riding&&!rat.stairway;
  const vip=(u,v)=>u>=55&&u<67&&v>=30&&v<40;
  const ready=n=>n&&!n.dead&&!n.burning&&!n.launched&&!['downed','slip','rage','chase','flee'].includes(n.state);
  const here=()=>[rat.x/TILE-t.x0,rat.y/TILE-t.y0];
  function state(s=TIDE_AIRPORT.state()){
    return s.luggage??={z:ends[0],to:1,ride:false,lift:0,belt:{},announce:0,called:false,scan:null,vipAt:-10};
  }
  function nearby(add){
    const a=state();
    add(a.ride?'unpack':'hideInBag',x,a.z,null,'',1.43,0,true);
  }
  function stop(a,note){
    a.ride=false;
    if(note)UI3.toast(note,'info',2.2);
  }
  function use(exit){
    const a=state(),[u,v]=here();
    if(!atFloor(0)||G3.catchState()||Math.hypot(u-x,v-a.z)>1.55)return false;
    if(exit||a.ride){stop(a,'已从箱子溜走');return true;}
    a.ride=true;a.start=G.t;a.boarding=true;a.stuck=0;
    rat.vx=rat.vy=0;
    UI3.toast('混入托运行李，送往 '+(1+a.to)+' 号转盘。移动即可跳出。','info',2.5);
    sfx.click();
    return true;
  }
  function advance(a,dt){
    if(Math.hypot(rat.vx,rat.vy)>7||rat.dashT>0||rat.spray||rat.charging||G3.catchState()||G.t-a.start>7){
      stop(a);return;
    }
    const [u,v]=here(),dest=a.boarding?a.z:ends[a.to],dx=x-u,dz=dest-v;
    const d=Math.hypot(dx,dz),step=Math.min(d,dt*(a.boarding?4.2:3.25));
    if(d>.001){
      rat.ang=Math.atan2(dz,dx);
      CONTACT3.move(rat,dx/d*step*TILE,dz/d*step*TILE,11);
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
        CITY_NEWS.special('bagTrip');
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
      UI3.toast('贵宾休息室   「麻烦换一块地毯。照旧，记公司账。」','info',3.6);
    }else if(atFloor(0)){
      const o=CITYGAME.current()?.plan?.objs.find(o=>o.terminal==='carousel'&&!o.broken&&!o._hidden&&
        Math.hypot(Math.max(0,Math.abs(p.x/TILE-o.x-o.w/2)-6.22),p.y/TILE-o.y-o.h/2)<3.63);
      if(!o||a.belt[o.number])return;
      const i=G.poops.indexOf(p);
      if(i<0)return;
      // The original pile leaves the walkable floor. No second drop, fee or hit.
      G.poops.splice(i,1);
      a.belt[o.number]={at:G.t,u:u-50.5,v:v-ends[o.number-1],next:G.t+1,count:0};
      UI3.toast(o.number+' 号转盘   新增一件无主行李','info',2.2);
    }
  }
  function emit(kind,data){
    if(!TIDE_FRAME.inside()||!G.running||G.over)return;
    if(kind==='drop'&&data.p&&!data.escaping)deposit(data.p);
    if(kind==='npcSlip'&&data.n?.loungeGuest)UI3.toast('「刚才只是换了个坐姿。」','info',2.6);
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
    if(!G.running||G.over||G3.paused||!TIDE_FRAME.inside()||dt<=0)return;
    const a=state();
    if(!atFloor(0)){a.ride=false;a.lift=0;}
    if(a.ride)advance(a,dt);
    a.lift=clamp(a.lift+(a.ride&&!a.boarding?1:-1)*dt*1.86,0,.315);
    if(a.announce&&G.t>=a.announce){
      a.announce=0;
      if(atFloor(1)){
        const now=AU.now();
        for(const [i,f] of [659,880,1319].entries())AU.tone(now+i*.145,f,f,.31,'sine',.067,AU.bus('ui'));
        UI3.toast('登机广播   寻找身高约十五厘米、未穿衣物的旅客。','info',5);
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
  function carousel(o,tasks,path,len){
    const g=branch(o.group,'无主行李'),k=new Kit(g,0);
    for(let i=0;i<4;i++){
      const r=.48-.092*i;
      k.ellipse(.024*i,.084+i*.087,0,r,.184,r*.86,0x824728+i*0x0e0905,'matte');
    }
    k.beam([-.11,.11,0],[-.18,.51,0],.009,ivory);
    k.box(-.18,.476,0,.199,.124,.018,amber);
    k.box(-.18,.473,.011,.146,.026,.001,blue);
    k.finish();
    tasks.push((time,s)=>{
      const b=s.luggage?.belt[o.number];
      g.visible=!!b&&!o.broken;
      if(!g.visible){if(b)b.x=null;return;}
      if(b.slot==null){
        let distance=Infinity;
        for(let i=0;i<10;i++){
          const d=(i+.5)*len/10,[u,v]=path(d+time*.58+o.number*6);
          const gap=Math.hypot(u-b.u,v-b.v);
          if(gap<distance){distance=gap;b.slot=d;}
        }
      }
      const [u,v,yaw]=path(b.slot+time*.58+o.number*6),f=clamp((time-b.at)/.49,0,1);
      b.x=u;b.z=v;
      g.position.set(b.u+(u-b.u)*f,.606*f+.62*Math.sin(f*PI),b.v+(v-b.v)*f);
      g.rotation.y=yaw;
    });
  }
  function arrivals(root,tasks){
    const host=branch(root,'接机牌'),h=new Kit(host,0);
    h.box(0,0,0,1.04,.441,.04,amber);
    h.sign(0,0,.023,.987,.39,'鼠先生','MR. MOUSE',0,'#173747');
    h.finish();
    const bag=branch(root,'托运接驳箱'),k=new Kit(bag,0);
    k.box(0,.142,0,.795,.126,.671,blue);
    for(const sign of [-1,1]){
      k.box(sign*.387,.302,0,.055,.31,.661,amber);
      k.box(0,.302,sign*.304,.786,.31,.058,amber);
      k.box(0,.447,sign*.31,.804,.031,.071,blue);
      for(const end of [-1,1])k.cyl(sign*.322,.087,end*.246,.082,.055,blue,'rubber',0,PI/2);
    }
    k.sign(-.418,.308,0,.513,.203,'托运','01  ↔  02',-PI/2);
    k.finish();
    const lid=branch(bag,'开箱',.38,.453,0),l=new Kit(lid,0);
    l.box(-.38,0,0,.823,.079,.688,amber);
    l.box(-.38,-.04,0,.709,.021,.575,blue);
    l.box(-.38,-.057,0,.08,.019,.571,ivory);
    l.finish();
    tasks.push((time,s)=>{
      const a=state(s),n=atFloor(0)&&G.npcs.find(n=>n.welcomesMouse);
      host.visible=!!n&&ready(n);
      if(host.visible){
        host.position.set(n.x/TILE-t.x0+Math.cos(n.ang)*.34,1.16+.016*Math.sin(time*2),n.y/TILE-t.y0+Math.sin(n.ang)*.34);
        host.rotation.y=PI/2-n.ang;
      }
      bag.position.set(x,.008,a.z);
      lid.rotation.z=-1.79+a.lift*2.2;
    });
  }
  // Side-on fluoroscope, drawn on the scanner itself with luminous geometry.
  // The animated line scans the vertebrae, two pairs of legs and a cheese wedge.
  function scanner(o,tasks,lane){
    const frame=branch(o.group,'安检成像',-.35,2.69,-.93,-PI+.61);
    const k=new Kit(frame,0);
    k.box(0,-.5,0,.093,.39,.082,blue);
    k.box(0,0,0,1.816,1.05,.117,blue);
    k.box(0,0,.061,1.727,.961,.016,0x0a2536,'emit');
    for(let i=-8;i<=8;i++)k.box(i*.1,0,.071,.003,.911,.001,0x17404c,'emit');
    for(let i=-4;i<=4;i++)k.box(0,i*.1,.071,1.676,.003,.001,0x17404c,'emit');
    k.sign(0,.39,.076,1.59,.126,'T1    /    X-RAY    0'+(1+TIDE_T1.screening.indexOf(lane)),'',0,'#113947','#98f7e9',null);
    k.finish();
    const image=branch(frame,'鼠类骨架与奶酪',0,0,.083),m=new Kit(image,0);
    const bone=0xb9fff7,shadow=0x629eaf;
    const point=(x,y,r,c=bone,z=0)=>m.ellipse(x,y,z,r*2,r*2,.007,c,'emit');
    function line(points,r=.009,c=bone){
      for(let i=1;i<points.length;i++)m.beam([...points[i-1],0],[...points[i],0],r,c,'emit');
    }
    const spine=[];
    for(let i=0;i<=16;i++){
      const u=i/16,bx=-.34+.754*u,by=.112+.109*Math.sin(u*PI);
      spine.push([bx,by]);point(bx,by,.02);
      if(i<10)line([[bx,by],[bx+.026,by-.078],[bx+.011,by-.152],[bx-.039,by-.21]],.007);
    }
    line(spine);
    const tail=[];
    for(let i=0;i<=17;i++){
      const v=i/17,u=.408+.39*Math.sin(v*2.44),w=.108-.403*v+.036*Math.sin(v*6.28);
      tail.push([u,w]);point(u,w,.015-v*.009);
    }
    line(tail,.006,shadow);
    m.ellipse(-.46,.107,0,.276,.219,.009,bone,'emit');
    line([[-.52,.145],[-.684,.014],[-.578,-.019],[-.457,.018]],.022);
    point(-.511,.115,.045,blue,.012);
    point(-.379,.154,.026,blue,.012);
    line([[-.648,.012],[-.651,-.043]],.013);
    m.ellipse(.356,.058,0,.165,.119,.009,bone,'emit',0,0,-.44);
    for(const shift of [-.092,0]){
      const c=shift?shadow:bone;
      for(const leg of [[[-.301,.1],[-.21+shift,-.064],[-.345+shift,-.237]],
        [[.367,.056],[.211+shift,-.104],[.399+shift,-.201],[.284+shift,-.302]]]){
        line(leg,.013,c);
        const [u,v]=leg.at(-1);
        for(const [i,j] of leg)point(i,j,.021,c);
        for(let toe=0;toe<3;toe++)line([[u,v],[u-.09,v-.016-toe*.013]],.007,c);
      }
    }
    m.panel([[-.079,-.136,.018],[.16,-.136,.018],[.149,.021,.018]], [0,0,1],.006,amber,'emit');
    for(const [u,v] of [[.019,-.102],[.113,-.035],[.102,-.105]])point(u,v,.015,0x9a5108,.027);
    m.finish();
    const cursor=branch(image,'扫描线'),beam=new Kit(cursor,0);
    beam.box(0,-.05,.04,.008,.706,.002,0x3fe3cd,'emit');beam.finish();
    const bag=branch(frame,'旅客随身行李',0,0,.083),film=new Kit(bag,0);
    film.box(0,-.065,0,.885,.492,.011,0x29899a,'emit');
    film.box(0,-.065,.01,.818,.432,.011,0x104460,'emit');
    for(const sign of [-1,1]){
      film.box(.139*sign,.206,0,.034,.106,.008,0x76dac9,'emit');
      film.box(.312*sign,-.069,.021,.023,.436,.01,0x55c9ba,'emit');
    }
    film.box(0,.245,0,.304,.028,.008,0x76dac9,'emit');
    film.box(-.163,-.027,.024,.153,.25,.009,0xf5be68,'emit',0,0,.17);
    film.ellipse(.123,-.059,.024,.201,.195,.009,0x8cded9,'emit');
    film.finish();
    const stripe=branch(bag,'扫描线'),lineKit=new Kit(stripe,0);
    lineKit.box(0,-.03,.04,.012,.69,.002,0x3fe3cd,'emit');lineKit.finish();
    tasks.push((time,s)=>{
      const a=s.luggage?.scan;
      image.visible=!!a&&a.lane===lane&&time-a.at<13&&!o.broken;
      if(image.visible)cursor.position.x=.79*Math.sin((time-a.at)*3.28-PI/2);
      bag.visible=!image.visible&&!o.broken&&TIDE_PASSENGERS.scanning(lane);
      if(bag.visible)stripe.position.x=.53*Math.sin(time*3.92);
    });
  }
  return {update,emit,call,scan,vip,staff,nearby,use,lift,arrivals,scanner,carousel};
})();
