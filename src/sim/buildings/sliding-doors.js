// 滑门的局部开度同时驱动两扇门和接触面。世界坐标沿门轴旋转，保留内外侧偏距。
function slidingDoorPanels(doors,x,z,dt,l){
  const panels=[];
  for(const d of doors){
    const {g,vertical,owner}=d,h=g.width/2;
    const lateral=Math.abs(vertical?z-d.z:x-d.x),normal=Math.abs(vertical?x-d.x:z-d.z);
    const active=l===g.level&&lateral<h+1.1&&normal<3.72;
    if(owner.broken)continue;
    d.clock=active?.84:Math.max(0,d.clock-dt);
    d.k=Math.min(1,Math.max(0,d.k+(d.clock>0?3.95:-1.57)*dt));
    d.offset=h*.5+(h+.055)*CityMath.smooth01(d.k);
    if(l!==g.level||normal>5||lateral>g.width+1)continue;
    const {c:u,s:v,depth:b}=d;
    for(let side=-1;side<=1;side+=2){
      const a=side*d.offset;
      panels.push({owner,x:d.x+a*u+b*v,z:d.z-a*v+b*u,hw:h*.5,hd:.031,
        c:u,s:v,low:0,high:2.525});
    }
  }
  return panels;
}
