// 朝 -z 留入口，洗衣区靠一侧。绳下是通道，只有落地的架脚参与踩踏和阻挡。
function dryingCourt({w,d,box,item,round,pipe,near,far,accent}){
  const enamel=0xf4f2df,steel=0x426165,chrome=0xa9c4c2,tile=0x3b9794;
  const colors=[0xffc24a,0xf2ede0,0x398ac3,0xe6564d,0xa1d7c8,0x6559a2];
  const variant=(accent+Math.round(w*3+d*5))%colors.length;
  const sideOfWasher=variant%2?1:-1;
  const strip=1.65,front=-d/2+strip*.5;
  box(0,.058,0,w,.092,d,0xeacda0);
  box(0,.11,front,w-.18,.012,strip-.18,0xbc6646);
  box(0,.11,strip*.5,w-.18,.012,d-strip-.18,variant%2?tile:0x548d9b);
  if(near){
    item(null,0,0,w,d,.12);
    const cols=Math.round(w/.76),rows=Math.round(d/.76);
    for(let i=1;i<cols;i++)box((i/cols-.5)*w,.118,0,.016,.004,d-.18,0xb7c9b6);
    for(let i=1;i<rows;i++)box(0,.118,(i/rows-.5)*d,w-.18,.004,.016,0xb7c9b6);
  }

  // 后架搭被，跨双杆的被面从上方也能看见。前架错开半格，晾短衣和长裤。
  for(let row=0;row<2;row++){
    const z=row?-d*.047:d*.266,h=row?2.12:2.49;
    const span=w-(row?2.04:1.05),center=row?-.39*sideOfWasher:0;
    const n=row?5:4,pitch=span/n;
    for(const sign of [-1,1]){
      const x=center+sign*span*.5;
      box(x,h*.5+.06,z,.084,h-.12,.084,steel);
      if(far)continue;
      box(x,.211,z,.32,.19,.71,0x83918a);
      box(x,h-.04,z,.084,.083,row?.26:.96,steel);
      if(near){
        item(null,x,z,.32,.71,.306);
        item(null,x,z,.084,.084,h);
        for(const side of [-1,1])pipe(x,.27,z+side*.29,x,.79,z,.025,chrome);
      }
    }
    const v=row||far?z:z-.398;
    box(center,h,v,span+.12,.048,.048,chrome);
    if(!row&&!far)box(center,h,z+.398,span+.12,.048,.048,chrome);
    for(let i=0;i<n;i++){
      const x=center+(i+.5-n*.5)*pitch;
      const tint=colors[(variant+i+row*2)%colors.length];
      const stripe=tint===colors[1]?accent:enamel;
      const len=(row?.66:1.07)+.115*((i*3+variant)%4);
      const a=pitch*(row?.57:.87);
      if(far){
        box(x,h-len*.5,z,a,len,row?.158:.84,tint);
        continue;
      }
      if(!row){
        box(x,h+.034,z,a,.043,.85,tint);
        box(x,h-len*.5,v,a,len+.046,.046,tint);
        box(x,h-len*.25,z+.4,a,len*.5+.045,.043,tint);
        box(x,h-len+.144,v-.025,a,.103,.012,stripe);
        for(const side of [-1,1]){
          const u=x+side*a*.354;
          box(u,h+.059,z,.098,.01,.85,stripe);
          if(near)box(u,h-len*.5,v-.026,.098,len+.054,.009,stripe);
        }
      }else{
        // 半幅一折，衣摆朝同一侧扬起。上身有袖口，裤腿之间留缝。
        const pants=(i+variant)%3===1;
        const lift=pants?.22:len*.52,angle=.13+.06*(i%3);
        box(x,h-lift*.5,v,a,lift+.048,.052,tint);
        for(const side of [-1,1]){
          const width=a*(pants?.39:.51),dx=side*a*(pants?.293:.247);
          const dz=-Math.abs(dx)*Math.tan(angle);
          box(x+dx,h-(len+lift)*.5,v+dz,width,len-lift+.032,.044,tint,side*angle);
          if(!pants)box(x+side*a*.592,h-.156,v,a*.24,.22,.053,tint);
        }
        if(!pants)box(x,h-.043,v-.032,a*.33,.091,.025,stripe);
      }
      if(near)for(const side of [-1,1])
        box(x+side*a*.401,h+.021,v-.024,.039,.16,.076,0xf7ac4c,side*.16);
    }
  }

  const washer=sideOfWasher*(w*.5-.791),sink=washer-sideOfWasher*1.147,basket=-sideOfWasher*(w*.5-1.01);
  box(washer,.673,front,1.046,1.116,.973,enamel);
  box(sink,.56,front,1.18,.89,.902,tile);
  if(far){
    box(basket,.471,front,1,.71,.78,0xeaa23a);
    return;
  }
  // 滚筒朝庭院。洗衣池留出凹槽和水面，篮子里搭两条叠好的毛巾。
  pipe(washer,.598,front+.48,washer,.598,front+.55,.372,steel);
  pipe(washer,.598,front+.548,washer,.598,front+.569,.286,0x183b50);
  box(washer,1.092,front+.49,.922,.151,.034,chrome);
  box(washer-.23,1.092,front+.513,.337,.093,.022,0x183b50);
  box(sink,1.012,front,1.02,.02,.722,0x80c9c4);
  for(const side of [-1,1]){
    box(sink+side*.542,1.063,front,.095,.141,.902,enamel);
    box(sink,1.063,front+side*.403,1,.141,.096,enamel);
  }
  pipe(sink,1.126,front-.397,sink,1.454,front-.397,.038,chrome);
  pipe(sink,1.454,front-.397,sink,1.454,front-.119,.038,chrome);
  pipe(sink,1.454,front-.119,sink,1.36,front-.119,.038,chrome);
  round(basket,.118,front,.373,.514,.637,0xce7830,12);
  round(basket,.73,front,.552,.552,.089,0xffbd58,12);
  round(basket,.816,front,.474,.474,.012,0x78432c,12);
  box(basket,.836,front,.744,.104,.477,enamel,.136);
  box(basket-.04,.929,front,.612,.097,.432,accent,-.1);
  if(near){
    item(null,washer,front+.04,1.046,1.056,1.231);
    item(null,sink,front,1.18,.902,1.134);
    item(null,basket,front,1.032,1.032,.978);
    for(let j=0;j<12;j++){
      const x=Math.cos(j*Math.PI/6),z=Math.sin(j*Math.PI/6);
      pipe(basket+x*.374,.138,front+z*.374,basket+x*.517,.748,front+z*.517,.022,0xffc360);
    }
    pipe(washer+.306,1.09,front+.506,washer+.306,1.09,front+.555,.065,steel);
    for(const sign of [-1,1])round(sink+sign*.193,1.124,front-.39,.046,.062,.091,sign<0?0xd34e39:0x4386ae);
  }
}
