// Stage registration order is the simulation and offer order. Tutorial text
// has a separate priority: the press conference follows the museum, not vice versa.
const StoryKit = (()=>{
  'use strict';
  const stages=[], prompts=[], markers=[];
  let starting=true,tail=null;

  // 最后一次互动会立即切章。只留下原楼层的短时特效，人物和碰撞照常清场。
  function clearTail(){
    if(!tail)return;
    StoryProps.dispose(tail.group);
    tail=null;
  }
  function tickTail(){
    if(!tail)return;
    if(tail.scope!==WorldManager.layer()||G.over||TideStory.state.interrupted)return clearTail();
    const {group,start,animate}=tail;
    animate(group,G.t-start);
    if(!group.visible)clearTail();
  }

  function register(stage,{kinds,priority,marker=true}){
    Interactions.register(kinds,{scan:()=>TideStory.state.interrupted?null:stage.offer(),
      use:stage.use,priority:10,force:true});
    stages.push(stage);
    prompts.push({stage,priority});
    prompts.sort((a,b)=>a.priority-b.priority);
    if(marker)markers.push(stage);
  }
  function reset(){
    clearTail();
    TideStory.reset();starting=true;
    for(const stage of stages)stage.reset();
  }
  function update(dt){
    tickTail();
    if(!G.running||G.over||TideStory.state.interrupted)return;
    TideStory.update(dt);
    if(starting){starting=false;OpeningScene.start();return;}
    for(const stage of stages)stage.update(dt);
    const stop=StoryRoutes.blocked();
    if(stop){
      TideStory.interrupt(...stop);
      for(const stage of stages)stage.cleanup();
      METRO_CATS.clearStoryOrangeCat();
    }else TideStory.refreshPin();
  }
  function prepareRoom(plan){
    if(TideStory.state.interrupted)return;
    for(const stage of stages)stage.prepareRoom?.(plan);
  }
  function prompt(){
    if(TideStory.state.interrupted)return '';
    for(const {stage} of prompts){
      const text=stage.tutorialPrompt();
      if(text)return text;
    }
    return '';
  }
  function activeMarker(){
    for(const stage of markers){
      const marker=stage.activeMarker();
      if(marker)return marker;
    }
    return null;
  }
  function spawnUnified(owner,opts){
    return EventNPCs.spawn(owner,{floor:0,ai:'native',...opts});
  }
  function spawnStreet(owner,opts){
    return spawnUnified(owner,{indoor:false,...opts});
  }
  function clearOwner(owner){
    if(!owner)return;
    owner._removed=true;
    EventNPCs.clear(owner);
  }
  // 章节现场首次接近时挂载。临街层保留布景，结束章节或中断才撤掉原班演员。
  function outdoor(site,build,populate,radius=120){
    const stage={owner:null,view:null,sync,clear,get actors(){return EventNPCs.actors(stage.owner);}};
    function clear(){
      StoryProps.dispose(stage.view?.root);
      clearOwner(stage.owner);
      stage.view=stage.owner=null;
    }
    function sync(){
      const outside=!G.inBuilding&&G.floor===0;
      if(!stage.owner){
        if(!outside||Math.hypot(rat.x/TILE-site.x,rat.y/TILE-site.z)>=radius)return false;
        const x=site.x*TILE,y=site.z*TILE;
        stage.owner={x,y};
        if(R3.scene)stage.view=build(site,CITYGAME.groundYAt(x,y));
        populate(opts=>spawnStreet(stage.owner,opts));
      }
      if(stage.view)stage.view.root.visible=WorldManager.streetVisible();
      return outside;
    }
    return stage;
  }
  // 常设设备随房间装卸，活动展台随章节装卸。两者共用同一个损毁记录。
  function equipmentIntact(site,name){
    if(AssetDamage.destroyed(StoryRoutes.equipmentKey(site,name)))return false;
    const floor=BuildingDamage.floor(site.id,site.targetLevel);
    if(!floor?.removed)return true;
    const {x,z,subX,subZ}=StoryRoutes.position(site);
    return name==='copier'?!floor.lost(subX,subZ):!floor.lost(x,z);
  }
  function equipment(site,name,group,type,layerY,pieces,ready){
    const scope=site.id+':'+site.targetLevel;
    const wreckKey=StoryRoutes.equipmentKey(site,name);
    ready??=equipmentIntact(site,name);
    group.visible=ready;
    if(!ready)return null;
    const asset=CITYPARTS.registerGroup(group,{type,scope,pieces,layerY,wreckKey});
    const wound=AssetDamage.wound(wreckKey);
    if(asset&&wound)CITYPARTS.deform(asset,wound.dent,1-wound.hp/DamageMaterial.strength(type),true);
    return asset;
  }
  function equipmentInSight(site,name,x,y,height){
    if(!CONTACT3.ready)return true;
    const key=StoryRoutes.equipmentKey(site,name);
    const own=CITYGAME.current()?.plan.objs.find(o=>o.skyStory&&o.wreckKey===key&&!o.broken)||
      CITYPARTS.dynamicSolids().find(o=>o.wreckKey===key&&!o.broken&&!o._hidden);
    // 可从按钮前方探身操作，但不能隔着演播厅玻璃或墙体切播。
    return CONTACT3.sight(rat.x,rat.y,x,y,own,ratSightHeight(),height);
  }
  // 常设展品从预览开始就有房间槽位。任务结算也走同一条破坏、碰撞移除和损毁记录路径。
  function breakEquipment(name){
    const o=CITYGAME.current()?.plan.objs.find(o=>o.skyStory===name);
    if(o&&!o.broken)CITYDAMAGE.damage(o,o.maxHp+1,false,true);
  }
  function audience(owner,type,line){
    const seated=G.npcs.filter(n=>n.post?.seat?.type===type&&!n.dead&&!n.launched&&!n.burning&&n.state==='walk');
    if(seated.length)EventNPCs.speak(seated[0],line,3,'panic');
    for(const n of seated)npcWitness(n,owner);
  }
  // 先按图中的讲台、宴席和巨印落位，再避开本局已经移动的物件、来宾和楼板缺口。
  function staffRoom(plan,owner,roles,gifts=[]){
    const spots=[];
    function place(q,r){
      for(let ring=0;ring<=5;ring++)for(let j=0;j<(ring?12:1);j++){
        const x=q.x+.35*ring*Math.cos(j*Math.PI/6),z=q.z+.35*ring*Math.sin(j*Math.PI/6);
        const px=x*TILE,py=z*TILE;
        if(plan.loss?.gap(Math.floor(x),Math.floor(z))||CONTACT3.blocked(px,py,r*TILE,0,r>.2?1.72:.34)||
          G.npcs.some(n=>!n.dead&&Math.hypot(n.x-px,n.y-py)<(.38+r)*TILE)||
          CITYGAME.current()?.plan===plan&&Math.hypot(rat.x-px,rat.y-py)<(.4+r)*TILE||
          spots.some(s=>Math.hypot(s.x-px,s.y-py)<(.36+r)*TILE))continue;
        const point={x:px,y:py};
        spots.push(point);
        return point;
      }
    }
    for(const [i,role] of roles.entries()){
      const at=place(plan.skyStoryPosts[i],.34);
      if(at)spawnUnified(owner,{indoor:true,...role,...at});
    }
    for(const [kind,x,z] of gifts){
      const at=place({x,z},.18);
      if(at)ItemStore.gift(kind,at.x,at.y,0);
    }
  }
  // 同一楼层只挂一次剧情。失去支撑时清理交互、模型和演员，不在其他楼层补造任务。
  function indoor(welcome,perform){
    const room={clear,sync,mount,prepare,finishBurst};
    // 门厅或楼梯预览时，世界管理器已经切到目标层的人员和食物清单。
    // 只记住剧情需要的演员引用。离开楼层时由房间保存原人和剩余食物。
    const owners=new Map();
    function prepare(site,populate){
      if(owners.has(site)||G.inBuilding?.id!==site.id||G.inBuilding.level!==site.targetLevel||
        !equipmentIntact(site,'main'))return;
      const pos=StoryRoutes.position(site);
      const owner={x:pos.x*TILE,y:pos.z*TILE};
      owners.set(site,owner);
      populate(owner,pos);
    }
    function finishBurst(animate){
      const group=room.fx;
      if(!group?.parent)return;
      clearTail();
      group.updateWorldMatrix(true,false);
      group.matrixWorld.decompose(group.position,group.quaternion,group.scale);
      // Only detach the stage performer when changing chapter. It shares
      // the effect's local origin. The source collider leaves on schedule.
      if(group.performer&&group.parent?.visible)group.add(group.performer);
      R3.add(group);
      room.fx=null;
      tail={group,start:G.t,scope:WorldManager.layer(),animate};
      tickTail();
    }
    function mount(identity,build){
      const {site}=room;
      const pos=StoryRoutes.position(site),layerY=CITYGAME.floorBaseY();
      const {x,z,subX,subZ}=pos;
      room.owner=owners.get(site)||{x:x*TILE,y:z*TILE};
      for(const n of EventNPCs.actors(room.owner))
        (n.kind==='guard'?room.guards:room.actors).push(n);
      room.state={...identity,level:site.targetLevel,baseY:layerY,mainX:x,mainZ:z,subX,subZ};
      if(!build||!R3.scene)return pos;
      const {parts,copyParts,...view}=build(room.state);
      Object.assign(room,view);
      equipment(site,'main',view.main||view.root,'counter',layerY,parts,StoryRoutes.mainReady(site));
      if(view.copier)equipment(site,'copier',view.copier,'copier',layerY,copyParts,StoryRoutes.copyReady(site));
      return pos;
    }
    function unmount(){
      StoryProps.dispose(room.root);
      if(room.owner!==owners.get(room.site))clearOwner(room.owner);
      room.site=room.root=room.fx=room.ring=room.owner=room.state=room.copier=room.main=null;
      room.actors=[];room.guards=[];room.key='';room.fxAt=-99;
    }
    function clear(){
      if(room.key===''&&!owners.size)return;
      unmount();
      for(const owner of owners.values())clearOwner(owner);
      owners.clear();
    }
    function sync(site,key){
      const level=G.inBuilding?.level;
      if(!site||level!==0&&level!==site.targetLevel||!StoryRoutes.canVisit(site)){
        if(room.key)unmount();
        return false;
      }
      const id=site.id+':'+level;
      if(room.key!==id){
        unmount();
        room.key=id;room.site=site;
        if(level===site.targetLevel)perform(key,CITYGAME.current().plan);
        else welcome(key,CITYGAME.current().plan);
      }
      return true;
    }
    clear();
    return room;
  }
  // 迎宾员位于入口与实际的上楼通道之间。
  function lobby(room,plan,{name,line,seed,site,look='worker',host}){
    const baseY=CITYGAME.floorBaseY();
    const {x:sx,y:sy}=plan.spawn;
    const {x:cx,y:cy}=(plan.elevator||plan.stairs).approach;
    const x=(sx+cx)*.5,y=(sy+cy)*.5;
    room.owner={x,y};
    if(plan.skyline){
      const staff=G.npcs.filter(n=>!n.dead&&!n.launched&&!n.burning&&n.state==='walk');
      host=staff.find(n=>n.skyGuide)||staff.find(n=>n.kind==='guard')||null;
      if(!host)UI3.toast(line,'info',4.4);
    }
    const guide=host===undefined?spawnUnified(room.owner,{indoor:true,baseKind:'commuter',look,name,
      ai:'pitchman',x,y,ang:Math.atan2(sy-y,sx-x),seed,idleLines:[line]}):host;
    if(guide){
      if(host)EventNPCs.speak(guide,line,4.4);
      else guide.bubble={txt:line,life:4.4,max:4.4};
      room.actors.push(guide);
    }
    room.state={...site,level:0,baseY,mainX:cx/TILE,mainZ:cy/TILE};
  }
  // 拖痕和鞋印可以让人滑倒，但一次喷射只有主落点直接推进任务。
  function goalDrop(p){
    if(!p.fromRat||p.trail||p.gone||p.expired||p.rail||p.floor!==G.floor)return false;
    return p.deckY==null || !!(p.onSupport&&G.inBuilding);
  }
  function hasPoopNear(x,z,radius){
    return G.poops.some(p=>goalDrop(p)&&Math.hypot(p.x/TILE-x,p.y/TILE-z)<=radius);
  }
  return {register,reset,update,prepareRoom,prompt,activeMarker,spawnUnified,spawnStreet,clearOwner,witness:npcWitness,
    disposeGroup:StoryProps.dispose,outdoor,indoor,lobby,equipment,equipmentIntact,equipmentInSight,
    breakEquipment,staffRoom,audience,goalDrop,hasPoopNear};
})();
