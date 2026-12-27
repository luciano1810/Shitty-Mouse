// 街道、门和交通核沿城市坐标定位。场线、观众席、顶棚沿中圈的轴线放样。
function jinghuStadium(kit){
  const {angle,world}=JinghuForm;
  const at=(u,y,v)=>{
    const [x,z]=world(u,v);
    return [x,y,z];
  };
  const local={
    T:kit.T,layer:kit.layer,parts:kit.parts,
    box:(c,u,y,v,w,h,d,a=0)=>kit.box(c,...at(u,y,v),w,h,d,a+angle),
    cyl:(c,u,y,v,r,h,n=12)=>kit.cyl(c,...at(u,y,v),r,h,r,n),
    mesh:(g,c,u=0,y=0,v=0,a=0)=>kit.mesh(g,c,...at(u,y,v),a+angle),
    rod:(c,a,b,r,n)=>kit.rod(c,at(...a),at(...b),r,n),
    sign:(s,u,y,v,w,h,a,bg,fg)=>kit.sign(s,...at(u,y,v),w,h,a+angle,bg,fg),
    part:(id,pivot,fn)=>kit.part(id,pivot&&at(...pivot),fn)
  };
  jinghuStreetFront(kit);
  jinghuStadiumWing(kit);
  jinghuStadiumBowl(local);
  jinghuStadiumBall(kit);
  jinghuStadiumHood(local);
}

// 折板和肋条按所在空间分块交给建筑合批器。折板双面可见，细肋共用截面，
// 不为每条拼缝建立单独的实体、封头或场景节点。
function jinghuPanels({T,mesh}){
  const groups=new Map();
  function group(c,[x,,z]){
    const u=16*Math.floor(x/16)+8,v=16*Math.floor(z/16)+8,key=c+'/'+u+'/'+v;
    if(!groups.has(key))groups.set(key,{c,u,v,xyz:[],indices:[]});
    return groups.get(key);
  }
  function quad(c,a,b,d,e,two=true){
    const {u,v,xyz,indices}=group(c,a),i=xyz.length/3;
    for(const [x,y,z] of [a,b,d,e])xyz.push(x-u,y,z-v);
    indices.push(i,i+1,i+2,i,i+2,i+3);
    if(two){
      for(const [x,y,z] of [a,e,d,b])xyz.push(x-u,y,z-v);
      indices.push(i+4,i+5,i+6,i+4,i+6,i+7);
    }
  }
  function rib(c,a,b,r){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz),s=Math.hypot(dx,dz);
    if(l<.0001)return;
    const ax=s?dz*r/s:r,az=s?-dx*r/s:0,bx=dy*az/l,by=(dz*ax-dx*az)/l,bz=-dy*ax/l;
    const {u,v,xyz,indices}=group(c,a),i=xyz.length/3;
    for(const [x,y,z] of [a,b]){
      xyz.push(x-u+ax,y,z-v+az,x-u+bx,y+by,z-v+bz,x-u-ax,y,z-v-az,x-u-bx,y-by,z-v-bz);
    }
    for(let j=0;j<4;j++){
      const p=i+j,q=i+(j+1)%4;
      indices.push(p,q,q+4,p,q+4,p+4);
    }
  }
  function flush(){
    for(const {u,v,xyz,indices,c} of groups.values()){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setIndex(indices);
      g.computeVertexNormals();
      mesh(g,c,u,0,v);
    }
    groups.clear();
  }
  return {quad,rib,flush};
}

function jinghuStreetFront({layer,box,part,sign}){
  const ink='143946',jade='205a5c',water='338687',glass='9edade',warm='e8dcc3',
    cream='f8eed6',gold='c88c46',white='fffaf2';
  const {lower,sidelights,hall,streetDoors,busDoor,squadDoor}=JinghuForm;
  // 沿桂园街退让的一段平直门框由门禁共用。活动扇交给通用建筑入口。
  function elevation(base,top){
    for(let i=0;i<lower.length;i++){
      const [x,z]=lower[i],[u,v]=lower[(i+1)%lower.length],len=Math.hypot(u-x,v-z);
      if(len<.01)continue;
      const m=Math.ceil(len/1.62),yaw=-Math.atan2(v-z,u-x),dx=(u-x)/len,dz=(v-z)/len;
      const panel=(c,y,off,w,h,d)=>box(c,(x+u)/2-dz*off,y,(z+v)/2+dx*off,w,h,d,yaw);
      const entry=base<1&&(x===607.35&&u===603.65||x===busDoor.x&&u===x||x===squadDoor.right&&u===squadDoor.left);
      if(!entry){
        panel(ink,base+.19,0,len+.01,.38,.25);
        panel(water,top-.67,.012,len,.39,.19);
        panel(gold,base+.92,-.096,len,.046,.06);
        for(let j=0;j<m;j++){
          const a=x+(u-x)*j/m,b=z+(v-z)*j/m,w=len/m;
          box((j+i)%4?'86a297':'95aaa0',a+dx*w*.5,base+(top-base-.48)*.5,b+dz*w*.5,
            w-.01,top-base-1.18,.085,yaw);
          box((i*2+j)%3===0?cream:warm,a,(base+top)/2,b,.121,top-base,.34,yaw+.16);
        }
      }
      panel(ink,top-.244,0,len+.018,.48,.34);
      panel(cream,top-.062,-.093,len+.013,.119,.33);
      panel(gold,top-.454,-.18,len+.01,.073,.071);
    }
  }
  layer('facade');
  elevation(.13,3.3);
  for(const [x,z,w,d] of sidelights){
    const jamb=w<.3;
    box(jamb?cream:glass,x,jamb?1.52:1.34,z,w,jamb?2.78:2.42,d);
    if(!jamb){
      box(ink,x,.197,z,w,.134,.15);
      box(gold,x,1.11,z,w,.049,.129);
    }
  }
  box(ink,605.5,2.673,456.02,3.63,.274,.22);
  box('ffda90',605.5,2.704,456.139,2.93,.036,.029);
  const {x:tx,z:tz,left,right}=squadDoor;
  for(const x of [left-.055,right+.055]){
    box(ink,x,1.43,tz,.185,2.62,.45);
    box(gold,x,1.35,tz+.227,.074,2.2,.047);
  }
  box(ink,tx,2.753,tz+.16,4.24,.62,.78);
  box(gold,tx,2.429,tz+.16,4.24,.044,.79);
  sign('球 员 入 口    /    赛 务',tx,2.755,tz+.557,3.99,.54,0,ink,white);
  for(const s of [-1,1]){
    box(s<0?'197cb5':'ee633e',tx+s*.67,.146,tz-.74,1.27,.011,1.49);
    box('ffda90',tx+s*.69,2.4,tz+.02,1.24,.018,.101);
  }
  const {x:gate,z0:start,z1:end}=busDoor,centre=(start+end)/2;
  for(const z of [start-.07,end+.07]){
    box(cream,gate,1.535,z,.356,2.81,.14);
    box(jade,gate,.343,z,.382,.42,.153);
  }
  box(ink,gate,2.751,centre,.47,.572,3.68);
  box(gold,gate,2.449,centre,.49,.04,3.7);
  box('ffda90',gate,2.42,centre,.15,.02,2.91);
  sign('镜湖足球场   ·   东门',gate+.245,2.751,centre,3.49,.502,Math.PI/2,ink,white);
  sign('东门出口   ↑   公交 12 路',gate-.245,2.751,centre,3.49,.502,-Math.PI/2,ink,white);
  part('trainingFacade',null,()=>{
    elevation(3.3,5.93);
    const a=-.1202;
    box(ink,605.55,4.58,456.805,10.66,1.16,.46,a);
    sign('镜 湖 足 球 场     /     南 门',605.52,4.6,457.06,10.36,1,a,ink,white);
    box(gold,605.55,4.005,456.81,10.68,.069,.51,a);
  });
  // 双侧临街、四个开口。站内扶梯及栏杆由轨道层维护。
  const [[x0,z0],[x1],[,z1]]=hall,mid=(z0+z1)/2,head=5.87;
  for(const z of [z0,z1]){
    box(glass,(x0+x1)/2,3,z,x1-x0,5.74,.092);
    box(ink,(x0+x1)/2,.35,z,x1-x0,.44,.242);
    for(let i=0;i<=6;i++)box(cream,x0+(x1-x0)*i/6,3,z,.11,5.74,.31);
    box(jade,(x0+x1)/2,5.69,z,x1-x0,.39,.28);
  }
  for(const x of [x0,x1]){
    const side=x===x0?-1:1;
    let a=z0;
    for(const [b,end] of [...streetDoors,[z1,z1]]){
      const n=Math.ceil((b-a)/1.25);
      box(glass,x,3,(a+b)/2,.094,5.74,b-a);
      box(ink,x,.35,(a+b)/2,.243,.44,b-a);
      for(let i=0;i<=n;i++)box(cream,x,3,a+.05+(b-a-.1)*i/n,.34,5.74,.1);
      if(end>b){
        const z=(b+end)/2;
        box(ink,x,3.87,z,.32,.82,3.22);
        box('95aaa0',x,5.05,z,.094,1.56,end-b);
        box('ffda90',x,3.441,z,.347,.047,2.95);
        sign(b===435?'球 场 东 厅':'B04   镜 湖 站',x+side*.18,3.87,z,3.14,.75,side*Math.PI/2,b===435?ink:'1f699a',white);
      }
      a=end;
    }
    box(ink,x,head-.144,mid,.32,.29,z1-z0);
    box(gold,x,head-.281,mid,.34,.09,z1-z0);
  }
}

// 从南厅跨过训练馆直达检票层。踏步随建筑常驻，层间换手时不会重复装配。
function jinghuEntryStairs({layer,box,rod},b){
  layer('southStairs');
  const ink='143946',jade='205a5c',gold='d4994a',sand='e3d7bb';
  const y=l=>b.floors[l].y+.012;
  for(const g of JinghuForm.expressFlights){
    const {rail:r,steps,run,lower,upper}=g,x=g.entry[0],base=y(lower),rise=y(upper)-base;
    const depth=run/steps,step=rise/steps;
    const at=(s,t,h)=>{
      const [x,z]=g.point(s,t);
      return [x,base+h+s/run*rise,z];
    };
    for(let i=0;i<steps;i++){
      const h=(i+1)*step,z=g.point(depth*(i+.5))[1];
      box(jade,x,base+h/2,z,r*2,h,depth);
      box(sand,x,base+h-.024,z,r*2+.024,.05,depth+.004);
      box(i%5?'c58c43':'ffda90',x,base+h+.006,z+depth/2-.032,r*2-.06,.011,.043);
    }
    for(const t of [-r+.095,r-.095]){
      for(const h of [.53,1.046])rod(h>.6?gold:ink,at(.02,t,h),at(run,t,h),.037,8);
      for(let i=0;i<steps;i+=3){
        const s=(i+.5)*depth;
        rod(ink,at(s,t,.06),at(s,t,1.03),.026,6);
        box('ffda90',...at(s,t,.25),.071,.048,.117);
      }
    }
    // 训练馆四面封栏，环廊面北的一端敞开。下方保留原层的通廊。
    for(let l=lower+1;l<=upper;l++){
      const [a,z0,c,z1]=g.cut(l),deck=y(l);
      const guard=(x,z,w,d)=>{
        box(jade,x,deck+.115,z,w,.23,d);
        box(ink,x,deck+.61,z,w,.044,d);
        box(gold,x,deck+1.064,z,w,.078,d);
        const n=Math.ceil(Math.max(w,d)/.83);
        for(let i=0;i<=n;i++){
          const k=i/n-.5;
          box(ink,x+k*(w-.085),deck+.612,z+k*(d-.085),.051,.91,.051);
        }
      };
      for(const u of [a,c])guard(u,(z0+z1)/2,.085,z1-z0);
      guard(x,z1,2*r-.085,.085);
      if(l!==upper)guard(x,z0,2*r-.085,.085);
    }
  }
}
