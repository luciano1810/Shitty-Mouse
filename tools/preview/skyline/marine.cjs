// The west entrance faces 白帆环岛路. The nearest waterfront lies south-southeast.
// The long side blades turn towards the back as the south-facing bays open up.
module.exports=function marine(k,s){
  const {slab,halo,at,grow,entry,floors,points,beam,line,box}=k;
  const {step,roof}=s,base=2*step,pi=Math.PI;
  const pearl=0xe4e5df,titanium=0xb0c0c5,teal=0x254655,bronze=0xa98864,ink=0x172f3a;
  const wall={glass:[0x356879,0x386b7c,0x366273],spandrel:teal,frame:0x315463,
    pitch:1.83,bar:.052,sill:.28,lintel:.11,trim:0x829da6,edge:.104,lip:.12,lit:.32};
  // A straight wall at the original door, continuous radii at all four corners.
  const lobby=[];
  for(const [x,z,a] of [[5.48,-5.48,-.5],[5.48,5.48,0],[-5.48,5.48,.5],[-5.48,-5.48,1]])
    for(let i=0;i<=8;i++)lobby.push([x+4.61*Math.cos(pi*(a+i/16)),z+4.61*Math.sin(pi*(a+i/16))]);
  floors(0,2,()=>lobby,{...wall,glass:0x24495c,frame:bronze,pitch:1.46,edge:.08});
  entry(20.18,20.18,pearl,teal,1);
  for(let i=0;i<lobby.length;i+=2){
    const [x,z]=grow(lobby,.16)[i];
    box(titanium,x,base/2,z,.165,base,.165,'metal');
  }
  slab(teal,grow(lobby,.55),base-.59,.35,'metal');
  slab(pearl,grow(lobby,.81),base-.24,.24,'metal');

  const pow=(x,p)=>Math.sign(x)*Math.abs(x)**p;
  const fraction=y=>Math.min(1,Math.max(0,(y-base)/(roof-base)));
  // u=0 on the water side. u=1 on the land side. Two mirrored half arcs meet at their tangents.
  function point(q,u,y,extra=0,recess=0){
    const t=fraction(y),a=pi*u;
    const co=pow(Math.cos(a),.83),si=pow(Math.sin(a),.84);
    const w=9.86-.48*t-1.36*t**3,h=10.19-1.02*t-2.61*t**3;
    const x=.73*t+.53*co+q*(w*(1-.112*co)+extra)*si;
    const z=1.01*Math.sin(pi*t)+1.94*t**3+(h+extra)*co-recess*Math.max(0,co)**1.43;
    return [x,z];
  }
  const shape=(y,extra=0,recess=0)=>points(56,i=>point(i<28?-1:1,i<28?i/28:2-i/28,y,extra,recess));
  const isGarden=f=>f===4||f===10||f===16;
  for(let f=2;f<s.floors;f++){
    const y=f*step,terrace=isGarden(f);
    k.storey(f,h=>shape(h,0,terrace?3.04:0),{...wall,glass:terrace?0x204553:wall.glass});
    if(!terrace)continue;
    const loop=shape(y,.52);
    k.plans[f].decks.push(loop);
    slab(bronze,loop,y-.31,.31,'metal');
    halo(pearl,grow(loop,.04),y-.14,.47,.31);
    // The edge stops where the garden runs back into the glazed office facade.
    const balustrade=points(29,i=>point(i<14?-1:1,Math.abs(i-14)/28,y,.43));
    line(titanium,at(balustrade,y+.99),.059);
    for(const [i,[x,z]] of balustrade.entries())if(i%2===0)box(titanium,x,y+.49,z,.054,.99,.054);
    const gardens=[];
    for(const q of [-1,1])for(const u of [.116,.177,.244,.302]){
      const [x,z]=point(q,u,y,-.51,.40);
      const h=(u<.21?2.26:1.52)*(q<0?.96:1.02);
      gardens.push([x,z,h]);k.drum(0x788b7c,x,y,z,.436,.34,.51,'stone',9);k.tree(x,y+.34,z,h);
    }
    k.plans[f].gardens=gardens;
  }

  // The floor edges turn into short sunshades on the convex, seaward glass.
  for(let f=3;f<=s.floors;f++){
    const y=f*step;
    const rim=points(56,i=>{
      const u=i<28?i/28:2-i/28;
      return point(i<28?-1:1,u,y,.09+.48*Math.max(0,Math.cos(pi*u))**1.4);
    });
    if(!isGarden(f))halo(f===s.floors?pearl:titanium,rim,y-.085,.59,.137);
  }
  // A high, hollow scoop over the observation floor. The north lip stands proud,
  // the south rim runs down almost to the slab, above the glass lookout.
  const crest=(x,z)=>roof+.72+6.93*Math.pow(Math.max(0,(8.57-z)/13.28),1.84);
  const crown=shape(roof,.09);
  k.windows(at(crown,roof),at(crown,crest),{...wall,glass:0x284e5a,bar:.086,frame:0x6d8790,lit:.05});
  const rim=shape(roof,.56);
  halo(pearl,rim,crest,.94,.5);
  halo(0xffe6b8,grow(rim,-.035),(x,z)=>crest(x,z)-.31,.24,.079,'light',.56);
  const skylight=grow(crown,-.67);
  k.sides(teal,at(crown,crest),at(skylight,(x,z)=>crest(x,z)-.07),'metal');
  // Ruled canopy with transverse glazing bars and closed pointed ends.
  const roofPoint=(p,h=0)=>[p[0],crest(...p)+h,p[1]];
  for(const [a,b,c] of [[0,1,55],[28,29,27]])k.face(0x355d69,[a,b,c].map(j=>roofPoint(skylight[j],-.07)),'metal');
  for(let i=1;i<28;i++){
    const a=skylight[i],b=skylight[56-i];
    const A=roofPoint(a,-.07),B=roofPoint(b,-.07);
    beam(titanium,A,B,.091);
    if(i<27){
      k.face(0x355d69,[A,B,roofPoint(skylight[55-i],-.07),roofPoint(skylight[i+1],-.07)],'metal');
    }
  }
  const sweep=t=>.275+.544*(1-(1-t)**1.64)-.053*Math.sin(pi*t*1.42);
  for(const q of [-1,1]){
    // A pair of tapering, folded faces is visually continuous from the entrance to the roof.
    function skin(u0,u1,d0,d1,c,material,lit=0){
      const spine=(t,u,extra)=>{
        const y=base+(roof-base)*Math.min(1,t);
        const p=point(q,sweep(Math.min(1,t))+u,y,extra);
        return [p[0],y+Math.max(0,t-1)*4*(crest(...p)-roof),p[1]];
      };
      const section=t=>{
        const span=.78+.47*Math.sin(Math.PI*Math.min(1,t));
        return [spine(t,u0*span,d0),spine(t,u1*span,d1)];
      };
      let prev=section(0);
      for(let j=1;j<=60;j++){
        const next=section(j/48);
        k.face(c,[prev[0],next[0],next[1],prev[1]],material,lit);
        prev=next;
      }
    }
    skin(-.046,-.046,-.13,.53,teal,'metal');
    skin(-.046,-.036,.53,.84,titanium,'metal');
    skin(-.036,.017,.84,.79,pearl,'stone');
    skin(.017,.048,.79,.16,titanium,'metal');
    skin(.048,.048,.16,-.11,teal,'metal');
    skin(-.046,-.045,.24,.44,0xffdda1,'light',.56);
    skin(.009,.013,.816,.81,0xb1ac99,'metal');
    // Slim vertical brises-soleil on the landward face follow the same changing profile.
    for(let i=0;i<14;i++){
      const path=points(37,j=>{
        const t=j/36,y=base+(roof-base)*t;
        const u=sweep(t)+.077+(1-sweep(t)-.077)*i/14;
        const [x,z]=point(q,u,y,.15);
        return [x,y,z];
      });
      const [x,,z]=path.at(-1);
      path.push([x,crest(x,z),z]);
      line(i%3===0?titanium:0x708b94,path,i%3===0?.135:.087);
    }
  }
};
