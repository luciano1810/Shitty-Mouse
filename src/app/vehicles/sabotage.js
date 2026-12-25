// 同一次交互只能作用于仍在身边的原车。
function vehicleSabotage(vehicleBody,bind,triggerBrakeFailureSkid){
  function underCarOffer(){
    const u=RidingSurface.underCar();
    if(!u || u.cooldown>G.t) return null;
    let label='车底破坏';
    if(u.kind==='traffic' || u.kind==='story'){
      if(u.burning) label='咬破油管助燃';
      else if(u.crashed || u.sabotaged>0) label='咬破油箱漏油';
      else label='咬断刹车线';
    }else if(u.kind==='wreck'){
      label=u.burning ? '咬破油管助燃' : '咬破油箱漏油';
    }else{
      label=u.sabotaged>0 ? '咬破油箱漏油' : '咬断车底线路';
    }
    return {
      kind:'carSabotage', ref:u, x:rat.x, y:rat.y, r:48, label, button:'E',
      anchor:{x:rat.x/TILE,z:rat.y/TILE,base:u.baseY,r:.34,h:.26}
    };
  }

  function sabotageUnderCar(target){
    const u=RidingSurface.underCar();
    if(!u||u.cooldown>G.t)return false;
    if(target&&(target.car||target.obj)!==(u.car||u.obj))return false;
    if(u.kind==='traffic'||u.kind==='story'){
      const car=u.kind==='traffic'?u.car:null;
      const body=car?vehicleBody(car,u.mesh):u.car;
      if(car)bind(car,body);
      body.ratCrash=true;
      body.sabotageCool=G.t+.45;
      body.sabotageCount=(body.sabotageCount||0)+1;
      const p={x:body.x/TILE,z:body.y/TILE,base:body.deckY,y:body.deckY+.22,scope:'street'};
      sfx.hitBreak();
      addNoise(24,body.x,body.y);
      G.shake=Math.max(G.shake||0,.42); G.shakeT=.12;
      if(body.crashed){
        if(body.burning>0){
          body.burning=Math.max(.35,body.burning-.75);
          WRECK3.scatter(p,'fire',10,1.05);
          addText(body.x,body.y-36,'油管爆裂！火势猛增！','#ff8a42',15);
        }else{
          body.fuelLeaking=true;
          TideFire.spillFuel(p.x,p.base,p.z,'street',1.85,true);
          WRECK3.scatter(p,'water',10,.85);
          addText(body.x,body.y-36,'油箱咬破漏油了！拉辣椒屎或引明火即可点燃！','#ffae5c',15);
        }
        return true;
      }
      if(body.sabotageCount===1 && !body.brakeCut && !body.brakeFailed){
        const root=Evidence.active||Evidence.of(body)||Evidence.begin('impact','车底咬断刹车线',body,p);
        Evidence.attach(body,root);
        WRECK3.scatter(p,'glass',10,.9);
        if(body.kind==='fuelTruck'){
          body.fuelLeaking=true;
          TideFire.spillFuel(p.x,p.base,p.z,'street',1.65,true);
        }
        body.brakeCut=true;
        if(body.speed>=3.2*TILE){
          triggerBrakeFailureSkid(body,car,u.mesh);
        }else{
          // 静止或刚起步的车被咬断刹车线后不会原地冲出，等它正常加速跑起来才会刹车失灵打滑！
          addText(body.x,body.y-36,'刹车线已咬断！等它跑起来就会失控！','#ffd67a',15);
        }
        return true;
      }
      // 第二次钻车底破坏：咬破油箱漏油（需辣椒屎或明火点燃，不再直接秒燃）
      body.fuelLeaking=true;
      if(car)car.speed=0;
      body.speed=0;body.brakeCut=false; body.brakeFailed=false;
      TideFire.spillFuel(p.x,p.base,p.z,'street',1.85,true);
      WRECK3.scatter(p,'water',10,.85);
      addText(body.x,body.y-40,'油箱咬破漏油了！拉辣椒屎或引明火即可点燃！','#ffae5c',16);
      return true;
    }
    if(u.kind==='parkedObj' || u.kind==='parkedPart'){
      const o=u.obj,pose=u.pose;
      o._sabotageCool=G.t+.45;
      o._sabotageCount=(o._sabotageCount||0)+1;
      const p={x:pose.x,z:pose.z,base:pose.y||0,y:(pose.y||0)+.24,scope:'street'};
      sfx.hitBreak();
      sfx.horn();
      addNoise(28,pose.x*TILE,pose.z*TILE);
      G.shake=Math.max(G.shake||0,.45); G.shakeT=.12;
      if(o._sabotageCount>=2){
        o._fuelPunctured=true;
        TideFire.spillFuel(pose.x,pose.y||0,pose.z,'street',1.85,true);
        WRECK3.scatter(p,'water',10,.85);
        addText(pose.x*TILE,pose.z*TILE-36,'油箱咬破漏油了！拉辣椒屎或引明火即可点燃！','#ffae5c',16);
      }else{
        WRECK3.scatter(p,'glass',9,.9);
        addText(pose.x*TILE,pose.z*TILE-36,'咬断车底线束！警报狂响！（再咬可刺破油箱）','#ffd67a',15);
      }
      return true;
    }
    if(u.kind==='wreck'){
      const w=u.obj;
      w._sabotageCool=G.t+.45;
      w._sabotageCount=(w._sabotageCount||0)+1;
      const p={x:w.x,z:w.z,base:w.base??0,y:(w.base??0)+.25,scope:w.scope||'street'};
      sfx.hitBreak();
      if(w.burning>0 && w.delayEntry){
        w.delayEntry.delay=Math.max(.35,w.delayEntry.delay-.65);
        w.burning=w.delayEntry.delay;
        WRECK3.scatter(p,'fire',10,1.0);
        addText(w.x*TILE,w.z*TILE-36,'油管爆裂！火势猛增！','#ff7b42',15);
      }else{
        w.fuelLeaking=true;
        TideFire.spillFuel(w.x,w.base??0,w.z,w.scope||'street',1.85,true);
        WRECK3.scatter(p,'water',10,.85);
        addText(w.x*TILE,w.z*TILE-36,'油箱咬破漏油了！拉辣椒屎或引明火即可点燃！','#ffae5c',15);
      }
      return true;
    }
    return false;
  }
  return {underCarOffer,sabotageUnderCar};
}
