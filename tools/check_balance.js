// node tools/verify_wildlife.cjs tools/check_balance.js
(()=>{
  'use strict';
  function start(){
    G3.started=true;
    G.running=true;
    G.over=false;
    PURSUIT.reset();
    Casebook.reset();
    return G.pursuit;
  }
  const {record,tiers}=PURSUIT;
  const limits=[0,50000,180000,450000,800000,1600000];
  const roles=['cat','broom','vacuum','thrower','agent','army'];
  assert.deepEqual(tiers.map(t=>t.min),limits);
  assert.deepEqual(tiers.map(t=>t.role),roles);
  assert.equal(start().level,1);
  assert.ok(PURSUIT.unlocked('cat') && peopleCanHunt());
  for(const [i,min] of [15000,70000,150000].entries()){
    assert.equal(CITYCATS.pressure({level:1,loss:min-1}),i);
    assert.equal(CITYCATS.pressure({level:1,loss:min}),i+1);
  }
  // 用最后一笔真实报案跨越门槛，连跳多级也应解锁全部前置角色。
  for(let i=1;i<limits.length;i++)for(const gap of [1,0]){
    const p=start(),level=i+1-gap;
    p.loss=limits[i]-gap-PURSUIT.rates.poops[0];
    PursuitRegions.sync(p).heat=p.loss;
    record('poops');
    assert.equal(p.level,level);
    assert.equal(p.next,tiers[level]??null);
    roles.forEach((role,j)=>assert.equal(PURSUIT.unlocked(role),j<level,role+' @ '+p.loss));
    for(const [role,def] of Object.entries(PATROL3.roles)){
      assert.equal(PURSUIT.unlocked(role),def.level<=level,role+' @ '+p.loss);
    }
  }

  assert.deepEqual(rankTable.map(r=>r[0]),[
    0,500,2000,8000,20000,50000,100000,180000,300000,450000,
    650000,800000,1000000,1600000,3500000,6500000,12000000
  ]);
  assert.deepEqual(limits.map(min=>rankOf(min)[1]),
    ['无名小鼠','扫把通缉犯','保洁队宿敌','猫的梦魇','保单天敌','头号通缉鼠']);
  assert.equal(rankOf(1000000)[1],'百万鼠患');
  assert.equal(new Set(rankTable.map(r=>r[1])).size,17);
  rankTable.forEach((rank,i)=>{
    const min=rank[0];
    // 结案单评语栏宽 380 像素，字号 22，单行最多容纳 17 个全角字。
    assert.ok(rank[2] && [...rank[2]].length<=17,rank[1]+'的结案评语应能放进一行');
    if(i){
      assert.ok(min>rankTable[i-1][0]);
      assert.equal(rankOf(min-1),rankTable[i-1]);
      assert.equal(nextRankOf(min-1),rank);
    }
    assert.equal(rankOf(min),rank);
    assert.equal(nextRankOf(min),rankTable[i+1]??null);
  });

  start();
  const tv=record('broken','tv'),secondary=record('broken','tv',{indirect:true});
  assert.equal(secondary,tv);
  const chair=record('broken','chair');
  const items=REPORT3.compute().items;
  assert.equal(items.length,2,'椅子和电视应分行');
  const mixed=items.find(r=>r.count===2);
  assert.equal(mixed.amount,tv+secondary);
  assert.equal(mixed.unit,tv,'连带不打折后单价保持一致');
  assert.equal(items.find(r=>r.count===1).unit,chair);
  assert.ok(record('broken',VALUATION3.kindFor({terminal:'cabinSeat'},'chair'))>chair);
  assert.ok(record('broken',VALUATION3.kindFor({family:'loose',kind:'trolley'},'boxes'))>record('broken','boxes'));
  // 用实际生成的家具和机场模型确认定损表覆盖，避免以后新增物件时静默套用杂物价。
  function priced(o){
    const kind=VALUATION3.kindFor(o,o.type||o.kind);
    const quote=VALUATION3.quote('broken',kind);
    assert.notEqual(quote,PURSUIT.rates.broken,kind);
    assert.ok(Number.isInteger(quote[0]) && quote[0]>0,kind);
  }
  for(const map of [MAP.ground,MAP.attic])for(const o of map.objs)if(o.breakable)priced(o);
  const airport=CITY3D.getBuilding(TIDE_SITE.terminal.id);
  for(const lv of [0,1])for(const o of CI3.plan(airport,lv).objs)if(!o.core)priced(o);

  const street=start();
  record('carCrashes','sedan');
  for(let i=0;i<2;i++)record('carCrashes','sedan',{indirect:true});
  assert.equal(street.loss,96000);
  assert.equal(street.level,2,'连环事故达到扫把追捕级别');
  const derail=start();
  record('rail');record('train');
  const mealFee=Satire.priceOf('meal')[0];
  assert.equal(derail.loss,250000+mealFee);
  assert.equal(derail.level,3,'单次出轨达到保洁追捕级别');
  assert.equal(peopleCanHunt(),true);

  // 用同一组定损模拟大连爆，隔离场景布局、车流和天气的随机性。
  const bursts=start();
  for(const [i,level] of [6,6,6,6].entries()){
    const wave=Evidence.begin('impact','车辆碰撞');
    Evidence.within(wave,()=>{
      record('carCrashes','bus');
      for(let j=0;j<6;j++){
        record('broken','building',{indirect:true,asset:{b:{w:30,d:30,floorCount:4}}});
      }
    });
    assert.ok(wave.total>=3720000);
    assert.equal(bursts.level,level,'累计 '+(i+1)+' 波大额连带损失');
    assert.equal(REPORT3.compute().level,level);
  }
  assert.equal(Evidence.report().accounted,bursts.loss);
  assert.equal(rankOf(11999999)[1],'屎界泰斗');
  gameOver(false,'army');
  assert.ok(Tide.conclusion.entry.s>=12000000);
  assert.equal(Tide.conclusion.entry.r,'潮湾传说');
  assert.equal(Tide.conclusion.progress,1);
  assert.equal(Tide.conclusion.next,'已获得最高称号');

  start();
  const sedan=()=>({kind:'sedan'}),building=()=>({b:{w:10,d:10,floorCount:3}});
  const car=record('carCrashes',null,{asset:sedan()});
  assert.ok(record('carCrashes',null,{asset:{kind:'bus'}})>car);
  assert.ok(record('carCrashes','container')>record('broken','container'));
  const total=record('broken','building',{asset:building()});
  assert.ok(total>record('broken','building',{asset:{b:{w:6,d:6,floorCount:1}}}));
  assert.ok(total<record('broken','building',{asset:{b:airport}}));
  const claimAsset={kind:'taxi'};
  const skid=record('carSlips',null,{asset:{claimAsset}});
  assert.equal(record('carCrashes',null,{asset:{claimAsset}})+skid,42000,'解除打滑后仍抵扣同辆车的损失');
  const p=start(),vehicle=sedan(),house=building();
  const slip=record('carSlips',null,{asset:vehicle});
  assert.equal(record('carCrashes',null,{asset:vehicle}),car-slip);
  assert.equal(record('carCrashes',null,{asset:vehicle}),0);
  record('carCrashes',null,{asset:sedan()});
  const wall=record('wallsBroken','wall',{asset:house});
  assert.equal(record('broken','building',{asset:house}),total-wall);
  assert.equal(p.loss,2*car+total+Satire.priceOf('meal')[0]);
  gameOver(false,'cat');
  const {report,entry,rank}=Tide.conclusion;
  assert.equal(report.items.find(r=>r.key==='carCrashes').unit,null,'报废补差与原价不同');
  assert.equal(report.items.reduce((sum,r)=>sum+r.amount,0),p.loss);
  assert.equal(report.damage,p.loss);
  assert.equal(entry.s,p.loss);
  assert.equal(entry.r,rankOf(p.loss)[1]);
  assert.equal(entry.rate,0);
  assert.equal(rank,entry.r);
  assert.equal(Tide.conclusion.slogan,rankOf(p.loss)[2]);
  assert.notEqual(rank,rankOf(entry.payout)[1],'称号按定损总额评定');
  record('poops');
  assert.equal(p.loss,entry.s,'结案后不能再记账');
  const next=start();
  assert.equal(next.loss,0);
  assert.equal(next.level,1);
  assert.equal(REPORT3.compute().items.length,0);
  assert.equal(record('carCrashes',null,{asset:vehicle}),car,'重开清除上局抵扣');
})();
