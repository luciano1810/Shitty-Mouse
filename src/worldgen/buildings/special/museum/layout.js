// 美术原点为馆心，碰撞、物品和寻路统一登记世界坐标。精细接触不依赖一米格。
function museumLayout(p,b,rec){
  const {cx,cz,button,voidRing,heights,contains,stalls,islands}=MuseumPlan;
  const {level:l,x0,y0}=p,sides=[-1,1];
  Object.assign(p,{museum:true,liveInterior:true,programLabel:rec.theme,directoryLabels:b.floors.map(f=>f.label),
    ceilY:p.floorY+rec.height,surfaceY:0,hours:rec.hours,kit:rec.theme,shopDevices:[],activities:[],
    fittings:[],reservedContacts:[],lanes:new Uint8Array(p.w*p.h),_featureRooms:[]});
  RoomLayout.openRoom(p,b);
  if(!l){
    Object.assign(p.entrance,{insideX:638-x0,insideY:571-y0});
    p.exit=RoomLayout.roomPoint(p,638-x0,571-y0,{side:'N'});
    p.sideExit=RoomLayout.roomPoint(p,639-x0,582-y0,{side:'S'});
  }
  if(l===1)p.stageCenter={x:cx+button[0],z:cz+button[1]};
  // gx / gy 是地图的保留格，井口、踏步和出入口则使用图纸的精确边缘。
  const west=b.serviceCore.stairs;
  p.arrivalStairs={...west,name:'西梯'};
  RoomLayout.fitRoom(p,'stairs',west.gx,west.gy,west.w,west.h,{core:true});
  for(const stair of [p.stairs,p.arrivalStairs]){
    const side=stair===p.stairs?1:-1;
    const rise=i=>heights[i+1]-heights[i];
    Object.assign(stair,{side,origin:cx,axis:cz+.5,first:0,last:3,front:side>0?'W':'E',
      rise:rise(Math.min(2,l)),downRise:rise(Math.max(0,l-1)),headroom:l===3?rec.height:null,
      landingX:cx+side*11.61,landingZ:cz+.5});
  }
  Object.assign(p.elevator,{x:cx-10.29,y:cz+1.48,wx:(cx-10.29)*TILE,wz:(cz+1.48)*TILE,front:'N',doorHalf:.849,
    shaftWidth:2.10,shaftDepth:2.26,landingX:cx-10.29,landingZ:cz-.48});
  function zone(label,x,z,w,h){
    p._featureRooms.push({feature:true,kind:'hall',label,x:cx+x-x0,y:cz+z-y0,w,h});
  }
  function fit(type,x,z,w,d,h,yaw=0,low=0,round=false){
    p.fittings.push({type,x:cx+x,z:cz+z,w,d,h,low,yaw,round});
  }
  function disc(type,x,z,r,h,low=0){fit(type,x,z,2*r,2*r,h,0,low,true);}
  function ellipse(x,z,a,d,h,n=15){
    for(let j=0;j<n;j++){
      const u=(2*j+1)/n-1;
      fit('plinth',x+u*a,z,2*a/n+.005,2*d*Math.sqrt(1-u*u),h);
    }
  }
  function fixture(name,kind,x,z,parts,extra={}){
    const start=p.fittings.length,slot=p.objs.length;
    const X=cx+x,Z=cz+z;
    parts();
    const o=RoomLayout.furnishingRecord(p,kind,Math.floor(X)-x0,Math.floor(Z)-y0,1,1,true,
      {fixture:true,bypassTile:true,fixtureName:name,centerX:X,centerZ:Z,occupiedCells:[],...extra});
    p.objs.push(o);
    for(let j=start;j<p.fittings.length;j++)p.fittings[j].slot=slot;
    return slot;
  }
  function seat(name,kind,x,z,ang,parts,tableSlot){
    fixture(name,kind,x,z,parts,{ang,seat:l+':'+name,tableSlot});
  }
  function table(x,z,r){
    const key='table'+x;
    const tableSlot=fixture(key,'table',x,z,()=>disc('table',x,z,r,.814));
    for(const s of sides){
      const u=z+s*(r+.28);
      seat(key+':'+s,'chair',x,u,-s*Math.PI/2,()=>{
        disc('chair',x,u,.312,.526);
        fit('back',x,u+s*.282,.51,.06,.931,0,.465);
      },tableSlot);
    }
  }
  function display(x,z,w){
    fixture('case'+x,'displayCase',x,z,()=>fit('glass',x,z,w+.06,1.19,2.065));
  }
  // 把互动挂到图稿中的实物，避免靠近时在原家具前再生成一套通用展柜和柜台。
  function device(theme,x,z,fixtureName,name,label){
    const u=cx+x-x0,v=cz+z-y0;
    p.activities.push({type:'activity',theme,x:Math.floor(u),y:Math.floor(v),cx:u,cy:v,w:1,rot:0,
      fixtureName,caption:name?{name,label}:null});
  }
  for(const x of [-18.21,-8.22,8.45,18.18])for(const z of [-3.9,2.42]){
    if((l===2||l===1)&&Math.abs(x)<9&&z<0)continue;
    disc('pillar',x,z,.206,rec.height);
  }
  if(!l){
    zone('海湾大厅',-5,-4,10,9);
    for(const [x,z] of [[-5.73,-1.66],[5.41,-1.55]]){
      fixture('desk'+x,'reception',x,z,()=>{
        ellipse(x,z,2.54,.764,1.054);
        for(const s of sides)fit('monitor',x+s*1.21,z,.72,.09,1.748,0,1.054);
      });
    }
    for(const [x,z] of [[-6.71,4.28],[5.36,3.08]])
      fixture('pot'+x,'plantbig',x,z,()=>ellipse(x,z,2.03,1.14,.498));
    const offers={flowers:['wrap','扒散花束'],market:['bag','咬穿零食袋'],pizza:['bake','偷叼披萨'],
      music:['vinyl','扒飞唱片'],food:['noodles','掀翻火锅碗']};
    for(const [x,z,w,label,,kind] of stalls){
      zone(label,x-w/2,z-2.1,w,2.1);
      device(offers[kind][0],x,z-1.93,kind,label,offers[kind][1]);
      fixture(kind,'counter',x,z-1.55,()=>{
        fit('shelf',x,z-.2,w,.58,3.16);
        fit('counter',x,z-1.55,w-.16,.724,1.107);
        if(kind==='flowers')fit('bouquet',x,z-1.58,w-.44,.4,2.05,0,1.107);
      });
    }
    table(-18.72,.06,.5);table(19.25,-3.06,.484);
    device('ticket',5.41,-2.36,'desk5.41','入馆票务','狂扯号码纸');
    // 悬鲸不在地面占格，抬高镜头和跳跃时仍须避让鲸腹。
    fit('whale',.33,2.18,8.33,1.52,3.65,0,2.18);
    fit('whale',-5.45,2.18,2.9,.69,3.59,0,2.64);
  }else if(l===1){
    zone('恐龙骨架 · 专家鉴定会',-8,-4,16,6);
    for(const s of sides){
      zone(s<0?'远古海洋':'化石工场',s*19.45-2,-4.5,4,5);
      fit('sign',20.15*s,1.07,3.79,.16,3.53);
      for(let j=0;j<2;j++)display(s*(14.23+j*5.653),-3.56,3.18);
    }
    ellipse(-.45,.03,8.31,1.87,.51,43);
    fit('backdrop',-1.12,5.52,11.98,.28,7.16);
    for(let j=-4;j<=4;j++)disc('post',j*1.76,-2.24,.063,.92);
    fit('rope',0,-2.24,14.08,.052,.89,0,.58);
    // 骨架下的支架与腿骨不阻挡地面通道。红色机关和讲台另用剧情设备的真实分件。
    for(const [x,h] of [[-5.33,2.12],[-1.27,3.24],[2.4,3.55],[4.49,4.88]])
      disc('support',x,0,.037,h+.51,.51);
    device('fossil',-14.23,-2.91,'case-14.23','矿物晶簇展柜','扒出展柜里的碎石');
  }else if(l===2){
    zone('标本回廊',-6,3.32,10,1.8);
    fit('backdrop',-1.12,5.52,11.98,.28,2.91);
    for(let i=1;i<voidRing.length;i++){
      const [x,z]=voidRing[i-1],[a,d]=voidRing[i];
      fit('guard',(a+x)/2,(z+d)/2,Math.hypot(x-a,z-d)+.03,.081,1.11,-Math.atan2(d-z,a-x));
    }
    for(const s of sides){
      zone(s<0?'岩石与时间':'标本修复室',s*19.45-2,-4.5,4,5);
      fit('sign',s*20.05,.97,3.81,.16,3.55);
      display(14.3*s,-3.93,3.84);
      for(let j=0;j<2;j++){
        const x=s*(18.53+j*2.31);
        const top=fixture('work'+x,'workstation',x,-2.83,()=>{
          fit('desk',x,-2.83,1.86,1.08,.98);
          fit('lamp',x+.66,-2.54,.16,.1,1.59,0,.98);
        });
        seat('stool'+x,'chair',x,-3.717,Math.PI/2,()=>disc('seat',x,-3.717,.367,.55),top);
      }
    }
    display(-12.87,4.22,3.24);
    device('sample',18.53,-2.24,'work18.53','标本修复台','掀翻标本盘');
  }else{
    zone('海岸温室',-6,-4,12,9);
    for(const s of sides){
      zone(s<0?'观海茶室':'种子库',s*19.45-2,-4.5,4,5);
      fit('sign',20.18*s,1.146,3.68,.16,3.55);
      display(s*14.01,-3.88,3.95);
      for(let k=0;k<2;k++)table(s*(18.64+2.46*k),-2.559,.658);
    }
    islands.forEach(([x,z,a,d],i)=>fixture('island'+i,'plantbig',x,z,()=>{
      ellipse(x,z,a+.033,d+.034,.523,21);
      if(i!==1)disc('tree',x,z,.17,2.84,.513);
    }));
    for(let j=-2;j<=2;j++){
      const x=-1.42+j*1.916,z=6.89-.31*j*j;
      seat('bench'+j,'bench',x,z,Math.PI/2+j*.179,()=>fit('seat',x,z,1.674,.58,.544,-j*.179));
    }
    device('brew',-17.95,-2.559,'table-18.64','观海茶室','撞洒茶水');
  }
  const masks=p.fittings.filter(f=>f.low<=1.1&&f.h>.24).map(f=>({...f,c:Math.cos(f.yaw),s:Math.sin(f.yaw)}));
  // 行人按格心避让实物，玩家走曲线和窄缝时用实际半径和转角计算接触。
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    const x=p.x0+i,z=p.y0+j;
    const inside=contains(l,x+.5,z+.5);
    if(inside)p.lanes[j*p.w+i]=1;
    if(p.grid[j][i]==='X')continue;
    const wall=!inside||l===1&&Math.abs(x+.5-cx-1.2)<1.55&&Math.abs(z+.5-cz+2.9)<.67;
    const hits=wall?[]:masks.filter(f=>{
      const u=x+.5-f.x,v=z+.5-f.z;
      return f.round?Math.hypot(u,v)<f.w/2+.1:
        Math.abs(u*f.c-v*f.s)<f.w/2+.1&&Math.abs(u*f.s+v*f.c)<f.d/2+.1;
    });
    if(wall||hits.length){
      const fixed=wall||hits.some(f=>f.slot==null);
      p.grid[j][i]=fixed?'#':'X';
      if(!fixed){
        const slots=[...new Set(hits.map(f=>f.slot))];
        for(const slot of slots)p.objs[slot].occupiedCells.push({x,z,slots});
      }
      p.reservedContacts.push([x,z]);
    }
  }
  // 桌椅与曲面窗间有不足一格的缝隙，不生成无路可走的行人出生点。
  const net=RoomLayout.connectivity(p);
  if(net.reached()<net.free){
    for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
      const k=net.cell(i,j);
      if(net.open[k]&&!net.seen[k]){
        p.grid[j][i]='#';
        p.reservedContacts.push([p.x0+i,p.y0+j]);
      }
    }
  }
  RoomLayout.finishPlan(p);
}
if(typeof module!=='undefined')module.exports=museumLayout;
