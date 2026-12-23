// A single local session. All wall-clock, input and persistence enter through
// this boundary. Simulation time remains clamped exactly as in the 3D edition.
Tide.playing=false;
Tide.photo=-1;
Tide.damageSerial=1;
Tide.envTimings=[];
Tide.submitTimings=[0,0,0];
Tide.lastSnapMs=0;
Tide.prof={sum:{},max:{},n:0,reset(){this.sum={};this.max={};this.n=0;},
  add(k,ms){this.sum[k]=(this.sum[k]||0)+ms;if(ms>(this.max[k]||0))this.max[k]=ms;},
  report(){const out={};for(const k in this.sum)out[k]=[+(this.sum[k]/Math.max(1,this.n)).toFixed(2),+(this.max[k]||0).toFixed(1)];return out;}
};
// A neighbourhood-scale plan, aligned with the rail axes and entrance plazas.
function bayLandmark(b,path){
  return {id:b.id,name:b.name,center:[618,219],width:51,
    north:[b.entrance.x+.5,b.entrance.y+.5],south:[newBayTree.x,239.5],
    parking:path(newBayRoads.routes['bay-park'])};
}
function tideMap(){
  const c=CITY3D,round=n=>Math.round(n*100)/100;
  function path(points){return points.map(p=>[round(p.x??p[0]),round(p.z??p.y??p[1])]);}
  const footprints=c.allBuildings.filter(b=>!b.airport&&!b.marina&&!b.newBay).map(b=>[b.x0,b.y0,b.w??b.x1-b.x0+1,b.d??b.y1-b.y0+1,
    b.complex?3:b.landmark?2:b.infill?0:1,b.name,b.entrance?.x+.5,b.entrance?.y+.5,b.id,b.kind,
    (b.district==='commercial'&&b.infill||b.fringe&&b.marketShop)?b.entrance?.dir:null]);
  // The same plots are used by the map, the stall inventory and the 3D
  // scene. Do not paint the whole block just because its centre is empty.
  const plots=[],marketGates=[];
  const roofs=new Set(['market','nightmarket','tempmarket','fishmarket']);
  const games=new Set(['tennis','basketball','skate','playground']);
  for(const f of c.fillers){
    if(f.under||f.over||f.painted<.85*f.area||Math.min(f.w,f.h)<3||STREET_SPACE.reservedLot(f))continue;
    const town=f.district==='commercial',kind=f.kind;
    if(f.area<(town?20:64)&&!f.marketCourt)continue;
    let type=roofs.has(kind)?1:kind==='pool'||kind==='fountain'?2:games.has(kind)?3:
      f.theme==='grass'||kind==='communitygarden'?4:kind==='plaza'||kind==='courtyard'?5:
      kind==='parking'||kind==='busterminal'?6:0;
    if(!type)continue;
    plots.push([f.x0,f.y0,f.w,f.h,type]);
    if(f.marketEntry&&type===1)marketGates.push([f.x0,f.y0,f.w,f.h,...f.marketEntry,f.label]);
  }
  const base=MAP[0]?.objs||[];
  for(const q of base)if(q.kind==='wall')footprints.push([q.x,q.y,q.w||1,q.h||1,0,'',null,null,'','wall']);
  const oldGrid=MAP[0]?.grid||[];
  // One name and entrance per interchange. Each distinct platform location
  // remains selectable, including the combined R/G deck over the B tunnel.
  const services=new Map();
  for(const line of c.railways)for(const s of line.stations)services.set(s.id,line.id);
  // Follow the same curved station edges as BAYRAIL, including both end walls.
  const {half,wall}=c.railSection;
  const sites=h=>c.railStops.filter(s=>s.hubId===h.id).map(s=>{
    const line=c.railways.find(l=>l.id===s.lineId),outline=[];
    for(const side of [-1,1]){
      for(let u=-half;u<=half;u++)outline.push(line.at(s.s-side*u,side*wall));
    }
    return [s.x,s.z,s.platforms.map(id=>services.get(id)),path(outline)];
  });
  // The mall and station share one footprint. Only the ring-road door and
  // the pier exit are exterior destinations. The join at y0 is indoors.
  const m=c.site.marina,quay=c.site.ports[0];
  const shaft=m.trackWorld;
  const core=(lo,hi)=>path([shaft(-1.5,lo),shaft(1.5,lo),shaft(1.5,hi),shaft(-1.5,hi)]);
  const gate=(m.gardenGate[0]+m.gardenGate[1])*.5;
  const landing=shaft(4,0),pierLeft=quay.x-quay.half,pierRight=quay.x+quay.half;
  const marina={id:m.id,name:m.name,axis:m.axis,north:m.streetZ,streetX:m.streetX,seam:m.y0,south:m.y0+m.d,
    base:path(m.outline),wing:path(m.wing),office:path(m.contour(3).map(([x,z])=>[x+m.x0,z+m.y0])),
    transit:path(m.transitHull),ribs:m.roofLine.slice(1,-1).map(([a])=>
      path([shaft(a,-m.eave(a)+.45),shaft(a,m.eave(a)-.45)])),
    garden:path(m.garden),gardenNorth:Math.min(...m.garden.map(v=>v[1])),gardenGate:m.gardenGate,
    gardenStops:m.gardenStops,gardenGuide:[[m.axis,m.y0+14.5],[m.axis,m.y0+2.5],[gate,m.y0+2.5],[gate,m.y0]],
    pier:[[pierLeft,quay.land],[pierRight,quay.land],[pierRight,quay.z],[pierLeft,quay.z]],
    shaft:m.shaft,lift:core(-1.38,1.38),stairs:core(2.99,8.19),liftFront:landing,
    gates:[[m.streetX,m.streetZ,'street'],[m.axis,m.y0+m.d,'pier']],
    spine:[[m.streetX,m.streetZ],[m.streetX,landing[1]],landing,[m.axis,m.y0+m.d],
      [quay.x,quay.land+5],[quay.x,quay.z-1.7]],
    walks:[[[m.streetX,598],[m.streetX,m.streetZ]],
      [[1248,610],[1248,679.5],[1331,679.5],[1331,632.8],[1318,632.8],[1318,610]]]};
  return JSON.stringify({cols:c.COLS,rows:c.ROWS,plots,marketGates,marina,newBay:bayLandmark(c.getBuilding('xinwancheng'),path),screen:TideBoard.site(),
    // 全图只标三块主要陆地，放大后再读下方的行政区名。
    mapLabels:[['mainland',244,183],['sail',618,185],['cape',312,501]].map(([id,u,v])=>
      [c.site.x(u),c.site.z(v),c.landforms.find(land=>land.id===id).name]),
    bayLabel:c.site.quay(775,750),
    isles:TIDE_ISLES.map(),
    airport:{...c.site.runway,building:{...c.site.terminal,gates:TIDE_T1.gates.map(g=>[g.x,g.axis]),
      cargo:TIDE_T1.apronRoute(),feeds:TIDE_T1.feeds,ramp:TIDE_T1.ramp}},
    coast:c.landforms.map(l=>path(l.outline||l.points)),lakes:c.lagoons.map(l=>path(l.points)),
    shorePaths:c.shoreRoutes.map(r=>[r.w,path(r.points)]),
    piers:c.piers.map(p=>[p.x0,p.y0,p.x1+1-p.x0,p.y1+1-p.y0,p.name]),
    lights:c.beacons.map(b=>[b.x,b.z,b.name,b.color,b.id==='cape-light'?-3:3]),
    pursuitAreas:PursuitRegions.mapAreas(),
    districts:c.districts.map(d=>[d.labelX??(d.x0+d.x1)/2,d.labelY??(d.y0+d.y1)/2,d.name,d.kind]),
    road:(c.drivingRoads||c.roads).concat(c.fringe.roads).filter(r=>!r.elevated&&r.id!=='bay-park'&&r.points?.length>1).map(r=>[r.width,r.class||r.kind,path(r.points),r.name]),
    deck:c.highways.map(r=>[r.width,r.kind,path(r.points),r.name]),
    junctions:c.interchanges.map(t=>[t.x,t.z,t.name,t.number]),buildings:footprints,
    old:oldGrid.slice(0,94).map(r=>Array.from(r).slice(0,99).map(k=>k==='#'?'#':k==='='?'=':'.').join('')),
    lines:c.railways.map(l=>({id:l.id,name:l.name,color:l.color,code:l.code,
      stops:l.stations.map(s=>s.name),path:path(l.points.filter(p=>p.s>=l.stations[0].s&&p.s<=l.stations.at(-1).s)),
      tunnel:l.underground?1:l.portal?(l.portal-l.stations[0].s)/(l.stations.at(-1).s-l.stations[0].s):0})),
    stations:c.stations.map(h=>[h.x,h.z,h.name,h.lines,
      h.id==='marina'?m.streetX:h.entrance.x+.5,h.id==='marina'?m.streetZ-.5:h.entrance.y+.5,sites(h)])});
}
function tidePortrait(index){
  const hero=HERO3.roster[index];
  const [size,y,z,yaw,pitch]=[[.42,.111,-.087,.88,.212],[.58,.231,.05,.91,.145],[.246,.086,.013,.78,.189]][index];
  const scene=new THREE.Scene(),aspect=496/244,cam=new THREE.OrthographicCamera(-size*aspect/2,size*aspect/2,size/2,-size/2,.02,8);
  const model=A3.createPlayer(hero.id);
  scene.add(model.group);model.preview('idle');model.update({},0);
  model.group.traverse(o=>{if(o.material?.transparent&&o.name!=='coat:guard-hairs')o.visible=false;});
  cam.position.set(-2*Math.sin(yaw),y+2*Math.tan(pitch),z+2*Math.cos(yaw));
  cam.lookAt(0,y,z);cam.updateProjectionMatrix();
  Tide.submit(scene,cam,null,null,null,null);
  Object.assign(Tide.lighting,{portrait:index,ortho:size,light:1.9,dir:[-3,5,4],
    day:1,night:0,lamps:0,room:0,cloud:0,wet:0,flash:0});
  Tide.lastPhoto=model;
}
function tideOptions(){
  return {visual:DAY3.config,clock:DAY3.hour,phase:DAY3.phase(),camera:C3.getSettings(),
    heroes:HERO3.roster.map(h=>[h.id,h.name,h.trait]),audio:{...Object.fromEntries(soundNames.map(k=>[k,AU.vol(k)])),muted:AU.muted}};
}
function tideSnapshot(presentMap=true){
  const p=G.pursuit,playing=G3.started,paused=G3.paused,catcher=G3.catchState();
  const result={mode:G.over?'over':!playing?'title':paused?'pause':'play',time:G.t,hero:G3.hero,
    booted:G3.booted,note:UI3.note(),locked:!!document.pointerLockElement,
    scale:DAY3.scale,quality:DAY3.level,clock:DAY3.clock(),phase:DAY3.phase(),weather:G.weather?.type||'clear',
    fps:Tide.fps??0,damageSerial:Tide.damageSerial};
  if(!playing||paused||Tide.settingsDirty){result.settings=tideOptions();Tide.settingsDirty=false;}
  if(!playing||paused||G.over)result.book=Casebook.snapshot();
  if(G.over)result.result=Tide.conclusion;
  if(Tide.lighting){
    result.env=Tide.lighting;Tide.lighting=null;
    if(playing){
      result.env.cascade=TIDE_DISTRICT.fx();
      result.env.screen=TideBoard.frame();
      result.env.broadcast={story:TideChannel.now(),clock:DAY3.clock()};
    }
  }
  result.physicsSerial=TideDynamics.stats().serial;
  if(Tide.changed){result.prefs=Tide.prefs;Tide.changed=false;}
  if(p&&playing){
    const ui=CITYUI.state();
    ui.emptyStands=TIDE_STRUCTURE.emptyStands();
    ui.missingBridges=TIDE_STRUCTURE.missingBridges();
    if(presentMap&&Tide.roomSerial!==ui.dirty){ui.room=CITYUI.room();Tide.roomSerial=ui.dirty;}
    if(presentMap&&Tide.sentDamage!==Tide.damageSerial){
      ui.ruins=CITY3D.allBuildings.filter(b=>CITYBREACH.ruined(b.id)).map(b=>b.id);
      Tide.sentDamage=Tide.damageSerial;
    }
    ui.down=CITY3D.railways.filter(l=>BAYTRACK.fault(l)).map(l=>l.id);
    if(Tide.strictVerify)ui.ferry=TIDE_FERRY.status();
    ui.challenge=TIDE_DISTRICT.status();
    if(ui.map)ui.hotspots=PursuitRegions.hotspots(p);
    result.city=ui;
    if(!G.over&&!paused)result.physics=TideDynamics.snapshot();
    const info=el('pursuitNotice'),notice=info.hidden?null:[info.firstElementChild.textContent,info.lastElementChild.textContent];
    const item=G.news.at(-1), urgent=G.killfeed?.at(-1);
    const news=item&&G.t-item.t<9.5?[item.text,item.sub,item.kind,item.topic||'',G.t-item.t,!!(item.follow&&(!item.canFollow||item.canFollow()))]:null;
    const rail=Tide.railState();
    const charge=rat.charging?poopChargeInfo():null;
    const spare=charge&&rat.hero==='hamster'&&charge.remaining<CFG.gutEmpty?rat.pouch||0:0;
    if(paused)result.progress={recent:p.recent,pursuer:PURSUIT.label(p.tier)};
    const recentFeed=p.recent.filter(r=>r.at!=null&&G.t-r.at<4.2).slice(0,2)
      .map(r=>({amount:r.amount,label:r.label,count:r.count||1,age:+(G.t-r.at).toFixed(3),big:!!r.big,chain:r.chain||1}));
    const threats=[];
    if(!G.inHole&&!G.inPipe&&!G.over&&!paused&&!catcher&&!(typeof TideSewer!=='undefined'&&TideSewer.active())){
      const rx=rat.x/TILE,rz=rat.y/TILE;
      const pushThreat=(x,z,kind,urg)=>{
        if(!Number.isFinite(x+z)||urg<=.05)return;
        threats.push([+x.toFixed(2),+z.toFixed(2),kind,+Math.min(1,urg).toFixed(2)]);
      };
      for(const c of G.cats||[]){
        if(!c||c.dead||c.floor!==G.floor||c.slideT>0||c.stun>0||c.state!=='chase')continue;
        const d=Math.hypot(c.x/TILE-rx,c.y/TILE-rz);
        if(d>1.1&&d<14)pushThreat(c.x/TILE,c.y/TILE,'cat',1-d/14);
      }
      if(p.map===MAP[G.floor]){
        for(const u of p.units||[]){
          if(!u||u.dead||u.slipT>0)continue;
          const d=Math.hypot(u.x/TILE-rx,u.y/TILE-rz);
          const maxD=u.role==='tank'?24:15;
          if(d>1.2&&d<maxD){
            const windup=u.attack?.phase==='windup'?.35:0;
            pushThreat(u.x/TILE,u.y/TILE,u.role==='tank'?'tank':'unit',Math.min(1,1-d/maxD+windup));
          }
        }
      }
      for(const o of G.owners||[]){
        if(!o||o.dead||o.floor!==G.floor||o.state!=='chase')continue;
        const d=Math.hypot(o.x/TILE-rx,o.y/TILE-rz);
        if(d>1.1&&d<12)pushThreat(o.x/TILE,o.y/TILE,'npc',1-d/12);
      }
      for(const n of G.npcs||[]){
        if(!n||n.dead||n.floor!==G.floor||n.state!=='rage')continue;
        const d=Math.hypot(n.x/TILE-rx,n.y/TILE-rz);
        if(d>1.1&&d<10)pushThreat(n.x/TILE,n.y/TILE,'npc',(1-d/10)*.85);
      }
      if(!G.inBuilding&&G.floor===0){
        for(const c of G.cars||[]){
          if(!c||c.crashed||!(c.speed>4.2*TILE))continue;
          const cx=c.x/TILE,cz=c.y/TILE,dx=rx-cx,dz=rz-cz,d=Math.hypot(dx,dz);
          if(d<2||d>14)continue;
          const dv=typeof DIRV!=='undefined'&&DIRV[c.dir]?DIRV[c.dir]:null;
          if(dv&&(dx*dv[0]+dz*dv[1])/d<.45)continue;
          pushThreat(cx,cz,'car',(1-d/14)*.9);
        }
      }
      threats.sort((a,b)=>b[3]-a[3]);
      if(threats.length>4)threats.length=4;
    }
    let storyMarker=null;
    if(typeof TideStory!=='undefined'&&TideStory.activeMarker&&typeof rat!=='undefined'&&!G.inPipe&&!G.over&&!catcher&&!(typeof TideSewer!=='undefined'&&TideSewer.active())){
      const m=TideStory.activeMarker();
      if(m&&Number.isFinite(m.x+m.z)){
        const dist=Math.hypot(m.x-rat.x/TILE,m.z-rat.y/TILE);
        const maxD=G.inBuilding?999:(m.maxDist||45);
        if(dist<=maxD){
          const alpha=G.inBuilding?1:Math.max(0,Math.min(1,(maxD-dist)/6));
          if(alpha>0.04){
            const gy=G.inBuilding?(typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():0):(typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(m.x*TILE,m.z*TILE)||0):0);
            const wy=gy+(m.y||1.8);
            let sx=null,sy=null,behind=false;
            const cam=typeof C3!=='undefined'?C3.camera:null;
            if(cam&&typeof THREE!=='undefined'&&typeof innerWidth!=='undefined'){
              const v=new THREE.Vector3(m.x,wy,m.z).applyMatrix4(cam.matrixWorldInverse);
              behind=v.z>-0.15;
              if(behind){
                const len=Math.hypot(v.x,-v.y);
                const dx=len>0.001?v.x/len:0,dy=len>0.001?(-v.y)/len:1;
                sx=+(innerWidth*.5+dx*2400).toFixed(1);
                sy=+(innerHeight*.5+dy*2400).toFixed(1);
              }else{
                v.applyMatrix4(cam.projectionMatrix);
                sx=+((1+v.x)*innerWidth*.5).toFixed(1);
                sy=+((1-v.y)*innerHeight*.5).toFixed(1);
              }
            }
            storyMarker={x:+m.x.toFixed(2),z:+m.z.toFixed(2),label:m.label||'目标',dist:Math.max(1,Math.round(dist)),alpha:+alpha.toFixed(2),pinned:!!m.pinned,destroy:!!m.destroy,sx,sy,behind};
          }
        }
      }
    }
    const speechBubbles=[];
    if(typeof C3!=='undefined'&&C3.camera&&typeof THREE!=='undefined'&&typeof innerWidth!=='undefined'&&!G.over&&!G.inPipe&&!catcher&&!(typeof TideSewer!=='undefined'&&TideSewer.active())){
      const cam=C3.camera;
      const cx=cam.position.x,cz=cam.position.z;
      const baseFloorY=G.inBuilding?(typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():0):(G.floor&&typeof FLOOR1_Y!=='undefined'?FLOOR1_Y:0);
      const speakers=[];
      if(Array.isArray(G.npcs))for(const n of G.npcs)speakers.push(n);
      if(Array.isArray(G.owners))for(const o of G.owners)speakers.push(o);
      if(typeof BAYRAIL!=='undefined'&&BAYRAIL.active&&BAYRAIL.active()&&Array.isArray(BAYRAIL.riders?.())){
        for(const r of BAYRAIL.riders())speakers.push(r);
      }
      for(let i=0;i<speakers.length;i++){
        const n=speakers[i];
        if(!n||n.dead||!n.bubble||n._vanBubbleSuppressed||n.state==='dead'||(n.rail&&!n.railCanSee))continue;
        if(typeof n.floor==='number'&&n.floor!==G.floor)continue;
        const life=Number(n.bubble.life);
        const txt=String(n.bubble.txt||n.bubble.text||'').trim();
        if(!Number.isFinite(life)||life<=0.02||!txt)continue;
        if(!Number.isFinite(n.x)||!Number.isFinite(n.y))continue;
        const wx=n.x/TILE,wz=n.y/TILE;
        const dist=Math.hypot(wx-cx,wz-cz);
        const maxR=n._megaphone?46:26;
        if(!Number.isFinite(dist)||dist>maxR)continue;
        if(!n._megaphone&&dist>9&&typeof rat!=='undefined'&&typeof lineOfSight==='function'&&!lineOfSight(rat.x,rat.y,n.x,n.y))continue;
        const gy=n.deckY!=null?n.deckY:(G.inBuilding||G.floor?baseFloorY:(typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(n.x,n.y)||0):0));
        const sc=(n.look&&n.look.scale)||1;
        const wy=gy+1.88*sc-(n.seatMix||0)*0.34+0.18;
        if(!Number.isFinite(wy))continue;
        const v=new THREE.Vector3(wx,wy,wz).applyMatrix4(cam.matrixWorldInverse);
        if(!Number.isFinite(v.z)||v.z>-0.25)continue;
        v.applyMatrix4(cam.projectionMatrix);
        if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||Math.abs(v.x)>1.08||Math.abs(v.y)>1.08)continue;
        const sx=+((1+v.x)*innerWidth*.5).toFixed(1);
        const sy=+((1-v.y)*innerHeight*.5).toFixed(1);
        const alpha=Math.min(1,life/0.38)*Math.max(0,Math.min(1,(maxR-dist)/6));
        if(!Number.isFinite(sx)||!Number.isFinite(sy)||!Number.isFinite(alpha)||alpha<=0.04)continue;
        speechBubbles.push({txt,sx,sy,dist:+dist.toFixed(1),alpha:+alpha.toFixed(2),loud:!!n._megaphone});
      }
      // 宣传车自身大喇叭直出电影免费看广播气泡（最高优先级，绝不被周围路人气泡挤掉！）
      if(typeof Chapter2Arcade!=='undefined'&&Chapter2Arcade.vanBubble){
        const vb=Chapter2Arcade.vanBubble();
        if(vb&&Number.isFinite(vb.x)&&Number.isFinite(vb.y)&&Number.isFinite(vb.z)){
          const dist=Math.hypot(vb.x-cx,vb.z-cz);
          const maxR=vb.maxR||52;
          if(Number.isFinite(dist)&&dist<=maxR){
            const v=new THREE.Vector3(vb.x,vb.y,vb.z).applyMatrix4(cam.matrixWorldInverse);
            if(Number.isFinite(v.z)&&v.z<-0.25){
              v.applyMatrix4(cam.projectionMatrix);
              if(Number.isFinite(v.x)&&Number.isFinite(v.y)&&Math.abs(v.x)<=1.15&&Math.abs(v.y)<=1.15){
                const sx=+((1+v.x)*innerWidth*.5).toFixed(1);
                const sy=+((1-v.y)*innerHeight*.5).toFixed(1);
                const alpha=Math.max(0,Math.min(1,(maxR-dist)/6));
                if(Number.isFinite(sx)&&Number.isFinite(sy)&&Number.isFinite(alpha)&&alpha>0.04)speechBubbles.push({txt:vb.txt,sx,sy,dist:+dist.toFixed(1),alpha:+alpha.toFixed(2),loud:true});
              }
            }
          }
        }
      }
      if(speechBubbles.length>8){
        speechBubbles.sort((a,b)=>(b.loud?1:0)-(a.loud?1:0)||(a.dist-b.dist));
        speechBubbles.length=8;
      }
      speechBubbles.sort((a,b)=>(a.loud?1:0)-(b.loud?1:0)||(b.dist-a.dist));
    }
    const inSewer=typeof TideSewer!=='undefined' && TideSewer.active();
    if(inSewer && result.note?.[1]==='teach')result.note=null;
    result.hud={task:Assignments.card(),banner:Casebook.banner(),medal:Casebook.medal(),chain:Evidence.live(),
      recent:recentFeed,threats,storyMarker,bubbles:speechBubbles,
      cinema:typeof TideStory!=='undefined'&&TideStory.cinemaSnapshot?TideStory.cinemaSnapshot():null,
      sewer:typeof TideSewer!=='undefined'?TideSewer.mapData():null,
      sewerFade:typeof TideSewer!=='undefined'&&TideSewer.fadeAlpha?+TideSewer.fadeAlpha().toFixed(3):0,
      storyMap:typeof TideStory!=='undefined'&&TideStory.mapNote?TideStory.mapNote():null,
      effect:eventHint(),pouch:rat.pouch||0,senses:Senses.status(),
      flightDeck:TIDE_DECK.hud(),isles:TIDE_ISLES.hud(),jet:TIDE_JET_HAZARD.warning(),loss:p.loss,level:p.level,district:p.region?.name||ui.zone,lives:G.lives,stamina:rat.stamina/CFG.staminaMax,
      aircraft:!paused&&!G.over&&(ui.map||!G.inBuilding)?TIDE_AIRFIELD.mapAircraft(ui.map,rat.x/TILE,rat.y/TILE):undefined,
      gut:rat.gut/CFG.gutMax,slack:rat.slack||0,empty:rat.gut<=0,
      minGut:CFG.gutEmpty/CFG.gutMax,leakAt:CFG.leakThreshold,charge:charge?.force??-1,
      budget:charge&&{limit:charge.limit,over:charge.over,cost:charge.cost/CFG.gutMax,blocked:!!sprayBlocked(),
        reload:spare>0,remaining:(spare+(charge.remaining<1e-8?0:charge.remaining))/CFG.gutMax},
      slackLabel:el('slackStat').querySelector('b').textContent,noise:el('noiseStat').hidden?'':el('noiseV').textContent,
      flash:urgent&&G.t-urgent.t<3.6?[urgent.text,urgent.sub]:null,
      type:el('poopType').hidden?'':el('pTxt').textContent,notice,news,focus:Tide.focus,
      prompt:inSewer ? '' : (Tide.prompt
        || (typeof OpeningScene!=='undefined'&&OpeningScene.tutorialPrompt?OpeningScene.tutorialPrompt():'')
        ||(typeof Chapter2Arcade!=='undefined'&&Chapter2Arcade.tutorialPrompt?Chapter2Arcade.tutorialPrompt():'')
        ||(typeof Chapter3CBD!=='undefined'&&Chapter3CBD.tutorialPrompt?Chapter3CBD.tutorialPrompt():'')
        ||(typeof Chapter45MirrorMetro!=='undefined'&&Chapter45MirrorMetro.tutorialPrompt?Chapter45MirrorMetro.tutorialPrompt():'')
        ||(typeof PressConference!=='undefined'&&PressConference.tutorialPrompt?PressConference.tutorialPrompt():'')
        ||(typeof Chapter78PortCape!=='undefined'&&Chapter78PortCape.tutorialPrompt?Chapter78PortCape.tutorialPrompt():'')
        ||(typeof Chapter910SailFinale!=='undefined'&&Chapter910SailFinale.tutorialPrompt?Chapter910SailFinale.tutorialPrompt():'')),
      catch:catcher,struggle:catcher?Tide.struggle:null,pulse:Tide.pulse?.until>Tide.time?Tide.pulse.kind:'',
      player:[rat.x/TILE,rat.y/TILE,rat.ang,C3.yaw],floor:G.floor,
      rail:rail?.mode||'',deck:!!rat.deck,inv:rat.inv,run:!!rat.sprinting};
  }
  if(Tide.diagnostics.length)result.warnings=Tide.diagnostics.splice(0);
  if(Tide.editorHover)result.editor=Tide.editorHover;
  result.speech_mute=!!(Tide.quiet||AU.muted||!playing||paused||G.over||AU.vol('master')*AU.vol('sfx')<0.04);
  if(typeof TideSpeech!=='undefined'&&TideSpeech.tv){
    result.tv=TideSpeech.tv;
  }
  if(Tide.readback)result.check=Tide.readback();
  if(Tide.benchMode){
    const s0=performance.now();
    const out=JSON.stringify(result);
    Tide.lastSnapMs=performance.now()-s0;
    return out;
  }
  return JSON.stringify(result);
}
function tidePrepare(){
  if(!G3.booted)Tide.resetRound();
  return 'ready';
}
function tideBoot(){
  // Validate the host boundary once, before starting the first round.
  for(const [name,fn] of Object.entries({tideTick,tidePrepare,tideMap,'Tide.command':Tide.command,'Tide.resetRound':Tide.resetRound})){
    if(typeof fn!=='function')throw new Error('runtime/session.js -> '+(name.startsWith('Tide.')?'runtime/controls.js -> ':'')+name+' missing');
  }
  try{const s=JSON.parse(localStorage.getItem('sm3.cam'));if(s)C3.setSettings(s);}catch(_){}
  return tideSnapshot();
}
function tideTick(seconds,commands){
  const dt=Math.max(0,Math.min(.033,seconds));
  Tide.advanceTimers(Math.min(.1,seconds));
  let presentMap=true;
  if(commands&&commands!=='[]'){
    const actions=JSON.parse(commands);
    // main.gd skips interface.present during staged loading. Keep map
    // changes pending until the first frame that reaches the atlas.
    for(const cmd of actions){
      if(cmd[0]==='start_world'||cmd[0]==='start_ai')presentMap=false;
      Tide.command(cmd);
    }
  }
  if(Tide.photo>=0){
    if(Tide.currentPhoto!==Tide.photo){
      Tide.lastPhoto?.dispose();
      tidePortrait(Tide.photo);Tide.currentPhoto=Tide.photo;
    }
  }else if(G3.started&&!G.over&&(!G3.paused||Tide.redraw)){
    const measure=!!(Tide.readback||Tide.benchMode);
    const t0=measure?performance.now():0;
    update(G3.paused?0:dt);
    const t1=measure?performance.now():0;
    draw();
    if(measure){
      const drawMs=performance.now()-t1;
      const st=Tide.submitTimings||[0,0,0];
      Tide.envTimings=[t1-t0,drawMs,Math.max(0,drawMs-st[0]-st[1]),st[0],st[1],st[2],Tide.lastSnapMs||0];
    }
    Tide.redraw=false;
  }
  Tide.audioTick(dt);
  return tideSnapshot(presentMap);
}
