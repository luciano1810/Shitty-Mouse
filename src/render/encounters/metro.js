const MetroModels = (() => {
  'use strict';
  const P=Math.PI;
  function busker(){
    const g=new THREE.Group();
    g.name='地铁奇遇 · 站台吉他卖艺';
    const stand=encounterPart('吉他立架与音箱',(box,cyl,sph,form)=>{
      box(0x28323e,-.55,.22,0,.38,.42,.28);
      cyl(0x525c66,.55,.55,0,.03,1.1);
      form(FORM3.loft('y',[[-.23,.041,.039],[-.218,.107,.053],[-.155,.164,.058],
        [-.081,.17,.059],[-.01,.098,.053],[.079,.114,.051],[.148,.135,.053],[.206,.087,.045],
        [.23,.031,.034]],16,.47),0xde9d55,.55,.68,.06);
      cyl(0x302021,.55,.724,.117,.043,.009,0,0,P/2);
      box(0x634434,.55,.919,.111,.052,.348,.019);
      box(0x412f2b,.55,.57,.12,.129,.018,.022);
      for(let j=-2;j<=2;j++)box(0xffdfa5,.55+.008*j,.821,.132,.002,.5,.002);
      for(const y of [.133,.311]){
        cyl(0x0a151f,-.55,y,.141,.086,.021,0,0,P/2);
        cyl(0x64707b,-.55,y,.153,.035,.012,0,0,P/2);
      }
    });
    const gcase=encounterPart('敞开天鹅绒琴盒',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('cloth',()=>{
        pad(0x252e36,0,.067,.95,.915,.134,.454);
        pad(0x942537,0,.129,.955,.82,.034,.372);
        pad(0x303036,0,.32,.71,.92,.44,.06,0,0,-.22);
        pad(0x7d3033,0,.32,.744,.845,.374,.027,0,0,-.22);
      });
      for(const s of [-1,1]){
        pad(0xb58644,s*.282,.075,1.175,.076,.071,.014);
        wire(0x714c34,.008,[[s*.369,.141,.975],[s*.378,.346,.755]],'cloth');
      }
      wire(0x644937,.012,[[-.091,.079,1.172],[-.083,.048,1.216],[.082,.048,1.216],[.094,.079,1.172]]);
      for(let i=0;i<4;i++)cyl(i%2?0xeac276:0xdeb246,.268*Math.cos(i*2.4),.151,.943+.081*Math.sin(i*2.4),.042,.009);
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
    const briefcase=encounterPart('被夹公文包',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('cloth',()=>{
        pad(0x67432f,0,-.222,0,.457,.331,.108);
        pad(0x885338,0,-.159,.049,.435,.178,.038);
      });
      for(const s of [-1,1]){
        pad(0x4d392b,s*.151,-.22,.059,.036,.293,.019);
        pad(0xe2af55,s*.151,-.216,.073,.052,.059,.011);
        box(0x422f22,s*.151,-.22,.081,.016,.018,.01);
      }
      wire(0x382a20,.016,[[-.078,-.063,0],[-.069,0,0],[.068,0,0],[.078,-.063,0]],'cloth',false);
    });
    briefcase.position.set(.057,1.027,-.412);
    g.briefcase=briefcase;
    g.add(briefcase);
    return g;
  }
  function swing(){
    const g=new THREE.Group();
    g.name='地铁奇遇 · 车厢急刹大摆锤';
    const trolley=encounterPart('买菜格子推车',(box,cyl,sph,form,coat)=>{
      const {wire,pad,wheel}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        wheel(s*.197,.107,0,.107,.062);
        wire(0x424f59,.014,[[s*.181,.102,0],[s*.181,.237,-.16],[s*.181,1.078,-.218]],'metal',false);
      }
      wire(0x28333b,.027,[[-.181,1.051,-.218],[-.162,1.16,-.223],[.16,1.16,-.223],[.18,1.051,-.218]],'rubber',false);
      pad(0x384452,0,.189,0,.417,.072,.36);
      coat('cloth',()=>{
        pad(0xa74442,0,.48,0,.421,.546,.354);
        for(let j=-2;j<=2;j++){
          box(0xe49071,j*.079,.487,.175,.022,.489,.012);
          box(0xead397,0,.489+j*.081,.18,.414,.014,.008);
        }
        pad(0x70343b,0,.732,0,.443,.044,.364);
      });
      for(let i=0;i<4;i++){
        const z=i*.062-.084;
        wire(i%2?0xf1c14d:0xe0a430,[.02,.051,.047,.014],[[-.16,.84,z],[-.064,.783,z],[.099,.818,z],[.151,.89,z]],'matte',false);
      }
    });
    g.trolley=trolley;
    g.add(trolley);
    return g;
  }

  return {busker, rush, swing};
})();
