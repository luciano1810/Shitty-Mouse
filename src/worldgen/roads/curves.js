function roadCurves({region, east, south}){
  const {clamp} = CityMath;
  function projected(start,curves,spacing){
    if(!region)return alignment(start,curves,spacing);
    return alignment(region.project(start),curves.map(c=>c.map((u,i)=>i%2?south(u):east(u))),spacing);
  }
  function alignment(start, curves, spacing) {
    var pts=[{x:start[0],z:start[1]}];
    curves.forEach(function(c){
      var a=pts[pts.length-1], bx=c[0],bz=c[1],cx=c[2],cz=c[3],dx=c[4],dz=c[5];
      var n=Math.max(5,Math.ceil((Math.hypot(bx-a.x,bz-a.z)+Math.hypot(cx-bx,cz-bz)+Math.hypot(dx-cx,dz-cz))/(spacing||1.25)));
      for(var i=1;i<=n;i++) {
        var t=i/n, u=1-t;
        pts.push({x:u*u*u*a.x+3*u*u*t*bx+3*u*t*t*cx+t*t*t*dx,
                  z:u*u*u*a.z+3*u*u*t*bz+3*u*t*t*cz+t*t*t*dz});
      }
    });
    return pts;
  }
  // 按实际里程对弯道做对称加权，避免不同采样密度在拼接处产生折角。
  // 两端镜像延伸，固定坡脚和并道点，坡高和桥墩随后按新里程计算。
  function roundBends(pts,radius){
    if(!region)return pts;
    const last=pts.length-1,s=[0];
    for(let i=1;i<=last;i++)s.push(s[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));
    return pts.map((p,i)=>{
      if(!i||i===last)return p;
      let x=0,z=0,sum=0;
      for(const sign of [-1,1]){
        for(let j=i;j>=-last&&j<=2*last;j+=sign){
          const k=j<0?-j:j>last?2*last-j:j;
          const edge=j<0?0:j>last?last:null;
          const d=edge===null?s[k]:2*s[edge]-s[k];
          const t=(d-s[i])/radius;
          if(Math.abs(t)>=1)break;
          const span=k===0?2*s[1]:k===last?2*(s[last]-s[last-1]):s[k+1]-s[k-1];
          const w=(1-t*t)**3*span*(j===i ? .5 : 1);
          const q=pts[k];
          x+=w*(edge===null?q.x:2*pts[edge].x-q.x);
          z+=w*(edge===null?q.z:2*pts[edge].z-q.z);
          sum+=w;
        }
      }
      return {x:x/sum,z:z/sum};
    });
  }
  function easeGrade(t,blend) {
    /* 竖曲线首尾默认各占 18%，中间匀坡。 */
    t=clamp(t,0,1);
    var a=blend||.18;
    return (t<a?t*t/(2*a):t>1-a?1-a-(1-t)*(1-t)/(2*a):t-a/2)/(1-a);
  }
  return {projected, alignment, roundBends, easeGrade};
}
if(typeof module!=='undefined')module.exports=roadCurves;
