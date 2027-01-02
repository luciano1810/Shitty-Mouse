// 定损在失稳时提交一次。动画完成后保留真实残骸，落点影响道路、高架、站台与相邻楼栋。
function buildingCollapse({point,domino}){
  const collapsing=[];
  function crush(job,at,r){
    Evidence.within(job.cause,impact,job,at,r);
  }
  function impact(job,at,r){
    const {height,fromRat,dir}=job;
    const street=WorldManager.layer()==='street';
    if(street){
      WRECK3.plume(at,'dust',2.2,2.35);
      WRECK3.scatter({...at,y:1.1},'stone',16,1.65);
      WRECK3.scar(at,'stone');
    }
    let roadAt=at;
    if(!CITY3D.bridgeAt(at.x,at.z)&&!CR3.carriageAt(at.x,at.z)&&MAP[0].grid[Math.floor(at.z)]?.[Math.floor(at.x)]!=='='){
      const ux=Math.cos(dir),uz=Math.sin(dir),span=Math.min(2.1,r*.8);
      for(const s of [1,-1,2,-2]){
        if(Math.abs(s)>span)continue;
        const px=at.x+ux*s,pz=at.z+uz*s;
        if(CR3.carriageAt(px,pz)||MAP[0].grid[Math.floor(pz)]?.[Math.floor(px)]==='='){
          roadAt={...at,x:px,z:pz};break;
        }
      }
    }
    RoadDamage.blast(roadAt,Math.min(4.6,r),1.78);
    const deck=CITYDECK.below(at.x,at.z,Math.max(height,12));
    if(deck&&deck.y>=2.2&&deck.y<=height+1.5)
      RoadDamage.blast({...at,y:deck.y+.4,base:deck.y},4.6,1.85);
    BAYTRACK.blastAt({...at,y:Math.min(height,8),base:Math.min(height,7)},Math.max(3.6,r),1.82,fromRat);
    CITYDAMAGE.area(at,r,fromRat,{blast:1.75,amount:20,cars:true,guards:true,facades:0});
    if(street)CollapseMotion.shock(at,r,dir,WorldManager.playerBase(),NpcSafety.sameLevel);
    domino(job,at,r);
  }
  function finalize(job){
    const {b,rec,p}=job;
    BuildingFall.restore(job.view);
    Openings.ruin(rec);
    CollapseMotion.corridor(job,1,crush);
    Ruins.collapse(b,false,job.dir);
    if(WorldManager.layer()==='street'&&Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<48){
      G.shake=Math.max(G.shake,1.28);G.shakeT=.52;
      G.hitStop=Math.max(G.hitStop||0,.046);
      C3.kick(1.45,.42);
      sfx.crashBreak();addNoise(31,p.x*TILE,p.z*TILE);
    }
  }
  function collapse(rec,{h,indirect,fromRat,wave=false,chainDepth=0}){
    const {b}=rec;
    rec.ruined=true;
    Openings.removeBlock(rec);
    if(G.inBuilding?.id===b.id){
      const height=CITYGAME.floorBaseY()+(b.airport&&G.inBuilding.level===1?TIDE_T1.deck(rat.y/TILE-b.y0,rat.x/TILE-b.x0):0);
      if(b.airport)TIDE_FRAME.transfer(rat,false);
      CITYGAME.leaveBuilding({collapse:true});
      rat.vx=rat.vy=rat.dashT=0;
      if(height>.01)G.fall={height,speed:0};
    }
    CITYUI.invalidateDamage(b);
    const centre=b.airport?{x:b.cx,z:b.cy}:{x:(b.x0+b.x1+1)/2,z:(b.y0+b.y1+1)/2};
    if(!wave)AccidentTime.start({...centre,scope:'street'},36);
    CITYDAMAGE.record('building',centre,indirect,fromRat,rec);
    if(wave || b.airport || b.marina || b.newBay || b.wanxinli || b.jinghu || (b.skyline||b.hospital||b.tvTower||b.policeStation||b.museum)){
      Openings.ruin(rec);
      Ruins.collapse(b,wave);
      if(b.airport)TIDE_STRUCTURE.collapse();
      if(b.marina)TIDE_MARINA.collapse();
      return;
    }
    const motion=CollapseMotion.begin(b,centre,h);
    const {topple}=motion,p=point(b,h);
    const nearPlayer=WorldManager.layer()==='street' && Math.hypot(centre.x-rat.x/TILE,centre.z-rat.y/TILE)<165;
    const view=nearPlayer?BuildingFall.begin(b):null;
    const job={...motion,rec,p,view,chainDepth,fromRat,cause:Evidence.active};
    if(!view){finalize(job);return;}
    collapsing.push(job);
    if(Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<48){
      G.shake=Math.max(G.shake,.88);G.shakeT=.45;
      C3.kick(.92,.32);
      CITY_NEWS.breaking((b.name||'楼房')+(topple?'正在向受损侧倾倒！':'结构失稳正在坍塌！'),
        '现场剧烈震动，周边市民紧急避让',{topic:'building',where:b.name||'潮湾市'});
      sfx.crashBreak();addNoise(26,p.x*TILE,p.z*TILE);
    }
    for(let k=0;k<6;k++){
      const a=k*Math.PI/3;
      WRECK3.plume({x:centre.x+Math.cos(a)*b.w*.45,z:centre.z+Math.sin(a)*b.d*.45,y:.35,base:0,scope:'street'},'dust',1.9,1.85);
    }
  }
  function advance(dt){
    if(dt<=0)return;
    for(let i=collapsing.length-1;i>=0;i--){
      const job=collapsing[i];
      const pose=CollapseMotion.advance(job,dt);
      if(!pose){
        collapsing.splice(i,1);
        finalize(job);
        continue;
      }
      const {lean,drop,shudder,progress}=pose;
      BuildingFall.move(job.view,job.cx,job.cz,job.dir,lean,drop,shudder);
      CollapseMotion.corridor(job,progress,crush);
      const floorStep=3.2;
      while(drop>=job.nextFloor*floorStep && job.nextFloor<=14){
        job.nextFloor++;
        if(WorldManager.layer()==='street' && Math.hypot(job.cx-rat.x/TILE,job.cz-rat.y/TILE)<68){
          const {w,d}=job.b;
          for(let k=0;k<4;k++){
            const a=job.dir+k*Math.PI*.5+.35*job.nextFloor;
            const px=job.cx+Math.cos(a)*w*.52,pz=job.cz+Math.sin(a)*d*.52;
            WRECK3.plume({x:px,z:pz,y:.34,base:0,scope:'street'},'dust',2.15,2.25);
            WRECK3.scatter({x:px,z:pz,y:1.2,base:0,scope:'street',dx:Math.cos(a),dz:Math.sin(a)},k%2?'glass':'stone',8,1.45);
          }
          TideDynamics.emit('collapse',{x:job.cx+Math.cos(job.dir)*w*.38,y:Math.max(1.4,job.height-drop)*.45,
            z:job.cz+Math.sin(job.dir)*d*.38,base:0,scope:'street',dx:Math.cos(job.dir),dz:Math.sin(job.dir)},12,Math.min(9,w));
          if(Math.hypot(job.cx-rat.x/TILE,job.cz-rat.y/TILE)<36)G.shake=Math.max(G.shake,.55);
        }
      }
    }
  }
  function reset(){
    for(const job of collapsing)BuildingFall.restore(job.view);
    collapsing.length=0;
  }
  return {collapse,advance,reset,isCollapsing:id=>collapsing.some(job=>job.b.id===id),
    get count(){return collapsing.length;}};
}
