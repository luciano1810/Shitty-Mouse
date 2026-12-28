// A five-storey sky court is carved through the west (street) front.
module.exports=function civic(k,s){
  const {rect,floors,entry,slab,box,halo,drum,garden}=k;
  const stone=0xd0c9b8,taupe=0x9e998e,dark=0x374d4e;
  const wall={glass:0x536968,frame:0x536463,spandrel:0x4e5c5b,sill:.18,lintel:.17,
    trim:0xb1ada0,edge:.11,pitch:1.85,bar:.051};
  const base=rect(21.7,18.6),body=rect(21.5,17.76,0,.44,0);
  floors(0,3,()=>base,{...wall,glass:0x385153});
  entry(21.7,18.6,taupe,dark,1);
  const deck=rect(24.28,20.42);
  const court=rect(12.7,17.76,0,4.84,0);
  for(const [start,end,shape] of [[3,14,body],[14,19,court],[19,25,body]]){
    floors(start,end,()=>shape,wall);
    for(let i=start+3;i<end;i+=3)slab(stone,k.grow(shape,.64),i*s.step-.12,.28);
  }
  for(const h of [9.6,44.8,60.8,80]){
    slab(stone,deck,h-.67,.67);
    halo(taupe,k.grow(deck,.045),h-.58,.27,.14);
  }
  k.plans[14].decks.push(deck);
  garden(-7.38,44.8,-6.58,6.2,1.5,4.7);garden(-9.57,44.8,2.7,1.24,7.63,4.46);
  halo(taupe,deck,45.86,.14,.096);
  for(const facing of [-1,1]){
    for(let j=0;j<=9;j++){
      const z=-9.42+j*2.094;
      const pier=(x,a,b,w,d)=>box(stone,x,(a+b)/2,z,w,b-a,d);
      if(j!==4&&j!==5)pier(facing*11.65,0,9.6,.74,.59);
      if(j===0||j===9||facing===1)pier(facing*11.58,9.6,80,1.08,.64);
      else{pier(-11.56,9.6,44.8,1.16,.53);pier(-11.56,60.8,80,1.16,.53);}
    }
    for(let j=1;j<11;j++){
      const x=-11.6+j*2.108;
      const pier=(a,b)=>box(stone,x,(a+b)/2,facing*9.39,.45,b-a,1.04);
      if(x>-.2)pier(9.6,80);
      else{pier(9.6,44.8);pier(60.8,80);}
    }
    box(stone,-11.52,52.8,facing*9.28,1.32,16,1.54);
    box(stone,-1.15,52.8,facing*9.28,1.04,16,1.54);
  }
  drum(0x586b68,0,80,0,8.56,.14,8.56,'stone',64);
  halo(0xdad9c9,k.oval(15.4,15.4,64),80.16,.17,.035);
  for(const x of [-1.53,1.53])box(0xe6e1d4,x,80.16,0,.54,.04,5.58);
  box(0xe6e1d4,0,80.16,0,3.06,.04,.54);
};
