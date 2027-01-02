// node tools/checks/verify_wildlife.cjs tools/checks/check_roofs.js
(()=>{
  if(!R3.scene)R3.init();
  W3.build(R3.scene);
  CITYDECK.build(CITY3D);
  CITYGAME.build(R3.scene);
  CONTACT3.bindLegacy();
  G.running=true;G.over=false;G.floor=0;rat.deck=null;
  const street=MAP[0];
  // 从街面仰视露台应有实体板底，二楼露台和栏杆外的街面仍露天。
  for(let x=TERRACE.x0+.5;x<=TERRACE.x1+.5;x++){
    for(let z=TERRACE.r0+.5;z<=TERRACE.r1+.5;z++){
      assert.ok(W3.slabs.some(b=>Math.abs(x-b.x)<b.hw && Math.abs(z-b.z)<b.hd &&
        b.low===W3.wallHeight && b.high>b.low && b.high<=FLOOR1_Y));
      assert.ok(Number.isFinite(W3.ceilingAt(x,z,0)));
      assert.equal(W3.ceilingAt(x,z,1),Infinity);
    }
    assert.equal(W3.ceilingAt(x,TERRACE.r1+1.5,0),Infinity);
  }
  // 老城独立屋面，含出生老宅的阁楼顶、住宅、超市及挑高商场。
  assert.equal(W3.oldRoofs.length,1+RESIDENCES.length+SUPERMARKETS.length+LOT_PLAN.flat().filter(k=>k==='mall').length);
  for(const r of W3.oldRoofs){
    const a=r.ladder;
    assert.ok(a,'street ladder '+r.b.id);
    assert.ok(!BLOCK.has(street.grid[Math.floor(a.z)][Math.floor(a.x)]));
    rat.x=a.x*TILE;rat.y=a.z*TILE;rat.jumpY=0;
    assert.equal(ROOFS3.entry(),null,'梯脚没有上楼提示 '+r.b.id);
    assert.ok(!ROOFS3.hatch(r.b)&&!ROOFS3.visit(r.b),'黄梯不能传送上屋顶');
    assert.equal(rat.deck,null);
    assert.equal(rat.x,a.x*TILE);assert.equal(rat.y,a.z*TILE);
    const dx=a.part.x-a.x,dz=a.part.z-a.z;
    rat.vx=dx*4*TILE;rat.vy=dz*4*TILE;
    rat.jumpY=r.base-.3;
    assert.equal(ROOFS3.approach(.15),false,'low jump blocked');
    rat.jumpY=r.base+.09;
    assert.ok(ROOFS3.approach(.15),'clear roof '+r.b.id);
    assert.equal(rat.deck.roof.b.id,r.b.id);
    assert.ok(!rat.deck.air);
    rat.vx=rat.vy=rat.jumpVy=0;
    for(let n=0;n<25;n++){updateJump(.016);CITYDECK.move(rat,.016);}
    assert.equal(rat.jumpY,0);
    assert.ok(Math.abs(rat.deck.y-r.base)<.07);
    assert.ok(ROOFS3.land(a.part.x,a.part.z,a.part.top+.1,a.part.top-.1));
    assert.notEqual(ROOFS3.offer()?.ref,a.part,'梯顶没有下楼提示');
    ROOFS3.use({kind:'roofAction',ref:a.part});
    assert.equal(rat.deck?.roof,r,'黄梯不能传送回街面');
    const device=r.items.find(o=>o!==a.part);
    assert.ok(device&&ROOFS3.land(device.x,device.z,device.top+.1,device.top-.1));
    assert.equal(ROOFS3.offer()?.ref,device,'屋顶设备仍可互动');
    rat.deck=null;
  }
  // 实际生成的街屋、大楼和斜瓦屋顶，检查高处落地、停留、再起跳与检修口返回。
  const homes=CITY3D.infill.filter(b=>ROOFS3.available(b));
  const home=homes.find(b=>ROOFS3.roof(b).items.some(o=>o.kind==='fan')&&
    ROOFS3.roof(b).items.some(o=>o.kind==='hatch'));
  const pitched=homes.find(b=>{
    const r=ROOFS3.roof(b);
    return r.items.some(o=>o.kind==='hatch') && r.shape(b.x0+b.w/2,b.y0+b.d/2)>b.height+1;
  });
  const tower=CITY3D.buildings.find(b=>b.floorCount>2&&ROOFS3.available(b)&&
    ROOFS3.roof(b)?.items.some(o=>o.kind==='hatch'));
  assert.ok(home&&pitched&&tower,'flat, pitched and multi-storey roofs');
  const layouts=new Set(homes.map(b=>ROOFS3.roof(b).items.map(o=>o.kind).join(',')));
  assert.ok(layouts.size>1,'varied roof furnishings');
  for(const b of [home,pitched,tower]){
    const r=ROOFS3.roof(b),gate=r.items.find(o=>o.kind==='hatch');
    rat.x=gate.x*TILE;rat.y=gate.z*TILE;
    rat.deck=null;rat.jumpY=rat.jumpVy=0;
    G.fall={height:gate.top+1,speed:1};
    for(let i=0;i<60&&G.fall;i++)updateFall(.016);
    assert.equal(G.fall,null);
    assert.equal(rat.deck?.roof?.b.id,b.id);
    const h=rat.deck.y;
    for(let i=0;i<30;i++){updateJump(.016);CITYDECK.move(rat,.016);}
    assert.equal(rat.deck.y,h);
    assert.equal(ROOFS3.offer()?.ref.kind,'hatch');
    rat.stamina=CFG.staminaMax;rat.jumpBuf=.1;
    updateJump(.016);
    assert.ok(rat.jumpVy>0,'can jump from roof');
    for(let i=0;i<70;i++)updateJump(.016);
    assert.equal(rat.jumpY,0);
    assert.equal(rat.deck.y,h);
    ROOFS3.use(ROOFS3.offer());
    assert.equal(G.inBuilding?.id,b.id);
    assert.ok(ROOFS3.visit(b));
    assert.equal(G.inBuilding,null);
    assert.equal(rat.deck.y,h);
    rat.deck=null;
  }
  const fan=ROOFS3.roof(home).items.find(o=>o.kind==='fan');
  assert.ok(ROOFS3.land(fan.x,fan.z,fan.top+.1,fan.top-.1));
  const below=ItemStore.gift('cheese',rat.x,rat.y);
  updateFoods(.03);
  assert.ok(G.foods.includes(below),'站在屋顶不能隔层吃掉正下方的食物');
  assert.ok(canPickUpFood(rat,{...below,deckY:rat.deck.y}),'同一屋面上的掉落物可拾取');
  ItemStore.take(below);
  const action=ROOFS3.offer();
  assert.equal(action.ref.kind,'fan');
  ROOFS3.use(action);
  assert.ok(rat.jumpVy>8);
  rat.jumpY=rat.jumpVy=0;
  assert.notEqual(ROOFS3.offer()?.ref.kind,'fan','cooldown');
  rat.deck=null;
  // 从外侧越过屋檐，脚底世界高度不能突变。
  rat.x=(home.x0-.2)*TILE;rat.y=(home.y0+.5)*TILE;
  rat.vx=4*TILE;rat.vy=0;rat.jumpY=home.height+2;
  const feet=WorldManager.playerBase()+rat.jumpY;
  assert.ok(CITYDECK.move(rat,.1));
  assert.equal(rat.deck?.roof?.b.id,home.id);
  assert.ok(!rat.deck.air && Math.abs(rat.jumpY+rat.deck.y-feet)<.001);
  rat.vx=-4*TILE;CITYDECK.move(rat,.1);
  assert.ok(rat.deck.air);
  rat.deck=null;rat.vx=rat.jumpY=rat.jumpVy=0;
  const roofs=CITY3D.allBuildings.filter(b=>b.production==='standard' && b.enterable!==false && b.floors?.at(-1)?.program==='roof' && !b.airport && !b.marina);
  const checked=new Set();
  for(const b of roofs){
    const lv=b.floors.length-1,thin=!!FloorPlans.generate(b,lv).meta.thinWalls;
    if(checked.has(thin))continue;
    assert.ok(CITYGAME.enterBuilding(b.id,lv));
    const p=CITYGAME.current().plan;
    for(const panel of p.panels.values()){
      if(!panel.parapet)continue;
      const {tx:i,tz:j}=panel;
      const dx=i===p.x0?-1:i===p.x1?1:0,dz=j===p.y0?-1:j===p.y1?1:0;
      if(BLOCK.has(street.grid[j+dz]?.[i+dx]))continue;
      const x=i+.5+dx*(thin?.5:0),z=j+.5+dz*(thin?.5:0);
      rat.ang=Math.atan2(dz,dx);rat.vx=dx*120;rat.vy=dz*120;
      for(const h of [0,.4,.94]){
        rat.jumpY=h;rat.jumpVy=-.2;
        rat.x=(x-dx*.8)*TILE;rat.y=(z-dz*.8)*TILE;
        CONTACT3.move(rat,dx*.9*TILE,dz*.9*TILE,11);
        const across=(rat.x/TILE-x)*dx+(rat.y/TILE-z)*dz;
        if(h<.9)assert.ok(across<0,'walking and low jumps stay inside');
        else if(across>0){
          const height=CITYGAME.floorBaseY()+h;
          assert.ok(CITYGAME.jumpOffRoof());
          assert.equal(G.inBuilding,null);
          assert.equal(MAP[0],street);
          assert.equal(G.fall.height,height);
          assert.equal(rat.jumpY,0);
          for(let n=0;n<600&&G.fall;n++)updateFall(.016);
          assert.equal(G.fall,null);
          checked.add(thin);
        }
      }
      if(checked.has(thin))break;
    }
    if(G.inBuilding)CITYGAME.leaveBuilding();
    if(checked.size===2)break;
  }
  assert.ok(checked.size,'no accessible roof tested');
  for(const b of roofs)assert.ok(checked.has(!!FloorPlans.generate(b,b.floors.length-1).meta.thinWalls),'each roof layout');

  // C02: 完整楼板/露台/封闭地下站厅上方爆炸与火焰不能穿透楼板误伤另一层物体。
  {
    const tx=TERRACE.x0+2.5,tz=TERRACE.r0+.5;
    const roofObj={id:'c02:terrace',family:'props',type:'bench',scope:'street',
      box:{x0:tx-.4,x1:tx+.4,y0:FLOOR1_Y,y1:FLOOR1_Y+.9,z0:tz-.3,z1:tz+.3}};
    const metroObj={id:'c02:metro',family:'props',type:'bench',scope:'metro',
      box:{x0:tx-.4,x1:tx+.4,y0:-.9,y1:-.2,z0:tz-.3,z1:tz+.3}};
    const openObj={id:'c02:open',family:'props',type:'sign',scope:'metro',
      box:{x0:tx-.4,x1:tx+.4,y0:-.1,y1:1.6,z0:tz-.3,z1:tz+.3}};
    const oldQuery=CITYPARTS.query;
    const oldApproach=CITY3D.stationApproachAt;
    CITYPARTS.query=(qx,qy,qz,r,up,sc)=>sc==='metro'?[metroObj,openObj]:[roofObj];
    CITY3D.stationApproachAt=()=>false;
    try{
      const hitBlast=CITYDAMAGE.targets({x:tx,z:tz,base:0,y:.2,scope:'street'},3,{blast:2});
      assert.ok(!hitBlast.has(roofObj),'街面爆炸不应穿透完整露台楼板命中二楼物体');
      assert.ok(!hitBlast.has(metroObj),'街面爆炸不应穿透楼板命中封闭地下物体');
      assert.ok(!hitBlast.has(openObj),'非露天站口区域的地下物体不应受街面爆炸波及');
      CITY3D.stationApproachAt=()=>true;
      const hitOpen=CITYDAMAGE.targets({x:tx,z:tz,base:0,y:.2,scope:'street'},3,{blast:2});
      assert.ok(hitOpen.has(openObj),'露天同高度站口设施仍应被街面爆炸命中');
      CITY3D.stationApproachAt=()=>false;
      const hitHeat=CITYDAMAGE.targets({x:tx,z:tz,base:0,y:.2,scope:'street'},3,{heat:true});
      assert.ok(!hitHeat.has(roofObj),'街面火焰不应穿透完整露台楼板加热二楼物体');
      assert.ok(!hitHeat.has(metroObj),'街面火焰不应穿透楼板加热封闭地下物体');
    }finally{
      CITYPARTS.query=oldQuery;
      CITY3D.stationApproachAt=oldApproach;
    }
  }
})();
