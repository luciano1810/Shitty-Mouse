// R01. Local x runs along the stair well, +z faces the lane. The pair of
// rounded wings meet above the original landing. No columns on the apron.
module.exports=function haijiao(K,s){
  const {box,beam,line,slab,drum,face,sign,series,random}=K;
  const {live}=K;
  const {main:stone,trim:jade,glass,lines}=s;
  const bronze=0xb38a52,dark=0x153a39,oak=0xa3693b,cream=0xffedcb;
  const {PI,sin,cos}=Math;
  const arc=(x,z,r,a,b,n=12)=>series(a,b,n,t=>[x+r*cos(t),z+r*sin(t)]);
  const rounded=(l,r,b,f,t)=>[
    ...arc(l+t,b+t,t,PI,PI*1.5),...arc(r-t,b+t,t,PI*1.5,PI*2),
    ...arc(r-t,f-t,t,0,PI*.5),...arc(l+t,f-t,t,PI*.5,PI)
  ];
  const band=(c,x1,x2,z1,z2,r,y,h,mat,lit)=>slab(c,rounded(x1,x2,z1,z2,r),y,h,mat,lit);
  const bar=(c,x,y,z,w,h,d)=>box(c,x,y,z,w,h,d,'metal');
  const glow=(a,b,w=.029)=>beam(cream,a,b,w,w,'light',.9);
  // The long stair wing has a continuous bullnose return. Individual blocks
  // follow the arc, so the highlights and grout turn around the corner.
  const front=1.65,radius=1.19,end=7.14,ctr=front-radius;
  const wall=[
    ...series(4.02,end,11,x=>[x,front]),
    ...arc(end,ctr,radius,PI/2,0,7).slice(1),
    ...series(ctr,-ctr,4,z=>[end+radius,z]).slice(1),
    ...arc(end,-ctr,radius,0,-PI/2,7).slice(1),
    ...series(end,-.98,29,x=>[x,-front]).slice(1)
  ];
  // Only the perimeter has a plinth. Leave the lift sill and the entire
  // turning landing at street level, with the stair opening starting at x=3.04.
  const base=[[-1.37,-front],...arc(end,-ctr,radius,-PI/2,0),
    ...arc(end,ctr,radius,0,PI/2),[3.06,front],[3.06,-1.295],[-1.37,-1.295]];
  live?.use('shaft');
  if(live){
    // The concrete plinth in the study is hollow in play. Wrap only the perimeter,
    // so the stair descending from the street remains completely open.
    for(let i=0;i<wall.length-1;i++){
      const [x,z]=wall[i],[u,v]=wall[i+1];
      live.use('side',z+v>=0?1:-1);
      live.edge(x,z,u,v,.074,.015,3.23);
      for(const [y,h,c] of [[.105,.18,0x625e53],[.45,.51,stone],[.751,.092,jade],[.821,.048,bronze]])
        beam(c,[x,y,z],[u,y,v],h,.074);
    }
  }else{
    slab(0x625e53,base,.015,.18);
    slab(stone,base,.195,.51);
    slab(jade,base,.705,.092,'metal');
    slab(bronze,base,.797,.048,'metal');
  }
  for(let i=0;i<wall.length-1;i++){
    const [x,z]=wall[i],[u,v]=wall[i+1];
    live?.use('side',z+v>=0?1:-1);
    const length=Math.hypot(u-x,v-z),nx=(z-v)/length,nz=(u-x)/length;
    const at=(f,y,d)=>[x+(u-x)*f+nx*d,y,z+(v-z)*f+nz*d];
    face(0x305855,[at(0,.82,-.012),at(1,.82,-.012),at(1,3.23,-.012),at(0,3.23,-.012)]);
    for(let j=0;j<8;j++){
      const y=.856+j*.292;
      const ring=(d,k,t)=>[at(k,y+t,d),at(1-k,y+t,d),at(1-k,y+.279-t,d),at(k,y+.279-t,d)];
      const a=ring(.002,.014,0),b=ring(.026,.067,.016);
      const c=[0x9fc2b4,0x6fa298,glass,0x81b6a9][(i*3+j*7+i*j)%4];
      for(let k=0;k<4;k++)face(k===2?0xd1dfc9:0x527e77,[a[k],a[(k+1)%4],b[(k+1)%4],b[k]],'glass',.19);
      face(c,b,'glass',.38+.14*random());
    }
    if(i%4===0)beam(bronze,at(0,.82,.036),at(0,3.23,.036),.036);
  }
  live?.use('roof');
  // Slim projecting bands at the head of the stair glazing and a recessed,
  // daylighting clerestory. The roof surfaces remain useful from above.
  for(const [y,h,c,over,mat,lit] of [
    [3.19,.105,jade,.06,'metal',0],[3.295,.035,cream,.085,'light',.67],
    [3.33,.182,stone,.23],[3.512,.064,bronze,.18,'metal',0],[3.576,.076,stone,.2]
  ])band(c,-1.59-over,8.34+over,-front-over,front+over,radius+over,y,h,mat,lit);
  band(dark,-1.31,8.17,-1.42,1.42,1.1,3.652,.059);
  band(0x578680,-1.24,8.06,-1.33,1.33,1.08,3.711,.39,'glass',.42);
  for(let j=0;j<13;j++)for(const d of [-1,1])bar(bronze,-.16+.59*j,3.905,d*1.343,.045,.41,.041);
  band(stone,-1.37,8.19,-1.46,1.46,1.24,4.1,.132);
  band(0x9aada0,-1.14,7.96,-1.25,1.25,1.03,4.232,.027,'metal');
  band(jade,.18,6.51,-.77,.77,.69,4.259,.098,'metal');
  band(0x6d9c99,.27,6.42,-.69,.69,.62,4.357,.061,'glass',.34);
  for(let i=0;i<10;i++)bar(0xc5b186,.89+.546*i,4.428,0,.036,.028,1.382);

  // Lift and stair landing.
  if(live){
    live.use('post',-1);
    live.box(.085,-1.4075,3.43,.505,.012,3.251);
    band(stone,-1.66,-1.155,-1.63,1.8,.231,.012,3.239);
    live.use('shaft');
    for(const d of [-1,1])bar(bronze,1.124*d,1.29,1.499,.084,2.35,.125);
    box(jade,2.19,2.894,1.446,1.61,.565,.1);
  }else{
    box(dark,.01,1.62,-.03,2.86,3.24,2.88);
    band(stone,-1.66,-.99,-1.63,1.8,.31,.012,3.239);
    box(stone,-1.157,1.606,-1.412,.6,3.202,.471);
    box(stone,2.24,1.62,-1.457,1.73,3.24,.337);
    box(stone,2.24,.076,.03,1.66,.119,3.03);
    for(const z of [-1.113,.039]){
      bar(bronze,3.039,.635,z,.047,1.03,.047);
      beam(bronze,[3.039,1.15,z],[4.6,.335,z],.053);
    }
    for(let i=0;i<8;i++)bar(oak,2.22,.37+.292*i,-1.28,1.62,.281,.031);
    for(const d of [-1,1]){
      bar(0xa69e87,.514*d,1.291,1.442,1.016,2.32,.062);
      bar(bronze,1.062*d,1.29,1.499,.088,2.35,.159);
      bar(0x645843,.934*d,1.31,1.479,.029,2.17,.018);
      bar(0x765f42,.044*d,1.31,1.479,.03,2.17,.018);
    }
    bar(bronze,0,2.507,1.51,2.2,.105,.18);
    bar(0x182c30,1.244,1.34,1.492,.142,.34,.086);
    glow([1.211,1.396,1.541],[1.272,1.396,1.541]);
    glow([-.98,2.456,1.581],[.98,2.456,1.581],.031);
    box(jade,2.19,2.878,1.446,1.61,.63,.1);
    for(const x of [0,2.19]){
      bar(dark,x,2.801,1.576,.56,.355,.07);
      if(!x){
        for(const d of [-1,1]){
          const u=.107*d;
          glow([u,2.69,1.624],[u,2.913,1.624],.023);
          for(const a of [-1,1])glow([u,2.8+.107*d,1.624],[u+.065*a,2.8+.042*d,1.624],.023);
        }
      }else for(let j=0;j<3;j++)bar(cream,2.07+.119*j,2.731+.066*j,1.622,.134,.046,.025);
    }
    bar(dark,2.21,1.44,-1.225,1.21,.52,.077);
    glow([1.86,1.44,-1.177],[2.54,1.44,-1.177],.05);
    for(const d of [-1,1])glow([2.54,1.44,-1.177],[2.394,1.44+d*.135,-1.177],.048);
  }
  live?.use('canopy');
  // The long edge of the canopy rolls back around each side. No freestanding
  // rain posts: both roof beams land on the lift wall and sign pier.
  const visor=(c,y,h,inset,mat,lit)=>band(c,-2.036+inset,3.762-inset,.46+inset,4.454-inset,.791-inset,y,h,mat,lit);
  visor(oak,2.949,.108,.09);
  visor(bronze,3.057,.049,.038,'metal');
  visor(stone,3.106,.196,0);
  visor(cream,3.302,.04,.055,'light',.7);
  visor(jade,3.342,.087,.062,'metal');
  visor(stone,3.429,.114,.008);
  visor(0xc0b9a6,3.543,.025,.13);
  for(let i=0;i<24;i++)bar(i%2?0xa07449:0xbe905e,-1.425+i*.2,2.936,2.928,.189,.031,2.627);
  for(const x of [-1.23,1.32,2.84])for(const z of [2.004,3.268]){
    drum(bronze,x,2.905,z,.106,.029,.106,'metal');
    drum(cream,x,2.894,z,.076,.013,.076,'light',24,.92);
  }
  // Keep the shared network sign plane on the surveyed street face.
  live?.use('sign');
  sign(.79,2.846,4.411,4.016,.637);
  for(const d of [-1,1]){
    bar(bronze,.79+2.017*d,2.845,4.411,.043,.666,.101);
    bar(dark,.79+1.956*d,2.931,4.264,.061,.117,.31);
  }
  bar(bronze,.79,2.518,4.414,4.077,.033,.095);

  // Corner pier with fired-glaze tile joints. The backlit route disc is
  // legible from both approaches, including in the exported geometry.
  live?.use('post',1);
  live?.box(1.896,3.7485,.692,1.365,.02,5.496);
  // Retain full depth only above the stair headroom.
  if(live)band(jade,3.066,4.431,-.07,2.242,.28,3.096,2.4,'metal');
  band(jade,3.066,4.431,live?1.55:-.07,2.242,.28,.02,live?3.076:5.476,'metal');
  band(dark,3.057,4.44,live?1.545:.03,2.254,.29,.038,.261);
  for(let i=0;i<6;i++)for(let j=0;j<12;j++){
    const col=[0x1c5b50,0x216456,0x275f51,0x18544b][(j*7+i*i)%4];
    box(col,3.397+i*.139,.415+j*.225,2.257,.133,.219,.035,'glass',.026);
  }
  for(const x of [3.252,4.247]){
    bar(bronze,x,2.903,2.225,.051,5.23,.082);
    bar(stone,x+(x<3.7?-.093:.093),4.392,2.192,.136,2.095,.115);
  }
  for(let i=0;i<3;i++)band(i===1?bronze:stone,3.006+i*.09,4.49-i*.09,-.11+i*.12,2.301-i*.103,.26,5.48+i*.105,.108);
  for(let i=0;i<3;i++)bar(bronze,3.75,4.068-i*.113,2.264,.78-i*.14,.026,.039);
  function roundel(x,z,theta,h,r){
    const at=(a,b,c)=>[x+a*cos(theta)+c*sin(theta),h+b,z-a*sin(theta)+c*cos(theta)];
    const ring=(scale,off)=>series(0,PI*2,48,t=>at(r*scale*cos(t),r*scale*sin(t),off));
    for(const [c,size,depth,lit] of [[bronze,1,.067,0],[cream,.9,.079,.85],[lines[0].color,.82,.092,.49]]){
      const loop=ring(size,depth);
      face(c,loop.slice(0,-1),lit?'light':'metal',lit);
      line(c,loop,.024,.021,'metal');
    }
    const point=(a,b)=>at(a*r,b*r,.115);
    const glyph=[point(-.25,-.446),point(-.25,.418),point(.036,.418),
      ...series(PI/2,-PI/2,10,t=>point(.036+.252*cos(t),.19+.228*sin(t))).slice(1),point(-.25,-.038)];
    line(cream,glyph,.131*r,.124*r,'light',.82);
    beam(cream,point(.01,-.038),point(.31,-.435),.135*r,.13*r,'light',.82);
  }
  roundel(3.746,2.247,0,4.815,.465);
  roundel(4.434,1.192,PI/2,4.815,.463);
  for(const d of [-1,1])for(let i=0;i<3;i++)
    bar(i===1?bronze:stone,3.745+.692*d,4.182,1.05+i*.18,.075,.827,.089);

  live?.use('bench');
  live?.box(1.8715,6.16,.727,3.36,.035,.39);
  live?.box(1.884,7.22,.906,1.46,.036,.532);
  // A low seat follows the glass return; the planted end is outside both routes.
  band(0x817c6d,4.48,7.84,1.508,2.235,.29,.035,.355);
  for(let i=0;i<5;i++)band(oak,4.51,6.49,1.714+i*.107,1.807+i*.107,.043,.39,.071);
  band(stone,6.49,7.95,1.431,2.337,.388,.036,.496);
  band(0x50483a,6.56,7.88,1.502,2.264,.323,.532,.021);
  for(let i=0;i<6;i++){
    const x=6.77+.182*i,z=1.92+.09*cos(i*3);
    for(let j=0;j<10;j++){
      const t=j*2.4+i,span=.165+.215*random(),height=.26+.43*random(),w=.039+.057*random();
      const leaf=(u,d)=>[x+span*u*cos(t)-w*d*sin(t)*sin(PI*u),.54+height*(1.74*u-u*u)+(d===0 ? .024 : 0)*sin(PI*u),z+span*u*sin(t)+w*d*cos(t)*sin(PI*u)];
      for(let a=0;a<5;a++)for(const d of [-1,1]){
        const u=a/5,v=(a+1)/5,pts=[leaf(u,0),leaf(v,0)];
        if(a!==4)pts.push(leaf(v,d));
        if(a)pts.push(leaf(u,d));
        face([0x416850,0x688951,0x365e47,0x7c9e5a][(j+i+(d>0?1:0))%4],pts,'leaf');
      }
    }
  }
};
