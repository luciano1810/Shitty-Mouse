// 展台、工作人员和参观者沿用普通楼层的排班、坐席、受惊与复位流程。
// 设计模型中的比例人物不进入游戏。用楼层局部坐标给真实 NPC 分配岗位。
function planningHallPeople(p,place,seatGuest){
  const {x0,y0,level}=p,half=Math.PI/2;
  const point=(x,z)=>({x:(x0+x)*TILE,y:(y0+z)*TILE});
  const gate=level?point(1.16,2.97):point(p.exit.gx+.5,p.h-.47);
  const gx=gate.x/TILE,gz=gate.y/TILE;
  const edge={x0:gx-.47,x1:gx+.47,z0:gz-.47,z1:gz+.47,top:2.05};
  gate.shiftVisible=()=>SpawnView.visible(edge,p.floorY);
  const here=CITYGAME.current()?.plan===p;
  function assign(x,z,ang,kind,role,line){
    if(here&&Math.hypot(rat.x/TILE-x0-x,rat.y/TILE-y0-z)<.9)return;
    const n=place(x,z,ang,kind,role,line,line?'host':'tourist',0,true);
    if(!n)return;
    n.dutyHours=p.hours;
    n.shiftDoor=gate;
    if(line){
      Object.assign(n.look,{shirt:'#176763',accent:'#e3b16d',phone:false});
      n.look.sig=npcLookKey(n.look);
    }
    return n;
  }
  function visit(x,z,ang,stops){
    const n=assign(x,z,ang,'tourist','参观者',null);
    if(!n)return;
    const points=[{...point(x,z),ang,wait:5,action:'photo'}];
    for(const [u,v,a] of stops){
      const dest=point(u,v);
      if(CONTACT3.blocked(dest.x,dest.y,11,0,1.65))break;
      points.push({...dest,ang:a,wait:4,action:'survey'});
    }
    if(points.length<2){n.post=null;return;}
    for(let j=points.length-2;j>0;j--)points.push({...points[j]});
    Object.assign(n.post,{type:'stroll',points,index:1,pace:32+n.seed%9});
  }
  function station(x,z,ang,role,line,obj){
    if(!obj||npcObjGone(obj))return;
    const n=assign(x,z,ang,'staff',role,line);
    if(n)n.post.fixture=obj;
    return n;
  }
  const model=p.objs.find(o=>o.diorama);
  if(level===0){
    station(3.46,6.49,half,'咨询员','二楼是潮湾市沙盘，电梯在左边，右手边可以走楼梯。',p.objs.find(o=>o.kind==='reception'));
    station(11.63,2.54,Math.PI,'开埠史讲解员','两艘客轮停靠的地方，就是早期骑楼街的码头。',model);
    visit(8.27,3.73,-half,[[6.71,3.73,-half]]);
    visit(9.73,8.57,-half,[[9.73,6.64,-half]]);
  }else if(level===1){
    station(4.27,7.56,0,'沙盘讲解员','找到镜湖了吗？橙色小楼是我们所在的展览馆，金色细塔是中央电视塔。',model);
    visit(12.18,7.7,Math.PI,[[12.18,9.6,Math.PI]]);
    visit(6.19,5.04,half,[[9.37,5.04,half]]);
    visit(8.31,10.78,-half,[[10.91,10.78,-half]]);
  }else if(level===2){
    station(3.34,8.28,0,'交通展讲解员','沿着轨道看过去，列车会从两座索塔之间穿过。',model);
    visit(12.82,7.63,Math.PI,[[12.82,5.94,Math.PI]]);
    visit(7.65,6.05,half,[[5.37,6.05,half]]);
  }else{
    for(const chair of p.objs.filter(o=>o.kind==='chair')){
      const desk=p.objs.find(o=>o.kind==='desk'&&o.x+1===chair.x);
      if(!desk||npcObjGone(desk)||npcObjGone(chair))continue;
      const x=chair.x+.5-x0,z=chair.y+.5-y0;
      if(here&&Math.hypot(rat.x/TILE-x0-x,rat.y/TILE-y0-z)<.85)continue;
      const n=station(x,z+.87,-half,'规划设计师',x<8?'桥面接着两岸的步道，沿水街可以走到每一栋楼。':'你看模型上的平屋顶，都给花园留了位置。',desk);
      if(!n)continue;
      // 与演播室剪辑台相同，使用本层物件引用。预览相邻层时全局楼层仍是出发层，
      // 不能用座椅种子去那里寻找这把椅子。换层后的重新绑定由 RoomShifts 负责。
      seatGuest(n,{...point(x,z),obj:chair,wreckKey:chair.wreckKey});
      Object.assign(n.post,{table:desk,task:'edit'});
      Object.assign(n.post.seat,{publicSeat:false,keyY:.899,keyReach:.652});
      Object.assign(n.look,{phone:false,prop:'none',bag:false});
      n.look.sig=npcLookKey(n.look);
    }
    visit(10.87,7.32,Math.PI,[[10.87,9.45,Math.PI]]);
    visit(4.68,7.84,0,[[4.68,5.64,0]]);
  }
}
