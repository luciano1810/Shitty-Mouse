// 房间的连续碰撞按实景米制坐标生成。门口由共用门扇、楼梯井和站厅控制器接管。
function wanxinliPanels(p,wall,fixture){
  const l=p.level,high=p.ceilY-p.floorY;
  const block=(x,z,w,d,h=high,owner=null)=>wall(p,x,h/2,z,w,h,d,0,owner);
  const edge=(x,z,w,d)=>block(x,z,w,d,high,PartIndex.recordPanel(p,Math.floor(x),Math.floor(z),true));
  const cover=(x0,z0,x1,z1,holes=[])=>slabPanels3(x0,z0,x1,z1,holes,
    (a,b,c,d)=>p.slabs.push(slabBox3(a,b,c,d,p.ceilY,p.ceilY+.15)));
  const holes=verticalOpenings(p,l<p.stairs.last);
  const {greenWest,greenNorth,redNorth,redLanding}=StationEntry.wanxinli;
  const rail={parapet:true};
  if(p.court){
    if(l<3)holes.push(p.court);
    if(l){
      const [a,b,c,d]=p.court;
      for(const x of [a,c])block(x,(b+d)/2,.105,d-b,.94,rail);
      for(const z of [b,d])block((a+c)/2,z,c-a,.105,.94,rail);
    }
  }
  if(l<2){
    for(let x=196;x<211;x++){
      if(l||x!==203)edge(x+.5,80.12,1,.24);
      edge(x+.5,91.985,1,.03);
    }
    for(let z=80;z<92;z++)for(const x of [196.12,210.88])edge(x,z+.5,.24,1);
    cover(196,80,211,92,holes);
  }else if(l===2){
    block(196.12,86,.24,12);
    block(219.14,84.64,.24,9.28);
    block(206.61,91.985,21.22,.03);
    block(217.12,90.64,.22,2.72);
    block(207.63,80.12,23.26,.24);
    block(218.245,89.156,2.03,.24);
    cover(196,80,217.23,92,holes);
    cover(217.23,80,219.26,89.28);
  }else if(l===3){
    block(196.12,86,.24,12,.94,rail);
    block(206.5,80.12,21,.24,.94,rail);
    block(203.5,91.985,15,.03,.94,rail);
    // 实柱和背柜处不可越栏，北翼轻轨上方是完整玻璃幕墙。
    for(let i=0;i<=10;i++)block(196.18+3.078*i,80.18,.53,.6);
    for(let i=0;i<8;i++)block(197.683+i*3.19,80.603,.14,.14,1.87);
    for(let i=0;i<4;i++)block(196.18,81.53+3*i,.31,.32);
    for(const x of [196.18,201.12,205.96,210.89,217.2])block(x,91.82,.235,.28);
    block(221.9,80.12,10.35,.24);
    block(234.94,80.56,16,.62);
    block(242.94,84.37,.28,8.74);
    for(const x of [greenNorth.x0,greenNorth.x1])block(x,greenNorth.z,.75,.42);
    block(217.12,93.6,.22,8.8);
    block(211.09,94.94,.18,5.88);
    block(208.04,97.94,6.08,.32);
    block(221.92,97.94,9.84,.32);
    block(205.31,107.4,.46,19.6);
    block(215.93,116.84,21.86,.32);
    block(226.68,(greenWest.z1+117)/2,.37,117-greenWest.z1);
    cover(196,80,217.23,92,holes);
    cover(217.23,80,243,88.63);
    cover(211,92,217.23,97.6);
    cover(205,97.6,226.96,117);
  }else if(l===4){
    block(217.39,97.63,.25,7.18);
    block(redNorth.x0,redNorth.z,.61,.42);
    block((217.3+redLanding.x0)/2,94.15,redLanding.x0-217.3,.13);
    block((217.3+redNorth.x0)/2,101.24,redNorth.x0-217.3,.13);
    cover(217.3,redLanding.z,redNorth.x1,redNorth.z);
    block(217.28,85.83,.22,7.1);
    block(223.59,82.3,12.82,.16);
    // 梯厅南面贯通，只有西侧护栏分隔站厅与检修梯；东侧外廊从梯后通过。
    block(227.05,91.96,.1,1.92,1.06);
    block(227.05,94.29,.1,.34,1.06);
    block(230.12,83.65,.24,2.7);
    block(230.12,89.99,.24,5.98);
    block(231.89,89.75,.09,9.5,1.1);
    for(const z of [85.06,94.44])block(231,z,1.88,.09,1.1);
    block(228.5,94.44,3,.12,1.1);
    cover(217.2,81.68,230,89.34,holes);
    cover(227,89.34,230,94.5,holes);
  }else{
    for(const x of [217.35,230.04])block(x,91.13,.24,9.5);
    for(const z of [86.42,95.44])block(223.6,z,12.8,.28);
    cover(217.12,86.3,230,95.94);
  }
  if(l===3||l===4){
    for(const [a,b] of [[217.23,222.69],[224.37,l===3?226.9:227.1]])block((a+b)/2,89.2,b-a,.19,1.1);
  }
  for(const a of p.fittings)if(!a.key)fixture(p,a.x,a.z,a.w,a.d,a.low,a.h,0,a.round,a.chair?a:null);
  for(const o of p.objs){
    if(!(o.wanxinli||o.tray)||o.broken)continue;
    const k=o.wanxinli||o.tray,{x,z,y}=o.anchor,fit=p.fittings.find(a=>a.key===k);
    const w=fit?.w??(k==='weight'?.14:.56),d=fit?.d??(k==='weight'?.12:.48);
    const low=fit?.low??(k==='jam'?.02:k==='weight'?.69:k==='hammer'?.72:.95);
    const top=fit?.h??(k==='jam'?.19:k==='hammer'?2.85:y+.24);
    wall(p,x,(low+top)/2,z,w,top-low,d,0,o);
    o.roomBounds={x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,low,high:top};
  }
}
