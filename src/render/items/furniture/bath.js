function bathModels({C, CONTACT3, FURN, PI}){
  const strip=new THREE.BoxGeometry();
  const flat=(K,x,y,z,w,h,d,tint,finish='metal',turn=0)=>
    K.b.add(strip,tint,finish,x,y,z,0,0,turn,w,h,d);
  const ring=(r,width,n=18)=>new THREE.TorusGeometry(r,width,5,n);
  const drainRim=ring(.03,.0039).rotateX(PI/2),mixerRim=ring(.025,.0034).rotateX(PI/2);
  const mount=FORM3.loft('y',[[0,.028,.028],[.005,.028,.028],[.012,.023,.023],[.019,.022,.022]],12);
  const deck=FORM3.bevel(.227,.015,.072,.006);
  const shank=FORM3.bevel(.041,.012,.014,.005);
  const drainBore=new THREE.CircleGeometry(.0045,7).rotateX(-PI/2);
  const washerDoor=new THREE.LatheGeometry([[.239,.014],[.242,.027],[.237,.046],[.221,.058],
    [.207,.063],[.194,.057],[.192,.049]].map(p=>new THREE.Vector2(...p)),32).rotateX(PI/2);
  const glassLip=ring(.179,.008,28),modeLip=ring(.039,.004);
  const doorLens=FORM3.loft('z',[[.049,.171,.171],[.064,.171,.171],[.077,.141,.141],[.081,.089,.089]],28);
  const button=FORM3.bevel(.028,.011,.007,.003),handle=FORM3.bevel(.029,.123,.027,.009);
  const screen=FORM3.bevel(.136,.047,.008,.003);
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
    ],24,power,(i,u,v)=>{
      const k=[.69,.81,.898,.956,.979,.99,1,.954,.773,.748,.781,.86][i]+(i>=8?.055*v:.029*u);
      return [k*.973,k,k*1.022];
    }),C.ceramic,0,0,z,'gloss');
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
    K.form(deck,0x84999e,x,y+.005,z,'metal');
    K.b.model(AtelierModels.model('basinTap'),x,y,z,0,1,1,1);
    K.form(mixerRim,0xc3d3ce,x,y+.052,z,'metal');
    K.form(mixerRim,0x57666b,x,y+.154,z+.132,'metal',0);
    for(const s of [-1,1]){
      K.form(mount,C.metal,x+s*.072,y+.006,z,'metal');
      K.cyl(.021,.059,C.metalL,x+s*.072,y+.026,z,{fin:'metal'});
      K.form(shank,C.metal,x+s*.097,y+.045,z,'metal');
      K.form(shank,0xbbc9c7,x+s*.072,y+.045,z+.014,'metal',PI/2);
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
    // 盛水线内壁高光和两侧安全扶手。
    const V=THREE.Vector3;
    for(const sign of [-1,1]){
      const x=w*.461*sign;
      K.form(FORM3.tube([new V(x,.561,-.151),new V(x,.628,-.131),new V(x,.651,-.099),
        new V(x,.651,.099),new V(x,.628,.131),new V(x,.561,.151)],.013,8),C.metalL,0,0,0,'metal');
    }
  };
  FURN.sink=function(K){
    K.cyl(.098,.672,C.ceramic,0,.336,0,{seg:12,fin:'gloss'});
    K.cyl(.132,.058,C.ceramic,0,.029,0,{seg:12,fin:'gloss'});
    K.form(FORM3.loft('y',[[.048,.117,.12],[.074,.129,.126],[.103,.112,.111],
      [.185,.1,.099],[.453,.101,.099],[.559,.111,.106],[.618,.162,.134],
      [.645,.203,.156]],16,.76),C.ceramic,0,0,0,'gloss');
    porcelain(K,.631,.507,.635,.831,.68);
    K.cyl(.03,.012,C.metalD,0,.685,0,{fin:'metal'});
    K.form(drainRim,C.metalL,0,.691,0,'metal');
    for(let j=0;j<6;j++){
      const a=PI*j/3;
      K.form(drainBore,0x172529,.017*Math.cos(a),.6916,.017*Math.sin(a),'rubber');
    }
    flat(K,0,.773,-.184,.068,.012,.015,0x304047);
    faucet(K,0,.827,-.217);
    K.box(.525,.638,.026,C.woodD,0,1.434,-K.h/2+.055);
    K.box(.49,.607,.008,0x9eafb1,0,1.434,-K.h/2+.073,{fin:'gloss'});
    K.box(.525,.019,.108,C.metal,0,1.1,-K.h/2+.096,{fin:'metal'});
    for(const s of [-1,1]){
      flat(K,s*.25,1.433,-K.h/2+.076,.018,.638,.01,0x8d8068);
      flat(K,s*.196,1.067,-K.h/2+.074,.021,.081,.042,0x58676d);
    }
    flat(K,0,1.729,-K.h/2+.082,.498,.017,.021,0xc8b592);
    flat(K,0,1.126,-K.h/2+.082,.498,.019,.021,0x948060);
    K.form(FORM3.bevel(.118,.034,.062,.016),0xcfa36c,-.13,1.126,-K.h/2+.107,'gloss');
    K.form(FORM3.bevel(.061,.092,.06,.012),0x387775,.166,1.154,-K.h/2+.108,'gloss');
    K.form(FORM3.bevel(.033,.026,.032,.006),0xd0cab1,.166,1.21,-K.h/2+.108,'metal');
    flat(K,.18,1.228,-K.h/2+.108,.059,.009,.018,0xded9be);
    flat(K,.166,1.153,-K.h/2+.139,.045,.035,.005,0xddd5ac,'matte');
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
    // 内桶冲孔、深色门封和弧面观察窗分成独立的剖面，仍绑定机身同一损毁范围。
    K.form(washerDoor,0x879797,0,y,z,'metal');
    K.form(glassLip,0x272f33,0,y,z+.056,'rubber');
    for(let i=0;i<20;i++){
      const a=PI*i/10,c=Math.cos(a),s=Math.sin(a);
      flat(K,c*.145,y+.145*s,z+.057,.009,.031,.004,i%2?0x526267:0x435660,'metal',a);
      if(i%4===2)flat(K,c*.11,y+.11*s,z+.057,.032,.009,.004,0x53696d,'metal',a);
    }
    for(let j=0;j<3;j++)K.b.add(FORM3.cushion(.109,.054,.021),[0x477777,0x9f9788,0x60747f][j],
      'cloth',-.083+j*.076,y-.087+.017*Math.cos(4*j),z+.063,0,0,-.22+j*.263);
    K.form(doorLens,0x7897a1,0,y,z,'glass');
    K.form(handle,0xb6c3c2,.214,y,z+.069,'metal');
    K.box(.031,.129,.024,C.metalD,.209,y,z+.057,{fin:'metal'});
    K.box(w-.043,.106,.016,C.metalD,0,.753,z+.008);
    K.cyl(.038,.04,C.metalL,0,.753,z+.034,{seg:16,rx:PI/2,fin:'metal'});
    K.box(.004,.017,.004,C.black,0,.772,z+.055);
    K.box(.17,.084,.016,C.white,-w*.282,.754,z+.022);
    K.box(.109,.016,.004,C.metalD,-w*.282,.771,z+.031);
    K.form(modeLip,0xa5aca5,0,.753,z+.035,'metal');
    for(let j=-3;j<=3;j++){
      const a=j*.511;
      flat(K,.05*Math.sin(a),.753+.05*Math.cos(a),z+.018,.004,.007,.004,j?0xe2dec9:0x7bd3c9,'matte',-a);
    }
    const cx=w*.282,dy=.763;
    K.form(screen,0x162e38,cx,dy,z+.02,'gloss');
    for(let j=0;j<3;j++){
      const x=cx+(j-1)*.027;
      for(const k of [-1,1]){
        flat(K,x+.008,dy+k*.006,z+.025,.003,.009,.002,C.cold,'emit');
        if(j===2||j===1&&k<0)flat(K,x-.008,dy+k*.006,z+.025,.003,.009,.002,C.cold,'emit');
        if(j)flat(K,x,dy+k*.012,z+.025,.014,.003,.002,C.cold,'emit');
      }
      if(j===1)flat(K,x,dy,z+.025,.014,.003,.002,C.cold,'emit');
      K.form(button,j===2?0x579694:0x71858a,cx+(j-1)*.041,.721,z+.022,'plastic');
    }
    for(const side of [-1,1]){
      for(let i=-1;i<=1;i++)flat(K,side*(w*.5+.001),.441,i*d*.227,.004,.509,.014,0xb3bfbe);
      flat(K,side*(w*.5+.002),.806,0,.005,.008,d-.041,0x4f6266);
      flat(K,side*(w*.5+.002),.119,0,.005,.011,d-.04,0xa6b2b0);
    }
    flat(K,.197,.146,z+.003,.094,.055,.009,0xa7b4b1);
    flat(K,.197,.146,z+.008,.081,.041,.005,0xd5dedc);
    flat(K,.197,.158,z+.012,.035,.006,.006,0x6f7d7c);
    K.box(w-.05,.008,.005,C.seam,0,.11,z+.002);
    K.shadow(w*1.33,d*1.37);
  };
}
