// node tools/checks/verify_wildlife.cjs tools/checks/check_attitude.js
// 路人对三位主角的态度：花枝鼠人人躲，卡皮巴拉和金丝熊会被主动摸。
(()=>{
  'use strict';
  const dt=1/60,T=TILE;
  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{running:true,over:false,t:10,floor:0,inBuilding:null,inHole:false,npcs:[],cars:[],
    foods:[],poops:[],quest:null,npcPets:0});
  PURSUIT.reset();
  const hero0=rat.hero;
  const tick=n=>{for(let i=0;i<n;i++){G.t+=dt;updateNPCs(dt);}};
  const gap=n=>Math.hypot(n.x-rat.x,n.y-rat.y);
  function withRoll(value,fn){
    const rand=Math.random;
    try{Math.random=()=>value;return fn();}finally{Math.random=rand;}
  }
  function place(hero,persona='curious'){
    const n=spawnNPC('walker',46,25);
    Object.assign(n,{floor:0,state:'walk',fear:0,grudge:0,culpritT:0,petCd:0,path:[],restT:0,bubble:null,
      persona:NPC_PERSONAS[persona]});
    Object.assign(rat,{hero,x:n.x+30,y:n.y,ang:Math.PI,vx:0,vy:0,hidden:0,dashT:0,inv:0,charging:false,spray:null,
      sprinting:false,deck:null,stamina:40});
    n.ang=0;
    G.npcs=[n];G.poops=[];
    return n;
  }

  // 花枝鼠贴到脚边：看见了就退开，不会靠过来。
  {
    const n=place('rat','timid');
    n.seesRat=true;n.evidence=0;n.familiar=true;n.noticeCd=9;n.seenT=1;
    const before=gap(n);
    withRoll(.99,()=>tick(30));
    assert.ok(gap(n)>before+12,'花枝鼠贴脚时路人应退开 '+before.toFixed(1)+' → '+gap(n).toFixed(1));
    assert.ok(n.bubble?.txt,'躲开时要嘀咕一句');
  }
  // 好奇的人看花枝鼠也只远远看，凑得太近会往后退。
  {
    const n=place('rat','curious');
    rat.x=n.x+70;
    n.state='curious';n.t=1;npcRemember(n,rat.x,rat.y);
    withRoll(.99,()=>{for(let i=0;i<50;i++){n.seenT=1;n.lastX=rat.x;n.lastY=rat.y;tick(1);}});
    assert.ok(gap(n)>80,'好奇的人也应和花枝鼠保持距离 '+gap(n).toFixed(1));
  }
  // 卡皮巴拉/金丝熊没惹事时，贴身也不挨打。
  for(const hero of ['capybara','hamster']){
    const n=place(hero,'hothead');
    rat.x=n.x+20;n.seesRat=true;n.evidence=1;n.kickCd=0;
    withRoll(0,()=>npcReactToRat(n,20,dt));
    assert.notEqual(n.state,'smug',hero+' 没惹事时不应被踹');
  }

  // 卡皮巴拉/金丝熊：好奇的人走过来蹲下摸，摸完道别。
  for(const hero of ['capybara','hamster']){
    const n=place(hero,'curious');
    rat.x=n.x+90;
    withRoll(0,()=>npcAfterNotice(n));
    assert.equal(n.state,'petgo',hero+' 好奇的路人应主动过来');
    withRoll(.99,()=>{for(let i=0;i<300&&n.state==='petgo';i++)tick(1);});
    assert.equal(n.state,'pet',hero+' 走到身边应开始摸');
    const reach=npcPetReach(n);
    assert.ok(Math.abs(gap(n)-reach)<10,hero+' 停在伸手够得着的地方 '+gap(n).toFixed(1)+' / '+reach.toFixed(1));
    const stamina=rat.stamina;
    withRoll(.99,()=>tick(60));
    assert.equal(n.state,'pet');assert.ok(rat.stamina>stamina,'被摸时恢复体力');
    assert.ok(rat.pettedAt>=G.t-dt);
    withRoll(.99,()=>{for(let i=0;i<400&&n.state==='pet';i++)tick(1);});
    assert.equal(n.state,'walk',hero+' 摸完应继续走');
    assert.ok(n.petCd>G.t,'摸完一段时间内不再来');
  }
  assert.equal(G.npcPets,2);

  // 洁癖的人几乎不碰；同时上手的人数有限。
  {
    const n=place('capybara','clean');
    withRoll(.5,()=>npcAfterNotice(n));
    assert.notEqual(n.state,'petgo','洁癖不会上手摸');
    const crowd=[0,1,2].map(i=>{const o=spawnNPC('walker',46,25+i);Object.assign(o,{floor:0,state:'walk',fear:0,
      grudge:0,culpritT:0,petCd:0,persona:NPC_PERSONAS.curious});return o;});
    G.npcs=crowd;
    withRoll(0,()=>crowd.forEach(npcAfterNotice));
    assert.equal(crowd.filter(o=>o.state==='petgo').length,NPC_PET_MAX);
  }
  // 摸的时候跑开：人会站起来说一句，不会一直追。
  {
    const n=place('hamster','curious');
    rat.x=n.x+90;
    withRoll(0,()=>npcAfterNotice(n));
    withRoll(.99,()=>{for(let i=0;i<300&&n.state==='petgo';i++)tick(1);});
    assert.equal(n.state,'pet');
    rat.x+=120;tick(2);
    assert.equal(n.state,'walk');assert.ok(n.bubble?.txt);
  }
  // 正被摸时拉在人脚边：结束抚摸、记仇、跳开。
  {
    const n=place('capybara','curious');
    rat.x=n.x+90;
    withRoll(0,()=>npcAfterNotice(n));
    withRoll(.99,()=>{for(let i=0;i<300&&n.state==='petgo';i++)tick(1);});
    assert.equal(n.state,'pet');
    const p={x:rat.x-Math.cos(rat.ang)*HERO3.active.body.back*T,y:rat.y,type:'normal',r:24,floor:0,grip:2,fromRat:true};
    G.poops=[p];
    poopLandedAtFeet(p,null);
    assert.equal(n.state,'walk');assert.equal(n.grudge,1);assert.equal(n.annoyedAt,G.t);
    assert.ok(n.petCd>G.t+60 && n.bubble?.txt);
    const before=Math.hypot(n.x-p.x,n.y-p.y);
    tick(20);
    assert.ok(Math.hypot(n.x-p.x,n.y-p.y)>before+8,'跳开半步');
    assert.ok(!npcCanPet(n),'记仇后不再上手');
  }
  rat.hero=hero0;G.npcs=[];G.poops=[];
})();
