const MirrorStage = (() => {
  'use strict';
  const makeSignMat=StoryProps.signPainter({header:66,title:88,caption:48});
  function room({siteKey:sk,baseY,mainX:mx,mainZ:mz,completed,stageRise=0}){
    const g=new THREE.Group(),view={root:g};
    g.name='story:ch4_indoor_'+sk;
    g.position.set(mx,baseY+stageRise,mz);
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
      g.add(StoryExhibits.build(sk));
      StoryProps.stand(g,makeSignMat('#1a2c3a','#c97a24','国际鼠害专家团 · 权威鉴定会','此乃史前翼龙 · 绝非老鼠','保险公司：不在理赔范围内'),4.1,-1.8);
    }else if(sk==='archive'){
      // 4-2 市政档案馆 F2：红章密封《七年零鼠患》铁皮档案柜阵
      box(0x2d3844,0,0.02,0,4.8,0.03,3.8);
      for(const ox of [-1.4,0,1.4]){
        box(0x475666,ox,0.92,-0.7,0.95,1.84,0.62);
        box(0xd93030,ox,1.32,-0.38,0.72,0.22,0.04); // 绝密红封条
      }
      g.add(StoryExhibits.build(sk));
      StoryProps.stand(g,makeSignMat('#242024','#c93030','市政档案馆 · 绝密封存区','七年零鼠患真实拒赔底档','严禁鼠类与记者翻阅'),4.0,-1.75);
    }else if(sk==='concert'){
      // 4-3 城市音乐厅 F2：指挥台 + 巨型金色低音大号（往喇叭口塞榴莲/汽水屎！）
      box(0x6e1f2c,0,0.02,0,5.0,0.03,4.0);
      box(0x3a2820,0,0.28,-0.7,2.4,0.54,1.4);  // 指挥台
      cyl(0xffcb38,0,1.25,-0.7,0.55,0.24);     // 巨型大号喇叭口
      cyl(0xd9a838,0,0.82,-0.7,0.22,0.68);     // 铜管身
      g.add(StoryExhibits.build(sk));
      StoryProps.stand(g,makeSignMat('#2a1524','#d99b38','潮湾保险 · 市民定心音乐会','和平安宁交响曲','请勿在场内发出任何吱吱声'),4.1,-1.8);
    }

    view.fx=StoryExhibits.fragments(g,sk,20,completed);
    if(sk==='concert'){
      // Each stage lamp has a matching housing and lights the conductor's podium.
      function stageLamp(x,color){
        const y=2.38,z=.91;
        box(0x28272d,x,y+.12,z,.31,.18,.31);
        box(color,x,y+.014,z,.23,.034,.23);
        const lamp=new THREE.SpotLight(color,1,4.1,.78,.48);
        lamp.position.set(x,y-.04,z);
        lamp.target.position.set(0,.75,-.63);
        g.add(lamp, lamp.target);
        return lamp;
      }
      const amber=stageLamp(1.17,0xffc979),blue=stageLamp(-1.17,0x73c9ff);
      view.fx.cue=time=>{
        const u=.5+.5*Math.sin(2.8*time);
        amber.intensity=.34+u*1.31;
        blue.intensity=1.83-u*1.42;
      };
    }
    view.parts=parts;
    R3.add(g);
    return view;
  }

  return {room};
})();
