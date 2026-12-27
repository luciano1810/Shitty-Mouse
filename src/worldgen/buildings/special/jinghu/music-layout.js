// 以米为单位的踏步、座位中心和演出位置。寻路按格取整，实走取模型边沿。
function musicHallLayout(p,b,rec){
  const {openRoom,fitRoom,finishPlan}=RoomLayout;
  const level=p.level,C=773,sides=[-1,1];
  p.musicHall=true;
  p.liveInterior=true;
  p.hours=[480,1320];
  p.directoryLabels=b.floors.map(f=>f.label);
  p.programLabel=rec.theme;
  p.surfaceY=level?.012:.016;
  p.deckDepth=.206;
  // 池座侧廊的天花就是楼座板底，只有中庭内的管风琴可以穿过这道标高。
  if(level)p.musicVoid=[765,392,781,409];
  p.ceilY=level===1?b.floors[level+1].y+p.surfaceY-p.deckDepth:p.floorY+rec.height-.22;
  openRoom(p,b);
  // 顶层净高与到达本层的楼梯层高不同。固定层门按所处楼面包边。
  p.stairs.rise=level===p.storeys-1?p.floorY-b.floors[level-1].y:rec.height;
  if(level===p.storeys-1)p.stairs.headroom=rec.height-.17;
  p.reservedContacts=[];
  p.musicSeats=[];
  p.musicFittings=[];
  p.musicSteps=[];
  p.musicAisles=[];
  p._featureRooms=[];
  // 专用活动仍由公共室内设备清单挂载。先确定朝向，避免随机设备占据侧门或乐池。
  p.shopDevices=[];
  p.kit='音乐厅';
  const devices=[
    [['ticket',769,394],['listen',779,410,true]],
    [['record',759,404],['vinyl',786,404]],
    [['reboot',759,404]]
  ];
  p.activities=devices[level].map(([theme,x,z,flip])=>({type:'activity',theme,
    x:x-p.x0,y:z-p.y0,w:1,cx:x-p.x0+.5,cy:z-p.y0+.5,rot:flip?Math.PI:0}));
  // 真实通行边界和简图共用包间分隔、后台隔墙、设备底座。
  function mask(x0,z0,x1,z1){
    for(let x=Math.round(x0);x<Math.round(x1);x++)for(let z=Math.round(z0);z<Math.round(z1);z++){
      const row=p.grid[z-p.y0],i=x-p.x0;
      if(!row?.[i]||row[i]==='X'||row[i]==='#')continue;
      row[i]='#';p.reservedContacts.push([x,z]);
    }
  }
  function solid(type,x,z,w,d,h,low=0){
    p.musicFittings.push({type,x,z,w,d,h,low});
    mask(x-w/2,z-d/2,x+w/2,z+d/2);
  }
  function feature(label,x,z,w,d){
    p._featureRooms.push({feature:true,kind:'hall',label,x:x-p.x0,y:z-p.y0,w,h:d});
  }
  function route(...points){
    for(const [x,z] of points)p.musicAisles.push({x,z});
  }
  function prop(kind,x,z,w=1,d=1,extra={}){
    const o=fitRoom(p,kind,x-p.x0,z-p.y0,w,d,extra);
    if(!o)throw Error('城市音乐厅 '+p.label+' '+kind+' 占位重叠 '+x+','+z);
    return o;
  }
  function bank(x,z,w,d,tier,side,number,deck){
    const slot=p.objs.length;
    const o=prop('cinemaBank',x,z,w,d,{fixture:true,bypassTile:true,tier,seats:[]});
    for(let j=0;j<number;j++){
      // 排椅靠踏面后缘，给坐下的听众留足脚下的实铺进深。
      const seat=deck?{x:C+side*(1.57+j*.64),z:deck.z1-.36,ang:-Math.PI/2,
        story:tier===0&&j*2+(side>0?1:0)<5}:
        {x:C+side*8.97,z:z+.52+j*.657,ang:-Math.PI/2-side*.91,story:false};
      const rise=deck?.y??p.surfaceY;
      Object.assign(seat,{slot,rise,y:rise+.45});
      p.musicSeats.push(seat);o.seats.push(seat);
    }
    for(let j=z;j<z+d;j++)for(let i=x;i<x+w;i++)p.reservedContacts.push([i,j]);
  }
  if(!level){
    feature('票务',764,395,4,2);feature('寄存',778,395,4,2);
    feature('湖景休息厅',768,406,10,4);
    function lobbyPiece(kind,foyer,x,z,w){
      prop(kind,x,z,w,1,{fixture:true,bypassTile:true,foyer});
      for(let i=x;i<x+w;i++)p.reservedContacts.push([i,z]);
    }
    for(const side of sides){
      const x=C+side*7;
      lobbyPiece('counter',side<0?'tickets':'coats',x-2,396,4);
      if(side<0)lobbyPiece('files','archive',x-2,398,3);
      else lobbyPiece('locker','cloakRail',x-2,398,3);
      prop('bench',x-2,408,4);
      prop('plantbig',x+side*3,408);
      solid('partition',x,397.93,6.6,.16,2.97);
      solid('partition',x+side*3.22,399.29,.16,2.72,2.97);
      solid('partition',x-side*3.22,399.29,.16,2.72,2.97);
      solid('partition',x-.75*side,400.66,5.1,.18,2.97);
      solid('column',C+side*10.5,406.5,.52,.52,2.97);
      lobbyPiece('displayCase',side<0?'celloCase':'folioCase',side<0?759:785,404,2);
    }
    // 北门进场后分向取票和问询。北门中轴及横穿东西两门的 401..403 保持净空。
    lobbyPiece('displayCase','programme',770,396,1);
    lobbyPiece('counter','welcome',775,396,2);
    for(const x of [764.35,765.98,767.87,778.31,781.69])
      solid('belt',x,394.68,.023,1.66,.071,.8545);
    for(const x of [765,778])lobbyPiece('bench','wait',x,405,3);
    for(const x of [764,781])prop('plantbig',x,405);
    route([760.5,397.5],[761.5,402.5],[773.5,402.5],[773.5,394.5],[773.5,402.5],
      [785.5,402.5],[785.5,398.5],[785.5,402.5],[773.5,402.5],[773.5,410.5],[761.5,410.5],[761.5,402.5]);
  }else if(level===1){
    p.stageCenter={x:C,z:396.5,rise:.54};
    p.stepLimit=.13;
    feature('交响乐舞台',766,394,14,4);
    // 各池座区包含侧廊和半幅中道，地图寻路落在座排的两端。
    feature('西池座',764,400,9,9);feature('东池座',773,400,9,9);
    const rise=p.stageCenter.rise;
    const front={x0:764,x1:782,z0:393.10,z1:398.65,y:rise,type:'stage'};
    p.musicSteps.push(front);
    function stairs(deck,runs,depth,landing){
      deck.runs=runs;
      const step=(deck.y-p.surfaceY)/(landing?5:6);
      for(const [x0,x1] of runs)for(let j=0;j<5;j++){
        p.musicSteps.push({x0,x1,z0:deck.z1+j*depth,z1:deck.z1+(j+1)*depth,
          y:deck.y-step*(landing?j:j+1),type:'tread'});
      }
    }
    stairs(front,[[764.05,765.75],[771.65,774.35],[780.25,781.95]],.22,false);
    // 中道和两边侧廊都沿池座起坡。每排座位、过道和末端回落梯共用一份标高。
    let back;
    for(let j=0;j<7;j++){
      const deck={x0:764,x1:782,z0:400.06+j*1.16,z1:400.06+(j+1)*1.16,y:.026+j*.104,type:'row'};
      p.musicSteps.push(deck);
      for(const k of sides)bank(k<0?765:774,Math.floor(deck.z1-.36),7,1,j,k,10,deck);
      back=deck;
    }
    // 排距略大于寻路格，屏蔽排间和末排护栏后的短格，行人从前后横廊绕行。
    for(const x of [765,774])mask(x,400,x+7,409);
    stairs(back,[[764,765.38],[771.76,774.24],[780.62,782]],.29,true);
    const soffit=p.ceilY-p.floorY;
    solid('organ',C,393.72,p.musicVoid[2]-p.musicVoid[0]-.32,.82,4.14,rise);
    for(const k of sides){
      const x=C+10.4*k;
      solid('sound',x,395.34,.52,6.19,soffit);
      solid('sound',x,404.36,.52,6.38,soffit);
      solid('curtain',C+7.97*k,397.54,1.57,.45,soffit-rise,rise);
      solid('rail',C+4.43*k,back.z1+.06,6.38,.12,back.y+1.03);
      for(const [dx,z] of [[3.18,397.11],[4.7,396.53],[5.99,395.36]])
        solid('cello',C+k*dx,z,1.05,1.04,1.73,rise);
      prop('bench',k<0?765:777,410,4);
    }
    route([760.5,397.5],[760.5,399.91],[764.5,399.91],[773,399.91],[781.5,399.91],
      [785.5,399.91],[785.5,409.67],[773,409.67],[760.5,409.67],[760.5,399.91]);
  }else{
    p.court=p.musicVoid;
    mask(...p.court);
    for(const k of sides){
      const x=C+9.32*k;
      feature(k<0?'西包厢':'东包厢',k<0?762:781,399,3,9);
      solid('rail',C+8.05*k,400.5,.11,17,1.07);
      for(let j=0;j<3;j++)bank(k<0?763:781,399+j*3,2,3,j,k,4);
      for(let j=0;j<4;j++)solid('divider',x,399+j*3,2.60,.09,.84);
    }
    solid('rail',C,409.05,16,.11,1.07);
    route([760.5,397.5],[760.5,410.5],[773,410.5],[785.5,410.5],[785.5,398.5],
      [785.5,410.5],[773,410.5],[760.5,410.5]);
  }
  finishPlan(p);
}

function musicHallStructure(b){
  const floors=b.floors.map((_,level)=>{
    const p=FloorPlans.generate(b,level);
    return floorLayout(p,(i,j)=>{
      const x=p.x0+i,z=p.y0+j;
      if(p.court&&x>=p.court[0]&&x<p.court[2]&&z<p.court[3])return 0;
      return 1;
    });
  });
  return {floors,bays:cornerBays({x0:b.x0,x1:b.x1+1,z0:b.y0,z1:b.y1+1})};
}
musicHallLayout.structure=musicHallStructure;
if(typeof module!=='undefined')module.exports=musicHallLayout;
