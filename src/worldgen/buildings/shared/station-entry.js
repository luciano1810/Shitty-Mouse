/* 车站垂直交通。a 指向街道，b 指向楼梯。轿厢、楼板开洞、踏步和
   角色脚下高度都使用城市规划里的同一组平台坐标。 */
const StationEntry=(function(){
  'use strict';
  const bottom=3.04,turn=6.53,outer=8.19,street=.13;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  // 以真实连廊的中心线投影到站厅边缘。换乘层从侧面接入，长连桥只在
  // 桥头留口。近站的转角紧贴站厅，护栏需一直退到转角平台的外缘。
  const layouts=new WeakMap();
  // 站口街面平台覆盖在道路之上，外侧一段仍由街区步行控制。
  const apron={back:1.36,front:4.48,left:-2.02,right:3.58,thickness:.132,strip:.036};
  // 独立出口和主站共用车站、票务和站台索引。只有各自的门槛、梯井和轿厢分开。
  const branchApron={back:1.36,front:3.16,left:-1.43,right:3.04,thickness:.132,strip:.036};
  const jinghu={
    stadium:{lo:-7.2,hi:-2.8,at:-6,half:2.2,color:'#dd812f'},
    music:{lo:-2.4,hi:1.2,at:-7.83,half:1.8,color:'#139879'},
    venue:{id:'bld-civic-park-128',level:3,x:645.34,z0:440.83,z1:444.53}
  };
  function mouth(st,u,v,pad=0){
    if(!st.branches)return null;
    const {stadium:w,music:n}=jinghu;
    if(u<w.at+1&&v>=w.lo+pad&&v<=w.hi-pad)return st.branches.stadium;
    if(v<n.at+1&&u>=n.lo+pad&&u<=n.hi-pad)return st.branches.music;
    return null;
  }
  // 折点的法线按夹角平分线伸长。末段收至 2.4 米，与梯井外前室等宽。
  function branchRows(entry){
    const pts=entry.route,half=jinghu[entry.branch].half;
    const legs=pts.slice(1).map(([x,z],i)=>{
      const [a,b]=pts[i],d=Math.hypot(x-a,z-b);
      return {dx:(x-a)/d,dz:(z-b)/d};
    });
    return pts.map(([x,z],i)=>{
      const a=legs[Math.max(0,i-1)],b=legs[Math.min(i,legs.length-1)];
      const div=1+a.dx*b.dx+a.dz*b.dz,r=i<pts.length-2?half:1.2;
      const nx=-(a.dz+b.dz)/div,nz=(a.dx+b.dx)/div;
      return {x,z,r,nx,nz,at:d=>({x:x+nx*d,z:z+nz*d})};
    });
  }
  // 东湾站的入口搭在弯道人行道上。面砖与盲道一起高出路缘，井内楼层不动。
  const apronTop=hub=>hub?.id==='bay'?.154:street;
  function apronY(a,b,hub){
    if(a<apron.back||a>apron.front||b<apron.left||b>apron.right)return null;
    const guide=a<=4.47&&((a>=1.51&&Math.abs(b)<=.08)||Math.abs(b-2.22)<=.08||
      (Math.abs(a-1.72)<=.105&&Math.abs(b)<=.47));
    return apronTop(hub)+(guide?apron.strip:0);
  }
  // 仅给入口覆盖的街格建索引。斜站和镜像站最后都按本地轴精确取样。
  function apronSampler(city){
    const index=new Map();
    for(const hub of city.stationIndex.entries){
      const corners=[],area=hub.branch?branchApron:apron;
      for(const a of [area.back,area.front])for(const b of [area.left,area.right])
        corners.push(city.entryPoint(hub,a,b));
      const xs=corners.map(p=>p.x),zs=corners.map(p=>p.z);
      for(let z=Math.floor(Math.min(...zs));z<=Math.max(...zs);z++)
        for(let x=Math.floor(Math.min(...xs));x<=Math.max(...xs);x++)
          index.set(z*city.COLS+x,hub);
    }
    return (x,z)=>{
      const hub=index.get(Math.floor(z)*city.COLS+Math.floor(x));
      if(!hub||hub._entryRuined)return null;
      const {a,b}=city.entryLocal(hub,x,z);
      if(hub.branch&&(a>branchApron.front||b<branchApron.left||b>branchApron.right))return null;
      return apronY(a,b,hub);
    };
  }
  const passage={center:2.29,edge:3.23,half:1.25};
  // 板边用未经缩进的世界坐标。法向指向商场，只有步行时才扣除两端的门柱余量。
  function opening(edge,nx,nz,hall=false,start=.26,end=start){
    const lo=(nx?edge.z0:edge.x0)+start,hi=(nx?edge.z1:edge.x1)-end;
    return {...edge,nx,nz,hall,
      distance:(x,z)=>nx?nx*(x-edge.x):nz*(z-edge.z),
      spans:(x,z)=>nx?z>=lo&&z<=hi:x>=lo&&x<=hi,
      margin:(x,z)=>nx?Math.min(z-lo,hi-z):Math.min(x-lo,hi-x)};
  }
  const wanxinli={
    north:opening({x0:222.69,x1:224.37,z:89.34},0,-1),
    east:opening({x:227.07,z0:92.85,z1:94.10},1,0,false,.21),
    greenNorth:opening({x0:227.12,x1:242.35,z:88.63},0,-1,true,.5),
    greenWest:opening({x:227.11,z0:98,z1:102.8},-1,0,true),
    // 南翼的同一块板连续贴着梯厅南沿、连桥西沿和 R 厅北沿，两个内角不设柱。
    redLanding:opening({x0:222.66,x1:224.42,z:94.09},0,1,false,.26,0),
    redWest:opening({x:224.42,z0:94.09,z1:101.31},-1,0,false,0),
    redNorth:opening({x0:218.6,x1:224.42,bridgeEnd:226.74,z:101.31},0,-1,true,.43,0)
  };
  const greenDoors=[wanxinli.north,wanxinli.greenNorth,wanxinli.greenWest];
  const redDoors=[wanxinli.north,wanxinli.east,wanxinli.redLanding,wanxinli.redWest,wanxinli.redNorth];
  function wanxinliGate(id,x,z,dx=0,dz=0){
    if(id!=='west'&&id!=='west-g')return null;
    let best=null,depth=.76;
    for(const gate of id==='west'?redDoors:greenDoors){
      if(!gate.spans(x,z))continue;
      if((dx||dz)&&gate.nx*dx+gate.nz*dz<=0)continue;
      const d=Math.abs(gate.distance(x,z));
      if(d<=depth){best=gate;depth=d;}
    }
    return best;
  }
  // 新湾城两层的步行和镜头共用门槛。下层的门槛在超市楼梯顶端。
  const doors={west:redDoors,'west-g':greenDoors};
  function bayDoor(id){
    if(!doors[id]){
      const {x,half,top}=id==='central'?{x:newBayTree.x,half:1.68,top:224.42}:newBayMarketSteps;
      doors[id]=[opening({x0:x-half,x1:x+half,z:top,x,half},0,1,true,0)];
    }
    return doors[id][0];
  }
  // 站厅与商场从两侧使用同一处净开口。视线贴近门柱时逐渐缩短可伸出门的距离。
  function openingView(id,x,z,dx,dz,reach,side=1,lag=0){
    if(!doors[id]&&(id==='central'||id==='central-b'))bayDoor(id);
    let hit=null,first=reach;
    for(const gate of doors[id]||[]){
      const along=dx*gate.nx+dz*gate.nz;
      if(along*side<=0)continue;
      // 从车站退回商场的头几帧，跟随点可能仍在门外。只补偿当前跟随距离，
      // 门柱净宽和站厅内碰撞仍按原来的射线检测。
      const distance=gate.distance(x,z);
      if(distance*side>lag)continue;
      const t=Math.max(0,-distance/along);
      if(t>=first)continue;
      const px=x+dx*t,pz=z+dz*t;
      let gap=gate.margin(px,pz);
      // 斜看 5F 门洞时，射线在站墙和商场门框的两端都必须留在开口内。
      if(id==='central'){
        const back=clamp((gate.z-.31-z)/dz,0,reach);
        gap=Math.min(gap,gate.margin(x+dx*back,gate.z-.31));
      }
      // R 厅北侧从商场一直敞开到连桥东栏。控制权交界处没有门柱。
      if(gate===wanxinli.redNorth&&px>gate.x1-.53)gap=gate.bridgeEnd-px;
      if(gate===wanxinli.redWest&&pz>gate.z1-.53&&pz<=gate.z1)gap=.53;
      if(gap<0)continue;
      const mix=clamp(gap/.53,0,1);
      hit={gate,extra:mix*mix*(3-2*mix),at:t};first=t;
    }
    return hit;
  }
  // 行人跨门与镜头跨门按同一条轨道中心线取站厅坐标及切线。
  function hallLocal(st,line,x,z){
    let u=st.exitU;
    for(let i=0;i<3;i++){
      const p=line.at(st.s+u);
      u+=(x-p.x)*p.dx+(z-p.z)*p.dz;
    }
    const p=line.at(st.s+u);
    return {u,v:(z-p.z)*p.dx-(x-p.x)*p.dz,c:p.dx,s:p.dz};
  }
  function layout(city,st){
    // 共站的反向里程没有独立梯井，沿用实体站厅的开口。
    st=city.stationIndex.physical(st);
    let q=layouts.get(st);
    if(q)return q;
    const hub=city.stationIndex.hubOf(st);
    const rail=city.stationIndex.lineOf(st);
    // 并排的两座站台共用中间梯井。若另一条线从正面接入，整座
    // 转角平台（含电梯开门方向）沿 a 轴镜像，不能用侧向连廊近似。
    const door=st.door,length=Math.hypot(door.a,door.b);
    const axial=Math.abs(door.a)>=Math.abs(door.b),face=axial && door.a>0?1:-1;
    const da=door.a/length,db=door.b/length;
    const toward=axial?'a':'b',along=axial?'b':'a';
    const local=(u,v)=>{
      const p=rail.at(st.s+u,v*st.side);
      return city.entryLocal(hub,p.x,p.z);
    };
    const center=st.exitOffset||0;
    const sense=Math.sign(local(center+.5,st.exitDistance)[along])*(axial?1:-1);
    const connected=st.exitDistance-7.69<passage.edge+.25;
    const span=(lo,hi)=>sense>0?[center+lo,center+hi]:[center-hi,center-lo];
    const [lo,far]=connected?span(-1.39,passage.edge+.04):span(-passage.half,passage.half);
    // 侧式站台在梯前接回闸机端栏，站厅开口和行走边界都止于这道栏杆。
    const stairEnd=st.island?6:5.58,hi=st.island?far:Math.min(far,stairEnd);
    const [wellL,wellR]=span(-1.69,axial?outer+.18:1.69);
    const atWell=(a,b)=>a<wellR && b>wellL;
    // 弯道前后断面各量一次，雨棚和地下顶板均收到井壁外侧。
    function clearance(u){
      const p=local(u,st.exitDistance),n=local(u,st.exitDistance-1);
      return st.exitDistance-(p[toward]-face*1.65)/(p[toward]-n[toward]);
    }
    const edge=(a,b)=>atWell(a,b)?Math.min(clearance(a),clearance(b)):Infinity;
    // 连在一起的两块楼板可以斜着穿过。门口宽度不延伸到站台楼梯的洞口。
    const limit=sense>0?stairEnd-center:Infinity;
    const enter=t=>t>(connected?-1.06:-1.02) &&
      t<(connected?Math.min(st.id==='central-b'?2.99:2.79,limit-.24):1.02) && center+sense*t<stairEnd-(st.island?.2:.38);
    // 两线斜交时，连廊会偏离梯井的局部轴。门槛和通行宽度按连廊
    // 自己的纵横向测量，长连桥远端仍能与站厅开口对齐。
    const bridge=(a,b,atDoor=false)=>{
      const depth=a*da+b*db;
      return depth>=(atDoor?length:axial?2.49:2.05) && depth<=length+.45 &&
        enter(face*(b*da-a*db));
    };
    q={lo,hi,connected,axial,face,edge,limit,stairEnd,enter,bridge,fromHall:u=>enter(sense*(u-center)),cut:(a,b)=>a<hi && b>lo};
    layouts.set(st,q);
    return q;
  }
  // 单跑的踏步数由楼高决定。脚落在踏面上，只有跨过踏步前缘时抬脚。
  const steps=rise=>Math.ceil(Math.abs(rise)/.366);
  function footY(from,to,b){
    const n=steps(to-from),t=clamp((b-bottom)/(turn-bottom),0,1)*n;
    const j=Math.round(t),k=clamp(.5+(t-j)/.68,0,1);
    return from+(to-from)*.5*(j-.5+k*k*(3-2*k))/n;
  }
  return {bottom,turn,outer,street,apron,apronTop,apronY,apronSampler,passage,wanxinli,wanxinliGate,bayDoor,openingView,hallLocal,layout,steps,footY,
    branchApron,jinghu,mouth,branchRows};
})();
if(typeof module!=='undefined')module.exports=StationEntry;
