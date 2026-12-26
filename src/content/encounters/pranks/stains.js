function prankStains(api){
  const {CITYGAME, CONTACT3, Evidence, P, Stains, T, addNoise, announce, bookIncident, brown, fx, gap,
    local, model, now, npcStartle, open, position, px, sound, state, step, tell, visible} = api;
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

  function cleaner(path,id=0){
    const r={...(path?path[0]:px(HX(18.8),HY(12.6))),floor:G.floor,speed:0,angle:0,ride:null,index:path?1:0,t:0,direction:1};
    const {body,advance}=CleanerModels.build(id);
    state.world.root.add(body);
    r.body=position(body,r);r.advance=advance;
    if(path){
      r.path=path;
      // 首次生成优先找同一条通道内未被占用的落点，不把机身放进顾客脚里。
      const [a,b]=path;
      for(let i=0;i<=24;i++){
        const q={x:a.x+(b.x-a.x)*i/24,y:a.y+(b.y-a.y)*i/24};
        if(gap(q,rat)<(.344+CONTACT3.mouse.reach)*T)continue;
        if(G.npcs.some(n=>local(n)&&gap(q,n)<.86*T)||G.owners.some(n=>local(n)&&gap(q,n)<.86*T))continue;
        r.x=q.x;r.y=q.y;break;
      }
      return r;
    }
    // 四条来回的客厅清扫带；每个折点均在客厅内，绕过茶几与电视柜。
    r.path=[[21.4,12.6],[21.4,10.2],[18.7,10.2],[18.7,11.1],[20.7,11.1],
      [20.7,12.1],[18.5,12.1],[18.5,13.2],[14.2,13.2],[14.2,14.1],[21.4,14.1],
      [21.4,13.2],[18.8,13.2],[18.8,12.6]].map(([x,y])=>px(HX(x),HY(y)));
    return r;
  }
  // 两端同时来人时不能在两条相反路线间来回切换。只在通道旁有净空时短距离侧移。
  const walkBy=[];
  function giveWay(r,dx,dy){
    const distance=Math.hypot(dx,dy);
    if(distance<1e-5)return null;
    walkBy.length=0;
    for(const people of [G.npcs,G.owners])for(const n of people){
      if(Math.abs(n.x-r.x)<1.93*T&&Math.abs(n.y-r.y)<1.93*T&&local(n)&&!(n.seatMix>.5))walkBy.push(n);
    }
    // 玩家停在通道里时按原有四个身体截面让行。玩家主动追上、腾空、冲刺时
    // 不追着输入方向躲避，不给玩家施加位移，也不打断猫在机身上的骑乘。
    const stopped=!rat.dashT&&!rat.jetLift&&!rat.hidden&&!rat.stairway&&!G.fall&&
      (rat.jumpY||0)<.215&&(rat.prankLift||0)<.16&&Math.hypot(rat.vx||0,rat.vy||0)<.27*T&&
      gap(r,rat)<1.47*T;
    if(!walkBy.length&&!stopped)return null;
    const stride=.465*T,clearance=.692*T;
    const ux=stopped?Math.cos(rat.ang):0,uy=stopped?Math.sin(rat.ang):0;
    function playerGap(x,y,offset,radius){
      const a=rat.x-r.x+offset*T*ux,b=rat.y-r.y+offset*T*uy;
      const t=Math.max(.36,Math.min(1,(a*x+b*y)/(x*x+y*y||1)));
      return clearance+Math.hypot(a-t*x,b-t*y)-(.344+radius)*T;
    }
    // 同时看半步与一步的最近脚步，静止的顾客也参与留空。比较候选方向时只移动机器。
    function freeSpace(x,y){
      let gap=clearance;
      if(stopped){
        const m=CONTACT3.mouse;
        gap=Math.min(gap,playerGap(x,y,m.head,m.snout),playerGap(x,y,m.neck,m.shoulder),
          playerGap(x,y,0,m.waist),playerGap(x,y,-m.hip,m.rump));
      }
      for(const n of walkBy){
        const u=n.x-r.x,v=n.y-r.y;
        const a=x-(n.vx||0)*.4,b=y-(n.vy||0)*.4;
        const t=Math.max(.36,Math.min(1,(u*a+v*b)/(a*a+b*b||1)));
        gap=Math.min(gap,Math.hypot(u-a*t,v-b*t));
      }
      return gap;
    }
    if(freeSpace(dx*stride/distance,dy*stride/distance)>=clearance){walkBy.length=0;return null;}
    const angle=Math.atan2(dy,dx);
    let merit=freeSpace(0,0)-.036*T,result={x:0,y:0};
    for(const a of [.57,-.57,1.19,-1.19,1.69,-1.69,2.33,-2.33,P]){
      const c=Math.cos(angle+a),s=Math.sin(angle+a),x=c*stride,y=s*stride;
      const margin=freeSpace(x,y);
      const score=margin+Math.cos(a)*.021*T;
      if(score<=merit)continue;
      if(!open({x:r.x+x*.5,y:r.y+y*.5},.332*T)||!open({x:r.x+x,y:r.y+y},.332*T))continue;
      merit=score;result={x:c*distance,y:s*distance};
    }
    walkBy.length=0;
    return result;
  }
  function sweep(r,dt){
    const target=r.path[r.index],d=gap(r,target),k=Math.min(1,dt*1.12*T/Math.max(.001,d));
    const x=r.x,y=r.y;
    let dx=(target.x-x)*k,dy=(target.y-y)*k;
    const gapStep=giveWay(r,dx,dy);
    if(gapStep){dx=gapStep.x;dy=gapStep.y;}
    // 受阻偏离巡线时原路折返。不向玩家、猫或家具施力。
    const blocked=state.world.cleaners.some(other=>{
      if(other===r||!other.body.visible)return false;
      const u=other.x-x,v=other.y-y;
      return u*dx+v*dy>0&&(u-dx)**2+(v-dy)**2<(.768*T)**2;
    });
    if(blocked)r.direction=-r.direction;
    else CONTACT3.move(r,dx,dy,12);
    r.speed=Math.hypot(r.x-x,r.y-y)/dt;
    if(r.speed>1)r.angle=Math.atan2(r.y-y,r.x-x);
    r.t+=dt;
    if(d<3||blocked||!gapStep&&r.speed<3||r.t>7){r.index=(r.index+r.direction+r.path.length)%r.path.length;r.t=0;}
    r.advance(r.speed*dt/T,dt);
    const yaw=r.bearing??r.angle,delta=Math.atan2(Math.sin(r.angle-yaw),Math.cos(r.angle-yaw));
    r.bearing=yaw+Math.max(-dt*7.8,Math.min(delta,dt*7.8));
    const floor=CONTACT3.heightAt(r.x/T,r.y/T,r.floor);
    position(r.body,r,floor+CleanerModels.axleLift,r.bearing);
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
  return {soil, print, enterMall, exitMall, cleaner, sweep, sprayWall};
}
