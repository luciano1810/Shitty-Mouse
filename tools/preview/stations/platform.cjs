// Platform and mezzanine share the surveyed alignment. All heights here are above rail datum.
module.exports=function platform(K,s){
  const {box,slab,rect,beam,skin,line,series,face,arch,rim,sign,garden,drum}=K;
  const {half:H,atGrade,piers,lo,hi,side,y,exitOffset,exitDistance}=s.track;
  const {live}=K;
  const {id,main:A,trim:B,glass:G}=s;
  const W=0xf1ead8,D=0x30404a,M=0x839396,L=0xffdda1,C=0xb1afa5;
  const {PI,sin,cos,abs,max,min}=Math;
  const left=min(-6,lo-.88),right=6,mid=(left+right)/2,width=right-left;
  const parts=(a,b,p,fn)=>{const n=Math.ceil((b-a)/p);for(let i=0;i<n;i++)fn(a+i*(b-a)/n,a+(i+1)*(b-a)/n,i,n)};
  function run(c,a,b,z,y,w,h,mat='metal',lit=0){
    parts(a,b,1.25,(u,v)=>box(c,(u+v)/2,y,z,v-u,h,w,mat,lit));
  }
  // Keep the two maintenance cutouts and the actual pier offsets under the viaduct.
  if(!live)for(const {u,offset} of piers){
    box(0x969995,u,-(y+1.34)/2,offset,1.15,y-1.34,1.15);
    box(0x5f696a,u,.35-y,offset,1.6,.7,1.6);
    box(C,u,-1.35,0,1.26,.56,6);
    for(const d of [-1,1]){
      beam(0x959b99,[u,-1.41,offset],[u,-.59,d*6.6],.46,.54);
      box(D,u,-.74,d*5.2,1,.28,3.7);
    }
  }
  if(!atGrade){
    // Continuous longitudinal box girders distribute the load to the surveyed
    // piers. The taper stays within the existing pier cap depth over roads.
    for(const d of [-1,1]){
      live?.use('girder',d);
      run(0x555f63,-H,H,4.93*d,-.66,.68,.88);
      run(0x849093,-H,H,6.97*d,-.39,.37,.44);
      run(B,-H,H,7.46*d,-.25,.64,.24);
      for(let u=-18.8;u<19;u+=2.35){
        beam(0x929b9b,[u,-.9,d*4.94],[u,-.22,d*7.53],.19,.26);
        box(0x7c8586,u,-.43,d*4.83,.2,.45,4.83);
      }
    }
    for(const {u,offset} of piers){
      live?.use('support',u);
      box(0x697478,u,-1.21,0,1.33,.42,10.75);
      for(const d of [-1,1]){
        const reach=d*4.9;
        for(const j of [-1,1])beam(id==='docks'?A:0x879391,[u+j*.21,-3.14,offset],[u+j*1.42,-1.07,reach],.42,.54);
      }
    }
  }
  if(!live){
    run(0x586064,-H,H,0,-.4,5.85,.8);
    for(let i=-H+.3;i<H;i+=.6)box(0x6c6760,i,.012,0,.17,.025,5.05);
  }
  for(const d of [-1,1]){
    if(!live){
      for(const z of [.76,1.96])run(0x9fa6a5,-H,H,d*z,.084,.12,.095);
      for(let x=-H;x<H;x++){
        const edge=x===-13||x===-12||x===16||x===17?3.83:2.585;
        box(0xd1c6ae,x+.5,.255,(edge+7.775)/2*d,1,.8,7.775-edge);
        box(0xdca43e,x+.5,.67,(edge+.25)*d,.985,.03,.21);
      }
    }
    live?.use('skirt',d);
    run(D,-H,H,d*7.63,-.04,.35,.49);
    run(B,-H,H,d*7.785,.57,.14,.54);
    run(s.lines[0].color,-H,H,d*7.87,.48,.036,.092,'light',.63);
    // Side windows, bench bays and canopy columns.
    parts(-H,H,1.46,(a,b,i)=>{
      const x=(a+b)/2;
      live?.use('window',d,x);
      box(i%3===0?0x507682:G,x,2.39,d*7.61,b-a-.029,3.05,.055,'glass',.17+.45*(i%4)/3);
      box(D,a,2.4,d*7.68,.067,3.35,.15,'metal');
      if(i%3===0)box(id==='market'?W:B,a,2.4,d*(live?7.68:7.44),.18,3.51,live?.15:.22);
      if(!live&&i%4===1&&x<4){
        for(let j=0;j<4;j++)box(0xab8054,x,1.14,d*(6.4+.13*j),1.98,.069,.11);
        for(const k of [-1,1])box(M,x+k*.79,.9,d*6.65,.08,.48,.43);
      }
    });
    live?.use('skirt',d);
    run(D,-H,H,7.63*d,3.92,.29,.26);
    run(L,-H,H,7.77*d,3.8,.035,.061,'light',.9);
    live?.use('sign',d);
    sign(-12,2.71,(id==='market'||id==='village'?8.25:7.97)*d,4.32,.91,d);
    if(live)continue;
    // Actual inclined route from the hall to each platform.
    for(let i=0;i<28;i++){
      const rise=(5.55-.655)/28;
      box(0xc6beb0,6+(i+.5)*9.7/28,5.55-i*rise-.105,6.08*d,9.7/28,.21,2.54);
    }
    for(const z of [4.83,7.33]){
      beam(C,[6,5.29,z*d],[15.7,.48,z*d],.26,.24);
      beam(B,[6,6.52,z*d],[15.7,1.66,z*d],.076);
      for(let i=0;i<11;i++)box(M,6+.97*i,6.02-.49*i,z*d,.047,1,.047);
    }
    for(let a=-17;a<18;a+=4){
      box(D,a,3.86,d*5.17,.14,.25,5.16);
      if(a<left||a>15)beam(B,[a,2.9,d*7.36],[a,3.91,d*4.37],.11,.17);
    }
  }
  if(!live){
    run(0xb6ab97,left,right,0,5.34,15.66,.42,'stone');
    run(0x686a68,left,right,0,5.02,15.35,.23);
  }
  for(const d of [-1,1]){
    const wall=(a,b)=>{
      if(b<=a)return;
      parts(a,b,1.42,(u,v,i)=>{
        live?.use('hall',d,(u+v)/2);
        box(G,(u+v)/2,7.51,d*7.63,v-u-.025,3.88,.076,'glass',.2+.09*(i%5));
        box(B,u,7.49,d*7.72,.064,3.95,.16,'metal');
      });
      live?.use('rim',d,a);
      run(A,a,b,7.75*d,5.83,.24,.56);
      run(B,a,b,7.795*d,6.38,.16,.078);
      run(L,a,b,7.8*d,9.3,.05,.083,'light',1);
    };
    if(d===side){wall(left,lo);wall(hi,right)}else wall(left,right);
    if(!live)for(let i=0;i<4;i++)box(D,mid-1.8+i*1.2,6.07,d*2.6,.25,1.04,1.05,'metal');
    live?.use('roof');
    run(B,left,right,d*7.62,9.52,.31,.27);
  }
  // The back wall is glazed. On the other end the two flights remain open.
  for(let j=0;j<12;j++){
    const z=(j-5.5)*1.27;
    for(const x of [left,right]){
      if(x===right&&abs(z)>4.65)continue;
      live?.use('end',x);
      box(G,x,7.5,z,.07,3.85,1.245,'glass',.2+.09*(j%4));
      box(D,x,7.5,z-.636,.13,3.97,.062,'metal');
    }
  }
  // Station-specific roofs. Coordinates of the transverse spans follow the curve.

  function sheet(a,b,z0,z1,fn,c,nu,nv,t=.17,under=W){
    const p=(u,v)=>[a+u*(b-a),fn(u,v),z0+v*(z1-z0)];
    skin(c,p,nu,nv,t,under);
    return p;
  }
  function outline(p,c,n,m,w=.14){
    for(const d of [0,1]){
      line(c,series(0,1,n,u=>p(u,d)),w);
      line(c,series(0,1,m,v=>p(d,v)),w);
    }
  }
  function clock(x,y,z,r){
    rim(B,x,y,z,r,.13,.15,0xffefc4);
    const dir=Math.sign(z);
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      beam(D,[x+sin(a)*r*.75,y+cos(a)*r*.75,z+dir*.046],[x+sin(a)*r*.9,y+cos(a)*r*.9,z+dir*.046],.046);
    }
    for(const a of [-.93,1.08])beam(D,[x,y,z+dir*.065],[x+sin(a)*r*.66,y+cos(a)*r*.66,z+dir*.065],.066);
  }
  function shed(a,b,base,count,col,peak){
    parts(a,b,(b-a)/count+.001,(u,v)=>{
      live?.use('roof',u);
      const p=sheet(u,v,-7.99,7.99,(t,r)=>base+peak*(1-abs(t*2-1)),col,6,4,.17);
      outline(p,col,6,4);
      const cx=(u+v)/2;
      for(const d of [-1,1]){
        face(W,[[u,base,d*7.74],[v,base,d*7.74],[cx,base+peak-.12,d*7.74]]);
        rim(B,cx,base+peak*.36,7.81*d,peak*.205,.10,.12);
        for(const f of [-1,1])beam(B,[cx,base+peak-.12,7.86*d],[cx+f*(v-u)*.49,base,7.86*d],.16);
      }
      for(let i=0;i<=28;i++)line(col,series(0,1,4,t=>p(t,i/28)),.075);
    });
  }
  function factory(a,b,base,count){
    parts(a,b,(b-a)/count+.001,(u,v)=>{
      live?.use('roof',u);
      const p=sheet(u,v,-7.98,7.98,(t,r)=>base+1.96*t,A,4,2,.16);
      for(let i=0;i<=24;i++)beam(0x7c9094,p(0,i/24),p(1,i/24),.046);
      for(let j=0;j<12;j++){
        box(G,v-.067,base+.87,(j-5.5)*1.31,.074,1.77,1.29,'glass',.69);
        box(M,v,base+.87,(j-6)*1.31,.086,1.86,.047);
      }
      for(const d of [-1,1]){
        face(0x516875,[[u,base-.16,7.82*d],[v,base+1.83,7.82*d],[v,base-.16,7.82*d]],'metal');
        beam(B,p(0,(d+1)/2),p(1,(d+1)/2),.117);
        beam(B,[v,base,7.94*d],[v,base+1.97,7.94*d],.11);
      }
    });
  }
  function waves(a,b,base,h,count){
    live?.use('roof',a);
    const height=(u,v)=>base+h*(.5-.5*cos(2*PI*u*count))+.83*sin(PI*v);
    const n=24*count,p=sheet(a,b,-8.02,8.02,height,A,n,12,.23);
    for(let i=0;i<=n;i+=2)line(0xa4c8be,series(0,1,12,v=>p(i/n,v)),.057);
    for(const d of [0,1]){
      const path=series(0,1,n,u=>p(u,d));
      for(const [i,l] of s.lines.entries())line(l.color,path.map(([x,y,z])=>[x,y-.14-.15*i,z]),.096,.098,'light',.83);
      for(let j=0;j<n;j++){
        const [x,y,z]=path[j],[u,v]=path[j+1];
        face(G,[[x,base-.47,z*.98],[u,base-.47,z*.98],[u,v-.16,z*.98],[x,y-.16,z*.98]],'glass',.47);
        if(!(j%2))beam(B,[x,base-.47,z*.985],[x,y-.15,z*.985],.061);
      }
    }
  }
  function grove(a,b,base){
    live?.use('roof',a);
    const p=sheet(a,b,-7.93,7.93,()=>base,0x777d6a,8,2);
    outline(p,B,8,2,.21);
    for(const d of [-1,1]){
      const w=b-a-.36,x=(a+b)/2,z=d*3.87,h=base+(d+1)*.43;
      slab(A,rect(w,8.36,1.71,x,z),h,.48,'metal');
      slab(0x658753,rect(w-.45,7.89,1.53,x,z),h+.48,.09,'leaf');
      for(let i=0;i<3;i++)garden(x+w*(i-1)*.28,h+.54,z+(i%2-.5)*3.4,Math.min(w*.24,3),1.5,1.24+i*.35);
      for(let u=a+.94;u<b-.2;u+=3.1){
        for(const j of [-1,1])beam(B,[u,base-1.76,d*7.68],[u+j*1.4,base-.08,d*7.83],.16);
      }
    }
  }
  // The stairs rise along the last 9.7 metres, so the canopy on this end stays high.
  live?.use('roof');
  const low=4.33,high=9.8;
  if(id==='market'){
    shed(-H,left,low,2,0xb75b39,1.32);shed(right,H,9.05,3,0xb75b39,1.45);
    live?.use('roof',left);
    const p=sheet(left,right,-8,8,(u,v)=>high+2.12*sin(PI*v),0xbc6846,12,22);
    for(let i=0;i<=28;i++)line(0xd5855d,series(0,1,22,v=>p(i/28,v)),.075);
    for(const d of [-1,1]){
      parts(-H,H,3.3,(a,b,i)=>{
        live?.use('window',d,a);
        const z=7.94*d;
        live?.foot(a,z,.52,.54,0,.96);
        live?.foot(a,z,.34,.41,.96,2.97);
        box(A,a,1.98,z,.34,3.93,.41);box(W,a,.48,z,.52,.96,.54);
        box(W,a,2.34,z,.51,.21,.55);
        arch(W,(a+b)/2,2.44,z,(b-a)/2,1.35,.26,.43);
        if(a>right||b<left)for(let k=0;k<5;k++)box(B,(a+b)/2,1.27+.14*k,d*7.82,b-a-.51,.069,.12);
      });
      live?.use('skirt',d);
      run(W,-H,H,d*7.94,4.08,.53,.29);
      live?.use('roof');
      for(let x=left+.36;x<right;x+=1.38){
        if(live&&d===side&&x>lo-.1&&x<hi+.1)continue;
        box(B,x,7.64,d*7.87,.18,3.54,.25);
      }
      for(let x=right+.8;x<H;x+=1.43){
        box(A,x,6.59,d*7.57,1.42,4.69,.13);
        box(B,x,6.82,d*7.68,1.12,3.27,.12);
        for(let j=0;j<16;j++)box(0x62917a,x,5.36+j*.192,7.78*d,1.06,.058,.13);
      }
      box(A,mid,10.22,d*7.42,4.77,4.68,1.19);
      for(const j of [-1,1])box(W,mid+j*2.19,10.35,d*8.03,.29,4.93,.22);
      box(W,mid,12.62,d*7.44,5.24,.24,1.69);
      box(B,mid,12.94,d*7.44,4.4,.36,1.53);
      clock(mid,10.55,d*8.11,1.43);
    }
  }else if(id==='village'){
    K.luwan(K,s,false);
  }else if(id==='harbor'){
    factory(-H,left,low,3);factory(left,right,high,3);factory(right,H,8.81,3);
    for(const d of [-1,1])for(let i=-18;i<18;i+=4){
      for(let j=0;j<9;j++)box(A,i+j*.15,2.46,d*7.74,.092,2.99,.18,'metal');
      box(B,i-.14,2.48,d*7.83,.094,3,.14);
    }
  }else if(id==='banyan'){
    grove(-H,left,low);grove(left,right,high);grove(right,H,8.74);
  }else if(id==='tide'){
    waves(-H,left,4.53,2.21,1);waves(left,right,9.98,3.76,2);waves(right,H,9.05,2.45,1);
  }else if(id==='sail-west'){
    for(const d of [-1,1]){
      live?.use('roof',d);
      const mast=d<0?-4:5.5,h=d<0?16.6:14.65;
      const p=sheet(-H,H,d*.13,d*7.98,(u,v)=>{
        const x=2*H*u-H,r=x<mast?(mast-x)/(H+mast):(x-mast)/(H-mast);
        const edge=max(4.8+5.2*max(0,1-r**1.62),9.88-.39*max(0,abs(x)-6.61));
        return edge+(h-10)*v*(1-r)**3+.94*(1-v)*sin(PI*u)+.86*v*r;
      },A,64,10,.12,W);
      for(let i=0;i<=8;i++)line(i===0?B:0xc2c7bf,series(0,1,64,u=>p(u,i/8)),i===0?.10:.035);
      const foot=live&&d===side&&mast>lo-.13&&mast<hi+.13?8.67:4;
      beam(B,[mast,foot,d*7.84],[mast,h+1,d*7.84],.24);
      for(const x of [-H,H])beam(M,[mast,h+.84,d*7.84],[x,5.67,d*7.84],.057);
      for(let i=0;i<=8;i++)beam(M,[mast,h+.8,d*7.84],p(i/8,.03),.033);
      for(let i=0;i<=38;i+=2)line(B,series(0,1,10,v=>p(i/38,v)),.039);
    }
  }else if(id==='sail'){
    for(const [a,b,h] of [[-H,left,low],[left,right,high],[right,H,8.93]]){
      live?.use('roof',a);
      for(let i=0;i<3;i++){
        const x=(a+b)/2,w=b-a-.54*i,z=15.99-i*.5;
        slab(i===1?A:B,rect(w,z,1.65,x,0),h+i*.37,.34,'metal');
        for(const d of [-1,1])run(L,a+1.6,b-1.6,d*z/2,h+.07+i*.37,.053,.064,'light',1);
      }
    }
    for(const d of [-1,1]){
      for(let i=0;i<=24;i++){
        const a=(i-12)*PI/30,r=5.76-.11*abs(i-12);
        beam(A,[mid,8,d*7.87],[mid+sin(a)*r,8+cos(a)*r,d*7.87],.204,.19);
      }
      for(let i=0;i<3;i++)arch(A,mid,8,d*7.97,4.5+i*.33,4.8+i*.35,.14,.13);
      for(let u=-18;u<19;u+=.47)box(L,u,3.74,d*7.82,.089,.116,.09,'light',1);
    }
  }else if(id==='docks'){
    // The wharf station has one continuous loft along the curve. The central
    // lantern is recessed between two standing-seam shells, with no rooftop frame.
    const bronze=0xbd8d59,pearl=0xe7e5d9;
    const rise=x=>Math.cos(PI*x/38)**1.47;
    const cornice=x=>5.31+5.82*rise(x)+.46*sin(x*.23);
    const section=(x,z)=>cornice(x)+(1-(z/8.02)**2)*(1.14+.49*rise(x));
    const slit=x=>.13+1.61*rise(x)**1.7;
    const railPoint=(x,z)=>[x,section(x,z),z];
    for(const d of [-1,1]){
      live?.use('roof',d);
      const shell=(u,v)=>{
        const x=H*(2*u-1),z=(slit(x)+(8.04-slit(x))*v)*d;
        return railPoint(x,z);
      };
      skin(A,shell,76,12,.31,0xb59268);
      for(let i=0;i<=12;i++)line(i?0xb4bcb8:bronze,series(0,1,76,u=>shell(u,i/12)),i?.039:.119);
      // Pale edge, bronze reveals and a continuous second lip below the soffit.
      for(const [drop,w,c] of [[.18,.39,pearl],[.48,.105,bronze],[.68,.19,A]]){
        line(c,series(-H,H,76,x=>[x,cornice(x)-drop,d*(8.01-.18*drop)]),w,w);
      }
      line(L,series(-H,H,76,x=>[x,cornice(x)-.56,d*7.94]),.047,.04,'light',.84);
      const belt=(x,h)=>[x,h,7.74*d];
      parts(-H,H,.76,(a,b,j)=>{
        const bottom=a>=-6.0001&&b<=6.0001?9.45:3.9;
        const y0=cornice(a)-.32,y1=cornice(b)-.32;
        if(a>=lo-.76&&a<=hi&&d===side&&bottom<9)return;
        face(j%5===2?0x42656a:G,[belt(a,bottom),belt(b,bottom),belt(b,y1),belt(a,y0)],'glass',.18+.052*(j%5));
        const end=corner=>[corner,cornice(corner)-.54,d*7.84];
        beam(B,[a,bottom,d*7.84],end(a),.061,.096);
        if(abs(a)>6.4&&j%2===0)beam(bronze,[a,1.04,d*7.91],[a+.23,cornice(a)-.64,d*7.91],.093,.158);
      });
      for(const delta of [0,.26]){
        line(delta?bronze:A,series(-H,H,76,x=>[x,1.04+delta+.72*(x/H)**4,d*7.87]),delta?.065:.43);
      }
      for(const x of [-18,-14,-10,-6,6,10,14,18]){
        const z=7.39*d;
        beam(B,[x,3.87,z],[x,section(x,z)-.28,z],.163);
      }
    }
    const sky=(u,v)=>{
      const x=H*(2*u-1),z=(v*2-1)*slit(x);
      return [x,section(x,z)-.083,z];
    };
    skin(0x4e8183,sky,76,6,.092,G,'glass');
    for(let i=0;i<=38;i++)line(B,series(0,1,6,v=>sky(i/38,v)),.074);
    for(const d of [-1,1]){
      const x=H*d;
      for(let j=0;j<16;j++){
        const z=j-8;
        face(G,[[x,4.08,z],[x,4.08,z+1],railPoint(x,z+1),railPoint(x,z)],'glass',.23);
        beam(B,[x,4.08,z],railPoint(x,z),.061);
      }
      box(B,x,4.07,0,.21,.25,15.84);
      line(A,series(-8,8,24,z=>railPoint(x,z)),.29,.27);
    }
    // The curved end frames replace the standard tall stair gable.
    return;
  }
  live?.use('roof',right);
  // Fine trimmers support the return over the stair flight at the far end.
  if(id!=='sail-west')for(const x of [8,13,18.8]){
    box(B,x,8.59,0,.18,.24,15.26);
    for(const d of [-1,1])beam(B,[x,7.34,7.4*d],[x,8.58,5.8*d],.123);
  }
  // Connect the high end canopy to the stair enclosure without closing train portals.
  for(const d of [-1,1]){
    for(let i=0;i<9;i++){
      const a=6+i*13/9,b=a+13/9,top=id==='sail-west'?4.65+4.04*(1-i/8):id==='market'?4.25:8.72;
      if(top>4.26&&id!=='village'){
        box(G,(a+b)/2,(4.06+top)/2,d*7.56,b-a-.04,top-4.06,.077,'glass',.31);
        box(B,a,(4.06+top)/2,d*7.67,.088,top-4.06,.19);
      }
    }
    if(id!=='village')for(let u=7;u<19;u+=3){
      const e=id==='sail-west'?9.52-.39*(u-6):8.77;
      box(B,u,(e+3.9)/2,d*7.45,.16,e-3.9,.16);
    }
    if(id!=='sail-west'){
      for(let j=0;j<5;j++){
        const z=(3.28+j*.96)*d;
        box(G,18.91,6.37,z,.084,4.73,.915,'glass',.32);
        box(B,18.99,6.37,z+.47*d,.117,4.77,.075);
      }
      box(B,18.94,4.1,4*d,.17,.21,8);
    }
  }
};
