// Four offset office volumes, resting on two-sided planted loggias.
module.exports=function iron(k,s){
  const {rect,floors,entry,slab,halo,faces,garden}=k;
  const bronze=0x977962,dark=0x3d4143,slate=0x222d37;
  const panes={glass:0x414f58,frame:dark,spandrel:0x2e373d,pitch:1.41,bar:.065,sill:.31,lintel:.21,trim:dark,edge:.14};
  const base=rect(20.8,22.9);
  floors(0,2,()=>base,{...panes,pitch:2.42});
  entry(20.8,22.9,bronze,slate,1);
  for(const [lo,hi,x,z,w,d] of [[2,8,-1.55,.75,19.3,21.8],[9,14,1.7,-1,18.83,20.8],[15,21,-1.62,-1.38,19.5,20.72],[22,26,1.2,1.65,20,21.2]]){
    const p=rect(w,d,0,x,z),a=lo*s.step,b=hi*s.step;
    floors(lo,hi,()=>p,{...panes,glass:x<0?0x48545d:0x5a6263});
    for(const y of [a,b-.46]){
      slab(slate,k.grow(p,.49),y,.46);
      halo(bronze,k.grow(p,.51),y+.26,.12,.12);
    }
    faces(w,d,({block},len)=>{
      const n=Math.round(len/1.68);
      for(let i=0;i<=n;i++){
        const t=(i/n-.5)*len;
        block(i%3===0?bronze:0x7a685c,t,(a+b)*.5,.18,i%3===0?.205:.108,b-a-.39,.46,'metal');
      }
      for(let h=a+6.4;h<b-.64;h+=6.4)block(0x75675d,0,h,.16,len,.27,.37,'metal');
    },x,z);
    if(hi===s.floors)continue;
    const sub=rect(13.3,13.6);
    floors(hi,hi+1,()=>sub,{...panes,glass:0x233338,pitch:1.9});
    k.plans[hi].decks.push(p);
    const sx=x<0?-1:1,sz=z<0?-1:1;
    garden(x+sx*(w*.5-1.17),b,z,1.32,d*.74,2.68);
    garden(x,b,z+sz*(d*.5-1.18),w*.71,1.29,2.49);
    halo(bronze,p,b+.94,.078,.083);
    for(const side of [-1,1])for(const q of [-1,1]){
      k.box(slate,side*7.2,b+1.59,q*7.57,.32,3.2,.32);
    }
  }
  halo(bronze,rect(20.35,21.5,0,1.2,1.65),s.roof+.42,.43,.91);
};
