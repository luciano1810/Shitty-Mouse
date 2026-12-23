// 区域警戒使用模拟秒。位置以城市格为单位，只有目击点和寻路使用模拟像素。
const PursuitRegions=(()=>{
  'use strict';
  const seconds=[0,0,15,20,25,30,35];
  const neighbours={
    oldtown:['commercial','residential-west'],
    commercial:['residential-west','downtown','residential-mid'],
    'residential-west':['residential-mid','industrial'],
    'residential-mid':['industrial','civic-park','cape-village'],
    downtown:['civic-park','waterfront'],'civic-park':['waterfront'],waterfront:['sail-city'],
    'sail-north':['sail-city'],'sail-city':['sail-quay'],'sail-quay':['airport','cape-strand'],
    'cape-village':['cape-park'],'cape-park':['cape-strand']
  };
  const [labelX,labelY]=TIDE_SITE.world(34,21);
  const airport={id:'airport',name:'白帆机场',labelX,labelY};
  const districts=[...CITY3D.districts,airport];
  function district(x,z){
    const land=CITY3D.districtAt(x,z);
    return land&&TIDE_SITE.airfield(Math.floor(x)+.5,Math.floor(z)+.5)?airport:land;
  }
  function area(p,d){
    let r=p.regions.get(d.id);
    if(!r){
      r={id:d.id,name:d.name,x:d.labelX,z:d.labelY,train:d.train,heat:0,level:1,peak:1,
        quiet:0,seen:false,memory:0,alert:0,lastCrime:-Infinity};
      p.regions.set(r.id,r);
    }
    return r;
  }
  function publish(p){
    const r=p.region;
    p.level=r.level;p.tier=PURSUIT.tiers[r.level-1];p.next=PURSUIT.tiers[r.level]||null;
  }
  function promote(p,r,level){
    if(level<=r.level)return false;
    r.heat=Math.max(r.heat,PURSUIT.tiers[level-1].min);
    r.level=level;r.quiet=0;r.peak=Math.max(level,r.peak);
    p.peak=Math.max(p.peak,level);
    if(r===p.region){
      publish(p);
      p.spawnIn=Math.min(p.spawnIn,.55);
      sfx.warn();
    }
    return true;
  }
  function raise(p,r,level){
    if(!promote(p,r,level)||level<5)return;
    // 只有源区发起联动。邻区直接升档，不继续向外扩散，也不共享目击位置。
    for(const d of districts){
      if(d.id===r.id)continue;
      const adjacent=neighbours[r.id]?.includes(d.id)||neighbours[d.id]?.includes(r.id);
      if(level===5&&!adjacent)continue;
      const other=area(p,d);
      promote(p,other,level);
      if(level===6&&adjacent)other.alert=G.t+30;
    }
  }
  function hidden(){
    return rat.bayTunnel||G.inHole||G.inPipe||rat.hidden>0||TideSewer.active();
  }
  function place(p){
    const x=rat.x/TILE,z=rat.y/TILE,b=G.inBuilding?.building;
    if(TideSewer.active()||G.inPipe)return {kind:'drain',d:p.region};
    if(BAYRAIL.active()){
      const s=Tide.railState();
      if(s.mode==='train')return {kind:'train',d:{id:'train:'+s.train.line.id+':'+s.train.phase,name:'列车',train:s.train}};
      if(s.st.id===TIDE_SITE.terminal.station)return {kind:'station',d:airport};
      const h=CITY3D.stations.find(a=>a.id===s.st.hubId);
      return {kind:'station',d:h?district(h.x,h.z):district(x,z)};
    }
    if(TIDE_FERRY.riding())return {kind:'boat',d:{id:'boat',name:'客轮'}};
    const cabin=TIDE_RUNAWAY.state()?.g?.id||(b?.airport?TIDE_AIRPORT.state().inCabin:'');
    if(TIDE_RUNAWAY.active()||b?.airport&&cabin)
      return {kind:'plane',d:{...airport,id:'plane:'+cabin,name:'客舱'}};
    if(b?.airport)return {kind:'ground',d:airport};
    // 地籍上的建筑风格分区不参与追击，室内用建筑在地面的实际位置。
    const d=b?district(b.x0+b.w*.5,b.y0+b.d*.5)||district(b.entrance?.x,b.entrance?.y):district(x,z);
    return {kind:'ground',d};
  }
  const vehicle=k=>['train','boat','plane'].includes(k);
  function sync(p){
    const {kind,d}=place(p),old=p.region,prev=p.travel;
    const r=area(p,d||(!vehicle(prev)&&old)||CITY3D.districts[0]);
    if(!old){
      p.region=r;p.travel=kind;
      publish(p);
      return r;
    }
    if(old===r&&prev===kind)return r;
    const locked=p.markUntil>G.t;
    const spotted=!hidden()&&(old.seen&&old.level>1||locked);
    const boarded=vehicle(kind),leaving=vehicle(prev);
    if(kind==='station'&&prev==='ground')p.platformTip=spotted?G.t+15:0;
    if(boarded&&!leaving){
      const witness=prev==='station'&&old.level>1&&BAYRAIL.actors().people.some(n=>n.railCanSee&&n.seesRat&&!n.dead);
      p.reported=!hidden()&&(spotted||prev==='station'&&p.platformTip>G.t||witness);
    }
    if(kind==='drain'){p.reported=false;p.platformTip=0;}
    const intercept=leaving&&!boarded&&(p.reported||spotted);
    const follow=prev==='ground'&&kind==='ground'&&spotted;
    if(old!==r){
      old.seen=false;
      p.response=null;
      for(const u of p.units)u.borderUntil??=follow?G.t+10:G.t;
      if(!follow)p.markUntil=0;
      p.region=r;
      if(follow){
        raise(p,r,locked?old.level:old.level-1);
        spot(p);
      }
      if(boarded&&p.reported)raise(p,r,2);
      if(intercept){
        raise(p,r,2);
        r.intercept=G.t+20;
        p.reported=false;
        p.platformTip=0;
      }
      if(follow||intercept)respond(p);
      publish(p);
    }
    if(kind==='ground'&&prev==='station'&&r.intercept>G.t){
      raise(p,r,2);
      respond(p);
      r.intercept=0;
    }
    p.travel=kind;
    return r;
  }
  // One response to a reported incident or arrival. The anchor never follows a hidden player.
  function respond(p,x=rat.x,y=rat.y){
    p.response={x,y,map:MAP[G.floor],until:G.t+3};
  }
  function record(p,amount,at,indirect,key){
    const here=sync(p);
    const remote=at&&Number.isFinite(at.x+at.z)&&
      (at.scope==='street'||!G.inBuilding&&p.travel==='ground');
    const d=remote&&district(at.x,at.z);
    const r=d?area(p,d):here;
    const direct=!indirect&&['broken','wallsBroken','carCrashes','train','rail'].includes(key);
    const repeat=direct&&G.t-r.lastCrime<8;
    if(direct)r.lastCrime=G.t;
    const before=r.level;
    r.heat+=Math.round(amount*(repeat?1.5:1));
    let level=before;
    while(PURSUIT.tiers[level]?.min<=r.heat)level++;
    raise(p,r,level);
    if(r!==here||hidden())return;
    const x=remote?at.x*TILE:rat.x,y=remote?at.z*TILE:rat.y;
    if(Math.hypot(x-rat.x,y-rat.y)>12*TILE)return;
    if(level>before)respond(p,x,y);
    if(!direct)return;
    const rail=p.travel==='station'||p.travel==='train';
    const witnesses=rail?BAYRAIL.actors().people:G.npcs||[];
    if(witnesses.some(n=>!n.dead&&n.seesRat&&(rail?n.railCanSee:
      n.floor===G.floor&&Math.hypot(n.x-x,n.y-y)<12*TILE&&lineOfSight(n.x,n.y,x,y))))spot(p);
  }
  function spot(p){
    const r=p.region;
    if(r.memory>G.t&&r.level<r.peak){
      raise(p,r,r.level+1);
      r.memory=0;
    }
    r.seen=true;r.quiet=0;r.lastSeen=G.t;
    if(vehicle(p.travel))p.reported=true;
  }
  function begin(p){
    const r=sync(p);
    r.seen=r.lastSeen===G.t&&!hidden();
    if(p.travel==='station'&&r.intercept>G.t&&r.level===2)r.quiet=0;
    if(r.id==='sail-north'&&TIDE_DISTRICT.near()&&TIDE_DISTRICT.plant().phase==='escape'){
      raise(p,r,3);r.floorUntil=G.t+.1;
    }
    if(hidden())p.markUntil=0;
    if(!hidden()&&(p.markUntil>G.t||
      r.id==='airport'&&G.npcs.some(n=>n.airportStaff&&n.intercept&&lineOfSight(n.x,n.y,rat.x,rat.y))))spot(p);
  }
  function advance(p,dt){
    if(!dt)return;
    for(const r of p.regions.values()){
      if(r.memory<=G.t)r.peak=r.level;
      if(r.level===1||r.seen||r.level<=3&&r.floorUntil>G.t)continue;
      r.quiet+=dt*(r===p.region?1:.75);
      while(r.level>1&&r.quiet+1e-8>=seconds[r.level]){
        r.quiet=Math.max(0,r.quiet-seconds[r.level]);
        r.level--;
        r.heat=PURSUIT.tiers[r.level-1].min;
        r.memory=G.t+30;
        if(r===p.region)publish(p);
      }
    }
  }
  // Static atlas geometry. Keep coastlines, lakes and the negative-coordinate
  // quays aligned with simulation tiles. Merge equal runs on successive rows.
  function mapAreas(){
    const c=CITY3D,areas=Object.create(null);
    for(let z=c.fringe.top;z<c.ROWS;z++){
      let start=c.fringe.left,prev=null;
      for(let x=start;x<=c.COLS;x++){
        const id=x===c.COLS?null:district(x,z)?.id??null;
        if(id===prev)continue;
        if(prev){
          const runs=areas[prev]??=[];
          const last=runs.at(-1);
          if(last&&last[0]===start&&last[2]===x&&last[3]===z)last[3]++;
          else runs.push([start,z,x,z+1]);
        }
        prev=id;start=x;
      }
    }
    return areas;
  }
  function hotspots(p){
    const result=[];
    for(const r of p.regions.values()){
      if(r.level<=1)continue;
      const moving=r.id==='boat'?TIDE_FERRY.boat():r.train?.cars[1]?.position;
      const x=moving?.x??r.x,z=moving?.z??r.z;
      if(Number.isFinite(x+z))result.push([x,z,r.name,r.level,r.seen,r.id]);
    }
    return result;
  }
  return {sync,begin,record,spot,advance,respond,hotspots,mapAreas};
})();
