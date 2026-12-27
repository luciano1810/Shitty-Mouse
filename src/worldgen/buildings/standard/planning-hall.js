// 镜湖规划展览馆。楼号沿用旧馆，路北新地块和医院预留地共用原始地契。
const PlanningHall=(()=>{
  const id='bld-civic-park-124',hospital='bld-civic-park-125',shop='infill-0517';
  const parcels={
    [id]:[704,518,16,12,710,530,'S',3,'civic-park'],
    [shop]:[658,542,12,12,663,541,'N',2,'civic-park']
  };
  const halls=['港湾开埠','潮湾全景','轨道与桥梁','未来街区'];
  function register(b,registerFloors){
    b.planningHall=true;
    b.liveInterior=true;
    b.floorCount=halls.length;
    b.height=b.floorHeight*b.floorCount;
    Object.assign(b.style,{facade:'concrete',base:'#27515b',trim:'#f4eddb',accent:'#62c1b3',
      signColor:'#fff3d7',window:'ribbon',roof:'garden'});
    registerFloors(b,'standard');
    b.floors.forEach((f,i)=>{
      f.theme=halls[i];
      f.hours=[540,1080];
      // 固定散件位置并提前随楼层实例化，避开门线、楼梯与四座模型的环廊。
      f.loose=[[[1.38,10.59]],[[14.72,10.66]],[[1.51,8.76]],[[2.4,1.57]]][i]
        .map(([x,z])=>({kind:'carton',x:parcels[id][0]+x,z:parcels[id][1]+z}));
      f.tenant=f.publicKit+' · '+f.theme;
    });
  }
  // 预留范围只算旧地契。东侧两米巷道也要禁止自动摆放街具，保持可通行。
  function reserve(b,lots,ground,reserved,cols){
    // 入口花箱和东西两排行道树有单独的街具所有者，避免自动街景叠在上面。
    const [X,Z,W,D]=parcels[id];
    for(let z=Z;z<Z+D+2;z++)for(let x=X-2;x<X+W+2;x++){
      if(z>=Z+D||x<X||x>=X+W)reserved[z*cols+x]=1;
    }
    const [x0,y0,w,d]=lots[id];
    b.expansion={x0,y0,w,d,source:id};
    const end=b.x0===x0+w+2?b.x0:x0+w;
    for(let z=y0;z<y0+d;z++)for(let x=x0;x<end;x++){
      reserved[z*cols+x]=1;
      if(ground[z][x]!=='#')ground[z][x]=x<x0+w?'c':'a';
    }
  }
  // 首层中轴从南门直达横廊，二至四层围绕独立展台参观。沿用通用设备、家具和破坏系统。
  function furnish(p,b){
    p.planningHall=p.liveInterior=true;
    p.hours=b.floors[p.level].hours;
    p.stairs.rise=b.floorHeight;
    p.stairs.turnDepth=1.1295;
    p.elevator.doorHalf=.73;
    p.directoryLabels=b.floors.map(f=>f.label);
    const {level,w,h}=p,mid=Math.floor(w/2);
    p._rooms=[];
    p._featureRooms=[{x:0,y:0,w,h,kind:'gallery',label:halls[level],feature:true}];
    p.programLabel=halls[level];
    RoomLayout.buildOcc(p);
    const put=(kind,x,y,width=1,depth=1,extra)=>p._place(kind,x,y,width,depth,{extra:{galleryTitle:halls[level],...extra}});
    const exhibit=(key,x,y,width,depth)=>put('displayCase',x,y,width,depth,{diorama:key});
    if(!level){
      put('reception',2,7,3);
      put('planter',1,7);
      put('locker',2,0,2);
      exhibit('harbour',mid-2,1,5,2);
      put('bench',w-5,8,3);
      put('planter',w-2,8);
      put('bookshelf',w-5,0,2);
    }else{
      if(level===1){
        exhibit('bay',mid-3,6,6,4);
        put('bench',mid-2,1,4);
      }else if(level===2){
        exhibit('rail',mid-4,7,8,2);
        put('bench',2,2,2);
        put('bench',w-6,2,2);
        put('tv',mid-1,0,2);
      }else{
        exhibit('district',mid-2,6,4,3);
        for(const x of [3,w-6]){
          put('desk',x,1,3);
          put('chair',x+1,2,1,1,{flip:true});
        }
        put('bookshelf',mid-1,0,2);
      }
      put('planter',2,9);
      put('planter',w-3,9);
      if(level!==1)put('bench',mid-1,h-1,2,1,{flip:true});
    }
  }
  return {id,hospital,shop,parcels,halls,register,reserve,furnish};
})();
if(typeof module!=='undefined')module.exports=PlanningHall;
