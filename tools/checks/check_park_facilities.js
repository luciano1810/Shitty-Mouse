// node tools/checks/verify_wildlife.cjs tools/checks/check_park_facilities.js
(()=>{
  'use strict';
  if(!R3.scene)R3.init();
  Object.assign(G,{floor:0,inBuilding:null,running:true,over:false,cars:[],cats:[],items:[]});
  Object.assign(rat,{deck:null,siteY:null,bayTunnel:false,jumpY:0,jumpVy:0,vx:0,vy:0,ang:0});
  CITYDECK.build(CITY3D);
  CR3.build();
  CP3.build();
  const parks=CG3.build();
  CITYPARTS.commit();
  CONTACT3.bindLegacy();
  const lots=kind=>CITY3D.fillers.filter(f=>f.kind===kind&&!STREET_SPACE.reservedLot(f));
  const parts=(x,z,r=.04)=>CITYPARTS.query(x,0,z,r,4).filter(o=>o.family==='park');
  const hits=(x,z,y,r=.023)=>CONTACT3.nearOwners(x,y,z,r,.042,0);
  const at=(f,u,v)=>f.h>f.w?[f.x0+v,f.y0+u]:[f.x0+u,f.y0+v];
  const top=(x,z,y)=>CONTACT3.fixtureSupportAt(x,z,0,y,-.5);
  const close=(a,b)=>assert.ok(Math.abs(a-b)<.012,a+' ≠ '+b);
  let square=0,round=0,basin;
  for(const f of lots('fountain')){
    const x=f.x0+f.w/2,z=f.y0+f.h/2,R=PlotSurface.fountainRadius(f.w,f.h);
    const o=parts(x,z).find(a=>a.type==='fountain');
    assert.ok(o,f.id+' missing fountain');
    if(R<.8)square++;else round++;
    // 从各方向检查池壁、同高度的外侧空地、压顶和池底。
    for(let j=0;j<24;j++){
      const c=Math.cos(j*TAU/24),s=Math.sin(j*TAU/24);
      const r=R<.8?.618/Math.max(Math.abs(c),Math.abs(s)):R;
      assert.ok(hits(x+(r-.039)*c,z+(r-.039)*s,.128).has(o),f.id+' base '+j);
      assert.ok(!hits(x+(r+.093)*c,z+(r+.093)*s,.128).has(o),f.id+' outside '+j);
      close(top(x+(r-.053)*c,z+(r-.053)*s,.55)?.top,R<.8?.493:.51);
    }
    if(R>=1.55){
      close(top(x+.72,z,.391)?.top,.36);
      if(!basin||R>basin.R)basin={f,o,x,z,R};
    }
  }
  assert.ok(round&&square&&basin);
  const {f:bf,o,x,z,R}=basin;
  const benchOnX=(bf.h>bf.w)===(Math.min(bf.w,bf.h)/2>=R+1.24);
  const ux=benchOnX?0:1,uz=benchOnX?1:0,approachAng=Math.atan2(-uz,-ux);
  const from={x:x+ux*(R+.61),y:.211,z:z+uz*(R+.61)},to={x:x+ux*(R-.62),y:.211,z:z+uz*(R-.62)};
  const ray=()=>CONTACT3.cameraFraction(from,to,0,.021);
  assert.ok(ray()>.35&&ray()<.57,'lens stops at the near wall');
  for(const hero of HERO3.roster){
    Object.assign(rat,{hero:hero.id,x:(x+ux*(R+.71))*TILE,y:(z+uz*(R+.71))*TILE,vx:-ux*5*TILE,vy:-uz*5*TILE,ang:approachAng});
    CONTACT3.move(rat,-ux*1.88*TILE,-uz*1.88*TILE,7);
    close((rat.x/TILE-x)*ux+(rat.y/TILE-z)*uz,R+hero.body.front);
    assert.ok(!CONTACT3.fixtureSupportAt(x+ux*(R-.11),z+uz*(R-.11),0,0,0),'cannot step up from street');
    rat.x=(x+ux*(R-.14))*TILE;rat.y=(z+uz*(R-.14))*TILE;rat.jumpY=.74;rat.jumpVy=-1;
    for(let i=0;i<30;i++)updateJump(1/60);
    assert.ok(rat.onPlatform,hero.id+' landed on coping');
    close(rat.jumpY+WorldManager.playerBase(),.51);
    playerSupport();rat.jumpY=rat.jumpVy=0;
  }
  const jets=parks.children.filter(m=>m.name==='cg:jet'&&m.position.x===x&&m.position.z===z);
  assert.equal(jets.length,2);
  function visible(on){
    CG3.update(.04,new THREE.Vector3(x,1,z));
    assert.ok(jets.every(m=>m.visible===on));
    assert.equal(hits(x+ux*(R-.1),z+uz*(R-.1),.15).has(o),on);
    assert.equal(top(x+ux*(R-.1),z+uz*(R-.1),.56)?.platform===o,on);
    assert.equal(ray()<1,on);
  }
  visible(true);CITYPARTS.remove(o);visible(false);CITYPARTS.reset();visible(true);
  for(const f of lots('pool')){
    const L=Math.max(f.w,f.h),S=Math.min(f.w,f.h);
    const [cx,cz]=at(f,L/2,S/2),pool=parts(cx,cz).find(a=>a.type==='pool');
    assert.ok(pool,f.id);
    close(top(cx,cz,.22)?.top,.192);
    for(const [a,b] of [[.82,S/2],[L-.82,S/2],[L/2,.82],[L/2,S-.82]]){
      const [px,pz]=at(f,a,b);
      assert.ok(hits(px,pz,.15).has(pool));
      close(top(px,pz,.26)?.top,.24);
    }
  }
  const counts={},axis=new Set();
  for(const f of lots('playground')){
    const L=Math.max(f.w,f.h),S=Math.min(f.w,f.h);
    const check=(kind,u,v,y,on=true)=>{
      const [px,pz]=at(f,u,v);
      const found=Array.from(hits(px,pz,y)).some(p=>p.type===kind&&p.family==='park');
      assert.equal(found,on,f.id+' '+kind+' '+[u,v,y]);
    };
    const list=parts(f.x0+f.w/2,f.y0+f.h/2,Math.hypot(L,S)/2).filter(({box:b})=>
      b.x0>=f.x0-.001&&b.x1<=f.x1+1.001&&b.z0>=f.y0-.001&&b.z1<=f.y1+1.001);
    const has=k=>list.some(o=>o.type===k);
    for(const k of ['sandpit','spring','slide','swing','dome','fenceSeg'])if(has(k))counts[k]=(counts[k]||0)+1;
    if(has('sandpit'))check('sandpit',1.42,1.36,.162);
    if(has('spring'))check('spring',1.26,S-1.15,.226);
    if(has('fenceSeg'))check('fenceSeg',3.03,S-.32,.211,false);
    if(L<9||S<5.5)continue;
    if(has('slide')){
      const u=Math.min(5.4,L*.56);
      check('slide',u,1.66+1.53,.904);
      check('slide',u,1.66+1.53,.21,false);
      check('slide',u,1.66+2.782,.19);
      check('slide',u,1.66,.19,false);
      axis.add(f.w>f.h?'X':'Z');
    }
    if(has('swing')){
      check('swing',L-2.26-1.35,2.05-.66,.21);
      check('swing',L-2.26+.559,2.05,.57);
      check('swing',L-2.26+.559,2.05,.19,false);
    }
    if(has('dome')){
      check('dome',L-2.26+.849,S-1.68,.113);
      check('dome',L-2.26,S-1.68,.21,false);
    }
  }
  for(const k of ['sandpit','spring','slide','swing','dome','fenceSeg'])assert.ok(counts[k],k);
  assert.equal(axis.size,2);
  console.log('parks',JSON.stringify({round,square,pools:lots('pool').length,lots:lots('playground').length,counts}));
})();
