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
  function indoor(){
    const room={fxAt:-99,clear};
    function clear(){
      disposeGroup(room.root);
      clearOwner(room.owner);
      room.root=room.fx=room.ring=room.owner=room.state=null;
      room.actors=[];room.guards=[];room.key='';
    }
    clear();
    return room;
  }
  // The reception desk lies halfway between spawn and elevator. Its guide
  // belongs to this visit only. Story progress is owned by the chapter.
  function lobby(room,plan,{name,line,seed,site,look='worker'}){
    const baseY=CITYGAME.floorBaseY();
    const middleX=(plan.x0+plan.w*.5)*TILE,middleY=(plan.y0+plan.h*.5)*TILE;
    const sx=plan.spawn?.x??middleX,sy=plan.spawn?.y??middleY;
    const cx=plan.elevator?(plan.elevator.x+.5)*TILE:middleX;
    const cy=plan.elevator?(plan.elevator.y+1.8)*TILE:middleY;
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
  function pickCenter(plan){
    const {x0,y0,w,h,elevator}=plan;
    return {x:x0+w*(elevator?.x > x0+w*.5 ? .38 : .62),
      z:y0+h*(elevator?.y > y0+h*.5 ? .40 : .60)};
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
    disposeGroup,indoor,lobby,pickCenter,hasPoopNear,signPainter};
})();
