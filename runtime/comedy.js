// Shared cues observe the simulation. A punch line never books an extra claim.
const Comedy=(()=>{
  'use strict';
  let run,s;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const floor=()=>G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:0;
  const ground=()=>!rat.deck&&!rat.stairway&&!G.inBuilding?.riding&&!G.inPipe&&!G.fall&&!BAYRAIL.active();
  function sync(){
    if(s&&run===G.pursuit)return;
    run=G.pursuit;
    if(s?.litter)RIG.disposeModel(s.litter);
    s={hot:-1,java:-1,shock:-1,eat:-1,proud:-1,peek:-1,pop:-1,gas:-1,drop:null,
      nextSmell:0,nextSteam:0,nextSlide:0,nextNote:0,nextBig:0,
      nextBeat:0,steps:new Map(),chased:false,escapes:0};
  }
  function stamp(){
    const t=AU.now(),ui=AU.bus('ui');
    AU.impulse(t,.14,ui);
    AU.noise(t,.086,1650,.11,'lowpass',ui);
    AU.tone(t+.049,137,62,.12,'triangle',.052,ui);
    AU.noise(t+.095,.13,2900,.025,'highpass',ui);
  }
  function tiny(){
    AU.tone(AU.now(),310,117,.082,'sawtooth',.048);
    AU.tone(AU.now()+.045,155,85,.08,'triangle',.063);
  }
  function empty(){
    sync();
    if(!ground()||G.inHole||s.gas>G.t||G3.catchState())return;
    s.gas=G.t+1.35;tiny();
    const a=rat.ang,point=rearPoint(rat.x,rat.y,a);
    FX3.spray(point.x/TILE,point.y/TILE,a,HERO3.active.body.height,'#efdca9');
    addText(point.x,point.y-18,'噗。','#ffe9aa',14);
    if(!R3.scene)return;
    if(!s.litter){
      s.litter=new THREE.Group();
      for(let i=0;i<6;i++){
        const bits=[];
        if(i%2)RIG.addPart(bits,RIG.sphG(1,7,4),'#9aaf46',0,0,0,0,0,0,.06,.004,.025);
        else RIG.addPart(bits,RIG.boxG(.084,.003,.065),'#fff5d7');
        s.litter.add(RIG.meshOf(bits,RIG.matBody()));
      }
      R3.add(s.litter);
    }
    s.map=MAP[G.floor];s.orig=point;s.angle=a;s.base=floor();
  }
  function scraps(){
    if(!s.litter)return;
    const u=(G.t-s.gas+1.35)/.95;
    s.litter.visible=u>=0&&u<1&&ground()&&MAP[G.floor]===s.map;
    if(!s.litter.visible)return;
    s.litter.children.forEach((paper,i)=>{
      const angle=s.angle+(i-2.5)*.24,d=.16+(1-(1-u)**2)*(.58+i*.085);
      const x=s.orig.x/TILE-Math.cos(angle)*d,z=s.orig.y/TILE-Math.sin(angle)*d;
      paper.visible=lineOfSight(s.orig.x,s.orig.y,x*TILE,z*TILE);
      paper.position.set(x,s.base+.018+(i%3*.07+.16)*Math.sin(u*Math.PI),z);
      paper.rotation.set(Math.sin(9*u+i),3*u+i,5*u);
      paper.scale.setScalar(Math.min(1,(1-u)*6));
    });
  }
  function size(p,escaping){
    // 满蓄且余料充沛时触发巨坨；轻点/低力度不再随机放大，保证大小与力度成正比。
    const fullCharge = !escaping && !p.pellet && p.runny >= .95 && rat.gut >= CFG.gutMax * .48;
    p.giant = fullCharge && ground() && !G.inHole;
    if(p.giant)p.r*=1.45;
  }
  function slip(actor,p){
    sync();
    if(p.type==='banana'){
      for(const k of ['slideVX','slideVY','slipVx','slipVy'])
        if(Number.isFinite(actor[k]))actor[k]*=2.85;
      if(Number.isFinite(actor.slipT)&&actor.slipT>0)actor.slipT=Math.min(4.2,actor.slipT*2.2);
      if(Number.isFinite(actor.slideT)&&actor.slideT>0)actor.slideT=Math.min(3.2,actor.slideT*2.2);
      if(typeof Mischief!=='undefined'&&Mischief.beginSlide)Mischief.beginSlide(actor,p);
      addText(actor.x,actor.y-42,'香蕉超级大漂移！','#ffe666',18);
    }
    if(POO[p.type]?.sticky){
      if(s.steps.size>=16)s.steps.delete(s.steps.keys().next().value);
      s.steps.set(actor,{until:G.t+6,x:actor.x,y:actor.y,d:0,map:MAP[G.floor]});
    }
    if(s.nextSlide>G.t||distance(actor,rat)>TILE*12)return;
    if(typeof TideStory!=='undefined'){
      const role=actor.role==='agent'?'agentSlip':actor.role==='tank'?'tankSlip':actor.houseLabel?'ownerSlip':'slip';
      TideStory.onAction(role,actor.x,actor.y,actor.floor||0,{wokeOwner:!!actor.houseLabel});
    }
    s.nextSlide=G.t+.14;
    const t=AU.now();
    AU.tone(t,750,1310,.062,'sine',.049);
    AU.tone(t+.056,1230,296,.124,'triangle',.055);
  }
  function footsteps(){
    for(const [a,e] of s.steps){
      if(G.t>=e.until||a.dead||a.floor!==G.floor||e.map!==MAP[G.floor]||distance(a,rat)>TILE*11){
        s.steps.delete(a);continue;
      }
      const d=distance(e,a);
      e.x=a.x;e.y=a.y;
      if(a.slipT>0||a.slideT>0||d>TILE)continue;
      e.d+=d;
      if(e.d<20||G.t<s.nextBeat)continue;
      e.d=0;s.nextBeat=G.t+.108;
      AU.tone(AU.now(),96,555,.092,'sine',.063);
      AU.noise(AU.now(),.052,1220,.027);
    }
  }
  function bill({key,kind,amount,at,source,root,asset}){
    Antics.incident(key,kind,amount,at,source);
    if(typeof TideStory!=='undefined'){
      const bx=at&&Number.isFinite(at.x)?at.x*TILE:rat.x,bz=at&&Number.isFinite(at.z)?at.z*TILE:rat.y;
      const mapKey=key==='carExplodes'?'carExplode':key==='carCrashes'?'carCrash':key==='airdropHit'?'airdropHit':
        key==='building'||key==='buildings'?'building':key.startsWith('prank')?'prank':key;
      const indoorCam=!!G.inBuilding||key.startsWith('prank')||key==='building';
      TideStory.onAction(mapKey,bx,bz,G.floor||0,{camera:indoorCam});
      if(typeof OpeningScene!=='undefined'&&OpeningScene.onPlayerEvent&&(key==='carSlips'||key==='carCrashes'||key==='carExplodes')){
        OpeningScene.onPlayerEvent(mapKey);
      }
    }
    if(root.count>=2&&G.t>=s.nextNote){
      const hz=330*Math.pow(2,Math.min(19,root.count-2)/12);
      AU.tone(AU.now(),hz,hz,.167,'triangle',.067);
      s.nextNote=G.t+.06;
    }
    if(amount>=10000&&G.t>=s.nextBig){
      s.nextBig=G.t+1.2;
      const car=key==='carCrashes'&&asset&&Number.isFinite(asset.x);
      const x=car?asset.x/TILE:at?.x??root.x,z=car?asset.y/TILE:at?.z??root.z;
      if(Math.hypot(rat.x/TILE-x,rat.y/TILE-z)<12 && root.scope===WRECK3.layer()){
        s.shock=G.t+1.8;
        G.hitStop=Math.max(G.hitStop||0,.048);
      }
    }
    if(root.total>=150000&&root.total-amount<150000){
      const t=AU.now()+.26;
      AU.tone(t,105,69,.84,'sawtooth',.025);
      for(let i=0;i<7;i++)AU.noise(t+.079*i,.15,2330-i*132,.026,'bandpass');
    }
  }
  function emit(kind,data={}){
    sync();
    Satire.emit(kind,data);
    Pranks.emit(kind,data);
    Luggage.emit(kind,data);
    if(kind==='reset'&&typeof EventNPCs!=='undefined')EventNPCs.clearAll();
    if(typeof DistrictPlay!=='undefined')DistrictPlay.emit(kind,data);
    if(typeof WorldEncounters!=='undefined')WorldEncounters.emit(kind,data);
    if(typeof TideWorldSystems!=='undefined')TideWorldSystems.emit(kind,data);
    if(kind==='reset'){
      if(typeof TideStreetEcology!=='undefined')TideStreetEcology.reset();
      if(typeof TideSewer!=='undefined')TideSewer.reset();
      if(typeof TideIndoorSystems!=='undefined')TideIndoorSystems.reset();
    }
    if(typeof TideStory!=='undefined'&&kind!=='bill'&&kind!=='reset'){
      if(typeof OpeningScene!=='undefined'&&OpeningScene.onPlayerEvent&&(kind==='drop'||kind==='eat')){
        OpeningScene.onPlayerEvent(kind);
      }
      const px=data?.p?.x??data?.at?.x??data?.x??(typeof rat!=='undefined'?rat.x:0);
      const py=data?.p?.y??data?.at?.y??data?.y??(typeof rat!=='undefined'?rat.y:0);
      const mapped=kind==='drop'?'poop':kind;
      const cam=['wedding','copy','shopping','vending','officeChair','turnstile','treadmill',
        'shadowCinema','liveHijack','insSignFlip','dinoFossil','modernArt','protectedRat',
        'morseSOS','artSwap','weatherBalloon','fishTankBreak','cryoFreeze','crabAuction','operaGong'].includes(mapped);
      TideStory.onAction(mapped,px,py,G.floor||0,{camera:cam});
    }
    if(kind==='bill')bill(data);
    if(kind==='eat'){
      s.eat=G.t+1;
      if(data.kind==='chili')s.hot=G.t+4;
      if(data.kind==='coffee')s.java=G.t+5.5;
    }
    if(kind==='drop'){
      const p=data.p;
      Antics.dropped(p);
      if(p.giant){
        AU.impulse(AU.now(),.28);
        ring(p.x,p.y,'#ffcf60',12,128,.52);
        burst(p.x,p.y,22,'#d49b4b',240);
        G.shake=Math.max(G.shake,1.25);G.shakeT=.24;
        G.hitStop=Math.max(G.hitStop||0,.055);
        TideDynamics.emit('dust',{x:p.x/TILE,z:p.y/TILE,base:floor()},14,1.1);
        TideDynamics.rumble(p,floor());
        // 巨坨落地冲击波把周围路人和猫直接震滑飞出！仅实际波及目标时才计特种清运赔偿
        let giantHits=0;
        for(const n of [...(G.npcs||[]),...(G.owners||[])]){
          if(!n||n.dead||n.floor!==G.floor||n.seatMix||n.state==='slip')continue;
          const d=distance(n,p);
          if(d>TILE*3.2)continue;
          const a=Math.atan2(n.y-p.y,n.x-p.x);
          n.state='slip';n.slipT=1.7;n.vx=n.vy=0;
          n.slipVx=Math.cos(a)*280;n.slipVy=Math.sin(a)*280;n.ratIncidentUntil=G.t+1.8;
          Evidence.attach(n,p);
          if(typeof Mischief!=='undefined'&&Mischief.beginSlide)Mischief.beginSlide(n,p);
          giantHits++;
        }
        for(const c of G.cats||[]){
          if(!c||c.dead||c.floor!==G.floor||c.slideT>0)continue;
          const d=distance(c,p);
          if(d>TILE*3.2)continue;
          const a=Math.atan2(c.y-p.y,c.x-p.x);
          c.slideT=.55;c.slideVX=Math.cos(a)*320;c.slideVY=Math.sin(a)*320;
          c.stun=1.4;c.ratIncidentUntil=G.t+1.0;
          Evidence.attach(c,p);
          if(typeof Mischief!=='undefined'&&Mischief.beginSlide)Mischief.beginSlide(c,p);
          giantHits++;
        }
        const fee=giantHits>0&&typeof bookIncident==='function'&&p.fromRat
          ? bookIncident('foodGiantPoop',1500,null,{source:p,at:{x:p.x/TILE,z:p.y/TILE,base:floor()}})
          : '';
        addText(p.x,p.y-42,'核弹级超重巨坨！'+(fee?' '+fee:''),'#ffba42',22);
        s.big=p;s.bigAt=G.t;
      }
      if(!data.escaping){
        s.drop=p;s.peek=G.t+2.18;
        if(p.runny===1){
          s.pop=G.t+.4;
          // Keep the full thrust and cost. Only the payoff sound is tiny.
          if(p.seed<TAU*.24){p.squeak=true;tiny();}
        }
      }
    }
    if(kind==='npcSlip')Commute.delivery(data.n);
  }
  function jiggle(o){
    if(!s?.big||G.t-s.bigAt>.28||o.floor!==s.big.floor||!G.poops.includes(s.big)||distance(o,s.big)>TILE*2.3)return 0;
    const f=(G.t-s.bigAt)/.28;
    return .069*Math.abs(Math.sin(f*2*Math.PI))*(1-f);
  }
  function flavor(){
    if(!ground()||G.inHole)return;
    if(G.t<s.hot&&G.t>=s.nextSteam){
      s.nextSteam=G.t+.16;
      const b=HERO3.active.body;
      for(const sign of [-1,1]){
        const d=sign<0?-b.back:b.front;
        FX3.spray(rat.x/TILE+Math.cos(rat.ang)*d,rat.y/TILE+Math.sin(rat.ang)*d,
          rat.ang+(sign>0?Math.PI:0),b.height,sign<0?'#ffe6ce':'#ff9954');
      }
    }
    if(G.t<s.nextSmell)return;
    s.nextSmell=G.t+.24;
    for(const p of G.poops){
      if(p.floor!==G.floor||p.deckY!=null||p.trail||p.grip<=0||distance(p,rat)>TILE*16)continue;
      if(p.type==='soda'&&!p.popped&&p.life>=1.2){
        p.popped=true;p.r*=1.65;p.smear=.75;
        burst(p.x,p.y,26,'#9cf4ff',240);
        ring(p.x,p.y,'#8cf0ff',10,145,.45);
        AU.tone(AU.now(),140,980,.16,'sine',.09);
        AU.noise(AU.now(),.18,2200,.08,'bandpass');
        addNoise(24,p.x,p.y);
        G.shake=Math.max(G.shake,.95);G.shakeT=.20;
        G.hitStop=Math.max(G.hitStop||0,.04);
        if(typeof WRECK3!=='undefined'){
          WRECK3.plume({x:p.x/TILE,z:p.y/TILE,base:floor(),y:floor()+.4,scope:WRECK3.layer()},'water',2.4,2.2);
        }
        let launched=0;
        const blastR=TILE*4.0;
        for(const n of [...(G.npcs||[]),...(G.owners||[]),...(G.pursuit?.map===MAP[G.floor]?(G.pursuit.units||[]):[])]){
          if(!n||n.dead||n.floor!==G.floor||n.rail||n.altitude||n.role==='tank')continue;
          const d=distance(n,p);
          if(d>blastR)continue;
          const a=Math.atan2(n.y-p.y,n.x-p.x);
          const spd=clamp(420*(1-d/blastR*.45),240,420);
          n.state='slip';n.slipT=2.1;n.vx=n.vy=0;n.path=[];
          n.slipVx=Math.cos(a)*spd;n.slipVy=Math.sin(a)*spd;
          n.ratIncidentUntil=G.t+2.2;
          if(typeof npcDropFood==='function'&&!n.role&&n.houseId===undefined)npcDropFood(n,12);
          Evidence.attach(n,p);
          if(typeof Mischief!=='undefined'&&Mischief.beginSlide)Mischief.beginSlide(n,p);
          launched++;
        }
        for(const c of G.cats||[]){
          if(!c||c.dead||c.floor!==G.floor)continue;
          const d=distance(c,p);
          if(d>blastR)continue;
          const a=Math.atan2(c.y-p.y,c.x-p.x);
          c.slideT=.68;c.slideVX=Math.cos(a)*380;c.slideVY=Math.sin(a)*380;
          c.stun=1.6;c.ratIncidentUntil=G.t+1.2;
          Evidence.attach(c,p);
          if(typeof Mischief!=='undefined'&&Mischief.beginSlide)Mischief.beginSlide(c,p);
          launched++;
        }
        const fee=launched>0&&p.fromRat&&typeof bookIncident==='function'
          ? bookIncident('foodSodaBlast',1200,null,{source:p,at:{x:p.x/TILE,z:p.y/TILE,base:floor()}})
          : '';
        addText(p.x,p.y-42,launched>0?'汽水高压喷泉炸飞 '+launched+' 个！'+(fee?' '+fee:''):'汽水高压喷泉！','#8ef6ff',20);
      }
      if(p.type!=='durian')continue;
      const radius=TILE*Math.min(4.2,1.2+p.life*.95);
      if((p._gasFx||0)<=G.t){
        p._gasFx=G.t+.65;
        ring(p.x,p.y,'#90e848',10,radius,.52);
        burst(p.x,p.y,6,'#9ee858',85);
      }
      let gassed=0;
      for(const n of [...(G.npcs||[]),...(G.owners||[])]){
        if(!n||n.floor!==G.floor||n.dead||n.rail||n.airportStaff||n.seatMix||n.deckY!=null||
           distance(n,p)>radius||!lineOfSight(p.x,p.y,n.x,n.y))continue;
        n.stinkUntil=G.t+2.2;n.stinkFrom={x:p.x,y:p.y};
        n._durianHits=(n._durianHits||0)+1;
        gassed++;
        if(n.state!=='slip'&&n._durianHits>=2){
          // 毒气熏晕引发人群踩踏，胡乱冲撞摔倒！
          const a=Math.atan2(n.y-p.y,n.x-p.x)+(Math.random()-.5)*1.4;
          n.state='slip';n.slipT=2.0;n.vx=n.vy=0;n.path=[];
          n.slipVx=Math.cos(a)*260;n.slipVy=Math.sin(a)*260;
          n.ratIncidentUntil=G.t+2.1;n._durianHits=0;
          if(n.bubble===null||!n.bubble?.life)n.bubble={txt:pick(['谁带了榴莲？！好臭要晕了！','救命毒气弹！！','呕——腿软了！']),life:2.0,max:2.0};
          Evidence.attach(n,p);
          if(typeof Mischief!=='undefined'&&Mischief.beginSlide)Mischief.beginSlide(n,p);
        }
      }
      for(const c of G.cats||[]){
        if(!c||c.dead||c.floor!==G.floor||distance(c,p)>radius||c.slideT>0)continue;
        const a=Math.atan2(c.y-p.y,c.x-p.x);
        c.slideT=.42;c.slideVX=Math.cos(a)*240;c.slideVY=Math.sin(a)*240;c.stun=1.1;
        gassed++;
      }
      if(gassed>=2&&!p._durianBilled&&p.fromRat&&typeof bookIncident==='function'){
        p._durianBilled=true;
        const fee=bookIncident('foodDurianGas',2600,null,{source:p,at:{x:p.x/TILE,z:p.y/TILE,base:floor()}});
        addText(p.x,p.y-44,'榴莲毒气引发踩踏！'+(fee?' '+fee:''),'#a6f558',20);
      }
    }
  }
  function update(dt){
    if(!run||G.pursuit!==run)sync();
    if(!(dt>0)||!run)return;
    Pranks.update(dt);
    Antics.update(dt);
    Satire.update(dt);
    Luggage.update(dt);
    Commute.update(dt);
    if(typeof DistrictPlay!=='undefined')DistrictPlay.update(dt);
    if(typeof WorldEncounters!=='undefined')WorldEncounters.update(dt);
    if(typeof TideWorldSystems!=='undefined')TideWorldSystems.update(dt);
    if(typeof TideStreetEcology!=='undefined')TideStreetEcology.update(dt);
    if(typeof TideSewer!=='undefined')TideSewer.update(dt);
    if(typeof TideIndoorSystems!=='undefined')TideIndoorSystems.update(dt);
    if(typeof TideStory!=='undefined')TideStory.update(dt);
    if(typeof PressConference!=='undefined')PressConference.update(dt);
    if(typeof OpeningScene!=='undefined')OpeningScene.update(dt);
    if(typeof Chapter2Arcade!=='undefined')Chapter2Arcade.update(dt);
    if(typeof Chapter3CBD!=='undefined')Chapter3CBD.update(dt);
    if(typeof Chapter45MirrorMetro!=='undefined')Chapter45MirrorMetro.update(dt);
    if(typeof Chapter78PortCape!=='undefined')Chapter78PortCape.update(dt);
    if(typeof Chapter910SailFinale!=='undefined')Chapter910SailFinale.update(dt);
    flavor();footsteps();scraps();
    const chased=G.cats.some(c=>!c.dead&&c.floor===G.floor&&c.state==='chase'&&distance(c,rat)<TILE*9);
    if(run.escapes>s.escapes||s.chased&&!chased)s.proud=G.t+1.76;
    s.escapes=run.escapes;s.chased=chased;
    if(rat.charging&&rat.charge>.16&&rat.gut>=poopCostFor(1)){
      const k=clamp(rat.charge/CFG.chargeFull,0,1);
      if(G.t>=(s.strings||0)){
        s.strings=G.t+.156-.07*k;
        for(const f of [220,330,466])AU.tone(AU.now(),f*(1+.28*k),f*(1+.32*k),.11,'sawtooth',.011,AU.bus('music'));
      }
    }
  }
  // Only the local player's rig receives these additive poses. Locomotion,
  // the collision hull and the struggle timer remain authoritative.
  function pose(T,react,speed,force,act,action){
    sync();
    const now=G.t,calm=rat.hero==='capybara',ham=rat.hero==='hamster';
    const grab=G3.catchState();
    if(grab){T.startled=clamp(1-grab.t*.95,0,1);T.lid=0;return;}
    const full=clamp((rat.gut/CFG.gutMax-.73)*3.7,0,1);
    T.red=clamp(s.hot-now,0,1);
    T.bsx+=.2*full;T.bsy+=.11*full;
    T.brz+=Math.sin(now*12)*full*.1*clamp(speed/110,0,1);
    if(action==='duck'||action==='squeeze'||G.inHole){
      T.bsx*=1-full*.28;T.pry+=full*.15*Math.sin(now*24);return;
    }
    if(react.stop>0){T.pry+=.22*react.stop;T.tARY+=1.1*react.stop;}
    if(now<s.java){T.tARY+=.48*Math.sin(now*37);T.eLRX+=.27*Math.sin(now*26);}
    if(force>0){
      T.bsy-=force*.145;T.bsx+=force*.11;
      T.tARX+=.35*force;
      if(ham)T.startled=force*.6;
      if(calm){T.lid=.3;T.eRRX+=.35*Math.sin(now*22)*force;}
      return;
    }
    if(rat.spray||s.pop>now){
      T.eLRX=T.eRRX=.95;T.bsz+=.14;return;
    }
    if((rat.jumpY||0)>.04){
      if((rat.jumpVy||0)>.45){
        // 起跳上升：拉伸身躯、耳朵竖起
        T.bsy+=.22;T.bsx-=.11;T.eLRX+=.48;T.eRRX+=.48;T.tARX-=.32;
      }else if((rat.glideT||0)>0){
        // 噗噗缓降：降落伞般张耳扑腾
        T.eLRX=T.eRRX=.92;T.bsx+=.14;T.bsy-=.08;
        T.flRX=Math.sin(now*28)*.45;T.frRX=-Math.sin(now*28)*.45;
      }else{
        T.bsy+=.08;T.tARX+=.18;
      }
      return;
    }
    if((rat.landSquash||0)>.01){
      const sq=rat.landSquash;
      T.bsy-=.26*sq;T.bsx+=.22*sq;T.bsz+=.14*sq;
    }
    if(now<s.shock){
      if(calm){T.jaw=.36+.31*Math.sin(now*8);T.lid=.37;}
      else if(ham){
        T.startled=1;T.feed=.82;T.flRX=T.frRX=-1.27;T.flEB=T.frEB=-.88;T.hRZ=.22;
        T.lid=.16+.16*Math.sin(now*12);
      }else T.hRY+=.68*Math.sin((s.shock-now)*3);
      const hit=clamp((s.shock-now-1.63)*6,0,1);
      T.bsy-=.21*hit;T.bsx+=.16*hit;
      return;
    }
    if(now<s.eat){T.jaw=.47+.42*Math.sin(now*(calm?8:19));if(ham)T.feed=1;}
    const cat=rat.windowCat;
    if(cat&&cat.until>now&&BAYRAIL.active()){
      const a=rat.ang-Math.atan2(cat.y-rat.y,cat.x-rat.x);
      T.hRY=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-1.1,1.1);
      T.lid=0;T.pry+=T.hRY*.21;return;
    }
    if((Tide.railState()?.priority||Tide.railState()?.scenic)&&!rat.dashT){act(T,'sitUp',.48,now);return;}
    const urgent=rat.slack>.6||full>.69;
    if(urgent&&!rat.dashT&&!rat.dazed&&!I3.busy()){
      T.rlRZ+=.22;T.rrRZ-=.22;T.pry+=.11*Math.sin(now*11);
      if(now%4.7<.61)T.hRY+=.93;
    }
    if(speed>19||rat.dashT>0||rat.dazed>0||I3.busy())return;
    if(s.proud>now&&!calm&&!ham&&(!CONTACT3.ready||CONTACT3.clearance(rat.x/TILE,rat.y/TILE)>.47)){
      const u=1-(s.proud-now)/1.76;
      act(T,'taunt',u,u*1.76);
      T.pry+=Math.sin(u*17)*.32;T.frRX=.5+Math.sin(u*32)*.42;T.frRZ=.65;T.jaw=.53;
    }else if(s.peek>now&&s.drop&&G.poops.includes(s.drop)&&distance(s.drop,rat)<TILE*1.15){
      const u=2.18-s.peek+now;
      const nod=Math.sin(clamp((u-.7)*3,0,Math.PI*2));
      T.hRY+=1.02;T.pry+=.33;T.hRX+=.25+.24*nod;
    }
  }
  return {update,emit,pose,jiggle,empty,size,stamp,slip};
})();
