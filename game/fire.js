// Active fronts use the simulation's pixel x/y for actors and audio. World
// effects and damage queries use metres and a separate, immutable deck height.
const TideFire=(()=>{
  const wetSpots=[],burnt=new Map();
  const MAX_FIRES=72, MAX_SPREAD=7;
  let cursor=0,nextSweep=0;
  const same=(f,scope,base)=>f.scope===scope && Math.abs(f.base-base)<.86;
  const level=()=>G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:rat.deck?.y??rat.siteY??0;
  const local=f=>same(f,WRECK3.layer(),level());
  const key=(scope,base,x,z)=>scope+'/'+Math.round(base)+'/'+Math.floor(x)+','+Math.floor(z);
  const soaked=(x,z,base,scope)=>wetSpots.some(w=>w.until>G.t && same(w,scope,base) &&
    (x-w.x)**2+(z-w.z)**2<w.r*w.r);

  function douse(x,base,z,r,scope=WRECK3.layer()){
    wetSpots.push({x,z,r,base,scope,until:G.t+4.5});
    if(wetSpots.length>24)wetSpots.shift();
    let out=0;
    for(let i=G.fires.length-1;i>=0;i--){
      const f=G.fires[i];
      if(!same(f,scope,base)||Math.hypot(f.x/TILE-x,f.y/TILE-z)>r)continue;
      f.life=0;G.fires.splice(i,1);out++;
    }
    if(out && scope===WRECK3.layer()){
      AU.playEvent('steam',{x:x*TILE,y:z*TILE});
      WRECK3.plume({x,y:base+.18,z,base,scope},'dust',1.25,1.3);
    }
    return out;
  }
  function light(p,size,fromRat,generation=0,blast=false){
    const {x,z,base,scope,sceneryOnly=false}=p;
    if(!Number.isFinite(x+base+z)||soaked(x,z,base,scope))return null;
    if(scope==='street'&&base<.5&&CITY3D.isSea(x,z))return null;
    const cell=key(scope,base,x,z);
    if(!blast && (burnt.get(cell)||0)>G.t)return null;
    const px=x*TILE,py=z*TILE;
    const life=blast?(sceneryOnly?16:7.4)+size*.052:Math.min(8.4,3.1+size*.14);
    for(const f of G.fires){
      if(!same(f,scope,base)||(f.x-px)**2+(f.y-py)**2>31*31)continue;
      // A new explosion can reflash a patch. Fire cannot keep itself alive.
      if(blast){
        f.r=Math.max(f.r,size);f.life=f.max=Math.max(f.max,sceneryOnly && f.sceneryOnly?life:7.5);
        if(!sceneryOnly)f.sceneryOnly=false;
        if(fromRat&&Evidence.active)Evidence.attach(f);
        f.fromRat ||= fromRat;f.generation=0;
      }
      return null;
    }
    if(G.fires.length>=MAX_FIRES)return null;
    const f={id:++G.fireCount,x:px,y:py,base,scope,floor:scope==='attic'?1:0,fromRat,
      sceneryOnly,generation,life,max:life,r:size,spread:.38+(G.fireCount%7)*.049,born:G.t};
    burnt.set(cell,G.t+life+12);
    if(fromRat)Evidence.attach(f);
    G.fires.push(f);
    return f;
  }
  function burstAt(p,r,fromRat){
    light(p,42,fromRat,0,true);
    const count=r>=4?10:7;
    for(let i=0;i<count;i++){
      const a=2.4*i+p.x+p.z,d=r*(.29+.59*i/count);
      const x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;
      if(p.scope==='street' && p.base>.55){
        const deck=CITYDECK.below(x,z,p.base+.6);
        if(!deck||Math.abs(deck.y-p.base)>.75)continue;
        light({...p,x,z,base:deck.y},23+i%4*3,fromRat,0,true);
      }else if(clearPath(p,x,z))light({...p,x,z},23+i%4*3,fromRat,0,true);
    }
  }
  // Stop at the first intact wall. A breach opens the route on later pulses.
  function clearPath(p,x,z){
    if(p.scope==='metro'||p.scope==='street'&&p.base>.55)return true;
    const dx=x-p.x,dz=z-p.z,n=Math.ceil(Math.hypot(dx,dz)*3);
    const grid=(p.scope==='street'?MAP.ground:p.scope==='attic'?MAP.attic:MAP[G.floor]).grid;
    for(let i=1;i<=n;i++){
      const ch=grid[Math.floor(p.z+dz*i/n)]?.[Math.floor(p.x+dx*i/n)];
      if(ch==='#'||ch==='~'||ch==='w2'||ch==='V'||G.inBuilding&&ch==null)return false;
    }
    return true;
  }
  function advance(f,wet){
    const p={x:f.x/TILE,y:f.base+.34,z:f.y/TILE,base:f.base,scope:f.scope,sceneryOnly:f.sceneryOnly};
    const outside=f.scope==='street' && (f.base>.55||CX.exposed(f.x,f.y));
    const wind=outside?G.weather.wind:null;
    const wx=wind?.x||0,wz=wind?.y||0,speed=Math.hypot(wx,wz);
    const reach=2.2+Math.min(1.35,speed*.27),hot=.69+f.r/60;
    const spread=f.generation<MAX_SPREAD && wet<.48 && f.life>1 && f.r>=15;
    const candidates=[];
    // Query once per pulse, even when many street objects overlap the flames.
    const r=spread?reach:hot;
    for(const o of CITYDAMAGE.targets(p,r,{heat:true})){
      const q=CITYDAMAGE.fuel(o,p,f.fromRat);
      if(!q)continue;
      const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
      if(d>r||!clearPath(p,q.x,q.z))continue;
      if(d<=hot){
        CITYDAMAGE.damage(o,(1.05+f.r*.022)*(1-wet*.52),true,f.fromRat,p);
        if(f.life<=0)return;
      }
      if(!spread||o.broken||d<.78)continue;
      const drift=(dx*wx+dz*wz)/Math.max(.01,d*speed);
      if(d<=2.2+drift*(reach-2.2))candidates.push({q,weight:d-.63*drift});
    }
    if(f.r>=18 && wet<.58)CITYDAMAGE.heatWalls(p,hot,f.fromRat,.68+f.r*.011);
    if(f.fromRat && f.scope==='street' && f.r>=22 && f.life>2 && wet<.55)
      CITYDAMAGE.carsAt(p,hot*.63,true);
    if(!spread)return;
    candidates.sort((a,b)=>a.weight-b.weight);
    let remaining=2;
    for(const {q} of candidates){
      if(light({...q,sceneryOnly:f.sceneryOnly},24,f.fromRat,f.generation+1)&&!--remaining)return;
    }
    if(!outside||f.base>.55)return;
    // Grass carries a narrow front downwind. A burnt cell cannot re-light
    // its neighbours indefinitely after a dry spell.
    const a=speed>.3?Math.atan2(wz,wx):f.id*2.4;
    const x=p.x+Math.cos(a)*1.36,z=p.z+Math.sin(a)*1.36;
    if(tileFloorKind(Math.floor(x),Math.floor(z))==='z'&&clearPath(p,x,z))
      light({...p,x,z},18,f.fromRat,f.generation+1);
  }
  function tick(dt){
    if(dt<=0)return;
    if(G.t>=nextSweep){
      for(const [cell,t] of burnt)if(t<=G.t)burnt.delete(cell);
      nextSweep=G.t+3;
    }
    const scope=WRECK3.layer();
    let glow=0;
    for(let i=G.fires.length-1;i>=0;i--){
      const f=G.fires[i];
      const here=f.scope===scope;
      const wet=here && scope==='street' ? (f.base>.55?G.weather.wetness:CX.wet(f.x,f.y)):0;
      f.life-=dt*(1+wet*wet*6);
      if(f.life<=0){G.fires.splice(i,1);continue;}
      if(!here)continue;
      f.wet=wet;f.spread-=dt;
      if(local(f)&&Math.hypot(f.x-rat.x,f.y-rat.y)<TILE*12)glow+=.14;
    }
    // Rotating budget prevents a simultaneous ignition from stalling a frame.
    let budget=3;
    for(let i=G.fires.length;i>0&&budget&&G.fires.length;i--){
      const f=G.fires[cursor++%G.fires.length];
      if(f.scope!==scope||f.spread>0||f.life<=0)continue;
      const rate=scope==='street' && (f.base>.55||CX.exposed(f.x,f.y)) ? (G.weather.fireSpread??1) : 1;
      f.spread=1.03/clamp(rate,.52,1.5);
      budget--;Evidence.within(f,advance,f,f.wet);
      if(glow&&local(f)&&Math.hypot(f.x-rat.x,f.y-rat.y)<TILE*12)addNoise(2.4,f.x,f.y);
    }
    G.fireGlow=Math.min(1,Math.max(glow,G.fireGlow-dt*.8));
  }
  function nearby(){
    const scope=WRECK3.layer(),x=rat.x/TILE,z=rat.y/TILE;
    const near=[];
    for(const f of G.fires){
      if(f.scope!==scope)continue;
      const d=(x-f.x/TILE)**2+(z-f.y/TILE)**2;
      if(d>34*34)continue;
      const gain=clamp(Math.min((G.t-f.born)*4+.22,f.life*.65),.06,1);
      near.push({d,row:[f.id,f.x/TILE,f.base,f.y/TILE,clamp(f.r/19,.6,2.4),gain]});
    }
    return near.sort((a,b)=>a.d-b.d).slice(0,24).map(a=>a.row);
  }
  return {local,light,burstAt,nearby,tick,douse,reset(){
    wetSpots.length=cursor=nextSweep=0;burnt.clear();
  }};
})();
window.TideFire=TideFire;

function addFire(x,y,floor,size=20,fromRat=false){
  const scope=WRECK3.layer();
  if(floor!==G.floor)return null;
  const base=G.inBuilding?CITYGAME.floorBaseY():floor?FLOOR1_Y:0;
  return TideFire.light({x:x/TILE,z:y/TILE,base,scope},size,fromRat);
}
