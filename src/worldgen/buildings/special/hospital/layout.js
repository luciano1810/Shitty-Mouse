// 图纸只执行本层的陈设脚本。无需 Three.js，也不把渲染网格复制进房间存档。
function hospitalLayout(p,b,rec){
  const {cx,cz,levels,contains,linked,bridge,C}=HospitalPlan;
  const i=p.level,w=b.hospitalWest,tag=(w?'W':'E')+i,mainLast=w?HospitalPlan.gardenLevel:8;
  const {openRoom,roomPoint,fitRoom,finishPlan,furnishingRecord}=RoomLayout;
  Object.assign(p,{hospital:true,hospitalWest:w,liveInterior:true,programLabel:rec.theme,hours:rec.hours,
    directoryLabels:b.floors.map(f=>f.label),ceilY:p.floorY+rec.height,surfaceY:0,kit:rec.theme,
    fittings:[],workers:[],seats:[],reservedContacts:[],shopDevices:[],lanes:new Uint8Array(p.w*p.h),_featureRooms:[]});
  // 连廊两端各多出一米交叠区。核心筒的城市坐标不随楼层包围盒变化。
  const local=c=>({...c,gx:c.gx+b.x0-p.x0});
  const core=i===9?null:{stairs:local(b.core.stairs),elevator:local(b.core.elevator)};
  openRoom(p,{...b,core});
  if(!i){
    const a=p.entrance;
    a.insideY=547-p.y0;
    p.exit=roomPoint(p,a.insideX,a.insideY,{side:'N'});
  }
  if(linked(i))p.adjoining=w?HospitalPlan.id:HospitalPlan.wing;
  const rise=n=>levels[n+1]-levels[n];
  if(p.stairs){
    const shape=HospitalPlan.core(w);
    for(const [q,[u,v,width,d]] of [[p.stairs,shape.stairs],[p.elevator,shape.lift]]){
      const x=cx+u,y=cz+v;
      Object.assign(q,{x,y,wx:x*TILE,wz:y*TILE,front:'N',shaftWidth:width,shaftDepth:d,
        landingX:x,landingZ:y-d/2-.46});
    }
    p.elevator.doorHalf=.73;
    Object.assign(p.stairs,{steps:11,turnDepth:1.05});
    Object.assign(p.stairs,{first:0,last:mainLast,rise:rise(Math.min(i,mainLast-1)),downRise:i?rise(i-1):undefined});
    if(i===mainLast)p.stairs.headroom=w?2.86:rec.height;
  }
  if(i>=8){
    const q=p.arrivalStairs={...local(b.serviceCore.stairs),first:8,last:9,front:'S',name:'屋面梯',rise:rise(8),downRise:rise(8)};
    if(i===9)q.headroom=2.58;
    fitRoom(p,'stairs',q.gx,q.gy,q.w,q.h,{core:true});
  }
  function zone(label,x,z,width,depth,kind='hall'){
    p._featureRooms.push({kind,feature:true,label,x:cx+x-p.x0,y:cz+z-p.y0,w:width,h:depth});
  }
  if(w){
    if(i===1)for(let j=0;j<3;j++)zone(['口腔科','耳鼻喉科','皮肤科'][j],-19.9+j*4.629,-11.2,4.52,5.4);
    else if(i===2){zone('控制室',-20,-11,6.8,5.7);zone('CT 检查',-20,-5,6.8,7);zone('影像检查',-13,-11,7,7);}
    else if(i===3){
      zone('一号手术室',-20.41,-11.43,7.34,5.93,'ward');
      zone('二号手术室',-12.91,-11.43,7.34,5.93,'ward');
      zone('术前准备',-20.16,-2.41,6.7,5.6);
    }else zone(i?'康复花园':'西区门诊服务台',-19.8,-9,13.6,7);
  }else if(!i){
    zone('急诊分诊',.1,-5.25,5,6.3);zone('挂号导诊',6,-6,7,4.7);zone('取号候诊',13.7,-8.9,6,6.4);
    for(const [j,name] of ['住院登记','中药房','西药房'].entries())zone(name,1+j*6.26,6,5.6,4);
  }else if(i===9)zone('停机坪',4,-4.5,13,13);
  else{
    zone(rec.theme,2,-9,16,6);
    if(i!==4){
      const n=i<4?4:3,d=i<4?4.56:5.48;
      const names=[null,['内科','外科','儿科','眼科'],['标本接收','检验室','阅片室','超声'],['配液','治疗室','观察室','日间病房']];
      for(let j=0;j<n;j++)zone(names[i]?.[j]||((i+1)+'0'+(j+1)+' 病房'),10.22+(j-n/2)*d,4.06,d,i<4?6.1:5.36,'ward');
    }
  }
  let slot,type;
  function fit(x,z,width,depth,low,high,yaw=0,round=false){
    if(low>2.94||high<=.105||width<=0||depth<=0)return;
    p.fittings.push({type:type||'partition',x:cx+x,z:cz+z,w:width,d:depth,h:high,low:Math.max(0,low),yaw,round,slot});
  }
  function fixture(name,kind,x,z,args){
    if(!name){slot=type=undefined;return;}
    const X=cx+x,Z=cz+z,fixtureName=name+'/'+x+'/'+z;
    slot=p.objs.length;type=kind;
    const o=furnishingRecord(p,kind,Math.floor(X)-p.x0,Math.floor(Z)-p.y0,1,1,true,
      {fixture:true,bypassTile:true,fixtureName,centerX:X,centerZ:Z,occupiedCells:[]});
    if(name==='guide'){
      // 岛台深五米，读卡器靠近进门一侧，互动从台沿触发。
      o.frontZ=Z-2.346;
    }
    p.objs.push(o);
    if(name==='bench'){
      const n=args[3]??3,dir=args[4]??1;
      o.ang=dir*Math.PI/2;o.seat=i+':'+fixtureName;
      fit(x,z,n*.62,.52,0,.52);
      fit(x,z-.232*dir,n*.62,.126,.49,1.006);
      for(let a=0;a<=n;a++)fit(x+.62*(a-n/2),z,.069,.37,.52,.637);
      p.seats.push({slot,n,x:X,z:Z,dir});
    }
    if(name==='bed'){
      if(args[4])o.care=args[4];
      // 小轮和床栏属于同一张床，不留下独立的障碍。
      for(const s of [-1,1]){
        fit(x+s*.543,z,.056,1.21,.96,1.017);
        for(const t of [-1,1])fit(x+s*.404,z+t*.755,.097,.19,0,.192);
      }
      fit(x,z+.702,.78,.456,.81,.971);
      if(!args[3])fit(x,z-.354,1.029,1.256,.812,.956);
    }
    if(name==='scanner'){
      o.care='scan';
      fit(x,z,2.98,.915,.25,2.982);
      fit(x,z-1.15,.64,2.84,1.06,1.144);
    }
    if(name==='operating-table'){
      o.care='surgery';o.theatre=args.theatre;
      // 手臂托板和转接杆在精细网格内，跟随手术台一起移除。
      for(const s of [-1,1]){
        fit(x+s*.444,z,.042,2.12,.869,.911);
        fit(x+s*.696,z-.287,.231,.653,.951,1.033,s*.34);
        fit(x+s*.589,z-.43,.38,.066,.865,.957,-s*.41);
      }
      fit(x,z-.948,.431,.276,1.067,1.159);
    }
    if(name==='iv'){
      fit(x,z,.581,.581,0,.15,0,true);
      fit(x+.032,z,.071,.069,.815,.893);
    }
    if(name==='anesthesia'){
      for(const s of [-1,1]){
        fit(x+s*.438,z-.039,.156,.156,.413,1.153,0,true);
        fit(x+s*.204,z+.172,.122,.122,1.127,1.192,0,true);
      }
    }
    if(name==='anesthesia'||name==='sterile-cart'){
      for(const s of [-1,1])for(const t of [-1,1])
        fit(x+s*(name==='anesthesia'?.321:.356),z+t*(name==='anesthesia'?.237:.209),.08,.154,0,.153);
    }
  }
  function part(c,x,y,z,width,height,d,yaw=0,round=false){
    const low=y-p.floorY-height/2,high=low+height;
    if(type==='bench'||height<.021||Math.max(width,d)<.034)return;
    if(low>1.9&&height<.125||high<.24&&height<.058||high-low<.09&&Math.min(width,d)<.06)return;
    fit(x,z,width,d,low,high,yaw,round);
  }
  function cyl(c,x,y,z,r,h,n,rb=r){const d=2*Math.max(r,rb);part(c,x,y,z,d,h,d,0,true);}
  function slab(c,x,y,z,width,h,d,r=.15){
    if(h<.08&&y-p.floorY<.1)return;
    // 岛台收圆的四角不使用整块包围盒。
    r=Math.min(r,width/2,d/2);
    if(r<.27){part(c,x,y,z,width,h,d);return;}
    part(c,x,y,z,width-2*r,h,d);part(c,x,y,z,width,h,d-2*r);
    for(const s of [-1,1])for(const t of [-1,1])
      cyl(c,x+s*(width/2-r),y,z+t*(d/2-r),r,h);
  }
  function actor(x,y,z,a,color,staff){
    p.workers.push({x:x+cx,z:z+cz,ang:Math.PI/2-a,staff,color});
  }
  const devices=new Map();
  function interaction(theme,x,z,rot){
    const host=p.objs[slot];
    devices.set(theme,{fixtureName:host.fixtureName,cx:cx+x-p.x0,cy:cz+z-p.y0,rot});
  }
  const noop=()=>{};
  const api={C,pi:Math.PI,only:tag,playable:true,fixture,actor,interaction,box:part,cyl,slab,
    orb:noop,sign:noop,line:noop,ring:noop,cross:noop,layer:noop,band:noop};
  Object.assign(api,hospitalDetails(api));
  hospitalRooms(api,null,HospitalPlan);
  if(i===9){
    fit(4.167,-7.655,4.5,.17,0,2.54);
    for(const [x,d] of [[2.41,1.18],[5.755,1.51]])fit(x,-5.91,d,3.62,0,2.54);
    fit(17.262,-5.893,.15,.15,0,3.2,0,true);
  }
  if(linked(i)){
    const span=HospitalPlan.span(i);
    for(const s of [-1,1])fit(span.x,bridge.z-cz+s*bridge.half,span.width,.088,0,i===4?1.12:4.2);
  }
  if(w&&i===HospitalPlan.gardenLevel){
    for(const x of [-10.9,-9.7])fit(x,-5.596,.09,3.966,.817,.93);
  }
  // x/y 保留旧存档的设备编号，实际交互点 cx/cy 由上面的家具装配给出。
  // 因此靠近时无需再往过道中加载一台通用柜机。
  const lobby=['ticket','report','stamp','checkin'];
  const forms=[lobby,['pulse','report','gauze','sample'],['sample','scope','report','gauze'],
    ['pulse','gauze','tray','report'],['gauze','report','pulse','tray']];
  const themes=!p.ceiling?[]:forms[Math.min(i,4)];
  const sites=w?[
    [[-18.31,-8.14],[-8.26,-8.08],[-6.27,-3.99],[-15.01,3.79]],
    [[-6.51,-9.4],[-6.26,-6.74],[-18.42,1],[-11.7,-3.63]],
    [[-6.27,-9.66],[-6.17,-7.89],[-18.63,-1.08],[-18.81,1.25]],
    [[-18.25,-8.46],[-7.74,-8.46],[-14.93,-8.46],[-16.72,.68]]
  ][i]:!i?[[18.8,-7.82],[19.34,-4.54],[.42,5.41],[19.41,5.28]]:
    i<4?[[.68,-6],[19.32,-5.22],[.63,2.78],[19.52,2.43]]:
    [[1.37,-1.8],[18.75,-2.21],[i===4?3.62:1.54,i===4?2.43:3.2],[18.6,3.26]];
  p.activities=themes.map((theme,j)=>{
    const [x,z]=sites[j],a=cx+x-p.x0,d=cz+z-p.y0;
    const anchor=devices.get(theme);
    if(!anchor)throw new Error('Unplaced hospital device '+tag+' / '+theme);
    return {type:'activity',theme,x:Math.floor(a),y:Math.floor(d),w:1,...anchor};
  });
  const masks=p.fittings.filter(f=>f.low<1.67&&f.h>.16);
  for(let j=0;j<p.h;j++)for(let u=0;u<p.w;u++){
    const x=p.x0+u,z=p.y0+j;
    if(contains(w,i,x+.5,z+.5))p.lanes[j*p.w+u]=1;
    if(p.grid[j][u]==='X')continue;
    const wall=!contains(w,i,x+.5,z+.5,.17);
    const hits=wall?[]:masks.filter(f=>f.round?Math.hypot(x+.5-f.x,z+.5-f.z)<f.w/2+.12:
      Math.abs(x+.5-f.x)<f.w/2+.12&&Math.abs(z+.5-f.z)<f.d/2+.12);
    if(wall||hits.length){
      const fixed=wall||hits.some(f=>f.slot==null);
      p.grid[j][u]=fixed?'#':'X';
      if(!fixed){
        const slots=[...new Set(hits.map(f=>f.slot))];
        for(const slot of slots)p.objs[slot].occupiedCells.push({x,z,slots});
      }
      p.reservedContacts.push([x,z]);
    }
  }
  const net=RoomLayout.connectivity(p);
  if(net.reached()<net.free)for(let j=0;j<p.h;j++)for(let u=0;u<p.w;u++){
    const k=net.cell(u,j);
    if(net.open[k]&&!net.seen[k]){
      p.grid[j][u]='#';
      p.reservedContacts.push([p.x0+u,p.y0+j]);
    }
  }
  finishPlan(p);
}
if(typeof module!=='undefined')module.exports=hospitalLayout;

