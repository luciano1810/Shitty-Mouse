const encounterPart=StreetModels.modelFactory('区域奇遇 · ');

const EncounterBirds = (() => {
  'use strict';
  const P=Math.PI;
  // ---- 精细可动鸟类骨架（白鹭 / 鸽子 / 海鸥，含独立振翅与步态/啄食动作） ----
  function makeArticulatedBird(style='egret'){
    const g=new THREE.Group();
    if(style==='egret'){
      g.name='精细白鹭';
      // 优雅流线型白羽躯干 + 分层尾羽
      const body=encounterPart('白鹭躯干',(box,cyl,sph)=>{
        sph(0xfafaf6,0,.64,0,.15,.14,.28);
        sph(0xf1f3f5,0,.60,-.18,.12,.10,.18);
        box(0xe8edf2,0,.58,-.35,.16,.04,.22,0,0,-.18); // 优雅尾羽
      });
      // 细长 S 形脖颈 + 头 + 冠羽 + 橙黄长喙 + 黑眼珠
      const neck=new THREE.Group();
      neck.position.set(0,.70,.20);
      const neckMesh=encounterPart('白鹭长颈',(box,cyl,sph)=>{
        cyl(0xfafaf6,0,.18,.04,.045,.36,0,0,-.22);
        cyl(0xfafaf6,0,.44,.01,.038,.26,0,0,.15);
        sph(0xfefefe,0,.60,.06,.078,.068,.105);
        box(0xf5f8fc,0,.64,-.08,.04,.025,.18,0,0,.25); // 飘逸白冠羽
        cyl(0xf29f24,0,.59,.22,.022,.26,0,0,P/2+.05); // 橙黄尖长喙
        sph(0x16191f,-.058,.62,.10,.018,.018,.018);
        sph(0x16191f,.058,.62,.10,.018,.018,.018);
      });
      neck.add(neckMesh);
      // 独立左/右展开羽翼（带翼尖飞羽层次）
      const wingL=new THREE.Group();wingL.position.set(-.13,.68,.02);
      wingL.add(encounterPart('白鹭左翼',(box)=>{
        box(0xf6f8fa,-.24,0,0,.48,.038,.24);
        box(0xe6ecf2,-.52,-.01,-.03,.32,.028,.19,0,-.1);
        box(0xdbe3ec,-.68,-.02,-.06,.16,.02,.13,0,-.18);
      }));
      const wingR=new THREE.Group();wingR.position.set(.13,.68,.02);
      wingR.add(encounterPart('白鹭右翼',(box)=>{
        box(0xf6f8fa,.24,0,0,.48,.038,.24);
        box(0xe6ecf2,.52,-.01,-.03,.32,.028,.19,0,.1);
        box(0xdbe3ec,.68,-.02,-.06,.16,.02,.13,0,.18);
      }));
      // 独立纤细黑灰长腿 + 橙黄脚爪
      const legL=new THREE.Group();legL.position.set(-.07,.54,-.02);
      legL.add(encounterPart('白鹭左腿',(box,cyl)=>{
        cyl(0x2c333b,0,-.26,0,.018,.52);
        box(0xe89b2d,0,-.52,.05,.09,.02,.14);
      }));
      const legR=new THREE.Group();legR.position.set(.07,.54,-.02);
      legR.add(encounterPart('白鹭右腿',(box,cyl)=>{
        cyl(0x2c333b,0,-.26,0,.018,.52);
        box(0xe89b2d,0,-.52,.05,.09,.02,.14);
      }));
      g.neck=neck;g.wingL=wingL;g.wingR=wingR;g.legL=legL;g.legR=legR;g.body=body;
      g.add(body,neck,wingL,wingR,legL,legR);
      return g;
    }
    const isGull=style==='gull';
    g.name=isGull?'精细海鸥':'精细广场鸽';
    const bodyCol=isGull?0xfafafa:0xdbe2ea,headCol=isGull?0xffffff:0x7c8e9e,wingCol=isGull?0xdce6f0:0x6b7c8d;
    const body=encounterPart(style+'_躯干',(box,cyl,sph)=>{
      sph(bodyCol,0,.14,0,.10,.085,.16);
      box(wingCol,0,.13,-.18,.12,.025,.12,0,0,-.15);
    });
    const neck=new THREE.Group();neck.position.set(0,.19,.11);
    neck.add(encounterPart(style+'_头',(box,cyl,sph)=>{
      sph(headCol,0,.04,.02,.062,.058,.068);
      box(isGull?0xff9b24:0xe29b38,0,.03,.10,.032,.026,.08);
      sph(0x16191f,-.048,.05,.05,.014,.014,.014);
      sph(0x16191f,.048,.05,.05,.014,.014,.014);
    }));
    const wingL=new THREE.Group();wingL.position.set(-.09,.17,0);
    wingL.add(encounterPart(style+'_左翼',(box)=>{
      box(wingCol,-.14,0,0,.28,.025,.14);
      if(isGull)box(0x222831,-.30,0,-.02,.10,.02,.10);
    }));
    const wingR=new THREE.Group();wingR.position.set(.09,.17,0);
    wingR.add(encounterPart(style+'_右翼',(box)=>{
      box(wingCol,.14,0,0,.28,.025,.14);
      if(isGull)box(0x222831,.30,0,-.02,.10,.02,.10);
    }));
    g.neck=neck;g.wingL=wingL;g.wingR=wingR;g.body=body;
    g.add(body,neck,wingL,wingR);
    return g;
  }

  function animateBird(bird,t,phase,flying,wading=false){
    if(!bird)return;
    if(flying){
      const flap=Math.sin(t*13.5+phase)*.78;
      if(bird.wingL)bird.wingL.rotation.z=flap+.12;
      if(bird.wingR)bird.wingR.rotation.z=-flap-.12;
      if(bird.neck){bird.neck.rotation.x=.55;bird.neck.rotation.y=0;}
      if(bird.legL)bird.legL.rotation.x=-1.15;
      if(bird.legR)bird.legR.rotation.x=-1.15;
    }else{
      // 地面合拢双翼、自然低头啄食/转头张望/交替迈步
      const rustle=Math.max(0,Math.sin(t*2.1+phase*1.7)-.72)*.8;
      if(bird.wingL)bird.wingL.rotation.z=-1.18+rustle;
      if(bird.wingR)bird.wingR.rotation.z=1.18-rustle;
      const peck=Math.max(0,Math.sin(t*1.6+phase*2.3)-.55)*1.8;
      if(bird.neck){
        bird.neck.rotation.x=peck;
        bird.neck.rotation.y=Math.sin(t*1.9+phase)*.48;
      }
      if(bird.legL&&bird.legR){
        const stride=wading?Math.sin(t*3.8+phase)*.38:0;
        bird.legL.rotation.x=stride;
        bird.legR.rotation.x=-stride;
      }
    }
  }

  return {makeArticulatedBird, animateBird};
})();
