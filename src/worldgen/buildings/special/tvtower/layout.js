// 图纸、碰撞、地图共用展台和家具的米制边界。布置以塔心为原点，登记时转为城市坐标。
function tvTowerLayout(p,b,rec){
  const {cx,cz,heights,flights,contains}=TVTowerPlan;
  const level=p.level,last=heights.length-1,deg=Math.PI/180;
  const {openRoom,finishPlan}=RoomLayout;
  Object.assign(p,{tvTower:true,liveInterior:b.liveInterior,programLabel:rec.theme,directoryLabels:b.floors.map(f=>f.label),
    ceilY:p.floorY+rec.height,surfaceY:0,hours:rec.hours,kit:rec.theme,shopDevices:[],
    fittings:[],towerSeats:{},reservedContacts:[],lanes:new Uint8Array(p.w*p.h),_featureRooms:[]});
  openRoom(p,b);
  if(!level){
    // 东门内退 88 厘米，原先最外一格的中心已经在门外。
    const entry=p.entrance;
    entry.insideX--;
    p.exit=RoomLayout.roomPoint(p,entry.insideX,entry.insideY,{side:entry.dir});
  }
  const rise=i=>(heights[i+1]-heights[i])/(i===2?flights:1);
  Object.assign(p.stairs,{first:0,last,rise:rise(Math.min(level,last-1)),
    downRise:level?rise(level-1):undefined,upLandings:level===2?flights:1,downLandings:level===3?flights:1});
  if(level===last)p.stairs.headroom=rec.height;
  function zone(label,x,z,w,h){
    p._featureRooms.push({feature:true,kind:'hall',label,x:cx+x-p.x0,y:cz+z-p.y0,w,h});
  }
  function fit(type,x,z,w,d,h,yaw=0,low=0,round=false){
    p.fittings.push({type,x:cx+x,z:cz+z,w,d,h,low,yaw,round});
  }
  function disc(type,x,z,r,h,low=0){fit(type,x,z,2*r,2*r,h,0,low,true);}
  function radial(type,r,a,radius,h){disc(type,r*Math.cos(a),r*Math.sin(a),radius,h);}
  function segment(type,x,z,u,v,w,h,low=0){
    fit(type,(x+u)/2,(z+v)/2,Math.hypot(x-u,z-v)+.018,w,h,-Math.atan2(v-z,u-x),low);
  }
  function arc(type,r,from,to,w,h,low=0){
    const n=Math.ceil((to-from)*r/.68);
    for(let i=0;i<n;i++){
      const a=from+i*(to-from)/n,t=a+(to-from)/n;
      segment(type,r*Math.cos(a),r*Math.sin(a),r*Math.cos(t),r*Math.sin(t),w,h,low);
    }
  }
  // 同一家具的弧段、桌脚和附属品共用一个房间槽位，精确轮廓与寻路格分开登记。
  function furniture(name,kind,x,z,start=p.fittings.length-1){
    const X=cx+x,Z=cz+z,slot=p.objs.length;
    const o=RoomLayout.furnishingRecord(p,kind,Math.floor(X)-p.x0,Math.floor(Z)-p.y0,1,1,true,
      {fixture:true,bypassTile:true,fixtureName:name,centerX:X,centerZ:Z,occupiedCells:[]});
    p.objs.push(o);
    for(let i=start;i<p.fittings.length;i++)p.fittings[i].slot=slot;
    return slot;
  }
  // 指定座位与离座点。过道尽头先站稳，最后半步进座位，碰撞仅对本人放行。
  function seat(name,x,z,ang,dx,dz,start=p.fittings.length-1,tableSlot){
    const slot=furniture(name,p.fittings[start].type,x,z,start);
    Object.assign(p.objs[slot],{seat:level+':'+name,ang,tableSlot});
    p.towerSeats[name]={slot,x:cx+x,z:cz+z,ang,dx,dz};
  }
  let benchIndex=0;
  function bench(a,r,span,w){
    const start=p.fittings.length,c=Math.cos(a),s=Math.sin(a);
    arc('bench',r,a-span,a+span,w,level?.44:.46);
    if(!level)arc('back',7.485,a-span,a+span,.09,.81,.39);
    else{
      arc('back',r+.225,a-span,a+span,.08,.817,.61);
      for(const v of [a-span+.05,a,a+span-.05])
        fit('post',(r+.222)*Math.cos(v),(r+.222)*Math.sin(v),.052,.052,.63,-v,.4);
    }
    seat('bench'+benchIndex++,r*c,r*s,a+Math.PI,-.93*c,-.93*s,start);
  }
  function chair(x,z,dir){
    const start=p.fittings.length;
    fit('chair',x,z,.49,.47,.52);
    fit('back',x,z-dir*.21,.48,.107,1.07,0,.49);
    return start;
  }
  const sides=[-1,1];
  // 客梯后为设备间，其余两井道的围护由 LANDING3 生成。
  fit('core',-1.5,-1,3,4,rec.height);
  if(level===0){
    zone('接待大厅',3,-5,6,9);zone('影像档案',-9,-4,5,8);
    const front=p.fittings.length;
    arc('reception',4.815,-1.75,-.56,1.07,1.07);
    for(const a of [-1.45,-1.05])fit('monitor',4.89*Math.cos(a),4.89*Math.sin(a),.1,.55,1.48,-a,1.07);
    furniture('front','reception',4.815*Math.cos(-1.155),4.815*Math.sin(-1.155),front);
    for(const a of [2.34,3.94])bench(a,7.12,.28,.81);
    for(const a of [.79,1.95,4.35,5.36]){
      radial('plant',8.16,a,.56,.84);
      furniture('plant'+a,'plantbig',8.16*Math.cos(a),8.16*Math.sin(a));
    }
    fit('archive',-8.68,0,.16,6,3.36);
    for(const z of [-1.85,0,1.85]){
      disc('plinth',-7.52,z,.82,.275);
      disc('camera',-7.52,z,.46,2.3,.27);
      furniture('display'+z,'displayCase',-7.52,z,p.fittings.length-2);
    }
  }else if(level===1){
    zone('直播导播室',-8,-9,7,6);zone('演播厅',1,-9,7,6);zone('新闻编辑部',-4,5,8,4);
    // 导播台中段与复印机由第三章布景挂载，破坏后这里不应留下第二套实体。
    p.stepLimit=.13;
    p.stageCenter={x:cx-3.22,z:cz-6.375,subX:cx-6.375,subZ:cz-4.846};
    fit('acoustic',0,-3.625,14.224,.5,4.68);
    fit('glass',0,-7.09,.15,7.06,4.11);
    for(const x of [.3,6.93])fit('trim',x,-4.227,.10,.75,4.29);
    for(const s of sides){
      fit('jamb',8.557*s,-3.46,.155,.18,2.62);
      fit('acoustic',8.87*s,-3.46,.5,.18,4.68);
      fit('transom',7.85*s,-3.46,1.564,.18,4.68,0,2.62);
    }
    for(const x of [-4.975,-1.465]){
      fit('mixer',x,-5.921,1.76,1.374,1.03);
      fit('monitor',x,-5.448,1.28,.15,1.82,0,1.03);
      const consoleSlot=furniture(x<-3?'visionDesk':'soundDesk','workstation',x,-5.921,p.fittings.length-2);
      seat(x<-3?'vision':'sound',x,-7.041,Math.PI/2,0,-.86,chair(x,-7.041,1),consoleSlot);
    }
    // 升高的演播平台直接承载角色，只有桌椅阻挡。桌后留有两侧的入座通道。
    // 用短弦逼近椭圆长桌，桌角仍可从两侧绕过。
    const desk=p.fittings.length;
    for(let i=-7;i<=7;i++){
      const t=i/7.5;
      fit('newsdesk',3.61+t*2.125,-5.719,4.25/15,1.19*Math.sqrt(1-t*t),1.1225,0,.258);
    }
    const deskSlot=furniture('anchorDesk','desk',3.61,-5.719,desk);
    for(const s of sides){
      const x=3.61+s*.716;
      disc('chair',x,-4.79,.242,.752,.258);
      seat(s<0?'anchor':'reporter',x,-4.79,-Math.PI/2,s*.81,.23,p.fittings.length-1,deskSlot);
    }
    for(const [x,z,t] of [[1.545,-8.385,.545],[4.451,-7.69,-.331]]){
      const tripod=p.fittings.length;
      disc('camera',x,z,.196,1.31);
      for(const a of [t,t+2.094,t+4.189]){
        const u=x+.44*Math.sin(a),v=z+.44*Math.cos(a);
        segment('tripod',x,z,u,v,.108,.31,.06);
        disc('wheel',u,v,.082,.14);
      }
      fit('camera',x+.125*Math.sin(t),z+.125*Math.cos(t),.524,1.06,1.74,t,1.27);
      furniture('camera'+x,'camera',x,z,tripod);
    }
    for(const x of [-2.19,2.19]){
      fit('workstation',x,7.46,3.38,1.381,.79);
      fit('monitor',x,7.46,3.2,.35,1.37,0,.79);
      const table=furniture('newsDesk'+x,'workstation',x,7.46,p.fittings.length-2);
      for(const s of sides)for(const d of sides){
        const u=x+s*.84,v=7.46-d*1.098;
        const start=chair(u,v,d);
        const name='news'+(u<0?'W':'E')+(s<0?1:2);
        if(d>0)seat(name,u,v,Math.PI/2,name==='newsW2'?.62:0,-1.12,start,table);
        else Object.assign(p.objs[furniture(name+'Back','chair',u,v,start)],{ang:-Math.PI/2,tableSlot:table});
      }
    }
    fit('rack',-8.636,-1.026,.85,2.33,2.1);
    furniture('rack','rack',-8.636,-1.026);
    fit('cases',-8.229,1.98,.97,2.16,.66);
    furniture('cases','crate',-8.229,1.98);
    for(const [z,end] of [[-.53,9.65],[2.55,9.36]])fit('acoustic',(6.11+end)/2,z,end-6.11,.16,3.05);
    fit('lintel',6.181,2.04,.111,.94,3.052,0,2.89);
    fit('glass',6.181,.531,.095,2.1,2.94);
    fit('desk',7.59,.671,2.45,.657,.81);
    const booth=furniture('boothDesk','desk',7.59,.671);
    seat('booth',7.761,1.498,-Math.PI/2,-.87,.48,chair(7.761,1.498,-1),booth);
    fit('pantry',-6.382,4.303,2.42,.72,.89);
    furniture('pantry','counter',-6.382,4.303);
    for(const x of [-5.493,5.493]){
      disc('table',x,6.321,.8,.717,.636);
      disc('pedestal',x,6.321,.127,.64);
      const tableSlot=furniture('break'+x,'table',x,6.321,p.fittings.length-2);
      for(const s of sides){
        disc('chair',x+s*1.072,6.321,.329,.5);
        const slot=furniture('stool'+x+'/'+s,'stool',x+s*1.072,6.321);
        Object.assign(p.objs[slot],{ang:s<0?0:Math.PI,tableSlot});
      }
    }
    for(const [x,z] of [[-7.922,3.072],[7.457,4.531],[4.484,8.222],[-4.484,8.222]]){
      disc('plant',x,z,.336,.57);
      furniture('plant'+x,'planter',x,z);
    }
  }else if(level===2){
    zone('剪辑室',-8,-6,5,12);zone('资料库',-3,-10,6,5);
    for(const [index,a] of [.58,2.56,3.72,5.7].entries()){
      const xy=(r,u)=>[Math.cos(a)*r-Math.sin(a)*u,Math.sin(a)*r+Math.cos(a)*u];
      const start=p.fittings.length;
      fit('workstation',...xy(7.38,0),1.38,4.65,.87,-a);
      for(const u of [-1.34,0,1.34])fit('monitor',...xy(7.67,u),.08,1.14,1.565,-a,.87);
      const table=furniture('editDesk'+index,'workstation',...xy(7.38,0),start);
      for(const u of [-1.34,0,1.34]){
        disc('chair',...xy(6.23,u),.24,.46);
        fit('back',...xy(5.98,u),.1,.53,1.05,-a,.31);
        if(u){
          const slot=furniture('edit'+index+'/'+u,'chair',...xy(6.23,u),p.fittings.length-2);
          Object.assign(p.objs[slot],{ang:a,tableSlot:table});
        }
        else seat('edit'+index,...xy(6.23,u),a,-.91*Math.cos(a),-.91*Math.sin(a),p.fittings.length-2,table);
      }
    }
    for(const side of sides){
      fit('shelf',0,side*9.24,5.64,.66,2.4);
      furniture('files'+side,'files',0,side*9.24);
    }
  }else if(level===3){
    zone('玻璃栈道',2,3,5,5);zone('城市沙盘',-9,-2,5,4);
    const a=.15*Math.PI,t=.4*Math.PI,mid=(a+t)/2;
    for(const theta of [a,t]){
      const c=Math.cos(theta),s=Math.sin(theta);
      segment('rail',5.95*c,5.95*s,8.53*c,8.53*s,.079,1.11);
    }
    arc('rail',5.95,a,mid-.14,.08,1.11);arc('rail',5.95,mid+.14,t,.08,1.11);
    for(const v of [-43,154])bench(v*deg,7.75,.225,.54);
    disc('city',-7.04,0,.79,.84);
    // 海面高 1.00 m，陆地 1.022 m。鼠的支撑面落在地块上，微缩建筑不逐栋挡路。
    disc('table',-7.04,0,1.18,1.04,.84);
    furniture('city','displayCase',-7.04,0,p.fittings.length-2);
  }else if(level===4){
    zone('云端茶座',3,-5,5,10);
    for(const v of [-17,36,88,137,228,286]){
      const a=v*deg;
      radial('pedestal',7.15,a,.145,.665);
      disc('table',7.15*Math.cos(a),7.15*Math.sin(a),.541,.77,.65);
      const table=furniture('table'+v,'diningtable',7.15*Math.cos(a),7.15*Math.sin(a),p.fittings.length-2);
      for(const r of [6.23,8.07]){
        const c=Math.cos(a),s=Math.sin(a),inner=r<7;
        const start=p.fittings.length,back=a+(inner?Math.PI:0);
        radial('chair',r,a,.344,.522);
        for(let j=-2;j<=2;j++){
          const t=back+j*.516;
          segment('back',r*c+.36*Math.cos(t-.258),r*s+.36*Math.sin(t-.258),
            r*c+.36*Math.cos(t+.258),r*s+.36*Math.sin(t+.258),.045,.95-.23*Math.abs(Math.sin(j*.516)),.44);
        }
        seat('tea'+v+(inner?'in':'out'),r*c,r*s,inner?a:a+Math.PI,inner?-.89*c:-.9*s,inner?-.89*s:.9*c,start,table);
      }
    }
    for(const v of [9,62,165,200,256,311]){
      radial('plant',8.23,v*deg,.29,.46);
      furniture('plant'+v,'planter',8.23*Math.cos(v*deg),8.23*Math.sin(v*deg));
    }
    fit('counter',-4.72,0,.83,4.37,1.05);
    furniture('bar','hoststand',-4.72,0);
    fit('shelf',-3.325,0,.34,4.36,2.42);
    furniture('teaShelf','shelf',-3.325,0);
  }else{
    zone('露天观景台',-4,-7,8,4);
    for(const v of [54,148,236,317])bench(v*deg,5.54,.245,.54);
  }
  // 地面设备交给共用的互动清单，靠近时才挂载实体，损毁按楼层地址保存。
  const devices=[
    [['ticket',729,188],['checkin',732,190]],
    [['record',732,196]],
    [['project',719,195],['catalog',733,196]],
    [['exhibit',720,193]],
    [['brew',720,194]],
    [['view',727,189]]
  ];
  p.activities=devices[level].map(([theme,x,z])=>({type:'activity',theme,
    x:x-p.x0,y:z-p.y0,cx:x+.5-p.x0,cy:z+.5-p.y0,w:1,rot:0}));
  if(level===4)p.activities[0].form='teaCart';
  if(level===3)for(const v of [10,99,239]){
    const a=v*deg,u=cx+7.85*Math.cos(a)-p.x0,t=cz+7.85*Math.sin(a)-p.y0;
    p.activities.push({type:'activity',theme:'view',form:'binocular',cx:u,cy:t,x:Math.floor(u),y:Math.floor(t),w:1,rot:Math.PI/2-a});
  }
  const masks=p.fittings.filter(f=>f.low<=1.1&&f.h>.24).map(f=>({...f,c:Math.cos(f.yaw),s:Math.sin(f.yaw)}));
  // 行人按格心避让实物，玩家走曲线和窄缝时用实际半径和转角计算接触。
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    const x=p.x0+i,z=p.y0+j;
    const inside=contains(level,x+.5,z+.5)&&!(level===0&&x===736&&z>=193&&z<=197);
    if(inside)p.lanes[j*p.w+i]=1;
    if(p.grid[j][i]==='X')continue;
    // 录音玻璃正好位于两格之间，导播和主播需分别从东西门进入。
    const partition=level===1&&x===cx&&z<cz-3;
    const wall=!inside||partition||!contains(level,x+.5,z+.5,.22);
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
  finishPlan(p);
}
if(typeof module!=='undefined')module.exports=tvTowerLayout;
