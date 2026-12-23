/* 车站垂直交通。a 指向街道，b 指向楼梯。轿厢、楼板开洞、踏步和
   角色脚下高度都使用城市规划里的同一组平台坐标。 */
const StationEntry=(function(){
  'use strict';
  const bottom=3.04,turn=6.53,outer=8.19,street=.13;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  // 以真实连廊的中心线投影到站厅边缘。换乘层从侧面接入，长连桥只在
  // 桥头留口。近站的转角紧贴站厅，护栏需一直退到转角平台的外缘。
  const layouts=new WeakMap();
  const passage={center:2.29,edge:3.23,half:1.25};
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
    const [lo,hi]=connected?span(-1.39,passage.edge+.04):span(-passage.half,passage.half);
    const [wellL,wellR]=span(-1.69,axial?outer+.18:1.69);
    const atWell=(a,b)=>a<wellR && b>wellL;
    // 弯道前后断面各量一次，雨棚和地下顶板均收到井壁外侧。
    function clearance(u){
      const p=local(u,st.exitDistance),n=local(u,st.exitDistance-1);
      return st.exitDistance-(p[toward]-face*1.65)/(p[toward]-n[toward]);
    }
    const edge=(a,b)=>atWell(a,b)?Math.min(clearance(a),clearance(b)):Infinity;
    // 连在一起的两块楼板可以斜着穿过。门口宽度不延伸到站台楼梯的洞口。
    const limit=sense>0?6-center:Infinity;
    const enter=t=>t>(connected?-1.06:-1.02) &&
      t<(connected?Math.min(st.id==='central-b'?2.99:2.79,limit-.24):1.02) && center+sense*t<5.80;
    // 两线斜交时，连廊会偏离梯井的局部轴。门槛和通行宽度按连廊
    // 自己的纵横向测量，长连桥远端仍能与站厅开口对齐。
    const bridge=(a,b,atDoor=false)=>{
      const depth=a*da+b*db;
      return depth>=(atDoor?length:axial?2.49:2.05) && depth<=length+.45 &&
        enter(face*(b*da-a*db));
    };
    q={lo,hi,connected,axial,face,edge,limit,enter,bridge,fromHall:u=>enter(sense*(u-center)),cut:(a,b)=>a<hi && b>lo};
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
  return {bottom,turn,outer,street,passage,layout,steps,footY};
})();
if(typeof module!=='undefined')module.exports=StationEntry;
