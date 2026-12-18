// Slapstick belongs to the actual actor. Dates are simulation time, so a pause,
// a rebuild of a model or a visit to a different floor can't replay an incident.
const Antics=(()=>{
  'use strict';
  let run,ride=null,hushUntil=0,screamUntil=0;
  const mops=[],echoes=[];
  const near=(a,b,r)=>(a.x-b.x)**2+(a.y-b.y)**2<r*r;
  const live=a=>a.floor===G.floor&&!a.dead&&!a.jetLift&&!a.burning&&!a.onFire&&!a.launched&&
    !a.rail&&a.deckY==null;
  const visible=(a,b,r)=>near(a,b,r)&&lineOfSight(a.x,a.y,b.x,b.y);
  const active=n=>live(n)&&!n.airportStaff&&!n.seatMix&&!n.railFall&&
    !['slip','downed','sleep','wake','cross','rage','mop'].includes(n.state);
  function say(n,txt,life=1.4){n.bubble={txt,life,max:life};}
  function endRide(){
    if(!ride)return;
    ride.c.robotSeat=false;
    if(ride.bot.ride===ride.c)ride.bot.ride=null;
    ride=null;
  }
  function ensure(){
    if(run===G.pursuit)return;
    run=G.pursuit;endRide();
    mops.length=echoes.length=0;
    hushUntil=screamUntil=0;
  }

  // Count real room entries, not distance or turning in a doorway. The legacy
  // house's four rooms share a grid, and indoor plans use building-local coords.
  function room(c){
    let x=c.x/TILE,z=c.y/TILE;
    if(!G.inBuilding){
      x-=HOUSE.dx;z-=HOUSE.dy;
      if(x<1||x>=25||z<1||z>=15||x>=12&&x<13||z>=8&&z<9)return null;
      return (x<12?'w':'e')+(z<8?'n':'s');
    }
    const plan=CITYGAME.current()?.plan;
    if(!plan)return null;
    x-=plan.x0;z-=plan.y0;
    for(const rooms of [plan._featureRooms,plan._rooms]){
      const r=rooms?.find(r=>x>=r.x&&x<r.x+r.w&&z>=r.y&&z<r.y+r.h);
      if(r)return r;
    }
    return null;
  }
  function tease(c){
    c.huffs=G.t<(c.huffUntil||0)?Math.min(4,(c.huffs||0)+1):1;
    c.huffUntil=G.t+26;
  }
  function slipCat(c,p){
    if(!G.pursuit)return;
    if(ride?.c===c)endRide();
    c.cleanPaw=true;c.pinSpent=false;
    c.toyAt=c.sniffAt=c.hissAt=c.glassAt=c.rival=c.strikeAt=null;
    c.hissed=false;
    if(p.fromRat)tease(c);
    Comedy.emit('catSlip',{c,cat:c,p});
    Comedy.slip(c,p);
  }
  function hit(c,wall){
    if(c.glassAt!=null&&G.t-c.glassAt<1.2)return;
    c.fishAt=G.t;
    if(!wall||!CONTACT3.ready)return;
    const d=CITYGAME.doorState();
    if(!d.visible||d.broken||d.k>.08||d.target)return;
    for(const o of CONTACT3.nearOwners(c.x/TILE,0,c.y/TILE,.55,.5)){
      if(o.type!=='glassDoor'||o.broken)continue;
      c.glassAt=G.t;c.slideT=0;c.chaos=0;
      c.stun=Math.max(c.stun,1.05);c.vx=c.vy=c.slideVX=c.slideVY=0;
      c.ang=Math.atan2(o.z-d.inside.y-.5,
        o.x-d.inside.x-.5)+(G.inBuilding?0:Math.PI);
      c.state='patrol';c.path=[];
      sfx.catHit();
      return;
    }
  }
  function carton(c){
    if(c.boxUntil>G.t)return false;
    const x=c.x/TILE,z=c.y/TILE;
    const items=G.items||[];
    const box=items.some(it=>it.id==='box'&&it.floor===G.floor&&!it.broken&&near(c,it,.77*TILE));
    if(!box){
      const candidates=CONTACT3.ready?CONTACT3.nearOwners(x,0,z,.47,.65):MAP[G.floor].objs;
      let found=false;
      for(const o of candidates){
        if(o.broken||o.thrown||o.kind!=='boxes'&&o.type!=='boxes')continue;
        if(!CONTACT3.ready&&Math.hypot(x-clamp(x,o.x,o.x+o.w),z-clamp(z,o.y,o.y+o.h))>.47)continue;
        found=true;break;
      }
      if(!found)return false;
    }
    c.boxUntil=G.t+14;c.boxStill=G.t+2.15;c.boxRoom=room(c);c.boxCounted=false;
    c.slideT=c.vx=c.vy=c.slideVX=c.slideVY=0;c.stun=2.15;c.cleanPaw=false;c.fishAt=null;
    c.state='patrol';c.path=[];
    sfx.click();
    return true;
  }
  // 放开猫咪保龄球连环撞：最多可连续传递 4 只猫并计入定损。
  function bowling(c,x0,y0){
    if(!G.pursuit||G3.catchState()||!live(c)||carton(c)||(c._catBowlCount||0)>=4)return;
    const vx=c.slideVX,vy=c.slideVY,speed=Math.hypot(vx,vy),dx=c.x-x0,dy=c.y-y0;
    if(speed<95||!(dx||dy))return;
    for(const b of G.cats){
      if(c===b||!live(b)||b.slideT>0||b.stun>0||b.robotSeat||b.boxUntil>G.t||b.chaos>0)continue;
      const u=b.x-x0,v=b.y-y0,dot=u*dx+v*dy;
      if(dot<=0)continue;
      const k=Math.min(1,dot/(dx*dx+dy*dy));
      if(Math.hypot(u-k*dx,v-k*dy)>22||!lineOfSight(c.x,c.y,b.x,b.y))continue;
      const n=(c._catBowlCount||0)+1;
      c._catBowlCount=n;b._catBowlCount=n;
      c.slideT=Math.min(c.slideT,.24);
      c.slideVX*=.68;c.slideVY*=.68;
      b.slideVX=vx*.82;b.slideVY=vy*.82;b.slideT=.44;
      b.vx=b.vy=0;b.state='patrol';b.path=[];b.ang=Math.atan2(vy,vx);
      b.slipCd=1.3;b.cleanPaw=false;
      b.ratIncidentUntil=Math.max(c.ratIncidentUntil||0,G.t+.55);
      Evidence.attach(b,c);Mischief.beginSlide(b,c);
      const fee=PURSUIT.record('catSlips',null,{source:b,at:{x:b.x/TILE,z:b.y/TILE}});
      popText(b.x,b.y-28,'猫撞猫 x'+(n+1)+(fee?' +¥'+fee:''),'#fff2b7',19);
      c.stun=Math.max(c.stun,1.52);b.stun=1.45;
      b.hissAt=c.hissAt=G.t+.78;b.rival=c;c.rival=b;
      tease(b);sfx.catHit();ring(b.x,b.y,'#fff2b7',3,38,.26);
      return;
    }
  }
  function catStep(c,dt){
    if(!(dt>0)||!G.pursuit||!live(c))return false;
    if(c.boxUntil>G.t&&!c.boxCounted){
      const key=room(c);
      if(key!=null){
        if(c.boxRoom!=null&&c.boxRoom!==key){c.boxCounted=true;Comedy.emit('boxRooms',{c});}
        c.boxRoom=key;
      }
    }
    if(c.hissAt!=null&&G.t>=c.hissAt){
      if(G.t-c.hissAt<.83&&c.rival&&live(c.rival)&&visible(c,c.rival,TILE*5)){
        c.ang=Math.atan2(c.rival.y-c.y,c.rival.x-c.x);
        if(!c.hissed){
          c.hissed=true;
          const t=AU.now()+.1;
          AU.noise(t,.35,3100,.052,'highpass');AU.noise(t+.19,.27,4500,.031,'bandpass');
        }
      }else{c.hissAt=null;c.rival=null;c.hissed=false;}
    }
    if(c.slideT>0||c.stun>0||c.chaos>0||G3.catchState())return false;
    if(c.cleanPaw){c.cleanPaw=false;c.groomAt=G.t;}
    if(c.boxUntil>G.t)return false;
    if(c.robotSeat&&ride?.c===c){
      if(c.hunt&&Senses.sees(c,Math.hypot(c.x-rat.x,c.y-rat.y)))endRide();
      else return true;
    }
    const d=Math.hypot(c.x-rat.x,c.y-rat.y);
    if(d<10*TILE&&c.state==='chase'&&!(c.hissAfter>G.t)&&!(c.sniffAt>G.t-.8)){
      for(const b of G.cats){
        if(c===b||!live(b)||b.slideT>0||b.stun>0||b.robotSeat||b.boxUntil>G.t||b.hissAfter>G.t)continue;
        if(!near(b,c,18)||!lineOfSight(c.x,c.y,b.x,b.y)||
           (c.vx-b.vx)*(b.x-c.x)+(c.vy-b.vy)*(b.y-c.y)<1150)continue;
        c.hissAt=b.hissAt=G.t;c.hissAfter=b.hissAfter=G.t+5;
        c.rival=b;b.rival=c;c.stun=b.stun=.79;
        c.vx=c.vy=b.vx=b.vy=0;
        return true;
      }
    }
    if(c.strikeAt!=null){
      if(G.t-c.strikeAt>.48||!c.hunt||G.inHole||G.inPipe)c.strikeAt=null;
      else if(d>76||rat.dashT>0||rat.spray){
        // At the bedroom slipper give the local prop priority. Elsewhere the
        // same cat gets a different prize on each miss, without rolling RNG.
        const shoe=G.items?.some(it=>it.id==='slipper'&&it.floor===G.floor&&near(c,it,2*TILE));
        c.misses=(c.misses||0)+1;
        c.wrongCatch=shoe?'slipper':['slipper','sock','duck'][(c.misses-1)%3];
        c.strikeAt=null;c.toyAt=G.t;tease(c);sfx.click();
      }
    }else if(c.state==='chase'&&c.hunt&&d<59&&d>HERO3.catchRange(c,19)&&
      !(G.t<c.tryAfter)&&lineOfSight(c.x,c.y,rat.x,rat.y)){
      c.strikeAt=G.t;c.tryAfter=G.t+3.7;
    }
    if(c.state==='search'&&d<16*TILE&&!(c.nextSniff>G.t)){
      c.nextSniff=G.t+.18;
      const p=Senses.sniff(c);
      if(p&&p!==c.sniffedPile&&near(c,p,TILE*1.85)){
        c.sniffedPile=p;c.sniffAt=G.t;c.nextSniff=G.t+3;
        c.ang=Math.atan2(p.y-c.y,p.x-c.x);
      }
    }
    if(c.sniffAt!=null&&G.t-c.sniffAt<.39&&c.state==='search'){
      const t=G.t-c.sniffAt,step=t<.14?0:dt*87;
      const x=c.x,y=c.y;
      c.vx=c.vy=0;
      c.x-=step*Math.cos(c.ang);c.y-=step*Math.sin(c.ang);
      resolveTile(c,15,x,y);
      return true;
    }
    return false;
  }
  function turn(c,vx,vy){
    if(c.state!=='chase'||c.slideT>0||Math.hypot(c.vx,c.vy)<115||Math.hypot(vx,vy)<70)return;
    const d=Math.atan2(vy,vx)-c.ang,amount=Math.atan2(Math.sin(d),Math.cos(d));
    if(Math.abs(amount)>.68&&!(c.nextSkid>G.t)){
      c.driftAt=G.t;c.drift=Math.sign(amount);c.nextSkid=G.t+.56;
    }
  }
  function robot(){
    const bot=typeof Pranks!=='undefined'?Pranks.robot():null;
    if(ride){
      const {c}=ride;
      if(!bot||bot!==ride.bot||bot.ride!==c||!live(c)||!G.cats.includes(c)||G.t>=ride.until||
         c.stun>0||c.slideT>0||G3.catchState()||!near(c,bot,1.02*TILE)||
         CITYCATS.forbidden(bot.x/TILE,bot.y/TILE)||!lineOfSight(c.x,c.y,bot.x,bot.y)){
        endRide();return;
      }
      c.x=bot.x;c.y=bot.y;c.ang=bot.angle;c.vx=c.vy=0;c.forcedStep=true;
      c.safeX=c.x;c.safeY=c.y;
      return;
    }
    if(!bot||bot.ride||!bot.speed||bot.floor!==G.floor||bot.catAfter>G.t||G3.catchState())return;
    const c=G.cats.find(c=>live(c)&&!c.hunt&&['patrol','search','lured'].includes(c.state)&&c.stun<=0&&c.slideT<=0&&
      !(c.boxUntil>G.t)&&visible(c,bot,TILE*.78));
    if(!c)return;
    ride={c,bot,until:G.t+4.1};bot.catAfter=G.t+16;bot.ride=c;c.robotSeat=true;c.path=[];
  }

  // A delayed relay uses witnesses from the same floor with sight of the
  // previous speaker. No extra panic scores and no free information for hunters.
  function relay(n){
    ensure();
    if(G.t<screamUntil||!live(n)||!near(n,rat,10*TILE))return;
    screamUntil=G.t+3.4;
    const seen=new Set([n]);
    let last=n;
    for(let i=0;i<3;i++){
      const next=G.npcs.find(a=>!seen.has(a)&&active(a)&&!a.post?.office&&visible(a,last,TILE*3.4));
      if(!next)break;
      seen.add(next);
      echoes.push({n:next,last,grid:MAP[G.floor].grid,at:G.t+.23*(i+1),i});
      last=next;
    }
  }
  function humanSlip(n,p){
    ensure();
    const agent=n.role==='agent',suit=!n.role&&n.look?.top==='suit';
    const clean=p.moppedBy===n||n.state==='mop'&&n.mopTarget===p;
    const cup=n.cup||n.look?.takeaway&&n.carries&&!n.dropped;
    const camera=!cup&&(agent||n.look?.phone||n.cameraman&&n.state==='watch');
    n.flop={time:G.t,cup:!!cup,phone:!!camera,suit};
    n.annoyedAt=null;n.backUntil=0;n.complain=null;
    n.inquest=null;n.hopUntil=0;n.victimUntil=G.t+21;
    if(clean){Comedy.emit('mopSlip',{n,p});n.mopT=0;n.mopTarget=null;}
    if(agent)Comedy.emit('agentSlip',{n,p});
    if(suit)Comedy.emit('suitSlip',{n,p});
    if(n.persona)Comedy.emit('npcSlip',{n,p,cleaning:clean});
    if(live(n))relay(n);
  }
  function mopped(n,p){
    ensure();
    mops.push({n,x:p.x,y:p.y,grid:MAP[G.floor].grid,until:G.t+8});
    if(mops.length>12)mops.shift();
    Pranks.emit('mop',{n,p});
  }
  function dropped(p){
    ensure();
    if(!p.fromRat||p.trail||p.deckY!=null||p.floor!==G.floor)return;
    for(const job of mops){
      const n=job.n;
      if(job.grid!==MAP[G.floor].grid||job.until<G.t||!live(n)||
         !near(p,job,TILE*1.6)||!visible(n,p,5*TILE)||['slip','rage','chase','downed','sleep'].includes(n.state))continue;
      job.until=-1;n.annoyedAt=G.t;n.gazeX=rat.x;n.gazeY=rat.y;
      if(n.persona)say(n,'我。刚。拖。完。',1.7);
      else addText(n.x,n.y-40,'我刚拖完……','#ffdfa9',15);
      break;
    }
  }
  function quilt(n){n.quiltAt=G.t;}
  function meal(n){
    n.breadAt=G.t;
    if(!n.carries||n.dropped)return;
    const a=n.ang||0;
    n.carries=false;n.dropped=true;
    const x=n.x+Math.cos(a)*10,y=n.y+Math.sin(a)*10;
    const spot=isBlockedAt(x,y,4)?n:{x,y};
    G.foods.push({x:spot.x,y:spot.y,floor:n.floor,type:'cheese',sandwich:true,since:G.t,born:0,pop:0,seed:n.seed||0});
  }
  function sandwich(f){
    const {addPart,boxG,meshOf,matBody,makeModel}=RIG,parts=[];
    for(const [h,w,color] of [[-.036,.18,'#b67532'],[-.01,.194,'#6fac49'],[.008,.176,'#ffd771'],[.037,.18,'#f1ae5e']])
      addPart(parts,boxG(w,Math.abs(h)>.03?.045:.022,.15),color,0,h,0);
    const root=new THREE.Group(),loaf=meshOf(parts,matBody());root.add(loaf);
    return makeModel(root,()=>{
      const t=clamp((G.t-f.since)/.48,0,1);
      loaf.position.y=.08+.95*(1-t*t)+.034*Math.sin(G.t*3);
      loaf.rotation.set((1-t)*3.5,G.t*.72,0);
    });
  }
  function snap(n){
    if(n.watchSource?.cause!=='slip'||!n.watchSource.film||n.backed||n.rail||n.seatMix||n.look?.prop==='crate')return;
    n.backed=true;n.cameraman=true;n.backUntil=G.t+.83;
    say(n,'往后退一点……');
  }
  function step(n,dt){
    if(!(dt>0)||!live(n)||['slip','downed','sleep','rage','chase','wake','cross'].includes(n.state))return false;
    if(n.complain&&n.complain.until<=G.t)n.complain=null;
    let facing=null,walking=false;
    if(n.annoyedAt!=null&&G.t-n.annoyedAt<(n.recoilFrom?.30:1.55)){
      const t=G.t-n.annoyedAt;
      const from=n.recoilFrom;
      // 脚边刚落下一摊：坐着的人立刻起身离开，站着的人迅速向后跳开半步后直接交还避让逻辑。
      if(from && n.seatMix>0){n.recoilFrom=null;n.annoyedAt=null;return false;}
      facing=from?(t<.06?n.ang:Math.atan2(n.gazeY-n.y,n.gazeX-n.x)):(t<.35?n.ang:Math.atan2(n.gazeY-n.y,n.gazeX-n.x));
      if(from&&t<.30){
        const ax=n.x-from.x,ay=n.y-from.y,l=Math.hypot(ax,ay)||1;
        const len=dt*155*(1-t/.30*.45);
        const x=n.x+(l>1?ax/l:Math.cos(n.ang+Math.PI))*len,y=n.y+(l>1?ay/l:Math.sin(n.ang+Math.PI))*len;
        if(!isBlockedAt(x,y,12)&&(G.inBuilding||G.floor||!onRoad(x,y))){
          const px=n.x,py=n.y;n.x=x;n.y=y;resolveTile(n,11,px,py);
          walking=true;
          n.vx=(n.x-px)/dt;n.vy=(n.y-py)/dt;n.walkSpeed=Math.hypot(n.vx,n.vy);
          humanStride(n,n.walkSpeed*dt/TILE,dt);
        }else n.recoilFrom=null;
      }else if(from)n.recoilFrom=null;
    }else if(n.recoilFrom){n.recoilFrom=null;return false;
    }else if(n.hushAt!=null&&G.t-n.hushAt<.81){
      n.bubble=null;facing=Math.atan2(n.gazeY-n.y,n.gazeX-n.x);
    }else if(n.hopUntil>G.t||n.complain?.until>G.t){
      const hop=n.hopUntil>G.t;
      const target=hop?n.cleanSpot:n.complain.agent;
      if(!target||(!hop&&(!G.pursuit.units.includes(target)||!visible(n,target,4*TILE)))){n.complain=null;return false;}
      facing=Math.atan2(target.y-n.y,target.x-n.x);
      if(!near(n,target,hop?6:43)){
        const dx=Math.cos(facing),dy=Math.sin(facing);
        const len=dt*(hop?48:57);
        const x=n.x+dx*len,y=n.y+dy*len;
        if(!isBlockedAt(x,y,12)&&(G.inBuilding||G.floor||!onRoad(x,y))){
          const px=n.x,py=n.y;n.x=x;n.y=y;resolveTile(n,11,px,py);
          if(!hop){
            walking=true;
            n.vx=(n.x-px)/dt;n.vy=(n.y-py)/dt;n.walkSpeed=Math.hypot(n.vx,n.vy);
            humanStride(n,n.walkSpeed*dt/TILE,dt);
          }
        }
      }
    }else return false;
    const turn=facing-n.ang;
    n.ang+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*(n.annoyedAt!=null&&G.t-n.annoyedAt<1.55?2.5:9)));
    if(!walking)n.vx=n.vy=n.walkSpeed=n.stepWeight=0;
    return true;
  }
  function hop(n){
    if(!n.flop?.suit||!live(n))return;
    for(const offset of [0,1.3,-1.3,Math.PI]){
      const a=n.ang+offset,x=n.x+Math.cos(a)*39,y=n.y+Math.sin(a)*39;
      if(isBlockedAt(x,y,12)||!lineOfSight(n.x,n.y,x,y)||!G.inBuilding&&!G.floor&&onRoad(x,y))continue;
      if(G.poops.some(p=>p.floor===n.floor&&p.deckY==null&&near(p,{x,y},humanSlipRadius(p)+4)))continue;
      n.hopUntil=G.t+1.24;n.cleanSpot={x,y};say(n,'我另一只鞋呢？');
      break;
    }
  }
  function incident(key,kind,amount,at,source){
    if(!G.pursuit||amount<10000||G.over||G.inPipe||BAYRAIL.active())return;
    ensure();
    const point=at&&Number.isFinite(at.x+at.z)?{x:at.x*TILE,y:at.z*TILE}:
      source&&Number.isFinite(source.x+source.y)?source:rat;
    const collapse=kind==='building'&&key==='broken';
    for(const u of G.pursuit.units){
      if(u.role!=='agent'||!live(u)||u.slipT>0||!near(point,u,(collapse?16:10)*TILE))continue;
      u.coverCase=G.t;
      if(u.inquest?.type==='sample')u.inquest=null;
      if(collapse)u.reportAt=G.t+.53;
    }
    if(G.t<hushUntil||rat.hidden>0||G.inHole||rat.deck||!near(point,rat,16*TILE))return;
    hushUntil=G.t+2.5;echoes.length=0;
    let total=0;
    for(const n of G.npcs){
      if(!active(n)||!visible(n,rat,TILE*8)||!near(n,point,TILE*12))continue;
      n.hushAt=G.t;n.gazeX=rat.x;n.gazeY=rat.y;n.bubble=null;
      npcLook(n,rat.x,rat.y,.53,.8);
      if(++total>=9)break;
    }
  }
  function inspect(u,dt){
    if(u.role!=='agent'||u.attack||u.slipT>0||u.jetLift||G3.catchState())return false;
    const until=u.inquest?.until;
    if(until<=G.t)u.inquest=null;
    if(u.reportAt!=null&&G.t>=u.reportAt){
      u.reportAt=null;
      u.inquest={type:'report',at:G.t,until:G.t+2.23};
    }else if(!u.inquest&&u.coverCase!=null&&G.t-u.coverCase<.5){
      u.inquest={type:'protect',at:G.t,until:u.coverCase+.53};
    }
    if(!u.inquest&&!(u.scanAfter>G.t)&&!G.inHole&&!G.inPipe){
      u.scanAfter=G.t+.32;
      const p=G.poops.find(p=>p!==u.sampled&&p.fromRat&&!p.trail&&!p.debris&&p.floor===u.floor&&
        p.deckY==null&&p.grip>0&&visible(u,p,TILE*1.7));
      if(p){
        u.inquest={type:'sample',at:G.t,until:G.t+2.26,p};
        u.sampled=p;u.scanAfter=G.t+8;
        u.ang=Math.atan2(p.y-u.y,p.x-u.x);
      }
    }
    if(!u.inquest)return false;
    if(u.inquest.p&&!G.poops.includes(u.inquest.p)){u.inquest=null;return false;}
    if(!u.inquest.witnesses){
      u.inquest.witnesses=true;
      let count=0;
      for(const n of G.npcs){
        if(!active(n)||!(n.victimUntil>G.t||n.grudge>0)||!visible(n,u,4*TILE))continue;
        n.complain={agent:u,until:G.t+2.25};say(n,['就这只！','算上我的鞋！','我有视频！'][count]);
        if(++count===3)break;
      }
    }
    u.vx=u.vy=u.walkSpeed=u.stepWeight=u.runMix=0;u.state='idle';
    return true;
  }
  function update(dt){
    ensure();
    if(!(dt>0)||!run||G.over||!G.running){if(!run||G.over)endRide();return;}
    robot();
    for(const u of run.units){
      if(u.flop&&u.role==='agent'&&u.state==='slip'&&u.flop.phone){
        const age=G.t-u.flop.time;
        if(!u.flop.shot&&age>=.65){sfx.camera();u.flop.shot=true;}
        if(!u.flop.second&&age>=1.33){sfx.camera();u.flop.second=true;}
      }
    }
    for(let i=echoes.length-1;i>=0;i--){
      const e=echoes[i];
      if(G.t<e.at)continue;
      echoes.splice(i,1);
      if(e.grid!==MAP[G.floor].grid||!active(e.n)||!visible(e.n,e.last,TILE*4))continue;
      e.n.echoAt=G.t;say(e.n,['啊！','啊啊！','我也不知道啊！'][e.i],1.08);
      npcLook(e.n,e.last.x,e.last.y,.21,.52);sfx.scream();
    }
  }
  return {update,hit,bowling,catStep,slipCat,turn,humanSlip,dropped,mopped,quilt,meal,sandwich,
    relay,snap,step,hop,incident,inspect};
})();
