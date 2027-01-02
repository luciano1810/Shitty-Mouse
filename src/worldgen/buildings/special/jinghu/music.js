// 北岸音乐厅保留原地契、章节地点与二层演出任务。井道的坐标相对新地契。
function musicHallDefinition(b,registerFloors){
  Object.assign(b,{musicHall:true,landmark:true,floorCount:3,height:14.36,
    shafts:{elevator:[1,1,3,3],stairs:[26,1,3,4]}});
  b.style.signText=b.name;
  registerFloors(b,'special','musicHall');
  const names=['票厅 · 湖景休息厅','交响乐厅 · 池座','楼座 · 侧包厢'];
  b.floors.forEach((f,i)=>{
    Object.assign(f,{label:(i+1)+'F',program:i?'club':'lobby',theme:names[i],tenant:names[i],
      y:i*3.2,height:i===2?3.6:3.2,work:null});
  });
}

// 音乐厅湖岸的坐阶与中央阶梯共用一套标高。这里返回城市地面查询使用的绝对高度。
const musicTerrace=(()=>{
  const parts=[],x=763.69,half=.77,first=415.545,depth=1.13,base=.066;
  for(let j=0;j<3;j++){
    const w=4.18+.31*j,z=first+depth*j,h=.96-j*.32;
    for(const k of [-1,1])parts.push({x:x+k*(half+w/2),z:z+depth/2,w,d:depth,y:h+.1,bench:true});
    for(let i=0;i<2;i++)parts.push({x,z:z+depth*(i+.5)/2,w:2*half,d:depth/2,y:h-.16*i+base});
  }
  const pool={x:782.24,z:416.52,w:10.91,d:5.43,r:1.26,rim:.268};
  function inPool(x,z,margin=0){
    const u=Math.abs(x-pool.x)-pool.w/2,v=Math.abs(z-pool.z)-pool.d/2;
    if(u>margin||v>margin)return false;
    const a=Math.max(0,u+pool.r),b=Math.max(0,v+pool.r);
    return a*a+b*b<=(pool.r+margin)**2;
  }
  function surfaceYAt(x,z){
    if(x<757||x>=788||z<412||z>=421)return null;
    for(const a of parts)if(Math.abs(x-a.x)<=a.w/2&&Math.abs(z-a.z)<=a.d/2)return a.y;
    const u=Math.abs(x-pool.x)-pool.w/2+pool.r,v=Math.abs(z-pool.z)-pool.d/2+pool.r;
    const dist=Math.hypot(Math.max(u,0),Math.max(v,0));
    if(dist<=pool.r)return dist>=pool.r-pool.rim?.42:.344;
    return base;
  }
  return {parts,base,pool,inPool,surfaceYAt};
})();
musicHallDefinition.surfaceYAt=musicTerrace.surfaceYAt;
musicHallDefinition.terrace=musicTerrace;
if(typeof module!=='undefined')module.exports=musicHallDefinition;
