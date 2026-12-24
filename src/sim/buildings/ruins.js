// 坍塌方向决定主堆落在哪一侧。楼板的高差、断边与下方通道在落地时确定，
// 之后切换远近景、离开和重访使用相同的物件及剖面。
function ruinStructure(b,x,z,yaw,base,direction){
  const seed=CityMath.hashStr(b.id+'|'+x+'|'+z),random=CityMath.mulberry32(seed);
  const {sin,cos,min,max,abs,PI}=Math;
  const between=(a,b)=>a+(b-a)*random();
  const high=b.height||b.floorCount*3.2;
  const height=min(11.8,.81+high*between(.15,.25));
  const parts=[];
  const point=(u,v)=>[x+cos(yaw)*u+sin(yaw)*v,z-sin(yaw)*u+cos(yaw)*v];
  // 在地块的长短轴之间换向，不让斜向倾覆把整片残骸推出地界。
  const quarter=direction==null?Math.floor(random()*4):Math.round((PI/2-direction-yaw)/(PI/2));
  const angle=yaw+quarter*PI/2,side=random()<.5?-1:1;
  const [w,d]=quarter%2?[b.d,b.w]:[b.w,b.d];
  const site={id:b.id,x,z,w:b.w,d:b.d,point,base,yaw,high,height,parts,seed,
    style:b.style,old:b.district==='oldtown'};
  const halfW=w*.47,halfD=d*.47;
  function part(name,type,u,v,width,depth,low,top,turn=0,rise=0){
    const wx=x+cos(angle)*u+sin(angle)*v,wz=z-sin(angle)*u+cos(angle)*v;
    const id=b.id+'/'+name;
    const o={id,site:b.id,name,type,family:'ruin',scope:'street',broken:false,fragments:[],
      x:wx,z:wz,w:width,d:depth,low:base+low,top:base+top,yaw:angle+turn,rise};
    o.solidShape=ContactMath.shape(o,wx,wz,width,depth,o.low,o.top,o.yaw,false);
    if(type==='stonePile'||type==='stoneSlab')o.edges=fracturedEdges(o,random);
    parts.push(o);
    return o;
  }
  if(w<4||d<4){
    part('wall','stoneWall',0,0,w*.68,.38,0,1.8);
    return site;
  }
  const gap=min(1.27,w*.115),post=min(.32,gap*.28),clear=gap-post;
  const tunnelZ=halfD*between(.41,.7),length=min(between(1.28,2.66),halfD*.55);
  const slab=part('lintel','stoneLintel',0,tunnelZ,2*gap,length,.343,between(.62,.84));
  slab.supportedBy=[-1,1].map(sign=>
    part('cheek'+sign,'stonePier',sign*(clear+post*.5),tunnelZ,post,length,0,.344));

  // 一块贴地的斜板搭在折断的平台上，两者接缝等高，进出端不堆放大件。
  const width=min(between(1.55,2.72),(halfW-gap)*.77);
  const lane=side*between(gap+width*.56,halfW-width*.55);
  const deep=min(between(1.35,3.05),halfD*.51);
  const crest=max(-halfD+deep,min(-.18*d,halfD-6.8)),run=min(between(5.35,6.12),halfD-crest-.55);
  const deck=run*.19+.035;
  const landing=part('landing','stoneSlab',lane,crest-deep*.5,min(width*1.13,halfW-gap),deep,0,deck);
  const ramp=part('ramp','stoneSlab',lane,crest+run*.5,width,run,0,deck,0,deck-.035);
  const turn=between(-.26,.26),wallZ=between(.18,.32)*d;
  const wallX=-side*(halfW+gap)*.5,space=halfW-gap-.38;
  const tall=high>16,frame=tall||b.style?.facade==='metal'||b.style?.facade==='glass';
  const wallH=min(10.6,(frame?1.6:1.08)+height*between(.62,1.22));
  const bay=min(space,between(4.1,8.3)),leg=min(bay*.47,frame?between(.36,.72):between(.89,2.24));
  function upright(name,at,width,depth,low,top){
    return part(name,'stoneWall',wallX+cos(turn)*at,wallZ-sin(turn)*at,width,depth,low,top,turn);
  }
  const wallD=between(.27,.49);
  const wall=upright('wall',(leg-bay)*.5,leg,wallD,0,wallH);
  if(bay>2.9){
    const end=frame?between(.31,.57):between(.48,1.12),h=wallH*between(.52,.91);
    const jamb=upright('jamb',(bay-end)*.5,end,wallD,0,h);
    const span=bay-leg-end;
    if(frame||random()<.67){
      const header=upright('header',(leg-end)*.5,span,wallD,h-.32,h);
      header.supportedBy=[wall,jamb];
    }
    if(!frame)upright('sill',(leg-end)*.5,span,wallD,0,between(.47,.94));
  }

  // 主堆的高端朝向倾倒方向。上面斜插的断板依靠主堆，失去支撑时随之解体。
  const massX=-side*(halfW+gap)*.5,massZ=-halfD*.49;
  const mw=min(9,space*.76),md=min(9.6,halfD*.72);
  const main=part('mass','stonePile',massX,massZ,mw,md,0,height*.8,PI+between(-.23,.23),height*between(.31,.64));
  const crown=part('crown','stonePile',massX+mw*between(-.12,.12),massZ+md*between(-.08,.18),
    mw*between(.46,.74),md*between(.64,.86),0,height*between(.98,1.21),PI+between(-.66,.66),height*.72);
  crown.supportedBy=[main];

  // 将其余断板散落在结构空档。留出梁洞前后、坡脚和断墙窗口，破碎面允许交搭。
  const keep=[ramp,landing,slab],placed=[main];
  const opening={x:x+cos(angle)*wallX+sin(angle)*wallZ,z:z-sin(angle)*wallX+cos(angle)*wallZ,
    w:bay,d:wallD,yaw:angle+turn};
  const near=(a,u,v,width,depth,turn,pad)=>{
    const dx=a.x-x,dz=a.z-z;
    return ContactMath.overlap(cos(angle)*dx-sin(angle)*dz,sin(angle)*dx+cos(angle)*dz,
      a.d+pad,a.w+pad,a.yaw-angle,u,v,depth,width,turn);
  };
  const count=min(22,Math.round(3+w*d/64+high*.063));
  for(let i=0,tries=0;i<count&&tries<count*14;tries++){
    const size=min(w,d,22)*between(.084,.249);
    const width=size*between(.61,1.16),depth=size*between(.79,1.47);
    const turn=between(-PI,PI);
    const rx=halfW-(abs(cos(turn))*width+abs(sin(turn))*depth)*.5;
    const rz=halfD-(abs(sin(turn))*width+abs(cos(turn))*depth)*.5;
    const u=between(-rx,rx),v=between(-rz,rz);
    if(keep.some(o=>near(o,u,v,width,depth,turn,o===slab?1.32:.38))||
       near(opening,u,v,width,depth,turn,.43)||
       placed.some(o=>near(o,u,v,width*.35,depth*.35,turn,.02)))continue;
    const h=min(height*between(.24,.93),size*between(.36,1.19));
    placed.push(part('slab'+i++,'stonePile',u,v,width,depth,0,h,turn,h*between(.42,.92)));
  }
  return site;
}

// 各截面给出沿纵轴的左右断口。坡面探针、静态碰撞和模型共用这些数值。
function fracturedEdges(o,rand){
  const pile=o.type==='stonePile',half=o.w*.5;
  const n=clamp(Math.ceil(o.d/.56),4,13),edges=[];
  const a=pile?rand()*.38:.07,b=pile?rand()*.46:.08;
  for(let i=0;i<=n;i++){
    const k=i/n,v=(k-.5)*o.d;
    const taper=a*Math.max(0,1-k*3)+b*Math.max(0,k*3-2);
    const offset=()=>half*(1-taper-rand()*(pile?.216:.067));
    edges.push({v,left:-offset(),right:offset()});
  }
  return edges;
}
function rubbleHeight(o,v){
  return o.top-o.rise*clamp(.5+v/o.d,0,1);
}

function ruinContacts({Grid,key}){
  let layer=new Grid(true);
  function add(o){
    const b=o.solidShape;
    if(!o.edges){layer.add(b);return;}
    // 薄板相邻阶差小于步高。大堆只需要分割到各个真实断口。
    for(let i=1;i<o.edges.length;i++){
      const a=o.edges[i-1],e=o.edges[i];
      const n=o.type==='stoneSlab'?Math.max(1,Math.ceil((e.v-a.v)*o.rise/o.d/.052)):1;
      for(let j=0;j<n;j++){
        const k=(j+.5)/n,v=CityMath.lerp(a.v,e.v,k);
        const left=CityMath.lerp(a.left,e.left,k),right=CityMath.lerp(a.right,e.right,k),u=(left+right)*.5;
        const box=ContactMath.shape(o,b.x+u*b.c+v*b.s,b.z-u*b.s+v*b.c,right-left,(e.v-a.v)/n,
          o.low,rubbleHeight(o,v),o.yaw,false);
        if(o.type==='stoneSlab')box.tread=.11;
        layer.add(box);
      }
    }
  }
  function supportAt(x,z,ground,y,vy){
    if(!layer.count)return null;
    const bin=layer.bins.get(key(Math.floor(x/2),Math.floor(z/2)));
    if(!bin)return null;
    let best=null;
    for(const b of bin){
      const o=b.owner;
      if(o.broken)continue;
      const dx=x-b.x,dz=z-b.z,u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c;
      const top=rubbleHeight(o,(x-o.x)*b.s+(z-o.z)*b.c)-ground;
      if(top<=0||best&&top<=best.top)continue;
      if(ItemPlatforms.supports(u,v,y,vy,0,0,b.hw,b.hd,top))best={top,platform:o};
    }
    return best;
  }
  return {add,supportAt,
    collect(x0,z0,x1,z1,low,high){if(layer.count)layer.collect(x0,z0,x1,z1,low,high);},
    obstructed:id=>layer.count>0&&layer.obstructed(id),reset(){layer=new Grid(true);}};
}
