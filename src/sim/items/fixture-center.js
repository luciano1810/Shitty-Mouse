// 旧城平面中的 x、y 是物件矩形的左上角，以米计。模板以底部中心为原点。
function fixtureCenter(o){
  const w=o.w||1,h=o.h||1;
  // 网格只记录占地。薄墙边的家具、铰链和实体碰撞共用实际摆放中心。
  return {x:o.x+w/2+(o.insetX||0),z:o.y+h/2+(o.insetZ||0),w,h};
}

// 旧城装卸场和工地共用同一张局部高度网。模型、脚下采样和刚体三角面
// 都沿右上到左下这条对角线切分。边缘略埋入铺装，不产生竖直裙边。
const sandProfile=(()=>{
  const cache=new WeakMap();
  return o=>{
    if(cache.has(o))return cache.get(o);
    const {w,h,x,z}=fixtureCenter(o);
    const nx=w*10,nz=h*10,stride=nx+1,levels=[];
    const phase=(o.x*1.374+o.y*2.671)%(2*Math.PI);
    const {sin,cos,hypot,max,min,floor}=Math;
    let high=0;
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const u=i/nx*2-1,v=j/nz*2-1;
      const a=Math.atan2(v,u);
      const rim=.924+.042*sin(5*a+phase)+.026*cos(8*a-phase);
      const main=hypot((u-.065)*1.05,(v+.11)*1.08);
      const shoulder=hypot((u+.362)*1.09,v-.19);
      const apron=hypot(u-.39,v-.34);
      const cap=max(.556-.654*hypot(main,.127),.352-.562*hypot(shoulder,.106),.245-.52*apron);
      // 铲走一锹后留下的凹槽和两侧积砂。
      const cut=Math.abs(u-.217+.18*v);
      const gouge=max(0,1-Math.abs(v-.38)*2.63)*
        (.085*max(0,1-cut/.145)-.022*max(0,1-Math.abs(cut-.155)/.062));
      const ripple=.018*sin(11*u+phase+sin(7*v))+.009*sin(21*v-6*u)+.006*cos(29*u+23*v);
      const y=min(.61*(rim-hypot(u,v)),cap+ripple-gouge);
      const height=Math.fround(max(-.024,y));
      high=max(high,height);
      levels.push(height);
    }
    function sample(dx,dz){
      const u=(dx+w/2)*10,v=(dz+h/2)*10;
      if(u<=0||v<=0||u>=nx||v>=nz)return 0;
      const i=floor(u),j=floor(v),k=j*stride+i,s=u-i,t=v-j;
      const b=levels[k+1],c=levels[k+stride];
      return max(0,s+t<=1?levels[k]*(1-s-t)+s*b+t*c:
        levels[k+stride+1]*(s+t-1)+(1-t)*b+(1-s)*c);
    }
    const profile={x,z,w,h,nx,nz,stride,levels,high,sample};
    cache.set(o,profile);
    return profile;
  };
})();
