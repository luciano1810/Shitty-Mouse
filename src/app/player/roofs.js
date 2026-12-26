// 屋面由所在建筑维护。控制切换只持有脚下的屋面和本局设备冷却记录。
const ROOFS3=(()=>{
  const {small}=RoofPlan;
  const {roofFixture}=BuildingDamage;
  const {surface,stand,move,approach,land}=roofMotion({at,available,ground:WorldManager.playerBase,
    wallHeight:()=>W3.wallHeight,body:()=>HERO3.active.body});
  const cooldowns=new Map();
  const labels={hatch:'从检修口下楼',fan:'借上升气流起跳',tank:'拧开水阀降温',food:'翻找食物',
    rest:'歇脚恢复体力',solar:'给冲刺装置充能',bell:'敲响风铃',signal:'鸣响停机坪警报'};
  function available(b){
    if(b?.legacy)return W3.roofAt(b.x0,b.z0)?.b===b;
    if(!b||b.production==='special'||b.complex||CITYBREACH.ruined(b.id))return false;
    const m=CB3.buildingAt(b.id);
    return m?!m.replaced&&!m.ruined:!!small(b)&&!CBAY.shellFor(b.id)?.replaced;
  }
  function roof(b){
    if(!available(b))return null;
    if(b.legacy)return W3.roofAt(b.x0,b.z0);
    return small(b)||CB3.rooftop(b.id);
  }
  function at(x,z){
    const old=W3.roofAt(x,z);
    if(old)return old;
    const b=CITY3D.buildingAt(x,z);
    return b&&roof(b);
  }
  function hatch(b){
    const r=roof(b);
    return r?.items.find(o=>o.kind==='hatch'&&roofFixture(r,o));
  }
  function access(b,plan){
    if(plan.elevator||plan.level!==plan.storeys-1)return null;
    const gate=hatch(b);
    return gate?RoofPlan.access(plan,gate,CONTACT3.roomBlocked):null;
  }
  function stop(){
    rat.vx=rat.vy=rat.jumpY=rat.jumpVy=rat.jumpBuf=rat.dashT=rat.glideT=0;
    C3.snap();
  }
  function visit(b){
    const gate=hatch(b);
    if(!gate)return false;
    const r=roof(b);
    if(G.inBuilding)CITYGAME.leaveBuilding({curb:true});
    stand(r,gate.x,gate.z,surface(r,gate.x,gate.z));
    stop();
    return true;
  }
  function offer(){
    const p=rat.deck;
    if(!p?.roof||p.air||rat.jumpY>.24)return null;
    let near=null,dist=1.06;
    for(const o of p.roof.items){
      if(Math.abs(p.y-p.roof.shape(o.x,o.z))>1.2 && Math.abs(p.y-o.top)>.5)continue;
      if(!roofFixture(p.roof,o) || !labels[o.kind] || (cooldowns.get(o.key)||0)>G.t)continue;
      const d=Math.hypot(Math.max(0,Math.abs(p.x-o.x)-o.w/2),Math.max(0,Math.abs(p.z-o.z)-o.d/2));
      if(d>=dist)continue;
      dist=d;near=o;
    }
    if(!near)return null;
    const {x,z,w,d,kind}=near;
    return {kind:'roofAction',ref:near,x:x*TILE,y:z*TILE,label:p.roof.ladder&&kind==='hatch'?'沿黄色检修梯下楼':labels[kind],
      anchor:{x,z,r:Math.max(w,d)/2,base:p.roof.shape(x,z),h:Math.max(.18,near.top-p.roof.shape(x,z))}};
  }
  function entry(){
    if(!G.inBuilding){
      if(G.floor||G.inHole||G.fall||rat.deck||rat.stairway||rat.jumpY>.2||
         BAYRAIL.active()||TideSewer.active()||TIDE_FERRY.riding())return null;
      const x=rat.x/TILE,z=rat.y/TILE;
      for(const r of W3.oldRoofs){
        const a=r.ladder;
        if(!a||Math.hypot(x-a.x,z-a.z)>.87||!hatch(r.b))continue;
        return {kind:'roofEntry',ref:r.b,label:'沿黄色检修梯上屋顶',x:a.x*TILE,y:a.z*TILE,
          anchor:{x:a.x,z:a.z,base:0,r:.34,h:1.5}};
      }
      return null;
    }
    const current=CITYGAME.current(),a=current?.plan?.roofAccess;
    if(!a||current.plan.loss?.gap(a.x,a.z)||!hatch(current.building)||G.inBuilding.riding||rat.stairway||CITYGAME.onStairs()||
       Math.hypot(rat.x/TILE-a.x,rat.y/TILE-a.z)>.64)return null;
    return {kind:'roofEntry',ref:current.building,label:'打开屋顶检修口',x:a.x*TILE,y:a.z*TILE,
      anchor:{x:a.x,z:a.z,base:CITYGAME.floorBaseY(),h:.12,r:.3}};
  }
  function use(t){
    const o=t.ref,b=rat.deck.roof.b;
    if(!roofFixture(rat.deck.roof,o))return;
    if(o.kind==='hatch'){
      const prev=rat.deck;rat.deck=null;
      if(prev.roof.ladder){
        const a=prev.roof.ladder;
        rat.x=a.x*TILE;rat.y=a.z*TILE;
        stop();return;
      }
      if(!CITYGAME.enterBuilding(b.id,b.floors.length-1,{fromRoof:true}))rat.deck=prev;
      return;
    }
    cooldowns.set(o.key,G.t+(o.kind==='food'?45:6));
    let msg;
    switch(o.kind){
      case 'fan':rat.jumpY=.04;rat.jumpVy=10.8;msg='风机把你吹上了天';break;
      case 'food':rat.gut=Math.min(CFG.gutMax,rat.gut+CFG.eatGain);msg='找到一份屋顶加餐';break;
      case 'bell':case 'signal':addNoise(24,o.x*TILE,o.z*TILE,{scope:'street',base:CITYGAME.groundYAt(o.x*TILE,o.z*TILE)});msg='响声传到了街上';break;
      case 'solar':rat.dashCd=0;rat.stamina=CFG.staminaMax;msg='冲刺已就绪';break;
      default:rat.stamina=CFG.staminaMax;msg='体力已恢复';
    }
    burst(rat.x,rat.y,8,o.kind==='tank'?'#7ddafa':'#ffd979',80);
    UI3.toast(msg);
  }
  return {available,roof,hatch,access,visit,move,approach,land,offer,entry,use,reset(){cooldowns.clear();}};
})();
