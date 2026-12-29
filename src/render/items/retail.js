// 街边区块和可互动街具共用的柜体、商品和印刷图案。正面朝 +Z。
// 细节只写入各自的材质批次，碰撞由外壳和伸出的台面统一承担。
const RetailModels=(()=>{
  const ink=0x101d2a,night=0x203748,ivory=0xffefcd,steel=0xa6b9bd,brass=0xe6ac56;
  const red=0xd84736,teal=0x19827e,blue=0x26578c,sun=0xffbf36;
  const half=Math.PI/2;
  const glyphs={
    A:[[0,0,3,8,6,0],[1,3,5,3]],T:[[0,8,6,8],[3,8,3,0]],
    M:[[0,0,0,8,3,3,6,8,6,0]],N:[[0,0,0,8,6,0,6,8]],
    E:[[6,8,0,8,0,0,6,0],[0,4,5,4]],W:[[0,8,1,0,3,5,5,0,6,8]],
    S:[[6,8,0,8,0,4,6,4,6,0,0,0]],P:[[0,0,0,8,6,8,6,4,0,4]],
    O:[[1,0,0,1,0,7,1,8,5,8,6,7,6,1,5,0,1,0]]
  };
  // 同一个平面笔画接口也供转向、镜像地块上的报亭使用。
  function word(print,text,x,y,z,h,color){
    const unit=h/10;
    for(let i=0;i<text.length;i++){
      const left=x+((i-(text.length-1)/2)*10-3)*unit;
      for(const path of glyphs[text[i]])for(let j=2;j<path.length;j+=2){
        const a=path[j-2],b=path[j-1],dx=path[j]-a,dy=path[j+1]-b;
        print(left+(a+dx/2)*unit,y+(b+dy/2-4)*unit,z,
          (Math.hypot(dx,dy)+1.45)*unit,1.75*unit,color,Math.atan2(dy,dx));
      }
    }
  }
  // 印刷层用单面色片，避免整排书刊都变成立体的小字块。
  function cover(print,id,x,y,z,w,h){
    const i=id%6,paper=i===0||i===4;
    const tone=[ivory,teal,red,blue,0xe4ddc5,sun][i],type=paper||i===5?ink:ivory;
    const mark=(u,v,a,b,c,k=1,r=0,round=false)=>
      print(x+u*w,y+v*h,z+.0014*k,w*a,h*b,c,r,round);
    mark(0,0,1,1,tone,0);
    const title=paper?'NEWS':i===2?'PAWS':'SEA';
    const size=Math.min(h*.131,w*.153);
    word(print,title,x-.413*w+size*title.length/2,y+.362*h,z+.0016,size,type);
    if(title.length===3)mark(.167,.36,.12,.022,type);
    mark(.349,.363,.116,.116,paper||i===5?red:sun);
    mark(0,.259,.842,.021,type);
    if(paper){
      const s=i?1:-1;
      mark(s*.18,.041,.476,.322,i?teal:blue);
      mark(s*.26,.095,.146,.112,sun,2,0,true);
      for(let j=0;j<3;j++)mark(s*(.08+.122*j),-.067+.024*j,.099,.101+.048*j,night,2);
      for(let j=0;j<5;j++)mark(-s*.257,.163-j*.061,j===4?.21:.322,.024,ink);
      for(let j=0;j<4;j++)mark(0,-.199-j*.063,j===3?.61:.84,j?.022:.045,ink);
    }else if(i%2){
      // 海报上的日落、帆船和波纹
      mark(.169,.055,.365,.28,i===5?red:sun,2,0,true);
      mark(-.146,-.012,.038,.38,type);
      for(let j=0;j<4;j++)mark(-.201-.031*j,.089-j*.064,.072+j*.062,.065,type);
      mark(0,-.198,.612,.071,night,3);
      mark(.046,-.287,.748,.022,type);
      mark(-.148,-.36,.411,.022,type);
    }else{
      // 鼠刊封面
      for(const s of [-1,1])mark(s*.208,.076,.256,.202,ivory,2,0,true);
      mark(0,-.067,.506,.367,ivory,3,0,true);
      for(const s of [-1,1])mark(s*.102,-.043,.052,.045,ink,4,0,true);
      mark(0,-.153,.111,.068,red,4,0,true);
      mark(0,-.355,.752,.056,ivory);
    }
  }

  let shapes;
  function kit(part){
    if(!shapes)shapes={
      box:new THREE.BoxGeometry(1,1,1),round:FORM3.bevel(1,1,1,.021),
      rect:new THREE.PlaneGeometry(1,1),disc:new THREE.CircleGeometry(.5,12),
      drum:FORM3.loft('y',[[-.5,1,1],[.5,1,1]],10),
      bottle:FORM3.loft('y',[[0,.89,.89],[.08,1,1],[.65,1,1],[.8,.5,.5],[1,.48,.48]],10),
      bag:FORM3.loft('y',[[0,1,.22],[.25,1,.89],[.7,.98,1],[1,1,.18]],8,.48)
    };
    const box=(x,y,z,w,h,d,c,mat='solid',rx=0,rz=0)=>
      part(mat,Math.min(w,h,d)>.041?shapes.round:shapes.box,c,x,y,z,w,h,d,rx,0,rz);
    const cyl=(x,y,z,r,h,c,rx=0,rz=0)=>
      part('metal',shapes.drum,c,x,y,z,r,h,r,rx,0,rz);
    const print=(x,y,z,w,h,c,rz=0,round=false,ry=0,mat='solid',rx=0)=>
      part(mat,round?shapes.disc:shapes.rect,c,x,y,z,w,h,1,rx,ry,rz);
    const light=(x,y,z,w,h,c)=>print(x,y,z,w,h,c,0,false,0,'glow');
    return {box,cyl,print,light,part};
  }

  function vending({box,cyl,print,light,part},paint,kind='soda'){
    const snack=kind==='snack',rain=kind==='umbrella',station=kind==='station';
    const accent=rain?0xd8bcff:snack?sun:0x8fe7fb;
    // 机柜深 66 cm。门和内胆之间留出 18 cm 的实际货道。
    box(0,.071,0,.851,.142,.604,ink,'metal');
    box(0,1.033,-.092,.90,1.846,.476,paint);
    box(0,1.926,0,.913,.106,.674,paint);
    box(0,.353,.232,.898,.493,.194,paint);
    box(-.089,1.17,.15,.68,1.18,.027,night);
    box(-.423,1.173,.23,.054,1.18,.2,paint);
    box(.33,1.173,.23,.24,1.18,.2,paint);
    box(0,1.807,.233,.898,.154,.194,paint);
    for(const x of [-.39,.211])box(x,1.171,.322,.033,1.168,.041,steel,'metal');
    for(const y of [.606,1.733])box(-.09,y,.322,.624,.033,.04,steel,'metal');
    print(-.09,1.17,.339,.574,1.096,0x345d72,0,false,0,'glass');
    light(-.09,1.698,.307,.555,.018,accent);
    // 门楣徽标和侧面的气泡图案
    box(0,1.847,.334,.811,.146,.025,night);
    if(rain){
      print(0,1.87,.35,.163,.077,accent,0,true);
      print(0,1.832,.351,.162,.042,night);
      print(0,1.823,.352,.012,.069,ivory);
      print(.013,1.793,.352,.037,.012,ivory);
    }else if(snack){
      for(const s of [-1,0,1])print(s*.061,1.85,.35,.051,.085,s?ivory:sun,-s*.34,true);
    }else word(print,'POP',0,1.848,.35,.104,ivory);
    for(const s of [-1,1]){
      light(.281*s,1.849,.349,.184,.018,station?0xffffff:accent);
      print(s*.452,1.219,-.065,.396,.396,ivory,0,true,s*half);
      print(s*.455,1.219,-.065,.338,.338,paint,0,true,s*half);
      for(const [y,z,r] of [[1.157,-.038,.128],[1.297,-.106,.074],[1.261,.009,.035],
        [1.528,-.144,.115],[1.657,-.047,.05],[.947,.052,.074]])
        print(s*.458,y,z,r,r,accent,0,true,s*half);
      box(s*.451,1.01,.171,.008,1.716,.012,ink);
      for(let j=0;j<6;j++)box(s*.451,.269+j*.038,-.059,.011,.016,.312,night);
    }
    const flavors=[red,sun,teal,0x5f9cd4,0xf07434,0x97c550,0xc35275,ivory];
    for(let r=0;r<3;r++){
      const y=.685+.344*r;
      box(-.09,y-.032,.237,.587,.055,.167,steel,'metal');
      box(-.09,y-.037,.322,.57,.041,.009,ink);
      for(let j=0;j<4;j++){
        const milk=station&&r===2;
        const x=-.303+.142*j,c=milk?[blue,red,teal,0x85422c][j]:flavors[(r*3+j)%flavors.length];
        const label=c===ivory?blue:ivory;
        if(snack||(station&&r===0)){
          part('solid',shapes.bag,c,x,y,.237,.061,.221,.05,0,0,0);
          for(const dy of [.011,.212])box(x,y+dy,.237,.125,.019,.031,brass);
          print(x,y+.119,.29,.078,.081,sun,.2,true);
        }else if(rain){
          cyl(x,y+.087,.235,.039,.174,c);
          cyl(x,y+.197,.235,.016,.058,steel);
          box(x+.016,y+.229,.235,.066,.025,.031,ink);
          cyl(x+.038,y+.212,.235,.012,.038,ink);
          print(x,y+.088,.276,.058,.05,label);
        }else{
          if(milk||(j+r)%3===1){
            part('solid',shapes.bottle,milk?ivory:c,x,y,.238,.048,.231,.048,0,0,0);
            cyl(x,y+.232,.238,.029,.024,milk?c:label);
          }else{
            cyl(x,y+.098,.238,.05,.187,c);
            for(const dy of [.006,.194])cyl(x,y+dy,.238,.048,.012,steel);
          }
          print(x,y+.1,.289,.067,.061,milk?c:label,0,true);
          print(x,y+.1,.291,.034,.015,milk?ivory:c,.58);
        }
        print(x,y-.037,.328,.064,.019,ivory);
        print(x+.048,y-.037,.328,.014,.014,0x80e39b,0,true);
      }
    }
    // 独立的支付栏、投币口、找零槽和带斜盖的取货口
    box(.328,1.165,.334,.176,.755,.034,night);
    box(.328,1.397,.355,.144,.184,.018,ink);
    print(.328,1.414,.366,.118,.12,0x207887);
    light(.327,1.437,.368,.078,.014,accent);
    for(let i=0;i<3;i++)print(.298+.03*i,1.397,.368,.019,.021,ivory);
    cyl(.328,1.216,.359,.055,.023,steel,half);
    print(.328,1.216,.373,.012,.073,ink,.29);
    box(.328,1.087,.36,.137,.057,.029,ink);
    light(.328,1.097,.376,.108,.009,0x85ffbe);
    box(.328,.895,.357,.136,.092,.023,steel,'metal');
    print(.328,.895,.371,.112,.061,ink);
    box(-.074,.373,.333,.576,.229,.037,steel,'metal');
    box(-.074,.373,.355,.539,.194,.02,ink);
    box(-.074,.399,.37,.496,.115,.015,night,'metal',-.21);
    box(-.074,.281,.359,.543,.023,.066,steel,'metal');
    for(const s of [-1,1])print(-.074+s*.021,.522,.332,.061,.014,ivory,s*.52);
    box(0,1.027,-.332,.755,1.605,.021,night,'metal');
    box(0,1.027,-.345,.712,1.56,.012,0x536572,'metal');
    for(let i=0;i<9;i++)box(0,.384+i*.056,-.354,.51,.025,.015,ink);
    box(-.159,1.598,-.353,.245,.115,.009,ivory);
    for(let i=0;i<3;i++)box(-.159,1.57+i*.026,-.36,.185,.012,.006,ink);
  }
  return {kit,vending,cover,word};
})();
