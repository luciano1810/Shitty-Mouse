// 同一支撑面上，辣椒点燃已有泄漏，汽水推开轻物并溅倒附近角色。
function stainDamage({targets,damage},cars){
  const {kind,canBreak}=DamageMaterial;
  const {parkedWrecks,igniteParkedWreck,wreckHit,trafficHit}=cars;
  function stepPoops(dt){
    if(!G.poops.length)return;
    const scope=WorldManager.layer();
    for(const p of G.poops){
      if(!p || p.debris || p.expired || p.trail || p.drip || p.rail || p.floor!==G.floor || NpcSafety.spaceAt(p)!==scope)continue;
      if(G.pursuit && !p.fromRat)continue;
      const isChili=spicyStain(p);
      const isSoda=p.type==='soda';
      if(!isChili && !isSoda)continue;
      const py=NpcSafety.heightAt(p);
      const px=p.x/TILE,pz=p.y/TILE;
      const pt={x:px,z:pz,base:py,y:py+.28,scope};
      const withPoop=fn=>{
        const root=Evidence.of(p)||Evidence.active||Evidence.begin('drop',POO[p.type].name,p,{x:px,z:pz});
        return Evidence.within(root,fn);
      };
      if(isChili && (p.fresh??1)>.08){
        p.heatTick=(p.heatTick??.1)-dt;
        if(p.heatTick>0)continue;
        p.heatTick=.25;
        const wet=surfaceWetness(p.x,p.y,py,scope);
        if(wet>.85 && Math.random()<.4)continue;
        let heated=withPoop(()=>TideFire.igniteFuelAt(px,py,pz,2.2,scope,!!p.fromRat))>0;
        // 辣椒屎只引燃已经咬破油箱/漏油的车辆（不再直接烤爆完整好车或把路人全身点着！）
        for(const w of parkedWrecks){
          if(w.exploded||w.burning>0||!w.fuelLeaking)continue;
          if(wreckHit(w,pt,2.4)){
            withPoop(()=>igniteParkedWreck(w,!!p.fromRat,'fire',rnd(1.8,2.5)));
            addText(w.x*TILE,w.z*TILE-48,'辣椒屎点燃漏油！车辆着火了！','#ff7a3c',16);
            heated=true;
          }
        }
        if(scope==='street'){
          for(const c of G.cars){
            if(c.tow||c.towed||!c.fuelLeaking || c.exploded || c.burning>0 || Math.abs((c.deckY||0)-py)>1.07)continue;
            if(carOverPoint(c,p.x,p.y,2.4*TILE)){
              withPoop(()=>{
                c.ratCrash=!!(c.ratCrash||p.fromRat);
                Evidence.attach(c,Evidence.active);
                if(!c.crashed)crashCar(c,'fire');
                else igniteCar(c,'fire',rnd(2.0,3.0));
              });
              if(c.burning>0){
                addText(c.x,c.y-48,'辣椒屎点燃漏油！快跑！','#ff7a3c',16);
                heated=true;
              }
            }
          }
          trafficHit(pt,2.4,(c,mesh)=>{
            const body=c.effect;
            if(!body?.fuelLeaking||body.burning>0)return;
            withPoop(()=>{
              body.ratCrash=!!(body.ratCrash||p.fromRat);
              Evidence.attach(body,Evidence.active);
              if(!body.crashed){
                TrafficContact.crashTraffic(c,mesh,!!p.fromRat,'fire');
              }else{
                igniteCar(body,'fire',rnd(2.0,3.0));
              }
            });
            if(body.burning>0){
              addText(body.x,body.y-48,'辣椒屎点燃漏油！快跑！','#ff7a3c',16);
              heated=true;
            }
          });
        }
        for(const o of targets(pt,2.2,{heat:true})){
          if(!canBreak(o))continue;
          if(o._fuelPunctured){
            heated=true;
            withPoop(()=>damage(o,99,true,!!p.fromRat,pt));
          }
        }
        // 辣椒屎呛辣附近路人/猫，不再把人点成火人
        for(const n of G.npcs){
          if(n.dead||n.vehicleSeat||n.state==='slip'||!NpcSafety.sameLevel(n,pt))continue;
          if(Math.hypot(n.x-p.x,n.y-p.y)<1.4*TILE && (n._chiliJump||0)<G.t){
            n._chiliJump=G.t+3.2;
            const a=Math.atan2(n.y-p.y,n.x-p.x);
            n.vx=Math.cos(a)*150;n.vy=Math.sin(a)*150;
            addText(n.x,n.y-30,'好辣！呛死我了！','#ff8a42',13);
          }
        }
        if(heated){
          WRECK3.scatter(pt,'fire',6,.95);
        }
      }else if(isSoda && !p.sodaPopped && (p.life||0)>=1.2){
        p.sodaPopped=true;
        // 汽水屎爆开：强力泡沫喷溅，推飞轻刚体和滑倒附近人猫，但绝不引爆钢制油桶或点燃汽车！
        let triggered=0;
        for(const o of targets(pt,3.4,{blast:true})){
          if(!canBreak(o))continue;
          const t=kind(o);
          if(o.family==='loose' && o.kind!=='drum'){
            const dx=o.x-px,dz=o.z-pz,d=Math.hypot(dx,dz)||1;
            TideDynamics.impulse(o,dx/d*5.2,2.0,dz/d*5.2,5.5,!!p.fromRat,true);
            triggered++;
          }else if(/^(chair|stool|barstool|bin|trashcan|box|boxes|carton|cone|bottle|can|planter)$/i.test(t)){
            withPoop(()=>damage(o,2,true,!!p.fromRat,pt));
            triggered++;
          }
        }
        for(const n of G.npcs){
          if(n.dead||n.vehicleSeat||n.state==='slip'||!NpcSafety.sameLevel(n,pt))continue;
          if(Math.hypot(n.x-p.x,n.y-p.y)<2.8*TILE){
            beginHumanSlip(n,1.2);triggered++;
          }
        }
        for(const c of G.cats){
          if(c.dead||!NpcSafety.sameLevel(c,pt))continue;
          if(Math.hypot(c.x-p.x,c.y-p.y)<2.8*TILE){c.stun=Math.max(c.stun||0,1.2);triggered++;}
        }
        if(triggered>0){
          WRECK3.scatter(pt,'water',10,1.2);
          p.r=Math.min(50,(p.r||24)*1.35);
          p.smear=1;
          ring(p.x,p.y,'#9cebea',8,96,.38);
          addText(p.x,p.y-34,'汽水泡沫炸开！喷了一地！','#9cebea',14);
        }
      }
    }
  }
  return stepPoops;
}
