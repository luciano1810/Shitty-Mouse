// 潮湾地下管网：地面井盖按城区接入，地下通道按独立里程铺设。
const SewerLayout=(()=>{
  // 海角站南端以外的直线隧道，排水管贴道床东侧。位置沿实际轨道里程计算。
  const stop=CITY3D.railStops.find(st=>st.id==='old');
  const track=CITY3D.railways.find(line=>line.id===stop.lineId);
  const railDoor={station:stop.id,line:track.id,s:stop.s+23.7,half:.50,edge:2.43,x:-38.6};
  const mouth=track.at(railDoor.s,-railDoor.edge);
  const SEWER_Y=mouth.y+RailSection.footing(railDoor.edge);
  // 地下里程独立于街面。前三条边连接老城原有的检修厅和三条支道。
  const HUB_R = 3.65, CORR_HW = 1.92, ROOM_R = 7.3, MOUTH = 6.94;
  const nodes = [
    ['oldtown', 0, 0],
    ['neighbor', 0, -30],
    ['commercial', 32, 0],
    ['building', -28, 0],
    ['residential-west', -18, 33],
    ['residential-mid', 20, 42],
    ['downtown', 64, -15],
    ['civic-park', 60, 31],
    ['industrial', 0, 70],
    ['waterfront', 100, 10],
    ['sail-north', 123, -29],
    ['sail-city', 139, 14],
    ['sail-quay', 127, 55],
    ['cape-village', 32, 94],
    ['cape-park', 73, 85],
    ['cape-strand', 102, 75],
    ['plant', 160, -19],
    ['cat-island', 202, 16]
  ].map(([id,x,z],index)=>({id,x,z,index,angles:[]}));
  const links = [
    [0,1], [0,2], [0,3], [1,3], [1,2], [3,4], [4,5], [4,8], [2,5], [2,6],
    [5,7], [5,8], [6,7], [6,9], [6,10], [7,9], [7,14], [8,13], [5,13], [9,10],
    [9,11], [9,12], [10,11], [10,16], [11,12], [11,16], [12,15], [13,14],
    [14,15], [16,17], [11,17]
  ];
  const edges = links.map(([i,j])=>{
    const a=nodes[i], b=nodes[j], dx=b.x-a.x, dz=b.z-a.z;
    const length=Math.hypot(dx,dz), yaw=Math.atan2(dx,dz);
    a.angles.push(yaw);
    b.angles.push(Math.atan2(-dx,-dz));
    return {a,b,length,yaw,ux:dx/length,uz:dz/length};
  });
  nodes[3].angles.push(-Math.PI/2);
  // 把梯子放在最宽的实墙中央，避开所有斜向洞口。
  for (const n of nodes) {
    n.angles.sort((a,b)=>a-b);
    let gap=0;
    n.walls=n.angles.map((a,i)=>{
      const b=n.angles[i+1] ?? n.angles[0]+Math.PI*2;
      if (b-a>gap) { gap=b-a; n.ladder=(a+b)/2; }
      return [a,b];
    });
  }
  const originX=mouth.x-railDoor.x, originZ=mouth.z;
  const pipeEnd=nodes[3].x-MOUTH;
  // 老城出生屋门口南侧保证有一个真实地面井盖入口
  const HOME_MANHOLE={tx:36,tz:27};

  function onEdge(e,x,z,width) {
    const dx=x-e.a.x, dz=z-e.a.z;
    const s=dx*e.ux+dz*e.uz;
    return s>=0 && s<=e.length && Math.abs(dx*e.uz-dz*e.ux)<=width;
  }

  function insideTunnel(x,z,pad=0) {
    if (x>=railDoor.x-.04 && x<=nodes[3].x && Math.abs(z)<=railDoor.half-.17-pad) return true;
    if (Math.max(Math.abs(x),Math.abs(z))<=HUB_R-pad ||
        (Math.abs(x)<=CORR_HW-pad && z>=0 && z<=11.2-pad)) return true;
    const radius=ROOM_R-.42-pad;
    for (let i=1;i<nodes.length;i++) {
      const n=nodes[i];
      if ((x-n.x)**2+(z-n.z)**2<=radius*radius) return true;
    }
    return edges.some(e=>onEdge(e,x,z,CORR_HW-pad));
  }

  function inChannel(x,z) {
    if (Math.abs(x)<.78 && z>2.2 && z<12) return true;
    return edges.some(e=>{
      if (!onEdge(e,x,z,.78)) return false;
      const along=(x-e.a.x)*e.ux+(z-e.a.z)*e.uz;
      return along>(e.a.index?7.42:2.2) && along<e.length-7.42;
    });
  }
  // 白帆北的核电站保留独立检修口。
  const plantExit={id:'plant',name:TIDE_SITE.plant.name,labelX:TIDE_SITE.plant.gate[0]+12,labelY:116,color:'#6bbfb8'};
  const exitZoneAt=(x,z)=>TIDE_SITE.plantZone(x,z)?plantExit:CITY3D.districtAt(x,z);

  return {railDoor,SEWER_Y,originX,originZ,pipeEnd,CORR_HW,ROOM_R,MOUTH,
    nodes,links,edges,HOME_MANHOLE,onEdge,insideTunnel,inChannel,plantExit,exitZoneAt};
})();
