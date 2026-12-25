const MirrorStage = (() => {
  'use strict';
  const makeSignMat=StoryProps.signPainter({header:66,title:88,caption:48});
  function room({siteKey:sk,baseY,mainX:mx,mainZ:mz}){
    const g=new THREE.Group(),view={root:g};
    g.name='story:ch4_indoor_'+sk;
    g.position.set(mx,baseY,mz);
    const {parts,box,cyl}=RIG.partList(10);

    if(sk==='museum'){
      // 4-1 自然博物馆 F2：巨型恐龙化石骨架多米诺 + 国际专家鉴定台
      box(0x283542,0,0.02,0,5.0,0.03,4.0);
      box(0x5c4738,0,0.35,-0.6,3.4,0.68,1.15); // 化石展台
      for(let i=-3;i<=3;i++){
        box(0xf4ead2,i*0.36,1.35+Math.cos(i*0.4)*0.32,-0.6,0.22,0.18,0.18); // 脊柱骨
        box(0xe8dcc0,i*0.36,1.02,-0.6,0.09,0.52,0.58);                      // 肋骨
      }
      box(0xf4ead2,1.45,1.88,-0.6,0.68,0.44,0.38);                          // 恐龙头骨
      g.add(RIG.meshOf(parts,RIG.matBody()));
      const scr=new THREE.Mesh(RIG.boxG(4.1,1.38,0.14),makeSignMat('#1a2c3a','#c97a24','国际鼠害专家团 · 权威鉴定会','此乃史前翼龙 · 绝非老鼠','保险公司：不在理赔范围内'));
      scr.position.set(0,2.35,-1.8);g.add(scr);
    }else if(sk==='archive'){
      // 4-2 市政档案馆 F2：红章密封《七年零鼠患》铁皮档案柜阵
      box(0x2d3844,0,0.02,0,4.8,0.03,3.8);
      for(const ox of [-1.4,0,1.4]){
        box(0x475666,ox,0.92,-0.7,0.95,1.84,0.62);
        box(0xd93030,ox,1.32,-0.38,0.72,0.22,0.04); // 绝密红封条
      }
      g.add(RIG.meshOf(parts,RIG.matBody()));
      const scr=new THREE.Mesh(RIG.boxG(4.0,1.32,0.14),makeSignMat('#242024','#c93030','市政档案馆 · 绝密封存区','七年零鼠患真实拒赔底档','严禁鼠类与记者翻阅'));
      scr.position.set(0,2.38,-1.75);g.add(scr);
    }else if(sk==='concert'){
      // 4-3 城市音乐厅 F2：指挥台 + 巨型金色低音大号（往喇叭口塞榴莲/汽水屎！）
      box(0x6e1f2c,0,0.02,0,5.0,0.03,4.0);
      box(0x3a2820,0,0.28,-0.7,2.4,0.54,1.4);  // 指挥台
      cyl(0xffcb38,0,1.25,-0.7,0.55,0.24);     // 巨型大号喇叭口
      cyl(0xd9a838,0,0.82,-0.7,0.22,0.68);     // 铜管身
      g.add(RIG.meshOf(parts,RIG.matBody()));
      const scr=new THREE.Mesh(RIG.boxG(4.1,1.35,0.14),makeSignMat('#2a1524','#d99b38','潮湾保险 · 市民定心音乐会','和平安宁交响曲','请勿在场内发出任何吱吱声'));
      scr.position.set(0,2.35,-1.8);g.add(scr);
    }

    const fxCol=sk==='museum'?0xf4ead2:sk==='archive'?0xfff6dc:0x9ae85c;
    view.fx=StoryProps.fragments(g,20,.24,.08,.20,i=>i%3?fxCol:0xff5a5a);
    view.parts=parts;
    R3.add(g);
    return view;
  }

  return {room};
})();
