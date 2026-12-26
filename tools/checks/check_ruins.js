// 通过实际整楼坍塌与再次冲撞，核对地块残骸的承重、净空和遮挡。
(()=>{
  tideBoot();
  const step=command=>JSON.parse(tideTick(1/60,JSON.stringify([command])));
  step(['start','home']);
  const b=CITY3D.getBuilding('bld-commercial-061');
  const x=(b.x0+b.x1+1)/2,z=(b.y0+b.y1+1)/2;
  const parts=()=>CITYPARTS.query(x,0,z,25,8).filter(o=>o.site===b.id);
  const place=(x,z)=>{
    Object.assign(rat,{x:x*TILE,y:z*TILE,vx:0,vy:0,ang:-Math.PI/2,jumpY:0,jumpVy:0});
    playerSupport();
  };
  CITYBREACH.sweep(b);
  CITYGAME.goto(b.x0+3,b.y0-3);
  WorldManager.update();
  assert.ok(!G.items.some(o=>o.city&&CITY3D.buildingAt(o.tx,o.ty)===b),'首次激活街区时不在废墟中生成街具');
  const list=parts(),find=name=>list.find(o=>o.name===name);
  const beam=find('lintel'),wall=find('wall'),ramp=find('ramp'),land=find('landing');
  const paid=G.pursuit.loss;
  assert.ok(beam&&wall&&ramp&&land&&paid>0);
  // 实际倾斜断面上的高度应同时命中网格与镜头射线。收窄处不能按外接矩形封死。
  const mass=find('mass'),skin=rubbleSkin();
  skin.slab(mass,ruinPalette(b));
  const mesh=new THREE.Mesh(skin.geometry(),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  const column=new THREE.Raycaster();
  for(let i=1;i<mass.edges.length;i++){
    const prev=mass.edges[i-1],end=mass.edges[i],box=ContactMath.wedge(mass,prev,end);
    const dy=mass.top+1;
    for(const k of [.14,.79]){
      const v=CityMath.lerp(prev.v,end.v,k);
      const wx=mass.x+box.s*v,wz=mass.z+box.c*v;
      column.set(new THREE.Vector3(wx,dy,wz),new THREE.Vector3(0,-1,0));
      const y=column.intersectObject(mesh,false)[0].point.y;
      const fraction=ContactMath.ray(box,wx,dy,wz,0,-dy,0,0);
      assert.ok(Math.abs(y-dy*(1-fraction))<.001&&Math.abs(y-ContactMath.upperSide(box,wx,wz))<.001,
        '断面、脚下高度、射线一致');
      const u=CityMath.lerp(prev.right,end.right,k)+.025;
      assert.equal(ContactMath.ray(box,wx+u*box.c,dy,wz-u*box.s,0,-dy,0,0),Infinity);
    }
  }
  const {body:small}=HERO3.get('rat'),{body:big}=HERO3.get('capybara');
  place(beam.x,beam.z);
  assert.ok(CONTACT3.canFit(small)&&!CONTACT3.canFit(big));
  assert.ok(CONTACT3.clearance(beam.x,beam.z)<big.height);
  assert.ok(!CONTACT3.overheadClear(beam.x,beam.z,2.1,beam.x,beam.z));
  rat.jumpBuf=.1;
  for(let j=0;j<30;j++){
    updateJump(1/60);
    assert.ok(rat.jumpY+small.height<=beam.low,'梁下起跳不能穿透楼板');
  }
  const ray=wall.solidShape;
  const line=()=>CONTACT3.sight((wall.x-.62*ray.s)*TILE,(wall.z-.62*ray.c)*TILE,
    (wall.x+.62*ray.s)*TILE,(wall.z+.62*ray.c)*TILE);
  const block=()=>CONTACT3.blocked(wall.x*TILE,wall.z*TILE,7,0,.46);
  assert.ok(block()&&!line());
  assert.ok(!CITYDAMAGE.damage(wall,2,false,true)&&block()&&!line());
  assert.ok(CITYDAMAGE.damage(wall,6,false,true)&&!block()&&line());
  assert.equal(G.pursuit.loss,paid,'整楼已经定损的断墙不重复计入');
  const {s,c}=ramp.solidShape,start=ramp.d*.5+.23;
  place(ramp.x+s*start,ramp.z+c*start);
  rat.ang=Math.atan2(-c,-s);
  const along=()=>(rat.x/TILE-ramp.x)*s+(rat.y/TILE-ramp.z)*c;
  const crest=-ramp.d*.5;
  let high=0;
  for(let i=0;i<100&&along()>crest-.32;i++){
    CONTACT3.move(rat,-s*.127*TILE,-c*.127*TILE,11);
    syncCarSupportAfterMove();
    assert.ok(rat.jumpY>=high-.003&&rat.jumpY-high<.082,'沿坡面连续上行');
    high=rat.jumpY;
  }
  assert.ok(along()<crest-.3&&high>.9&&rat.onPlatform,'从街面沿斜板登上相邻残台');
  WRECK3.reset();
  CITYGAME.goto(60,50);
  CITYGAME.goto(b.x0+3,b.y0-3);
  assert.ok(parts().includes(ramp)&&!parts().includes(wall)&&line(),'清理特效和跨区不改变本局通路');
  place(ramp.x,ramp.z);
  G.fall={height:3.2,speed:0};
  for(let i=0;G.fall&&i<90;i++)updateFall(1/60);
  assert.ok(!G.fall&&rat.onPlatform&&rat.jumpY>.4&&rat.jumpY<.74,'坠落在斜板中部');
  assert.ok(CITYDAMAGE.damage(ramp,10,true,true));
  const old=rat.jumpY;
  updateJump(1/60);
  assert.ok(!rat.onPlatform&&rat.jumpY>0&&rat.jumpY<old,'支撑消失立即离地，保留原高度');
  for(let i=0;i<60;i++)updateJump(1/60);
  assert.equal(rat.jumpY,0);
  place(beam.x,beam.z);
  for(const o of list.filter(o=>o.type==='stonePier'))CITYDAMAGE.damage(o,10,true,true);
  assert.ok(beam.broken&&CONTACT3.canFit(big)&&CONTACT3.overheadClear(beam.x,beam.z,2.1,beam.x,beam.z));
  const cap=find('crown');
  CITYDAMAGE.damage(find('mass'),12,true,true);
  assert.ok(cap.broken&&!parts().includes(cap),'砸碎下层后上层残板不能悬空');
  gameOver('cat');step(['again',false]);
  assert.ok(!parts().length&&!CITYBREACH.ruined(b.id)&&CITYGAME.enterBuilding(b.id,0),'新局没有残留的废墟碰撞或资产');

  // B07: 12 栋以上不同尺寸与外立面的建筑应呈现 4 种坍塌原型，且可踏斜板顶点与碰撞高度误差 < 1mm。
  {
    const sampleBlds=CITY3D.allBuildings.filter(q=>q.w>=10&&q.d>=10&&q.floorCount>=2).slice(0,24);
    const archetypes=new Set(),massRatios=new Set();
    for(const sb of sampleBlds){
      const sx=(sb.x0+sb.x1+1)/2,sz=(sb.y0+sb.y1+1)/2;
      const site=ruinStructure(sb,sx,sz,0,0);
      assert.ok(site.archetype,'废墟应包含原型标签');
      archetypes.add(site.archetype);
      const req=['lintel','cheek-1','cheek1','landing','ramp','wall','mass','crown'];
      for(const nm of req){
        const pt=site.parts.find(p=>p.name===nm);
        assert.ok(pt,`${sb.id} 缺少必需废墟构件 ${nm}`);
        assert.ok(Number.isFinite(pt.x+pt.z+pt.low+pt.top+pt.w+pt.d+pt.yaw),'构件坐标含非有限值');
      }
      const m=site.parts.find(p=>p.name==='mass');
      massRatios.add(Math.round((m.top/Math.max(1,site.height))*10));
      const sk=rubbleSkin();
      const rp=site.parts.find(p=>p.name==='ramp');
      sk.slab(rp,ruinPalette(site));
      const geo=sk.geometry();
      const pos=geo.attributes.position.array;
      for(let i=0;i<pos.length;i+=3){
        assert.ok(Number.isFinite(pos[i]+pos[i+1]+pos[i+2]),'废墟几何顶点含 NaN/Inf');
      }
      const rMesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
      const rayc=new THREE.Raycaster();
      const {c,s}=rp.solidShape;
      // 单条射线可能落入真实凹刻的裂纹。取角色脚下横截面的承重面，同时检查裂纹有底、没有凸出板面。
      const radius=HERO3.get('hamster').body.waist;
      for(let j=-9;j<=9;j++){
        const v=rp.d*j/20,top=rubbleHeight(rp,v);
        let support=-Infinity;
        for(const u of [-radius,0,radius]){
          const wx=rp.x+v*s+u*c,wz=rp.z+v*c-u*s;
          rayc.set(new THREE.Vector3(wx,rp.top+2,wz),new THREE.Vector3(0,-1,0));
          const hit=rayc.intersectObject(rMesh,false)[0];
          assert.ok(hit&&hit.point.y>=top-.031&&hit.point.y<=top+.001,
            `${sb.id} 斜板断面缺失或超出裂纹深度 u=${u} v=${v} y=${hit?.point.y} top=${top}`);
          support=Math.max(support,hit.point.y);
        }
        assert.ok(Math.abs(support-top)<.001,`${sb.id} 斜板承重面与 rubbleHeight 偏差过大`);
      }
      geo.dispose();
    }
    assert.equal(archetypes.size,4,'抽样建筑应覆盖全部 4 种坍塌原型');
    assert.ok(massRatios.size>=2,'主堆高差比例应有明显变化');
  }
})();
