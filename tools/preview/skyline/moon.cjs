// Broad north-facing garden terraces descend to the coast road. Upper rooms shift east.
module.exports=function moon(k,s){
  const {rect,floors,entry,slab,grow,box,halo,garden}=k;
  const stone=0xcbb99f,wood=0x855e46,dark=0x4b4440;
  const wall={glass:0x536262,frame:wood,spandrel:dark,sill:.12,lintel:.28,bar:.094,pitch:1.77,
    trim:wood,edge:.17};
  const tiers=[[0,3,-10.45,10.45,-8.3],[3,6,-10.45,10.45,-5.08],[6,9,-7.12,10.45,-2.65],
    [9,12,-4.21,10.45,-.2],[12,14,-2.43,9.92,1.96]];
  const south=8.27;
  for(const [i,[lo,hi,l,r,n]] of tiers.entries()){
    const loop=rect(r-l,south-n,.28,(r+l)*.5,(south+n)*.5),height=hi*s.step;
    floors(lo,hi,()=>loop,{...wall,glass:i?wall.glass:0x3e5253});
    for(let f=lo+1;f<=hi;f++){
      const lip=grow(loop,f===hi?1.29:.74);
      slab(stone,lip,s.step*f-.42,.42);
      slab(wood,grow(lip,-.24),s.step*f-.53,.12);
      if(f<hi&&i>0)k.plans[f].decks.push(lip);
    }
    if(i>0){
      const count=Math.max(2,Math.round((r-l)/4.78));
      for(let j=0;j<=count;j++){
        const x=l+.21+(r-l-.42)*j/count;
        box(stone,x,(lo+hi)*1.6,n-.26,.36,(hi-lo)*3.2,.82);
        for(let h=1;h<6&&j<count;h++)box(wood,x+.13+h*.18,(hi+lo)*1.6,n-.47,.089,(hi-lo)*3.2,.29);
      }
      for(const sign of [-1,1])for(let j=1;j<=8;j++)
        box(wood,(sign<0?l:r)+sign*.29,(lo+hi)*1.6,south-j*.48,.32,(hi-lo)*3.2,.13);
    }
    if(hi===s.floors)break;
    const deck=grow(loop,1.26);
    k.plans[hi].decks.push(deck);
    halo(wood,deck,height+.9,.097,.1);
    for(const [x,z] of deck)box(wood,x,height+.45,z,.105,.9,.11);
    garden(r-3.56,height,n+.5,5.52,.93,2.75);
    if(i>0)garden(l+.54,height,4.92,.86,5.6,2.76);
    else{
      const water=rect(10.57,2.37,.29,-4.66,-7.39);
      slab(0x428d93,water,height,.21,'glass');
      halo(stone,grow(water,.19),height+.18,.23,.16);
    }
  }
  entry(20.9,16.6,stone,wood);
  for(const x of [-9.28,-6.8,-4.32,4.32,6.8,9.28])
    box(stone,x,4.64,-8.61,.56,9.28,.72);
  garden(6.44,s.roof,6.43,4.71,.87,2.32);
};
