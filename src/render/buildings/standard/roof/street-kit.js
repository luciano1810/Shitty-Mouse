// 街屋与仓库共用的屋面实例。底脚在 -.5，最高承载面在 .5。
function streetRoofKit(model){
  const iron=0x324146,silver=0xbac6c5,steel=0x71888c;
  const cistern=model('cistern',(lod,box,drum,part)=>{
    // 桶身向后让出爬梯的位置，四角支腿落在下箍内。
    for(const x of [-.23,.23])for(const z of [-.265,.185]){
      box(iron,x,-.31,z,.056,.38,.056);
      if(!lod)box(steel,x,-.474,z,.116,.052,.116);
    }
    drum(iron,0,-.132,-.04,.856,.058,.856);
    part(RIG.cylG(.5,.5,1,lod?8:14),0xb57443,0,.121,-.04,.813,.48,.813,'wood');
    part(RIG.cylG(.142,.5,1,lod?8:14),0x4f817d,0,.406,-.04,.896,.106,.896,'metal');
    drum(iron,0,.477,-.04,.244,.046,.244);
    if(lod===2)return;
    for(const y of [-.058,.134,.332])drum(iron,0,y,-.04,.834,.025,.834);
    for(const s of [-1,1]){
      box(silver,s*.102,-.033,.464,.019,.934,.023);
      for(const y of [-.132,.332])box(iron,s*.102,y,.407,.024,.026,.134);
      if(!lod)box(steel,s*.23,-.323,-.04,.024,.025,.556,'metal',s*.61);
    }
    for(let j=0;j<10;j++)box(silver,0,-.414+j*.087,.475,.209,.012,.02);
    if(!lod)drum(steel,-.215,-.29,-.067,.053,.42,.053);
  });
  const awning=model('awning',(lod,box)=>{
    const red=0xce4933,cream=0xffedc4,wood=0xb76a38;
    // 平顶与落脚面重合。红白条纹在檐边向下翻折，远景只保留布面和柱子。
    for(let j=-4;j<=4;j++){
      const tone=j%2?cream:red;
      box(tone,j/9,.477,0,1/9,.046,1,'cloth');
      if(lod<2)box(tone,j/9,.415,-.485,1/9,j%2?.085:.113,.026,'cloth');
    }
    for(const x of [-.458,.458]){
      for(const z of [-.424,.424]){
        box(iron,x,-.02,z,.019,.96,.033);
        if(!lod)box(iron,x,.376,z*.83,.012,.021,.228,'metal',Math.sign(z)*.77);
      }
      if(lod<2)box(cream,x,.441,0,.024,.036,.91);
    }
    if(lod===2)return;
    for(const x of [-.228,.228]){
      box(wood,x,-.193,0,.19,.035,.308,'wood');
      box(iron,x,-.35,0,.023,.3,.04);
      box(iron,x,-.485,0,.103,.03,.17);
      for(const s of [-1,1]){
        const a=x+s*.15;
        box(wood,a,-.312,0,.098,.028,.173,'wood');
        box(wood,a+s*.047,-.228,0,.012,.166,.173,'wood');
        for(const z of [-.067,.067])box(iron,a,-.411,z,.074,.178,.013);
      }
    }
  });
  const duct=model('duct',(lod,box,drum,part)=>{
    // 两套镜像风管，从外端立管抬升，向内折回接到大风帽。
    const casing=0x87989a;
    for(const s of [-1,1]){
      const x=s*.155;
      box(casing,s*.417,-.165,.184,.149,.67,.311);
      box(silver,s*.285,.013,.184,.15,.304,.293);
      box(casing,x,.015,.075,.14,.318,.529);
      drum(iron,x,.205,-.16,.182,.302,.405);
      part(RIG.cylG(.25,.5,1,[24,14,8][lod]),silver,x,.409,-.16,.282,.182,.626,'metal');
      if(lod===2)continue;
      drum(iron,x,.321,-.16,.281,.03,.624);
      drum(steel,x,.486,-.16,.167,.028,.371);
      drum(0x465558,x,.498,-.16,.136,.009,.302);
      if(!lod){
        for(let j=-2;j<=2;j++)box(silver,x+j*.024,.505,-.16,.008,.011,.282-.037*Math.abs(j));
        for(const t of [-1,1])box(iron,s*.417,-.165,.184+t*.157,.125,.498,.012);
      }
      box(iron,s*.417,-.461,.184,.166,.078,.352);
      box(iron,x,-.244,-.16,.112,.512,.25);
      drum(steel,x,.064,-.16,.221,.145,.49);
      drum(0xb78e53,x,.285,-.16,.198,.044,.442);
      for(const u of [.25,.35])box(steel,s*u,.013,.184,.013,.328,.319);
      if(!lod)for(let j=-2;j<=2;j++)
        box(iron,s*.493,-.204+j*.067,.184,.012,.024,.24);
    }
  });
  // 矩形采光天窗。基座与屋面相接，四周的窗台、顶框与玻璃压条对齐。
  const lantern=model('lantern',(lod,box)=>{
    const frame=0x52666b;
    box(frame,0,-.362,0,1,.276,1);
    box(0x527a84,0,.055,0,.906,.576,.906,'glass');
    box(iron,0,.348,0,.965,.062,.965);
    box(0x739da4,0,.408,0,.919,.062,.919,'glass');
    for(const s of [-1,1]){
      box(frame,s*.466,.433,0,.034,.134,.966);
      box(frame,0,.433,s*.466,.898,.134,.034);
      if(lod===2)continue;
      for(const t of [-1,1])box(frame,s*.441,.05,t*.441,.052,.57,.052);
      box(steel,0,-.218,s*.465,.964,.042,.034);
      box(steel,s*.465,-.218,0,.034,.042,.897);
      box(iron,0,.05,s*.456,.019,.57,.024);
      box(iron,s*.456,.05,0,.024,.57,.019);
    }
    box(frame,0,.462,0,.026,.056,.9);
    box(frame,0,.462,0,.9,.056,.026);
    if(!lod)for(const s of [-1,1])box(steel,s*.223,.446,0,.011,.024,.898);
  });
  return {cistern,awning,duct,lantern};
}
