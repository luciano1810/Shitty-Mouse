// 地面机关共用一个当前楼层。逻辑坐标使用模拟像素，模型使用米。
// 污物的派生物共享原始来源且不再传播，不独立扣料、计费或推进排便任务。
const Pranks=(()=>{
  'use strict';
  const P=Math.PI, T=TILE, px=(x,y)=>({x:x*T,y:y*T}), gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const place=o=>px(o.seatX??o.x+(o.w||1)/2,o.seatZ??o.y+(o.h||1)/2);
  const step=(o,a,d)=>({x:o.x+Math.cos(a)*d,y:o.y+Math.sin(a)*d});
  const visible=(a,b,ignore)=>CONTACT3.ready?CONTACT3.sight(a.x,a.y,b.x,b.y,ignore):lineOfSight(a.x,a.y,b.x,b.y);
  const open=(a,r=10)=>CONTACT3.ready?!CONTACT3.blocked(a.x,a.y,r,G.floor,.55):!isBlockedAt(a.x,a.y,r);
  const local=o=>o&&o.floor===G.floor&&!o.rail&&o.deckY==null&&!o.dead&&!o.launched;
  const allowed=()=>G.running&&G3.started&&!G.over&&!G3.paused&&!G.inPipe&&!G.inHole&&!G.fall&&
    !G.inBuilding?.riding&&!rat.stairway&&!rat.deck&&!BAYRAIL.active()&&!G3.catchState();
  const now=()=>G.t;
  const tell=(o,s)=>addText(o.x,o.y-32,s,'#ffe192',15);
  const sound=(o,id='click')=>AU.playEvent(id,{x:o.x,y:o.y,gain:.53});
  const announce=(kind,data={})=>Comedy.emit(kind,data);
  let world,run,used,dirty,fan,panels;
  const cache=new Map();
  const ink=0x273343,white=0xfff1d3,teal=0x1d8c91,saffron=0xffb831,berry=0xc74657,brown=0x6d391e;

  // 每种模型只烘焙一次。活动房间只保留短时演出和仍有用的物件。
  function model(key,build){
    if(!cache.has(key)){
      const parts=[];
      const box=(c,x,y,z,w,h,d,ry=0,rz=0,rx=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
      const disc=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,16),c,x,y,z);
      const dot=(c,x,y,z,rx,ry,rz)=>RIG.addPart(parts,RIG.sphG(1,10,7),c,x,y,z,0,0,0,rx,ry,rz);
      build(box,disc,dot);
      cache.set(key,new THREE.Mesh(RIG.bake(parts),new THREE.MeshLambertMaterial({vertexColors:true})));
    }
    const m=cache.get(key).clone();
    m.name='潮湾 · '+key;
    world.root.add(m);
    return m;
  }
  function position(m,o,h=0,a=0){
    m.position.set(o.x/T,h,o.y/T);m.rotation.y=-a;
    return m;
  }
  function fx(m,life,draw){
    const q=world.effects;
    if(q.length>=88)world.root.remove(q.shift().m);
    q.push({m,life,start:now(),draw});
  }
  function tickFX(){
    const {effects,root}=world;
    for(let i=effects.length-1;i>=0;i--){
      const e=effects[i],u=(now()-e.start)/e.life;
      if(u>=1){root.remove(e.m);effects.splice(i,1);}
      else if(e.draw)e.draw(e.m,u);
    }
  }
  function splash(o,n=7){burst(o.x,o.y,n,'#bf7741',95);sound(o,'splat');}
  function spot(o,angle,scale=1){
    const ground=G.inBuilding||G.floor?0:CITYGAME.groundYAt(o.x,o.y)||0;
    const m=position(model('泥脚印',(box,disc,dot)=>{
      dot(brown,.05,0,0,.09,.008,.049);
      dot(0x58301d,-.077,0,0,.037,.008,.042);
      dot(brown,-.016,0,.027,.039,.007,.02);
    }),o,ground+.027,angle);
    m.scale.setScalar(scale);
    fx(m,14,(m,u)=>{if(u>.76)m.scale.setScalar(scale*(1-u)/.24);});
  }
  function spill(src,o,r,ang,cleaner=null){
    if(!src||!local(src)||!open(o,4)||G.poops.length>=POOP_MAX-5||
        G.poops.reduce((n,p)=>n+Number(!!p.prank&&p.grip>0),0)>=34)return;
    const p={x:o.x,y:o.y,type:src.type||'normal',r,seed:now(),fromRat:true,
      floor:G.floor,trail:true,prank:true,trailGroup:src.trailGroup??src,trailAngle:ang,
      life:0,fresh:1,washed:0,grip:1,smear:.71,hot:.55,slipLife:9,runny:.5};
    if(cleaner)p.moppedBy=cleaner;
    Evidence.attach(p,src);
    Stains.add(p);
    return p;
  }
  // 鞋底的印迹按实际步幅落地。跨过敞开的商场门时，沿用同一名行人。
  function soil(n,p,mop){
    if(!local(n)||!local(p)||!p.fromRat||p.prank||n.altitude||n.role==='dog'||n.rail)return;
    if(!mop&&dirty.get(n)?.mop)return;
    dirty.set(n,{p,mop,x:n.x,y:n.y,i:0,end:now()+(mop?9:13),left:mop?7:15});
  }
  function print(n){
    if(n.prankVisitor&&n.post?.prankWalk&&
       (gap(n,n.post)<10||n.post.until<now()))n.post=null;
    const q=dirty.get(n);
    if(!q)return;
    if(!local(n)||now()>q.end||n.onFire||n.burning){dirty.delete(n);return;}
    const d=gap(n,q);
    if(n.state==='slip'||n.seatMix||d>2*T){q.x=n.x;q.y=n.y;return;}
    if(d<(q.mop?.43:.36)*T)return;
    const a=Math.atan2(n.y-q.y,n.x-q.x),o=step(q,a+P/2,(q.i%2?1:-1)*(q.mop?6:3));
    q.x=n.x;q.y=n.y;q.i++;
    if(q.mop){
      const trace=spill(q.p,o,10+q.i*2.35,a,n);
      if(trace&&q.i===1){tell(n,'拖把开始上色了');announce('dirtyMop',{p:q.p});}
    }else{
      spot(o,a,1.15-q.i*.037);
      if(q.i===3)announce('footprints',{p:q.p});
      if(q.i%5===0)spill(q.p,o,10,a);
    }
    if(!--q.left)dirty.delete(n);
  }
  const isMallHub=b=>!!(b&&(b.complex||(b.kind==='mall'&&(b.district==='commercial'||b.district==='cape-strand')&&b.floorCount>=4)));
  function enterMall(plan,street){
    if(!street||!dirty||run!==G.pursuit||(!plan.atrium&&!isMallHub(plan.building))||plan.level||!plan.spawn)return;
    const end=plan.spawn;
    if(gap(end,rat)>1.65*T)return;
    const n=street.npcs.find(a=>{
      const q=dirty.get(a);
      return q&&!q.mop&&local(a)&&!a.post&&!a.fromCrowd&&!a.meeting&&q.end>now()&&
        !a.burning&&!a.onFire&&!a.seatMix&&['walk','notice','curious','watch'].includes(a.state)&&
        gap(a,end)<1.8*T&&visible(a,end)&&open(a,11);
    });
    if(!n)return;
    // 不搬运演员。门口已经踩过同一片地面的路人，过门后才交给室内模拟。
    street.npcs.splice(street.npcs.indexOf(n),1);
    G.npcs.push(n);
    n.prankVisitor=true;n.path=[];n.pathT=0;
    const inward=({W:0,E:P,S:-P/2,N:P/2})[plan.entrance.dir]??0;
    const target=step(end,inward,T*2.7);
    if(open(target,11))n.post={...target,ang:inward,type:'queue',clock:0,duration:6,prankWalk:true,until:now()+4};
  }
  function exitMall(street){
    if(!street)return;
    for(let i=G.npcs.length-1;i>=0;i--){
      const n=G.npcs[i];
      if(!n.prankVisitor||n.dead||!local(n)||gap(n,rat)>T*1.6)continue;
      G.npcs.splice(i,1);street.npcs.push(n);n.prankVisitor=false;n.post=null;n.path=[];
    }
  }

  function cleaner(){
    const r={...px(HX(18.8),HY(12.6)),floor:0,speed:0,angle:0,ride:null,index:0,t:0};
    r.body=position(model('自动保洁 · 01',(box,disc,dot)=>{
      disc(ink,0,.053,0,.316,.087);disc(white,0,.11,0,.308,.052);
      disc(teal,-.163,.139,0,.066,.015);box(ink,.285,.083,0,.057,.058,.22);
      for(const z of [-.064,.064])dot(0x64efdd,.313,.086,z,.009,.014,.018);
      for(const a of [-.7,0,.7])box(teal,.179,.017,-.227,.055,.023,.29,a);
    }),r);
    // 四条来回的客厅清扫带；每个折点均在客厅内，绕过茶几与电视柜。
    r.path=[[21.4,12.6],[21.4,10.2],[18.7,10.2],[18.7,11.1],[20.7,11.1],
      [20.7,12.1],[18.5,12.1],[18.5,13.2],[14.2,13.2],[14.2,14.1],[21.4,14.1],
      [21.4,13.2],[18.8,13.2],[18.8,12.6]].map(([x,y])=>px(HX(x),HY(y)));
    return r;
  }
  function sweep(r,dt){
    const target=r.path[r.index],d=gap(r,target),k=Math.min(1,dt*1.12*T/Math.max(.001,d));
    const x=r.x,y=r.y;
    CONTACT3.move(r,(target.x-x)*k,(target.y-y)*k,12);
    r.speed=Math.hypot(r.x-x,r.y-y)/dt;
    if(r.speed>1)r.angle=Math.atan2(r.y-y,r.x-x);
    r.t+=dt;
    if(d<3||r.speed<3||r.t>7){r.index=(r.index+1)%r.path.length;r.t=0;}
    position(r.body,r,.011,r.angle);
    const p=G.poops.find(p=>!p.prank&&p.fromRat&&local(p)&&p.grip>0&&p.fresh>0&&
      gap(p,r)<T&&Stains.contact(p,r,11));
    if(p&&!used.has(p)){
      used.add(p);p.grip--;r.source=p;r.until=now()+21;r.next=0;
      const fee=typeof bookIncident==='function'
        ? bookIncident('prankRobot',1800,null,{source:p,at:{x:r.x/T,z:r.y/T}})
        : '';
      tell(r,'清扫完成 0%！'+(fee?' '+fee:''),'#ffcf70',18);
      splash(r,14);G.shake=Math.max(G.shake||0,.45);G.shakeT=.12;
      addNoise(18,r.x,r.y);
      for(const n of [...(G.npcs||[]),...(G.owners||[])]){
        if(local(n)&&gap(n,r)<4.5*T){
          n.stinkUntil=Math.max(n.stinkUntil||0,now()+2.6);
          if(n.houseId===undefined&&typeof npcStartle==='function')npcStartle(n,1);
        }
      }
      announce('robot',{p});
    }
    if(r.source&&r.until>now()){
      r.next-=r.speed*dt;
      if(r.next<=0){
        spill(r.source,step(r,r.angle,-11),23,r.angle);r.next=T*.56;
      }
    }else if(r.source){tell(r,'全屋均匀覆盖');r.source=null;}
  }
  function sprayWall(p){
    if(!fan||fan.end<now()||fan.it.broken||!G.items.includes(fan.it)||gap(p,fan.it)>2.4*T||
       !visible(p,fan.it,fan.it))return;
    const dir=Math.atan2(p.y-fan.it.y,p.x-fan.it.x),grid=MAP[G.floor].grid;
    let total=0;
    for(let i=-10;i<=10;i++){
      const a=dir+i*.055,x=Math.cos(a),y=Math.sin(a);
      for(let k=.17;k<13;k+=.085){
        const u=p.x/T+x*k,v=p.y/T+y*k,cell=grid[Math.floor(v)]?.[Math.floor(u)];
        if(cell!=='#'&&cell!=null)continue;
        const horizontal=Math.floor(u-x*.085)!==Math.floor(u);
        const q=px(u-x*.10,v-y*.10);
        if(!visible(p,step(q,a,-5)))break;
        const h=.41+(i+10)*.021+.86*Math.sin(2.37*i)**2;
        const m=position(model('风扇甩出的泥点',(box,disc,dot)=>{
          dot(brown,0,0,0,.117,.121,.014);dot(0x874420,.094,.09,0,.059,.048,.015);
          dot(brown,-.046,-.102,0,.028,.165,.016);dot(brown,.151,-.071,0,.033,.027,.015);
        }),q,h,horizontal?P/2:0);
        m.scale.setScalar(1.17-Math.abs(i)*.05);
        fx(m,19);total++;break;
      }
    }
    if(total){
      const fee=typeof bookIncident==='function'
        ? bookIncident('prankFan',2400,null,{source:p,at:{x:p.x/T,z:p.y/T}})
        : '';
      tell(p,'开到三档全屋喷墙！'+(fee?' '+fee:''),'#ffba66',19);
      splash(p,24);G.shake=Math.max(G.shake||0,.65);G.shakeT=.16;
      addNoise(24,p.x,p.y);
      // 电扇把污物顺风糊到前方路人/住户/猫脸上，直接引发崩溃滑倒！
      for(const n of [...(G.npcs||[]),...(G.owners||[])]){
        if(!local(n)||gap(n,p)>6.5*T)continue;
        const a=Math.atan2(n.y-p.y,n.x-p.x);
        if(Math.abs(Math.atan2(Math.sin(a-dir),Math.cos(a-dir)))>.65)continue;
        n.stinkUntil=Math.max(n.stinkUntil||0,now()+3.5);
        n.poopCoat=Math.max(n.poopCoat||0,.75);
        if(n.houseId===undefined&&typeof npcStartle==='function')npcStartle(n,2);
        n.bubble={txt:'糊我一脸！！快关风扇！！',life:2.2,max:2.2};
      }
      announce('fanSplat',{p});
    }
  }

  // 只在已连通的净空里摆体验装置，不覆盖原有出入口、楼梯、电梯或中庭。
  function lane(length,prefer,r=.37){
    const p=world.plan,free=MAP[0].free,ends=[p.spawn,p.elevator?.approach,p.stairs?.approach].filter(Boolean);
    let best,score=Infinity;
    for(const tile of free){
      const x=tile.x-p.x0,y=tile.y-p.y0;
      if(x<0||y<0||x>=p.w||y>=p.h)continue;
      const c=px(tile.x+.5,tile.y+.5);
      if(ends.some(q=>gap(q,c)<1.5*T)||world.devices.some(q=>gap(q,c)<1.74*T))continue;
      for(const a of length?[0,P/2]:[0]){
        const rank=gap(c,prefer);
        if(rank>=score)continue;
        let ok=true;
        for(let i=-length/2;i<length/2+.2;i+=.45){
          const q=step(c,a,i*T);
          if(!open(q,r*T)||ends.some(e=>gap(e,q)<1.13*T)){ok=false;break;}
        }
        if(ok){best={...c,a};score=rank;}
      }
    }
    return best;
  }
  function add(key,q,label,m,height=0){
    if(!q)return;
    const item={...q,key,label,m};
    if(m)position(m,item,height,item.a||0);
    world.devices.push(item);
    return item;
  }
  function walkway(q,gym){
    if(!q)return;
    const length=gym?1.95:3.6,scale=length/3.6;
    const m=model(gym?'双人跑台':'中庭循环扶梯',(box,disc,dot)=>{
      box(ink,0,.047,0,length+.16,.088,1.16);
      for(const z of [-.556,.556]){
        box(teal,0,.089,z,length+.13,.13,.048);
        if(gym){
          box(ink,.85,.58,z,.07,1.05,.076);
          box(berry,.58,.94,z,.58,.068,.064);
        }else{
          for(const x of [-1.72,0,1.72])box(0x98acb3,x,.41+x*.053,z,.045,.72,.05);
          box(ink,0,.802,z,3.55,.08,.074,0,.053);
        }
      }
      if(gym){
        box(ink,.85,1.14,0,.16,.24,1.16);
        box(0x61e8b2,.76,1.17,0,.025,.118,.59);
        for(const z of [-.42,.42])dot(berry,.754,1.1,z,.029,.038,.038);
      }else for(const x of [-1.78,1.78])box(saffron,x,.113,0,.063,.046,1.07);
    });
    const b=add(gym?'gym':'belt',q,gym?'启动双人跑步机':'反转扶梯',m);
    b.length=length;b.steps=[];b.phase=0;b.dir=gym?-1:1;b.loads=[];
    const count=gym?7:12;
    for(let i=0;i<count;i++){
      const stepMesh=model('履带踏板',(box)=>{
        box(0x57616a,0,0,0,.293,.062,1.048);
        box(saffron,.119,.034,0,.029,.013,1.026);
        for(let j=-2;j<=2;j++)box(0x364552,0,.033,j*.17,.207,.009,.02);
      });
      stepMesh.scale.x=scale*12/count;
      b.steps.push(stepMesh);
    }
    return b;
  }
  function coordinates(b,q){
    const x=(q.x-b.x)/T,z=(q.y-b.y)/T,c=Math.cos(b.a),s=Math.sin(b.a);
    return [x*c+z*s,z*c-x*s];
  }
  const modulo=(v,d)=>(v%d+d)%d;
  // 老商场夹层使用另一套楼梯空间。污迹仍由 CITYGAME 持有和计时，
  // 带轮底下临时失去踩滑能力，重新露出时恢复原余量。
  function oldBelt(){
    const s=rat.stairway?.s;
    if(!s?.mall)return;
    for(const p of CITYGAME.transitPiles()){
      if(!p.fromRat||p.debris||p.fresh<=0)continue;
      if(!p.conveyor){
        const u=p.x/T-s.x;
        if(u<0||u>s.run||!(p.grip>0))continue;
        p.conveyor={start:now(),u};
        if(!p.trail)announce('escalator',{p});
      }
      const k=p.conveyor;
      if(!p.grip&&!k.under)continue;
      const u=modulo(k.u+(now()-k.start)*.87,s.run+.52);
      if(u>s.run){
        if(!k.under){k.grip=p.grip;k.under=true;p.grip=0;}
        p.deckY=-.65;
      }else{
        if(k.under){k.under=false;p.grip=k.grip;}
        p.x=(s.x+u)*T;
        p.deckY=Math.ceil(u/s.run*s.steps-.00001)*s.rise/s.steps+.01;
      }
    }
  }
  const treadHeight=(b,x)=>b.key==='gym'?.14:.152+(x+b.length/2)*.05;
  function beltTick(b,dt){
    const gym=b.key==='gym',speed=gym?(b.on>now()?4.6:0):.89;
    b.phase+=dt*speed*b.dir;
    b.steps.forEach((m,i)=>{
      const d=modulo(i*b.length/b.steps.length+b.phase,b.length)-b.length/2;
      position(m,step(b,b.a,d*T),treadHeight(b,d)-.037,b.a);
    });
    const [u,v]=coordinates(b,rat);
    if(Math.abs(u)<=b.length/2&&Math.abs(v)<.57&&allowed()&&!world.cart?.rider){
      rat.prankLift=treadHeight(b,u);
      if(!gym)CONTACT3.move(rat,Math.cos(b.a)*T*speed*b.dir*dt,Math.sin(b.a)*T*speed*b.dir*dt,11);
    }
    if(gym){
      if(!speed||!allowed()||Math.abs(u)>1.04||Math.abs(v)>.64)return;
      // 抵消向前的步幅，侧移和后退仍可下机；追上来的猫同样在带上追跑。
      for(const a of [rat,...G.cats]){
        if(a!==rat&&(!local(a)||a.state!=='chase'||a.slideT>0))continue;
        const [x,z]=coordinates(b,a);
        if(Math.abs(x)>1.16||Math.abs(z)>.66)continue;
        const c=Math.cos(b.a),s=Math.sin(b.a),v=a.vx*c+a.vy*s;
        if(v<=2||a.dashT>0||a.spray)continue;
        const backwards=Math.min(v,CFG.runSpeed*1.5)*dt;
        CONTACT3.move(a,-c*backwards,-s*backwards,a===rat?11:12);
        if(a!==rat){
          a.prankLift=.14;world.lifted.add(a);
          if(!b.pair){b.pair=true;tell(b,'本次追逐里程 0 米');announce('treadmill');}
        }
      }
      return;
    }
    for(const p of G.poops){
      if(!local(p)||p.debris||p.grip<=0||!p.fromRat||p.trail||b.loads.some(k=>k.p===p))continue;
      const [x,z]=coordinates(b,p);
      if(Math.abs(x)>1.8||Math.abs(z)>.55)continue;
      b.loads.push({p,pos:x+1.8,z});
      announce('escalator',{p});
    }
    b.loads=b.loads.filter(k=>{
      const p=k.p;
      if(!G.poops.includes(p)||p.fresh<=0||(!k.under&&p.grip<=0)){p.prankLift=0;return false;}
      k.pos=modulo(k.pos+b.dir*speed*dt,b.length+.46);
      const hidden=k.pos>b.length;
      if(hidden&&!k.under){k.grip=p.grip;p.grip=0;}
      if(!hidden&&k.under){p.grip=k.grip;sound(b,'turn');}
      k.under=hidden;
      const x=Math.min(k.pos,b.length)-b.length/2;
      const loc=step(step(b,b.a,x*T),b.a+P/2,k.z*T);
      Object.assign(p,loc,{prankLift:hidden?-.54:treadHeight(b,x)});
      return true;
    });
  }
  function revolving(q){
    if(!q)return;
    const frame=position(model('礼宾旋转门',(box,disc)=>{
      disc(0x9e8250,0,.032,0,.986,.043);
      for(const s of [-1,1])box(ink,0,1.02,s*.935,.104,2.04,.11);
      disc(teal,0,2.063,0,.998,.108);disc(saffron,0,2.136,0,.95,.035);
    }),q);
    const rot=model('三翼转门',(box,disc)=>{
      disc(ink,0,1,0,.051,1.99);
      for(let i=0;i<3;i++){
        const a=i*P*2/3;
        for(const h of [.106,.89,1.87])box(h===.89?saffron:ink,Math.cos(a)*.476,h,Math.sin(a)*.476,.872,.042,.035,-a);
        box(0x8ca6b4,Math.cos(a)*.91,1,Math.sin(a)*.91,.047,1.8,.041,-a);
      }
    });
    const b=add('door',q,'拨快旋转门',rot);b.angle=0;b.frame=frame;
    return b;
  }
  function spin(b,dt){
    const units=G.pursuit.map===MAP[G.floor]?G.pursuit.units:[];
    if(!b.rider&&b.cool<=now()){
      const a=G.cats.concat(G.owners,units).find(n=>local(n)&&!n.altitude&&n.role!=='tank'&&!n.onFire&&!(n.slideT>0||n.slipT>0)&&
        (n.state==='chase'||n.hunt||n.state==='hunt')&&gap(n,b)<T*.96&&visible(b,n));
      if(a){
        b.rider=a;b.until=now()+1.63;announce('turnstile');sound(b,'turn');
        if(once('转门'+Math.round(b.x)+'/'+Math.round(b.y))&&typeof bookIncident==='function'){
          const fee=bookIncident('prankDoor',1100,null,{at:{x:b.x/T,z:b.y/T}});
          tell(b,'旋转门夹人急停！'+(fee?' '+fee:''),'#ffe08a',17);
        }
      }
    }
    b.angle+=dt*(b.rider?7.71:b.boost>now()?5:1.05);
    position(b.m,b,0,b.angle);
    const a=b.rider;
    if(!a)return;
    if(!local(a)||gap(a,b)>1.56*T||a.slipT>0||a.slideT>0||now()>=b.until||G3.catchState()){
      b.rider=null;b.cool=now()+3.5;return;
    }
    const dest=step(b,b.angle+P/3,.61*T),d=gap(a,dest),f=Math.min(1,dt*T*7.5/Math.max(.001,d));
    CONTACT3.move(a,(dest.x-a.x)*f,(dest.y-a.y)*f,11);
    a.ang=b.angle+P*.83;
    if(a.def?.eye!=null||a.stray!=null)a.stun=Math.max(a.stun||0,.075);
    if(a.role){a.attack=null;a.cooldown=Math.max(a.cooldown||0,.4);}
  }

  // 商场仅使用已知畅通的短坡道。高速移动继续走主角原本的分段接触检测。
  function shopping(q){
    if(!q)return;
    const base=model('下行斜坡',(box)=>{
      box(0x608189,0,.074,0,3.44,.078,.94,0,-.045);
      for(const x of [-1.4,-.72,0,.72,1.4])for(const s of [-1,1])
        box(saffron,x,.129-x*.045,s*.107,.314,.019,.077,s*.55,-.045);
    });
    position(base,q,0,q.a);
    const m=model('超市购物车',(box,disc,dot)=>{
      for(const s of [-1,1]){
        for(const t of [-1,1]){
          dot(ink,t*.37,.074,s*.266,.066,.069,.035);
          box(0x8fabad,t*.394,.37,s*.271,.035,.471,.036);
        }
        for(let i=0;i<4;i++)box(teal,0,.18+i*.124,s*.27,.814,.036,.029);
        for(let i=-2;i<=2;i++)box(0x718791,i*.129,.364,s*.269,.026,.398,.024);
      }
      box(0x687d85,0,.145,0,.832,.035,.56);box(berry,-.411,.612,0,.056,.059,.65);
      for(let i=0;i<4;i++)box(teal,.398,.176+i*.124,0,.029,.033,.542);
    });
    const b=add('cart',{...step(q,q.a,-1.35*T),a:q.a},'钻进购物车',m,.141);
    b.ramp=q;b.speed=0;b.rider=false;b.hit=new Set();
    return b;
  }
  function cartTick(b,dt){
    if(!b.rider)return;
    if(!allowed()||rat.spray||rat.pushed||now()>b.end){b.rider=false;return;}
    const v=Math.hypot(rat.vx,rat.vy);
    if(v>18){
      const delta=Math.atan2(rat.vy,rat.vx)-b.a;
      b.a+=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-dt*2.9,dt*2.9);
    }
    const [u,z]=coordinates(b.ramp,rat);
    const downhill=Math.abs(z)<.7&&Math.abs(u)<1.94&&Math.cos(b.a-b.ramp.a)>.5;
    b.speed=clamp(b.speed+dt*(downhill?19:-1.1),3.6,10.6);
    const d=Math.max(0,b.speed*T-v)*dt,x=rat.x,y=rat.y;
    CONTACT3.move(rat,d*Math.cos(b.a),d*Math.sin(b.a),11);
    rat.prankLift=.18+(downhill?.12-u*.045:0);
    b.x=rat.x;b.y=rat.y;
    position(b.m,b,rat.prankLift-.16,b.a);
    for(const o of b.goods){
      if(o.broken||b.hit.has(o)||gap(b,place(o))>1.63*T||
        !visible(b,place(o),o))continue;
      b.hit.add(o);
      if(once('货架'+o.x+'/'+o.y)){
        scatter(b,4);sound(b,'clank');announce('shopping');
        if(once('购物车定损')&&typeof bookIncident==='function'){
          const fee=bookIncident('prankCart',1500,null,{at:{x:b.x/T,z:b.y/T}});
          tell(b,'超市大扫荡！'+(fee?' '+fee:''),'#ffcf6b',18);
        }
        CITYDAMAGE.damage(o,4,false,true);
      }
    }
    // 骑购物车横冲直撞可以把路过顾客和猫撞飞保龄球！
    for(const n of G.npcs||[]){
      if(!local(n)||n.state==='slip'||n.seatMix||gap(n,b)>1.05*T)continue;
      n.state='slip';n.slipT=1.9;n.vx=n.vy=0;n.path=[];
      n.slipVx=Math.cos(b.a)*340;n.slipVy=Math.sin(b.a)*340;
      n.ratIncidentUntil=now()+2.0;
      if(typeof npcDropFood==='function')npcDropFood(n,12);
      if(typeof Mischief!=='undefined'&&Mischief.beginSlide)Mischief.beginSlide(n,b);
      if(typeof bookIncident==='function')bookIncident('npcSlips',300,null,{at:{x:n.x/T,z:n.y/T}});
      tell(n,'借过借过！购物车失控啦！','#ffe08a',16);sound(n,'hit');
    }
    if(d>1&&Math.hypot(rat.x-x,rat.y-y)<d*.24){b.rider=false;sound(b,'hit');}
  }

  function once(id){
    const key=world.key+'/'+id;
    if(panels.has(key))return false;
    panels.add(key);return true;
  }
  function scatter(o,count,a=rat.ang+P){
    for(let i=0;i<count;i++){
      const angle=a+(i-(count-1)/2)*.51;
      const q=step(o,angle,T*(.55+i%3*.28));
      if(!open(q,6)||!visible(o,q)){q.x=o.x;q.y=o.y;}
      if(!open(q,4)||!visible(rat,q))continue;
      G.foods.push({...q,floor:G.floor,type:['cheese','milk','rice','coffee','fish'][i%5],
        born:0,pop:0,seed:now()+i});
    }
  }
  function vend(o){
    const q=Number.isFinite(o.px)?{x:o.px,y:o.py}:place(o);
    if(gap(rat,q)>1.7*T||!once('机器'+Math.round(q.x)+'/'+Math.round(q.y)))return;
    const a=Math.atan2(rat.y-q.y,rat.x-q.x),out=step(q,a,gap(q,rat)*.84);
    if(!open(out,5)){out.x=rat.x;out.y=rat.y;}
    world.dispensers.push({out,a,count:0,next:now(),o});
    tell(out,'卡货了？');
  }
  function dispense(){
    world.dispensers=world.dispensers.filter(v=>{
      if(now()<v.next)return true;
      const n=++v.count;
      v.next=now()+[0,.35,.42,.73,0][n];
      const amount=n===4?5:1;
      for(let i=0;i<amount;i++){
        const m=model('汽水罐',(box,disc)=>{
          disc(berry,0,0,0,.07,.204);disc(white,0,0,0,.071,.053);
          for(const s of [-1,1])disc(0xbcd7dd,0,s*.103,0,.072,.014);
        });
        const dest=step(v.out,v.a+(i-(amount-1)/2)*.54,T*(.51+i%2*.37));
        const target=open(dest,6)&&visible(v.out,dest)?dest:v.out;
        position(m,v.out,.74);
        fx(m,.45,(m,u)=>{
          position(m,{x:v.out.x+(target.x-v.out.x)*u,y:v.out.y+(target.y-v.out.y)*u},.11+.63*(1-u*u),u*4);
          m.rotation.z=5*u;
        });
        world.landings.push({target,at:now()+.43,i:n+i});
      }
      sound(v.out,'clank');
      if(n===4){
        const fee=typeof bookIncident==='function'
          ? bookIncident('prankVending',2200,null,{at:{x:v.out.x/T,z:v.out.y/T}})
          : '';
        tell(v.out,'整排爆货！'+(fee?' '+fee:''),'#ffda78',18);
        G.shake=Math.max(G.shake||0,.5);G.shakeT=.12;
        announce('vending');
      }
      return n!==4;
    });
    world.landings=world.landings.filter(e=>{
      if(now()<e.at)return true;
      if(open(e.target,5))G.foods.push({...e.target,type:e.i%2?'milk':'coffee',floor:G.floor,born:0,pop:0,seed:e.i});
      return false;
    });
  }
  function stool(){
    return model('万向轮办公椅',(box,disc,dot)=>{
      box(0x275677,0,.44,0,.498,.089,.481);
      box(0x275677,0,.755,-.243,.494,.544,.075);disc(ink,0,.24,0,.054,.33);
      for(let j=0;j<5;j++){
        const a=2*P*j/5;
        box(ink,.14*Math.cos(a),.113,.14*Math.sin(a),.29,.042,.041,-a);
        dot(ink,.277*Math.cos(a),.056,.277*Math.sin(a),.052,.053,.046);
      }
    });
  }
  function officeChair(o){
    const seat=place(o),n=G.npcs.find(n=>local(n)&&n.post?.seat?.seed===o.seed&&
      n.seatMix>.18&&gap(n,seat)<.67*T&&n.state==='walk');
    if(!n||world.chair||gap(rat,n)>1.56*T||!once('轮子'+o.seed))return;
    const m=position(stool(),n);
    // 本层座椅采用实例合批。滑行时仅隐藏本椅，原工位仍然保留，损坏的椅子不还原。
    const fragments=[];
    for(const {attr,first,end} of o.fragments||[]){
      if(attr.itemSize!==16||!attr.array||o.broken)continue;
      fragments.push({attr,first,data:attr.array.slice(first,end)});
      attr.array.fill(0,first,end);attr.needsUpdate=true;
    }
    // 选择通往过道的方向，避免坐着的人正面撞向自己的桌板。
    const aim=Math.atan2(n.y-rat.y,n.x-rat.x);
    let a=aim,score=-1;
    for(let j=0;j<12;j++){
      const angle=aim+j*P/6;
      // 首个检查点越过自己的椅面。移动时仍由 CONTACT3 逐段挡住桌腿和隔断。
      let i=2;
      while(i<=10&&open(step(n,angle,i*T*.34),10))i++;
      const rank=i+.6*Math.cos(angle-aim);
      if(rank>score){score=rank;a=angle;}
    }
    world.chair={o,m,n,a,fragments,speed:11.5};
    n.post.docked=false;n.post.returning=true;
    n.bubble={txt:'刹车失灵我去隔壁开会！！',max:2.2,life:2.2};
    if(typeof bookIncident==='function'){
      const fee=bookIncident('prankChair',900,null,{at:{x:n.x/T,z:n.y/T}});
      tell(n,'办公椅弹射漂移！'+(fee?' '+fee:''),'#ffe088',17);
    }
    sound(n,'turn');announce('officeChair');
  }
  function endChair(){
    const b=world.chair;
    if(!b)return;
    if(!b.o.broken)for(const {attr,first,data} of b.fragments){
      attr.array.set(data,first);attr.needsUpdate=true;
    }
    b.n.seatMix=0;
    if(b.n.post){b.n.post.docked=false;b.n.post.returning=true;}
    world.root.remove(b.m);world.chair=null;
  }
  function roll(dt){
    const b=world.chair;
    if(!b)return;
    const {n,a,o}=b;
    if(o.broken || o._hidden || o.destroyed || n.state!=='walk'||!local(n)||b.speed<.9){endChair();return;}
    const x=n.x,y=n.y,d=b.speed*dt*T;
    n.vx=n.vy=0;n.seatMix=1;
    CONTACT3.move(n,Math.cos(a)*d,Math.sin(a)*d,11,o);
    n.ang+=dt*7.2;
    position(b.m,n,0,n.ang-P/2);
    // 失控办公椅撞到其他同事直接保龄球撞翻！
    for(const peer of G.npcs||[]){
      if(peer===n||!local(peer)||peer.state==='slip'||gap(peer,n)>.85*T)continue;
      peer.state='slip';peer.slipT=1.7;peer.vx=peer.vy=0;peer.path=[];
      peer.slipVx=Math.cos(a)*290;peer.slipVy=Math.sin(a)*290;peer.ratIncidentUntil=now()+1.8;
      if(typeof Mischief!=='undefined'&&Mischief.beginSlide)Mischief.beginSlide(peer,n);
      if(typeof bookIncident==='function')bookIncident('npcSlips',300,null,{at:{x:peer.x/T,z:peer.y/T}});
      peer.bubble={txt:'谁在办公室飙椅？！',life:1.9,max:1.9};
    }
    b.speed-=dt*4.2;
    if(Math.hypot(n.x-x,n.y-y)<d*.28){sound(n,'hit');endChair();}
  }
  function copier(q){
    if(!q)return;
    world.copy=add('copy',q,'踩一下复印键',model('自助复印机',(box,disc)=>{
      box(0xd5d9cb,0,.155,0,.705,.31,.51);
      box(ink,0,.32,0,.76,.072,.53);box(0x8febcd,0,.364,0,.582,.024,.417);
      box(ink,0,.244,.259,.6,.057,.033);box(white,0,.238,.315,.342,.014,.133);
      disc(berry,-.308,.376,.163,.049,.034);disc(teal,-.308,.376,.049,.039,.03);
      box(white,0,.559,-.255,.685,.433,.05,0,0,-.22);
    }));
  }
  function photos(b,wedding=false){
    const hero=rat.hero;
    const tint=hero==='hamster'?0xd2a15a:hero==='capybara'?0x96552d:0x756a70;
    const count=wedding?1:16;
    for(let i=0;i<count;i++){
      const m=model((wedding?'婚礼合照':'复印件')+hero,(box,disc,dot)=>{
        box(white,0,0,0,.382,.011,.316);
        box(wedding?0x82b2b0:0xd0cdcb,0,.007,-.016,.346,.005,.24);
        if(wedding){
          for(const s of [-1,1]){
            if(s>0)dot(white,.086,.011,-.044,.061,.004,.079);
            dot(s===-1?ink:white,.086*s,.013,0,.059,.004,.076);
            dot(0x4b2e20,.086*s,.014,-.063,.047,.005,.052);
            dot(0xf8b991,.086*s,.018,-.051,.037,.004,.034);
            for(const e of [-1,1]){
              dot(ink,.086*s+.015*e,.023,-.053,.004,.002,.006);
              dot(berry,.086*s+.01*e,.022,-.005,.011,.003,.009);
            }
            dot(berry,.086*s,.023,-.038,.007,.002,.003);
            dot(berry,.009*s,.012,-.091,.012,.002,.012);
          }
          box(berry,0,.012,-.083,.02,.003,.02,P/4);
        }
        const color=wedding?tint:0x52494b;
        for(const s of [-1,1]){
          dot(color,s*.03,.023,wedding?.053:-.022,.047,.003,wedding?.038:.064);
          dot(0xb77c76,s*.055,.026,wedding?.027:.043,.016,.003,.02);
        }
        if(wedding){
          dot(tint,0,.029,.037,.066,.004,.05);
          for(const s of [-1,1]){
            dot(ink,s*.026,.034,.032,.007,.003,.01);
            dot(white,s*.025,.038,.029,.002,.002,.003);
          }
          dot(0xffa098,0,.035,.057,.01,.003,.007);
        }else if(hero==='rat')box(0x986864,.039,.028,.061,.134,.004,.011,-.48);
        if(!wedding)for(const s of [-1,1])dot(color,s*.044,.02,-.084,.023,.005,.024);
      });
      const a=P/2+((i*7)%16-7.5)*.139,d=.92+(i%5)*.4,land=step(b,a,d*T);
      const slot=step(b,P/2,.35*T);
      const dest=open(land,3)&&visible(b,land)?land:step(b,P/2,.53*T);
      position(m,slot,.24);
      m.visible=false;
      if(wedding){
        m.castShadow=false;
        world.photo={m,start:now()};
      }
      fx(m,wedding?4:10,(m,u)=>{
        if(wedding)return;
        const t=clamp((u*10-i*.071)/.84,0,1);
        if(!t)return;
        m.visible=true;
        const q={x:slot.x+(dest.x-slot.x)*t,y:slot.y+(dest.y-slot.y)*t};
        position(m,q,.027+i*.001+.212*(1-t)+.36*Math.sin(t*P),(a+3)*t);
        m.rotation.z=.69*Math.sin(t*P*3);
      });
    }
    sound(b,wedding?'click':'turn');
    if(wedding){
      G.flash=Math.max(G.flash||0,.22);
      G.shake=Math.max(G.shake||0,.6);G.shakeT=.14;
      const fee=once('婚礼抢镜定损')&&typeof bookIncident==='function'
        ? bookIncident('prankWedding',18000,null,{at:{x:b.x/T,z:b.y/T}})
        : '';
      tell(b,'婚礼砸场抢镜！'+(fee?' '+fee:''),'#ff9ab8',20);
      addNoise(28,b.x,b.y);
      // 婚礼宾客全员炸锅四散，新郎新娘当场崩溃！
      for(const n of b.people||[]){
        if(!local(n)||n.burning)continue;
        n.post=null;
        if(typeof npcStartle==='function')npcStartle(n,2);
        if(typeof npcPanic==='function')npcPanic(n,2,false,b);
        n.bubble={txt:n.kindName==='新郎'?'摄影师把老鼠P掉！押金能退吗？！':n.kindName==='新娘'?'我的婚礼啊！！':'快抓那只鼠！',life:2.6,max:2.6};
      }
      scatter(b,4);
    }else{
      const fee=once('复印机定损')&&typeof bookIncident==='function'
        ? bookIncident('prankCopy',1600,null,{at:{x:b.x/T,z:b.y/T}})
        : '';
      tell(b,'已复印 16 份臀印！'+(fee?' '+fee:''),'#ffe08a',18);
      addNoise(18,b.x,b.y);
      for(const n of G.npcs||[]){
        if(!local(n)||gap(n,b)>4.8*T)continue;
        if(typeof npcStartle==='function')npcStartle(n,1);
        n.bubble={txt:'谁拿公司机器印了十六份屁股？！',life:2.3,max:2.3};
      }
    }
    announce(wedding?'wedding':'copy');
  }

  // Present the instant print at the right edge of the lens. The arch, guests
  // and photographer remain in the room and cannot stand in front of the print.
  function frame(camera){
    if(!world?.photo)return;
    const {m,start}=world.photo;
    const age=now()-start;
    if(age>=4||!m.parent){world.photo=null;return;}
    const appear=clamp(Math.min(age/.18,(4-age)/.27),0,1);
    const extent=.34*Math.tan(camera.fov*P/360);
    m.visible=world.root.visible&&appear>.01&&!G3.catchState()&&!G.over;
    m.scale.setScalar(Math.min(1.78,camera.aspect*1.25)*extent*(.7+.3*appear));
    m.position.set(extent*camera.aspect*(1.42-.75*appear),-.018,-.34);
    m.position.applyQuaternion(camera.quaternion).add(camera.position).sub(world.root.position);
    m.quaternion.copy(camera.quaternion);
    m.rotateZ(-.109-.38*(1-appear));m.rotateX(P/2);
  }
  function guests(b,wedding){
    const id=wedding?'wedding':'buffet',people=G.npcs.filter(n=>n.party===id);
    if(people.length||!once('客人'+id))return people;
    const pts=MAP[0].free.map(v=>px(v.x+.5,v.y+.5)).filter(v=>gap(v,b)>.85*T&&gap(v,b)<2.55*T&&
      gap(v,rat)>.78*T&&gap(v,world.plan.spawn)>1.2*T&&open(v,12)&&visible(v,b,b.table)&&
      !G.npcs.concat(G.owners).some(n=>gap(n,v)<.72*T));
    pts.sort((a,c)=>gap(a,b)-gap(c,b));
    if(wedding){
      const posts=[-.96,.96].map(s=>step(b,b.a||0,s*T));
      const clear=pts.filter(v=>posts.every(q=>gap(q,v)>.44*T));
      if(clear.length>=2)pts.splice(0,pts.length,...clear);
      // Two people side by side, clear of the arch feet and the lens.
      const pair=[-.52,.52].map(s=>step(step(b,b.a||0,s*T),(b.a||0)-P/2,.28*T));
      if(pair.every(q=>open(q,12)&&visible(q,b)&&gap(rat,q)>.39*T)){
        const background=pts.filter(q=>{
          const [side,front]=coordinates(b,q);
          return (front<0||Math.abs(side)>1.15)&&pair.every(p=>gap(p,q)>.66*T);
        });
        pts.splice(0,pts.length,...pair,...background);
      }
    }
    for(const v of pts){
      if(people.length===(wedding?3:4))break;
      const i=people.length,n=spawnNPC(i===0?'commuter':'tourist',v.x/T-.5,v.y/T-.5,{seed:npcHash32(world.key+id+i)});
      n.carries=false;n.party=id;n.ang=wedding?(b.a||0)+P/2:Math.atan2(b.y-n.y,b.x-n.x);
      n.post={...v,ang:n.ang,type:wedding?'queue':'sit',clock:0,duration:6,table:wedding?null:b.table};
      n.kindName=wedding?['新郎','新娘','伴郎'][i]:'住店食客';
      if(wedding){
        Object.assign(n.look,{shirt:i===1?'#fff8e4':i===0?'#213250':'#953e4e',pants:i===1?'#fffaf1':'#242437',
          top:i===1?'shirt':'suit',hat:null,hatKind:null,bag:false,apron:false,prop:'none',hasUmb:false});
        n.look.sig=npcLookKey(n.look);
      }else n.seatMix=1;
      n.familiar=true;
      G.npcs.push(n);people.push(n);
    }
    return people;
  }
  function hotel(p,center){
    if(!p.level){
      const q=lane(1.8,center)||lane(0,center);
      if(!q)return;
      const b=add('wedding',q,'挤进婚礼合照',model('婚礼拱门',(box,disc,dot)=>{
        box(berry,0,.034,0,2.15,.032,1.25);
        for(const s of [-1,1]){
          box(white,s*.96,1,0,.082,2.03,.083);
          disc(saffron,s*.96,.126,0,.211,.207);
        }
        for(let i=-7;i<=7;i++){
          const x=i*.138,h=2.04+.34*(1-x*x);
          dot(i%2?white:berry,x,h,0,.128,.119,.12);
          dot(teal,x+.048,h-.098,0,.094,.072,.086);
        }
        box(ink,0,.544,.596,.038,1.05,.04);box(ink,0,1.071,.596,.299,.189,.182);
        dot(0xaccde9,0,1.076,.509,.077,.073,.073);
      }));
      b.people=guests(b,true);world.wedding=b;
    }else if(p.program==='restaurant'){
      // 自助餐岛摆在餐厅中央的空地，四周留出围坐和起身的空间。
      const island=lane(0,center,1.19);
      const table=island?null:p.objs.find(o=>!o.broken&&['diningtable','table'].includes(o.kind));
      const q=island||(table?place(table):lane(0,center));
      if(!q)return;
      const b=add('buffet',q,'掀自助餐盖',model(table?'自助餐拼盘':'自助餐桌',(box,disc,dot)=>{
        if(!table){disc(0x653826,0,-.42,0,.091,.78);disc(white,0,-.04,0,.53,.064);}
        for(let i=0;i<4;i++){
          const x=i%2?.165:-.165,z=i<2?.135:-.135;
          disc(white,x,.032,z,.132,.032);
          for(let j=-1;j<=1;j++)dot([berry,saffron,teal][j+1],x+j*.053,.087,z,.055,.061,.053);
        }
      }),table?(CONTACT3.bounds(table)?.high||.846):.81);
      b.table=table;b.people=guests(b,false);world.buffet=b;
      b.stools=b.people.map(n=>position(stool(),n,0,n.ang-P/2));
      if(panels.has(world.key+'/撤餐'))b.m.visible=false;
    }
  }
  function evacuate(b,p){
    if(!b.m.visible||b.table?.broken||!once('撤餐'))return;
    b.m.visible=false;b.label=null;
    const source=p||Evidence.begin('prank','酒店自助餐',null);
    for(const n of b.people){
      if(!local(n)||n.burning||gap(n,b)>4*T)continue;
      n.post=null;n.carries=false;
      Evidence.within(source,npcStartle,n,1);
      npcPanic(n,2,false,b);
    }
    const fee=typeof bookIncident==='function'
      ? bookIncident('prankBuffet',6800,null,{source,at:{x:b.x/T,z:b.y/T}})
      : '';
    scatter(rat,8);sound(rat,'clank');
    G.shake=Math.max(G.shake||0,.7);G.shakeT=.16;
    tell(rat,'五星自助餐全掀了！'+(fee?' '+fee:''),'#ffbe55',20);
    announce('buffet',{p});
  }
  function clear(){
    if(!world)return;
    endChair();
    if(world.robot)world.robot.ride=null;
    for(const a of world.lifted)a.prankLift=0;
    rat.prankLift=0;
    for(const load of world.belt?.loads||[]){
      load.p.prankLift=0;
      if(load.under&&load.p.fresh>0)load.p.grip=load.grip;
    }
    world.root.parent?.remove(world.root);
    world=null;
  }
  function reset(){
    clear();run=G.pursuit;used=new WeakSet();dirty=new WeakMap();panels=new Set();
    fan=null;
  }
  function build(){
    clear();
    const b=G.inBuilding?.building,p=G.inBuilding?CITYGAME.current()?.plan:null;
    const root=new THREE.Group();root.name='潮湾现场';
    if(R3.scene)R3.scene.add(root);
    root.position.y=p?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:0;
    world={root,key:(b?.id||'home')+'/'+(p?.level??G.floor),building:b,plan:p,map:MAP[G.floor],floor:G.floor,
      devices:[],effects:[],dispensers:[],landings:[],lifted:new Set()};
    if(!p||!b||p.airport||!p.objs||!p.spawn||!MAP[0].free?.length)return;
    const center=px(p.x0+p.w/2,p.y0+p.h/2);
    const preference=(x,z)=>px(p.x0+p.w*x,p.y0+p.h*z);
    if(p.work?.type==='desks'||p.work?.type==='archive')copier(lane(0,preference(.29,.64)));
    if(b.kind==='hotel'||b.use==='hotel')hotel(p,center);
    if(p.program==='gym'){
      const equipment=p.objs.find(o=>!o.broken&&o.kind==='treadmill');
      world.gym=walkway(lane(2,equipment?place(equipment):center)||lane(1.3,center),true);
    }
    // New Bay already has real stairs and a service lift. Never generate a
    // second revolving door, moving walkway or cart at their landings.
    if(p.newBay||!isMallHub(b))return;
    world.belt=walkway(lane(3.6,preference(.45,.19)),false);
    if(!p.level){
      world.door=revolving(lane(0,p.spawn,.89));
      if(world.door)world.door.cool=0;
    }
    if(p.program==='retail'||!p.level){
      world.cart=shopping(lane(3.6,preference(.41,.83)));
      if(world.cart)world.cart.goods=p.objs.filter(o=>['shelf','counter','boxes'].includes(o.kind));
    }
  }
  function sameFloor(){
    if(!world||world.map!==MAP[G.floor]||world.floor!==G.floor||world.building!==G.inBuilding?.building)return false;
    return !G.inBuilding||world.plan===CITYGAME.current()?.plan&&world.plan?.level===G.inBuilding.level;
  }
  function ready(){
    if(!G.pursuit||!G3.started||G.over||!G.running)return false;
    if(G.pursuit!==run||!dirty)reset();
    if(!sameFloor())build();
    return true;
  }
  function emit(kind,{n,p,it,o}={}){
    if(kind==='reset'){reset();return;}
    if(!['shoe','mop','fan','drop','impact'].includes(kind)||!G.pursuit||!G3.started||G.over)return;
    if(G.pursuit!==run||!dirty)reset();
    if(kind==='shoe'||kind==='mop'){soil(n,p,kind==='mop');return;}
    if(kind==='fan'){fan={it,end:now()+7};return;}
    if(!ready()||rat.deck||rat.stairway||G.inBuilding?.riding||BAYRAIL.active())return;
    if(kind==='impact'){
      if(['vending','vendingIndoor','vendingMachine'].includes(o?.type||o?.kind))vend(o);
      if(o?.kind==='chair'&&o.desk!=null)officeChair(o);
      return;
    }
    if(!local(p)||p.trail||p.leak||!p.fromRat)return;
    sprayWall(p);
    const b=world.buffet;
    if(b&&gap(b,p)<1.88*T&&visible(p,b,b.table))evacuate(b,p);
  }
  function offer(){
    if(!sameFloor()||run!==G.pursuit||!allowed()||!world.root.visible)return null;
    // 下车永远取鼠的当前位置，即使车篮刚顶到墙角、相机看不到车把。
    if(world.cart?.rider)return {kind:'prank',ref:world.cart,x:rat.x,y:rat.y,label:'跳下购物车',
      r:T,rider:true,anchor:{x:rat.x/T,z:rat.y/T,height:.62,r:.48,base:world.root.position.y}};
    let best=null,d=1.34*T;
    for(const b of world.devices){
      if(!b.label||b.table?.broken||b.coolUse>now())continue;
      const q=b.table?step(b,Math.atan2(rat.y-b.y,rat.x-b.x),Math.min(.85*T,gap(rat,b)*.9)):b;
      const dist=gap(q,rat);
      if(dist>d||!visible(rat,q,b.table))continue;
      best={kind:'prank',ref:b,x:q.x,y:q.y,label:b.label,r:1.34*T,
        anchor:{x:b.x/T,z:b.y/T,h:1.3,height:1.08,r:.55,base:world.root.position.y}};
      d=dist;
    }
    return best;
  }
  function use(t){
    const b=t?.ref;
    if(!ready()||!allowed()||!world.devices.includes(b))return false;
    if(b===world.cart&&b.rider){
      b.rider=false;rat.prankLift=0;b.coolUse=now()+.23;sound(b,'turn');return true;
    }
    if(b.coolUse>now()||
      gap(t,rat)>1.41*T||!visible(rat,t,b.table)||b.table?.broken)return false;
    b.coolUse=now()+.38;
    switch(b.key){
      case 'copy':photos(b);b.coolUse=now()+6;break;
      case 'wedding':photos(b,true);b.coolUse=now()+7;b.next=now()+12;break;
      case 'buffet':evacuate(b);break;
      case 'gym':
        b.on=now()+12;b.pair=false;
        tell(b,'向前跑，侧身下机');sound(b,'turn');addNoise(13,b.x,b.y);break;
      case 'door':b.boost=now()+3;addNoise(13,b.x,b.y);sound(b,'turn');break;
      case 'belt':b.dir=-b.dir;sound(b,'turn');break;
      case 'cart':
        CONTACT3.move(rat,b.x-rat.x,b.y-rat.y,11);
        if(gap(b,rat)>.42*T)return false;
        b.rider=true;b.end=now()+4.5;b.speed=4.8;
        rat.ang=b.a;rat.vx=rat.vy=0;
        tell(b,'转向 · 再按交互跳车');
        sound(b,'turn');break;
      default:return false;
    }
    return true;
  }
  function update(dt){
    if(!G3.started||G.over||!G.running){clear();return;}
    if(!ready())return;
    const w=world;
    if(dt>0&&!G3.paused&&rat.stairway?.s?.mall)oldBelt();
    w.root.visible=!G.inBuilding?.riding&&!rat.stairway&&!rat.deck&&!BAYRAIL.active();
    rat.prankLift=0;
    for(const a of w.lifted)a.prankLift=0;
    w.lifted.clear();
    if(G3.paused||!w.root.visible||!(dt>0)){
      if(!w.root.visible&&w.cart)w.cart.rider=false;
      return;
    }
    if(w.plan)w.root.position.y=CITYGAME.floorBaseY();
    if(!w.plan&&!G.floor){
      const near=gap(rat,px(HX(18.5),HY(12)))<19*T;
      if(near&&!w.robot)w.robot=cleaner();
      if(w.robot){w.robot.body.visible=near;if(near)sweep(w.robot,dt);}
      const store=SUPERMARKETS[0];
      if(!w.cart&&store){
        const center=px((store.bx0+store.bx1+1)/2,store.by1-1.67);
        if(gap(center,rat)<17*T){
          w.cart=shopping({...center,a:-P/2});
          w.cart.goods=MAP[0].objs.filter(o=>o.kind==='shelf'&&o.x>store.bx0&&o.x<store.bx1&&
            o.y>store.by0&&o.y<store.by1);
        }
      }
    }
    if(w.belt)beltTick(w.belt,dt);
    if(w.gym)beltTick(w.gym,dt);
    if(w.door)spin(w.door,dt);
    if(w.cart)cartTick(w.cart,dt);
    if(w.chair)roll(dt);
    if(w.copy){
      const close=gap(w.copy,rat)<.37*T;
      if(close&&allowed()){
        rat.prankLift=.373;
        if(!w.copy.foot&&!(w.copy.coolUse>now())){
          photos(w.copy);w.copy.coolUse=now()+6;
        }
      }
      w.copy.foot=close;
    }
    if(w.buffet?.table?.broken){
      w.buffet.m.visible=false;w.buffet.label=null;
      for(const n of w.buffet.people||[]){
        if(n && !n.dead && (n.seatMix>0 || n.post?.type==='sit'))npcLoseSeat?.(n,false);
      }
    }
    const b=w.wedding;
    if(b&&gap(rat,b)<.93*T&&(!b.next||b.next<now())&&b.people.some(n=>local(n)&&gap(n,b)<3.3*T)){
      photos(b,true);b.next=now()+12;b.coolUse=now()+5;
    }
    for(const list of [G.npcs,G.owners,G.pursuit.units])for(const n of list)print(n);
    if(rat.dashT>0&&G.floor===0&&allowed()){
      for(const o of CITYACT.nearFixtures(rat.x/T,rat.y/T,.77,!!G.inBuilding)){
        if((o.type==='vending'||o.type==='vendingIndoor')&&visible(rat,{x:o.px,y:o.py},o))vend(o);
      }
      if(w.plan?.work)for(const o of w.plan.objs){
        if(!o.broken&&o.kind==='chair'&&o.desk!=null&&gap(place(o),rat)<T&&visible(rat,place(o),o))officeChair(o);
      }
    }
    if(w.dispensers.length||w.landings.length)dispense();
    tickFX();
  }
  function robot(){
    if(!sameFloor()||G.inBuilding||G.floor||!world.root.visible)return null;
    return world.robot?.body.visible?world.robot:null;
  }
  function chairNpc(){return world?.chair?.n||null;}
  return {update,emit,offer,use,robot,chairNpc,enterMall,exitMall,reset,frame};
})();
