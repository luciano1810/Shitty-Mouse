const MirrorStage = (() => {
  'use strict';
  const makeSignMat=StoryProps.signPainter({header:66,title:88,caption:48});
  function room({siteKey:sk,baseY,mainX:mx,mainZ:mz,completed,stageRise=0}){
    const g=new THREE.Group(),view={root:g};
    g.name='story:ch4_indoor_'+sk;
    g.position.set(mx,baseY+stageRise,mz);
    const {parts,box,cyl}=RIG.partList(10);

    if(sk==='archive'){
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
      for(const {x,z,w,d,low,h,round} of StoryExhibits.concertBodies){
        if(round)cyl(0xffcb38,x,low+h/2,z,w/2,h);
        else box(low?0xd9a838:0x3a2820,x,low+h/2,z,w,h,d);
      }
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
