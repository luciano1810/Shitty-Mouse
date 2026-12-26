// Active fronts use the simulation's pixel x/y for actors and audio. World
// effects and damage queries use metres and a separate, immutable deck height.
function fireField({layer,level,isSea,deckBelow,wetAt,exposed,impact,damage,causes,noise}){
  const wetSpots=[],fuelPools=[],burnt=new Map();
  const MAX_FIRES=56, MAX_SPREAD=3, MAX_FUEL=48;
  let cursor=0,nextSweep=0;
  const danger=(f,scope,base)=>f.life>0&&!f.sceneryOnly&&sameSurface(f,scope,base);
  const local=f=>sameSurface(f,layer(),level());
  const key=(scope,base,x,z)=>scope+'/'+Math.round(base)+'/'+Math.floor(x)+','+Math.floor(z);
  const soaked=(x,z,base,scope)=>wetSpots.some(w=>w.until>G.t && sameSurface(w,scope,base) &&
    (x-w.x)**2+(z-w.z)**2<w.r*w.r);

  const hotRadius=f=>.65+f.r/65;
  function near(x,y,base,scope,radius){
    for(const f of G.fires){
      if(danger(f,scope,base)&&Math.hypot(f.x-x,f.y-y)<radius+f.r)return true;
    }
    return false;
  }
  // 救援按火点中心派车，人物和物体按实际火面接触。两者都看所在层与存续时间。
  function hotAt(x,base,z,scope,radius){
    for(const f of G.fires){
      if(f.life>0&&sameSurface(f,scope,base)&&(x-f.x/TILE)**2+(z-f.y/TILE)**2<=(radius??hotRadius(f))**2)return true;
    }
    return false;
  }
  // 主动扑灭与自然燃尽共用一次退场。换层只影响可见性，不会冒出余烟。
  function extinguish(f,index=G.fires.indexOf(f)){
    if(index<0)return;
    f.life=0;
    G.fires.splice(index,1);
    if(local(f))impact.extinguished(f);
  }
  function douse(x,base,z,r,scope=layer()){
    wetSpots.push({x,z,r,base,scope,until:G.t+4.5});
    if(wetSpots.length>24)wetSpots.shift();
    let out=0;
    for(let i=G.fires.length-1;i>=0;i--){
      const f=G.fires[i];
      if(!sameSurface(f,scope,base)||Math.hypot(f.x/TILE-x,f.y/TILE-z)>r)continue;
      extinguish(f,i);out++;
    }
    // 水柱/洒水车可以冲散未引燃的燃油油迹
    for(let i=fuelPools.length-1;i>=0;i--){
      const fp=fuelPools[i];
      if(sameSurface(fp,scope,base) && Math.hypot(fp.x-x,fp.z-z)<=r+fp.r*.5){
        fuelPools.splice(i,1);
      }
    }
    out+=damage.douseVehicles(x,base,z,r,scope);
    if(out&&scope===layer())impact.steam(x,base,z,scope);
    return out;
  }
  function spillFuel(x,base,z,scope=layer(),r=1.6,fromRat=false){
    if(!Number.isFinite(x+base+z)||soaked(x,z,base,scope))return null;
    if(scope==='street'&&base<.5&&isSea(x,z))return null;
    for(const fp of fuelPools){
      if(sameSurface(fp,scope,base) && Math.hypot(fp.x-x,fp.z-z)<.95){
        fp.r=Math.max(fp.r,r);fp.life=Math.max(fp.life,36);
        fp.fromRat ||= fromRat;
        return fp;
      }
    }
    const fp={x,base,z,scope,r,age:0,life:36,lit:false,burnDelay:0,fromRat:!!fromRat,cause:causes.active};
    fuelPools.push(fp);
    if(fuelPools.length>MAX_FUEL)fuelPools.shift();
    // 若附近已有明火，立刻点燃这摊新流出的燃油
    for(const f of G.fires){
      if(sameSurface(f,scope,base) && Math.hypot(f.x/TILE-x,f.y/TILE-z)<=r+1.5){
        fp.lit=true;fp.burnDelay=.06;fp.fromRat ||= !!f.fromRat;break;
      }
    }
    return fp;
  }
  function igniteFuelAt(x,base,z,r=2.0,scope=layer(),fromRat=false){
    let n=0;
    for(const fp of fuelPools){
      if(fp.lit || !sameSurface(fp,scope,base))continue;
      const d=Math.hypot(fp.x-x,fp.z-z);
      if(d<=r+fp.r){
        fp.lit=true;
        fp.burnDelay=Math.max(.04,d/7.0);
        fp.fromRat ||= !!fromRat;
        if(causes.active && !fp.cause)fp.cause=causes.active;
        n++;
      }
    }
    return n;
  }
  function light(p,size,fromRat,generation=0,blast=false){
    const {x,z,base,scope,sceneryOnly=false}=p;
    if(!Number.isFinite(x+base+z)||soaked(x,z,base,scope))return null;
    if(scope==='street'&&base<.5&&isSea(x,z))return null;
    const cell=key(scope,base,x,z);
    if(!blast && (burnt.get(cell)||0)>G.t)return null;
    const px=x*TILE,py=z*TILE;
    const life=blast?(sceneryOnly?16:7.4)+size*.052:Math.min(8.4,3.1+size*.14);
    for(const f of G.fires){
      if(!sameSurface(f,scope,base)||(f.x-px)**2+(f.y-py)**2>31*31)continue;
      // A new explosion can reflash a patch. Fire cannot keep itself alive.
      if(blast){
        f.r=Math.max(f.r,size);f.life=f.max=Math.max(f.max,sceneryOnly && f.sceneryOnly?life:7.5);
        if(!sceneryOnly)f.sceneryOnly=false;
        if(fromRat&&causes.active)causes.attach(f);
        f.fromRat ||= fromRat;f.generation=0;
      }
      return null;
    }
    if(G.fires.length>=MAX_FIRES)return null;
    const f={id:++G.fireCount,x:px,y:py,base,scope,floor:scope==='attic'?1:0,fromRat,
      sceneryOnly,generation,life,max:life,r:size,spread:.38+(G.fireCount%7)*.049,born:G.t,
      rainProof:!!blast};
    burnt.set(cell,G.t+life+12);
    if(fromRat)causes.attach(f);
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
        const deck=deckBelow(x,z,p.base+.6);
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
    const p={x:f.x/TILE,y:f.base+.34,z:f.y/TILE,base:f.base,scope:f.scope,sceneryOnly:f.sceneryOnly,fireHit:true};
    const outside=f.scope==='street' && (f.base>.55||exposed(f.x,f.y));
    const wind=outside?G.weather.wind:null;
    const wx=wind?.x||0,wz=wind?.y||0,speed=Math.hypot(wx,wz);
    const reach=1.65+Math.min(.85,speed*.18),hot=hotRadius(f);
    const effWet=f.rainProof?wet*.28:wet;
    const spread=f.generation<MAX_SPREAD && effWet<.45 && f.life>1.2 && f.r>=26;
    const candidates=[];
    // Query once per pulse, even when many street objects overlap the flames.
    const r=spread?reach:hot;
    for(const o of damage.targets(p,r,{heat:true})){
      const q=damage.fuel(o,p,f.fromRat);
      if(!q)continue;
      const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
      if(d>r||!clearPath(p,q.x,q.z))continue;
      if(d<=hot){
        damage.damage(o,(1.05+f.r*.022)*(1-wet*.52),true,f.fromRat,p);
        if(f.life<=0)return;
      }
      if(!spread||o.broken||d<.78)continue;
      const drift=(dx*wx+dz*wz)/Math.max(.01,d*speed);
      if(d<=2.2+drift*(reach-2.2))candidates.push({q,weight:d-.63*drift});
    }
    if(f.r>=28 && effWet<.55)damage.heatWalls(p,hot,f.fromRat,.55+f.r*.008);
    if(f.fromRat && f.r>=28 && f.life>1.5 && effWet<.55)
      damage.heatCars(p,hot*.7,true,(.65+f.r*.014)*(1-effWet*.45),true);
    if(!spread)return;
    candidates.sort((a,b)=>a.weight-b.weight);
    for(const {q} of candidates){
      if(light({...q,sceneryOnly:f.sceneryOnly},22,f.fromRat,f.generation+1))return;
    }
    if(!outside||f.base>.55||f.r<28||effWet>.12||speed<.6)return;
    // Grass carries a narrow front downwind. A burnt cell cannot re-light
    // its neighbours indefinitely after a dry spell.
    const a=Math.atan2(wz,wx);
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
    const scope=layer();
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
        impact.burn(p);
        igniteFuelAt(fp.x,fp.base,fp.z,fp.r+1.65,fp.scope,fp.fromRat);
        damage.heatCars(p,fp.r+1.1,fp.fromRat,6.2);
        for(const o of damage.targets(p,fp.r+1.0,{blast:true})){
          const t=o.type||o.kind||'';
          if(/^(drum|barrel|fuelTank|fuelPump|car|parkedcar2?|van|truck|bus|taxi|sedan|pickup|z4)$/i.test(t)){
            damage.damage(o,12,true,fp.fromRat,p);
          }
        }
      };
      causes.within(fp.cause,runBurn);
    }
    let glow=0;
    for(let i=G.fires.length-1;i>=0;i--){
      const f=G.fires[i];
      const here=f.scope===scope;
      const wet=here?wetAt(f.x,f.y,f.base,scope):0;
      const drain=f.rainProof ? 1 + wet * 0.65 : 1 + wet * wet * 2.8;
      f.life-=dt*drain;
      if(f.life<=0){extinguish(f,i);continue;}
      if(!here)continue;
      f.wet=wet;f.spread-=dt;
      if(local(f)&&Math.hypot(f.x-rat.x,f.y-rat.y)<TILE*12)glow+=.14;
    }
    // Rotating budget prevents a simultaneous ignition from stalling a frame.
    let budget=3;
    for(let i=G.fires.length;i>0&&budget&&G.fires.length;i--){
      const f=G.fires[cursor++%G.fires.length];
      if(f.scope!==scope||f.spread>0||f.life<=0)continue;
      const rate=scope==='street' && (f.base>.55||exposed(f.x,f.y)) ? (G.weather.fireSpread??1) : 1;
      f.spread=1.03/clamp(rate,.52,1.5);
      budget--;causes.within(f,advance,f,f.wet);
      if(glow&&local(f)&&Math.hypot(f.x-rat.x,f.y-rat.y)<TILE*12)noise(2.4,f.x,f.y);
    }
    G.fireGlow=Math.min(1,Math.max(glow,G.fireGlow-dt*.8));
  }
  return {local,danger,hotRadius,hotAt,clearPath,light,burstAt,spillFuel,igniteFuelAt,fuelCount:()=>fuelPools.length,fuelPools:()=>fuelPools,near,tick,douse,extinguish,reset(){
    wetSpots.length=fuelPools.length=cursor=nextSweep=0;burnt.clear();
  }};
}
