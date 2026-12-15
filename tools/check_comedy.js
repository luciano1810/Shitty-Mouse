// Focused gameplay, models, sound scheduling and street integration.
(()=>{
  'use strict';
  const T=TILE,x=15*T,y=23.5*T,step=.016;
  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{running:true,over:false,t:10,livedTime:10,floor:0,inBuilding:null,inHole:false,inPipe:false,
    news:[],killfeed:[],fires:[],foods:[],cars:[],npcs:[],cats:[],owners:[],poops:[],items:[],quest:null,
    evt:null,total:0,chain:0,weather:{rain:0,type:'clear'}});
  PURSUIT.reset();Casebook.reset();Stains.reset();Senses.reset();Evidence.reset();
  FX3.init(new THREE.Scene(),new THREE.PerspectiveCamera());
  const tick=(dt=step)=>{G.t+=dt;G.livedTime+=dt;Comedy.update(dt);};
  function seed(kind='cheese',hero='rat'){
    stopSpray();
    Object.assign(rat,{x,y,hero,floor:0,deck:null,stairway:null,inv:0,hidden:0,cd:0,ang:0,pouch:0,
      vx:0,vy:0,charge:0,charging:false,dashT:0,slipT:0,tired:0,slack:0,sprinting:false,dazed:0,
      stamina:105,gut:75,gutTypes:[kind]});
    G.poops=[];
  }
  function valid(g){
    let count=0;
    g.updateMatrixWorld(true);
    g.traverse(o=>{
      assert.ok(o.matrixWorld.elements.every(Number.isFinite),o.name||o.type);
      if(o.geometry){
        for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
        count++;
      }
    });
    assert.ok(count>0);
  }
  seed();
  assert.equal(Object.keys(RECIPES).length,17);
  for(const [id,recipe] of Object.entries(RECIPES)){
    rat.gutTypes=recipe.slice();assert.equal(pooType(),id);
    rat.gutTypes.reverse();assert.equal(pooType(),id);
  }
  for(const id of ['banana','durian','soda','rainbow','ice']){
    seed(id);
    assert.ok([...PANTRY.coffee,...PANTRY.fridge].includes(id));
    valid(A3.createFood(id));
    const before=G.total;
    assert.ok(doPoop(0));
    const p=G.poops[0],m=A3.createPoop(p);
    assert.equal(p.type,id);assert.equal(G.total,before+1);
    m.update(p,step);valid(m.group);
    const r=p.r;
    if(id==='banana'){
      const c={x,y,slideVX:100,slideVY:-20};
      Comedy.slip(c,p);assert.equal(c.slideVX,155);assert.equal(c.slideVY,-31);
    }else if(id==='ice'){
      const a={...p,exposed:true},old=DAY3.view.day;
      DAY3.view.day=0;Stains.age(a,2);assert.equal(a.r,r);
      DAY3.view.day=1;Stains.age(a,7);assert.ok(a.r>1.8*r);
      const max=a.r;Stains.age(a,1);assert.equal(a.r,max);
      DAY3.view.day=old;
    }else if(id==='rainbow'){
      rat.x+=84;advanceSpray(.2,x,y);
      assert.equal(new Set(G.poops.slice(1).map(o=>o.band)).size,7);
      assert.ok(G.poops.every(o=>Evidence.of(o)===Evidence.of(p)));
      assert.equal(G.total,before+1);
    }else if(id==='durian'){
      const n=spawnNPC('walker',15,23.5);
      Object.assign(n,{x,y,floor:0,state:'walk'});G.npcs=[n];
      Stains.age(p,2);tick(.26);
      assert.ok(n.stinkUntil>G.t);G.npcs=[];
    }else if(id==='soda'){
      Stains.age(p,1.7);tick(.27);assert.ok(p.popped&&p.r>r);
      const after=p.r;tick(.29);assert.equal(p.r,after);
    }
    m.update(p,step);valid(m.group);m.dispose();
  }
  assert.equal(G.pursuit.ledger.poops.count,5);
  for(const hero of ['rat','hamster','capybara']){
    seed('chili',hero);
    const rig=A3.createPlayer(hero);
    eatIngredient('chili',20);rat.gut=CFG.gutMax;
    for(const speed of [175,0]){
      rat.vx=speed;tick();rig.update(rat,step);valid(rig.group);
    }
    rat.charging=true;rat.charge=.85;tick();rig.update(rat,step);valid(rig.group);
    rat.charging=false;rat.charge=0;
    PURSUIT.record('carCrashes',null,{asset:{kind:'taxi',x,y}});
    rig.update(rat,step);valid(rig.group);
    assert.ok(G.hitStop>0);
    rig.dispose();
  }
  seed();rat.gut=0;
  const before=G.pursuit.loss;
  assert.ok(!startCharge()&&!doPoop(0)&&!G.poops.length);
  Comedy.stamp();assert.equal(G.pursuit.loss,before);
  seed();rat.gut=CFG.gutMax;
  const p={x,y,floor:0,type:'rice',r:25,runny:0,seed:.001,grip:3};
  Comedy.size(p,false);assert.ok(p.giant&&poopRadius3(p)>.8);
  G.poops.push(p);Comedy.emit('drop',{p});tick(.04);
  assert.ok(Comedy.jiggle({x,y,floor:0})>0);
  assert.equal(Comedy.jiggle({x,y,floor:1}),0);
  tick(.31);assert.equal(Comedy.jiggle(p),0);
  const courier={kind:'courier',x,y,floor:0},guest={x:x+T,y,state:'walk',floor:0};
  G.npcs=[courier,guest];Commute.delivery(courier);
  Commute.ringRack({cx:x/T,cz:y/T});
  G.cars=[{x:x+T,y,w:T*4,h:T*1.8,dir:0,kind:'sedan',slipT:.9}];
  for(let i=0;i<55;i++)tick();
  assert.equal(guest.bubble?.txt,'我的外卖？');
  G.npcs=[];G.cars=[];
  const cab={kind:'taxi',dir:0,speed:180,w:T*A3.fleet.taxi.len,h:T*A3.fleet.taxi.wid};
  G.cars=[cab];
  outer: for(const [first] of CITY.roadsY){
    cab.y=laneY(first,1);
    for(let a=5;a<91;a++){
      cab.x=a*T;
      if(isRoadPoint(cab.x,cab.y)&&Commute.tryBay(cab))break outer;
    }
  }
  assert.ok(cab.park,'a real street has clearance for a taxi');
  const q=cab.park;
  cab.park=null;
  Object.assign(rat,{x:q.x+q.dx,y:q.y+q.dy});
  assert.ok(!Commute.tryBay(cab),'reject occupied spot');
  Object.assign(rat,{x,y});
  assert.ok(Commute.tryBay(cab));
  for(let i=0;i<60;i++){G.t+=step;Commute.park(cab,step);}
  assert.ok(cab.park?.arrived&&!cab.crashed&&!cab.speed&&!isRoadPoint(cab.x,cab.y));
  const b=TideBoard.site();
  assert.ok(b&&b.watchZ>b.z&&Math.hypot(b.x-b.watchX,b.z-b.watchZ)<34);
  assert.equal(TideBoard.frame(),null);
  rat.x=b.watchX*T;rat.y=b.watchZ*T;
  assert.ok(TideBoard.frame().story.headline);
  const eye={x:b.watchX,y:1,z:b.watchZ+2},look={x:b.watchX,y:.4,z:b.watchZ};
  TideBoard.aim(eye,look,.46);assert.equal(look.y,.4);
  TideBoard.aim(eye,look,.2);assert.ok(look.y>eye.y);
  G.inBuilding={id:b.id};assert.equal(TideBoard.frame(),null);
})();
