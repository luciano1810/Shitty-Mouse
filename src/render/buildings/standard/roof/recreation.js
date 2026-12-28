// 小型半场按可用宽度收放，篮架与围网保留实际高度。远景也画出色块、罚球区和弧线。
function practiceCourt({w,d,box,pipe,item,near,far,seed}){
  const white=0xfff7d6,steel=0x233941;
  const [ground,paint]=seed&32?[0x297774,0xc45939]:[0x2e638c,0xe19c42];
  const end=d/2-.57,base=end-.91,arc=end-d*.5,r=w*.148;
  const stripe=(x,v,width,depth,a=0)=>box(x,.115,v,width,.009,depth,white,a);
  box(0,.057,0,w,.088,d,ground);
  item(null,0,0,w,d,.118);
  box(0,.104,(end+arc)/2,2*r,.009,end-arc,paint);
  for(const k of [-1,1]){
    stripe(0,k*end,w-.827,.097);
    stripe(k*(w/2-.414),0,.098,2*end);
    stripe(k*r,(end+arc)/2,.086,end-arc);
    if(!far)for(let i=0;i<4;i++)stripe(k*(r+.113),end-(i+1)*.891,.218,.074);
  }
  stripe(0,arc,2*r,.09);
  function curve(v,radius,from,to,n){
    const step=(to-from)/n,length=2*radius*Math.sin(step*.5);
    for(let i=0;i<n;i++){
      const a=from+(i+.5)*step;
      stripe(Math.sin(a)*radius,v-Math.cos(a)*radius,length+.025,far?.144:.096,-a);
    }
  }
  curve(arc,r,-Math.PI/2,Math.PI/2,far?6:14);
  const outer=Math.min(w*.441,d*.699);
  curve(base,outer,-Math.PI/2,Math.PI/2,far?10:24);
  for(const s of [-1,1])stripe(s*outer,(base+end)/2,.1,end-base);
  // 端线外的钢柱与防撞护套，篮板悬臂朝向场内。
  const pole=end+.264;
  box(0,1.79,pole,.18,3.45,.182,steel);
  box(0,.847,pole,.391,1.49,.391,paint);
  item(null,0,pole,.391,.391,3.51);
  box(0,3.394,(pole+base)/2,.176,.165,pole-base,steel);
  box(0,3.464,base,1.83,1.09,.073,0xd4e5da);
  for(let i=-3;i<=3;i++){
    const x=i*(w-.34)/6;
    box(x,1.86,d/2-.068,.078,3.57,.078,steel);
    item(null,x,d/2-.068,.078,.078,3.65);
  }
  for(const y of [.751,3.62])box(0,y,d/2-.068,w-.27,.072,.075,steel);
  if(far)return;
  for(const s of [-1,1]){
    box(s*.33,3.343,base-.047,.052,.485,.021,paint);
    box(0,3.343+s*.218,base-.047,.665,.052,.021,paint);
    pipe(0,2.85,pole,s*.476,3.351,base,.045,steel);
  }
  const ring=a=>[Math.cos(a)*.252,3.116,base-.297+Math.sin(a)*.252];
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    pipe(...ring(a),...ring(a+Math.PI/6),.027,0xf45321);
    if(near)pipe(...ring(a),.147*Math.cos(a+.4),2.76,base-.297+.147*Math.sin(a+.4),.009,white);
  }
  if(near){
    for(let i=1;i<14;i++)box(0,.717+i*.206,d/2-.074,w-.29,.012,.013,steel);
    const n=Math.ceil(w/.228);
    for(let i=1;i<n;i++)box((i/n-.5)*(w-.34),2.16,d/2-.074,.012,2.89,.013,steel);
  }
}

// 整跨双坡温室，深色勒脚、海绿色玻璃与浅色铝框。两坡和山墙都封到同一条屋脊。
function roofConservatory({w,d,box,pipe,item,face,near,far}){
  const frame=0xd0d9c9,steel=0x345854,eave=1.863,rise=1.24;
  const half=d*.49,span=w*.49,top=eave+rise;
  const bays=Math.max(5,Math.round(w/1.36)),step=span*2/bays;
  box(0,.246,0,w,.467,d,steel);
  box(0,1.15,0,2*span,1.414,2*half,0x32777b);
  box(0,eave,0,w,.084,d,frame);
  if(far){
    box(0,eave+.39,0,span*2,.78,half*1.48,0x589daa);
    box(0,top-.196,0,span*2,.392,half*.67,0x91bdbe);
  }else{
    for(const side of [-1,1]){
      const z=side*half;
      for(let i=0;i<bays;i++){
        const x=-span+i*step;
        const points=[[x,top,0],[x,eave,z],[x+step,eave,z],[x+step,top,0]];
        if(side<0)points.reverse();
        face(points,i%2?0x489497:0x6daeb1,0,half,side*rise);
      }
      for(let i=0;i<=bays;i++){
        const x=-span+i*step;
        pipe(x,top,0,x,eave,z,.055,frame);
        box(x,1.14,z,.076,1.55,.084,frame);
      }
      const x=span*side;
      const gable=[[x,eave,-half],[x,top,0],[x,eave,half]];
      if(side<0)gable.reverse();
      face(gable,0x448782,side,0,0);
      box(x,2.468,0,.084,rise,.071,frame);
      box(x*1.001,1.005,0,.083,1.997,1.296,steel);
      for(const k of [-1,1])box(x+side*.057,1.135,k*.301,.048,1.431,.535,0x8ab4ad);
      if(near){
        for(const t of [.333,.667])
          box(0,top-rise*t,z*t,2*span,.055,.059,frame);
        box(0,1.043,z,2*span,.05,.072,frame);
        box(x+side*.118,1.006,0,.073,.198,.046,0xe5b051);
      }
    }
  }
  box(0,top,0,w,.113,.162,frame);
  // 在两侧按坡度逐条登记落脚高度。由顶面向檐口下行时没有悬空平台。
  if(near)for(let i=0;i<12;i++)item(null,0,0,w,d*(1-i/12),top-rise*i/12);
}
