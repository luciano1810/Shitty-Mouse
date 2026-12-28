// 将街面撞击定位到实际外墙，角柱与墙段共用同一格号。两处曲面立面由场馆提供实测位置。
function wallLayout({corner,closest,hasPane}){
  const bearingCache=new WeakMap();
  // 沿实际临街边界取可拆墙板。跨路屋盖的包围盒不能替代落地墙。
  const edges=new WeakMap();
  function stadiumEdge(b,x,z,lv){
    if(!edges.has(b)){
      const cells=new Set(b.groundCells.map(([u,v])=>u+v*2048)),list=[];
      for(const [u,v] of b.groundCells)for(const [nx,nz] of [[1,0],[0,1],[-1,0],[0,-1]]){
        if(cells.has(u+nx+(v+nz)*2048))continue;
        list.push({id:b.id,x:u,z:v,nx,nz,cx:u+.5+nx*.5,cz:v+.5+nz*.5});
      }
      edges.set(b,list);
    }
    let best,d=Infinity;
    for(const q of edges.get(b)){
      const dist=(q.cx-x)**2+(q.cz-z)**2;
      if(dist<d){best=q;d=dist;}
    }
    return {...best,lv,base:b.floors[lv+(b.streetLevel||0)]?.y||0};
  }
  // 外围承重墙标记（默认 1F 四角外围；每处承重角覆盖相邻两条外墙端格，从任一街侧炸毁均计为该承重角损毁）。
  function bearingInfo(b){
    let info=bearingCache.get(b);
    if(info)return info;
    info=wallSupports();
    const {bind}=info;
    if(b.hospital){
      const [u,v,width]=HospitalPlan.glass(b.hospitalWest,0);
      for(const [label,dx] of [['w',-1],['e',1]])for(const [side,dz] of [['n',-1],['s',1]]){
        const face=new Set();
        for(const q of HospitalPlan.panels(b.hospitalWest,0)){
          const x=(q.cx-HospitalPlan.cx-u)*dx,z=(q.cz-HospitalPlan.cz-v)*dz;
          if(x<0||z<0)continue;
          face.add(BuildingDamage.key(0,q.x,q.z));
          if(Math.abs(x-width/2+1)<.78)bind(side+label,q.x,q.z);
        }
        info.faces.push([...face]);
      }
    }else if(b.skyline){
      const {site}=SkylinePlan.get(b);
      for(const [label,dx] of [['w',-1],['e',1]])for(const [side,dz] of [['n',-1],['s',1]]){
        const face=SkylinePlan.panels(b,0).filter(q=>(q.cx-site.x)*dx>=0&&(q.cz-site.z)*dz>=0);
        const project=q=>(q.cx-site.x)*dx+(q.cz-site.z)*dz;
        const max=Math.max(...face.map(project));
        for(const q of face)if(project(q)>max-1.05)bind(side+label,q.x,q.z);
        info.faces.push([...new Set(face.map(q=>BuildingDamage.key(0,q.x,q.z)))]);
      }
    }else if(b.tvTower||b.policeStation||b.museum){
      // 椭圆基座按四道斜向肋定位，避开地契矩形的空角。
      const {cx,cz,panels}=b.policeStation?PolicePlan:b.museum?MuseumPlan:TVTowerPlan;
      for(const [label,dx] of [['w',-1],['e',1]])for(const [side,dz] of [['n',-1],['s',1]]){
        const face=new Set();
        for(const q of panels(0)){
          if((q.cx-cx)*dx<0||(q.cz-cz)*dz<0)continue;
          face.add(BuildingDamage.key(0,q.x,q.z));
          if(Math.abs(q.cx-cx-dx*(b.policeStation?17.1-1.5*dx:b.museum?18.2:6.9))<1.05)bind(side+label,q.x,q.z);
        }
        info.faces.push([...face]);
      }
    }else if(b.stadium){
      for(const [id,x,z] of [['nw',583,428],['ne',626,422],['sw',583,453],['se',631,459]]){
        for(const dx of [-1,0,1]){
          const q=stadiumEdge(b,x+dx,z,0);bind(id,q.x,q.z);
        }
      }
    }else if(b.newBay){
      for(const [label,x] of [['w',b.x0+7],['e',b.x1-7]])for(const [end,z] of [['n',b.y0],['s',b.y1]])
        for(const offset of [-1,0,1])bind(label+end,x+offset,z);
    }else if(b.marina){
      // 弧形幕墙转角由两片相邻、破坏编号不同的实际玻璃组成。
      for(const [id,cx,cz] of [['nw',b.x0,b.y0],['ne',b.x1,b.y0],['sw',b.x0,b.y1],['se',b.x1,b.y1]])
        for(const h of corner(cx,cz))bind(id,h.x,h.z);
    }else if(b.airport){
      info=perimeterSupports({x0:b.x0,x1:b.x1,z0:b.y0,z1:b.y1},
        (x,z)=>hasPane(0,x,z));
    }else{
      const {x0,x1,y0:z0,y1:z1,entrance:e}=b;
      info=perimeterSupports({x0,x1,z0,z1,fallback:true},(x,z,nx,nz)=>!e||e.x!==x+nx||e.y!==z+nz);
    }
    info.perimeterCells=[...new Set(info.faces.flat())];
    info.total=info.zones.size||4;
    bearingCache.set(b,info);
    return info;
  }
  function edge(b,x,z,lv){
    if(b.skyline)return SkylinePlan.nearest(b,lv,Math.floor(x)+.5,Math.floor(z)+.5);
    if(b.hospital)return HospitalPlan.nearest(b.hospitalWest,lv,Math.floor(x)+.5,Math.floor(z)+.5);
    if(b.tvTower||b.policeStation||b.museum)return (b.policeStation?PolicePlan:b.museum?MuseumPlan:TVTowerPlan).nearest(lv,Math.floor(x)+.5,Math.floor(z)+.5);
    if(b.stadium)return stadiumEdge(b,Math.floor(x)+.5,Math.floor(z)+.5,lv);
    if(b.marina)return closest(lv,x,z);
    x=clamp(Math.floor(x),b.x0,b.x1);z=clamp(Math.floor(z),b.y0,b.y1);
    const d=Math.min(x-b.x0,b.x1-x,z-b.y0,b.y1-z);
    let nx=0,nz=0;
    if(d===x-b.x0){x=b.x0;nx=-1;}
    else if(d===b.x1-x){x=b.x1;nx=1;}
    else if(d===z-b.y0){z=b.y0;nz=-1;}
    else {z=b.y1;nz=1;}
    if(nx)z=clamp(z,b.y0+1,b.y1-1);
    else x=clamp(x,b.x0+1,b.x1-1);
    const base=b.wanxinli?b.floors[lv].y:lv*(b.floorHeight||3.2);
    return {x,z,nx,nz,cx:x+.5+nx*.5,cz:z+.5+nz*.5,id:b.id,lv,base};
  }
  // 在转角附近可能同时碰到两面墙。比较到实际墙段的距离，不把冲击点先吸到整格。
  function nearestPanel(b,x,z,lv){
    if(b.skyline)return SkylinePlan.nearest(b,lv,x,z);
    if(b.hospital)return HospitalPlan.nearest(b.hospitalWest,lv,x,z);
    if(b.tvTower||b.policeStation||b.museum)return (b.policeStation?PolicePlan:b.museum?MuseumPlan:TVTowerPlan).nearest(lv,x,z);
    if(b.stadium)return stadiumEdge(b,x,z,lv);
    const left=x<=b.x0+b.w/2,top=z<=b.y0+b.d/2;
    const px=clamp(x,b.x0+1,b.x1),pz=clamp(z,b.y0+1,b.y1);
    const dx=x-(left?b.x0:b.x1+1),dz=z-(top?b.y0:b.y1+1);
    return dx*dx+(pz-z)**2<=dz*dz+(px-x)**2
      ?edge(b,left?b.x0:b.x1,Math.min(pz,b.y1-1),lv)
      :edge(b,Math.min(px,b.x1-1),top?b.y0:b.y1,lv);
  }
  function adjacent(b,h,span,visit){
    if(b.skyline||b.hospital||b.tvTower||b.policeStation||b.museum){
      const seen=new Set();
      for(const p of b.skyline?SkylinePlan.panels(b,h.lv):b.hospital?HospitalPlan.panels(b.hospitalWest,h.lv):(b.policeStation?PolicePlan:b.museum?MuseumPlan:TVTowerPlan).panels(h.lv)){
        if(Math.hypot(p.cx-h.cx,p.cz-h.cz)>span+.5)continue;
        const key=p.x+p.z*2048;
        if(!seen.has(key)){visit(p.x,p.z);seen.add(key);}
      }
      return;
    }
    for(let k=-span;k<=span;k++){
      const x=h.x+h.nz*k,z=h.z+h.nx*k;
      if(h.nx?(z<=b.y0||z>=b.y1):(x<=b.x0||x>=b.x1))continue;
      // 主入口的玻璃门单独碰撞、破损和计价。
      if(!h.lv&&b.entrance?.x===x+h.nx&&b.entrance.y===z+h.nz)continue;
      if(b.airport&&!hasPane(h.lv,x,z))continue;
      visit(x,z);
    }
  }
  return {bearingInfo,edge,nearestPanel,adjacent};
}
