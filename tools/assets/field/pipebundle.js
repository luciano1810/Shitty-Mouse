// views pipebundle-slide=37
// 同一宗实际施工地，从管口连续侧移到能看清垫木与邻垛的角度。
routes.pipebundle=()=>{
  const mid=(b,k)=>(b[k+'0']+b[k+'1'])*.5;
  const gap=(a,b)=>Math.max(a.x0-b.x1,b.x0-a.x1,a.z0-b.z1,b.z0-a.z1);
  let best;
  for(const f of CITY3D.fillers){
    if(f.kind!=='construction'||f.under||f.meta?.project||STREET_SPACE.reservedLot(f))continue;
    const parts=PartIndex.query(f.x0+f.w/2,0,f.y0+f.h/2,Math.hypot(f.w,f.h)/2,4)
      .filter(o=>o.family==='works'&&mid(o.box,'x')>=f.x0&&mid(o.box,'x')<f.x0+f.w&&
        mid(o.box,'z')>=f.y0&&mid(o.box,'z')<f.y0+f.h);
    const pile=parts.find(o=>o.type==='steelPipes');
    if(!pile)continue;
    const b=pile.box,x=mid(b,'x'),z=mid(b,'z'),alongX=b.x1-b.x0>b.z1-b.z0;
    const bricks=parts.filter(o=>o.type==='brickStack').sort((a,c)=>gap(b,a.box)-gap(b,c.box));
    if(!bricks.length)continue;
    for(const end of [-1,1])for(const side of [-1,1]){
      const at=(a,h,c)=>[x+(alongX?end*a:side*c),h,z+(alongX?side*c:end*a)];
      const eye=t=>at(2.91-1.33*t,1.025+1.125*t,.16+2.87*t);
      const aim=t=>at(.81*(1-t),.41,-.17*t);
      // 优先选没有板房、脚手架或围挡切入移动轨迹的方向，同时让相邻砖堆处于背景。
      const brick=bricks[0].box;
      let cost=gap(b,brick)+Math.abs(Math.max(b.x1-b.x0,b.z1-b.z0)-3)*3;
      cost+=side*(mid(brick,alongX?'z':'x')-(alongX?z:x))*.25;
      for(const t of [0,.5,1]){
        const p=eye(t),q=aim(t);
        if(p[0]<f.x0+.45||p[0]>f.x0+f.w-.45||p[2]<f.y0+.45||p[2]>f.y0+f.h-.45)cost+=80;
        for(const o of parts){
          if(o===pile)continue;
          const a=o.box;
          for(let j=0;j<10;j++){
            const [u,h,v]=p.map((n,i)=>n+(q[i]-n)*j/10);
            if(u>a.x0-.06&&u<a.x1+.06&&v>a.z0-.06&&v<a.z1+.06&&h>a.y0-.06&&h<a.y1+.06){
              cost+=16;break;
            }
          }
        }
      }
      if(!best||cost<best.cost)best={cost,eye,aim,at,f,pile,brick};
    }
  }
  if(!best)throw Error('no occupied construction site with steel pipes and brick stacks');
  const {at,eye,aim,pile,brick,f}=best;
  const [px,,pz]=at(-2.4,0,-1.34);
  CITYGAME.goto(px-.5,pz-.5);rat.inv=90;
  drive=t=>{
    Tide.fieldShot=frames===4?label+'-end':frames===18?label+'-angle':'';
    look(eye(t),aim(t),53);
  };
  drive(0);
  report=()=>{
    note('bundle',{site:[f.x0,f.y0,f.w,f.h],bounds:pile.box,nearestBrick:brick,
      separation:gap(pile.box,brick),start:eye(0),finish:eye(1)});
    check(gap(pile.box,brick)>.09,'pipe stack intersects adjacent bricks');
  };
};
