// Observations belong to the grid where they happened. A route to a sound or
// last sighting never reads the player's new coordinates.
const Senses=(()=>{
  let memory,signals,serial;
  function reset(){memory=new WeakMap();signals=[];serial=0;}
  function mind(a){
    const grid=MAP[a.floor]?.grid;
    let m=memory.get(a);
    if(!m||m.grid!==grid){
      m={grid,heard:0,travel:null,following:false,swept:false,until:0,check:0};
      memory.set(a,m);
    }
    return m;
  }
  function noise(x,y,power,kind='sound'){
    if(!G.pursuit||!G.running||!G3.started||G.over||power<=0||!Number.isFinite(x+y)||
      G.inPipe||rat.deck||BAYRAIL.active()||rat.stairway||G.inBuilding?.riding||
      (typeof TideSewer!=='undefined'&&TideSewer.active()))return;
    const reach=Math.min(16,1.1+power*.36)*TILE;
    signals.push({x,y,kind,id:++serial,reach,t:G.t,grid:MAP[G.floor].grid});
    if(signals.length>18)signals.shift();
  }
  function steps(sp){
    if(G.inHole||rat.hidden>0||G3.catchState())return;
    const power=rat.sprinting||sp>CFG.ratSpeed*1.18?12:rat.hero==='rat'?1.25:rat.hero==='hamster'?3.2:5;
    noise(rat.x,rat.y,power*(G.evt?.noise??1)*(G.quietT>0?.45:1),'steps');
  }
  function hears(a,m){
    let best=null,score=-1;
    for(let i=signals.length-1;i>=0;i--){
      const s=signals[i];
      if(s.id<=m.heard||G.t-s.t>1.1)break;
      if(s.grid!==m.grid)continue;
      const d=Math.hypot(a.x-s.x,a.y-s.y);
      if(d>s.reach)continue;
      const value=s.reach*(lineOfSight(a.x,a.y,s.x,s.y)?1:.58)-d;
      if(value>score&&value>0){score=value;best=s;}
    }
    m.heard=serial;
    return best;
  }
  function sees(a,d,human=false){
    if(G.inHole||G.inPipe||rat.hidden>0||rat.inv>0||a.floor!==G.floor||(typeof TideSewer!=='undefined'&&TideSewer.active()))return false;
    const chase=a.state==='chase'||!!a.attack,light=G.lampGlow>.35||G.tvT>0||G.lampBoost>0||G.evtMoon>0;
    const earlyCat=!human&&typeof TideStory!=='undefined'&&TideStory.isEarlyQuestGrace&&TideStory.isEarlyQuestGrace();
    const radius=(human?humanSight(a):a.def.sight*1.44)*(chase?1.35:1)*(G.evt?.mist ? .66 : 1)*
      (light?1.22:1)*(rat.still>1.1&&!light ? .85 : 1)*(rat.hero==='rat'&&!rat.sprinting&&!chase ? .91 : 1)*(earlyCat?.50:1);
    if(d>radius)return false;
    if(d>(chase?2.15:1.24)*TILE && a.role!=='tank'){
      const half=chase?2.32:human?1.31:a.def.fov*1.22;
      const dot=Math.cos(a.ang)*(rat.x-a.x)+Math.sin(a.ang)*(rat.y-a.y);
      if(dot<d*Math.cos(half))return false;
    }
    return lineOfSight(a.x,a.y,rat.x,rat.y);
  }
  function humanSight(u){return (u.role==='tank'?18:u.role==='army'||u.role==='agent'?12:10)*TILE;}
  function sniff(c){
    let best=null,margin=0;
    for(const p of G.poops){
      if(p.floor!==c.floor||p.deckY!=null||!p.fromRat||!p.grip||!p.fresh||p.debris||p.cool?.[c.idx]>G.t)continue;
      const d=Math.hypot(p.x-c.x,p.y-c.y);
      const range=(POO[p.type]?.smell||1)*p.fresh*(3.6+p.runny)*TILE;
      if(range-d>margin&&lineOfSight(c.x,c.y,p.x,p.y)){best=p;margin=range-d;}
    }
    return best;
  }
  function path(a,goal){
    if(lineOfSight(a.x,a.y,goal.x,goal.y))return [{x:goal.x,y:goal.y}];
    return findPath(a.x,a.y,goal.x,goal.y,a.floor,false,a.def&&G.pursuit?CITYCATS.forbidden:null,520)||[];
  }
  function lead(a,m,spot,kind){
    m.travel={x:spot.x,y:spot.y,kind};
    m.until=G.t+(m.following?(a.role?8:4.3):kind==='smell'?2.55:3.1);
    m.swept=false;a.path=path(a,spot);a.pathT=0;
  }
  function sighting(a,m){
    m.following=true;m.last={x:rat.x,y:rat.y};m.travel=null;
    m.heard=serial;m.check=0;
    if(a.state!=='chase'){a.path=[];a.pathT=0;}
  }
  function decoy(c){
    if(CITYCATS.chasing(c))questTick('lure');
    memory.delete(c);
    Evidence.attach(c,null);
  }
  function investigate(a,dt,human=false){
    const m=mind(a);
    if(!m.travel&&m.following)lead(a,m,m.last,'last');
    if(G.t>=m.check){
      m.check=G.t+.21;
      const s=hears(a,m);
      if(s&&(!m.travel||Math.hypot(s.x-m.travel.x,s.y-m.travel.y)>.65*TILE)){
        lead(a,m,s,'sound');
      }else if(!human&&!m.travel){
        const p=sniff(a);
        if(p&&m.sniffed!==p){m.sniffed=p;lead(a,m,p,'smell');}
      }
    }
    if(!m.travel)return false;
    if(G.t>=m.until){
      if(m.following)Casebook.event('lost');
      m.following=false;m.travel=null;m.last=null;
      a.path=[];a.state='patrol';a.pathT=a.alert=0;
      return false;
    }
    a.state='search';
    while(a.path.length&&dist(a.x,a.y,a.path[0].x,a.path[0].y)<12)a.path.shift();
    if(!a.path.length){
      a.ang+=dt*(a.seed%2===0?-2.55:2.55);
      if(!m.swept){
        m.swept=true;if(!human)m.until=Math.min(m.until,G.t+(m.following?2.1:1.35));
        m.turnAt=G.t+.58;
      }
      if(m.turnAt&&G.t>m.turnAt){
        m.turnAt=human?G.t+1.25:0;
        for(let i=0;i<5;i++){
          const angle=a.ang+i*1.25;
          const radius=human&&m.until-G.t<3?3.1:1.57;
          const x=a.x+radius*TILE*Math.cos(angle),y=a.y+radius*TILE*Math.sin(angle);
          if(!isBlockedAt(x,y,14)&&lineOfSight(a.x,a.y,x,y)){a.path=[{x,y}];break;}
        }
      }
    }
    return true;
  }
  function cat(c,d,dt){
    if(c.state==='lured')return false;
    const earlyCat=typeof TideStory!=='undefined'&&TideStory.isEarlyQuestGrace&&TideStory.isEarlyQuestGrace();
    if(c.hunt&&sees(c,d)){sighting(c,mind(c));return true;}
    if(earlyCat&&d>4.8*TILE&&c.state!=='chase')return false;
    investigate(c,dt);
    return false;
  }
  function human(u,d,dt){
    const m=mind(u);
    if(sees(u,d,true)){sighting(u,m);return true;}
    if(u.last){m.last=u.last;m.following=true;u.last=null;}
    if(investigate(u,dt,true))return false;
    u.state='patrol';
    if(u.path.length&&dist(u.x,u.y,u.path[0].x,u.path[0].y)<12)u.path.shift();
    if(!u.path.length){
      u.ang+=dt*1.1;
      if(!(m.patrol>G.t)){
        m.patrol=G.t+1.9;
        const ang=u.ang+rnd(-1.35,1.35),x=u.x+2.7*TILE*Math.cos(ang),y=u.y+2.7*TILE*Math.sin(ang);
        if(!isBlockedAt(x,y,14)&&lineOfSight(u.x,u.y,x,y))u.path=[{x,y}];
      }
    }
    return false;
  }
  function status(){
    if(G.inPipe||rat.deck||BAYRAIL.active()||G.over||G3.catchState()||(typeof TideSewer!=='undefined'&&TideSewer.active()))return '';
    let search='',chase=0;
    for(const a of [...G.cats,...G.pursuit.units]){
      if(a.floor!==G.floor||a.dead||a.stun>0||a.slideT>0||dist(a.x,a.y,rat.x,rat.y)>10*TILE)continue;
      if(a.state==='chase')chase++;
      if(a.state==='lured')search='被引开';
      if(a.state==='search')search=({sound:'循声调查',smell:'循味调查',last:'搜索中'})[mind(a).travel?.kind]||'搜索中';
    }
    return chase?'追逐中 ×'+chase:search;
  }
  reset();
  return {reset,noise,steps,cat,human,decoy,status,sniff,sees};
})();
