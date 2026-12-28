// The two hotel wings have independent stair and lift shafts. Only F19 and F20 span the void.
module.exports=function gate(k,s){
  const {rect,slab,entry,beam,line,halo,floors,points,at,windows}=k;
  const {step}=s,pearl=0xe4e4da,shadow=0x516c7a,deck=0xa7bbbf;
  const panes={glass:0x3b7188,frame:0x3e6273,bar:.058,sill:.29,lintel:.13,
    trim:deck,spandrel:0x315468,edge:.14,lip:.14,pitch:1.43};
  const podium=rect(21.8,20.4,3.22),start=4*step;
  floors(0,4,()=>podium,{...panes,pitch:1.91,glass:0x2f5364});
  for(const y of [6.4,start]){
    const p=rect(23.66,22.1,3.54);
    slab(pearl,p,y-.39,.39);halo(shadow,p,y-.14,.29,.094);
  }
  entry(21.8,20.4,pearl,shadow,1);
  const inners=[];
  for(const side of [-1,1]){
    const last=side<0?s.floors:s.floors-3;
    const hi=last*step,ratio=y=>(y-start)/(hi-start);
    const outer=y=>10.58-2.94*ratio(y)**3;
    const inner=y=>2.12+1.98*Math.sin(ratio(y)*Math.PI)**2-1.31*ratio(y)**2;
    inners.push(inner);
    const length=y=>21-6.22*ratio(y)**2;
    const z=y=>side*(outer(y)+inner(y))/2;
    const outline=y=>rect(length(y),outer(y)-inner(y),.67,0,z(y));
    for(let i=4;i<last;i++){
      const link=i===18||i===19;
      const open=side===1?0:4;
      k.storey(i,outline,{...panes,glass:side<0?panes.glass:0x55869a,part:side<0?'north':'south',open:link?[open]:[]});
      if(link&&!k.live?.openings){
        for(const sign of [-1,1]){
          const end=y=>[[sign*5.5,side*inner(y)],[sign*(length(y)/2-.67),side*inner(y)]];
          windows(at(end(i*step),i*step),at(end((i+1)*step),(i+1)*step),panes);
        }
      }
    }
    slab(pearl,k.grow(outline(hi),.33),hi-.38,.42);
    const sail=y=>{
      const t=Math.min(1,(y-hi)/(side<0?13.2:9.3));
      return rect(length(hi)-t*4.55,(outer(hi)-inner(hi))*(1-t)**1.34+.22*t,.089,
        0,side*(inner(hi)+(outer(hi)-inner(hi))*.5*(1-t)**1.34+.12*t));
    };
    const top=hi+(side<0?13.2:9.3);
    for(let i=0;i<10;i++){
      const a=hi+(top-hi)*i/10,b=hi+(top-hi)*(i+1)/10;
      k.sides(i%2?0xb7c6c7:0xbacace,at(sail(a),a),at(sail(b),b),'metal');
    }
    slab(pearl,sail(top),top-.03,.18);
    for(const sign of [-1,1]){
      const rail=(y,t)=>[sign*(length(y)*.5-.145),y,side*(inner(y)+(outer(y)-inner(y))*t)];
      for(const t of [.053,.94]){
        const path=points(last-3,j=>rail(start+j*step,t));
        for(let j=1;j<=10;j++){
          const v=j/10;
          path.push([sign*((length(hi)-v*4.55)*.5-.145),hi+(top-hi)*v,
            side*(inner(hi)+t*((outer(hi)-inner(hi))*(1-v)**1.34+.22*v))]);
        }
        line(pearl,path,.63,.68);
        line(0xf7e4c2,path.map(([x,y,z])=>[x+sign*.342,y,z]),.069,.081,'light',.53);
      }
      const trace=points(last-3,i=>{
        const y=start+step*i;
        return [sign*(length(y)/2-.83),y,side*(outer(y)+.12)];
      });
      line(pearl,trace,.49,.46);
    }
    k.fins(outline,start,hi,deck,1.59,.078,.045,i=>i===(side===1?4:0),last-4);
  }
  const link=y=>rect(11,inners[0](y)+inners[1](y),0,0,(inners[1](y)-inners[0](y))/2);
  floors(18,20,link,{...panes,glass:0x274857,trim:pearl,part:'bridge',open:[0,2]});
  for(const y of [18*step,20*step])slab(pearl,k.grow(link(y),.24),y-.19,k.live?.shell?.185:.38);
  for(const sign of [-1,1]){
    const path=points(25,i=>[sign*5.54,18*step-.16-3.72*((i-12)/12)**2,(i-12)*.314]);
    line(pearl,path,.37,.48);
    for(const i of [3,6,18,21])beam(deck,path[i],[sign*5.54,18*step,path[i][2]],.16);
  }
};
