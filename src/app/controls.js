Tide.command=cmd=>{
  const [op,a,b,c,d,e,f,g]=cmd;
  switch(op){
    case 'rt_lighting':Tide.rtLighting=a;Tide.redraw=true;break;
    case 'stamp':Comedy.stamp();break;
    case 'resize':resizeViewport(a,b);break;
    case 'init':
      if(!G3.booted)Tide.resetRound();
      warmScene(false);
      break;
    case 'prewarm_pso':SceneSubmit.warmPipelines(true);break;
    case 'prewarm_clear':SceneSubmit.warmPipelines(false);break;
    case 'start_world':
    case 'start':
      if(!G3.booted)Tide.resetRound();
      if(!G3.started)startWorld(a,op==='start_world');
      break;
    case 'start_ai':
      CITYACT.prewarm(rat.x,rat.y,24);
      CityRooms.warm();
      warmScene(false);
      break;
    case 'hero':{
      if(G3.started)break;
      let reason='';
      if(!G3.booted&&HERO3.get(a)){rat.hero=a;HeroChoice.save(a);}
      else reason=ActorModels.selectHero(a);
      if(reason)UI3.toast(reason,'warn');else sfx.click();
      break;
    }
    case 'again':
      if(!G.over)return;
      if(a)returnToMenu();
      else{
        Tide.resetRound();
        Tide.beginRun(Tide.origin);
        warmScene(true);
        musicBank.start();
        Tide.playing=true;
        C3.resumeLook();
      }
      break;
    case 'task':Assignments.command(a);break;
    case 'task_pin':Casebook.mark(a);break;
    case 'story_pin':TideStory.pinQuest(a);break;
    case 'badge_task':Casebook.take(a);break;
    case 'clearScores':
      if(G.over){saveClaims([]);Tide.conclusion.result={rank:0,isBest:false,list:[]};}break;
    case 'pause':
      if(!G3.started||G.over)return;
      if(a){if(CITYUI.isOpen())CITYUI.close();G3.pauseGame(true);}
      else G3.pauseGame(false);
      break;
    case 'to_title':
      if(G3.started||G.over)returnToMenu();
      break;
    case 'blur':
      if(G3.started&&!G.over&&!G3.paused&&!CITYUI.isOpen())G3.pauseGame(true);
      else PlayInput.clear();
      break;
    case 'map':
      if(CITYUI.isOpen())CITYUI.close();else CITYUI.openMap();break;
    case 'bus_overlay':Tide.busOverlay=a;break;
    case 'waypoint':if(a==null)CITYUI.clearWaypoint();else CITYUI.setWaypoint(a,b,c,d,e);break;
    case 'choose':CITYUI.confirm(a);break;
    case 'follow':UI3.follow();break;
    case 'pad':PlayInput.controller(a,b,c,d,e,f);break;
    case 'pad_poop':PlayInput.padPoop(!!a);break;
    case 'pad_release':PlayInput.releaseController();break;
    case 'pad_center':
      if(G3.started&&!G3.paused&&!G.over&&!CITYUI.isOpen())C3.controllerCenter(rat.ang);
      break;
    case 'deckkey':TIDE_DECK.key(a);break;
    case 'switch':{
      const ride=TIDE_RUNAWAY.state();
      if(ride&&Number.isInteger(a)&&a>=0&&a<4&&!G3.paused&&!G.over&&!CITYUI.isOpen()){
        TIDE_RUNAWAY.choose(a-ride.chosen);
        TIDE_RUNAWAY.interact();
      }
      break;
    }
    case 'interact':Interactions.use();break;
    case 'rebel':Capture.rebel();break;
    case 'key':PlayInput.key(a,b,c);break;
    case 'reduced_motion':Tide.reducedMotion=!!a;break;
    case 'pointer':PlayInput.pointer(a,b,c,d,e,f,g);break;
    case 'wheel':
      if(G3.started&&!G3.paused&&!G.over&&!CITYUI.isOpen())C3.wheel(a);
      break;
    case 'clock':VisualSettings.setHour(a);Tide.redraw=true;break;
    case 'score_clock':AU.syncScore(a);break;
    case 'visual':VisualSettings.configure({[a]:b});Tide.redraw=true;break;
    case 'detail':
      Tide.fur=Math.max(0,Math.min(2,a|0));
      VisualSettings.display(b,c,d,e,f);
      Tide.redraw=true;break;
    case 'camera':C3.setSettings({[a]:b});Tide.redraw=true;break;
    case 'volume':
      if(a==='muted')AU.mute(b);else AU.setVol(a,b);
      Tide.settingsDirty=true;
      break;
    case 'photo':Tide.photo=a;break;
    case 'jolt':if(G3.started&&!G3.paused&&!G.over)TideDynamics.receive(a,b,c,d);break;
    case 'inspect':if(Tide.inspect)Tide.inspect(a,b,c,d,e);break;
    case 'weather':WX.set(a,{instant:true});Tide.redraw=true;break;
    case 'replace_buildings':{
      Tide.replacedBuildings=Array.isArray(a)?a.map(String):[];
      applyReplacements();
      Tide.redraw=true;
      break;
    }
    case 'editor_camera':editorCamera(a);break;
  }
};
