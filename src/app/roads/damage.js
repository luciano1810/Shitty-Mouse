// 协调桥梁破坏、交通停运、落地冲击与责任归属。
const RoadDamage=(()=>{
  const {sites,inside,gap,height}=RoadCuts;
  const falling=[];
  function insert(s){
    RoadRubble.insert(s,RoadCuts.insert(s));
  }
  function isProtectedApron(h,x,z){
    if(h?.id!=='fy-dep')return false;
    const t=TIDE_SITE.terminal;
    return Math.abs(x-t.origin[0])<t.d+12&&Math.abs(z-t.origin[1])<t.d+12;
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
    RoadRubble.addBridgeStubs(s);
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
      const edge=seaBridge.point(bridgeAlong+Math.sign(seaBridge.along(rat.x/TILE,rat.y/TILE)-bridgeAlong||1)*(s.r+.65),seaBridge.across(rat.x/TILE,rat.y/TILE));
      rat.x=edge.x*TILE;rat.y=edge.z*TILE;
    }
    if(seaBridge&&upperSea&&seaBridge.railLine&&bridgeAlong>=(seaBridge.railMin||0)&&bridgeAlong<=(seaBridge.railMax??seaBridge.length)){
      const rl=CITY3D.stationIndex.lines.get(seaBridge.railLine);
      BAYTRACK.collapseSpan(rl,seaBridge.railStart+seaBridge.railDir*bridgeAlong,Math.min(7.8,s.r+1.2),{fromRat});
    }
    insert(s);
    const fxAt={x,y:y+.25,z,base:y,scope:'street'};
    WRECK3.scatter(fxAt,'stone',42,1.58);
    WRECK3.scatter(fxAt,'metal',14,1.35);
    WRECK3.plume(fxAt,'dust',2.3,2.75);
    return s;
  }
  function collapsePier(h,pier){
    const saved=[];
    const grid=MAP.ground.grid;
    for(const f of pier.feet||[]){
      const gx=Math.floor(f.x),gz=Math.floor(f.z),row=grid[gz];
      if(row?.[gx]==='V'){saved.push([row,gx,'V']);row[gx]='c';}
    }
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
    return ()=>{
      for(const [row,gx,ch] of saved)if(row[gx]==='c')row[gx]=ch;
    };
  }
  function blast(p,r,power){
    if(p.scope!=='street'||r<1.6||power<.65||!R3.scene)return;
    BAYTRACK.blastAt(p,r,power,!!p.fromRat);
    const {x,z,base}=p,b=CITY3D.bridgeAt(x,z),a=b?.along(x,z);
    if(b&&a>b.start&&a<b.end){
      const upper=Math.abs(base-b.roadY(a))<1.35,y=upper?b.roadY(a):b.height(a);
      if(Math.abs(base-y)>1.45||gap(x,z,y))return;
      const pt=b.point(a);
      severDeck({x:pt.x,y,z:pt.z,dx:b.dx,dz:b.dz,half:b.half+.35,r:Math.min(6.2,2+r*.65),
        fromRat:!!p.fromRat,seaBridge:b,upperSea:upper,bridgeAlong:a});
      return;
    }
    const deck=base>=1.4?CITYDECK.below(x,z,base+1.45):null;
    if(deck&&deck.y>=2.2&&Math.abs(base-deck.y)<1.45&&!isProtectedApron(deck.h,x,z)){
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
  const ground=(x,z)=>CR3.pavingYAt(x,z)??CITY3D.walkHeightAt(x,z)??0;
  const advance=fallingPanels({gravity:12.4,water:-.12,sink:2.8,duration:()=>4.8,
    ground,sea:CITY3D.isSea,land:landSlab});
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
      if(CR3.carriageAt(x,z)&&!gap(x,z,groundY)&&sites.length<RoadCuts.capacity-2){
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
    RoadRubble.reset();
    RoadCuts.reset();falling.length=0;
  }
  return {ground,blast,collapsePier,severDeck,height,gap,update,reset,holes:RoadRubble.holes,
    get count(){return sites.length;},
    stats:()=>({count:sites.length,bridgeGaps:sites.filter(s=>s.bridge).length,
      elevatedGaps:sites.filter(s=>s.elevated).length,falling:falling.length})};
})();
