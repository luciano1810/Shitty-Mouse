// Stage registration order is the simulation and offer order. Tutorial text
// has a separate priority: the press conference follows the museum, not vice versa.
const StoryKit = (()=>{
  'use strict';
  const stages=[], prompts=[], markers=[];
  let starting=true;

  function register(stage,{kinds,priority,marker=true}){
    Interactions.register(kinds,{scan:()=>TideStory.state.interrupted?null:stage.offer(),
      use:stage.use,priority:10,force:true});
    stages.push(stage);
    prompts.push({stage,priority});
    prompts.sort((a,b)=>a.priority-b.priority);
    if(marker)markers.push(stage);
  }
  function reset(){
    TideStory.reset();starting=true;
    for(const stage of stages)stage.reset();
  }
  function update(dt){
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
  function disposeGroup(group){
    if(!group)return;
    group.traverse(child=>CITYPARTS.unregisterGroup(child));
    RIG.disposeModel(group);
  }
  // 同一楼层只挂一次剧情。失去支撑时清理交互、模型和演员，不在其他楼层补造任务。
  function indoor(welcome,perform){
    const room={fxAt:-99,clear,sync};
    function clear(){
      disposeGroup(room.root);
      clearOwner(room.owner);
      room.root=room.fx=room.ring=room.owner=room.state=room.copier=room.main=null;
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
        room.key=id;
        if(level===site.targetLevel)perform(key,StoryRoutes.position(site),level);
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
  function hasPoopNear(x,z,radius){
    return G.poops.some(p=>p&&!p.gone&&p.fromRat&&Math.hypot(p.x/TILE-x,p.y/TILE-z)<=radius);
  }
  function signPainter({stripe=16,header=64,title=84,caption=46,ink='#fff9eb',accent='#ffd858',baseline=418}={}){
    return (bg,topBg,topTxt,mainTxt,subTxt)=>{
      const cv=inkCanvas(1024,512);
      const ctx=cv.getContext('2d');
      ctx.fillStyle=bg;ctx.fillRect(0,0,1024,512);
      ctx.fillStyle=topBg;ctx.fillRect(0,0,1024,148);
      ctx.fillStyle='#ffcb38';ctx.fillRect(0,148,1024,stripe);
      ctx.fillStyle='#ffffff';ctx.font='900 '+header+'px sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(topTxt,512,76);
      ctx.fillStyle=ink;ctx.font='900 '+title+'px sans-serif';ctx.fillText(mainTxt,512,286);
      ctx.fillStyle=accent;ctx.font='800 '+caption+'px sans-serif';ctx.fillText(subTxt,512,baseline);
      const tex=new THREE.CanvasTexture(cv);
      tex.encoding=THREE.sRGBEncoding;tex.generateMipmaps=true;tex._releaseCanvas=true;
      return new THREE.MeshBasicMaterial({map:tex});
    };
  }
  return {register,reset,update,prompt,activeMarker,spawnUnified,spawnStreet,clearOwner,
    disposeGroup,indoor,lobby,hasPoopNear,signPainter};
})();
