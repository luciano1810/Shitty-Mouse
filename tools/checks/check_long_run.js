// A03 (软件侧): 连续 3,200+ 帧跨 8 个巡游点、进出 20+ 栋建筑（反复触发 12 份缓存淘汰）、
// 切换天气/火灾/奇遇/轨道并执行重开，确认零 NaN/Inf、抽查实体数量上限和重开状态。
(()=>{
  'use strict';
  tideBoot();
  const tick=(dt=1/30,cmds=[])=>JSON.parse(tideTick(dt,JSON.stringify(cmds)));
  tick(1/30,[['start','home']]);
  assert.equal(G.running,true);

  const stops=[
    ['oldtown',55,55],
    ['commercial',230,150],
    ['downtown',610,200],
    ['mirror',220,470],
    ['marina',840,560],
    ['sail',1280,170],
    ['airport',1160,640],
    ['oldtown',62,58]
  ];
  const buildingIds=[];
  const addUnique=id=>{if(id&&!buildingIds.includes(id)&&CITY3D.getBuilding(id))buildingIds.push(id);};
  addUnique('xinwancheng');
  addUnique(TIDE_MARINA_FORM.id);
  addUnique(TIDE_SITE.terminal.id);
  for(const b of CITY3D.allBuildings){
    if(buildingIds.length>=22)break;
    if(b.floorCount>=2&&!b.legacy&&b.kind!=='landmark')addUnique(b.id);
  }
  assert.ok(buildingIds.length>=20,'应有至少 20 栋可进出建筑用于循环淘汰缓存');

  let frames=0,visits=0,firesLit=0;
  let maxNpcs=0,maxCats=0,maxCars=0,maxFires=0,maxPoops=0,maxFoods=0;

  function checkFinite(tag){
    assert.ok(Number.isFinite(rat.x)&&Number.isFinite(rat.y)&&Number.isFinite(rat.jumpY||0),tag+' 玩家坐标非有限');
    assert.ok(Number.isFinite(G.t)&&Number.isFinite(G.pursuit.loss),tag+' 全局状态非有限');
    for(const n of G.npcs)assert.ok(Number.isFinite(n.x)&&Number.isFinite(n.y),tag+' NPC 坐标非有限');
    for(const c of G.cats)assert.ok(Number.isFinite(c.x)&&Number.isFinite(c.y),tag+' 猫坐标非有限');
    for(const v of G.cars)assert.ok(Number.isFinite(v.x)&&Number.isFinite(v.y),tag+' 车辆坐标非有限');
    maxNpcs=Math.max(maxNpcs,G.npcs.length);
    maxCats=Math.max(maxCats,G.cats.length);
    maxCars=Math.max(maxCars,G.cars.length);
    maxFires=Math.max(maxFires,G.fires.length);
    maxPoops=Math.max(maxPoops,G.poops.length);
    maxFoods=Math.max(maxFoods,G.foods.length);
    assert.ok(G.npcs.length<=260,tag+' NPC 数量异常增长: '+G.npcs.length);
    assert.ok(G.cats.length<=80,tag+' 猫数量异常增长: '+G.cats.length);
    assert.ok(G.cars.length<=120,tag+' 车辆数量异常增长: '+G.cars.length);
    assert.ok(G.fires.length<=220,tag+' 火点数量异常增长: '+G.fires.length);
    for(const p of G.poops)assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y),tag+' 污迹坐标非有限');
    assert.ok(G.foods.length<=260,tag+' 食物数量异常增长: '+G.foods.length);
  }

  for(let s=0;s<stops.length;s++){
    const [tag,tx,tz]=stops[s];
    CITYGAME.goto(tx,tz);
    // 切换天气模式
    if(G.weather){
      G.weather.rain=s%3===1?.85:0;
      G.weather.wetness=s%3===1?.8:s%3===2?.4:0;
      G.weather.snowCover=s%3===2?.55:0;
    }
    // 每个街区运行 300 帧（包含街面运动、奇遇、火势、轨道推进）
    for(let i=0;i<300;i++){
      if(i===60){
        const f=TideFire.light({x:rat.x/TILE+1.5,z:rat.y/TILE,base:playerGround(),scope:'street'},12,false);
        if(f)firesLit++;
      }
      tick(1/30,i%20===0?[['key','KeyW',true]]:i%20===10?[['key','KeyW',false]]:[]);
      frames++;
      if(i%100===99)checkFinite(`${tag}:${i}`);
    }
    // 进出多栋建筑，反复触发 12 份室内缓存淘汰与重建
    for(let k=0;k<3;k++){
      const id=buildingIds[(s*3+k)%buildingIds.length];
      const b=CITY3D.getBuilding(id);
      const lv=id==='xinwancheng'?5:id===TIDE_SITE.terminal.id?1:Math.min(b.floorCount-1,b.streetLevel||0);
      if(CITYGAME.enterBuilding(id,lv)){
        visits++;
        for(let j=0;j<35;j++){
          tick(1/30);
          frames++;
        }
        checkFinite(`in:${id}:${lv}`);
        CITYGAME.leaveBuilding();
        for(let j=0;j<10;j++){tick(1/30);frames++;}
      }
    }
  }
  assert.ok(frames>=3200,'总运行帧数应 >= 3200，实得 '+frames);
  assert.ok(visits>=20,'应实际进出 >= 20 次建筑，实得 '+visits);
  assert.ok(firesLit>0,'巡游期间应至少点燃过火源');

  // 清理奇遇与重开验收
  gameOver('cat');
  const restarted=tick(1/30,[['again',false]]);
  assert.equal(restarted.mode,'play');
  assert.equal(G.inBuilding,null);
  assert.equal(G.fires.length,0);
  assert.equal(G.pursuit.loss,0);
  checkFinite('after-restart');
  console.log(`long_run: ${frames} frames, ${visits} building visits, max(npc=${maxNpcs},cat=${maxCats},car=${maxCars},fire=${maxFires},poop=${maxPoops},food=${maxFoods})`);
})();
