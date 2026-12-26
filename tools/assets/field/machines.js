// views floorsweep-apartment=51 floorsweep-office=72 floorsweep-retail=83 floorsweep-hotel=68 floorsweep-restaurant=61 floorsweep-club=63
// views floorsweep-medical=71 floorsweep-gym=73 floorsweep-school=65 floorsweep-civic=63 floorsweep-lobby=71
// views trackbots-office=19 trackbots-retail=22 trackbots-civic=16 trackbots-store=23
// views botpair-meet=103 smeared-collect=161
{
  const pixels=TILE;
  const plans=program=>{
    const blocks=CITY3D.allBuildings.filter(b=>b.floors?.length&&b.enterable!==false&&!b.infill&&!b.newBay&&!b.airport&&!b.marina);
    const list=[];
    for(const b of blocks)for(const [level,f] of b.floors.entries()){
      if((program==='civic'?b.kind==='civic'&&level>0:f.program===program)&&level<8)list.push({b,level});
    }
    return list.sort((p,q)=>q.b.w*q.b.h-p.b.w*p.b.h);
  };
  function floor(program,pair=false){
    const options=plans(program);
    if(G.inBuilding)CITYGAME.leaveBuilding();
    let tries=0;
    for(const {b,level} of options){
      if(++tries>19)break;
      if(!CITYGAME.enterBuilding(b.id,level))continue;
      Pranks.update(1/60);
      const bots=Tide.cleaningFloor?.cleaners||[];
      if(bots.length>Number(pair)){
        note('machines',{program,floorType:b.floors[level].program,id:b.id,level,total:options.length,tries,bots:bots.map(r=>[r.body.name,r.path.length])});
        return bots;
      }
      CITYGAME.leaveBuilding();
    }
    throw Error('program '+program+' no machines for '+options.length+' floors, tried '+tries);
  }
  const watch=(r,dx=0,dz=0)=>Object.assign(rat,{x:r.x+dx*pixels,y:r.y+dz*pixels,inv:100,vx:0,vy:0});
  function viewFrom(x,y,z,d,rise,phase,eye=.112){
    for(let i=0;i<13;i++){
      const a=phase+Math.PI/6*i,dx=d*Math.cos(a),dz=d*Math.sin(a);
      if(i<12&&(!CONTACT3.sight(x*pixels,z*pixels,(x+dx)*pixels,(z+dz)*pixels)||CONTACT3.blocked((x+dx)*pixels,(z+dz)*pixels,7,0,.43)))continue;
      look([x+dx,y+rise,z+dz],[x,y+eye,z],47);
      return;
    }
  }
  function sample(bots,setup,end){
    const body=bots[0],seq=[];
    const travel=bots.map(()=>0),reversals=bots.map(()=>0);
    let separation=1000,height=0,worst=0,used=0;
    function measure(){
      for(const [i,r] of bots.entries()){
        if(!r.body.visible)continue;
        const x=r.x/pixels,z=r.y/pixels,y=CONTACT3.heightAt(x,z,r.floor)+WorldManager.layerHeight();
        const p=r.body.getWorldPosition(new THREE.Vector3());
        if(seq[i]){
          const d=Math.hypot(seq[i].x-x,seq[i].z-z);
          worst=Math.max(worst,d);travel[i]+=d;
          if(r.direction!==seq[i].dir)reversals[i]++;
        }
        used++;
        seq[i]={x,z,dir:r.direction};
        height=Math.max(height,Math.abs(p.y-.018-y));
        for(const o of bots)if(o!==r&&o.body.visible)separation=Math.min(separation,Math.hypot(o.x-r.x,o.y-r.y)/pixels);
      }
    }
    const where=()=>body.body.getWorldPosition(new THREE.Vector3());
    drive=t=>setup(where(),t);
    post=measure;
    report=()=>{
      const info={height,separation,travel,worst,used,reversals,where:where().toArray()};
      note('route',info);
      check(used>0&&height<.002&&worst<.048,'cleaner support or movement');
      check(separation>.648,'interpenetrating cleaners');
      if(end)end(info);
    };
  }
  routes.floorsweep=program=>{
    const bots=floor(program);
    watch(bots[0],-.96,.87);
    Pranks.update(1/60);
    const [b]=bots;
    sample(bots,({x,y,z})=>viewFrom(x,y,z,1.228,.593,b.bearing+.86),info=>{
      check(info.travel[0]>.38,'stalled cleaner');
    });
  };
  routes.botpair=a=>{
    const bots=floor('office',true);
    const [first,second]=bots,[p,q]=first.path,mid={x:(p.x+q.x)/2,y:(p.y+q.y)/2};
    const span=Math.hypot(q.x-p.x,q.y-p.y),dx=(q.x-p.x)/span,dz=(q.y-p.y)/span;
    const start=Math.min(span*.44,1.49*pixels);
    // 两台现有机器置于同一条实测净空带，向中间行进。保留原来的路线推进与接触解算。
    for(const [i,r] of bots.slice(0,2).entries()){
      const sign=i?1:-1;
      Object.assign(r,{x:mid.x+dx*sign*start,y:mid.y+dz*sign*start,path:i?[q,p]:[p,q],index:1,direction:1,t:0});
    }
    watch(mid,-dz*1.5,dx*1.5);
    sample(bots,({y})=>viewFrom(mid.x/pixels,y,mid.y/pixels,2.21,1.65,Math.atan2(dx,-dz)),info=>{
      check(info.separation<.82&&info.reversals.every(v=>v>0),'cleaners did not meet and separate');
    });
  };
  routes.trackbots=program=>{
    let bots;
    if(program==='store'){
      for(const store of SUPERMARKETS){
        const {bx0,by0,bx1,by1}=store;
        CITYGAME.goto((bx0+bx1)/2,(by0+by1)/2);rat.inv=80;
        Pranks.update(1/60);
        const all=Tide.cleaningFloor?.cleaners||[];
        bots=all.filter(r=>r.x/TILE>bx0&&r.x/TILE<bx1&&r.y/TILE>by0&&r.y/TILE<by1);
        if(bots.length)break;
      }
    }else bots=floor(program);
    if(!bots?.length)throw Error('no '+program+' aisle');
    const r=bots.at(-1);
    watch(r,1.36,.75);
    let min=Infinity,height=0;
    const laps=bots.map(()=>0),travel=bots.map(()=>0);
    // 加速巡航里程时仍逐步调用游戏的清扫更新。只记录步长、接地与最小机间距。
    for(let i=0;i<1500;i++)for(const [j,b] of bots.entries()){
      const {index,x,y}=b;
      Tide.followCleaner(b,1/60);
      travel[j]+=Math.hypot(b.x-x,b.y-y)/TILE;
      if(b.index!==index&&b.index===1)laps[j]++;
      height=Math.max(height,Math.abs(b.body.position.y-.018-CONTACT3.heightAt(b.x/TILE,b.y/TILE,b.floor)));
      for(const v of bots)if(v!==b)min=Math.min(min,Math.hypot(v.x-b.x,v.y-b.y)/TILE);
    }
    note('laps',{laps,travel,min,height});
    check(laps.every(k=>k>=1)&&travel.every(d=>d>18)&&height<.002&&min>.644,'short or blocked cleaning lap');
    watch(r,-1.36,.95);
    drive=()=>{
      const {x,y,z}=r.body.getWorldPosition(new THREE.Vector3());
      viewFrom(x,y,z,1.019,.716,r.bearing-.74);
    };
  };
  routes.smeared=a=>{
    CITYGAME.goto(HX(18),HY(12));rat.inv=80;
    Pranks.update(1/60);
    const r=Pranks.robot();
    if(!r)throw Error('no living room bot');
    const p=Stains.add({x:r.x+1.21*pixels,y:r.y,r:19,life:0,fresh:1,grip:3,type:'normal',
      slipLife:21,fromRat:true,floor:0,seed:84,smear:0,runny:.45});
    const initial=p.grip;
    sample([r],({x,y,z},t)=>viewFrom(x-.32,y,z,1.67,1.15,Math.PI*.52),info=>{
      const smears=G.poops.filter(q=>q.prank&&q.trail);
      note('tracks',{count:smears.length,initial,grip:p.grip,cleaner:r.source===p});
      check(r.source===p&&smears.length>1&&p.grip===initial-1,'lost or duplicated stain encounter');
    });
  };
}
// views shoppers-aisle=224 shoppers-room=126
{
  let lead;
  routes.shoppers=a=>{
    if(a==='aisle'){
      let r;
      for(const {bx0,by0,bx1,by1} of SUPERMARKETS){
        CITYGAME.goto((bx0+bx1)/2,(by0+by1)/2);rat.inv=90;
        Pranks.update(.016);
        r=Tide.cleaningFloor?.cleaners.find(b=>b.x/TILE>bx0&&b.y/TILE>by0&&b.x/TILE<bx1&&b.y/TILE<by1);
        if(r)break;
      }
      if(!r)throw Error('missing supermarket machine');
      const [p,q]=r.path,span=Math.hypot(q.x-p.x,q.y-p.y),dx=(q.x-p.x)/span,dz=(q.y-p.y)/span;
      const dist=Math.min(2.37*TILE,span*.661);
      const x=p.x+dx*dist,y=p.y+dz*dist;
      const visitor=spawnNPC('shopper',Math.floor(x/TILE),Math.floor(y/TILE),{seed:62045});
      Object.assign(visitor,{x,y,ang:Math.atan2(-dz,-dx),floor:G.floor,stun:7,vx:0,vy:0});
      G.npcs.push(visitor);
      Object.assign(rat,{x:p.x-.92*dz*TILE,y:p.y+.92*dx*TILE,inv:70});
      lead={r,x,y,dx,dz,visitor};
    }
    const {r,x,y,dx,dz,visitor}=lead;
    if(a==='room'){
      visitor.stun=0;
      NpcRoster.remove(G.npcs,visitor);
    }
    let lowest=10,lowFeet=10,last=0,pos=null,travel=0,nearest;
    note('initial',{r:[r.x/TILE,r.y/TILE],visitor:[visitor.x/TILE,visitor.y/TILE]});
    drive=()=>{
      const u=r.x/TILE,v=r.y/TILE,h=r.body.getWorldPosition(new THREE.Vector3()).y;
      const ax=(x/TILE-u)*.19,az=(y/TILE-v)*.19;
      const ox=-dx*.095-dz*.14,oz=-dz*.095+dx*.14;
      look([u+ox,h+2.61,v+oz],[u+ax,h+.127,v+az],63);
    };
    post=()=>{
      if(pos)travel+=Math.hypot(r.x-pos.x,r.y-pos.y)/TILE;
      pos={x:r.x,y:r.y};
      last=Math.hypot(r.x-visitor.x,r.y-visitor.y)/TILE;
      lowest=Math.min(last,lowest);
      for(const n of G.npcs)if(StreetScene.local(n)){
        const d=Math.hypot(r.x-n.x,r.y-n.y)/TILE;
        if(d<lowFeet){lowFeet=d;nearest=[frames,r.x/TILE,r.y/TILE,n.x/TILE,n.y/TILE,n.name,n.state,n.vx,n.vy];}
      }
      if(!(frames%24))note('moves',[frames,r.x/TILE,r.y/TILE,r.index,r.speed,lowFeet]);
    };
    report=()=>{
      note('feet',{lowest,lowFeet,last,travel,nearest,path:r.path,index:r.index});
      if(a==='aisle')check(lowest<1.23&&lowest>.535&&lowFeet>.47,'shoe clearance');
      else check(travel>1.33,'lost route after detour');
    };
  };
}
