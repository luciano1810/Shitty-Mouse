// 将水平楼板按井道的实际边界切成互不重叠的矩形。坐标均为世界格的边线。
function slabPanels3(x0,z0,x1,z1,openings,emit){
  function cut(l,t,r,b,i){
    if(r<=l || b<=t)return;
    for(;i<openings.length;i++){
      const hole=openings[i];
      const x=Math.max(l,hole[0]),z=Math.max(t,hole[1]);
      const u=Math.min(r,hole[2]),v=Math.min(b,hole[3]);
      if(x>=u || z>=v)continue;
      cut(l,t,r,z,i+1);
      cut(l,v,r,b,i+1);
      cut(l,z,x,v,i+1);
      cut(u,z,r,v,i+1);
      return;
    }
    emit(l,t,r,b);
  }
  cut(x0,z0,x1,z1,0);
}

// 与 CONTACT3 的有向盒格式相同，楼板只约束相机，不参与地面寻路。
function slabBox3(l,t,r,b,low,high){
  return {x:(l+r)/2,z:(t+b)/2,hw:(r-l)/2,hd:(b-t)/2,low,high,c:1,s:0};
}

function trimSlabs3(slabs,openings,affected){
  const remaining=[];
  for(const s of slabs){
    if(!affected(s)){remaining.push(s);continue;}
    slabPanels3(s.x-s.hw,s.z-s.hd,s.x+s.hw,s.z+s.hd,openings,
      (l,t,r,b)=>remaining.push(slabBox3(l,t,r,b,s.low,s.high)));
  }
  return remaining;
}
