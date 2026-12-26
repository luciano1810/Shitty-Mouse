// 沿用手掌、拖把头和手电筒的原局部原点。同款手持物共享一份带材质编号的网格。
const HandTools=(()=>{
  let surface;
  const part=MeshKit.models('hand:',{finishes:true,sides:10,
    material:()=>surface??=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true),
    mount:m=>{m.material.__keep=m.geometry.__keep=true;m.castShadow=false;m.receiveShadow=true;}});
  const black=0x212531,brass=0xc69850;
  const wire=(form,c,r,points)=>form(FORM3.tube(points.map(p=>new THREE.Vector3(...p)),r,7),c,0,0,0);
  function carry(type,paint){
    if(!['briefcase','bag','shopping','cane','bottle'].includes(type))return null;
    const bag=type==='bag'||type==='briefcase';
    return part(bag?type+paint:type,(box,cyl,dot,form,coat)=>{
      if(type==='cane'){
        coat('wood',()=>{
          cyl(0x6a4331,0,-.395,0,.013,.785);
          wire(form,0x8a6246,.016,[[-.034,-.008,0],[0,.006,0],[.041,.002,0],[.063,-.011,0],[.062,-.029,0]]);
        });
        cyl(brass,0,-.043,0,.016,.022);
        cyl(brass,0,-.764,0,.016,.017);
        coat('rubber',()=>cyl(black,0,-.793,0,.02,.036));
      }else if(type==='bottle'){
        coat('gloss',()=>form(FORM3.loft('y',[[-.21,.03,.03],[-.202,.036,.036],[-.064,.035,.035],
          [-.041,.031,.031],[-.026,.019,.019],[.03,.015,.015],[.039,.018,.018]],14),0x356345,0,0,.03));
        cyl(brass,0,.043,.03,.019,.012);
        coat('matte',()=>{
          cyl(0xf4dfae,0,-.128,.03,.037,.068);
          cyl(0xc35336,0,-.15,.03,.0376,.013);
          dot(0x25604d,0,-.119,.066,.016,.016,.002);
        });
      }else if(type==='shopping'){
        // 纸袋保留敞口和内侧折边，两根提绳穿过袋口。
        for(const s of [-1,1]){
          box(0xdeb880,0,-.141,.022+s*.049,.171,.194,.005);
          box(0xbd9260,.083*s,-.141,.022,.005,.194,.094);
          box(0xe9ce97,0,-.053,.022+s*.049,.174,.023,.009);
          wire(form,0x674535,.004,[[-.042,-.064,.022+s*.052],[-.033,-.015,.022+s*.032],
            [0,.006,.022+s*.011],[.033,-.015,.022+s*.032],[.042,-.064,.022+s*.052]]);
          dot(0x4b8867,0,-.14,.022+s*.052,.036,.037,.002);
          box(0xffdda1,0,-.139,.022+s*.054,.008,.044,.002,0,-.36);
        }
        box(0x906947,0,-.237,.022,.171,.007,.102);
        dot(0x8ba146,-.038,-.066,.017,.038,.051,.035);
        dot(0xd66c44,.031,-.074,.027,.035,.059,.032);
      }else{
        const w=type==='briefcase'?.232:.161,d=type==='briefcase'?.078:.107;
        const trim=RIG.shadeHex(paint,1.26);
        coat('cloth',()=>{
          form(FORM3.bevel(w,.17,d,.014),paint,0,-.122,.02);
          form(FORM3.bevel(w+.003,.07,d+.005,.009),trim,0,-.068,.02);
          wire(form,paint,.009,[[-.041,-.037,.02],[-.033,-.003,.02],[0,.002,.02],[.033,-.003,.02],[.041,-.037,.02]]);
          for(const s of [-1,1])box(trim,s*w*.36,-.135,.02,.012,.14,d+.003);
        });
        for(const s of [-1,1]){
          box(brass,s*.041,-.032,.02,.018,.013,.023);
          box(brass,s*w*.36,-.108,.025+d*.5,.019,.025,.008);
          box(black,s*w*.36,-.11,.03+d*.5,.007,.008,.003);
        }
      }
    });
  }
  function phone(){
    return part('phone',(box,cyl,dot,form,coat)=>{
      coat('metal',()=>form(FORM3.bevel(.07,.134,.013,.005),0x344151,0,0,0));
      coat('gloss',()=>form(FORM3.bevel(.062,.122,.003,.0014),0x529bc2,0,.001,.007));
      for(let j=0;j<3;j++)box(j===1?0x69d6af:0xf5fcf2,(j===1?.006:-.006),.027-j*.026,.009,.04,.017,.0015);
      box(black,0,.058,.009,.017,.004,.002);
      box(0xbcc5c6,-.035,.02,0,.003,.025,.005);
      form(FORM3.bevel(.032,.038,.005,.002),0x10151f,.014,.04,-.008);
      for(const y of [.032,.047]){
        cyl(0x8e989a,.016,y,-.011,.007,.003,0,0,Math.PI/2);
        cyl(0x1e3754,.016,y,-.013,.005,.002,0,0,Math.PI/2);
      }
    });
  }
  function torch(){
    return part('torch',(box,cyl,dot,form,coat)=>{
      const ring=(c,z,r,length)=>cyl(c,0,0,z,r,length,0,0,Math.PI/2);
      ring(0x414752,-.009,.031,.209);
      coat('rubber',()=>{
        ring(black,-.012,.033,.144);
        for(let j=0;j<6;j++)ring(0x383c44,-.077+.019*j,.034,.004);
      });
      ring(brass,-.101,.034,.009);
      ring(black,.1,.041,.057);
      ring(0x697584,.131,.045,.016);
      ring(0xc3a571,.14,.038,.005);
      coat('gloss',()=>ring(0xffefb0,.143,.033,.004));
      dot(0xe8863e,0,.033,.056,.012,.006,.014);
    });
  }
  function broom(crew,head){
    return part((crew?'street':'home')+(head?'Head':'Shaft'),(box,cyl,dot,form,coat)=>{
      const stripe=crew?0xf1a632:0x427883;
      if(!head){
        coat(crew?'wood':'metal',()=>cyl(crew?0xc59862:0xb6c3c6,0,.686,0,.015,1.3));
        coat('rubber',()=>cyl(black,0,1.28,0,.019,.157));
        for(const h of [.09,1.201,1.352])cyl(stripe,0,h,0,.021,.019);
        cyl(0x3c4756,0,.063,0,.022,.053);
        return;
      }
      if(crew){
        coat('wood',()=>form(FORM3.bevel(.424,.036,.085,.009),0x704d32,0,.059,0));
        box(stripe,0,.074,0,.421,.009,.089);
        coat('rubber',()=>{
          for(let i=-8;i<=8;i++)form(FORM3.loft('y',[[0,.014,.041],[.011,.013,.039],[.045,.011,.034]],6,.55),
            i%2?0x463b37:0x2d2928,i*.024,.001,0,0,-.014*i);
        });
      }else{
        coat('plastic',()=>form(FORM3.bevel(.289,.029,.122,.01),stripe,0,.033,0));
        coat('cloth',()=>{
          form(FORM3.bevel(.306,.026,.147,.009),0xd5c3a2,0,.013,0);
          for(let i=-7;i<=7;i++)box(i%2?0xc2ac8f:0xe2ccac,.019*i,.012,0,.013,.014,.153,0,0,.006*(i%3));
        });
      }
      cyl(0x475160,0,crew?.085:.06,0,.023,.082,0,Math.PI/2);
      for(const s of [-1,1])cyl(stripe,.04*s,crew?.085:.06,0,.013,.009,0,Math.PI/2);
    });
  }
  return {carry,phone,torch,broom};
})();

