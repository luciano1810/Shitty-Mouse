function prankStains(api){
  const {CITYGAME, CONTACT3, Evidence, P, Stains, T, addNoise, announce, bookIncident, brown, fx, gap, ink,
    local, model, now, npcStartle, open, position, px, sound, state, step, teal, tell, visible, white} = api;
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
    if(!mop&&state.dirty.get(n)?.mop)return;
    state.dirty.set(n,{p,mop,x:n.x,y:n.y,i:0,end:now()+(mop?9:13),left:mop?7:15});
  }
  function print(n){
    if(n.prankVisitor&&n.post?.prankWalk&&
       (gap(n,n.post)<10||n.post.until<now()))n.post=null;
    const q=state.dirty.get(n);
    if(!q)return;
    if(!local(n)||now()>q.end||n.onFire||n.burning){state.dirty.delete(n);return;}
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
    if(!--q.left)state.dirty.delete(n);
  }
  const isMallHub=b=>!!(b&&(b.complex||(b.kind==='mall'&&(b.district==='commercial'||b.district==='cape-strand')&&b.floorCount>=4)));
  function enterMall(plan,street){
    if(!street||!state.dirty||state.run!==G.pursuit||(!plan.atrium&&!isMallHub(plan.building))||plan.level||!plan.spawn)return;
    const end=plan.spawn;
    if(gap(end,rat)>1.65*T)return;
    const n=street.npcs.find(a=>{
      const q=state.dirty.get(a);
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
    if(p&&!state.used.has(p)){
      state.used.add(p);p.grip--;r.source=p;r.until=now()+21;r.next=0;
      const fee=bookIncident('prankRobot',null,{source:p,at:{x:r.x/T,z:r.y/T}});
      tell(r,'清扫完成 0%！'+(fee?' '+fee:''),'#ffcf70',18);
      splash(r,14);G.shake=Math.max(G.shake||0,.45);G.shakeT=.12;
      addNoise(18,r.x,r.y);
      for(const n of [...(G.npcs||[]),...(G.owners||[])]){
        if(local(n)&&gap(n,r)<4.5*T){
          n.stinkUntil=Math.max(n.stinkUntil||0,now()+2.6);
          if(n.houseId===undefined)npcStartle(n,1);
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
    if(!state.fan||state.fan.end<now()||state.fan.it.broken||!G.items.includes(state.fan.it)||gap(p,state.fan.it)>2.4*T||
       !visible(p,state.fan.it,state.fan.it))return;
    const dir=Math.atan2(p.y-state.fan.it.y,p.x-state.fan.it.x),grid=MAP[G.floor].grid;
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
      const fee=bookIncident('prankFan',null,{source:p,at:{x:p.x/T,z:p.y/T}});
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
        if(n.houseId===undefined)npcStartle(n,2);
        n.bubble={txt:'糊我一脸！！快关风扇！！',life:2.2,max:2.2};
      }
      announce('fanSplat',{p});
    }
  }
  return {soil, print, isMallHub, enterMall, exitMall, cleaner, sweep, sprayWall};
}
