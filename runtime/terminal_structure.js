// Structural cells are one metre wide like the rest of the city's breached
// façades. The collision box and the corresponding batch use the same owner.
const TIDE_STRUCTURE=(()=>{
  const {terminal:t,world}=TIDE_SITE;
  const {theta}=TerminalFrame;
  const panels=new Map(),bridges=new Map(),airframes=new Map(),doors=[];
  const key=(lv,x,z)=>lv*10000+x*100+z;
  function footprint(o,u,v,w,d,low,h,disc=false){
    const [x,z]=world(u,v);
    const a=Math.abs(t.along[0]),b=Math.abs(t.along[1]);
    CITYPARTS.bounds(o,x,low,z,a*w+b*d,h,b*w+a*d);
    CONTACT3.cityPart(x,z,w,d,low,h,theta,disc,o);
  }
  function amenity(k,type,u,v,w,d,low,h,draw,disc=false){
    const o=CITYPARTS.asset(type,'terminal');
    footprint(o,u,v,w,d,low,h,disc);
    k.object(o,draw);
    return o;
  }
  function pane(k,lv,edge,x,width,draw){
    const across=edge==='N'||edge==='S',u=across?x:edge==='W'?0:68,v=across?edge==='N'?0:42:x;
    const i=Math.max(0,Math.min(67,Math.floor(u))),j=Math.max(0,Math.min(41,Math.floor(v)));
    const owner=CITYPARTS.asset('glass','curtain');
    Object.assign(owner,{tx:t.x0+i,tz:t.y0+j,level:lv});
    const slot=key(lv,i,j);
    if(!panels.has(slot))panels.set(slot,[]);
    panels.get(slot).push(owner);
    footprint(owner,u,v,across?width:.097,across?.097:width,lv*t.storey,4.41);
    k.object(owner,draw);
  }
  function hole(h){
    if(!h)return;
    const k=key(h.lv,h.x-t.x0,h.z-t.y0);
    for(const o of panels.get(k)||[])CITYPARTS.remove(o);
  }
  function hasPane(lv,x,z){
    return !!panels.get(key(lv,x-t.x0,z-t.y0))?.some(o=>!o.broken);
  }
  function portal(index,leaves){
    const front=index===2;
    const o=CITYPARTS.asset('glassDoor','terminal');
    o.beforeBreak=()=>{
      TIDE_AIRPORT.shatter(index);
      for(const f of leaves)f.visible=false;
      return ()=>{for(const f of leaves)f.visible=true;};
    };
    Object.defineProperty(o,'_hidden',{get:()=>TIDE_AIRPORT.crossed(index)||CITYBREACH.ruined(t.id)});
    footprint(o,front?26.5:0,front?0:20.5,front?1.82:.09,front?.09:3.24,index===1?t.storey:.04,2.69);
    doors[index]=o;
  }
  function threshold(plan,index,x,z,w,d){
    const locked={family:'terminal',type:'glassDoor',portal:index,
      get broken(){return TIDE_AIRPORT.crossed(index);}};
    CONTACT3.wall(plan,t.x0+x,1.35,t.y0+z,w,2.7,d,0,locked);
  }
  function aircraft(g,parked,sleeve){
    const jet=CITYPARTS.asset('aircraft','terminal'),bridge=CITYPARTS.asset('jetbridge','terminal');
    airframes.set(g.id,jet);bridges.set(g.id,bridge);
    jet.group=parked;bridge.group=sleeve;
    for(const [du,dv,r] of [[0,-9.57,.53],[2.91,2.03,.87],[-2.91,2.03,.87]])
      footprint(jet,g.axis+du,69+dv,r,r,.04,1.67,true);
    for(const u of [-1,1])footprint(bridge,g.x+.053,60.5+u*.79,.86,.322,.021,3.23);
    footprint(bridge,g.x,TIDE_T1.pier.z,.41,.41,.041,t.storey+TIDE_T1.pier.top-.041,true);
    // Street contacts guard the outside of the inclined belts. The toe
    // remains open so a normal step can cross the common apron seam.
    const r=TIDE_T1.ramp,u=g.x-r.offset;
    // This is a contact-only guard. Destruction belongs to the actual
    // bridge, never to a second invisible asset in the damage catalogue.
    const skin={family:'terminal',get broken(){return !available(g.id);}};
    for(const side of [-1,1]){
      const [x,z]=world(u+side*r.half,(r.toe+61.6)/2);
      CONTACT3.cityPart(x,z,.11,61.6-r.toe,.02,4.31,theta,false,skin);
    }
    const [x,z]=world(u,61.57);
    CONTACT3.cityPart(x,z,r.half*2,.12,.02,4.31,theta,false,skin);
    return {jet,link:bridge};
  }
  function available(id){
    const jet=airframes.get(id),link=bridges.get(id);
    return !!(jet&&link&&!jet.broken&&!jet._hidden&&!link.broken&&!link.travel&&!CITYBREACH.ruined(t.id));
  }
  function retract(id,q){
    const link=bridges.get(id);
    if(!link)return;
    link.travel=q;
    const scale=1-.39*q;
    link.group.scale.z=scale;
    link.group.position.z=TIDE_T1.hall*(1-scale);
  }
  function depart(id){
    if(!available(id))return false;
    const jet=airframes.get(id);
    jet._hidden=true;jet.group.visible=false;
    return true;
  }
  function dock(id){
    const jet=airframes.get(id);
    if(!jet)return;
    jet._hidden=false;jet.group.visible=!jet.broken;
    retract(id,0);
  }
  function breakBridge(owner){
    // Only a docked aircraft has a physical connection to a bridge.
    const g=TIDE_T1.gates.find(g=>airframes.get(g.id)===owner);
    if(!g)return [];
    const {hall,landing,deck}=TIDE_T1;
    const sites=[[g.axis-2,landing],[g.x,landing-1],[g.x,(hall+landing)/2],[g.x,hall+4]].map(([u,v])=>{
      const [x,z]=world(u,v);
      return {x,y:t.storey+deck(v)+1.2,z,base:.03,scope:'street'};
    });
    return CITYDAMAGE.damage(bridges.get(g.id),99,true,false,sites[1])?sites:[];
  }
  function missing(parts){
    let axes;
    for(const g of TIDE_T1.gates)if(parts.get(g.id)?.broken||parts.get(g.id)?._hidden||parts.get(g.id)?.travel)(axes??=[]).push(g.axis);
    return axes;
  }
  // Only edit the current round's copy. The cabin fittings are built
  // separately from the exterior and would otherwise float over the apron.
  function applyDepartures(plan){
    for(const g of TIDE_T1.gates){
      if(available(g.id))continue;
      const left=Math.floor(g.x)-TIDE_T1.ramp.offset-1,right=Math.floor(g.axis)+2;
      const inside=(x,z)=>z>=TIDE_T1.hall && x>=left && x<right;
      for(let z=TIDE_T1.hall;z<plan.h;z++)plan.grid[z].fill('#',left,right);
      plan.objs=plan.objs.filter(o=>!inside(o.x-plan.x0,o.y-plan.y0));
      plan.rooms=plan.rooms.filter(r=>!inside(r.x,r.y));
    }
  }
  function collapse(){
    // The outer shell spans 68 metres. Sample the actual nearby panes and
    // bridge supports instead of placing every shard at the terminal centre.
    const sites=[],street=WRECK3.layer()==='street',px=rat.x/TILE,pz=rat.y/TILE;
    function drop(o,kind){
      if(!CITYPARTS.remove(o)||!street)return;
      const b=o.box,x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2,d=(px-x)**2+(pz-z)**2;
      if(d<26*26)sites.push({x,y:(b.y0+b.y1)/2,z,d,kind,base:0,scope:'street'});
    }
    for(const parts of panels.values())for(const o of parts)drop(o,'glass');
    for(const bridge of bridges.values())drop(bridge,'metal');
    const used=[];
    for(const p of sites.sort((a,b)=>a.d-b.d)){
      if(used.some(q=>(q.x-p.x)**2+(q.z-p.z)**2<9))continue;
      WRECK3.scatter(p,p.kind,16,1.87);
      WRECK3.plume(p,'dust',1.42,1.38);
      used.push(p);
      if(used.length===6)break;
    }
  }
  function strike(o,n,indirect,fromRat,at){
    if(o.family==='curtain')
      return CITYBREACH.hit(CITY3D.getBuilding(t.id),o.tx,o.tz,n,indirect,fromRat,o.level,true);
    if(o.portal!=null){
      const d=doors[o.portal];
      if(!d||d.broken||d._hidden)return false;
      // Scope effects to the side of the doorway the player actually hit.
      if(TIDE_FRAME.inside()){
        CITYPARTS.remove(d);
        const front=o.portal===2,base=CITYGAME.floorBaseY();
        const p={x:t.x0+(front?26.5:.085),y:base+.86,z:t.y0+(front?.085:20.5),
          dx:front?0:1,dz:front?1:0,base,scope:WRECK3.layer()};
        WRECK3.scatter(p,'glass',24,1.54);
        WRECK3.scar(p,'glass');
        CITYDAMAGE.record('glassDoor',p,indirect,fromRat);
        return true;
      }
      return CITYDAMAGE.damage(d,n,indirect,fromRat,at);
    }
    return false;
  }
  return {airframe:id=>airframes.get(id),amenity,pane,hole,hasPane,portal,threshold,aircraft,available,depart,retract,dock,breakBridge,
    emptyStands:()=>missing(airframes),missingBridges:()=>missing(bridges),applyDepartures,collapse,strike};
})();
