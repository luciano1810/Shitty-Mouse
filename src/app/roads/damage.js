// 协调桥梁破坏、交通停运、落地冲击与责任归属。
const RoadDamage=(()=>{
  const {sites,inside,gap,height}=RoadCuts;
  const falling=[];
  let lowerGaps=false;
  function insert(s){
    RoadCuts.insert(s);
    RoadRubble.insert(s,CR3.visitTops);
  }
  // 海面格原本被桥面遮盖，静态海岸图仍标为道路。只有下层桥板已断且确无
  // 陆地、码头支撑的落点才按既有落水分支处理。上层单独破坏时保留下层通行。
  const sea=(x,z)=>CITY3D.isSea(x,z)||openWater(x,z);
  function openWater(x,z){
    if(!lowerGaps)return false;
    const b=CITY3D.bridgeAt(x,z);
    return !!b&&!CITY3D.landAt(x,z)&&!CITY3D.pierAt(x,z)&&!!gap(x,z,b.height(b.along(x,z)));
  }
  // 沿下层步道退到仍然存在的一侧桥板。连续缺口要越过前一块断板。
  function bridgeEdge(b,along,s,x,z){
    const initial=Math.sign(b.along(x,z)-along||1),off=b.across(x,z);
    for(let d=s.r+.65;d<b.length;d+=.75){
      for(const sign of [initial,-initial]){
        const u=along+sign*d;
        if(u<0||u>b.length)continue;
        const p=b.point(u,off);
        if(!gap(p.x,p.z,b.height(u))&&!inside(s,p.x,p.z))return p;
      }
    }
    return b.point(along+initial*(s.r+.65),off);
  }
  // 后续爆炸抛回缺口、跨路和人群避让绕过首帧撤离的行人也从同一处撤回。
  function rescueWalker(n){
    if(!lowerGaps||n.floor||n.rail||n.deck||n.deckY!=null||n.vehicleSeat||n.launched||n.jetLift)return;
    const x=n.x/TILE,z=n.y/TILE;
    if(!openWater(x,z))return;
    const b=CITY3D.bridgeAt(x,z),site=gap(x,z,b.height(b.along(x,z)));
    const p=bridgeEdge(b,b.along(site.x,site.z),site,x,z);
    n.x=p.x*TILE;n.y=p.z*TILE;
  }
  function severDeck({x,y,z,dx,dz,half,r,fromRat=false,highway=null,seaBridge=null,upperSea=false,bridgeAlong=0}){
    if(!R3?.scene||gap(x,z,y))return null;
    const mag=Math.hypot(dx,dz)||1;
    dx/=mag;dz/=mag;
    const s={x,y,z,dx,dz,half,r,bridge:true,elevated:!!highway,highwayId:highway?.id||null,
      born:G.t};
    CITYIMPACT.guard(x,y,z,r+.9,fromRat,true);
    for(const side of [-1,1]){
      const edgeOff=side*Math.max(.8,half-.55);
      CITYIMPACT.guard(x-dz*edgeOff,y,z+dx*edgeOff,r+1.05,fromRat,true);
    }
    // 断面按实际纵坡取高。上下层宽度不同，破坏范围仍使用统一的桥面缺口。
    const span=seaBridge&&upperSea?CITYDECK.below(x,z,y+.5):null;
    const level=seaBridge?(u=>upperSea?seaBridge.roadY(bridgeAlong+u):seaBridge.height(bridgeAlong+u)):
      highway?(u=>CR3.deckYAt(highway,x+u*dx,z+u*dz)??y):()=>y;
    RoadRubble.addBridgeStubs(s,level,seaBridge?(upperSea?(span?.w??4.3):seaBridge.half):half-.55,!!seaBridge&&!upperSea);
    const cause=Evidence.active;
    for(const piece of RoadCuts.slabs(s,fromRat)){
      RoadRubble.attach(piece);
      if(cause)Evidence.attach(piece,cause);
      falling.push(piece);
    }
    if(rat.deck&&inside(s,rat.x/TILE,rat.y/TILE)&&Math.abs(rat.deck.y-y)<1.5){
      rat.deck=null;
      if(!G.fall&&y>.45)G.fall={height:y,speed:0};
    }else if(seaBridge&&!upperSea&&!G.floor&&!G.inBuilding&&!rat.deck&&!BAYRAIL.active()&&inside(s,rat.x/TILE,rat.y/TILE)){
      const edge=bridgeEdge(seaBridge,bridgeAlong,s,rat.x/TILE,rat.y/TILE);
      rat.x=edge.x*TILE;rat.y=edge.z*TILE;
    }
    if(upperSea&&seaBridge.carriesRail(bridgeAlong)){
      const rl=CITY3D.stationIndex.lines.get(seaBridge.railLine);
      BAYTRACK.collapseSpan(rl,seaBridge.railAt(bridgeAlong),Math.min(7.8,s.r+1.2),{fromRat});
    }
    insert(s);
    if(seaBridge&&!upperSea){
      lowerGaps=true;
      for(const n of WorldManager.streetActors().npcs)rescueWalker(n);
    }
    const fxAt={x,y:y+.25,z,base:y,scope:'street'};
    WRECK3.scatter(fxAt,'stone',42,1.58);
    WRECK3.scatter(fxAt,'metal',14,1.35);
    WRECK3.plume(fxAt,'dust',2.3,2.75);
    return s;
  }
  function collapsePier(h,pier){
    const restore=DamagedPassages.releasePiers(pier.feet);
    const fromRat=!!Evidence.active;
    const deck=CITYDECK.below(pier.x,pier.z,(pier.y||6)+1.6);
    const y=deck?.y??pier.y??6;
    const tx=deck?.tx??Math.cos(pier.angle||0),tz=deck?.tz??Math.sin(pier.angle||0);
    const half=(deck?.w??(pier.span||9)*.5)+.55;
    const footAt={x:pier.x,y:Math.min(2.2,y*.45),z:pier.z,base:0,scope:'street'};
    WRECK3.scatter(footAt,'stone',30,1.62);
    WRECK3.plume(footAt,'dust',2.5,2.4);
    TideDynamics.emit('collapse',{x:pier.x,y:Math.min(5.5,y*.75),z:pier.z,base:0,scope:'street'},20,4.2);
    const s=severDeck({x:pier.x,y,z:pier.z,dx:tx,dz:tz,half,r:6.4,fromRat,highway:h});
    if(s){
      CITYDAMAGE.record('viaductSpan',{x:pier.x,y,z:pier.z,base:y,scope:'street'},true,fromRat);
    }
    if(Math.hypot(pier.x-rat.x/TILE,pier.z-rat.y/TILE)<64){
      CITY_NEWS.breaking((h?.name||'城市高架')+'桥墩损毁，高架桥面坍塌！',
        '高架道路中断，过往车辆请立即绕行',{topic:'broken',where:h?.name||'城市高架'});
    }
    return restore;
  }
  function blast(p,r,power){
    if(p.scope!=='street'||r<1.6||power<.65||!R3.scene)return;
    BAYTRACK.blastAt(p,r,power,!!p.fromRat);
    const {x,z,base}=p,b=CITY3D.bridgeAt(x,z),a=b?.along(x,z);
    if(b&&a>b.start&&a<b.end){
      const upper=Math.abs(base-b.roadY(a))<1.35;
      const cut=RoadCuts.bridgeCut(b,a,upper,Math.min(6.2,2+r*.65),!!p.fromRat);
      if(Math.abs(base-cut.y)<=1.45)severDeck(cut);
      return;
    }
    const deck=base>=1.4?CITYDECK.below(x,z,base+1.45):null;
    if(deck&&deck.y>=2.2&&Math.abs(base-deck.y)<1.45&&!RoadDesign.protectedApron(deck.h,x,z)){
      if(gap(x,z,deck.y))return;
      const cx=x+deck.tz*deck.lateral,cz=z-deck.tx*deck.lateral;
      const s=severDeck({x:cx,y:deck.y,z:cz,dx:deck.tx,dz:deck.tz,half:deck.w+.55,
        r:Math.min(6.4,2.2+r*.68),fromRat:!!p.fromRat,highway:deck.h});
      if(s){
        CITYDAMAGE.record('viaductSpan',{x:cx,y:deck.y,z:cz,base:deck.y,scope:'street'},true,!!p.fromRat);
      }
      return;
    }
    if(!CR3.carriageAt(x,z)&&MAP[0].grid[Math.floor(z)]?.[Math.floor(x)]!=='=')return;
    const y=CR3.rawPaving(x,z)??0;
    if(Math.abs(base-y)>1.1)return;
    const radius=Math.min(3.35,Math.max(1.12,r*(.36+.09*power)));
    insert(RoadCuts.crater(x,y,z,radius,Math.min(.91,radius*.29)));
    WRECK3.scatter(p,'stone',17,1.5);
    WRECK3.plume(p,'dust',2,1.3);
  }
  const ground=(x,z)=>openWater(x,z)?-.12:CR3.pavingYAt(x,z)??CITY3D.walkHeightAt(x,z)??0;
  const advance=fallingPanels({gravity:12.4,water:-.12,sink:2.8,duration:()=>4.8,
    ground,sea,land:landSlab});
  function landSlab(f,groundY){
    const {x,z}=f;
    if(f.sea){
      const at={x,y:0,z,base:-.45,scope:'street'};
      WRECK3.scatter(at,'water',20,1.38);
      WRECK3.plume(at,'water',1.25,1.55);
      return;
    }
    const at={x,y:groundY+.28,z,base:groundY,scope:'street',fromRat:f.fromRat};
    WRECK3.scatter(at,'stone',14,1.28);
    WRECK3.plume(at,'dust',1.65,1.72);
    if(!f.primary)return;
    const hit=()=>{
      CITYDAMAGE.area(at,Math.min(3.9,f.spanR*.68),f.fromRat,{amount:8,facades:3});
      // 仅限制桥板坠落引起的次生坑，已形成的断口整局保留。
      if(CR3.carriageAt(x,z)&&!gap(x,z,groundY)&&sites.length<30){
        const r=Math.min(2.4,Math.max(1.15,f.spanR*.36));
        insert(RoadCuts.crater(x,groundY,z,r,Math.min(.62,r*.24)));
      }
    };
    if(Evidence.of(f))Evidence.within(f,hit);
    else hit();
    if(Math.hypot(x-rat.x/TILE,z-rat.y/TILE)<38){
      G.shake=Math.max(G.shake||0,.82);G.shakeT=.22;
      sfx.crashBreak();
    }
  }
  function update(dt){
    if(RoadCuts.settle(dt))RoadRubble.settle();
    for(let i=falling.length-1;i>=0;i--){
      const piece=falling[i];
      if(advance(piece,dt))RoadRubble.pose(piece);
      else{
        RoadRubble.remove(piece);
        falling.splice(i,1);
      }
    }
  }
  function reset(){
    for(const rec of CBAY.seaBridges)rec.collapsed=false;
    RoadRubble.reset();
    RoadCuts.reset();falling.length=0;lowerGaps=false;
  }
  return {ground,sea,openWater,rescueWalker,get lowerGaps(){return lowerGaps;},blast,collapsePier,severDeck,height,gap,update,reset,
    get holes(){return RoadRubble.cuts();},
    get count(){return sites.length;},
    stats:()=>({count:sites.length,bridgeGaps:sites.filter(s=>s.bridge).length,
      elevatedGaps:sites.filter(s=>s.elevated).length,falling:falling.length})};
})();
