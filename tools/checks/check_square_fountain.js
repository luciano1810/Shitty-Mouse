// node tools/checks/verify_wildlife.cjs tools/checks/check_square_fountain.js
(()=>{
  tideBoot();
  tideTick(1/60,JSON.stringify([['start','home']]));
  const fountain=MAP[0].objs.find(o=>o.kind==='fountain'&&!o.fixture);
  assert.ok(fountain,'old town square');
  const {x,z}=fixtureCenter(fountain),dt=1/60;
  CITYGAME.goto(x-.5,z+2);
  CONTACT3.facing(null);
  let jet;
  R3.scene.traverse(o=>{if(o.name==='fountain-jet'&&o.position.x===x&&o.position.z===z)jet=o;});
  assert.ok(jet);
  const before=jet.scale.y;
  OldFixtures.update(.17);
  assert.notEqual(jet.scale.y,before,'static spray');
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24;
    const at=r=>CONTACT3.fixtureSupportAt(x+r*Math.cos(a),z+r*Math.sin(a),0,1.6,-1);
    assert.ok(at(1.54)?.platform!==fountain);
    assert.equal(at(1.36)?.top,.455,'rim '+i);
    assert.equal(at(.89)?.top,.4,'basin '+i);
    assert.equal(at(.3)?.top,1.03,'upper bowl '+i);
  }
  // 沿径向贴壁起跳，停在石沿，走进浅水再跃上水盘。全程不指定离地高度。
  for(const hero of HERO3.roster)for(const angle of [0,Math.PI/4,Math.PI/2,Math.PI]){
    const u=Math.cos(angle),v=Math.sin(angle);
    const radius=()=>(rat.x/TILE-x)*u+(rat.y/TILE-z)*v;
    playerSupport();
    Object.assign(rat,{hero:hero.id,x:(x+2.2*u)*TILE,y:(z+2.2*v)*TILE,ang:angle+Math.PI,
      jumpY:0,jumpVy:0,jumpBuf:0,stamina:100,inv:30});
    function walk(target,frames){
      for(let i=0;i<frames;i++){
        const dr=clamp(target-radius(),-.055,.055);
        rat.vx=dr*u*TILE/dt;rat.vy=dr*v*TILE/dt;
        updateJump(dt);
        CONTACT3.move(rat,dr*u*TILE,dr*v*TILE,11);
        syncCarSupportAfterMove();
      }
    }
    function landed(h){
      const y=WorldManager.playerBase()+rat.jumpY;
      assert.ok(rat.onPlatform&&Math.abs(y-h)<.002,hero.id+' angle '+angle+' radius '+radius()+' height '+y+' expected '+h);
    }
    walk(1.25,20);
    assert.ok(radius()>1.42&&!rat.onPlatform,'walked through pool wall');
    assert.ok(tryJump());
    walk(1.25,52);
    landed(.455);
    walk(.94,14);
    landed(.40);
    assert.ok(tryJump());
    walk(.22,52);
    landed(1.03);
    walk(2.1,68);
    assert.ok(!rat.onPlatform&&rat.jumpY===0,'could not walk off fountain');
  }
  fountain.broken=true;
  OldFixtures.update(dt);
  assert.ok(CONTACT3.fixtureSupportAt(x,z,0,1.2,-1)?.platform!==fountain);
  assert.equal(jet.visible,false,'floating water after destruction');
})();
