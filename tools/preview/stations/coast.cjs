// Below-grade entrances on the Central line share the lift and stair core only.
module.exports=function coast(K,s){
  const {box,face,beam,drum,skin,series,line,slab,rect,random}=K;
  const {live}=K;
  const {main:A,trim:B,glass:G}=s;
  const {sin,cos,PI}=Math;
  const brass=0xb68b50,pale=0xe4d1ac,lit=0xffe2a1,ink=0x172e32;
  const bar=(c,x,y,z,w,h,d)=>box(c,x,y,z,w,h,d,'metal');
  const lamp=(a,b,w=.034)=>beam(lit,a,b,w,w,'light',.96);
  // Low seat with an open shadow line above its stone foot.
  const bench=(x,z,w)=>{
    live?.use('bench');
    live?.box(z,x,.46,w-.21,0,.466);
    live?.box(z,x,.55,w,.467,.555);
    box(0x827868,x,.209,z,w-.21,.418,.46);
    bar(ink,x,.44,z,w-.12,.052,.475);
    for(let i=0;i<6;i++)bar(i%3?0x9e623d:0xb47e50,x,.511,z+(i-2.5)*.093,w,.088,.085);
    for(const d of [-1,1])bar(brass,x+d*(w/2-.07),.556,z,.017,.013,.538);
  };
  if(s.id==='bay'){
    const green=0x275047,edge=0x548375;
    // Elliptical train shed. Four narrow strips per glazed bay give real
    // highlights along the standing seams and shaded returns at the eaves.
    const cx=.795,base=3.379,r=2.773,rise=1.92;
    const vault=(a,z,t=0)=>[cx-(r+t)*cos(a),base+(rise+t)*sin(a),z];
    for(let j=0;j<8;j++){
      const z=-1.943+.82*j;
      for(let i=0;i<12;i++){
        const q=(u,v)=>vault((i+u)*PI/12,z+.82*v);
        const opaque=i<2||i>9;
        skin(opaque?green:[0x598483,0x639495,0x709f9c][(i+j*7)%3],q,4,1,.054,green,opaque?'metal':'glass');
        beam(opaque?edge:A,q(0,0),q(0,1),.056,.062);
      }
    }
    for(let i=0;i<=8;i++){
      const z=-1.943+.82*i;
      line(A,series(0,PI,48,t=>vault(t,z,.033)),.099,.113);
      line(i===8?brass:edge,series(0,PI,48,t=>vault(t,z,.091)),.028,.054);
    }
    for(const z of [-1.945,4.594]){
      const d=z>0?1:-1;
      for(let i=0;i<18;i++){
        const pts=series(i*PI/18,(i+1)*PI/18,4,a=>vault(a,z,-.092));
        face(i%2?0x476e69:0x60837a,[[cx,base,z],...pts],'glass',.54);
        beam(A,[cx,base,z+.037*d],vault(i*PI/18,z+.037*d,-.06),.058);
      }
      for(const t of [-.13,-.26,-.79]){
        line(t===-.26?brass:A,series(0,PI,48,a=>vault(a,z+.069*d,t)),t===-.26?.037:.103);
      }
      bar(A,cx,3.324,z,5.765,.234,.251);
      bar(brass,cx,3.406,z+.131*d,5.732,.037,.034);
    }
    // Clock recessed into the fanlight, including bezel, ticks and two hands.
    const ring=(rad,z)=>series(0,PI*2,64,a=>[cx+rad*sin(a),4.089+rad*cos(a),z]);
    face(ink,ring(.729,4.702).slice(1),'metal');
    face(0xffebc0,ring(.56,4.737).slice(1),'light',.81);
    for(const t of [.589,.675])line(brass,ring(t,4.755),.044);
    const clock=(i,t)=>[cx+t*sin(i*PI/30),4.089+t*cos(i*PI/30),4.777];
    for(let i=0;i<60;i++)beam(ink,clock(i,i%5?.481:.416),clock(i,.522),i%5?.011:.036);
    for(const [i,r] of [[51,.287],[9,.41]])beam(ink,clock(i,-.063),clock(i,r),.049);
    face(brass,ring(.065,4.82).slice(1));
    for(const x of [-1.858,3.445]){
      live?.use('canopy');
      bar(A,x,3.28,1.294,.29,.196,6.671);
      for(const z of live&&x>3?[-1.77,1.77,4.14]:[-1.513,1.434,4.14]){
        live?.use(z===4.14?'post':'shaft',Math.sign(x));
        live?.box(z,x,.42,.42,0,.754);
        live?.box(z,x,.286,.286,.754,3.196);
        for(const [y,h,r,c] of [[0,.177,.267,ink],[.177,.47,.206,pale],[.647,.107,.229,brass],
          [.754,1.692,.143,green],[2.446,.09,.185,brass],[2.536,.2,.205,A],[2.736,.46,.233,green]]){
          drum(c,x,y,z,r,h,r,'metal',12);
        }
        for(let j=0;j<10;j++)drum(edge,x+.146*cos(j*.2*PI),.844,z+.146*sin(j*.2*PI),.014,1.53,.014,'metal',6);
        bar(pale,x,2.956,z,.48,.094,.47);
      }
    }
    live?.use('roof');
    // Deep lintel and shallow hipped roof over the reading alcove.
    for(const [c,w,d,y,h] of [[ink,5.11,3.81,3.176,.12],[pale,5.28,3.92,3.296,.127],[A,5.4,4,3.423,.108]])
      slab(c,rect(w,d,.039,5.895,.094),y,h);
    const roof=(u,v)=>[3.2+5.39*u,3.54+.52*sin(PI*v),-1.92+4.04*v];
    skin(green,roof,5,28,.087,ink);
    for(let i=0;i<=14;i++)line(edge,series(0,1,28,u=>roof(i/14,u)),.048);
    live?.use('side',1,0);
    live?.box(1.665,5.817,.23,5.1,.078,3.248);
    live?.box(1.742,5.79,.281,5.19,.0115,.3905);
    box(pale,5.817,1.663,1.665,5.1,3.17,.23);
    box(0x887a63,5.79,.201,1.742,5.19,.379,.281);
    for(let i=0;i<8;i++)bar(0xd0b993,5.876,.5+i*.324,1.779,5.04,.012,.018);
    for(let i=0;i<3;i++){
      const x=6.317+.744*i;
      const arc=(t,z,r=.301)=>[x+r*cos(t),2.477+r*sin(t),z];
      face(G,[[x+.301,.764,1.806],...series(0,PI,18,t=>arc(t,1.806)),[x-.301,.764,1.806]],'glass',.45);
      line(green,series(0,PI,20,t=>arc(t,1.849)),.072);
      for(const dx of [-.301,0,.301])bar(green,x+dx,1.632,1.852,dx?.067:.034,1.742,.092);
      for(const y of [.785,1.674,2.47])bar(green,x,y,1.851,.6,.043,.082);
      for(let j=1;j<=3;j++)beam(brass,[x,2.47,1.851],arc(j*PI/4,1.851),.029);
      for(let j=0;j<9;j++)beam(j===4?brass:0xe9d6b4,arc((j+.04)*PI/9,1.839,.37),arc((j+.96)*PI/9,1.839,.37),.091,.132);
    }
    for(const x of [3.66,5.86,8.25]){
      bar(pale,x,1.64,1.792,.142,3.19,.18);
      for(const y of [.428,2.45,3.094])bar(0xc6af83,x,y,1.797,.211,.099,.222);
    }
    live?.use('end');
    live?.box(.06,8.366,3.334,.117,.155,3.225);
    for(let j=0;j<24;j++)bar(j%3?A:edge,8.366,1.69,-1.55+j*.14,.117,3.07,.114);
    for(const y of [.184,.72,2.567,3.104])bar(brass,8.392,y,.053,.13,.05,3.364);
    lamp([3.619,3.132,1.956],[8.31,3.132,1.956]);
    bench(7.056,2.175,2.156);
    return;
  }
  // The outer wall and the floating roof turn on concentric radii at the cape.
  const oak=0x99633e,teak=0xbf895d;
  const turn=(t,r)=>[6.95+r*sin(t),r*cos(t)];
  // Round the landing and its ceiling with the glazing. Square corner posts
  // would otherwise pierce the glass at the bend.
  const landing=series(0,PI,28,t=>turn(t,1.755));
  live?.use('roof');
  if(!live)slab(ink,[[3.06,1.755],...landing,[3.06,-1.755]],.016,.112);
  slab(B,[[-1.58,1.755],...landing,[-1.58,-1.755]],3.118,.108,'metal');
  const height=(x,z)=>3.62+1.42*((x+2)/11)**2+.28*sin((z+2)*.52);
  bar(B,3.08,1.62,1.64,.164,3.22,.424);
  const wall=[...series(-1.67,6.95,36,x=>[x,1.839]),...series(0,PI,28,t=>turn(t,1.839)).slice(1),
    ...series(6.95,-1.67,36,x=>[x,-1.839]).slice(1)];
  for(let j=0;j<wall.length-1;j++){
    live?.use('side',j<50?1:-1,0);
    const [x,z]=wall[j],[u,v]=wall[j+1],n=Math.hypot(u-x,v-z);
    const p=(a,y,d)=>[x+(u-x)*a+(z-v)*d/n,y,z+(v-z)*a+(u-x)*d/n];
    const hi=height(x,z)-.2,top=height(u,v)-.2,low=j<20?3.092:.107;
    if(low<1)live?.edge(x,z,u,v,.094,.006,Math.min(hi,top));
    face([G,0x356170,0x2b5868][j%3],[p(0,low,0),p(1,low,0),p(1,top,0),p(0,hi,0)],'glass',.28+.19*random());
    for(const [y,w,c] of [[.15,.287,0x5a6462],[.371,.111,A],[.491,.103,B],[2.803,.039,teak],[3.151,.091,B]]){
      if(y>=low)beam(c,p(0,y,.018),p(1,y,.018),w,.069);
    }
    const fin=j>=32&&j<70;
    if(j%3===0||fin)beam(fin?j%4?oak:teak:B,p(0,Math.max(low,.366),.061),p(0,hi,.061),fin?.072:.039,fin?.174:.062);
    if(fin&&j%4===0)lamp(p(.5,.495,.014),p(.5,hi-.062,.014),.026);
    beam(ink,p(0,hi-.126,.05),p(1,top-.126,.05),.16,.139);
    beam(lit,p(0,hi-.04,.069),p(1,top-.04,.069),.025,.153,'light',.83);
  }
  live?.use('canopy');
  // A single L-shaped eave sweeps from the entrance over the curved stair glazing.
  const edge=[[-2.14,-1.65],...series(PI,PI*1.5,10,t=>[-1.52+.62*sin(t),-1.65+.62*cos(t)]).reverse().slice(1),
    ...series(-1.52,6.95,38,x=>[x,-2.27]).slice(1),
    ...series(PI,0,52,t=>turn(t,2.27)).slice(1),[4.688,2.27],
    ...series(PI,PI*1.5,13,t=>[4.688+.938*sin(t),3.208+.938*cos(t)]).slice(1),
    [3.75,3.62],...series(PI/2,0,16,t=>[2.62+1.13*sin(t),3.62+1.13*cos(t)]).slice(1),
    ...series(2.62,-1.01,18,x=>[x,4.75]).slice(1),
    ...series(0,-PI/2,16,t=>[-1.01+1.13*sin(t),3.62+1.13*cos(t)]).slice(1)];
  // Section cuts across the roof keep the upper skin curved even at the wide end.
  const rim=(u,d)=>[u[0],height(...u)+d,u[1]];
  for(let i=0;i<edge.length;i++){
    const a=edge[i],b=edge[(i+1)%edge.length];
    for(const [c,y,t] of [[oak,-.213,-.142],[B,-.142,-.072],[A,-.072,.15]]){
      face(c,[rim(a,y),rim(b,y),rim(b,t),rim(a,t)]);
    }
    beam(lit,rim(a,-.127),rim(b,-.127),.026,.028,'light',.83);
    beam(A,rim(a,.153),rim(b,.153),.061);
  }
  // Sample the concave perimeter in transverse slices. The main span has
  // a smooth ridge and a run of narrow, flush standing seams.
  const xs=[...new Set(edge.map(p=>p[0]))].sort((a,b)=>a-b);
  const limits=(x,other)=>{
    const cuts=[];
    edge.forEach(([a,b],i)=>{
      const [c,d]=edge[(i+1)%edge.length];
      const mid=(x+other)/2;
      if(a===c||mid<Math.min(a,c)||mid>Math.max(a,c))return;
      cuts.push(b+(d-b)*(x-a)/(c-a));
    });
    return [Math.min(...cuts),Math.max(...cuts)];
  };
  const slice=(x,v,d,other=x)=>{
    const [l,h]=limits(x,other),z=l+(h-l)*v;
    return rim([x,z],d);
  };
  for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i];
    if(b-a<.00001)continue;
    for(const [depth,color] of [[.15,A],[-.21,oak]]){
      const at=(x,k)=>slice(x,k/16,depth,x===a?b:a);
      for(let k=0;k<16;k++)face(color,[at(a,k),at(a,k+1),at(b,k+1),at(b,k)]);
    }
  }
  for(let j=0;j<25;j++){
    const x=-1.892+j*.444;
    line(0xdad5c4,series(0,1,20,t=>slice(x,t,.157)),.017);
    line(teak,series(0,1,20,t=>slice(x,t,-.235)),.087);
  }
  // Lamellae continue down the sheltered side and land in a continuous plinth.
  live?.use('shaft');
  live?.box(0,-1.625,3.36,.216,.093,3.505);
  for(let i=0;i<14;i++){
    const z=-1.62+.249*i;
    bar(i%3?oak:teak,-1.625,1.799,z,.216,3.412,.121);
  }
  for(const x of [-1.858,3.445]){
    live?.use('post',Math.sign(x));
    const y=height(x,4.14)-.218;
    live?.box(4.14,x,.234,.296,.081,y);
    drum(B,x,.081,4.14,.148,y-.08,.117,'metal');
    drum(teak,x,2.47,4.14,.155,y-2.49,.17,'metal');
    bar(B,x,(y+3.236)*.5,4.317,.114,y-3.215,.106);
  }
  live?.use('canopy');
  for(const x of [-.951,1.601,2.922]){
    const a=[x,3.229,4.249],b=[x,height(x,4.249)-.202,4.249];
    beam(B,a,b,.06);
  }
  bench(6.764,2.327,1.755);
};
