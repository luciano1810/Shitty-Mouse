// 注册与命中由交互系统处理。这里按场所挂载设施，驱动动作并调用物品效果。
const CITYACT=(()=>{
  const VERSION = '1.0.0';
  const FOCUS_TILES = 2.5;       // 提示距离（格）
  const FOCUS_PX = FOCUS_TILES * TILE;
  const REACH_PX = 2.7 * TILE;   // 命中判定略放 0.2 格，避免“提示了按不动”
  const COOLDOWN = 1.5;          // 每件冷却（秒）
  const VIEW_TILES = 53;        // 超过这个距离整件隐藏（格）

  const api = {};

  let scene = null;
  let city = null;
  let root = null;               // 室外根组
  let indoorRoot = null;         // 室内根组
  let now = 0;
  let player = { x: 0, y: 0 };
  let playerKnown = false;
  let lastIndoor = false;

  let outdoorBuilt = false;
  let outdoorRecs = [];
  let outdoorTargets = [];
  let byKind = {};
  let lastUsed = null;
  let useCount = 0;

  const indoorSlot=()=>({
    key: null, plan: null, group: null, recs: [], targets: [],
    level: 0, baseY: 0
  });
  let indoor=indoorSlot(),neighbour=indoorSlot();
  const recById = new Map();

  const {activities,TYPE_BY_KEY}=StreetCatalogue;
  const {C,baseGeo,materials,buildRec,disposeGroup,cartGear}=fixtureModels(CONTACT3);
  const {ownParticles,emit,ring,floatText,updateOwnParticles,clearParticles,spawnDebris,updateDebris,clearDebris}
    =fixtureEffects(()=>scene,baseGeo);
  const {startAnim,resetPivot,updateAnim}=fixtureMotion(CONTACT3.syncFixture,emit);
  const inventory=fixtureInventory(StreetCatalogue,FOCUS_PX,REACH_PX);
  const {makeRec}=inventory;
  let planOutdoor,planIndoor,indoorCells;
  function cue(rec,name){
    const v=playerKnown?clamp(1.15-dist(player.x,player.y,rec.px,rec.py)/620,.18,1):1;
    streetCue(name,v);
  }
  /* =========================================================
     室外构建
     ========================================================= */
  // A storefront cell can straddle the raised back edge of the pavement.
  // Work in metres before creating the target, render group and contact bodies.
  function fitCart(c,key){
    const {track,offset,radius}=cartGear(key);
    const cs=Math.cos(c.rot),sn=Math.sin(c.rot);
    const ground=(x,z)=>CITYGAME.groundYAt(x*TILE,z*TILE);
    let best;
    // Keep the original spot on level ground. Otherwise move towards the
    // pavement in short increments without entering traffic or a doorway.
    for(let i=0;i<=30;i++){
      const x=c.x+.5+sn*i*.03,z=c.y+.5+cs*i*.03;
      if(i&&STREET_SPACE.clearway(x,z))break;
      const seats=[];
      let valid=true,low=Infinity,high=ground(x,z);
      for(const side of [-1,1])for(const face of [-1,1]){
        const u=x+cs*side*track+sn*face*offset,v=z-sn*side*track+cs*face*offset;
        if(i&&(city.buildingAt(u,v)||CR3.carriageAt(u,v,-2,.095)))valid=false;
        // A tyre touching the higher side of a kerb needs clearance under
        // its curved tread as well as under its lowest point.
        let top=ground(u,v);
        low=Math.min(low,top);
        for(const edge of [-1,1]){
          const a=u+sn*edge*.019,b=v+cs*edge*.019;
          const shoulder=ground(a,b);
          low=Math.min(low,shoulder);
          top=Math.max(top,shoulder);
          for(const s of [-1,1])for(const d of [.065,.145]){
            const rise=radius-Math.sqrt(radius*radius-d*d);
            top=Math.max(top,ground(a+cs*d*s,b-sn*d*s)-rise);
          }
        }
        high=Math.max(high,top);
        seats.push(top);
      }
      if(!valid)break;
      const spread=high-low;
      if(!best||spread<best.spread-.001)best={x,z,high,spread,seats};
      if(spread<.004)break;
    }
    return best?.spread<=.035?best:null;
  }
  function ensureOutdoor(){
    if (outdoorBuilt || !scene) return;
    outdoorBuilt = true;
    const list = planOutdoor(fitCart);
    for (const c of list){
      const feet=c.feet;
      const px=(feet?.x??c.x+.5)*TILE,py=(feet?.z??c.y+.5)*TILE;
      const rec=makeRec(c.type,c.variant,px,py,c.rot,feet?.high??CITYGAME.groundYAt(px,py),false,null);
      if (!rec) continue;
      if(feet)rec.wheelOffsets=feet.seats.map(h=>h-feet.high);
      // 实物在接近该街坊时创建，远处只保留它的位置和冷却状态。
      outdoorRecs.push(rec);
      outdoorTargets.push(rec.target);
      byKind[rec.type] = (byKind[rec.type] || 0) + 1;
    }
    /* 统一登记一次，方便调试与验收 */
    for (const r of outdoorRecs) recById.set(r.id, r);
    if (outdoorRecs.length && root) root.visible = true;
  }

  /* =========================================================
     室内构建（当前房间与门口或梯口另一侧的可见房间）
     ========================================================= */
  function planKeyOf(plan){
    return [plan.buildingId || 'b', plan.level || 0, plan.seed || 0, plan.w, plan.h].join('|');
  }
  function clearIndoor(slot){
    if(slot.group)disposeGroup(slot.group);
    for(const r of slot.recs)recById.delete(r.id);
    Object.assign(slot,indoorSlot());
  }
  function ensureIndoor(plan,slot=indoor){
    if (!plan || !plan.grid || !scene) return;
    const key = planKeyOf(plan);
    if (slot.key === key && slot.plan===plan) return;
    clearIndoor(slot);
    slot.key = key;
    slot.plan = plan;
    slot.level = plan.level || 0;
    slot.baseY = (plan.floorY != null ? plan.floorY : slot.level * ((city && city.FLOOR_H) || 3.2));
    const group = new THREE.Group();
    group.name = 'cityact:indoor:' + key;
    indoorRoot.add(group);
    slot.group = group;
    const source=plan.template||plan;
    const list=planIndoor(source);
    for(const d of source.activities||[])list.push({...d,variant:d.caption?{...activities[d.theme],...d.caption}:activities[d.theme]});
    for (const c of list){
      const px = ((plan.x0 || 0) + (c.cx??(c.x+.5))) * TILE;
      const py = ((plan.y0 || 0) + (c.cy??(c.y+.5))) * TILE;

      const id=key+'|'+c.type+'|'+c.x+','+c.y;
      if(CITYDAMAGE.destroyed('fixture:'+id))continue;
      const rec=inventory.mounted(id,c.type,c.variant,px,py,c.rot,slot.baseY,key);
      if(rec.broken)continue;
      rec.mounted=!!c.mounted;
      rec.form=c.form;
      rec.host=c.fixtureName?plan.objs.find(o=>o.fixtureName===c.fixtureName):null;
      rec.resident=!!rec.host||(plan.museum||plan.skyline)&&(c.type==='doorButton'||c.type==='elevatorButton');
      if(c.type==='elevatorButton')rec.target.reachRange=72;
      buildRec(rec,group,plan);
      if(rec.toppled){rec.pivot.rotation.z=rec.toppleDir*1.28;rec.pivot.position.y=.2;CONTACT3.syncFixture(rec,true);}
      slot.recs.push(rec);
      slot.targets.push(rec.target);
      recById.set(rec.id, rec);
    }
    group.visible = !!lastIndoor;
  }
  function roomSlot(plan){
    const preview=WorldManager.concourse();
    // 排班预览会临时切换 G.inBuilding。只有真正跨过门槛或到站才对调主次。
    const current=plan.liveInterior||plan.stadium?CITYGAME.current()?.plan:null;
    if(current&&current.buildingId===plan.buildingId&&current.level===plan.level)plan=current;
    const next=preview?.peer&&preview.plan===plan||current&&current!==plan;
    // 重建同一楼层时仍按原槽位替换，避免旧组销毁时拆掉新组共用的实物记录。
    if(!next&&(neighbour.plan===plan||(plan.liveInterior||plan.stadium||plan.adjoining)&&neighbour.key===planKeyOf(plan)))
      [indoor,neighbour]=[neighbour,indoor];
    const slot=next?neighbour:indoor;
    ensureIndoor(plan,slot);
    if(current===plan&&slot.group)indoorRoot.visible=slot.group.visible=true;
    return slot;
  }

  const activeRoom=()=>!indoor.plan?.liveInterior||indoor.plan===CITYGAME.current()?.plan;
  const inReachableRoom=rec=>!!G.inBuilding===rec.indoor&&(!rec.indoor||rec.planKey===indoor.key&&activeRoom());
  function startUse(rec,preview=false){
    if(rec.broken||rec.gone||now-rec.lastUse<COOLDOWN)return false;
    if(!preview&&(!inReachableRoom(rec)||rec.host?.broken))return false;
    if(!preview&&playerKnown&&dist(player.x,player.y,rec.px,rec.py)>REACH_PX)return false;
    if(!rec.indoor&&!rec.group)buildRec(rec,root);
    const commit=()=>commitUse(rec,preview);
    const accepted=preview?I3.play(rec.def.show,rec.target,commit):
      Interactions.animated(rec.target,rec.def.show,commit);
    if(accepted)rec.lastUse=now;
    return accepted;
  }
  let lastFeedback = '';

  function say(rec, text, kind){
    if(rec.variant.shop)return;
    lastFeedback = text;
    const result=text.startsWith(rec.label+' · ')?text.slice(rec.label.length+3):text;
    if(result!==rec.label && !['飞了','纸片飞了','水柱喷出来了','土撒了','又踢了一脚','大堂门已打开','小纸箱','叮'].includes(result)){
      UI3.toast(result,kind||'info');
    }
  }
  function prank(rec){
    const {key,effect,tint}=rec.variant;
    const sound={music:'piano',ding:'bell',paper:'mail',wash:'water',noise:'manhole',discs:'knock',
      gust:'power',snow:'watercup',cash:'atm',dust:'knock',petals:'plant',ink:'water',cards:'locker'};
    cue(rec,sound[effect]||'knock');
    const scatter=(kind,color,n,spread=4)=>spawnDebris(rec,kind,color,n,{height:1.17,spread});
    const jet=effect==='wash'||effect==='snow'||effect==='ink';
    emit(rec,effect==='wash'?0x83dbff:tint,effect==='dust'?52:jet?34:16,jet?86:104,jet?'jet':null);
    switch(effect){
      case 'cash':scatter('cash',0x84ce88,16);break;
      case 'cards':scatter('cash',tint,9);break;
      case 'paper':case 'gust':scatter('paper',C.paper,13,effect==='gust'?6:4);break;
      case 'petals':scatter('petal',tint,12);scatter('petal',0xffdb67,7);break;
      case 'discs':scatter('disc',0x292638,5);break;
      case 'music':scatter('note',tint,6);break;
      case 'snow':scatter('pebble',0xcbf5ff,10);break;
      case 'dust':scatter('petal',tint,16);break;
      case 'ding':case 'noise':case 'ink':break;
      case 'wash':if(key==='tea')scatter('pebble',0xfff5cf,5);break;
      default:scatter('food',tint,5);
    }
    if(key==='steam')scatter('lid',0xbd7c45,1);
    if(rec.type==='vendingIndoor')scatter('can',tint,3);
    if(rec.type==='drawerUnit'){startAnim(rec,'slide',1.4);return;}
    if(rec.type==='powerBank'){startAnim(rec,'open',.65);return;}
    startAnim(rec,'rattle',.52,{dir:playerKnown&&player.x<rec.px?1:-1});
  }

  function commitUse(rec,preview){
    if(rec.broken||rec.gone)return;
    if(!preview&&!inReachableRoom(rec))return;
    const pts=inventory.reward(rec,now);
    if(!preview&&pts&&rec.def.stamina&&!rec.variant.shop)refill(rec.def.stamina);
    if(!preview&&rec.type==='manhole'&&TideSewer.enterAt(rec.px/TILE,rec.py/TILE)){
      startAnim(rec,'cover',2.4,{});
      emit(rec,0x7dffb0,14,60,'up');
      rememberUse(rec,pts);
      return;
    }

    const sysRes=preview?null:TideWorldSystems.onCityActUse(rec,{earned:!!pts});
    if(pts&&!preview)Assignments.tick('cityact',1);
    const v = rec.variant.tint;
    if(rec.variant.effect)prank(rec);
    else switch (rec.type){
      case 'vending':
        spawnDebris(rec, 'can', v, 1, { vx: 0, vz: 0.6 });
        spawnDebris(rec, 'can', C.cream, 1, { vx: 0.2 });
        emit(rec, v, 10, 70, 'up');
        ring(rec, v, 0.2, 1.1, 0.35);
        cue(rec, 'can');
        say(rec, pts ? rec.label : rec.label + ' · 货道空了');
        break;
      case 'foodStall':
        spawnDebris(rec, 'food', v, 2, { vx: 0, vz: 0.5 });
        emit(rec, 0xffb45e, 14, 90, 'up');
        emit(rec, 0xf4efe4, 10, 50, 'up');
        ring(rec, v, 0.25, 1.2, 0.4);
        cue(rec, 'buy');
        say(rec, pts ? rec.label : rec.label + ' · 老板摆摆手');
        break;
      case 'trash':
        startAnim(rec, 'topple', 0.55, { dir: playerKnown && player.x < rec.px ? 1 : -1 });
        spawnDebris(rec, 'paper', C.paper, 6, { vx: 0, vz: 0.2 });
        spawnDebris(rec, 'pebble', 0x5a5040, 3, {});
        emit(rec, 0x9aa4a8, 12, 80);
        cue(rec, 'knock');
        say(rec, pts ? rec.label + ' · 纸片飞了' : rec.label + ' · 已经翻过了');
        break;
      case 'mailbox':
        spawnDebris(rec, 'paper', C.cream, 1, { vx: 0, vz: 0.8 });
        emit(rec, 0xffce8a, 8, 55, 'up');
        cue(rec, 'mail');
        say(rec, pts ? rec.label + ' · 寄给谁呢' : rec.label + ' · 邮筒塞满了');
        break;
      case 'parcel':
        spawnDebris(rec, 'box', 0xc8a06a, 1, { vx: 0.3, vz: 0.5 });
        emit(rec, 0xffb45e, 10, 65, 'up');
        startAnim(rec, 'open', 0.5, {});
        cue(rec, 'locker');
        say(rec, pts ? rec.label + ' · 小纸箱' : rec.label + ' · 柜门是空的');
        break;
      case 'bike':
        startAnim(rec, 'lean', 0.7, {});
        emit(rec, v, 8, 50, 'up');
        cue(rec, 'bike');
        say(rec, pts ? rec.label + ' · 车锁开了' : rec.label + ' · 车锁没反应');
        break;
      case 'hydrant':
        rec.parts.jet && (rec.parts.jet.visible = true);
        rec.parts.puddle && (rec.parts.puddle.visible = true);
        startAnim(rec, 'jet', rec.needsNpcRepair ? 16.0 : 5.4, {});
        emit(rec, 0xbfe8ff, 22, 150, 'jet');
        ring(rec, 0x6fd6ff, 0.3, 1.6, 0.5);
        cue(rec, 'water');
        say(rec, sysRes?.msg || (pts ? rec.label + ' · 水柱喷出来了' : rec.label + ' · 水还在流'));
        break;
      case 'cone':
        startAnim(rec, 'kick', 0.6, { dir: playerKnown && player.x < rec.px ? 1 : -1 });
        emit(rec, 0xff8a4a, 8, 80);
        cue(rec, 'knock');
        say(rec, pts ? rec.label + ' · 飞了' : rec.label + ' · 又踢了一脚');
        break;
      case 'phone':
        emit(rec, 0xffce8a, 8, 45, 'up');
        ring(rec, 0xffce8a, 0.2, 1.0, 0.4);
        cue(rec, 'phone');
        say(rec, pts ? rec.label + ' · 忙音' : rec.label + ' · 还是忙音');
        break;
      case 'atm':
        spawnDebris(rec, 'cash', 0x9cffb0, 4, { vx: 0, vz: 0.7 });
        emit(rec, 0x9cffb0, 10, 60, 'up');
        cue(rec, 'atm');
        say(rec, pts ? rec.label + ' · 吐钞了' : rec.label + ' · 余额不足');
        break;
      case 'piano':
        emit(rec, 0xffe6ae, 12, 55, 'up');
        spawnDebris(rec, 'paper', 0xffe6ae, 3, { vx: 0.2, vz: 0.3, life: 2.2 });
        ring(rec, 0xffce8a, 0.2, 1.6, 0.6);
        cue(rec, 'piano');
        say(rec, pts ? rec.label + ' · 街边独奏' : rec.label + ' · 琴键卡住了');
        break;
      case 'newsstand':
        spawnDebris(rec, 'paper', C.paper, 2, { vx: 0.2, vz: 0.4 });
        emit(rec, 0xffb45e, 8, 45, 'up');
        cue(rec, 'mail');
        say(rec, pts ? rec.label + ' · 油墨味' : rec.label + ' · 卖完了');
        break;
      case 'manhole':
        startAnim(rec, 'cover', 3.2, {});
        emit(rec, 0x7dffb0, 16, 70, 'up');
        emit(rec, 0x6a7a70, 10, 40, 'up');
        cue(rec, 'manhole');
        say(rec, pts ? rec.label + ' · 下面一股潮气' : rec.label + ' · 下面太黑了');
        break;
      case 'barrier':
        startAnim(rec, 'nudge', 0.5, { dir: playerKnown && player.x < rec.px ? 1 : -1 });
        emit(rec, 0xd9742a, 8, 60);
        cue(rec, 'knock');
        say(rec, pts ? rec.label + ' · 挪开一条缝' : rec.label + ' · 纹丝不动');
        break;
      case 'coffeeCounter':
        spawnDebris(rec, 'can', C.cream, 1, { vx: 0.2, vz: 0.4 });
        emit(rec, 0xf4efe4, 10, 40, 'up');
        cue(rec, 'buy');
        say(rec, pts ? rec.label + ' · 烫手' : rec.label + ' · 咖啡机坏了');
        break;
      case 'newsRack':
        spawnDebris(rec, 'paper', C.paper, 2, { vx: 0.1, vz: 0.3 });
        cue(rec, 'mail');
        say(rec, pts ? rec.label + ' · 旧广告' : rec.label + ' · 都是过期的');
        break;
      case 'powerBank':
        emit(rec, 0x9cffb0, 8, 40, 'up');
        startAnim(rec, 'open', 0.6, {});
        cue(rec, 'power');
        say(rec, pts ? rec.label + ' · 满电' : rec.label + ' · 都被借走了');
        break;
      case 'doorButton':
        emit(rec, 0x9cffb0, 6, 30, 'up');
        ring(rec, 0x9cffb0, 0.1, 0.6, 0.35);
        cue(rec, 'door');
        say(rec, CITYGAME.openLobbyDoor() ? '大堂门已打开' : '大堂门已开着');
        break;
      case 'fireCabinet':
        startAnim(rec, 'open', 0.7, {});
        emit(rec, 0xff6b4a, 8, 40, 'up');
        cue(rec, 'locker');
        say(rec, pts ? rec.label + ' · 灭火器还在' : rec.label + ' · 只剩空架子');
        break;
      case 'elevatorButton':
        emit(rec, 0xffb45e, 6, 30, 'up');
        ring(rec, 0xffb45e, 0.1, 0.5, 0.3);
        cue(rec, 'door');
        CITYGAME.callLift(rec);
        break;
      case 'plantPot':
        startAnim(rec, 'topple', 0.55, { dir: playerKnown && player.x < rec.px ? 1 : -1 });
        emit(rec, v, 12, 60);
        spawnDebris(rec, 'pebble', 0x5a4030, 4, {});
        if(rec.variant.shop)spawnDebris(rec,'petal',v,12,{height:1.12,spread:3});
        cue(rec, 'plant');
        say(rec, pts ? rec.label + ' · 土撒了' : rec.label + ' · 早就倒了');
        break;
      case 'deskBell':
        ring(rec, 0xffd27a, 0.1, 0.5, 0.35);
        emit(rec, 0xffd27a, 6, 30, 'up');
        cue(rec, 'bell');
        say(rec, pts ? rec.label + ' · 叮' : rec.label + ' · 铃声未落');
        break;
      case 'drawerUnit':
        startAnim(rec, 'slide', 1.6, {});
        spawnDebris(rec, 'paper', C.cream, 2, { vx: 0.1, vz: 0.2 });
        cue(rec, 'drawer');
        say(rec, pts ? rec.label + ' · 回形针' : rec.label + ' · 空的');
        break;
      case 'waterDispenser':
        emit(rec, 0x7fd6ff, 12, 50, 'jet');
        cue(rec, 'watercup');
        say(rec, pts ? rec.label + ' · 解渴' : rec.label + ' · 桶空了');
        break;
      case 'vendingIndoor':
        spawnDebris(rec, 'can', v, 1, { vx: 0, vz: 0.4 });
        emit(rec, v, 8, 45, 'up');
        cue(rec, 'can');
        say(rec, pts ? rec.label : rec.label + ' · 货道空了');
        break;
      default:
        emit(rec, v, 8, 45, 'up');
        cue(rec, 'buy');
        say(rec, sysRes?.msg || (pts ? rec.label : rec.label + ' · 没反应'));
    }
    if (sysRes && sysRes.msg && rec.type !== 'hydrant' && rec.variant.effect){
      say(rec, sysRes.msg);
    }
    if (!pts) floatText(rec, '……', '#9cc2ff', 0.9);
    rememberUse(rec,pts);
  }
  function rememberUse(rec,pts){
    lastUsed = {
      id: rec.id, type: rec.type, label: rec.label, name: rec.name,
      indoor: !!rec.indoor, pts: pts, t: +now.toFixed(2)
    };
    useCount++;
  }
  /* =========================================================
     每帧
     ========================================================= */
  let prevVisX = -1e9, prevVisY = -1e9, prevStreet = null, prevVisLen = -1, pendingVisBuild = false;
  function updateVisibility(previewPlan,street,warmPlan){
    // 街门、楼梯折返和电梯重访都可能复用已排班的房间，不等待首次交互扫描。
    if(previewPlan?.liveInterior||previewPlan?.stadium)roomSlot(previewPlan);
    else if(warmPlan?.liveInterior)roomSlot(warmPlan);
    // 塔内楼板和玻璃幕墙常驻。离开梯段后仍能回望刚走过的那层，折返时原物复用。
    const active=lastIndoor&&activeRoom();
    const keepLanding=active&&!previewPlan&&indoor.plan?.liveInterior&&neighbour.plan?.liveInterior;
    if(neighbour.plan&&neighbour.plan!==previewPlan&&!keepLanding)clearIndoor(neighbour);
    if(neighbour.group)neighbour.group.visible=active&&(neighbour.plan===previewPlan||keepLanding);
    const showIndoor=active||!!previewPlan&&indoor.plan===previewPlan;
    if(indoorRoot)indoorRoot.visible=showIndoor;
    if(indoor.group)indoor.group.visible=showIndoor;
    // 从玻璃门内仍能看到街具。可见性独立于交互和碰撞所在的楼层。
    if(root)root.visible=street;
    if (playerKnown && !pendingVisBuild && prevStreet === street && prevVisLen === outdoorRecs.length &&
        Math.abs(player.x - prevVisX) < 12 && Math.abs(player.y - prevVisY) < 12){
      return;
    }
    const jumped = playerKnown && (Math.abs(player.x - prevVisX) > 320 || Math.abs(player.y - prevVisY) > 320);
    const firstBoot = prevVisX < -1e8 || jumped;
    prevVisX = playerKnown ? player.x : -1e9;
    prevVisY = playerKnown ? player.y : -1e9;
    prevStreet = street;
    prevVisLen = outdoorRecs.length;
    pendingVisBuild = false;
    const maxD = VIEW_TILES * TILE, maxD2 = maxD * maxD;
    let builtThisFrame = 0;
    for (let i = 0; i < outdoorRecs.length; i++){
      const rec = outdoorRecs[i];
      const dx = player.x - rec.px, dy = player.y - rec.py;
      const inRange = playerKnown && street && (dx * dx + dy * dy < maxD2);
      if (!rec.group && inRange){
        if (firstBoot || builtThisFrame < 1){
          buildRec(rec, root);
          builtThisFrame++;
        } else {
          pendingVisBuild = true;
          continue;
        }
      }
      if (!rec.group) continue;
      if (rec._hidden || rec.broken){ rec.group.visible = false; continue; }
      if (!playerKnown){ rec.group.visible = street; continue; }
      rec.group.visible = inRange;
    }
  }

  function updateInteractions(dt){
    for(const rec of outdoorRecs)updateAnim(rec,dt,now);
    for(const rec of indoor.recs)updateAnim(rec,dt,now);
  }

  /* 调试自动触发全部：preview 按钮用，不影响正式玩法 */
  const auto = { on: false, t: 0, gap: 0.62, idx: 0, list: [] };
  function autoStep(dt){
    if (!auto.on) return;
    auto.t -= dt;
    if (auto.t > 0) return;
    auto.t = auto.gap;
    while (auto.idx < auto.list.length){
      const rec = auto.list[auto.idx++];
      if (!rec || !rec.__act) continue;
      if (now - rec.lastUse < COOLDOWN) continue;
      if (I3.busy()){ auto.idx--; return; }
      player = { x: rec.px, y: rec.py + 24 };
      playerKnown = true;
      if (startUse(rec, true)) return;
    }
    auto.on = false;
  }

  api.init = function(sc, ct, opts){
    scene = sc || scene;
    city=ct||CITY3D;
    ({planOutdoor,planIndoor,indoorCells}=fixturePlacement(city,()=>CP3.items,StreetCatalogue,STREET_SPACE.clearway));
    if (!scene) return api;
    materials();
    if (!root){
      root = new THREE.Group();
      root.name = 'cityact:outdoor';
      root.visible = true;
      scene.add(root);
    } else if (!root.parent){
      scene.add(root);
    }
    if (!indoorRoot){
      indoorRoot = new THREE.Group();
      indoorRoot.name = 'cityact:indoor';
      indoorRoot.visible = false;
      scene.add(indoorRoot);
    } else if (!indoorRoot.parent){
      scene.add(indoorRoot);
    }
    ownParticles();
    if (!opts || !opts.preview) ensureOutdoor();
    return api;
  };

  api.nearFixtures=function(x,z,r,inside=false){
    const out=[];
    if(inside&&!activeRoom())return out;
    for(const rec of inside?indoor.recs:outdoorRecs){
      if(!rec.broken && !rec._hidden && Math.hypot(x-rec.px/TILE,z-rec.py/TILE)<r+.28)out.push(rec);
    }
    return out;
  };
  let nearWinX = -1e9, nearWinY = -1e9, nearWinLen = -1;
  const nearWinTargets = [];
  api.pushNearbyOutdoor = function(px, py, range, out){
    if (lastIndoor) return out;
    ensureOutdoor();
    if (nearWinLen !== outdoorTargets.length || Math.abs(px - nearWinX) > 64 || Math.abs(py - nearWinY) > 64){
      nearWinX = px; nearWinY = py; nearWinLen = outdoorTargets.length;
      nearWinTargets.length = 0;
      const pad = range + 96;
      for (let i = 0; i < outdoorTargets.length; i++){
        const t = outdoorTargets[i];
        if (Math.abs(t.x - px) < pad && Math.abs(t.y - py) < pad) nearWinTargets.push(t);
      }
    }
    for (let i = 0; i < nearWinTargets.length; i++){
      const t = nearWinTargets[i];
      if (!t.ref.broken && Math.abs(t.x - px) < range && Math.abs(t.y - py) < range) out.push(t);
    }
    return out;
  };

  api.prewarm = function(px, py, extraTiles = 24){
    ensureOutdoor();
    if (!root || !Number.isFinite(px) || !Number.isFinite(py)) return 0;
    const maxD = (VIEW_TILES + extraTiles) * TILE, maxD2 = maxD * maxD;
    let built = 0;
    for (let i = 0; i < outdoorRecs.length; i++){
      const rec = outdoorRecs[i];
      if (rec.group||rec.broken) continue;
      const dx = px - rec.px, dy = py - rec.py;
      if (dx * dx + dy * dy <= maxD2){
        buildRec(rec, root);
        built++;
      }
    }
    prevVisX = -1e9;
    return built;
  };

  api.listOutdoor = function(){
    if (lastIndoor) return [];
    ensureOutdoor();
    return outdoorTargets.filter(t=>!t.ref.broken);
  };

  api.listIndoor = function(plan){
    if (!plan) return [];
    return roomSlot(plan).targets.filter(t=>!t.ref.broken&&!t.ref.host?.broken);
  };

  api.use = t=>startUse(t.ref);

  api.update = function(dt, state){

    dt=clamp(dt,0,.05);
    now+=dt;
    player=state.player;
    playerKnown=true;
    lastIndoor=!!state.indoor;
    autoStep(dt);
    updateInteractions(dt);
    updateDebris(dt);
    updateOwnParticles(dt);
    updateVisibility(state.previewPlan,!lastIndoor||!!state.showStreet,state.warmPlan);
  };
  api.catalog=StreetCatalogue.catalog;
  api.state = function(){
    const total = outdoorRecs.length + indoor.recs.length;
    return {
      outdoor: outdoorRecs.length,
      indoor: indoor.recs.length,
      counts: { outdoor: outdoorRecs.length, indoor: indoor.recs.length, total: total },
      byKind: Object.assign({}, byKind, (function(){
        const m = {};
        for (const r of outdoorRecs) m[r.type] = (m[r.type] || 0) + 1;
        return m;
      })()),
      byIndoorKind: indoor.recs.reduce((m, r) => { m[r.type] = (m[r.type] || 0) + 1; return m; }, {}),
      lastUsed: lastUsed ? Object.assign({}, lastUsed) : null,
      lastFeedback: lastFeedback,
      uses: useCount,
      cooldown: COOLDOWN,
      version: VERSION,
      indoorKey: indoor.key,
      indoorLevel: indoor.level,
      player: playerKnown ? { x: player.x, y: player.y } : null
    };
  };

  /* =========================================================
     验收 / 预览辅助（正式玩法不调用）
     ========================================================= */
  function nodeVisible(o){
    let p = o;
    while (p){ if (p.visible === false) return false; p = p.parent; }
    return true;
  }
  api.stats = function(){
    let meshes = 0, visible = 0, tris = 0, visibleTris = 0, lights = 0;
    const groups = [root, indoorRoot];
    for (const g of groups){
      if (!g) continue;
      const on = nodeVisible(g);
      g.traverse(o => {
        if (o.isPointLight) lights++;
        if (!o.isMesh || !o.geometry) return;
        meshes++;
        const geo = o.geometry;
        const n = (geo.index ? geo.index.count : (geo.attributes.position ? geo.attributes.position.count : 0)) / 3;
        tris += n;
        if (on && nodeVisible(o)){ visible++; visibleTris += n; }
      });
    }
    return { meshes: meshes, visibleMeshes: visible, triangles: Math.round(tris),
      visibleTriangles: Math.round(visibleTris), pointLights: lights };
  };

  api.cancel=()=>I3.cancel();
  api.reset=function(){
    inventory.clear();
    clearIndoor(indoor);
    clearIndoor(neighbour);
    for(const rec of outdoorRecs){
      rec.lastUse=rec.nextRewardAt=-99;
      rec.anim = null; rec.toppled = false; rec.recoverAt = 0; rec.respawnAt = 0;
      rec.needsNpcRepair = false; rec.shorted = false; rec.flooding = false;
      rec.sprinklered = false; rec.cashDrained = false; rec.bashed = false;
      rec.obstacleId = null; rec.repairTask = null;
      if (rec.parts){
        if (rec.parts.jet) rec.parts.jet.visible = false;
        if (rec.parts.puddle) rec.parts.puddle.visible = false;
        if (rec.parts.ring) rec.parts.ring.material.opacity = 0;
        if (rec.parts.cover && rec.parts.coverBase){
          rec.parts.cover.position.x = rec.parts.coverBase.x;
          rec.parts.cover.position.y = rec.parts.coverBase.y;
          rec.parts.cover.rotation.z = 0;
        }
        if (rec.parts.door) rec.parts.door.rotation.y = 0;
        if (rec.parts.drawer) rec.parts.drawer.position.z = 0;
      }
      if (rec.pivot)resetPivot(rec);
    }
    auto.on=false;
    lastUsed = null; lastFeedback = ''; useCount = 0;
    clearDebris(); clearParticles();
    return true;
  };
  api.outdoorRecs = function(){ ensureOutdoor(); return outdoorRecs; };
  api.indoorRecs=()=>indoor.plan===CITYGAME.current()?.plan?indoor.recs:[];
  api.toppleRec = function(rec, dir){
    if (!rec || rec.broken || rec.toppled) return false;
    rec.needsNpcRepair = true;
    startAnim(rec, 'topple', 0.52, { dir: dir || 1 });
    return true;
  };
  api.restoreRec = function(rec){
    if (!rec) return false;
    rec.needsNpcRepair = false; rec.shorted = false; rec.flooding = false;
    rec.sprinklered = false; rec.cashDrained = false; rec.bashed = false;
    rec.respawnAt = 0; rec.recoverAt = 0; rec.nextRewardAt = now + 2;
    if (rec.parts){
      if (rec.parts.jet) rec.parts.jet.visible = false;
      if (rec.parts.puddle) rec.parts.puddle.visible = false;
    }
    if(rec.toppled){
      rec.toppled=false;
      if(!rec.pivot)return true;
      if (!rec.pivot.visible){ resetPivot(rec); }
      else startAnim(rec, 'recover', 0.55, { dir: rec.toppleDir || 1 });
    } else if (rec.pivot){
      resetPivot(rec);
    }
    return true;
  };
  api.emitFx = function(rec, color, count, power, kind){ emit(rec, color, count, power, kind); };

  api.debugPlan = function(){
    const list = planOutdoor(fitCart);
    const byDistrict = {}, byType = {};
    for (const c of list){
      byDistrict[c.district] = (byDistrict[c.district] || 0) + 1;
      byType[c.type] = (byType[c.type] || 0) + 1;
    }
    return {
      count: list.length,
      districts: (city && city.districts) ? city.districts.length : 0,
      byDistrict: byDistrict,
      byType: byType,
      items: list.map(c => ({ type: c.type, district: c.district, x: c.x, y: c.y }))
    };
  };

  api.debugSpawnAll = function(opts){
    opts = opts || {};
    const cols = opts.cols || 5;
    const gap = opts.gap || 3.0;
    const x0 = (opts.x != null ? opts.x : 40) * TILE;
    const y0 = (opts.y != null ? opts.y : 40) * TILE;
    if (!scene) return 0;
    if (!root){
      root = new THREE.Group();
      root.name = 'cityact:outdoor';
      scene.add(root);
    }
    for (const rec of outdoorRecs) disposeGroup(rec.group);
    outdoorRecs = []; outdoorTargets = []; byKind = {};
    const seq = [
      ['vending', 0], ['vending', 1], ['vending', 2], ['foodStall', 0],
      ['foodStall', 1], ['foodStall', 2], ['foodStall', 3], ['trash', 0],
      ['mailbox', 0], ['parcel', 0], ['bike', 0], ['hydrant', 0],
      ['cone', 0], ['phone', 0], ['atm', 0], ['piano', 0],
      ['newsstand', 0], ['manhole', 0], ['barrier', 0]
    ];
    for (let i = 0; i < seq.length; i++){
      const def = TYPE_BY_KEY[seq[i][0]];
      const variant = def.variants[seq[i][1] % def.variants.length];
      const cx = i % cols, cy = Math.floor(i / cols);
      const px = x0 + cx * gap * TILE;
      const py = y0 + cy * gap * TILE;
      const rec = makeRec(seq[i][0], variant, px, py, 0, 0, false, 'debug');
      buildRec(rec, root);
      outdoorRecs.push(rec);
      outdoorTargets.push(rec.target);
      recById.set(rec.id, rec);
      byKind[rec.type] = (byKind[rec.type] || 0) + 1;
    }
    outdoorBuilt = true;
    return outdoorRecs.length;
  };
  api._indoorCells=plan=>indoorCells(plan);
  api.debugIndoor = function(plan){
    if (!plan) return 0;
    ensureIndoor(plan);
    return indoor.recs.length;
  };

  api.debugAuto = function(gap, which){
    ensureOutdoor();
    auto.list = (which === 'indoor' ? indoor.recs : which === 'outdoor' ? outdoorRecs : outdoorRecs.concat(indoor.recs)).slice();
    auto.idx = 0;
    auto.t = 0;
    auto.gap = gap || 0.62;
    auto.on = auto.list.length > 0;
    return auto.list.length;
  };
  api.debugStop = function(){ auto.on = false; return true; };
  api.debugHide = function(id, hidden){
    const rec = recById.get(id);
    if (!rec) return false;
    rec._hidden = !!hidden;
    if (rec.group) rec.group.visible = !rec._hidden && !rec.broken;
    return true;
  };
  api.debugAutoState = function(){
    return { on: auto.on, idx: auto.idx, total: auto.list.length };
  };
  api.debugRecs = function(which){
    const list = which === 'indoor' ? indoor.recs : outdoorRecs;
    return list.map(r => ({
      id: r.id, type: r.type, name: r.name, label: r.label, hint: r.hint,
      x: r.px, y: r.py, px: r.px, py: r.py, baseY: r.baseY,
      variant: r.variant.key, indoor: !!r.indoor
    }));
  };
  api.debugClear = function(){
    for (const rec of outdoorRecs) disposeGroup(rec.group);
    outdoorRecs = []; outdoorTargets = []; byKind = {};
    clearIndoor(indoor);
    clearIndoor(neighbour);
    clearDebris(); clearParticles(); auto.on = false;
    return true;
  };
  api.debugUse = function(index, which){
    const list = which === 'indoor' ? indoor.recs : outdoorRecs;
    const rec = list[index | 0];
    if (!rec) return false;
    player = { x: rec.px, y: rec.py + 20 };
    playerKnown = true;
    return startUse(rec, true);
  };
  api.debugUseAll=()=>api.debugAuto(.62)>0;

  return api;
})();
