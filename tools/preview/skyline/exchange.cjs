// The top storey carries a recessed lantern and eight folded piers within the original stepped profile.
module.exports=function exchange(k,s){
  const {rect,faces,slab,halo,band,drum,entry,floors,beam}=k;
  const {step,roof}=s, green=0x244745, nickel=0xb6ad97, light=0xffe1b8, stone=0xb6b7aa;
  const panes={glass:[0x366165,0x487578,0x38696c],spandrel:0x2b5054,frame:0x203b40,
    trim:0x334d51,sill:.36,lintel:.12,edge:.11,pitch:1.38,bar:.056};
  const base=rect(19.4,23.2,2.5);
  floors(0,3,()=>base,{...panes,glass:0x2f4d54,pitch:2.1,trim:nickel});
  entry(19.4,23.2,green,nickel,1);
  faces(19.4,23.2,({block},width)=>{
    for(const q of [-1,1])for(const u of [width/2-2.67,width/2-4.45]){
      block(stone,q*u,4.84,.16,.48,9.68,.57);
      block(nickel,q*u,4.84,.48,.1,9.68,.09,'metal');
    }
  });
  slab(stone,k.grow(base,.54),9.19,.41);
  // At each shoulder the corner piers terminate but the axial mullions continue.
  for(const [start,end,w,d,cut] of [[3,18,18.1,21.6,2.8],[18,25,15.9,19,2.27],[25,s.floors,13.5,16,1.92]]){
    const loop=rect(w,d,cut),y=start*step,h=s.levels[end]?.y??roof;
    floors(start,end,()=>loop,panes);
    if(end<s.floors){
      halo(green,k.grow(loop,.32),h-.21,.48,.44);
      halo(nickel,k.grow(loop,.36),h-.08,.37,.11);
    }
    faces(w,d,({block},len)=>{
      const edge=len/2-cut-.12;
      for(const side of [-1,1]){
        for(const [u,t] of [[edge,.45],[edge-.53,.15],[edge-.89,.1],[1.57,.22],[.62,.095]]){
          block(green,side*u,(h+y)/2,.12,t+.12,h-y,.32);
          block(nickel,side*u,(h+y)/2,.34,t,h-y,.18,'metal');
        }
        block(light,side*edge,(h+y)/2,.437,.077,h-y,.024,'light',.48);
      }
    });
    for(let i=1;i<8;i+=2){
      const [x,z]=k.mix(loop[i],loop[(i+1)%8],.5);
      beam(0x758780,[x,y,z],[x,h,z],.16);
    }
  }
  // Successive setbacks in the fluted glass lantern match the folded metal piers.
  const deep=0x244447,flint=0x75847f,satin=0xd8d6c8,bronze=0x998b75,opal=0xffe5ba;
  slab(deep,rect(13.48,15.98,1.92),roof-.05,.22,'metal');
  for(const [base,top,w,d,cut,n] of [
    [.12,4.04,13.41,15.91,1.92,11],[3.84,8.16,10.14,11.69,1.68,9],
    [8,12.33,6.88,7.72,1.03,7],[12.12,15.51,3.26,3.73,.71,5]
  ]){
    const profile=rect(w,d,cut);
    slab(deep,profile,roof+base,top-base,'metal');
    halo(flint,k.grow(profile,.06),roof+top-.12,.39,.2);
    faces(w,d,({block},len)=>{
      const width=(len-2*cut)/n,height=top-base;
      for(let i=0;i<n;i++){
        const u=width*(i-(n-1)/2),y=roof+(base+top)/2;
        block(i%2?0x325f60:0x28494b,u,y,.028,width-.095,height-.28,.064,'glass',.17);
        block(bronze,u+width*.43,y,.082,.067,height-.24,.16,'metal');
        if(i>0&&i<n-1)block(opal,u,y,.078,width*.28,height-.48,.044,'light',.28+base*.034);
      }
    });
  }
  // Each fin is a folded metal plate with a deep shadow return, a lighter spine,
  // and an inset strip of warm glass. Cross sections follow the original facade grid.
  function blade(pos,sign,rings){
    const profile=([y,u,v,w,d])=>[
      [-.50,-1],[-.50,-.23],[-.33,0],[-.095,.042],[.10,.042],[.36,-.02],[.5,-.3],[.5,-1]
    ].map(([x,z])=>pos(sign*(u+x*w),roof+y,v+z*d));
    const tints=[flint,bronze,satin,opal,satin,nickel,flint,deep];
    const loops=rings.map(profile);
    for(let i=1;i<loops.length;i++){
      const a=loops[i-1],b=loops[i];
      for(let j=0;j<8;j++){
        const next=(j+1)%8;
        k.face(tints[j],[a[j],b[j],b[next],a[next]],j===3?'light':'metal',j===3?.69:0);
      }
    }
    k.face(deep,loops[0],'metal');k.face(satin,loops.at(-1),'metal');
  }
  faces(13.5,16,({pos},len)=>{
    const side=len>14,edge=len*.5-2.04,offset=side?0:1.25;
    for(const q of [-1,1]){
      // The two middle piers are the tallest. The shorter outer ends stop at
      // alternating levels so that sky shows between the three setbacks.
      blade(pos,q,[[-6.3,edge,.434,.45,.29],[.1,edge,.49,.78,.72],
        [4.18,edge,.48,.82,1.37],[5.74,edge-.27,-.92,.44,.21]]);
      blade(pos,q,[[-3.29,edge-.86,.443,.21,.24],[.08,edge-.86,.46,.46,.66],
        [4.15,edge-.86,.45,.49,1.17],[5.95,edge-1.25,-1.37-offset*.33,.38,.38]]);
      blade(pos,q,[[.18,2.94,-.16,.71,.49],[4.04,2.94,-.12,.77,1.94],
        [5.91,2.91,-1.19-offset*.34,.78,.88],[8.68,2.87,-1.23-offset*.34,.76,1.16],
        [10.32,2.19,-2.97-offset*.62,.34,.21]]);
      blade(pos,q,[[-3.36,1.57,.43,.22,.14],[.21,1.57,.47,.72,.64],
        [4.78,1.57,.46,.78,1.64],[6.69,1.57,-.91-offset*.32,.92,1.27],
        [9.13,1.57,-.91-offset*.32,.91,1.82],[11.12,1.57,-2.54-offset*.67,.92,1.24],
        [13.16,1.57,-2.55-offset*.67,.88,1.37],[14.68,1.04,-4.39-offset*.85,.34,.26]]);
      blade(pos,q,[[3.91,.62,-.71,.17,.27],[8.42,.62,-.94-offset*.32,.24,1.28],
        [11.56,.62,-2.66-offset*.67,.32,1.22],[13.11,.62,-2.68-offset*.67,.42,1.56],
        [15.04,.62,-4.55-offset*.89,.41,.56],[16.13,.51,-4.67-offset,.38,.54],
        [17.14,.42,-5.72-offset,.18,.13]]);
    }
    const onAxis=(x,h,d)=>pos(x,roof+h,d);
    for(const sign of [-1,1]){
      const seam=[[.19,.1],[4,.1],[5.77,-1.51-offset*.33],[8.11,-1.51-offset*.33],
        [10.12,-3.26-offset*.71],[12.43,-3.26-offset*.71],[14.52,-4.98-offset*.94],[15.6,-4.98-offset*.94]];
      const stroke=seam.map(([h,d])=>onAxis(sign*.71,h,d));
      for(let j=1;j<seam.length;j++){
        const pts=[j-1,j].map(i=>onAxis(0,...seam[i]));
        k.face(0x4c706e,[stroke[j-1],stroke[j],pts[1],pts[0]],'metal');
      }
      k.line(nickel,stroke,.132);
    }
  });
  // Chamfered stone buttresses tie the four shoulders into the existing corners.
  const levels=[[.04,13.5,16,1.92],[4.03,13.5,16,1.92],[5.77,10.14,11.69,1.68],
    [8.15,10.14,11.69,1.68],[9.87,6.88,7.72,1.03],[12.31,6.88,7.72,1.03],[14.08,3.26,3.73,.71]];
  for(const j of [1,3,5]){
    const [h,w,d,c]=levels[j],[y,u,v,t]=levels[j+1];
    band(0x435f5e,rect(w,d,c),rect(u,v,t),roof+h,roof+y);
  }
  for(let j=1;j<8;j+=2)for(const t of [.064,.5,.936]){
    const path=levels.map(([h,w,d,c])=>{
      const a=rect(w,d,c),[x,z]=k.mix(a[j],a[(j+1)%8],t);
      return [x,roof+h,z];
    });
    k.line(t===.5?nickel:satin,path,t===.5?.133:.195);
  }
  // A compact octagonal spire continues the lantern facets up to the navigation light.
  const shaft=[[15.39,2.72],[16.96,1.86],[18.18,.63],[20.61,.18]];
  const stem=w=>rect(w,w,w*.283);
  for(let j=1;j<shaft.length;j++){
    const [a,w]=shaft[j-1],[b,u]=shaft[j];
    band(j===1?deep:nickel,stem(w),stem(u),roof+a,roof+b);
  }
  for(let i=0;i<8;i++){
    const path=shaft.map(([h,w])=>{
      const [x,z]=stem(w)[i];return [x,roof+h,z];
    });
    k.line(i%2?opal:satin,path,i%2?.088:.125,.094,i%2?'light':'metal',.67);
  }
  drum(0xff5541,0,roof+20.61,0,.117,.35,.082,'light',8,1);
};
