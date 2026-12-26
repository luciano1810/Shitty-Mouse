// views pour-soup=212 pour-sign=134
// views reception-hotel=218 reception-hotpot=218
// views strike-archive=282 strike-crab=282 strike-museum=282 strike-concert=282 strike-cryo=282 strike-hotel=282 strike-theatre=282 strike-hotpot=282
// views exhibitwalk-museum=306 exhibitwalk-archive=306 exhibitwalk-concert-night=306 exhibitwalk-crab=306 exhibitwalk-cryo=306 exhibitwalk-hotel=306 exhibitwalk-wetland=306 exhibitwalk-theatre=306 exhibitwalk-hotpot=306
{
  function mountSite(key){
    if(G.inBuilding)CITYGAME.leaveBuilding();
    const mirror=Chapter45MirrorMetro,port=Chapter78PortCape,stage=mirror.SITES[key]?mirror:port;
    const step=()=>StoryKit.update(1/60);
    const at=(x,z)=>Object.assign(rat,{inv:90,x:x*TILE,y:z*TILE,vx:0,vy:0});
    const go=site=>{
      if(!CITYGAME.enterBuilding(site.id,site.targetLevel))throw Error('unavailable '+site.id);
      step();
    };
    const use=()=>{
      const t=stage.offer();
      if(!t||!stage.use(t))throw Error('no interaction '+key+' '+stage.activeStage);
      step();
    };
    const leave=()=>{CITYGAME.leaveBuilding();step();};
    mirror.reset();port.reset();TideStory.reset();
    Object.assign(TideStory.state,{chapter:stage===mirror?4:7,ch3AdFlipped:true,revealed:stage===port});
    step();
    const site=mirror.SITES[key]||port.port[key]||port.cape[key];
    if(site&&(mirror.SITES[key]||port.port[key]))go(site);
    else{
      for(const prev of [port.port.crab,port.port.cryo]){
        if(port.activeStage!==1)break;
        go(prev);
        const marker=port.activeMarker();
        if(marker){at(marker.x,marker.z);use();}
        leave();
      }
      const {x,z}=port.wetlandSite;
      CITYGAME.goto(x,z);at(x,z+1.34);step();
      if(key!=='wetland'){
        use();go(site);
      }
    }
    const get=()=>R3.scene.getObjectByName('story:exhibit:'+key);
    const mesh=get();
    if(!mesh)throw Error('not built '+key);
    mesh.updateWorldMatrix(true,true);
    const p=(x,y,z)=>mesh.localToWorld(new THREE.Vector3(x,y,z)).toArray();
    const [x,y,z]=p(0,0,0);
    at(x+.58,z+1.35);
    return {get,go,leave,step,at,p,stage,site,mesh,use,x,y,z};
  }
  routes.pour=k=>{
    const sign=k==='sign',s=mountSite(sign?'hotel':'hotpot'),{mesh,p}=s;
    const leader=G.npcs.find(n=>n.name==='港务总裁');
    let clear=0;
    drive=()=>{
      if(sign){
        if(frames<82)look(p(.674,1.804,2.837),p(0,1.37,-.28),72);
        else look(p(-.677,1.589,1.247),p(.04,1.244,-.3),76);
        const board=mesh.parent.getObjectByName('story:board-stand');
        if(board&&leader&&leader.y/TILE-s.z>-1.84)clear++;
        if(frames===98)s.use();
      }else{
        look(p(1.84,2.31,-1.301),p(0,.881,.181),76);
        if(frames<42)look(p(.884,2.199,.984),p(0,1.056,0),68);
        if(frames===41)s.use();
      }
    };
    report=()=>{
      note('pour',{clear,soup:mesh.joints.broth?.position.toArray()});
      check(sign?clear>60:mesh.joints.broth.position.y<.05,'obstruction or stuck soup');
    };
  };
  routes.reception=key=>{
    const {x,y,z,p,use,stage}=mountSite(key),hotel=key==='hotel';
    const guests=G.npcs.filter(n=>n.eventNpc&&/签约代表|港务总裁|生态局局长|潮湾保险副总|直播记者/.test(n.name));
    const line={x:x*TILE,y:z*TILE};
    const set=new Set(),at=new THREE.Vector3();
    let low=100,near=0,n=0,most=0,rest=false;
    const table=hotel?
      [[-.79,1.013,.015,.216,.049,.196],[0,1,.007,.567,.045,.36],[.75,1.112,0,.138,.182,.14]]:
      [[0,1.105,0,.655,.138,.59],...[-1,1].map(s=>[s*.986,1.059,.128,.274,.108,.215])];
    drive=()=>{
      if(frames===52){
        for(const d of [-1,1])for(const step of [0,1,2]){
          const v=EventNPCs.spawn(line,{indoor:true,name:'旁听'+d+step,baseKind:'walker',look:step?'reporter':'shopper',
            ai:'photographer',x:(x+d*1.932)*TILE,y:(z-.622+step*.672)*TILE,ang:d<0?0:Math.PI,seed:5704+step+d*13});
          if(v)guests.push(v);
        }
      }
      if(frames===145)use();
      if(frames<27)look(p(.397,2.577,1.731),p(0,1,0),77);
      else if(frames<53)look(p(1.657,1.343,.904),p(0,1.083,-.127),78);
      else if(frames<98)look(p(.141,2.594,2.681),p(0,1.078,0),83);
      else if(frames<144)look(p(-.947,1.774,.799),p(.148,1.047,-.043),83);
      else look(p(2.039,2.418,-.474),p(0,.941,.235),77);
    };
    post=()=>{
      let count=0;
      if(frames<145)for(const g of guests){
        const model=ActorModels.tracked.npcs.get(g);
        if(!model?.group.visible||!model.joints?.leftElbow)continue;
        count++;set.add(g.name);
        for(const e of [model.joints.leftElbow,model.joints.rightElbow]){
          at.set(0,-.30,.07).applyMatrix4(e.matrixWorld);n++;
          for(const [a,b,c,w,h,d] of table){
            const gap=Math.hypot(Math.max(0,Math.abs(at.x-x-a)-w),Math.max(0,Math.abs(at.y-y-b)-h),Math.max(0,Math.abs(at.z-z-c)-d));
            low=Math.min(low,gap);
            if(gap<.037)near++;
          }
        }
      }
      most=Math.max(most,count);
    };
    report=()=>{
      note('seating',{guests:guests.length,names:Array.from(set),most,hands:n,low,near});
      check(most>6&&n>500&&!near&&stage[key+'Done'],'palm and dish intersection');
      EventNPCs.clear(line);
    };
  };
  // Jolt pieces for a direct impact, before using the story option.
  routes.strike=key=>{
    AssetDamage.reset();
    const {get,site,mesh,stage,go,leave,at,p,x,y,z}=mountSite(key);
    const parent=mesh.parent,obj=CITYPARTS.dynamicSolids().find(o=>o.group===parent);
    if(!obj)throw Error('missing direct target '+key);
    const wide=()=>look(p(.706,2.46,2.91),p(0,.75,-.04),68);
    wide();
    let before,down=false;
    drive=()=>{
      if(frames===56){
        before=CITYPARTS.extractShards(obj,5).map(row=>row.slice(8));
        note('impact',before);
        check(CITYDAMAGE.damage(obj,10000,false,true)&&!parent.visible&&obj.broken,'missed stage');
        down=true;
      }else if(frames===65)look(p(1.038,2.646,1.973),p(0,.372,0),78);
      else if(frames===258){
        leave();go(site);at(x+.79,z+1.37);wide();
      }
    };
    report=()=>{
      const prop=get();
      note('lost',{key,down,exists:!!prop,offer:stage.offer()?.kind,broken:AssetDamage.destroyed(obj.wreckKey)});
      check(down&&!prop?.parent.visible&&AssetDamage.destroyed(obj.wreckKey),'direct destruction restored');
      check(!stage.offer(),'lost stage is still active');
    };
  };
  routes.exhibitwalk=key=>{
    const a=mountSite(key),{get,mesh,stage,site,go,leave,step,at,p,x,y,z}=a;
    const obj=CITYPARTS.dynamicSolids().find(o=>o.group===mesh.parent),fx=mesh.parent.children.find(o=>o.performer===mesh);
    const sign=mesh.parent.getObjectByName('story:board-stand');
    const contacts=obj?.contacts?.length;
    const put=(e,c,v)=>look(p(...e),p(...c),v);
    const views={
      museum:[[1.48,1.71,2.313],[.244,1.397,-.505],62],
      archive:[[.646,1.37,1.557],[0,1.098,-.32],50],
      concert:[[.48,1.923,.965],[-.105,1.184,-.69],53],
      crab:[[1.552,1.467,1.777],[.302,1.226,0],53],
      cryo:[[.69,1.017,1.975],[.113,1.211,.54],47],
      hotel:[[.318,1.887,1.474],[0,1.047,0],51],
      theatre:[[.28,2.289,1.456],[0,1.236,0],51],
      hotpot:[[.629,2.187,1.284],[0,1.113,0],58],
      wetland:[[-.87,.795,.307],[.008,.71,1.101],58]
    };
    const outside=key==='wetland',last=key==='hotpot';
    const signature=m=>Object.fromEntries(Object.entries(m?.joints||{}).map(([name,v])=>[name,[...v.position.toArray(),...v.rotation.toArray().slice(0,3),+v.visible].map(k=>+k.toFixed(3))]));
    const base=signature(mesh);
    let elapsed=0,after,returned,retired,reset,air=false;
    const wide=()=>{
      if(key==='cryo')return put([.41,1.33,2.55],[0,.97,.09],65);
      if(key==='concert')return put([.518,1.664,2.85],[.033,1.122,-.23],59);
      if(key==='wetland')return put([-1.404,1.629,-.199],[.17,.81,1.104],72);
      put([.5,2.44,3.222],[0,1.04,.03],66);
    };
    const ground=()=>{
      if(key==='cryo')return put([-.234,.624,2.384],[0,1.031,.312],66);
      if(outside)return put([1.198,2.701,1.197],[.04,.255,.63],65);
      if(last)return put([1.986,2.498,-.845],[.013,.74,.152],73);
      put([1,2.599,2.261],[0,.473,.423],74);
    };
    const begin=G.t;
    note('mount',{key,x,y,z,contacts,n:mesh.children.length,sign:!!sign,offer:stage.offer()?.kind});
    drive=()=>{
      if(frames<19)put(...views[key]);
      else if(frames<38)put([.728,.338,2.533],[.185,1.157,-.119],66);
      else if(frames<103)wide();
      else if(frames<252)ground();
      else wide();
      if(frames===59){
        if(outside)CX.blast((x-1.938)*TILE,(z+1.673)*TILE,0,{R:2.47*TILE,power:.43,ignite:false});
        else a.use();
        elapsed=G.t;
      }
      if(frames>60&&frames<235&&(outside?mesh.joints.tripod0.rotation.x<-.919:fx.visible))air=true;
      if(frames===242)after=signature(mesh);
      if(frames===248&&outside){at(x+.782,z+1.24);a.use();}
      if(frames===250){
        note('performance',{duration:G.t-elapsed,age:G.t-begin,play:air,end:after});
        if(site){
          leave();retired=!get();go(site);at(x+.87,z+1.4);
        }else{
          go(Chapter78PortCape.cape.theatre);
          retired=!get()?.parent?.visible;
          leave();CITYGAME.goto(x,z);at(x+.71,z+1.32);step();
        }
      }
      if(frames===270){
        returned=signature(get());
        check(!stage.offer(),'repeated reward');
        check(stage[key+'Done'],'missing story completion');
      }
      if(frames===282){
        const b=mountSite(key);
        reset=signature(b.mesh);
        check(b.mesh!==mesh&&!!stage.offer(),'unavailable after reset');
      }
    };
    report=()=>{
      note('revisit',{returned,reset:JSON.stringify(reset)===JSON.stringify(base),retired,air});
      check(retired&&air,'stage not cleared or effect missing');
      check(JSON.stringify(base)===JSON.stringify(reset),'wrong reset pose');
      check(last?!Object.keys(returned).length:JSON.stringify(after)===JSON.stringify(returned),'lost pose on reentry');
      if(fx)check(!fx.parent||!fx.parent.parent||!fx.visible,'lingering FX');
    };
  };
}
