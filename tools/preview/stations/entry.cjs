// The public face is z+. Use the exact street apron and staggered landings.
module.exports=function entry(K,s){
  const {box,slab,rect,drum,beam,series,skin,face,line,arch,rim,sign}=K;
  const {live}=K;
  const {id,main:A,trim:B,glass:G,levels,apron:p}=s;
  const {PI,sin,cos,abs,min,max}=Math;
  const W=0xede7d6,M=0xa4a79e,D=0x253840,L=0xffdf9c,brass=0xc9944c,wood=0x936044;
  const Y=levels.at(-1),top=Y+3.08,underground=!s.track;
  const post=(c,x,z,l,h,w,d=w)=>box(c,x,(l+h)/2,z,w,h-l,d,'metal');
  const lamp=(a,b,w=.046)=>beam(L,a,b,w,w,'light',1);
  const strip=(c,z,y,x,u,h,d)=>box(c,(x+u)/2,y,z,u-x,h,d,'metal');
  // Two accessible routes. Keep the tactile paving clear of doors and columns.
  const {left,right,front,back}=p,lift=s.pavingLift||0;
  if(!live){
    box(0x878982,(left+right)/2,.055,(back+front)/2,right-left,.11,front-back);
    for(let i=0;i<8;i++)for(let j=0;j<5;j++)
      box([0xc8c3b5,0xd4ccbb,0xc1bdae][(i*3+j*7+i*j)%3],left+(i+.5)*.7,.12,back+(j+.5)*.624,.691,.021,.614);
  }
  for(let i=0;i<64;i++)box(0x5b615d,left+.05+i*.0875,.132+lift,front-.079,.041,.005,.098);
  for(const x of [0,2.22]){
    for(const t of [1.69,4.26]){
      box(0xd2a153,x,.137+lift,t,.78,.013,.32);
      for(let i=-4;i<5;i++)for(let j=-1;j<2;j++)
        drum(0xf3c672,x+i*.08,.143+lift,t+.089*j,.021,.018,.015,'metal',8);
    }
    if(!live)for(let i=-1;i<=1;i++)box(brass,x+i*.065,.149,3,.043,.035,2.92);
  }
  if(id==='old')return entry.old(K,s);
  // In game the door and stair geometry belongs to the active lift and landings.
  if(!live)box(D,0,top/2,0,2.82,top,2.78);
  const curved=id==='cape';
  live?.use('shaft');
  for(const x of curved?[-1.4,1.4,3.04]:[-1.4,1.4,3.04,8.18])for(const d of [-1,1])post(B,x,d*1.51,.03,top,.147);
  for(const d of [-1,1])for(const x of [-1.4,1.4,3.04])live?.box(d*1.51,x,.147,.147,.03,top);
  for(const [j,h] of levels.entries()){
    const end=levels[j+1]??top,span=end-h;
    if(!live)box(W,2.22,h-.093,0,1.7,.186,3.16);
    if(!live&&underground&&!curved)box(W,7.34,h-.099,0,1.62,.2,3.1);
    for(const d of [-1,1]){
      live?.use('side',d,j);
      // The moving elevator and each open landing have real door leaves in game.
      const open=live&&s.faces[j]===d;
      if(!open)box(G,0,h+span/2,1.411*d,2.71,span-.1,.042,'glass',.43);
      if(!live&&((j===0&&d===1)||(s.track&&j===levels.length-1&&d===-1))){
        for(const v of [-1,1]){
          box(0xb5b5ac,.515*v,h+1.14,1.451*d,1.012,2.28,.056,'metal');
          post(M,1.061*v,1.493*d,h,h+2.34,.081);
          strip(brass,1.49*d,h+1.66,.91*v-.055,.91*v+.055,.26,.04);
        }
        lamp([-1.05,h+2.36,d*1.51],[1.05,h+2.36,d*1.51],.075);
        box(D,1.24,h+1.21,d*1.506,.155,.347,.08);box(L,1.24,h+1.25,d*1.554,.092,.093,.022,'light',1);
      }
      if(!open&&!(j===0&&d===1)&&!(d===-1&&j===levels.length-1&&s.track)){
        box(G,2.217,h+span/2,d*1.493,1.51,span-.14,.049,'glass',.32);
      }
      if(curved)continue;
      for(let i=0;i<5;i++){
        const x=3.57+i*1.02;
        box(G,x,h+span/2,d*(live?1.565:1.52),1.002,span-.1,.038,'glass',.25+((i+j)%3)*.13);
        post(D,x-.51,d*1.558,h,end,.047,.08);
      }
      if(j&&!open&&!(s.track&&j===levels.length-1&&d===-1))strip(j%2?B:A,d*1.555,h+.116,-1.49,8.25,.242,.18);
      else strip(A,d*1.555,h+.116,3.13,8.25,.242,.18);
      strip(D,d*1.568,end-.115,-1.49,8.25,.135,.12);
      if(!open&&(j||d===-1)&&!(s.track&&j===levels.length-1&&d===-1))strip(M,d*1.589,h+.95,-1.39,8.18,.064,.087);
      if(j===0&&d===1){
        // Keep the visible street sill flush at both thresholds.
        strip(W,1.53,h+.04,3.12,8.2,.14,.17);
      }
      live?.use('end');
      for(let i=0;i<3;i++){
        box(G,live?8.27:8.21,h+span/2,d*(i+.5)*.494,.077,span-.13,.468,'glass',.45);
        post(B,live?8.31:8.26,d*i*.494,h,end,.053);
      }
    }
    if(!live&&j<levels.length-1){
      const r=span/2;
      box(W,7.34,h+r-.09,0,1.62,.18,3.07);
      for(const d of [-1,1]){
        for(let i=0;i<12;i++){
          const x=3.04+3.49*(i+.5)/12;
          box(0xc1b19e,x,h+r+(d*(i+1-12))*r/12-.097,d*.77,3.49/12,.194,1.49);
        }
        beam(W,[3.04,h+r-d*r-.14,d*1.39],[6.53,h+r-.14,d*1.39],.145,.16);
        beam(B,[3.04,h+r-d*r+.91,d*1.414],[6.53,h+r+.91,d*1.414],.063);
      }
    }
  }
  live?.use('shaft');
  live?.box(0,-1.46,2.77,.14,0,top);
  // The shaft and stair enclosure terminate at different envelope depths.
  for(let i=0;i<6;i++)post(i%2?A:B,-1.46,(i-2.5)*.47,0,top,.14,.419);
  live?.use('roof');
  if(!curved)box(A,3.38,top,0,9.84,.22,3.24,'metal');
  if(s.track&&!live){
    // Rear landing meets the side opening in the mezzanine.
    const length=s.track.exitDistance-7.66-1.38;
    box(W,.74,Y-.121,-1.38-length/2,4.63,.24,length);
    box(A,.74,Y+2.92,-1.38-length/2,4.63,.15,length);
    for(const x of [-1.52,3.0])box(B,x,Y+.49,-1.38-length/2,.092,.98,length);
  }
  for(let i=0;i<11;i++)box(B,4.51+i*.29,top+.128,0,.055,.061,2.66,'metal');
  for(const d of [-1,1]){
    live?.use('post',d);
    const x=d<0?-1.858:3.445;
    post(id==='harbor'?B:A,x,4.14,.13,3.28,.153);
    live?.box(4.14,x,.23,.21,.13,.56);
    live?.box(4.14,x,.153,.153,.55,3.28);
    box(D,x,.34,4.14,.21,.42,.23);
    beam(B,[x,2.38,4.14],[x,3.18,3.25],.089);
  }
  const canopy=(c,h=3.38,w=5.69)=>slab(c,rect(w,3.19,.19,.79,3.03),h-.2,.2,'metal');
  live?.use('sign');
  sign(.79,2.909,4.411,5.19,.676);
  live?.use('canopy');
  for(const x of [-.86,2.57]){
    box(B,x,3.167,2.971,.125,.141,2.935,'metal');
    lamp([x,3.09,1.75],[x,3.09,4.24],.08);
  }
  strip(D,4.27,3.217,-1.92,3.55,.138,.264);
  for(const x of [-1.49,3.05])post(D,x,4.34,2.98,3.26,.086);
  // Return wall and low skirting visible from outside the stair door.
  if(!live){
    box(0x968c79,2.21,1.46,-1.431,1.47,2.58,.088);
    for(const h of [.46,.82,1.18,1.54,1.9,2.26])strip(0x655d51,-1.374,h,1.5,2.95,.021,.023);
    box(0x232f35,2.21,1.48,-1.36,1.26,.46,.059);
    for(const d of [-1,1])beam(W,[2.58,1.48,-1.32],[2.415,1.48+d*.123,-1.32],.04);
    strip(W,-1.32,1.48,1.91,2.58,.041,.039);
  }
  // Inset door lights, column shoes and canopy soffit. The diagram and the bench
  // occupy separate bays, keeping both tactile routes clear.
  for(const d of [-1,1]){
    if(!live){
      box(0x4a5152,.87*d,1.44,1.485,.164,1.14,.019,'metal');
      box(0x789697,.87*d,1.44,1.497,.123,1.093,.014,'glass',.46);
      box(0x625f53,.048*d,1.23,1.483,.018,2.12,.019,'metal');
    }
    live?.use('post',d);
    const x=d<0?-1.858:3.445;
    for(const y of [.171,.563,2.421,3.076])box(brass,x,y,4.14,.228,.041,.228,'metal');
    for(const y of [2.97,3.15])box(D,x,y,4.14,.204,.09,.218,'metal');
  }
  live?.use('sign');
  box(D,.79,2.909,4.36,5.28,.754,.097,'metal');
  for(const y of [2.533,3.272])strip(brass,4.425,y,-1.861,3.441,.025,.114);
  live?.use('canopy');
  for(let i=0;i<19;i++)strip(i%5===0?D:wood,1.7+i*.137,3.183,-1.77,3.36,.079,.119);
  for(const x of [-1.51,1.32,3.085])lamp([x,3.128,1.78],[x,3.128,4.08],.048);
  if(id!=='bay'&&id!=='cape'){
    live?.use('side',1,0);
    strip(D,1.72,.398,3.15,8.24,.66,.21);
    live?.box(1.72,5.695,.21,5.09,.068,.728);
    for(let i=0;i<8;i++)strip(0x85867a,1.84,.175+.068*i,3.22,5.79,.025,.069);
    live?.use('bench');
    live?.box(2.1375,7.0365,.467,2.227,.48,.542);
    live?.box(1.897,7.0365,.05,2.227,.594,1.053);
    for(let j=0;j<6;j++){
      strip(j%2?wood:0xb58358,1.94+.079*j,.511,5.923,8.15,.061,.072);
      strip(wood,1.897,.626+.079*j,5.923,8.15,.064,.05);
    }
    for(const x of [6.07,7.99]){
      post(D,x,2.133,.02,.49,.082,.44);
      live?.box(2.133,x,.44,.082,.02,.49);
      box(D,x,.055,2.133,.237,.11,.53);
    }
  }
  function screen(c,x,u,y,h,gap,slant=0){
    for(let t=x;t<=u;t+=gap)beam(c,[t,y,1.7],[t+slant,y+h,1.7],.089,.135);
  }
  if(!live){
    // Door labels are represented with an elevator and stairs pictogram in the mesh.
    for(const x of [0,2.22])box(D,x,2.734,1.565,.69,.43,.076);
    for(let i=0;i<3;i++)box(W,2.076+i*.135,2.62+i*.084,1.61,.143,.049,.026);
    for(const d of [-1,1]){
      const x=.12*d;
      beam(W,[x,2.615,1.61],[x,2.859,1.61],.025);
      for(const k of [-1,1])beam(W,[x,2.735+.114*d,1.61],[x+.066*k,2.735+.044*d,1.61],.032);
    }
  }
  live?.use('canopy');
  if(id==='north'){
    canopy(A);
    live?.use('roof');
    const q=(u,v)=>[-1.8+10.3*u,4.83-u*1.14-.3*v,-1.72+3.55*v];
    skin(G,q,14,4,.099,G,'glass');
    for(let i=0;i<=14;i++)beam(A,q(i/14,0),q(i/14,1),.092);
    for(const d of [0,1]){
      const z=q(0,d)[2];
      face(G,[q(0,d),q(1,d),[8.5,3.25,z],[-1.8,3.25,z]],'glass',.54);
      beam(A,q(0,d),q(1,d),.184);
    }
    for(const x of [-1.79,8.48]){
      const h=x<0?4.54:3.4;
      live?.use(x<0?'shaft':'end');
      live?.box(0,x,3.56,.18,.08,h);
      post(A,x,0,.08,h,.18,3.56);
      post(0xa7e8f6,x,1.79,.16,h,.074);
    }
    for(let i=0;i<7;i++)strip(A,1.745,1.14+.3*i,5.11,8.44,.07,.21);
  }else if(id==='mirror'){
    canopy(B);
    for(const [x,z,w,d,h] of [[-1.94,-1.85,10.46,4.03,3.92],[-2.02,1.48,5.64,3.29,3.67]]){
      live?.use(z<0?'roof':'canopy');
      const q=(u,v)=>[x+w*u,h+.32*sin(2*PI*u+.4)+.12*cos(v*PI),z+d*v];
      for(let j=0;j<2;j++){
        const f=(u,v)=>{const [x,y,z]=q(u,v);return [x,y+j*.26,z-j*.14]};
        skin(j?A:B,f,32,4,.1,W);
        line(j?W:A,series(0,1,32,u=>f(u,1)),.083);
        for(let i=0;i<=32;i+=2)beam(B,f(i/32,0),f(i/32,1),.047);
      }
    }
    for(let i=0;i<25;i++)post(A,5.09+.127*i,1.73,2.18+.48*cos(i*.33),3.61,.046,.14);
  }else if(id==='bay'||id==='cape'){
    entry.coast(K,s);
  }else if(id==='market'){
    canopy(W);
    for(let i=0;i<3;i++){
      live?.use('canopy');
      box(i===1?B:A,.78,3.39+i*.13,3,5.75-.23*i,.13,3.45-.18*i);
      live?.use('roof');
      strip(W,1.69,top-.12+i*.16,-1.59,8.34,.132,.31);
    }
    for(const x of [-1.87,3.45]){
      live?.use('post',Math.sign(x));
      post(A,x,4.14,.28,3.29,.235);
      live?.box(4.14,x,.235,.235,.28,3.29);
      live?.box(4.14,x,.36,.37,.3085,.4515);
      for(const h of [.38,2.38,2.57])box(W,x,h,4.14,.37,.143,.36);
    }
    live?.use('shaft');
    for(const x of [0,2.45,4.91,7.01]){
      arch(A,x,top-1.32,1.73,1.11,1.27,.19,.18);
      for(const d of [-1,1])post(A,x+d*1.11,1.731,3.42,top-1.28,.148);
      if(x>3)for(let j=0;j<11;j++)box(B,x,3.95+j*.18,1.72,1.76,.096,.15);
    }
  }else if(id==='docks'){
    live?.use('roof');
    const bronze=0xb7824f;
    // The lift spine flares into the concourse, with the same roof edge on
    // the street side. The central screen is set back between the two returns.
    const crown=(u,v)=>{
      const x=-1.83+10.43*u;
      return [x,top+.52+1.02*(1-u*u)+.25*sin(v*PI),-2.33+v*(4.15+.29*sin(u*PI))];
    };
    skin(A,crown,32,7,.31,bronze);
    for(let i=0;i<4;i++)line(A,series(0,1,32,u=>{const [x,y,z]=crown(u,1);return [x,y-i*.235,z-.08*i]}),.241,.235);
    for(let i=0;i<24;i++)beam(M,crown(i/24,0),crown(i/24,1),.052);
    for(let i=0;i<2;i++){
      const x=i?8.27:-1.5;
      const u=i?1:0,hi=crown(u,1)[1];
      box(A,x,(hi+3.41)/2,0,.409,hi-3.41,3.48,'metal');
      beam(bronze,[x,3.42,1.806],[x,hi-.24,1.806],.101);
    }
    for(let i=0;i<31;i++){
      const u=i/30,x=-1.31+9.39*u;
      const h=crown(u,1)[1]-.56;
      const start=3.67+3.12*(.5+.5*cos(u*PI))+.39*sin(PI*u);
      const q=t=>[x+.17*sin(t*PI),start+(h-start)*t,1.67+.22*t+.21*sin(t*PI)];
      line(i%5===0?bronze:0x93a7a3,series(0,1,8,q),i%5===0?.098:.061,.119);
    }
    live?.use('canopy');
    for(const j of [0,1]){
      const curve=(u,v)=>[-2.01+5.78*u,3.49+.74*(1-u)**3-.12*v+j*.21,1.58+v*(3.09-.19*j)];
      skin(j?A:bronze,curve,22,6,.17,j?A:0xc5a17b);
      line(j?A:L,series(0,1,22,u=>curve(u,1)),.092,.083,j?'metal':'light',.81);
    }
    for(let i=0;i<15;i++)post(i%4===0?bronze:A,5.12+i*.212,1.805,.96,5.2-.112*i,.079,.11);
  }else if(id==='sail-west'){
    const q=(u,v)=>[-2.01+5.61*u,3.31+.43*(1-v)+1.69*(1-u)**3*v*v,1.47+3.06*v];
    skin(A,q,22,12,.091,W);
    for(const i of [0,1])line(B,series(0,1,22,u=>q(u,i)),.093);
    live?.use('post',-1);
    post(B,-1.88,4.28,0,5.24,.096);
    live?.box(4.28,-1.88,.096,.096,0,5.24);
    for(let i=0;i<=4;i++)beam(B,[-1.88,5.19,4.28],q(i/4,0),.028);
    live?.use('shaft');
    for(let i=0;i<8;i++)beam(A,[8.2-i*.39,1.11,1.76],[4.91-i*.39,top,1.76],.087);
  }else if(id==='sail'){
    for(let i=0;i<4;i++){
      slab(i%2?B:A,rect(6.08-.25*i,3.46-i*.14,.68,.78,3.01),3.23+i*.19,.18,'metal');
      for(let j=0;j<24;j++)box(L,-1.32+j*.182,3.322+i*.19,4.75-i*.07,.076,.072,.049,'light',1);
    }
    live?.use('shaft');
    screen(A,-1.5,1.39,4.02,top-3.86,.32);screen(A,4.91,8.28,1.12,top-1,.29);
    for(const [j,y] of levels.entries())if(j)strip(B,1.79,y,live&&s.faces[j]===1?3.13:-1.52,8.37,.22,.25);
  }else if(id==='banyan'){
    canopy(B);
    for(const [x,z,w,d,y] of [[.72,3,5.75,3.41,3.38],[5.86,0,5.12,3.71,top],[1.07,0,5.9,3.62,top+.33]]){
      live?.use(y===3.38?'canopy':'roof');
      slab(A,rect(w,d,.85,x,z),y,.24,'metal');K.garden(x,y+.24,z,w-.89,d*.62,.91);
    }
    live?.use('shaft');
    for(let i=1;i<levels.length;i++)screen(B,3.09,8.2,levels[i-1]+.31,levels[i]-levels[i-1]-.4,.32,i%2?.24:-.24);
  }else if(id==='harbor'){
    canopy(B);
    for(const x of [-1.83,3.4]){
      live?.use('post',Math.sign(x));
      post(B,x,4.15,.03,3.34,.28,.24);
      live?.box(4.15,x,.24,.28,.03,3.34);
    }
    live?.use('shaft');
    screen(A,5.02,8.23,1.06,top-1,.163);
    post(B,8.22,1.72,0,top+.18,.19);
    live?.box(1.72,8.22,.19,.19,0,top+.18);
    for(let i=0;i<4;i++)strip(B,1.71,top-.22-i*.22,-1.49,8.25,.11,.24);
  }else if(id==='village'){
    K.luwan(K,s,true);
  }else{
    const q=(u,v)=>[-2.02+5.69*u,3.52+.45*sin(PI*2*u)+v*.23,1.42+3.16*v];
    skin(A,q,24,4,.139,W);
    for(let j=0;j<3;j++){
      live?.use('canopy');
      const c=s.lines[j].color,x=5.54+j*.42;
      line(c,series(0,1,24,u=>{const [x,y,z]=q(u,1);return [x,y-.06*j,z]}),.061,.059,'light',.98);
      live?.use('shaft');
      line(c,[[x,1.12,1.74],[x,top-2.62+j*.32,1.74],[x-2,top-.61+j*.32,1.74],[-1.32,top-.61+j*.32,1.74]],.137,.14,'light',.9);
    }
  }
};
