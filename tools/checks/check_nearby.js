// B01: 鼠眼近景地表细节在满画质下连续跨格平移不应截断实例池或突然整尺寸弹出。
(()=>{
  'use strict';
  tideBoot();
  const step=command=>JSON.parse(tideTick(.016,JSON.stringify([command])));
  step(['start','home']);
  Graphics.limits.level=3;
  const scene=R3.scene;
  const home=OldTownBuildings.home;
  // 从出生屋院子跨过草地、人行道和马路，每步 0.25m。
  const x0=home.x0+.5,z0=home.z1+1.5;
  const prevScale=new Map();
  const pos=new THREE.Vector3(),quat=new THREE.Quaternion(),scl=new THREE.Vector3(),mat=new THREE.Matrix4();
  const seenKeys=new Set();
  const pools=['crumb','coin','grass','leaf','cap','can','paper','butt','ant','plug','web','drain'];
  function sample(wx,wz,stepIdx){
    Object.assign(rat,{x:wx*TILE,y:wz*TILE,vx:0,vy:0,jumpY:0,jumpVy:0});
    playerSupport();
    NEAR3.update(.016,scene,{x:wx,y:CITYGAME.groundYAt(wx*TILE,wz*TILE),z:wz},NearbyGround);
    const cur=new Map();
    for(const name of pools){
      const mesh=scene.getObjectByName('near:'+name);
      if(!mesh)continue;
      if(mesh.count>=mesh.instanceMatrix.count){
        assert.fail(`near:${name} pool overflow/saturation at step ${stepIdx}: ${mesh.count}/${mesh.instanceMatrix.count}`);
      }
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,mat);
        mat.decompose(pos,quat,scl);
        if(name==='ant')continue; // 蚂蚁做圆周运动，只检查池容量
        const key=name+':'+Math.round(pos.x*20)+','+Math.round(pos.z*20);
        const s=Math.max(scl.x,scl.y,scl.z);
        cur.set(key,s);
        seenKeys.add(key);
        if(stepIdx>0&&!prevScale.has(key)){
          // 新进入视野边缘的静态细节应从淡入小比例开始，不能突然以接近全尺寸弹出。
          assert.ok(s<=.35,`near:${name} popped in at scale ${s.toFixed(3)} near (${pos.x.toFixed(2)},${pos.z.toFixed(2)}) step ${stepIdx}`);
        }
      }
    }
    return cur;
  }
  const firstRun=sample(x0,z0,0);
  for(const [k,v] of firstRun)prevScale.set(k,v);
  for(let i=1;i<=40;i++){
    const next=sample(x0,z0+i*.25,i);
    for(const [key,scale] of prevScale)if(!next.has(key))
      assert.ok(scale<=.35,'仍在近景中的静物提前消失 '+key+' '+scale);
    prevScale.clear();
    for(const [k,v] of next)prevScale.set(k,v);
  }
  assert.ok(seenKeys.size>15,'跨院子到马路应看到多种近景地表细节');
  // 折返回原点，验证实例键和位置保持确定性一致。
  NEAR3.reset();
  const revisit=sample(x0,z0,0);
  assert.equal(revisit.size,firstRun.size,'折返原点后近景实例数量应一致');
  for(const [k,v] of firstRun){
    assert.ok(revisit.has(k),'折返后近景实例位置漂移: '+k);
    assert.ok(Math.abs(revisit.get(k)-v)<1e-3,'折返后近景实例缩放不一致: '+k);
  }
})();
