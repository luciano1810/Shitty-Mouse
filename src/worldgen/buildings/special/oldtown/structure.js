// 老城户型的外沿是半开区间。阁楼延伸到露台；老商场夹层由扶梯的独立框架承托。
function oldTownFrame(b){
  const {x0,z0,x1}=b;
  const home=b.kind==='house',z1=home?TERRACE.r1+1:b.z1;
  const w=x1-x0,d=z1-z0;
  const platforms=home?MAP.attic.objs:MAP.ground.objs;
  const links=platforms.filter(o=>['stairs','pipe','escalator','hole'].includes(o.kind)&&
    o.x>=x0&&o.x<x1&&o.y>=z0&&o.y<z1);
  const floors=b.floors.map(({level,y:base,mezzanine})=>{
    const slab=new Uint8Array(w*d);
    if(mezzanine){
      const s=OldStairs.shape(links.find(o=>o.kind==='escalator'));
      for(let j=0;j<d;j++)for(let i=0;i<w;i++){
        const {u,v}=OldStairs.local(s,x0+i+.5,z0+j+.5);
        if(u>=s.run&&u<s.run+s.deck&&Math.abs(v)<s.span)slab[j*w+i]=2;
      }
    }else{
      slab.fill(1);
      // 原有竖井和管道口不是一块可重复炸穿的地板，楼梯使用独立碰撞。
      for(const o of links)for(let j=o.y;j<o.y+o.h;j++)for(let i=o.x;i<o.x+o.w;i++)
        slab[(j-z0)*w+i-x0]=level?0:2;
    }
    return {x0,z0,w,d,slab,level,base,suspended:level>0};
  });
  return {floors,bays:cornerBays({x0,z0,x1,z1},()=>home)};
}
function oldTownSupports(b,grid){
  const {x0,z0}=b;
  return perimeterSupports({x0,z0,x1:b.x1-1,z1:b.z1-1},(x,z)=>grid[z][x]==='#');
}
