const SailStage = (() => {
  'use strict';
  const makeSignMat=StoryProps.signPainter();
  function tank({x,z},gy){
    const g=new THREE.Group();
    g.name='story:ch9_riot_tank';
    g.position.set(x,gy,z);
    const {parts,box,cyl}=RIG.partList();
    // 履带 + 橄榄军绿装甲车体 + 旋转炮塔 + 长炮管 + 警示灯
    box(0x222629,-1.05,0.34,0,0.48,0.68,3.4);
    box(0x222629,1.05,0.34,0,0.48,0.68,3.4);
    box(0x3a4d34,0,0.82,0,2.1,0.72,3.1);
    box(0x2f402a,0,1.42,-0.1,1.35,0.58,1.55);
    box(0x263423,0,1.46,1.45,0.18,0.18,1.95);
    cyl(0xff4422,0,1.82,-0.25,0.14,0.22);
    g.add(RIG.meshOf(parts,RIG.matBody()));
    const sign=new THREE.Mesh(RIG.boxG(2.9,1.35,0.04),makeSignMat('#222e1d','#cc2b2b','● 潮湾保险特雇防暴坦克','全岛戒严清场专车','在履带前拉屎或按 E 看它原地漂移！'));
    sign.position.set(0,2.65,-0.2);
    g.add(sign);
    R3.add(g);
    return {root:g};
  }
  function room(key,{mainX:mx,baseY,mainZ:mz}){
    const g=new THREE.Group();
    let fx;
    g.name='story:ch9_indoor_'+key;
    g.position.set(mx,baseY,mz);
    const {parts,box,cyl}=RIG.partList();

    if(key==='art'){
      // 金边红丝绒隔离展台 + 五百万空白画布
      box(0x22262c,0,0.42,0,2.2,0.84,1.6);
      box(0xfcfaf2,0,0.88,0,1.75,0.08,1.25);
      box(0xd9a734,0,0.87,0,1.88,0.05,1.38);
      g.add(RIG.meshOf(parts,RIG.matBody()));
      const sign=new THREE.Mesh(RIG.boxG(3.5,1.72,0.04),makeSignMat('#1d1d22','#a87d1a','● 海风美术馆 · 顶级拍卖','¥500万极简空白画布','按 E 或拉屎现场创作《零赔付的凝视》！'));
      sign.position.set(0,2.45,-1.05);g.add(sign);
      fx=StoryProps.fragments(g,14,0.22,0.22,0.02,i=>i%2?0xffd540:0xffffff);
    }else if(key==='starbank'){
      // 全球卫星转播导播台
      box(0x1f2b38,0,0.58,0,2.8,1.16,1.1);
      box(0x18a0e8,0,1.35,-0.25,2.4,0.85,0.12);
      cyl(0xe63946,0.9,1.22,0.2,0.18,0.14);
      g.add(RIG.meshOf(parts,RIG.matBody()));
      const sign=new THREE.Mesh(RIG.boxG(3.5,1.72,0.04),makeSignMat('#12263a','#cc2233','● 全球卫星直播总控室','锁定防暴坦克漂移画面','按 E 或拉屎把坦克出丑发向全世界！'));
      sign.position.set(0,2.55,-0.75);g.add(sign);
      fx=StoryProps.fragments(g,12,0.24,0.08,0.24,()=>0x44ccff);
    }else if(key==='gate'){
      // 潮湾保险终极董事会金色圆桌 + 纯金零赔付巨印
      box(0x881e2a,0,0.02,0,4.8,0.04,3.4);
      box(0x3a2417,0,0.52,0,3.2,0.92,1.5);
      cyl(0xf0bd32,0,1.22,0,0.38,0.44);
      g.add(RIG.meshOf(parts,RIG.matBody()));
      const sign=new THREE.Mesh(RIG.boxG(3.6,1.76,0.04),makeSignMat('#3a1016','#b81d28','● 潮湾保险 · 最终董事会','绝不赔付五十块誓师大会','按 E 或拉屎砸碎纯金零赔付巨印！'));
      sign.position.set(0,2.48,-1.15);g.add(sign);
      fx=StoryProps.fragments(g,16,0.26,0.16,0.22,i=>i%2?0xffd23a:0xfff6dc);
    }
    R3.add(g);
    return {root:g,fx,parts};
  }

  return {tank, room};
})();
