// node tools/verify_wildlife.cjs tools/check_channel.js
(()=>{
  'use strict';
  const saved={...G},alert=document.body.classList.contains('pursuit-alert');
  const {started,paused}=G3;
  const kinds=['city','food','air','rail','person','car','cat'];
  const slotSec=TideChannel.SLOT_SECONDS||10;
  function read(){
    const story=TideChannel.now();
    assert.deepEqual(JSON.parse(JSON.stringify(story)),story);
    assert.ok(kinds.includes(story.kind));
    assert.ok(story.scene&&typeof story.scene==='string','each story defines a TV visual scene');
    assert.ok(story.tag.length<=4&&story.place.length<=10&&story.detail.length<=21);
    const lines=story.headline.split('\n');
    assert.ok(lines.length<=2&&lines.every(s=>s.length>0&&s.length<=18));
    assert.ok(story.progress>=0&&story.progress<1);
    return story;
  }
  function step(seconds){G.t+=seconds;G.livedTime+=seconds;CITY_NEWS.update();}
  try{
    document.body.classList.remove('pursuit-alert');
    Object.assign(G,{over:false,running:true,t:0,livedTime:0,inBuilding:null,news:[],killfeed:[],
      npcPanics:0,fires:[],floor:0});
    PURSUIT.reset();
    // 1. All 240+ absurd daily news stories format cleanly, are unique, cover all 7 kinds & 32 scenes,
    //    and include ample Tide Bay Insurance satire.
    const total=TideChannel.count;
    assert.ok(total>=240,'at least 240 daily stories (got '+total+')');
    const daily=new Set(), scenes=new Set(), heads=new Set();
    let insuranceCount=0;
    for(let i=0;i<total;i++){
      const story=read();
      assert.ok(!story.breaking);
      assert.ok(!heads.has(story.headline),'duplicate headline: '+story.headline);
      heads.add(story.headline);
      daily.add(story.kind);
      scenes.add(story.scene);
      if((story.headline+story.detail+story.place).includes('潮湾保险'))insuranceCount++;
      step(slotSec);
    }
    assert.equal(daily.size,7);
    assert.ok(scenes.size>=32,'all 32 daily TV scenes used (got '+scenes.size+')');
    assert.ok(insuranceCount>=70,'at least 70 Tide Bay Insurance stories (got '+insuranceCount+')');
    assert.equal(G.news.length,0,'ordinary daily news must NOT appear on the HUD');

    // 2. Minor gameplay claims must NOT trigger live breaking news or HUD banners.
    G.news.length=0;
    CITY_NEWS.claim('ownerSlips',null,300);
    CITY_NEWS.claim('ownerSlips',null,300);
    CITY_NEWS.claim('catSlips',null,100);
    CITY_NEWS.claim('npcSlips',null,300);
    CITY_NEWS.claim('poops',null,50);
    CITY_NEWS.claim('broken','chair',180,'椅子');
    CITY_NEWS.claim('wallsBroken',null,1600);
    step(1.5);
    assert.ok(!read().breaking,'minor slips and small props never hijack live news');
    assert.equal(G.news.length,0,'minor events do not push HUD news banners');

    // 3. Major destruction DOES interrupt live news immediately with matching scene.
    for(let i=0;i<2;i++)CITY_NEWS.claim('carCrashes','taxi',42000,'出租车报废');
    step(.5);assert.ok(!read().breaking,'wait until verified and broadcast');
    step(.6);
    const crash=read();
    assert.equal(crash.kind,'car');assert.equal(crash.scene,'crash');assert.ok(crash.breaking);
    assert.equal(crash.headline.replace('\n',''),G.news.at(-1).text);
    assert.ok(G.news.at(-1).sub.startsWith('出租车报废'));
    assert.equal(crash.detail,'合并 2 笔，定损 ¥84,000');
    assert.deepEqual(read(),crash,'reading a paused screen never advances it');
    step(4.5);assert.ok(Math.abs(read().progress-.5)<1e-6);

    // 4. After leaving for a long time, major destruction is archived as 灾情回顾.
    step(18000+slotSec*3.25);
    assert.ok(!G.news.some(n=>n.topic==='carCrashes'));
    let sawRecap=false;
    for(let i=0;i<6;i++){
      const s=read();
      if(s.tag==='灾情回顾'&&s.headline===crash.headline){sawRecap=true;assert.ok(!s.breaking);break;}
      step(slotSec);
    }
    assert.ok(sawRecap,'major destruction archived for later recap');
    assert.equal(G.pursuit.loss,0);assert.equal(G.pursuit.incidents.length,0);

    // 5. Offsite rail derailment retains its district and uses derail scene.
    const central=TideBoard.site();
    G.inBuilding={level:2,building:{name:'南湾酒店'}};
    CITY_NEWS.claim('rail',null,85000,null,{x:central.x,z:central.z});
    step(6.1);
    const derail=read();
    assert.equal(derail.kind,'rail');assert.equal(derail.scene,'derail');assert.ok(derail.breaking);
    assert.equal(derail.place,CITY3D.districtAt(central.x,central.z).name,'offsite derailment retains its district');
    G.inBuilding=null;

    // 6. Building collapse & major high-value asset destruction broadcast as breaking news.
    CITY_NEWS.claim('broken','building',240000,'楼体坍塌');
    step(6.1);
    assert.equal(read().scene,'collapse');assert.ok(read().breaking);
    CITY_NEWS.claim('broken','ferry',280000,'潮声号客轮沉没');
    step(6.1);
    assert.equal(read().scene,'wreck');assert.ok(read().breaking);

    // 7. Tank shelling and nuclear zero-days reset trigger breaking scenes.
    CITY_NEWS.special('tankFire',{x:central.x*TILE,y:central.z*TILE,floor:0});
    step(6.1);
    assert.equal(read().scene,'tank');assert.ok(read().breaking);
    CITY_NEWS.special('zeroDaysReset',{x:central.x*TILE,y:central.z*TILE,floor:0});
    step(6.1);
    assert.equal(read().scene,'nuclear');assert.ok(read().breaking);

    // 8. Four-part satirical serial still works when 3 distinct NPCs slip on same poop.
    CITY_NEWS.serial('第 7 坨 · 普通');
    for(let i=0;i<4;i++){
      step(i?4.6:6.1);
      const part=read();
      assert.equal(part.tag,'连续报道');assert.equal(part.place,'老城区');
      assert.equal(part.scene,'serial');
      assert.equal(part.headline.replace('\n',''),G.news.at(-1).text);
      assert.equal(G.pursuit.incidents.length,i+1);
    }
    assert.equal(G.pursuit.loss,0);

    // 9. Resetting run clears archives from previous run.
    PURSUIT.reset();
    for(let i=0;i<9;i++){
      step(slotSec);
      assert.ok(!read().breaking&&read().tag!=='灾情回顾','do not replay stories from another case');
    }
    assert.equal(G.pursuit.loss,0);
  }finally{
    Object.assign(G3,{started,paused});
    Object.assign(G,saved);
    if(alert)document.body.classList.add('pursuit-alert');
  }
})();
