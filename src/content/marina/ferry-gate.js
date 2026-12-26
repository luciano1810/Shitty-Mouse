// 港口就是帆影汇的一楼。客运设施复用室内平面里的物件和损坏记录，
// 在海侧只延伸门楣的雨篷，不另建候船楼、站前广场或与室内重叠的地板。
function ferryGate({view,ruined,open,rail,guide,arcade,glasshouse,world,place,waypoint}){
  const services=new WeakMap();
  let root,board,refresh=0,restAt=-Infinity,rested=null;
  const labels={ticket:'查看客轮航线',check:'查询登船口',rail:'查询轨道换乘',wait:'在候船厅歇脚'};
  function build(scene){return root=view.build(scene);}
  const broken=o=>!o||!!(o.broken||o._hidden);
  function display(b){
    b.check.visible=!broken(b.gate);
    b.title.visible=!broken(b.ticket);
    b.g.visible=b.check.visible||b.title.visible;
  }

  // Reference the actual cloned, damageable furniture of this visit.
  // The entry preview becomes the active room, so the display and targets
  // keep exactly the same owners while the player crosses the threshold.
  function register(p){
    const refs=[];
    for(const o of p.objs){
      const action=o.marinaService;
      if(!action)continue;
      const hx=o.w*.5,hz=o.h*.5;
      const line=o.stationKiosk?CITY3D.railways.find(l=>l.code===o.railCode):null;
      const dest=line?.stations.at(o.railDir===-1?0:-1)?.name;
      const label=dest?'查询 '+line.code+' · '+dest+'方向':labels[action];
      refs.push({owner:o,action,label,seats:o.seats||0,line,dest,
        x:o.x+hx,z:o.y+hz,hx,hz,base:p.floorY+(p.surfaceY||0),
        height:o.stationKiosk?1.91:action==='wait'?.95:1.59,front:o.front||1});
    }
    services.set(p,refs);
    return refs;
  }
  function attach(group,p){
    const refs=services.get(p)||register(p);
    if(p.level!==0)return;
    if(!board)board=view.timetable(group,p);
    else if(board.g.parent!==group)group.add(board.g);
    board.ticket=refs.find(s=>s.action==='ticket')?.owner;
    board.gate=refs.find(s=>s.action==='check')?.owner;
    display(board);
    refresh=0;
  }
  function update(dt,eye){
    if(!root)return;
    const m=TIDE_MARINA_FORM,x=eye?.x??rat.x/TILE,z=eye?.z??rat.y/TILE;
    root.visible=Math.abs(x-m.axis)<246&&Math.abs(z-m.y0-m.d)<240&&!ruined(m.id);
    if(!board)return;
    // A detached, fully assembled room has been disposed. Keep only the
    // reusable readout, never the retired floor and its furniture.
    const parent=board.g.parent;
    if(!parent)return;
    if(!parent.parent&&parent.userData.plan){
      parent.remove(board.g);
      board.ticket=board.gate=null;
      return;
    }
    if(!root.visible){refresh=0;return;}
    refresh-=dt;
    if(refresh>0)return;
    refresh=.1;
    display(board);
  }
  function currentServices(){
    if(!root||G.floor||G.inHole||rat.deck||rat.stairway)return null;
    if(!G.inBuilding){
      // Before the shop threshold the player is in the street coordinate
      // system, even when standing under the station's indoor ceiling.
      if(!TIDE_MARINA_FORM.inWing(rat.x/TILE,rat.y/TILE)||rail.active()||!open())return null;
      return arcade.services();
    }
    if(G.inBuilding.id!==TIDE_MARINA_FORM.id||G.inBuilding.riding||world.onStairs()||!open())return null;
    const p=world.current()?.plan;
    if(p?.marina&&p.level===3)return glasshouse.services();
    if(!p?.marina||p.level!==0&&p.level!==2)return null;
    return services.get(p)||register(p);
  }
  function target(ref){
    if(broken(ref.owner))return null;
    const {x,z,hx,hz,base,height,label,front}=ref;
    const px=rat.x/TILE,pz=rat.y/TILE;
    // Only use the public side. In particular, keep counter staff and
    // passengers returning from the pier from taking over each other's prompt.
    if((ref.sideways?px-x:pz-z)*front<.08)return null;
    const tx=ref.sideways?x+front*(hx+.025):Math.max(x-hx+.18,Math.min(x+hx-.18,px));
    const tz=ref.sideways?Math.max(z-hz+.18,Math.min(z+hz-.18,pz)):z+front*(hz+.025);
    const distance=Math.hypot(tx-px,tz-pz);
    if(distance>1.59)return null;
    return {kind:'marinaService',ref,label,verb:label,x:tx*TILE,y:tz*TILE,r:1.59*TILE,
      dist:distance*TILE,anchor:{x,z,hx,hz,base,height,h:height+.44}};
  }
  function nearby(){
    const refs=currentServices();
    if(!refs)return null;
    let best=null;
    for(const ref of refs){
      const t=target(ref);
      if(t&&(!best||t.dist<best.dist))best=t;
    }
    return best;
  }
  // The lift lobby, three kiosks and the garden monitors use the same
  // station service as the platform display, including the A-line turnback.
  function use(t){
    const ref=t?.ref,m=TIDE_MARINA_FORM;
    if(!currentServices()?.includes(ref)||!target(ref))return '';
    let trainText='';
    if(ref.action==='rail'||ref.action==='departure'){
      if(!guide.marinaOpen())return guide.marina();
      if(ref.line){
        const stop=ref.line.stations.find(s=>s.hubId==='marina');
        const trip=rail.departure(stop,ref.owner.railDir);
        if(!trip)return '该方向暂停服务。';
        if(trip.blocked)return ref.line.name+'暂停运营。'+guide.marina();
        trainText=trip.label+'。';
      }
    }
    switch(ref.action){
      case 'ticket':
        return '帆影码头 → '+TIDE_SITE.ports[1].name+'。在旁边的 02 柜台查询登船口。';
      case 'check':{
        const [x,z]=place(0);
        waypoint(m.axis,m.y0+m.d-.5,'帆影汇 · 南门',m.id,0,
          {x,y:z,name:'帆影码头 · 客轮登船口'});
        return '从南门沿有顶栈桥直行到登船口。';
      }
      case 'rail':{
        const level=G.inBuilding.level;
        waypoint(m.axis,m.y0+.5,'帆影汇 · 轨道站厅',m.id,level,
          level===0?{x:m.axis,y:614.8,name:'帆影码头站 · 站厅电梯'}:null);
        if(ref.line)return trainText+'北侧进站。';
        return guide.marina();
      }
      case 'arrival':
        waypoint(m.axis,m.y0+.6,'帆影汇 · 候船厅入口',m.id,0);
        return '沿绿色线往南，通过中庭到 01 号柜台。';
      case 'departure':
        waypoint(m.axis,614.8,'帆影码头站 · 轨道电梯',m.id,0);
        return trainText+'往北乘轨道电梯。';
      case 'guide':
        return '1F 地铁与轮渡　 2F 购物廊　 3F 轨道站厅和餐饮　 4F 列车花园　 5F 航务会议';
      case 'biscuit':return arcade.food();
      case 'gardenRail':return glasshouse.watch(ref);
      case 'gardenRest':
      case 'wait':{
        const now=G.t,before=rat.stamina;
        if(rested!==rat||now<restAt||now-restAt>=8){
          rat.stamina=Math.min(CFG.staminaMax,before+5);
          if(rat.stamina>before){rested=rat;restAt=now;}
        }
        const note=rat.stamina>before?'歇脚恢复体力。':'';
        if(ref.action==='gardenRest')return note+'列车花园 · 沿黄铜嵌线往里走，可看两条线的站台实况。';
        return note+'从候船厅的南门可以望见栈桥。';
      }
    }
    return '';
  }
  function stats(){
    const refs=currentServices()||[];
    return {screens:board?.g.parent?1:0,seats:refs.reduce((n,s)=>n+(s.seats||0),0),
      availableSeats:refs.reduce((n,s)=>n+(broken(s.owner)?0:s.seats||0),0),
      services:refs.map(s=>({action:s.action,label:s.label,x:s.x,z:s.z,
        y:s.base,broken:broken(s.owner)})),
      displays:board?.g.parent?[{route:true,broken:broken(board.ticket)}]:[]};
  }
  return {build,attach,update,nearby,use,stats};
}
