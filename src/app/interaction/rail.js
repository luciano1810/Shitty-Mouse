// 车门只供步行通过。交互目标依次交给设施、奇遇和乘客。
function railActions({
  session,cabins,pos,stopMoving,localPoint,supplies,ready,inConcourse,interior,bayTarget,useBay,
  requestLift,choose,placeInCar,prioritySeat,islandSeat,leaveSeat,amenity,passengerKey,passengerTarget,
  passengerAction
}){
  const {platformY}=RailSection.station;
  const {hubOf}=CITY3D.stationIndex;
  const elevatedTrain=t=>!!(t&&!t.disabled&&!t.line?.underground&&(t.cars?.[1]?.position?.y??0)>=.2);
  // 走到高架地铁车头最前方可触发第三人称列车观赏视角；驶入地下隧道自动退出。
  function scenicFront(s){
    if(s.mode!=='train'||s.entering||!elevatedTrain(s.train))return null;
    const t=s.train,front=t.dir||1,car=t.cars[front>0?0:2];
    if(!car)return null;
    if(s.scenic)return {car,front,active:true};
    if(s.along*front<7.8)return null;
    return {car,front,active:false};
  }
  function toggleScenic(s,spot){
    if(s.scenic){
      s.scenic=null;
      sfx.click();
      return;
    }
    s.priority=null;
    stopMoving();
    const front=spot.front;
    const dirAngle=(s.tangent||0)+(front>0?0:Math.PI);
    rat.ang=dirAngle;
    // 切到车头右前方 3/4 英雄视角，方便俯瞰高架列车与城海天际线，且支持鼠标拖拽自由环绕
    C3.yaw=Math.atan2(Math.cos(dirAngle),Math.sin(dirAngle))+.56;
    C3.pitch=.26;
    s.scenic={entered:session.time};
    placeInCar(s);
    sfx.click();
    UI3.toast('拖动旋转镜头 · 滚轮缩放 · 按 E / Esc / 移动退出','info',4);
  }
  // 车门只供步行通行，交互键留给电梯、乘客和站内设施。
  function target(){
    const s=session.active;
    if(!s || s.mode==='choose' || s.entering)return null;
    const action=(label,p,r,h)=>({kind:'railAction',ref:s,x:p.x*TILE,y:p.z*TILE,label,
      anchor:{x:p.x,z:p.z,base:p.y,r,h}});
    if(s.bayOrigin&&s.mode==='lift')return null;
    const atSeat=s.bench?.at??islandSeat(s);
    if(atSeat!=null)return action(s.bench?'起身':'坐下歇脚',pos(s.st,atSeat,0,platformY),.86,.66);
    const bay=bayTarget(s);
    if(bay)return action(bay.label,bay.p,.72,2.42);
    const scenic=scenicFront(s);
    if(scenic){
      const anchor=RailTrain.world(scenic.car,scenic.front*3.32,1.48,0,localPoint);
      return action(scenic.active?'退出看风景':'看看风景',anchor,.45,.45);
    }
    const seat=prioritySeat(s);
    if(seat){
      const anchor=RailTrain.world(seat.car,seat.x,1.09,seat.z,localPoint);
      return action(s.priority?'离开爱心专座':'坐上爱心专座',anchor,.35,.27);
    }
    const mEvt=DistrictPlay.metroOffer();
    if(mEvt)return mEvt;
    if(s.mode==='lobby' && interior(s)){
      const hub=hubOf(s.st),cab=cabins.get(hub.id);
      if(ready(cab,s.level) && cab.levels[s.level].id)
        return action('电梯选层',{...CITY3D.entryPoint(hub,0,0),y:s.y},.52,1.35);
    }
    if(inConcourse(s)){
      const p=session.marina.facility(rat.x/TILE,rat.y/TILE);
      if(p){
        if(!p.food)return action('坐下歇脚',p,.46,.73);
        if(!(supplies.get(p.key)>session.time))return action(p.food==='milk'?'取牛奶':'取奶酪',p,.48,1.08);
      }
      if(s.a>1.34 && s.a<2.68 && Math.abs(s.b)<1.08 && !ready(cabins.get(s.st.id),s.level))
        return action('呼叫电梯',{...CITY3D.entryPoint(s.st,1.49,.91),y:s.y},.16,1.21);
      return null;
    }
    const passenger=passengerTarget();
    if(passenger && passengerKey(s,session.nearPerson))return passenger;
    const at=amenity(s);
    if(at==='vend' && !(supplies.get(s.st.hubId)>session.time)){
      const p=pos(s.st,s.st.hallLeft+.48,3.77,0);
      p.y=s.st.hallHeight;
      return action('取牛奶',p,.68,2.26);
    }
    if(at==='bench')return action('坐下歇脚',pos(s.st,s.u< -12?-16:-9,s.dir*6.03,platformY),.88,.72);
    return passenger;
  }
  function refresh(s){
    const p=inConcourse(s)?session.marina.facility(rat.x/TILE,rat.y/TILE):null;
    const at=p?(p.food?'vend':'bench'):amenity(s);
    if(!at)return false;
    if(at==='vend'){
      const key=p?.key||s.st.hubId,food=p?.food||'milk';
      if(supplies.get(key)>session.time){UI3.toast('正在补货');return true;}
      supplies.set(key,session.time+45);
      eatIngredient(food,CFG.eatGain);
      UI3.toast(food==='milk'?'拿到牛奶':'拿到奶酪','good');
      sfx.eat();
    }else{
      rat.tired=Math.max(0,rat.tired-.55);
      sfx.click();
    }
    rat.stamina=CFG.staminaMax;
    return true;
  }
  function interact(fromCard=false){
    const s=session.active;
    if(!s)return false;
    if(Capture.active())return true;
    if(s.bayOrigin&&s.mode==='lift')return true;
    if(s.bench){leaveSeat(s);sfx.click();return true;}
    const at=islandSeat(s);
    if(at!=null&&!fromCard){
      stopMoving();s.bench={at,u:s.u,v:s.v,t:0,lift:0};
      refresh(s);UI3.toast('坐下歇脚 · 体力已恢复');return true;
    }
    if(fromCard){passengerAction(s);return true;}
    const bay=bayTarget(s);
    if(bay){useBay(s,bay);return true;}
    const scenic=scenicFront(s);
    if(scenic){toggleScenic(s,scenic);return true;}
    if(s.scenic){s.scenic=null;sfx.click();return true;}
    const seat=prioritySeat(s);
    if(seat){
      s.priority=s.priority?null:seat;
      stopMoving();placeInCar(s);sfx.click();
      return true;
    }
    if(DistrictPlay.metroUse())return true;
    if(s.mode==='choose'){choose(s.options[s.index].key);return true;}
    if(s.mode==='lobby'){
      if(inConcourse(s) && (refresh(s) || s.a< -1 || s.a>2.68 || Math.abs(s.b)>1.08))return true;
      requestLift(s);
    }
    else if(!passengerKey(s,session.nearPerson) || !passengerAction(s))refresh(s);
    return true;
  }
  // 站厅和两侧站台各有独立坐标。楼梯、转角也要分层，防止隔层接上追踪。
  return {elevatedTrain,target,interact};
}
