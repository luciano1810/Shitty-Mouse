// 与大厅、演播室共用岗位、交接班、访客和离座逻辑。所有位置都来自房间图纸。
function policePeople(p,place,seatGuest){
  const {cx,cz}=PolicePlan,half=Math.PI/2,here=CITYGAME.current()?.plan===p;
  const point=(x,z)=>({x:(cx+x)*TILE,y:(cz+z)*TILE});
  const gate=p.level?point(-4.375,-2.63):point(-1,4.96);
  const gx=gate.x/TILE,gz=gate.y/TILE;
  gate.shiftVisible=()=>SpawnView.visible({x0:gx-.44,x1:gx+.44,z0:gz-.44,z1:gz+.44,top:2},p.floorY);
  const day=[465,1155],always=[0,1440];
  function assign(x,z,ang,title,line,hours=always){
    const X=cx+x,Z=cz+z;
    if(p.loss?.gap(Math.floor(X),Math.floor(Z))||here&&Math.hypot(rat.x/TILE-X,rat.y/TILE-Z)<.78)return;
    const n=place(X-p.x0,Z-p.y0,ang,line?'staff':'walker',title,line,line?'staff':'walker',0,true);
    if(!n)return;
    n.shiftDoor=gate;
    n.dutyHours=hours;
    if(line){
      Object.assign(n.look,{shirt:'#153657',pants:'#1c3344',accent:'#e6b15a',top:'uniform',
        topLabel:TOP_TYPES.uniform.label,phone:false,bag:false,apron:false,prop:'none',
        hatKind:'guardcap',hat:'#153657',hatColor:'#153657',pattern:'solid',stripes:false});
      n.look.sig=npcLookKey(n.look);
    }else{
      n.post=null;
      Object.assign(n.look,{shirt:title==='认领失物的街坊'?'#578f73':'#c57845',pants:'#223640',
        top:'shirt',topLabel:TOP_TYPES.shirt.label,prop:'none',pattern:'solid',hatKind:null,hat:null,
        apron:false,stripes:false,bag:false,phone:false});
      n.look.sig=npcLookKey(n.look);
    }
    return n;
  }
  function sit(key,title,line,hours=day){
    const {slot,x,z,ang}=p.seats[key+'-seat'],chair=p.slots[slot],table=p.slots[chair?.tableSlot];
    if(!chair||!table||npcObjGone(chair)||npcObjGone(table)||here&&Math.hypot(rat.x/TILE-x,rat.y/TILE-z)<.8)return;
    // 离座点放在键盘两侧的过道。被占用时换另一侧，不穿过桌面。
    for(const side of [1,-1]){
      const n=assign(x-cx+side*.86*Math.sin(ang),z-cz-side*.86*Math.cos(ang),ang,title,line,hours);
      if(!n)continue;
      seatGuest(n,{obj:chair,x:x*TILE,y:z*TILE,wreckKey:chair.wreckKey});
      Object.assign(n.post,{table,task:'edit'});
      Object.assign(n.post.seat,{publicSeat:false,keyY:.887,keyReach:.615});
      if(key.startsWith('radio-'))Object.assign(n.look,{prop:'headset',hat:null,hatKind:'none',hair:'#203344'});
      n.look.sig=npcLookKey(n.look);
      return;
    }
  }
  if(!p.level){
    const counter=p.objs.find(o=>o.fixtureName==='service');
    if(counter&&!counter.broken)for(const [x,title,line,hours] of [
      [-.608,'接警员','这里全天接警。你在哪儿丢的东西？',always],
      [4.55,'窗口民警','找失物请往东走，玻璃隔断后面有登记台。',day]]){
      const n=assign(x,-1.477,half,title,line,hours);
      if(n)n.post.fixture=counter;
    }
    assign(-4.681,3.366,half+.38,'值班民警','左手边取号，楼梯和电梯都在后面。');
    assign(-.904,1.383,-half,'报案人',null,[462,1048]);
    assign(13.112,1.06,-half,'认领失物的街坊',null,[524,1090]);
    sit('desk-0','失物登记员','落在公交上的雨伞，报一下车次和颜色。');
  }else if(p.level===1){
    sit('desk-0','物证保管员','交接要核对封条和编号。');
    assign(-3.841,.766,half-2.252,'档案员','采集室在东边。拍完照记得调取湿地档案。');
  }else if(p.level===2){
    for(const index of [0,2,3,6,8,10,14])sit('radio-'+index,index%2?'海事调度员':'接线员',
      index%2?'东岸救援艇待命，请报告船只方位。':'桥南收到，已通知最近的巡逻组。',[2,6,14].includes(index)?always:day);
    assign(-.26,1.45,half-1.348,'值班长','大屏上橙色的点就是我们的位置。');
    assign(13.871,3.443,half-3.458,'巡逻组长','简报室在玻璃隔断后面。',day);
  }else{
    assign(-.66,-3.84,half-.893,'海防民警','沿海图桌往东走，望远镜就在平台上。');
    sit('desk-1','瞭望员','海峡能见度良好。',always);
    assign(12.824,-5.111,-half,'观海的游客',null,[546,1116]);
  }
}
