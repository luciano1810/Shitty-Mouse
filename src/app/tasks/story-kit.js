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
  // 章节现场首次接近时挂载。临时进楼只隐藏布景，结束章节或中断才撤掉原班演员。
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
      if(stage.view)stage.view.root.visible=outside;
      return outside;
    }
    return stage;
  }
  // 同一楼层只挂一次剧情。失去支撑时清理交互、模型和演员，不在其他楼层补造任务。
  function indoor(welcome,perform){
    const room={clear,sync,mount,finishBurst};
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
      const {site,key:scope}=room;
      const pos=StoryRoutes.position(site),layerY=CITYGAME.floorBaseY();
      const {x,z,subX,subZ}=pos;
      room.owner={x:x*TILE,y:z*TILE};
      room.state={...identity,level:site.targetLevel,baseY:layerY,mainX:x,mainZ:z,subX,subZ};
      if(!R3.scene)return pos;
      const {parts,copyParts,...view}=build(room.state);
      Object.assign(room,view);
      function place(group,pieces,name,type,ready){
        group.visible=ready;
        if(!ready)return;
        const wreckKey=StoryRoutes.equipmentKey(site,name);
        const asset=CITYPARTS.registerGroup(group,{type,scope,pieces,layerY,wreckKey});
        const wound=AssetDamage.wound(wreckKey);
        if(wound)CITYPARTS.deform(asset,wound.dent,1-wound.hp/DamageMaterial.strength(type),true);
      }
      place(view.main||view.root,parts,'main','counter',StoryRoutes.mainReady(site));
      if(view.copier)place(view.copier,copyParts,'copier','copier',StoryRoutes.copyReady(site));
      return pos;
    }
    function clear(){
      StoryProps.dispose(room.root);
      clearOwner(room.owner);
      room.site=room.root=room.fx=room.ring=room.owner=room.state=room.copier=room.main=null;
      room.actors=[];room.guards=[];room.key='';room.fxAt=-99;
    }
    function sync(site,key){
      const level=G.inBuilding?.level;
      if(!site||level!==0&&level!==site.targetLevel||!StoryRoutes.canVisit(site)){
        if(room.key)clear();
        return false;
      }
      const id=site.id+':'+level;
      if(room.key!==id){
        clear();
        room.key=id;room.site=site;
        if(level===site.targetLevel)perform(key);
        else welcome(key,CITYGAME.current().plan);
      }
      return true;
    }
    clear();
    return room;
  }
  // 迎宾员位于入口与实际的上楼通道之间。
  function lobby(room,plan,{name,line,seed,site,look='worker'}){
    const baseY=CITYGAME.floorBaseY();
    const {x:sx,y:sy}=plan.spawn;
    const {x:cx,y:cy}=(plan.elevator||plan.stairs).approach;
    const x=(sx+cx)*.5,y=(sy+cy)*.5;
    room.owner={x,y};
    const guide=spawnUnified(room.owner,{indoor:true,baseKind:'commuter',look,name,
      ai:'pitchman',x,y,ang:Math.atan2(sy-y,sx-x),seed,idleLines:[line]});
    if(guide){
      guide.bubble={txt:line,life:4.4,max:4.4};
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
  return {register,reset,update,prompt,activeMarker,spawnUnified,spawnStreet,clearOwner,
    disposeGroup:StoryProps.dispose,outdoor,indoor,lobby,goalDrop,hasPoopNear};
})();
