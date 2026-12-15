// node tools/verify_wildlife.cjs tools/check_channel.js
(()=>{
  'use strict';
  const saved={...G},alert=document.body.classList.contains('pursuit-alert');
  const {started,paused}=G3;
  const kinds=['city','food','air','rail','person','car','cat'];
  function read(){
    const story=TideChannel.now();
    assert.deepEqual(JSON.parse(JSON.stringify(story)),story);
    assert.ok(kinds.includes(story.kind));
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
    const daily=new Set();
    for(let i=0;i<8;i++){
      const story=read();
      assert.ok(!story.breaking);
      daily.add(story.kind);
      step(6);
    }
    assert.equal(daily.size,7);
    CITY_NEWS.claim('catSlips',null,100);
    step(.5);assert.ok(!read().breaking,'wait until verified and broadcast');
    step(.6);
    const cat=read();
    assert.equal(cat.kind,'cat');assert.ok(cat.breaking);
    assert.equal(cat.headline.replace('\n',''),G.news.at(-1).text);
    assert.deepEqual(read(),cat,'reading a paused screen never advances it');
    step(3);assert.ok(Math.abs(read().progress-.5)<1e-6);
    // The camera has left the area, and the HUD buffer has since expired.
    step(18015.25);
    assert.equal(G.news.length,0);
    const old=read();
    assert.equal(old.tag,'本局回顾');assert.equal(old.headline,cat.headline);
    assert.ok(!old.breaking);
    assert.equal(G.pursuit.loss,0);assert.equal(G.pursuit.incidents.length,0);
    G.inBuilding={level:1,building:{name:'白帆机场'}};
    CITY_NEWS.claim('caseWash',null,90);
    G.inBuilding=null;
    step(1.1);assert.equal(read().kind,'air');assert.ok(read().place.includes('白帆机场'));
    for(let i=0;i<2;i++)CITY_NEWS.claim('carCrashes','taxi',42000,'出租车报废');
    step(6.1);
    assert.ok(G.news.at(-1).sub.startsWith('出租车报废'));
    assert.equal(read().detail,'合并 2 笔，定损 ¥84,000');
    const central=TideBoard.site();
    G.inBuilding={level:2,building:{name:'南湾酒店'}};
    CITY_NEWS.claim('rail',null,9000,null,{x:central.x,z:central.z});
    step(6.1);
    assert.equal(read().kind,'rail');
    assert.equal(read().place,CITY3D.districtAt(central.x,central.z).name,'offsite derailment retains its district');
    G.inBuilding=null;
    CITY_NEWS.serial('第 7 坨 · 普通');
    for(let i=0;i<4;i++){
      step(i?4.6:6.1);
      const part=read();
      assert.equal(part.tag,'连续报道');assert.equal(part.place,'老城区');
      assert.equal(part.headline.replace('\n',''),G.news.at(-1).text);
      assert.equal(G.pursuit.incidents.length,i+1);
    }
    assert.equal(G.pursuit.loss,0);
    PURSUIT.reset();
    for(let i=0;i<9;i++){
      step(6.1);
      assert.ok(!read().breaking&&read().tag!=='本局回顾','do not replay stories from another case');
    }
    Object.assign(G3,{started:true,paused:false});
    for(const topic of ['wedding','copy','robot','buffet','officeChair','treadmill','turnstile',
      'shopping','vending','escalator','footprints','dirtyMop','fanSplat']){
      G.inBuilding={level:1,building:{name:'测试现场'}};
      Comedy.emit(topic);
      G.inBuilding=null;
      step(6.1);
      const bulletin=read();
      assert.equal(G.news.at(-1)?.topic,topic);
      assert.ok(bulletin.breaking&&bulletin.place==='测试现场 2层',topic+' retains its original location');
    }
    assert.equal(G.pursuit.loss,0);
  }finally{
    Object.assign(G3,{started,paused});
    Object.assign(G,saved);
    if(alert)document.body.classList.add('pursuit-alert');
  }
})();
