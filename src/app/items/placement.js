// 楼层布置仅执行一次。室外用建筑正门和站点作为现有锚点。
function loosePlacement({keys,conf,spawn,nearProps}){
  let interiors=[];
  function seed(){
    interiors=CITY3D.buildings.filter(b=>b.liveInterior);
    // The fruit that the interaction prompt refers to can roll off the tray.
    const tray=fixtureCenter(HOUSE_COFFEE);
    spawn('coffee-apple','apple',tray.x-.047,.422,tray.z-.015,'street',0);
    spawn('coffee-orange','orange',tray.x+.044,.422,tray.z+.006,'street',0);
    spawn('home-ball','ball',23.32,.016,15.08,'street');
    spawn('home-can','can',20.03,.012,16.06,'street');
    spawn('kitchen-bottle','bottle',25.32,.012,8.68,'street');
    // 水槽边的散件靠近厨房西墙，避开卫浴推拉门内的通道。
    spawn('sink-bucket','bucket',HX(13.41),.012,HY(3.28),'street');
    // Leave the two gate openings clear. Parcels and bottles rest on actual
    // support surfaces, so a shove can knock them off without a scripted fall.
    spawn('porch-cart','trolley',26.99,.017,21.1,'street');
    spawn('porch-parcel','carton',27.04,.177,21.1,'street',.017);
    spawn('porch-crate','crate',18.23,.015,20.57,'street');
    spawn('porch-bottle','bottle',18.34,.416,20.57,'street',.015);
    spawn('porch-can','can',18.15,.416,20.49,'street',.015);
    spawn('porch-bucket','bucket',20.34,.014,20.55,'street');
    spawn('yard-drum','drum',14.39,.015,20.64,'street');
    spawn('yard-drum2','drum',16.47,.015,20.57,'street');
    for(const [id,kind,u,v] of [['cone1','cone',22.2,57.5],['cone2','cone',54.2,57.5],
       ['crate','crate',121.9,55.6],['cart','trolley',34.7,53]]){
      const [x,z]=TIDE_SITE.world(u,v);
      spawn('apron-'+id,kind,x,.035,z,'street');
    }
    spawn('attic-parcel','carton',11.5,3.202,9.4,'attic');
  }
  function airportLoose(key,kind,source=null){
    const plan=CITYGAME.current()?.plan,tag='airport/'+key;
    if(!plan?.airport||keys.has(tag))return false;
    let x,z;
    if(source){
      if(!CITYDAMAGE.releaseCart(source))return false;
      x=source.x+source.w/2;z=source.y+source.h/2;
    }else{
      // Drop luggage beside the passenger, clear of the moving belt and walls.
      const u=rat.x/TILE,v=rat.y/TILE;
      for(let i=0;i<18;i++){
        const a=rat.ang+Math.PI*i/9;
        const tx=u+Math.cos(a)*.74,tz=v+Math.sin(a)*.74;
        if(isBlockedAt(tx*TILE,tz*TILE,12)||CONTACT3.nearOwners(tx,0,tz,.26,.48).size)continue;
        x=tx;z=tz;break;
      }
      if(x==null)return false;
    }
    const item=spawn(tag,kind,x,CITYGAME.floorBaseY()+.025,z);
    if(item&&kind==='trolley'){item.airportCart=true;item.action='推行李车';}
    return !!item;
  }
  // 在门厅或楼梯另一侧也能看见的物件，从初次接近时起就由同一层的散件库存管理。
  function furnishPlan(b,level){
    const {loose,y:base}=b.floors[level];
    if(!loose)return;
    const scope=b.id+':'+level,tag=scope+'/loose';
    if(keys.has(tag))return;
    keys.add(tag);
    const floor=BuildingDamage.floor(b.id,level);
    for(const [i,{kind,x,z}] of loose.entries()){
      if(!floor?.lost(x,z))spawn(tag+'/'+i,kind,x,base,z,scope,base);
    }
  }
  function visibleBuildings(x,z){
    if(G.floor)return;
    const b=G.inBuilding?.building;
    // 两翼通过玻璃连廊同时可见。不能让先登记的街对面场馆抢走另一翼的散件预览。
    if(b&&!b.liveInterior)return;
    const views=interiors.filter(v=>(b?v===b||b.hospital&&v.hospital:
      Math.hypot(x-v.x0-v.w/2,z-v.y0-v.d/2)<(v.museum?68:v.hospital?54:38))&&!BuildingDamage.ruined(v.id));
    if(!views.length)return;
    for(const view of views)for(let i=0;i<view.floors.length;i++)furnishPlan(view,i);
    return views;
  }
  function furnish(x,z,base,scope){
    if(rat.deck||BAYRAIL.active()||rat.stairway||G.inBuilding?.riding||G.floor)return;
    const plan=CITYGAME.current()?.plan;
    // 主场只放比赛用球。它在近景进入本地物理求解范围时由比赛进程交接。
    if(plan&&G.inBuilding.building.floors[plan.level]?.loose)return furnishPlan(G.inBuilding.building,plan.level);
    if(plan?.airport||plan?.musicHall)return;
    if(plan){
      const tag=scope+'/loose';
      if(keys.has(tag))return;
      if(G.inBuilding?.building.complex&&!plan.newBay){
        const viable=(MAP[0].free||[]).filter(p=>Math.hypot(p.x+.5-x,p.y+.5-z)>1.7 &&
        p.x>plan.x0+1 && p.y>plan.y0+1 && p.x<plan.x0+plan.w-2 && p.y<plan.y0+plan.h-2);
        // Select a straight stretch of shop aisle with clear space behind the handle.
        const lanes=viable.filter(p=>{
          for(let dx=-1;dx<=2;dx++){
            const px=p.x+.5+dx,pz=p.y+.5;
            if(isBlockedAt(px*TILE,pz*TILE,15)||CONTACT3.nearOwners(px,0,pz,.35,.72).size)return false;
          }
          return true;
        });
        if(lanes.length){
          const p=lanes.sort((a,b)=>Math.hypot(x-a.x,z-a.y)-Math.hypot(x-b.x,z-b.y))[0];
          spawn(tag,'shopping',p.x+.5,base+.02,p.y+.5);
          spawn(tag+'/box','carton',p.x+1.52,base+.02,p.y+.5);
          spawn(tag+'/ball','ball',p.x+2.22,base+.02,p.y+.54);
          return;
        }
      }
      // Place once per floor, with room for both landing approaches. The
      // service areas have heavier cargo, living spaces mostly small clutter.
      const options=plan.newBay&&plan.level===1?['carton','bottle','carton']:
        G.inBuilding?.building.complex&&!(plan.newBay&&plan.level>=5)?['shopping','carton','ball']:({
        office:['carton','can','bottle'],restaurant:['bottle','bucket','orange'],
        hotel:['trolley','carton','bucket'],retail:['trolley','crate','carton'],
        industrial:['drum','crate','drum','bucket'],mechanical:['drum','bucket','crate'],
        parking:['cone','drum','cone'],gym:['ball','bottle'],lobby:['bucket','carton'],
        school:['ball','can'],apartment:['can','apple','bucket']
      })[plan.program]||['can','carton'];
      const free=MAP[0].free||[],count=Math.min(options.length,1+Math.floor(free.length/24));
      const reserved=[plan.stairs,plan.elevator,plan.exit].filter(Boolean);
      const occupied=[];
      for(let i=0;i<free.length&&occupied.length<count;i++){
        const p=free[(i+plan.level*17)%free.length],u=p.x+.5,v=p.y+.5;
        // Keep loose stock in the retail aisles, off the garage crossing,
        // commercial lift landing and the two rail connections.
        if(plan.newBay&&(plan.level<2&&(v<218||v>221||u>617)||
            v>=228&&u>=621&&u<=631||plan.level>=5&&u>613&&u<626||plan.bayPoints.some(a=>
              Math.hypot(plan.x0+a.gx-u,plan.y0+a.gz-v)<1.85)))continue;
        if(p.x<=plan.x0||p.y<=plan.y0||p.x>=plan.x0+plan.w-1||p.y>=plan.y0+plan.h-1||
           Math.hypot(u-x,v-z)<1.7||reserved.some(s=>Math.abs(u-s.x)<(s.w||1)*.5+.66&&
           Math.abs(v-s.y)<(s.h||1)*.5+1.45)||occupied.some(q=>Math.hypot(q.x-u,q.z-v)<1.56))continue;
        const n=occupied.length,kind=options[n],r=Math.hypot(conf[kind][0],conf[kind][2])*.5+.06;
        if(CONTACT3.blocked(u*TILE,v*TILE,r*TILE,0,conf[kind][1]+.04)||
           CONTACT3.nearOwners(u,0,v,r,conf[kind][1]).size)continue;
        occupied.push(spawn(tag+'/'+n,kind,u,base+.02,v));
      }
      keys.add(tag);
      return;
    }
    if(x<WORLD_W&&z<WORLD_H)return;
    function open(px,pz,radius){
      const i=Math.floor(px),j=Math.floor(pz);
      return !newBayRoads.site(px,pz)&&['y','c','a','g','z','x'].includes(MAP[0].grid[j]?.[i])&&
        !STREET_SPACE.clearway(i,j)&&!SpawnSites.road(px,pz)&&!isBlockedAt(px*TILE,pz*TILE,16)&&
        !CONTACT3.nearOwners(px,0,pz,.46,.9).size&&!nearProps(px,0,pz,radius,scope).length;
    }
    // Props are paired with appropriate existing façades. No random spawn
    // on a carriageway, a stair, a station entrance or a pedestrian crossing.
    for(const b of CITY3D.allBuildings){
      const e=b.entrance;
      if(!e||b.airport||Math.abs(x-e.x)>18||Math.abs(z-e.y)>18||CITYBREACH.ruined(b.id))continue;
      const tag='street/'+b.id;
      if(keys.has(tag))continue;
      const pick=hash(b.x0,b.y0);
      const freight=['warehouse','factory','industrial','parking'].includes(b.kind);
      const foodAlley=!freight && (b.use==='restaurant'||b.district==='commercial'||b.kind==='shop') && pick<.36;
      if(!freight&&!foodAlley&&pick>.65)continue;
      const kind=(freight||foodAlley)?'drum':b.complex?'shopping':['can','bottle','carton','bucket','cone','trolley'][Math.floor(pick*9)%6];
      const horizontal=e.y<=b.y0||e.y>=b.y1;
      const side=pick>.23?1:-1;
      for(const off of [2.7,-2.65,3.65]){
        const px=e.x+.5+(horizontal?side*off:(e.x<=b.x0?-1.12:1.12));
        const pz=e.y+.5+(horizontal?(e.y<=b.y0?-1.12:1.12):side*off);
        if(!open(px,pz,2.8))continue;
        spawn(tag,kind,px,CONTACT3.heightAt(px,pz)+.01,pz);break;
      }
    }
    // 地铁站入口侧旁与枢纽广场补充可踢动的滚动油桶，方便玩家引爆车流或车站结构
    for(const st of CITY3D.stations||[]){
      const e=st.entrance;
      if(!e||st.id==='marina'||st._entryRuined||Math.abs(x-e.x)>18||Math.abs(z-e.y)>18)continue;
      const tag='station-drum/'+st.id;
      if(keys.has(tag))continue;
      const pick=hash(e.x*13,e.y*17);
      const side=pick>.5?1:-1;
      for(const [ox,oz] of [[side*3.6,1.2],[-side*3.6,1.2],[side*3.6,-1.4],[1.4,side*3.6]]){
        const px=e.x+.5+ox,pz=e.y+.5+oz;
        if(!open(px,pz,2.6))continue;
        spawn(tag,'drum',px,CONTACT3.heightAt(px,pz)+.01,pz);break;
      }
    }
  }
  return {seed,airportLoose,furnish,visibleBuildings};
}
