// 四层街市复用地面地契的楼梯和客梯。钟楼检修梯独立起于上站厅。
// 矩形以城市米计，导航向内取整，玩家的碰撞仍取桌沿和栏杆的实际边界。
function wanxinliLayout(p,b,rec){
  const {openRoom,fitRoom,finishPlan}=RoomLayout;
  const l=p.level,upper=l>=4;
  p.wanxinli=true;
  p.hours=rec.hours;
  p.teaSeats=[];
  if(l<4)p.court=b.court;
  // 户外低栏仅对着街面的三段可越过。东面和南面其余区域接实楼板或轨道。
  if(l===3)p.roofEdges=[
    {axis:'z',at:80,dir:-1,min:196,max:216},
    {axis:'x',at:196,dir:-1,min:80,max:92},
    {axis:'z',at:92,dir:1,min:196,max:211}
  ];
  p.directoryLabels=b.floors.map(f=>f.label);
  p.programLabel=rec.theme;
  p.surfaceY=0;
  p.ceilY=p.floorY+rec.height-(l===5?.14:.29);
  const shaft=b.serviceCore.stairs;
  openRoom(p,upper?{...b,core:{stairs:{...shaft,gx:shaft.x-shaft.w/2-p.x0,gy:shaft.y-shaft.h/2-p.y0}}}:b);
  const first=upper?4:0,last=upper?5:3;
  Object.assign(p.stairs,{first,last,rise:l<last?b.floors[l+1].y-p.floorY:p.floorY-b.floors[l-1].y,
    downRise:l>first?p.floorY-b.floors[l-1].y:undefined});
  p.lanes=new Uint8Array(p.w*p.h);
  p.reservedContacts=[];
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    const x=p.x0+i,z=p.y0+j;
    let outside=(l===2||l===3)&&z>=89&&x>=217;
    if(l===3&&z===89&&x>=222&&x<=224)outside=false;
    if(l===4)outside=z===81||z>=89&&x<227&&!(z===89&&x>=222&&x<=224)||
      x>=230&&z<85;
    if(l===3){
      if(z===89&&x>=227)p.reservedContacts.push([x,z]);
      if(z>=92)outside=z<98 ? x<211||x>=217 : x<205||x>=227;
      if(x===227&&z>=98&&z<=102)outside=false;
    }
    if(l===4&&z>=94)outside=x>=225&&!(z===94&&x>=227);
    // 检修梯前与行李柜台之间借用车站梯厅南沿。结构归车站，通行格连续。
    if(l===4&&z===93&&x>=222)outside=false;
    // 乘客和市民不走挑空处。玩家只碰真实栏杆，可从任意一层落入中庭。
    if(l&&p.court&&x>=p.court[0]&&x<p.court[2]&&z>=p.court[1]&&z<p.court[3]){
      outside=true;p.reservedContacts.push([x,z]);
    }
    if(outside)p.grid[j][i]='#';
    else if(p.grid[j][i]!=='X')p.lanes[j*p.w+i]=1;
  }
  // The slot owns both the interactive target and its standard damage key.
  function feature(key,kind,x,z,y,r=1.65){
    const i=Math.floor(x)-p.x0,j=Math.floor(z)-p.y0;
    const source=kind==='snackBox'?{tray:key,centerX:x,centerZ:z}:{wanxinli:key};
    const o=fitRoom(p,kind,i,j,1,1,{fixture:true,...source,anchor:{x,z,y,r}});
    if(!o)throw Error('湾心里设备占位冲突 '+key);
  }
  if(l===0){
    feature('roll','billRoll',200,82.7,1.21);
    feature('steam','bambooSteam',207.4,82.7,1.29);
    feature('breakfast','snackBox',205.827,82.7,1.26);
  }else if(l===1){
    feature('press','printingPlate',198.7,82.7,1.12);
    feature('ink','inkTub',208.3,82.7,1.2);
  }else if(l===2){
    feature('plates','dimSum',205.74,90.77,1.15);
    feature('cart','dimSumTrolley',214.34,87.46,.67);
    feature('pastry','snackBox',204.87,90.77,1.06);
  }else if(l===3){
    feature('tea','teaTin',224.02,82.94,1.3);
    feature('pot','teaPlanter',218.9,88.26,.57);
  }else if(l===4){
    feature('watches','watchCase',221.6,85.365,1.28);
  }else{
    feature('hammer','clockHammer',219.27,91.32,1.67);
    feature('jam','clockGear',223.71,90.86,.65);
    feature('weight','clockWeight',226.32,89.83,1.28);
  }
  // Discrete routing and continuous collision use the same footprint. The
  // central counter stays in place after its tray or tool has fallen.
  p.fittings=[];
  function fixture(x,z,w,d,h,key=null,round=false,low=0){
    const item={x,z,w,d,h,key,round,low};
    p.fittings.push(item);
    return item;
  }
  function table(x,z){
    fixture(x,z,.29,.29,.75,null,true);
    fixture(x,z,1.616,1.616,.85,null,true,.69);
    for(let n=0;n<4;n++){
      const a=n*Math.PI/2+.38;
      const dx=Math.cos(a),dz=Math.sin(a);
      const stool=fixture(x+1.075*dx,z+1.075*dz,.53,.53,.55,null,true);
      if(n%2){
        stool.chair=true;
        p.teaSeats.push({x:stool.x,z:stool.z,dx,dz,stool});
      }
    }
  }
  if(l<2){
    for(const x of l?[198.7,208.3]:[199.6,207.4])fixture(x,82.7,l?3.8:4.8,1.1,.96);
    fixture(198.5,84.62,2.86,.72,2.16);
    fixture(209,85.62,2.08,.72,2.16);
  }
  if(l===2){
    fixture(213.4,91.58,3.68,.76,1.02);
    fixture(204.85,90.77,2.9,1.1,.97);
    fixture(214.34,87.46,1.82,.92,1.09,'cart');
    for(const [x,z] of [[198.5,83.25],[211.68,88.74],[208,83.25],[213.3,83.25],[216.85,83.25]])table(x,z);
  }
  if(l===3){
    p.waiting=rec.waiting.map(({x,z})=>{
      const seat=fixture(x,z,.98,.62,.5);
      seat.chair=true;
      fixture(x,z+.28,.97,.081,1.08);
      return seat;
    });
    fixture(208.95,80.63,25.1,.66,.68);
    fixture(223.53,80.63,4.06,.66,1.68);
    fixture(224.02,82.94,3.84,1.1,.96);
    fixture(218.9,88.26,.82,.82,.92,'pot',true);
    for(const [x,z] of [[198.61,83.35],[213.08,82.47],[216.39,82.47],[219.73,82.47]])table(x,z);
  }
  if(l===4){
    for(const {x,seat} of rec.desks){
      fixture(x,85.12,4.53,1.11,1.01);
      fixture(seat,86.31,.79,.79,.75,null,true);
    }
    fixture(221.6,85.365,.574,.328,1.51,'watches',false,1.01);
  }
  if(l===5){
    fixture(223.475,92.04,6.47,1.62,2.2);
    fixture(217.96,92.04,.68,1.56,2.7);
    fixture(226.32,90.64,1.16,1.16,.17,null,true);
  }
  if(rec.shops){
    p._featureRooms=[];
    p.shopDevices=rec.shops.map(({name,x,z,width,yaw,type,theme,kind})=>{
      const sx=Math.round(Math.sin(yaw)),sz=Math.round(Math.cos(yaw));
      const at=(u,v)=>[x+sz*u+sx*v,z-sx*u+sz*v];
      const fit=(u,v,w,d,h)=>fixture(...at(u,v),sx?d:w,sx?w:d,h);
      const small=kind==='travel',back=small?-1.64:-2.54;
      fit(-.44,0,small?2.39:3.15,.87,.96);
      fit(0,back,width-.18,.53,2.38);
      for(const side of [-1,1]){
        fit(side*(width/2-.08),small?-.07:.02,.153,small?3.7:5.57,3.36);
        if(!small)fit(side*(width/2-.57),1.8,.98,1.86,1.32);
      }
      const [u,v]=at(small?1.53:1.99,.83);
      const [cx,cy]=at(0,.4);
      p._featureRooms.push({feature:true,kind:'shop',label:name,
        x:cx-p.x0-2.3,y:cy-p.y0-2,w:4.6,h:4});
      return {x:Math.floor(u)-p.x0,y:Math.floor(v)-p.y0,cx:u-p.x0,cy:v-p.y0,rot:yaw,type,theme};
    });
  }
  for(const a of p.fittings){
    if(a.key)continue;
    for(let x=Math.round(a.x-a.w/2);x<Math.round(a.x+a.w/2);x++)
      for(let z=Math.round(a.z-a.d/2);z<Math.round(a.z+a.d/2);z++){
        const row=p.grid[z-p.y0],i=x-p.x0;
        if(!row||!row[i]||row[i]==='#'||row[i]==='X')continue;
        row[i]='#';p.reservedContacts.push([x,z]);
      }
  }
  finishPlan(p);
}
if(typeof module!=='undefined')module.exports=wanxinliLayout;
