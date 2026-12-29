// G01 / B01 骑楼站。站台和街口都按窗间柱定开间，拱顶、楣板、挑檐沿同一根轴线放样。
module.exports=function qilou(K,s,street){
  const {box,face,line,beam,series,skin,live,random}=K;
  const {PI,sin,cos}=Math;
  const lime=0xf3e6c8,cream=0xfff4d7,sand=0xdabe91,stone=0xbaa88b,ochre=0xd29c65;
  const teal=0x15574e,jade=0x358375,deep=0x103b39,steel=0x233632,gold=0xc6934a,clay=0xa6472d;
  const panes=[0x21464c,0x2a5558,0x335f61,0x376260,0x274b51];
  const pane=()=>panes[Math.floor(random()*panes.length)];
  const rail=(c,x,y,z,w,h,t)=>box(c,x,y,z,w,h,t,'metal');
  // Extruded annular sectors retain their reveal at ground level, even edge-on.
  function arc(x,y,z,d,rx,ry){
    return (a,r,t)=>[x+cos(a)*(rx+r),y+sin(a)*(ry+r),z+d*t];
  }
  function mould(p,c,inside,outside,back,front,n=24,a=0,b=PI,mat='stone'){
    let u=p(a,inside,front),v=p(a,outside,front),U=p(a,inside,back),V=p(a,outside,back);
    if(b-a<2*PI)face(c,[u,U,V,v],mat);
    for(let i=1;i<=n;i++){
      const t=a+(b-a)*i/n,q=p(t,inside,front),r=p(t,outside,front),Q=p(t,inside,back),R=p(t,outside,back);
      face(c,[u,v,r,q],mat);
      face(c,[u,q,Q,U],mat);
      face(c,[v,V,R,r],mat);
      u=q;v=r;U=Q;V=R;
    }
    if(b-a<2*PI)face(c,[u,v,V,U],mat);
  }
  function rosette(x,y,z,d,r){
    const p=arc(x,y,z,d,r,r);
    face(deep,series(0,2*PI,24,a=>p(a,0,0)).slice(1),'glass',.23);
    mould(p,gold,0,.041,-.04,.045,24,0,2*PI,'metal');
    for(let j=0;j<8;j++)beam(j%2?jade:gold,[x,y,z+d*.038],p(j*PI/4,0,.038),.034,.042);
    face(cream,series(0,2*PI,16,a=>p(a,-r*.7,.073)).slice(1));
  }
  // Outer arch and the smaller inset timber fanlight have distinct spring lines.
  function fan(x,y,z,d,w,h,n){
    const p=arc(x,y,z,d,w/2,h);
    face(deep,series(0,PI,n*2,t=>p(t,0,0)),'metal');
    for(let j=0;j<n;j++){
      const a=PI*j/n,b=PI*(j+1)/n,core=[x,y,z+d*.013];
      face(j%3?pane():0x50807b,[core,p(a,-.029,.013),p((a+b)/2,-.029,.013),p(b,-.029,.013)],'glass',.4);
      if(j)beam(gold,[x,y,z+d*.05],p(a,0,.05),.037,.044);
    }
    mould(p,teal,-.028,.055,-.016,.087,n*2,0,PI,'metal');
    mould(p,gold,.053,.078,.029,.097,n*2,0,PI,'metal');
    rail(deep,x,y,z+d*.048,w+.15,.106,.142);
    rail(gold,x,y+.039,z+d*.129,w+.102,.021,.033);
  }
  function windowBay(x,y,z,d,w,h,shutters=false){
    const Z=t=>z+d*t;
    const r=shutters?w*.29:w*.42,top=y+h;
    box(deep,x,y+h/2,z,w,h,.107,'metal');
    for(const side of [-1,1]){
      const u=x+side*r/2;
      box(pane(),u,y+h*.5,Z(.065),r-.052,h-.088,.035,'glass',.27+random()*.24);
      rail(teal,u,y+.36*h,Z(.105),r,.058,.067);
      rail(teal,u,y+.8*h,Z(.105),r,.049,.067);
      rail(jade,x+side*r,y+h*.5,Z(.098),.067,h,.092);
      if(shutters){
        const span=w/2-r-.031,cx=x+side*(w/2-span*.5);
        rail(teal,cx,y+h/2,Z(.15),span,h,.15);
        for(let i=0;i<10;i++)rail(i%2?0x337a68:0x3d8373,cx,y+h*(i+.5)/10,Z(.238),span-.047,h*.064,.068);
      }
    }
    rail(teal,x,y+h*.5,Z(.111),.059,h,.11);
    box(stone,x,y-.116,Z(.105),w+.266,.187,.333);
    box(cream,x,y-.019,Z(.123),w+.307,.079,.428);
    const rise=w*.284;
    fan(x,top,Z(.018),d,w,rise,8);
    const surround=arc(x,top,z,d,w/2,rise);
    mould(surround,stone,.079,.218,-.066,.151,16);
    mould(surround,cream,.106,.191,.094,.218,16);
    box(lime,x,top+rise+.163,Z(.177),.197,.277,.215);
    for(const side of [-1,1])box(lime,x+side*(w/2+.128),y+h/2,Z(.086),.114,h,.219);
  }
  // Projecting stone stools support the tiled parapet. The underside is visible from the pavement.
  function corbel(x,y,z,d,w){
    const a=[[-.08,-.51],[.052,-.51],[.13,-.43],[.146,-.31],[.27,-.16],[.39,-.125],[.39,0],[-.08,0]];
    const pt=(i,j)=>[x+j*w/2,y+a[i][1],z+d*a[i][0]];
    for(const j of [-1,1])for(let i=0;i<a.length-2;i++)face(lime,[pt(7,j),pt(i,j),pt(i+1,j)]);
    for(let i=0;i<a.length;i++){
      const next=(i+1)%a.length;
      face(i%2?lime:stone,[pt(i,-1),pt(next,-1),pt(next,1),pt(i,1)]);
    }
    box(cream,x,y-.025,z+d*.135,w+.109,.092,.614);
  }
  function tile(x,y,z,d,w,c){
    const v=(a,b,h)=>[x+w*a,y+w*b,z+d*h];
    face(c,[v(-.49,-.49,0),v(.49,-.49,0),v(.49,.49,0),v(-.49,.49,0)],'metal');
    face(lime,[v(0,-.46,.009),v(.46,0,.009),v(0,.46,.009),v(-.46,0,.009)]);
    for(const side of [-1,1]){
      face(jade,[v(0,0,.016),v(.082,.128*side,.016),v(0,.337*side,.016),v(-.082,.128*side,.016)],'metal');
      face(teal,[v(0,0,.016),v(.128*side,.082,.016),v(.337*side,0,.016),v(.128*side,-.082,.016)],'metal');
    }
  }
  function pier(x,z,d,base,top,width,streetPost){
    // Every solid section below the head follows the same damage owner as its stonework.
    const part=(c,y,h,w,t,mat)=>{
      box(c,x,y+h/2,z,w,h,t,mat);
      if(streetPost)live?.box(z,x,t,w,y,y+h);
      else live?.foot(x,z,w,t,y,h);
    };
    const foot=width*1.53;
    part(0x77715f,base,.145,foot,foot);
    part(0x9a967e,base+.145,.425,foot-.076,foot-.077);
    part(lime,base+.57,.112,foot,.112+width);
    part(sand,base+.682,top-base-1.019,width,width+.048);
    part(stone,top-.337,.137,width+.091,width+.094);
    part(lime,top-.20,.129,width+.225,width+.227);
    part(cream,top-.071,.071,width+.31,width+.316);
    const h=top-base-1.082;
    for(const i of [-1,1])rail(lime,x+i*width*.327,base+.707+h/2,z+d*(width*.5+.034),width*.135,h,.037);
    rail(teal,x,base+.728+h*.5,z+d*(width*.5+.028),.073,h-.096,.02);
    rail(gold,x,top-.292,z+d*(width*.5+.061),width+.081,.036,.028);
  }
  if(street){
    const top=s.levels.at(-1)+3.08;
    live?.use('canopy');
    for(const [y,c,w,h,l] of [[3.328,teal,5.94,.125,3.53],[3.429,cream,6.106,.091,3.66],[3.536,sand,5.96,.135,3.576],
      [3.647,teal,6.12,.088,3.686],[3.708,gold,6.155,.042,3.724]])rail(c,.79,y,3.007,w,h,l);
    rail(ochre,.79,3.478,4.792,5.892,.264,.121);
    for(let j=0;j<22;j++)tile(-1.94+.261*j,3.478,4.86,1,.235,j%2?teal:deep);
    for(const d of [-1,1]){
      live?.use('post',d);
      const x=d<0?-1.858:3.445;
      pier(x,4.14,1,.128,2.499,.289,true);
      box(lime,x,2.884,4.14,.277,.77,.286);
      corbel(x,3.205,4.022,-1,.226);
      line(teal,series(0,PI/2,14,a=>[x,2.513+.663*sin(a),4.132-.812*(1-cos(a))]),.138,.121);
      for(const u of [-1,1])beam(gold,[x+u*.114,2.626,4.153],[x+u*.114,3.149,3.68],.039);
    }
    // The sign and the map stay on their own breakable frames below the upper loggia.
    live?.use('roof');
    for(const [y,c,h,w] of [[top-.262,stone,.136,3.58],[top-.135,lime,.132,3.71],[top+.004,teal,.153,3.824],
      [top+.121,gold,.069,3.86],[top+.227,clay,.143,3.66]])box(c,3.353,y,0,10.132,h,w);
    for(let i=0;i<34;i++)box(0xd1794c,-1.582+.301*i,top+.309,0,.107,.098,3.713);
    for(const [j,y,h] of [[1,3.79,1.115],[2,6.316,1.296]]){
      live?.use('side',1,j);
      box(sand,3.346,y+.916,1.639,9.927,2.258,.13);
      for(let i=0;i<5;i++){
        const x=-.621+i*1.985;
        windowBay(x,y,1.766,1,1.387,h,i===0||i===4);
        box(lime,x-.993,y+.855,1.753,.176,2.297,.344);
        if(j===2)corbel(x-.978,top-.326,1.774,1,.192);
      }
    }
    live?.use('side',1,1);
    for(const [y,c,h,t] of [[5.784,lime,.127,.39],[5.93,teal,.19,.318],[6.052,gold,.053,.434],[6.137,cream,.113,.493]])
      rail(c,3.356,y,1.813,9.995,h,t);
    live?.use('side',1,0);
    // The map case and bench project beyond this recessed plaster panel.
    box(sand,5.737,1.923,1.632,4.955,2.567,.08);
    live?.box(1.632,5.737,.08,4.955,.64,3.206);
    for(const x of [3.646,5.925])box(lime,x,1.878,1.742,.125,2.24,.178);
    rail(teal,4.785,2.666,1.779,2.394,.173,.28);
    rail(gold,4.785,2.566,1.824,2.357,.037,.217);
    for(const k of [-1,1])corbel(4.785+k*1.12,2.583,1.743,1,.126);
    windowBay(6.996,1.334,1.684,1,1.786,1.05,true);
    live?.box(1.789,6.996,.333,2.052,1.124,1.312);
    for(const x of [3.268,8.197]){
      box(lime,x,1.929,1.714,.268,3.422,.229);
      live?.box(1.714,x,.229,.268,.218,3.64);
    }
    rail(ochre,5.725,3.461,1.701,5.241,.329,.198);
    for(let j=0;j<19;j++)tile(3.412+.257*j,3.457,1.812,1,.244,j%2?teal:deep);
    rail(cream,5.725,3.266,1.806,5.241,.135,.488);
    // Return the cornices around both ends of the stair and lift pavilion.
    for(const k of [-1,1]){
      live?.use(k>0?'end':'shaft');
      const x=k>0?8.36:-1.61;
      for(const [y,c,h] of [[3.243,lime,.179],[3.371,teal,.072],[5.835,teal,.154],[6.017,cream,.207]])
        box(c,x,y,0,.241,h,3.496);
      for(const j of [-1,1]){
        box(lime,x,top/2+.098,j*1.451,.144,top-.196,.188);
        live?.box(j*1.451,x,.188,.144,.196,top);
      }
      for(const h of [3.53,6.303]){
        for(let j=-2;j<=2;j++)rail(teal,x,h+.956,.45*j,.114,2.063,.069);
        for(const y of [h,h+1.397,h+1.966])rail(gold,x+k*.035,y,0,.105,.065,2.769);
      }
    }
    return;
  }

  const {half:H,lo,hi,side}=s.track,left=Math.min(-6,lo-.88),right=6,mid=(left+right)/2;
  // A deep arcade. Each arch and the recessed glazing behind it share a centre and a breakable wall.
  function arcade(a,b,d){
    const x=(a+b)/2,w=b-a,z=d*8.074,Y=2.401;
    live?.use('window',d,x);
    const r=w/2-.202,h=1.353;
    const p=arc(x,Y,z,d,r,h);
    // Make a solid spandrel, including both ends, so there is no sky between arches.
    for(let i=0;i<18;i++){
      const l=PI*i/18,t=PI*(i+1)/18;
      const u=p(l,.096,.004),v=p(t,.096,.004);
      face(sand,[u,v,[v[0],4.06,v[2]],[u[0],4.06,u[2]]]);
    }
    for(const k of [-1,1])box(sand,x+k*(w/2-.056),3.206,z-d*.054,.114,1.609,.11);
    mould(p,stone,-.056,.143,-.343,.095,32);
    mould(p,lime,-.041,.131,.09,.149,32);
    for(let i=0;i<15;i++)mould(p,i%2?cream:lime,-.018,.116,.142,.175,3,PI*i/15+.005,PI*(i+1)/15-.005);
    mould(p,teal,-.093,-.048,-.311,.152,32,0,PI,'metal');
    mould(p,cream,-.056,.179,.171,.243,4,PI*.466,PI*.534);
    const glassZ=7.826*d;
    rail(deep,x,2.546,glassZ,w-.009,3.11,.078);
    for(let j=0;j<4;j++){
      const u=x+(j-1.5)*(w-.295)/4;
      box(pane(),u,1.788,glassZ+d*.049,(w-.32)/4-.047,1.393,.03,'glass',.35);
      rail(teal,u+(w-.32)/8,1.795,glassZ+d*.09,.042,1.389,.054);
    }
    rail(teal,x,1.573,glassZ+d*.099,w-.28,.063,.07);
    for(const k of [-1,1])rail(jade,x+k*(w/2-.165),1.786,glassZ+d*.096,.087,1.436,.1);
    fan(x,Y+.089,glassZ+d*.082,d,w-.638,.981,10);
    // The stone plinth is flush with the existing platform wall. No extra curb in front of it.
    box(0x817f73,x,(.943-s.track.y)/2,d*7.906,w,.943+s.track.y,.048);
    for(let j=0;j<3;j++){
      const X=x+(j-1)*w/3;
      box(j%2?0xb8ab95:0xb3a68f,X,.604,d*7.944,w/3-.016,.597,.031);
    }
    rail(teal,x,.939,d*7.921,w,.083,.127);
    box(cream,x,1.048,d*7.876,w,.142,.245);
    live?.foot(x,7.906*d,w,.048,-s.track.y,.943+s.track.y);
    live?.foot(x,7.944*d,w,.031,.306,.597);
    live?.foot(x,7.921*d,w,.127,.8975,.083);
    live?.foot(x,7.876*d,w,.245,.977,.142);
    live?.use('window',d,a);
    pier(a,z,d,-s.track.y,Y,.348,false);
    if(b===H)pier(b,z,d,-s.track.y,Y,.348,false);
  }
  function fascia(a,b,d){
    const x=(a+b)/2,w=b-a;
    live?.use('window',d,x);
    for(const [y,c,h,t,v] of [[3.976,stone,.163,.491,7.986],[4.088,cream,.154,.795,7.964],[4.213,teal,.101,.738,8.045],
      [4.316,gold,.083,.76,8.073],[4.431,lime,.159,.896,8.056]])box(c,x,y,d*v,w+.005,h,t);
    corbel(a,4.063,d*8.14,d,.296);
    if(b<=left+.001)return;
    const bottom=a>=right-.001?5.293:5.527;
    box(sand,x,(4.442+bottom)/2,d*7.813,w,bottom-4.442,.268);
    rail(0x967654,x,4.883,d*7.982,w-.202,.564,.137);
    if(Math.abs(x-mid)<.01){
      rail(gold,x,4.878,d*8.109,w-.227,.546,.123);
      K.sign(x,4.878,d*8.199,w-.316,.476,d,true);
    }else{
      const n=Math.max(4,Math.round(w/.395)),step=(w-.316)/n;
      for(let j=0;j<n;j++)tile(a+.158+(j+.5)*step,4.88,d*8.061,d,step,j%2?teal:deep);
    }
    for(const [y,c,h,t] of [[4.576,lime,.125,.404],[5.172,cream,.121,.398],[5.301,teal,.146,.482]])
      rail(c,x,y,d*7.961,w,h,t);
    for(const k of [-1,1])box(lime,x+k*(w/2-.068),4.857,d*7.997,.122,.749,.209);
  }
  // A roof course and a continuous porcelain ridge wrap each pitched end bay.
  function shopRoof(a,b,y,rise,idx){
    live?.use('roof',a);
    const x=(a+b)/2,w=b-a;
    for(const k of [-1,1]){
      const pt=(u,v)=>[x+k*u*w*.5,y+rise*(1-u),17*(v-.5)];
      skin(idx%2?0xb65535:0xa94b31,pt,2,2,.119,0x764836);
      for(let j=0;j<42;j++)beam(j%4?0xc56640:0xb75938,pt(0,j/41),pt(1,j/41),.079,.092,'stone');
      for(const d of [-1,1]){
        const edge=v=>[x+k*v*w*.5,y+rise*(1-v),d*8.43];
        beam(cream,edge(0),edge(1),.161,.174);
        line(teal,[edge(0),edge(1)].map(([x,y,z])=>[x,y-.114,z-d*.094]),.099,.132);
      }
    }
    rail(clay,x,y+rise+.069,0,.209,.162,17.16);
    for(const d of [-1,1]){
      const z=d*7.976;
      face(lime,[[a,y-.07,z],[b,y-.07,z],[x,y+rise,z]]);
      rosette(x,y+rise*.351,z+d*.061,d,.309);
      rail(cream,x,y-.047,d*8.044,w,.178,.699);
      rail(teal,x,y-.194,d*7.982,w,.134,.491);
      for(let j=0;j<10;j++)box(sand,a+.23+(w-.46)*j/9,y-.212,d*8.264,.119,.217,.231);
    }
  }
  // Paired street-facing and rear dials. All markers are on the correct side of the bezel.
  function clock(x,y,z,d){
    const p=arc(x,y,z,d,1.34,1.34),tau=PI*2;
    const at=(i,r,t)=>p(PI/2-d*i*tau/60,r-1.34,t);
    function disc(c,r,t,m='metal'){
      face(c,series(0,tau,80,a=>p(a,r-1.34,t)).slice(0,-1),m,.95);
    }
    disc(deep,1.637,.046);
    for(const [c,r,t,w] of [[cream,1.716,.112,.112],[stone,1.605,.128,.087],[gold,1.524,.185,.101],
      [teal,1.425,.207,.115],[gold,1.352,.221,.038]])mould(p,c,r-1.34-w/2,r-1.34+w/2,.011,t,80,0,tau,'metal');
    disc(0xfff1c8,1.337,.143,'light');
    for(const R of [1.258,1.124,.816])mould(p,gold,R-1.352,R-1.332,.144,.158,72,0,tau,'metal');
    for(let i=0;i<60;i++){
      beam(i%5?steel:deep,at(i,1.24,.167),at(i,i%5?1.179:1.083,.167),i%5?.017:.05,.017);
    }
    // Roman chapter ring, built from small rods to retain the serifs from below.
    const marks=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    for(const [j,str] of marks.entries()){
      const a=j*PI/6;
      const pt=(u,v)=>[x+d*(.961*sin(a)+u*cos(a)+v*sin(a)),y+.961*cos(a)-u*sin(a)+v*cos(a),z+d*.168];
      [...str].forEach((c,i)=>{
        const u=(i-(str.length-1)/2)*.119;
        const stroke=(a,b,c,e,w=.027)=>beam(steel,pt(u+a,b),pt(u+c,e),w,.027);
        if(c==='I')stroke(0,-.099,0,.099);
        else for(const k of [-1,1])stroke(k*.053,.099,c==='V'?0:-k*.053,-.099);
        for(const k of [-1,1])stroke(-.044,k*.101,.044,k*.101,.016);
      });
    }
    for(const [gear,length,thick,t] of [['hour',.721,.072,.221],['minute',1.093,.046,.289]]){
      const pivot=[x,y,z+d*t];
      const hand=a=>{
        const P=(l,w)=>[x+d*(sin(a)*l+cos(a)*w),y+cos(a)*l-sin(a)*w,z+d*t];
        beam(0x15292d,P(-.194,0),P(length*.845,0),thick*1.25,.048);
        face(steel,[P(length,0),P(length*.768,thick*1.38),P(length*.59,0),P(length*.768,-thick*1.38)],'metal');
        beam(gold,P(.144,0),P(length*.789,0),.015,.057);
      };
      if(live)K.pointer(pivot,d,gear,()=>hand(0));
      else hand(gear==='hour'?-.95:1.047);
    }
    disc(steel,.132,.337);
    disc(gold,.086,.343);
  }
  function tower(d){
    const x=mid,z=d*8.052,cy=10.782;
    live?.use('clock',d);
    // The raised central bay carries the clock all the way down to the arcade.
    box(sand,x,8.356,z,4.216,6.179,.664);
    for(let j=-1;j<=1;j++)windowBay(x+j*1.213,5.824,d*8.46,d,.907,1.973);
    for(const [h,w,c,t] of [[5.518,4.429,cream,.86],[8.423,4.532,lime,.981],[8.56,4.697,teal,1.086],[8.672,4.805,gold,1.164]])
      box(c,x,h,z,w,.132,t);
    for(const k of [-1,1]){
      const u=x+k*1.968;
      box(lime,u,8.365,d*8.406,.315,6.188,.493);
      for(const j of [-1,1])rail(ochre,u+j*.083,8.109,d*8.653,.039,4.803,.053);
      for(const y of [5.672,8.278,8.781,11.085]){
        box(cream,u,y,d*8.459,.436,.251,.641);
        box(gold,u,y+.074,d*8.479,.452,.05,.673);
      }
      corbel(u,5.409,d*8.18,d,.292);
      const ly=8.845;
      box(teal,u,ly+2.829,d*8.47,.443,.81,.562);
      for(let i=0;i<4;i++)rail(gold,u,ly+2.582+i*.135,d*8.758,.292,.037,.053);
      box(cream,u,12.084,d*8.47,.564,.152,.686);
      box(teal,u,12.212,d*8.47,.431,.119,.562);
    }
    const p=arc(x,cy,d*8.117,d,2.024,2.024);
    for(const t of [-.402,.292])face(lime,series(0,PI,56,a=>p(a,0,t)));
    for(const [c,u,v,t] of [[teal,-.046,.16,.49],[gold,-.142,-.068,.54],[cream,-.339,-.151,.477]])
      mould(p,c,u,v,-.457,t,56);
    for(let i=0;i<=14;i++){
      const a=PI*i/14;
      beam(sand,p(a,-.344,.489),p(a,-.156,.489),.032,.024);
    }
    for(const k of [-1,1]){
      const scroll=series(0,PI/2,18,a=>[x+k*(3.16-1.13*sin(a)),11.526-1.76*cos(a),d*8.06]);
      const foot=[x+k*2.03,9.766,d*8.06];
      for(let i=1;i<scroll.length;i++)face(sand,[foot,scroll[i-1],scroll[i]]);
      line(teal,scroll,.158,.255);
      line(gold,scroll.map(([u,v,w])=>[u,v,w+d*.131]),.039,.04);
    }
    clock(x,cy,d*8.526,d);
    rail(teal,x,8.784,d*8.398,3.626,.201,.394);
    for(let j=0;j<11;j++)tile(x+(j-5)*.292,8.824,d*8.609,d,.274,deep);
    // A copper crown and gilded ridge sit above the curved parapet.
    box(cream,x,12.925,d*8.088,.574,.209,.971);
    box(teal,x,13.094,d*8.088,.389,.144,.688);
    beam(gold,[x,13.143,d*8.09],[x,13.602,d*8.09],.065);
    for(const k of [-1,1])beam(gold,[x,13.211,d*8.09],[x+k*.111,13.38,d*8.09],.055);
  }
  const split=(a,b,n,fn)=>{
    for(let i=0;i<n;i++)fn(a+(b-a)*i/n,i+1===n?b:a+(b-a)*(i+1)/n,i);
  };
  split(-H,left,2,(a,b,i)=>shopRoof(a,b,4.687,1.513,i));
  split(right,H,3,(a,b,i)=>shopRoof(a,b,9.332,1.643,i));
  live?.use('roof',left);
  const canopy=(u,v)=>[left+(right-left)*u,9.831+2.131*sin(PI*v),(v-.5)*16.43];
  skin(clay,canopy,4,26,.158,0x895034);
  for(let j=0;j<=48;j++)line(j%3?0xc46942:0xd07850,series(0,1,26,v=>canopy(j/48,v)),.062,.113,'stone');
  // Ventilated lunettes at the ends of the barrel roof.
  for(const k of [-1,1]){
    const edge=v=>canopy((k+1)/2,v);
    const at=(v,y,t)=>[edge(v)[0]+t*k,y,edge(v)[2]];
    for(let i=0;i<24;i++){
      const a=i/24,b=(i+1)/24;
      face(pane(),[at(a,9.68,-.033),at(b,9.68,-.033),
        at(b,edge(b)[1]-.043,-.033),at(a,edge(a)[1]-.043,-.033)],'glass',.32);
      if(i)beam(teal,at(a,9.68,0),edge(a),.069,.083);
    }
    line(cream,series(0,1,26,edge),.184,.204);
    beam(teal,at(0,9.727,0),at(1,9.727,0),.184,.177);
  }
  for(const d of [-1,1]){
    for(const [a,b,n] of [[-H,left,3],[left,right,5],[right,H,4]]){
      split(a,b,n,(u,v)=>{arcade(u,v,d);fascia(u,v,d);});
    }
    // Short bays over the two stair runs. Recess the sash first, then fit the louvres to it.
    split(right,H,3,(a,b,i)=>{
      live?.use('shutters',d,i);
      const x=(a+b)/2;
      box(i===1?0xd7b47f:sand,x,7.215,d*7.775,b-a,3.97,.184);
      for(const k of [-1,1])windowBay(x+k*1.02,5.92,d*7.946,d,1.535,2.116,true);
      box(lime,a,7.157,d*7.951,.212,3.841,.363);
      for(const y of [5.478,8.901])box(cream,x,y,d*7.967,b-a,.167,.426);
      rail(teal,x,5.65,d*7.953,b-a-.347,.064,.215);
    });
    // Fit the bridge opening exactly, without small end pieces across the walking route.
    const hall=(a,b)=>{
      if(b-a<.387)return;
      split(a,b,Math.max(1,Math.round((b-a)/2.149)),(u,v)=>{
        const x=(u+v)/2,w=v-u;
        live?.use('hall',d,x);
        box(sand,x,7.553,d*7.802,w,4.097,.157);
        if(w>1.19)windowBay(x,6.445,d*7.94,d,w-.573,1.991);
        box(lime,x,5.871,d*7.913,w,.834,.277);
        if(w>1.19)for(let j=-1;j<=1;j++)tile(x+j*.411,5.907,d*8.069,d,.279,teal);
        box(lime,u+.128,7.516,d*7.979,.216,4.31,.311);
        corbel(u+.128,9.514,d*8.008,d,.201);
      });
    };
    if(d===side){hall(left,lo);hall(hi,mid-2.118);}
    else hall(left,mid-2.118);
    hall(mid+2.118,right);
    live?.use('roof',left);
    for(const [y,c,t] of [[9.496,lime,.532],[9.606,teal,.718],[9.733,cream,.807]])
      box(c,mid,y,d*7.926,right-left,.137,t);
    tower(d);
  }
};
