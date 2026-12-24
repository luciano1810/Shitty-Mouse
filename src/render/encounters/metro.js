const MetroModels = (() => {
  'use strict';
  const P=Math.PI;
  function busker(){
    const g=new THREE.Group();
    g.name='地铁奇遇 · 站台吉他卖艺';
    const stand=encounterPart('吉他立架与音箱',(box,cyl)=>{
      box(0x28323e,-.55,.22,0,.38,.42,.28);
      cyl(0x525c66,.55,.55,0,.03,1.1);
      box(0xd9943b,.55,.68,.06,.34,.46,.1); // 靠架木吉他
    });
    const gcase=encounterPart('敞开天鹅绒琴盒',(box,cyl)=>{
      box(0x22272e,0,.08,.95,.92,.14,.46);
      box(0x9b1f2e,0,.16,.95,.82,.04,.38); // 红丝绒内衬
      box(0x22272e,0,.32,.71,.92,.44,.06,0,0,-.22); // 掀开盒盖
      cyl(0xffd24c,-.18,.19,.95,.05,.02);
      cyl(0xffe985,.12,.19,.99,.05,.02);
      cyl(0xffd24c,.26,.19,.91,.05,.02);
    });
    const poopInCase=encounterPart('琴盒重磅打赏',(box,cyl,sph)=>{
      sph(0x6b3a1c,0,.24,.95,.16,.11,.16);
      sph(0x7c4623,0,.32,.95,.11,.09,.11);
      sph(0x8a512a,0,.39,.95,.06,.06,.06);
    });
    poopInCase.visible=false;
    g.gcase=gcase;g.poopInCase=poopInCase;
    g.add(stand,gcase,poopInCase);
    return g;
  }
  function rush(){
    const g=new THREE.Group();
    g.name='地铁奇遇 · 早高峰挤门拉锯战';
    const briefcase=encounterPart('被夹公文包',(box)=>{
      box(0x6b3f21,0,.78,-.56,.46,.34,.12);
      box(0xd9a73b,0,.98,-.56,.16,.06,.05);
    });
    g.briefcase=briefcase;
    g.add(briefcase);
    return g;
  }
  function swing(){
    const g=new THREE.Group();
    g.name='地铁奇遇 · 车厢急刹大摆锤';
    const trolley=encounterPart('买菜格子推车',(box,cyl)=>{
      box(0xd94848,0,.48,0,.44,.58,.36);
      box(0xffdf4f,0,.82,0,.36,.16,.28); // 满车特价香蕉
      cyl(0x4f5a66,0,.72,-.22,.03,.9); // 拉杆
      cyl(0x22272e,-.2,.12,0,.11,.06,0,0,P/2);
      cyl(0x22272e,.2,.12,0,.11,.06,0,0,P/2);
    });
    g.trolley=trolley;
    g.add(trolley);
    return g;
  }

  return {busker, rush, swing};
})();
