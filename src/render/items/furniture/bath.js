function bathModels({C, CONTACT3, FURN, PI}){
  // 双壁陶瓷。外圈自下向上、内圈反向延伸至盆底，水面独立于缸沿。
  function porcelain(K,w,d,bottom,top,power,z=0){
    const a=w/2,b=d/2,H=top-bottom;
    K.form(FORM3.loft('y',[
      [bottom,a*.8,b*.69],[bottom+H*.10,a*.86,b*.775],
      [bottom+H*.49,a*.93,b*.906],[top-.041,a*.975,b*.962],
      [top-.025,a,b],[top-.006,a,b],[top,a-.009,b-.009],
      [top,a-.051,b-.05],[top-.014,a-.061,b-.061],
      [bottom+H*.5,a*.8,b*.70],[bottom+H*.29,a*.71,b*.57],
      [bottom+H*.24,a*.59,b*.49]
    ],24,power),C.ceramic,0,0,z,'gloss');
    const bke=K.b,owner=bke._cur||bke.collider;
    if(!owner)return;
    // 下半部较窄，分开盆沿。沿长边用带圆头的轮廓近似圆角。
    for(const [lo,hi,k] of [[bottom,bottom+H*.51,.915],[bottom+H*.51,top,1]]){
      const r=Math.min(a,b)*k*(power>.8?.87:.49);
      const x=bke.ox,cz=bke.oz+z,u=a*k-r,v=b*k-r;
      CONTACT3.record(owner,x,cz,2*u,2*b*k,lo,hi);
      CONTACT3.record(owner,x,cz,2*a*k,2*v,lo,hi);
      for(const sx of [-1,1])for(const sz of [-1,1])CONTACT3.record(owner,x+sx*u,cz+sz*v,2*r,2*r,lo,hi,0,true);
    }
  }
  function faucet(K,x,y,z){
    const V=THREE.Vector3;
    K.cyl(.039,.052,C.metal,x,y+.026,z,{seg:12,fin:'metal'});
    K.form(FORM3.tube([new V(0,0,0),new V(0,.147,0),new V(0,.178,.007),
      new V(0,.199,.03),new V(0,.209,.06),new V(0,.205,.097),
      new V(0,.191,.12),new V(0,.157,.132)],.015,10),C.metalL,x,y,z,'metal');
    K.cyl(.018,.018,C.metalD,x,y+.155,z+.132,{fin:'metal'});
    for(const s of [-1,1]){
      K.cyl(.021,.059,C.metalL,x+s*.072,y+.026,z,{fin:'metal'});
      K.cyl(.013,.006,s<0?0xb64d4a:0x4c849f,x+s*.072,y+.057,z);
    }
  }
  FURN.tub=function(K){
    const w=Math.min(K.w-.114,K.alongX?1.79:.842),d=Math.min(K.h-.114,K.alongX?.842:1.79);
    porcelain(K,w,d,.097,.593,.53);
    K.shadow(w*1.22,d*1.34);
    K.form(FORM3.loft('y',[[.447,w*.409,d*.365],[.46,w*.415,d*.374]],24,.53),C.water,0,0,0,'gloss');
    for(const sx of [-1,1])for(const sz of [-1,1])
      K.cyl(.04,.103,C.gold,sx*w*.31,.0515,sz*d*.255,{fin:'metal'});
    faucet(K,0,.584,-d/2+.037);
  };
  FURN.sink=function(K){
    K.cyl(.098,.672,C.ceramic,0,.336,0,{seg:12,fin:'gloss'});
    K.cyl(.132,.058,C.ceramic,0,.029,0,{seg:12,fin:'gloss'});
    porcelain(K,.631,.507,.635,.831,.68);
    K.cyl(.03,.012,C.metalD,0,.685,0,{fin:'metal'});
    faucet(K,0,.827,-.217);
    K.box(.525,.638,.026,C.woodD,0,1.434,-K.h/2+.055);
    K.box(.49,.607,.008,0x9eafb1,0,1.434,-K.h/2+.073,{fin:'gloss'});
    K.box(.525,.019,.108,C.metal,0,1.1,-K.h/2+.096,{fin:'metal'});
    K.shadow(.52,.56);
  };
  FURN.basin=FURN.sink;

  FURN.toilet=function(K){
    K.box(.394,.382,.18,C.ceramic,0,.59,-.239,{fin:'gloss',soft:true});
    K.box(.4,.032,.184,C.ceramic,0,.782,-.239,{fin:'gloss'});
    K.cyl(.031,.005,C.metalL,0,.799,-.239,{fin:'metal'});
    K.box(.222,.399,.322,C.ceramic,0,.2,-.138,{fin:'gloss',soft:true});
    K.cyl(.125,.229,C.ceramic,0,.115,.04,{fin:'gloss'});
    porcelain(K,.382,.523,.146,.403,.924,.059);
    const ring=FORM3.loft('y',[[.404,.183,.24],[.418,.192,.252],[.438,.176,.241],
      [.439,.129,.183],[.421,.121,.174],[.403,.134,.187]],22,.918);
    K.form(ring,C.white,0,0,.059,'gloss');
    K.cyl(.083,.01,C.water,0,.238,.053,{fin:'gloss'});K.shadow(.62,.85);
  };

  FURN.washer = function(K){
    const w=Math.min(.652,K.w-.13),d=Math.min(.606,K.h-.15),y=.421,z=d/2;
    for(const side of [-1,1])for(const end of [-1,1])
      K.cyl(.035,.033,C.black,(w/2-.061)*side,.0165,(z-.053)*end);
    K.box(w,.788,d,C.white,0,.426,0,{fin:'gloss'});
    K.box(w+.013,.034,d+.026,C.ceramic,0,.837,0,{fin:'gloss'});
    const circle=(r,h,color,offset,fin)=>K.cyl(r,h,color,0,y,z+offset,{seg:24,rx:PI/2,fin});
    circle(.241,.032,C.metalD,.014,'metal');
    circle(.224,.037,C.metalL,.031,'metal');
    circle(.199,.011,0x202831,.05,'gloss');
    circle(.179,.008,0x466173,.059,'glass');
    K.box(.031,.129,.024,C.metalD,.209,y,z+.057,{fin:'metal'});
    K.box(w-.043,.106,.016,C.metalD,0,.753,z+.008);
    K.cyl(.038,.04,C.metalL,0,.753,z+.034,{seg:16,rx:PI/2,fin:'metal'});
    K.box(.004,.017,.004,C.black,0,.772,z+.055);
    K.box(.17,.084,.016,C.white,-w*.282,.754,z+.022);
    K.box(.109,.016,.004,C.metalD,-w*.282,.771,z+.031);
    K.box(.127,.038,.005,C.cold,w*.282,.761,z+.017,{fin:'emit'});
    K.box(w-.05,.008,.005,C.seam,0,.11,z+.002);
    K.shadow(w*1.33,d*1.37);
  };
}
