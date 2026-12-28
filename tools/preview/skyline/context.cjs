// Surrounding buildings are deliberately neutral. Geometry stays in game coordinates.
module.exports=function neighbourhood(T,kit,data){
  const {face,box,drum,slab,oval,rect,tree}=kit;
  const plaster=0xe4e0d6, asphalt=0x9aa9aa,sea=0x87bdc7;
  function shape(loop,y,color){
    const poly=loop.map(([x,z])=>new T.Vector2(x,z));
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(poly,[])){
      face(color,[a,c,b].map(i=>[loop[i][0],y,loop[i][1]]));
    }
  }
  box(sea,960,-1.7,512,6400,2,6400);
  for(const land of data.land)shape(land,0,0xd3cfc1);
  for(const lake of data.water)shape(lake,.032,sea);
  // Common perpendicular bisectors join adjacent strips without gaps at road bends.
  function road([width,path],type){
    const deck=type!==0, rail=type===2,r=rail?2.28:width/2;
    const pts=path.filter((q,i)=>!i||Math.hypot(q[0]-path[i-1][0],q[1]-path[i-1][1])>.001);
    const sections=pts.map(([x,z,y],i)=>{
      const a=pts[Math.max(0,i-1)],b=pts[Math.min(i+1,pts.length-1)];
      const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
      return (t,h)=>[x+t*dz/l,(y||0)+h,z-t*dx/l];
    });
    let span=0;
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i];
      if(rail&&Math.min(pts[i-1][2],pts[i][2])<.1)continue;
      const strip=(c,r1,r2,y,u=y)=>face(c,[a(r1,y),b(r1,y),b(r2,u),a(r2,u)]);
      const y=deck?.1:.063;
      strip(rail?0x6a817f:asphalt,-r,r,y);
      for(const side of [-1,1]){
        if(deck){
          strip(plaster,side*r,side*r,y-.67,y+.12);
          strip(rail?0xd3d7d4:0xeee9d9,side*(r-.23),side*r,y+.12);
        }else strip(0xebe6d6,side*r,side*(r+1.06),.051);
      }
      if(!rail&&width>=4.2)strip(0xe6d9b4,-.055,.055,y+.027);
      if(rail)for(const side of [-1,1])strip(0xbad7cc,side*1.51,side*1.1,y+.035);
      if(!deck)continue;
      span+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
      const [x,height,z]=a(0,0);
      if(height>1.5&&span>=20){box(0xa7b1b1,x,height/2,z,.96,height,1.26);span=0;}
    }
  }
  data.streets.forEach(p=>road(p,0));
  data.decks.forEach(p=>road(p,1));
  data.rail.forEach(p=>road(p,2));
  for(const [x,z,w,d] of data.green){
    slab(0xa5b899,rect(w,d,0,x,z),.01,.035);
    if(w>3&&d>3)tree(x,.045,z,2.8+kit.random()*2);
  }
  const spans=[];
  for(const [x,z,w,d,h,outline] of data.plots){
    const start=kit.batches.stone.i.length;
    if(outline==='tv'){
      drum(plaster,x,0,z,9.88,17,9.24);
      drum(plaster,x,17,z,9.24,47,4.5);
      drum(plaster,x,64,z,4.5,54,4.5);
      drum(plaster,x,118,z,4.5,19,9.22);
      drum(0x9eb9bc,x,137,z,9.22,9,7.8);
      for(const y of [137,141.5,146])drum(plaster,x,y,z,9.4,.57);
      drum(plaster,x,146,z,4.8,h-146,.23);
    }else if(outline){
      shape(outline,h,plaster);
      kit.sides(plaster,kit.at(outline,0),kit.at(outline,h),'stone');
    }else{
      box(plaster,x,h/2,z,w,h,d);
      box(0xc3c6bf,x,h+.012,z,w*.93,.02,d*.93);
      if(h>19)box(plaster,x,h+.53,z,w*.41,1.02,d*.32);
    }
    spans.push({x,z,w,d,h,start,end:kit.batches.stone.i.length});
  }
  return {batches:kit.batches,spans};
};
