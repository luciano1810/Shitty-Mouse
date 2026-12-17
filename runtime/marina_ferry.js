// 港口就是帆影汇的一楼。客运设施复用室内平面里的物件和损坏记录，
// 在海侧只延伸门楣的雨篷，不另建候船楼、站前广场或与室内重叠的地板。
const TIDE_MARINA_FERRY=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT;
  const ivory=0xf2efe3,blue=0x12354b,bronze=0xc18f4b,light=0xffeac0;
  const dark='#102f46',paper='#fff7df',gold='#edb450';
  const services=new WeakMap();
  let root,board,refresh=0,restAt=-Infinity,rested=null;
  const labels={ticket:'查看客轮航线',check:'查询登船口',rail:'查询轨道换乘',wait:'在候船厅歇脚'};

  // The first section is the existing southern eave at u=1 (marina_skin).
  // Its folded profile flattens and narrows towards the pier. Suspend it
  // from the portal arch to leave the full boarding route free of columns.
  function canopy(k){
    const m=TIDE_MARINA_FORM,port=TIDE_SITE.ports[0];
    const tip=Math.min(12.5,port.z-port.land-3);
    const at=(i,u)=>{
      const t=(i+9)/30,s=Math.sin(PI*t),v=(i-6)/6;
      const y=3.37+.497*s+.359*(1-Math.cos(2*PI*t));
      const z=.85+1.04*s;
      return [m.axis+(port.x-m.axis)*u+v*(3.172-.56*u),
        y*(1-u)+(3.9-.56*v*v)*u-.32*Math.sin(PI*u),
        port.land+z*(1-u)+(tip-.85*v*v)*u];
    };
    const end=6;
    for(let j=0;j<end;j++){
      const a=j/end,b=(j+1)/end;
      const o=CITYPARTS.asset('marinaGlass','city');
      k.object(o,()=>{
        for(let i=0;i<12;i++){
          const A=at(i,a),B=at(i,b),C=at(i+1,b),D=at(i+1,a);
          const edge=i<2||i>=10;
          k.panel([A,B,C,D],[0,1,0],edge?.079:.039,edge?ivory:0x90c5cb,edge?'metal':'tint');
          k.beam(B,C,.044,blue,'metal',true);
          if(i%2===0)k.beam(A,B,i===0?.082:.037,i===0?bronze:blue,'metal',true);
          if(i===11)k.beam(C,D,.082,bronze,'metal',true);
          if(i===1||i===10){
            const u=i===1?A:D,v=i===1?B:C;
            k.beam([u[0],u[1]-.061,u[2]],[v[0],v[1]-.061,v[2]],.021,light,'emit',true);
            LIGHT3.bar(k.root,(u[0]+v[0])/2,(u[1]+v[1])/2-.1,(u[2]+v[2])/2,
              v[0]-u[0],v[2]-u[2],1.24,null,o,4.8);
          }
        }
        if(j===1||j===4)for(const dir of [-1,1]){
          const wall=[m.axis+dir*3.37,5.844,port.land+.47];
          const rib=at(dir===-1?0:12,b);
          k.beam(wall,rib,.026,bronze);
          k.ellipse(...rib,.17,.16,.18,blue,'metal');
        }
      });
      const middle=at(6,(a+b)/2);
      CITYPARTS.bounds(o,middle[0],3.1,middle[2]-.27,6.5,1.58,2.78);
    }
    const sign=CITYPARTS.asset('marinaDisplay','city');
    const [x,y,z]=at(6,1);
    k.object(sign,()=>{
      for(const dx of [-1.31,1.31])k.cyl(x+dx,y-.23,z-.29,.024,.42,bronze);
      k.box(x,y-.685,z-.29,3.25,.56,.119,blue,'metal');
      k.sign(x,y-.685,z-.352,3.22,.537,'F    登船口   ↑','FERRY    /    BOARDING',PI,dark,paper,gold);
      k.sign(x,y-.685,z-.228,3.22,.537,'↑   帆影汇    R  ·  A','MALL    /    RAIL',0,dark,paper,gold);
    });
    CITYPARTS.bounds(sign,x,y-.97,z-.29,3.25,.97,.15);
  }
  function build(scene){
    if(root)return root;
    root=branch(scene,'帆影汇 · 南门登船廊');
    const k=new Kit(root,0);
    canopy(k);k.finish();
    return root;
  }

  // Static wayfinding only. A mouse cannot read out a live sailing clock.
  function timetable(group,p){
    const g=branch(group,'帆影汇 · 1F 外海航线',p.x0+46,2.49,p.y0+30.55,PI);
    const k=new Kit(g,0);
    k.box(0,0,0,8,.78,.177,blue,'metal');
    for(const d of [-1,1]){
      k.box(0,d*.365,0,8,.045,.19,bronze,'metal');
      k.box(d*3.12,.434,0,.045,.112,.076,blue,'metal');
    }
    k.sign(0,0,-.094,7.86,.65,'←  登船口    F      帆影汇     R   海湾线     A   机场快线',
      'BOARDING       /       MARINA MALL       /       RAIL TRANSFER',PI,dark,paper,gold);
    const check=k.sign(-3.0,0,.094,1.86,.648,'02   登船口','BOARDING',0,dark,paper,gold);
    const title=k.sign(2.47,0,.094,2.94,.648,'01   帆影  →  '+TIDE_SITE.ports[1].name,
      'F    /    OFFSHORE FERRY',0,dark,paper,gold);
    k.sign(-.51,0,.094,2.84,.648,'南门 ↑ 栈桥','SOUTH EXIT  /  PIER',0,'#0b5757',paper,gold);
    k.finish();
    return {g,check,title};
  }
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
    if(!board)board=timetable(group,p);
    else if(board.g.parent!==group)group.add(board.g);
    board.ticket=refs.find(s=>s.action==='ticket')?.owner;
    board.gate=refs.find(s=>s.action==='check')?.owner;
    display(board);
    refresh=0;
  }
  function update(dt,eye){
    if(!root)return;
    const m=TIDE_MARINA_FORM,x=eye?.x??rat.x/TILE,z=eye?.z??rat.y/TILE;
    root.visible=Math.abs(x-m.axis)<246&&Math.abs(z-m.y0-m.d)<240&&!CITYBREACH.ruined(m.id);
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
    if(!root||G.floor||G.inPipe||G.inHole||rat.deck||rat.stairway)return null;
    if(!G.inBuilding){
      // Before the shop threshold the player is in the street coordinate
      // system, even when standing under the station's indoor ceiling.
      if(!TIDE_MARINA_FORM.inWing(rat.x/TILE,rat.y/TILE)||BAYRAIL.active()||!TIDE_MARINA.open())return null;
      return TIDE_MARINA_ARCADE.services();
    }
    if(G.inBuilding.id!==TIDE_MARINA_FORM.id||G.inBuilding.riding||CITYGAME.onStairs()||!TIDE_MARINA.open())return null;
    const p=CITYGAME.current()?.plan;
    if(p?.marina&&p.level===3)return TIDE_MARINA_GLASSHOUSE.services();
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
  function trainText(ref){
    const stop=ref.line.stations.find(s=>s.hubId==='marina');
    const trip=BAYRAIL.departure(stop,ref.owner.railDir);
    return trip?trip.label+'。':ref.line.code+' '+ref.dest+'方向暂停服务。';
  }
  function use(t){
    const ref=t?.ref,m=TIDE_MARINA_FORM;
    if(!currentServices()?.includes(ref)||!target(ref))return '';
    switch(ref.action){
      case 'ticket':
        return '帆影码头 → '+TIDE_SITE.ports[1].name+'。在旁边的 02 柜台查询登船口。';
      case 'check':{
        const [x,z]=TIDE_FERRY.place(0);
        CITYUI.setWaypoint(m.axis,m.y0+m.d-.5,'帆影汇 · 南门',m.id,0,
          {x,y:z,name:'帆影码头 · 客轮登船口'});
        return '从南门沿有顶栈桥直行到登船口。';
      }
      case 'rail':{
        const level=G.inBuilding.level;
        if(!BAYRAIL.marinaBridgeOpen())return '轨道站厅暂停开放，请留意站内指引。';
        CITYUI.setWaypoint(m.axis,m.y0+.5,'帆影汇 · 轨道站厅',m.id,level,
          level===0?{x:m.axis,y:614.8,name:'帆影码头站 · 站厅电梯'}:null);
        if(ref.line)return trainText(ref)+'北侧进站。';
        return level===2?'沿北侧站厅进站。海湾线往主城或青岬岛，机场快线直达白帆机场。':
          '向北沿商场中轴直达站厅，乘电梯换乘海湾线或机场快线。';
      }
      case 'arrival':
        CITYUI.setWaypoint(m.axis,m.y0+.6,'帆影汇 · 候船厅入口',m.id,0);
        return '沿绿色线往南，通过中庭到 01 号柜台。';
      case 'departure':
        CITYUI.setWaypoint(m.axis,614.8,'帆影码头站 · 轨道电梯',m.id,0);
        return trainText(ref)+'往北乘轨道电梯。';
      case 'guide':
        return '1F 地铁与轮渡　 2F 购物廊　 3F 轨道站厅和餐饮　 4F 列车花园　 5F 航务会议';
      case 'biscuit':return TIDE_MARINA_ARCADE.food();
      case 'gardenRail':return TIDE_MARINA_GLASSHOUSE.watch(ref);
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
})();
