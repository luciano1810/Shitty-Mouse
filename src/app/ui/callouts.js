// 目标在镜头背面时仍要提供方向。普通对白只投影画面附近的可见人物。
function storyTarget(camera){
  const m=TideStory.activeMarker();
  if(!m)return null;
  const dist=Math.hypot(m.x-rat.x/TILE,m.z-rat.y/TILE);
  const maxD=G.inBuilding?999:(m.maxDist||45);
  if(dist>maxD)return null;
  const alpha=G.inBuilding?1:clamp((maxD-dist)/6,0,1);
  if(alpha<=.04)return null;
  const gy=G.inBuilding?CITYGAME.floorBaseY():streetGround(m.x*TILE,m.z*TILE);
  const screen=camera?ScreenProjection.point(camera,m.x,gy+(m.y||1.8),m.z):{sx:null,sy:null,behind:false};
  return {x:+m.x.toFixed(2),z:+m.z.toFixed(2),label:m.label||'目标',dist:Math.max(1,Math.round(dist)),
    alpha:+alpha.toFixed(2),pinned:!!m.pinned,destroy:!!m.destroy,...screen};
}

function visibleSpeech(camera){
  const bubbles=[];
  const {x:cx,z:cz}=camera.position;
  const floor=G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:null;
  function add(txt,x,y,z,dist,maxR,life,loud,margin,seat){
    const alpha=Math.min(1,life/.38)*clamp((maxR-dist)/6,0,1);
    if(alpha<=.04)return;
    let point=ScreenProjection.point(camera,x,y,z,margin);
    // 车内低机位常看不到头顶。画外的车内喊话标明身份，乘客和司机各留一行。
    if(!point&&seat){
      const driver=seat===BusCabin.driver;
      txt=(driver?'司机':'乘客')+' · '+txt;
      point={sx:innerWidth*.5,sy:innerHeight*(driver?.29:.39)};
    }
    if(!point)return;
    bubbles.push({txt,sx:point.sx,sy:point.sy,dist:+dist.toFixed(1),alpha:+alpha.toFixed(2),loud});
  }
  function speak(list){
    for(const n of list){
      if(!n.bubble||n.dead||n.state==='dead'||n._vanBubbleSuppressed)continue;
      if(n.rail?!n.railCanSee:n.floor!=null&&n.floor!==G.floor)continue;
      const {life}=n.bubble;
      const txt=n.bubble.txt.trim();
      if(life<=.02||!txt)continue;
      const x=n.x/TILE,z=n.y/TILE,d=Math.hypot(x-cx,z-cz);
      const loud=!!n._megaphone,maxR=loud?46:26;
      if(d>maxR||(!loud&&d>9&&!lineOfSight(rat.x,rat.y,n.x,n.y)))continue;
      const base=n.deckY??n.vehicleSeat?.y??floor??streetGround(n.x,n.y);
      const y=base+1.88*(n.look?.scale||1)-(n.seatMix||0)*.34+.18;
      add(txt,x,y,z,d,maxR,life,loud,1.08,n.vehicleSeat?.vehicle?.bus&&n.vehicleSeat.seat);
    }
  }
  speak(G.npcs);
  speak(G.owners);
  if(BusRide.active())speak(rat.ride.car.bus.passengers);
  if(BAYRAIL.active())speak(BAYRAIL.actors().people);
  const van=Chapter2Arcade.vanBubble();
  if(van)add(van.txt,van.x,van.y,van.z,Math.hypot(van.x-cx,van.z-cz),van.maxR,1,true,1.15);

  // 扩音器优先保留，近处的气泡最后绘制。
  const priority=(a,b)=>Number(b.loud)-Number(a.loud)||a.dist-b.dist;
  if(bubbles.length>8){
    bubbles.sort(priority);
    bubbles.length=8;
  }
  return bubbles.sort((a,b)=>priority(b,a));
}
