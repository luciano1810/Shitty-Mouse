// Details at pedestrian height. Reuse the floor plan for the external doors onto public decks.
module.exports=function street(k,s,layout){
  const {box,beam,wall,tree}=k;
  const metal=0x596362,silver=0xb0b3a9;
  const {dir,w,d}=s,ns='NS'.includes(dir);
  const ax=ns?0:dir==='E'?w/2:-w/2,az=ns?dir==='S'?d/2:-d/2:0;
  const {pos,block}=wall(ax,az,dir);
  const length=(ns?w:d)/2;
  const bronze=['bay','moon','iron','exchange'].includes(s.key);
  const trim=bronze?0xac8764:silver;
  for(const q of [-1,1]){
    // Paired planters, outside of the central entrance opening.
    const u=q*(length-2.89);
    block(metal,u,.17,-.67,3.34,.34,.86);
    block(0x557153,u,.39,-.67,3.28,.17,.77,'leaf');
    for(const off of [-.98,.1,1.21]){
      const [x,,z]=pos(u+off,0,-.68);
      tree(x,.43,z,off===.1?1.98:1.03);
    }
    for(const v of [5.1,5.6]){
      block(trim,q*v,2.92,-1.17,.095,5.84,.17,'metal');
      block(metal,q*v,.263,-.61,.086,.526,.11,'metal');
    }
  }
  const base=k.plans[0].parts[0].loop;
  for(const [i,[x,z]] of base.entries()){
    const [u,v]=base[(i+1)%base.length],len=Math.hypot(x-u,z-v);
    const dx=(v-z)/len,dz=(x-u)/len;
    if(len<3)continue;
    const count=Math.round(len/1.62);
    for(let j=0;j<count;j++){
      const t=j/count,a=x*(1-t)+u*t+.091*dx,b=z*(1-t)+v*t+.091*dz;
      if(Math.abs(ns?a:b)<4.54&&((ns?b:a)*(ns?az:ax)>0))continue;
      box(trim,a,3.15,b,.103,6.3,.103,'metal');
    }
  }
  for(const [level,storey] of k.plans.entries()){
    if(!storey.decks.length||!['iron','galaxy','civic','marine'].includes(s.key))continue;
    if(k.live)continue;
    const data=layout(s,level,storey);
    for(const {x,z,c,s:sn,w} of data.portals){
      const pt=(u,y,t)=>[x+u*c+t*sn,s.levels[level].y+y,z+u*sn-t*c];
      k.face(0x2e4548,[pt(-w/2,0,.09),pt(-w/2,2.65,.09),pt(w/2,2.65,.09),pt(w/2,0,.09)],'glass',.58);
      for(const u of [-w/2,0,w/2])beam(trim,pt(u,0,.112),pt(u,2.65,.112),.079);
      beam(trim,pt(-w/2,2.65,.112),pt(w/2,2.65,.112),.098);
      for(const sign of [-1,1])beam(silver,pt(sign*.09,.89,.18),pt(sign*.09,1.52,.18),.039);
    }
  }
};
