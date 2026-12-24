// Active fronts use the simulation's pixel x/y for actors and audio. World
// effects and damage queries use metres and a separate, immutable deck height.
const TideFire=(()=>{
  const wetSpots=[],fuelPools=[],burnt=new Map();
  const MAX_FIRES=56, MAX_SPREAD=3, MAX_FUEL=48;
  let cursor=0,nextSweep=0;
  const same=(f,scope,base)=>f.scope===scope && Math.abs(f.base-base)<.86;
  const level=()=>G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:rat.deck?.y??rat.siteY??0;
  const local=f=>same(f,WorldManager.layer(),level());
  const key=(scope,base,x,z)=>scope+'/'+Math.round(base)+'/'+Math.floor(x)+','+Math.floor(z);
  const soaked=(x,z,base,scope)=>wetSpots.some(w=>w.until>G.t && same(w,scope,base) &&
    (x-w.x)**2+(z-w.z)**2<w.r*w.r);

  const hotRadius=f=>.65+f.r/65;
  function hotAt(x,base,z,scope){
    for(const f of G.fires){
      if(f.life>0&&same(f,scope,base)&&(x-f.x/TILE)**2+(z-f.y/TILE)**2<=hotRadius(f)**2)return true;
    }
    return false;
  }
  function douse(x,base,z,r,scope=WorldManager.layer()){
    wetSpots.push({x,z,r,base,scope,until:G.t+4.5});
    if(wetSpots.length>24)wetSpots.shift();
    let out=0;
    for(let i=G.fires.length-1;i>=0;i--){
      const f=G.fires[i];
      if(!same(f,scope,base)||Math.hypot(f.x/TILE-x,f.y/TILE-z)>r)continue;
      f.life=0;G.fires.splice(i,1);out++;
    }
    // 水柱/洒水车可以冲散未引燃的燃油油迹
    for(let i=fuelPools.length-1;i>=0;i--){
      const fp=fuelPools[i];
      if(same(fp,scope,base) && Math.hypot(fp.x-x,fp.z-z)<=r+fp.r*.5){
        fuelPools.splice(i,1);
      }
    }
    if(typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.douseVehicles)
      out+=CITYDAMAGE.douseVehicles(x,base,z,r,scope);
    if(out && scope===WorldManager.layer()){
      AU.emit('steam',{x:x*TILE,y:z*TILE});
      WRECK3.plume({x,y:base+.18,z,base,scope},'dust',1.25,1.3);
    }
    return out;
  }
  function spillFuel(x,base,z,scope=WorldManager.layer(),r=1.6,fromRat=false){
    if(!Number.isFinite(x+base+z)||soaked(x,z,base,scope))return null;
    if(scope==='street'&&base<.5&&CITY3D.isSea?.(x,z))return null;
    for(const fp of fuelPools){
      if(same(fp,scope,base) && Math.hypot(fp.x-x,fp.z-z)<.95){
        fp.r=Math.max(fp.r,r);fp.life=Math.max(fp.life,36);
        fp.fromRat ||= fromRat;
        return fp;
      }
    }
    const fp={x,base,z,scope,r,age:0,life:36,lit:false,burnDelay:0,fromRat:!!fromRat,cause:Evidence.active};
    fuelPools.push(fp);
    if(fuelPools.length>MAX_FUEL)fuelPools.shift();
    // 若附近已有明火，立刻点燃这摊新流出的燃油
    for(const f of G.fires||[]){
      if(same(f,scope,base) && Math.hypot(f.x/TILE-x,f.y/TILE-z)<=r+1.5){
        fp.lit=true;fp.burnDelay=.06;fp.fromRat ||= !!f.fromRat;break;
      }
    }
    return fp;
  }
  function igniteFuelAt(x,base,z,r=2.0,scope=WorldManager.layer(),fromRat=false){
    let n=0;
    for(const fp of fuelPools){
      if(fp.lit || !same(fp,scope,base))continue;
      const d=Math.hypot(fp.x-x,fp.z-z);
      if(d<=r+fp.r){
        fp.lit=true;
        fp.burnDelay=Math.max(.04,d/7.0);
        fp.fromRat ||= !!fromRat;
        if(Evidence.active && !fp.cause)fp.cause=Evidence.active;
        n++;
      }
    }
    return n;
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
      sceneryOnly,generation,life,max:life,r:size,spread:.38+(G.fireCount%7)*.049,born:G.t,
      rainProof:!!blast};
    burnt.set(cell,G.t+life+12);
    if(fromRat)Evidence.attach(f);
    G.fires.push(f);
    igniteFuelAt(x,base,z,Math.max(1.5,size/22),scope,fromRat);
    return f;
  }
  function burstAt(p,r,fromRat){
    igniteFuelAt(p.x,p.base,p.z,r+.8,p.scope,fromRat);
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
    const reach=1.65+Math.min(.85,speed*.18),hot=hotRadius(f);
    const effWet=f.rainProof?wet*.28:wet;
    const spread=f.generation<MAX_SPREAD && effWet<.45 && f.life>1.2 && f.r>=26;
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
    if(f.r>=28 && effWet<.55)CITYDAMAGE.heatWalls(p,hot,f.fromRat,.55+f.r*.008);
    if(f.fromRat && f.r>=28 && f.life>1.5 && effWet<.55)
      CITYDAMAGE.heatCars(p,hot*.7,true,(.65+f.r*.014)*(1-effWet*.45),true);
    if(!spread)return;
    candidates.sort((a,b)=>a.weight-b.weight);
    let remaining=1;
    for(const {q} of candidates){
      if(light({...q,sceneryOnly:f.sceneryOnly},22,f.fromRat,f.generation+1)&&!--remaining)return;
    }
    if(!outside||f.base>.55||f.r<28||effWet>.12||speed<.6)return;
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
    const scope=WorldManager.layer();
    // 燃油导火索快速引燃传播（~6.5m/s），串烧沿线车辆与油桶
    for(let i=fuelPools.length-1;i>=0;i--){
      const fp=fuelPools[i];
      fp.age+=dt;fp.life-=dt;
      if(fp.life<=0){fuelPools.splice(i,1);continue;}
      if(!fp.lit || fp.scope!==scope)continue;
      fp.burnDelay-=dt;
      if(fp.burnDelay>0)continue;
      fuelPools.splice(i,1);
      const runBurn=()=>{
        const p={x:fp.x,z:fp.z,base:fp.base,y:fp.base+.26,scope:fp.scope};
        light(p,28,fp.fromRat,0,true);
        if(typeof WRECK3!=='undefined')WRECK3.scatter(p,'fire',10,1.25);
        igniteFuelAt(fp.x,fp.base,fp.z,fp.r+1.65,fp.scope,fp.fromRat);
        if(typeof CITYDAMAGE!=='undefined'){
          CITYDAMAGE.heatCars(p,fp.r+1.1,fp.fromRat,6.2);
          for(const o of CITYDAMAGE.targets(p,fp.r+1.0,{blast:true})){
            const t=o.type||o.kind||'';
            if(/^(drum|barrel|fuelTank|fuelPump|car|parkedcar2?|van|truck|bus|taxi|sedan|pickup|z4)$/i.test(t)){
              CITYDAMAGE.damage(o,12,true,fp.fromRat,p);
            }
          }
        }
      };
      if(typeof Evidence!=='undefined')Evidence.within(fp.cause,runBurn);
      else runBurn();
    }
    let glow=0;
    for(let i=G.fires.length-1;i>=0;i--){
      const f=G.fires[i];
      const here=f.scope===scope;
      const wet=here && scope==='street' ? (f.base>.55?G.weather.wetness:CX.wet(f.x,f.y)):0;
      const drain=f.rainProof ? 1 + wet * 0.65 : 1 + wet * wet * 2.8;
      f.life-=dt*drain;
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
    const scope=WorldManager.layer(),x=rat.x/TILE,z=rat.y/TILE;
    const near=[];
    for(const f of G.fires){
      if(f.scope!==scope)continue;
      const d=(x-f.x/TILE)**2+(z-f.y/TILE)**2;
      if(d>34*34)continue;
      const gain=clamp(Math.min((G.t-f.born)*4+.22,f.life*.65),.06,1);
      const extent=WRECK3.flameExtent(f.x/TILE,f.y/TILE,f.base,scope,clamp(f.r/19,.6,2.4));
      near.push({d,row:[f.id,f.x/TILE,f.base,f.y/TILE,extent,gain]});
    }
    return near.sort((a,b)=>a.d-b.d).slice(0,24).map(a=>a.row);
  }
  return {local,same,hotAt,clearPath,light,burstAt,spillFuel,igniteFuelAt,fuelCount:()=>fuelPools.length,fuelPools:()=>fuelPools,nearby,tick,douse,reset(){
    wetSpots.length=fuelPools.length=cursor=nextSweep=0;burnt.clear();
  }};
})();

function addFire(x,y,floor,size=20,fromRat=false){
  const scope=WorldManager.layer();
  if(floor!==G.floor)return null;
  const base=G.inBuilding?CITYGAME.floorBaseY():floor?FLOOR1_Y:0;
  return TideFire.light({x:x/TILE,z:y/TILE,base,scope},size,fromRat);
}
