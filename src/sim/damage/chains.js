// 先登记本次受损，再逐次处理引爆。瞬间连锁不递归，每次引爆之间保留原来的间隔。
function damageChains({surfaceWetness,damage,douse,warning}){
  const delayed=[],heatedDrums=new Map();
  let nextBlast=0;
  function queue(entry){
    delayed.push(entry);
    const w=entry.wreck;
    if(w){w.delayEntry=entry;w.burning=entry.delay;}
  }
  function heatDrum(o,fromRat,cause){
    const heated=heatedDrums.get(o);
    if(heated){
      if(fromRat&&!heated.fromRat)heated.cause=cause;
      heated.fromRat ||= fromRat;
    }else heatedDrums.set(o,{fromRat,cause,remaining:.19+.035*(o.id%4)});
  }
  function cancel(i,rain){
    const e=delayed.splice(i,1)[0];
    if(e.wreck){e.wreck.burning=0;e.wreck.extinguished=true;e.wreck.delayEntry=null;}
    douse(e.p,rain);
  }
  function extinguish(x,base,z,r,scope){
    let count=0;
    for(let i=delayed.length-1;i>=0;i--){
      const e=delayed[i];
      if(!e.vehicle||e.air||e.p.scope!==scope||Math.abs(e.p.base-base)>1.15)continue;
      if(Math.hypot(e.p.x-x,e.p.z-z)<=r){cancel(i,false);count++;}
    }
    return count;
  }
  function advance(elapsed,scope){
    for(const [o,f] of heatedDrums){
      if(o.broken){heatedDrums.delete(o);continue;}
      if(o.scope!==scope||(f.remaining-=elapsed)>0)continue;
      heatedDrums.delete(o);
      damage(o,f);
    }
    nextBlast-=elapsed;
    let ready;
    for(let i=delayed.length-1;i>=0;i--){
      const e=delayed[i];
      if(e.p.scope!==scope)continue;
      if(e.vehicle && !e.air && scope==='street'){
        const wet=surfaceWetness(e.p.x*TILE,e.p.z*TILE,e.p.base,scope);
        if(wet>.55){
          e.douseT=(e.douseT||0)+elapsed*wet;
          if(e.douseT>=1.5){
            cancel(i,true);
            continue;
          }
        }else e.douseT=Math.max(0,(e.douseT||0)-elapsed*.4);
      }
      e.delay-=elapsed;
      if(e.wreck)e.wreck.burning=Math.max(0,e.delay);
      if(e.delay<=0&&(!ready||e.delay<ready.delay))ready=e;
      if(e.delay<.85 && !e.warned){
        e.warned=true;
        warning(e.p);
      }
    }
    if(ready&&nextBlast<=0){
      nextBlast=.135;
      delayed.splice(delayed.indexOf(ready),1);
      return ready;
    }
  }
  function reset(){
    delayed.length=0;
    heatedDrums.clear();
    nextBlast=0;
  }
  return {advance,queue,heatDrum,forget:o=>heatedDrums.delete(o),extinguish,reset,
    waiting:()=>delayed.length+heatedDrums.size};
}
function blastRoll(baseR,basePow,minPow,maxPow){
  const scale=.90+Math.random()*.30;
  return {
    r:baseR*scale,
    power:clamp(basePow*(.94+Math.random()*.14),minPow,maxPow),
    scale
  };
}
