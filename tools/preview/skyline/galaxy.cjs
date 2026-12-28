// Every floor rotates around a fixed circulation core. Floor 17 is recessed behind the veil.
module.exports=function galaxy(k,s){
  const {rect,oval,floors,entry,slab,grow,halo,fins}=k;
  const {roof}=s,alloy=0xafbdc4, navy=0x324555;
  const curtain={glass:0x526d86,frame:0x425768,spandrel:0x35495b,sill:.26,lintel:.1,
    trim:0x698091,pitch:2.3,edge:.085,bar:0};
  const pod=rect(21,22.8,4.95);
  floors(0,3,()=>pod,{...curtain,glass:0x3e596a,pitch:1.67,bar:.085});
  for(const y of [3.2,6.4,9.6])slab(alloy,grow(pod,.74),y-.21,.21);
  entry(21,22.8,alloy,navy,1);
  const start=9.6, shape=y=>{
    const t=(y-start)/(roof-start),f=1-.138*Math.sin(Math.PI*t);
    return oval(20.56*f,16.85*f,48,0,0,-.54+2.13*t,.65);
  };
  for(let i=3;i<s.floors;i++){
    const nook=i===16;
    const shell=y=>nook?grow(shape(y),-2.06):shape(y);
    k.storey(i,shell,{...curtain,glass:nook?0x243a4a:curtain.glass});
    if(nook){
      const y=i*s.step,loop=shape(y);
      slab(0x998674,loop,y-.31,.31);halo(alloy,loop,y+.91,.082,.088);
      s.levels[i].garden='环形花园';
      k.plans[i].decks.push(loop);
      for(let j=0;j<48;j+=4){
        const [x,z]=grow(loop,-1.04)[j];
        k.tree(x,y,z,2.38);
      }
    }
  }
  // A close-spaced, lightly twisted silvery second skin.
  fins(shape,start,roof,alloy,1.95,.135,.19,()=>true,24);
  fins(shape,start,roof,0xdee0d8,1.98,.252,.29,i=>i%12===0,24);
  const lip=(x,z)=>roof+2.83+.21*x-.084*z;
  const loop=shape(roof);
  k.windows(k.at(loop,roof),k.at(loop,lip),{...curtain,glass:0x2d4459,frame:alloy,bar:.115,lit:.07});
  halo(alloy,grow(loop,.23),lip,.59,.32);
  slab(navy,loop,roof-.21,.27);
};
