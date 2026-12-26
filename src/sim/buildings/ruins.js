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
  const archetypes=['cornerShear','splitMound','coreCollapse','frontSpill'];
  const archetype=archetypes[(seed>>>3)%archetypes.length];
  const site={id:b.id,x,z,w:b.w,d:b.d,point,base,yaw,high,height,parts,seed,archetype,
    style:b.style,old:b.district==='oldtown'};
  const halfW=w*.47,halfD=d*.47;
  function part(name,type,u,v,width,depth,low,top,turn=0,rise=0){
    const wx=x+cos(angle)*u+sin(angle)*v,wz=z-sin(angle)*u+cos(angle)*v;
    const id=b.id+'/'+name;
    const o={id,site:b.id,name,type,family:'ruin',scope:'street',broken:false,fragments:[],
      x:wx,z:wz,w:width,d:depth,low:base+low,top:base+top,yaw:angle+turn,rise};
    o.solidShape=ContactMath.shape(o,wx,wz,width,depth,o.low,o.top,o.yaw,false);
    if(type==='stonePile'||type==='stoneSlab'||type==='stoneLintel'){
      const fracture=CityMath.mulberry32(CityMath.hashStr(id+'|section'));
      o.crushed=type==='stonePile'&&(name==='mass'||name!=='crown'&&fracture()<.63);
      o.edges=fracturedEdges(o,fracture);
    }
    parts.push(o);
    return o;
  }
  if(w<4||d<4){
    part('wall','stoneWall',0,0,w*.68,.38,0,1.8);
    return site;
  }
  const compact=min(1,high/11,min(w,d)/16);
  const gap=min(.84+.43*compact,w*.115),post=min(.32,gap*.28),clear=gap-post;
  const tunnelU=archetype==='frontSpill'?clamp(-side*gap*.35,-halfW+gap+.3,halfW-gap-.3):0;
  const tunnelZ=archetype==='cornerShear'?halfD*between(.58,.72):
    archetype==='coreCollapse'?halfD*between(.38,.48):halfD*between(.41,.68);
  const length=min(between(1.28,2.66),halfD*.55);
  const clearance=.31+(seed%9)*.01;
  const slab=part('lintel','stoneLintel',tunnelU,tunnelZ,2*gap,length,clearance,
    clearance+between(.32,.51),0,.165);
  slab.supportedBy=[-1,1].map(sign=>
    part('cheek'+sign,'stonePier',tunnelU+sign*(clear+post*.5),tunnelZ,post,length,0,clearance));

  // 一块贴地的斜板搭在折断的平台上，两者接缝等高，进出端不堆放大件。
  const width=min(between(1.18,1.67)+.47*compact,(halfW-gap)*.77);
  const laneMin=gap+width*.56,laneMax=halfW-width*.55;
  const laneRaw=archetype==='cornerShear'?laneMax:
    archetype==='coreCollapse'?CityMath.lerp(laneMin,laneMax,.28):
    between(laneMin,laneMax);
  const lane=side*max(laneMin,min(laneMax,laneRaw));
  const deep=min(between(1.22,2.74)*(.71+.29*compact),halfD*.51);
  const run=between(2.87,3.64)+2.48*compact;
  const crestBias=archetype==='frontSpill'?-.08:archetype==='coreCollapse'?-.28:-.18;
  const crest=max(-halfD+deep,min(crestBias*d,halfD-run-.8));
  const deck=run*.19+.035;
  const landing=part('landing','stoneSlab',lane,crest-deep*.5,min(width*1.13,halfW-gap),deep,0,deck);
  const ramp=part('ramp','stoneSlab',lane,crest+run*.5,width,run,0,deck,0,deck-.035);
  const turn=archetype==='cornerShear'?side*between(.16,.28):between(-.24,.24);
  const wallZ=(archetype==='coreCollapse'?between(.12,.22):between(.18,.34))*d;
  const wallX=-side*(halfW+gap)*.5,space=halfW-gap-.38;
  const tall=high>16,frame=tall||b.style?.facade==='metal'||b.style?.facade==='glass';
  const wallScale=archetype==='splitMound'?.72:archetype==='frontSpill'?.82:1;
  const wallH=min(10.6,((frame?1.6:1.08)+height*between(.62,1.22))*wallScale);
  const bay=min(space,between(4.1,8.3)),leg=min(bay*.47,frame?between(.36,.72):between(.89,2.24));
  function upright(name,at,width,depth,low,top){
    return part(name,'stoneWall',wallX+cos(turn)*at,wallZ-sin(turn)*at,width,depth,low,top,turn);
  }
  const wallD=between(.27,.49);
  const wall=upright('wall',(leg-bay)*.5,leg,wallD,0,wallH);
  if(bay>2.9){
    const end=frame?between(.31,.57):between(.48,1.12);
    const h=wallH*(archetype==='splitMound'?between(.82,.96):between(.52,.91));
    const jamb=upright('jamb',(bay-end)*.5,end,wallD,0,h);
    const span=bay-leg-end;
    if(archetype!=='splitMound'&&(frame||random()<.67)){
      const header=upright('header',(leg-end)*.5,span,wallD,h-.32,h);
      header.supportedBy=[wall,jamb];
    }
    if(!frame||archetype==='coreCollapse')upright('sill',(leg-end)*.5,span,wallD,0,between(.47,.94));
  }

  // 主堆的高端朝向倾倒方向。上面斜插的断板依靠主堆，失去支撑时随之解体。
  const massX=-side*(archetype==='coreCollapse'?(halfW+gap)*.34:archetype==='splitMound'?(halfW+gap)*.62:(halfW+gap)*.5);
  const massZ=archetype==='coreCollapse'?-halfD*.24:archetype==='frontSpill'?-halfD*.32:-halfD*.49;
  const mw=min(12,space*(archetype==='splitMound'?.76:.87)),md=min(12,halfD*(archetype==='frontSpill'?.74:.84));
  const peak=min(height*(archetype==='coreCollapse'?1.08:archetype==='splitMound'?.82:1),mw*1.33,md*1.08);
  const main=part('mass','stonePile',massX,massZ,mw,md,0,peak*.86,PI+between(-.14,.14));
  const crown=part('crown','stonePile',massX+mw*between(-.14,.14),massZ+md*between(-.08,.18),
    mw*between(.58,.79),md*between(.64,.89),0,peak*between(.94,1.12),PI+between(-.78,.78),peak*.62);
  crown.supportedBy=[main];

  // 将其余断板散落在结构空档。留出梁洞前后、坡脚和断墙窗口，破碎面允许交搭。
  const keep=[ramp,landing,slab],placed=[main];
  const opening={x:x+cos(angle)*wallX+sin(angle)*wallZ,z:z-sin(angle)*wallX+cos(angle)*wallZ,
    w:bay,d:wallD,yaw:angle+turn};
  const near=(a,u,v,width,depth,turn,pad=0,k=1)=>{
    const dx=a.x-x,dz=a.z-z;
    return ContactMath.overlap(cos(angle)*dx-sin(angle)*dz,sin(angle)*dx+cos(angle)*dz,
      a.d*k+pad,a.w*k+pad,a.yaw-angle,u,v,depth*k,width*k,turn);
  };
  // 先压下数块宽跨的重楼板，再填入低矮碎堆。高层挤压更重，厂房的跨距更大。
  const count=min(30,Math.round(5+w*d/41+min(high,50)*.092));
  const spread=frame?1.18:1;
  for(let i=0,tries=0;i<count&&tries<count*12;tries++){
    const size=min(w,d,26)*between(.11,.28)*spread*(tries<12?1.35:tries>count*3?.55:1);
    const width=size*between(.61,1.15),depth=size*between(.81,1.47);
    const turn=between(-PI,PI);
    const rx=halfW-(abs(cos(turn))*width+abs(sin(turn))*depth)*.5;
    const rz=halfD-(abs(sin(turn))*width+abs(cos(turn))*depth)*.5;
    const u=between(-rx,rx),v=between(-rz,rz);
    if(rx<=0||rz<=0||keep.some(o=>near(o,u,v,width,depth,turn,o===slab?1.38:.78))||
       near(opening,u,v,width,depth,turn,.64)||placed.some(o=>near(o,u,v,width,depth,turn,0,.48)))continue;
    const h=min(height*between(.28,.99),size*between(.44,1.14));
    placed.push(part('slab'+i++,'stonePile',u,v,width,depth,0,h,turn,h*between(.42,.92)));
  }
  return site;
}

// 各截面给出沿纵轴的左右断口。坡面探针、静态碰撞和模型共用这些数值。
function fracturedEdges(o,rand){
  const pile=o.type==='stonePile',half=o.w*.5;
  const n=clamp(Math.ceil(o.d/.56),4,13),edges=[];
  const a=pile?rand()*.55:.136,b=pile?rand()*.7:.15;
  const crest=Math.round((.31+.34*rand())*n);
  for(let i=0;i<=n;i++){
    const k=i/n,v=(k-.5)*o.d;
    const taper=a*Math.max(0,1-k*3)+b*Math.max(0,k*3-2);
    const offset=()=>half*(1-taper-rand()*(pile?.26:.124));
    const edge={v,left:-offset(),right:offset()};
    if(o.crushed){
      const climb=i<=crest?i/crest:(n-i)/(n-crest);
      const fraction=i===crest?1:(.17+.83*climb)*(.63+rand()*.32);
      edge.y=o.low+fraction*(o.top-o.low);
    }else edge.y=o.top-o.rise*k;
    edges.push(edge);
  }
  return edges;
}
function rubbleHeight(o,v){
  const k=clamp(.5+v/o.d,0,1);
  if(!o.crushed)return o.top-o.rise*k;
  const t=k*(o.edges.length-1),i=Math.min(Math.floor(t),o.edges.length-2);
  return CityMath.lerp(o.edges[i].y,o.edges[i+1].y,t-i);
}

function ruinContacts({Grid,key}){
  let layer=new Grid(true);
  function add(o){
    const b=o.solidShape;
    if(!o.edges){layer.add(b);return;}
    // 薄板相邻阶差小于步高。大堆只需要分割到各个真实断口。
    for(let i=1;i<o.edges.length;i++){
      const a=o.edges[i-1],e=o.edges[i];
      const n=o.type==='stoneSlab'?Math.max(1,Math.ceil(Math.abs(e.y-a.y)/.052)):1;
      let start=a;
      for(let j=1;j<=n;j++){
        const k=j/n;
        const end=j===n?e:{v:CityMath.lerp(a.v,e.v,k),y:CityMath.lerp(a.y,e.y,k),
          left:CityMath.lerp(a.left,e.left,k),right:CityMath.lerp(a.right,e.right,k)};
        const box=ContactMath.wedge(o,start,end);
        if(o.type==='stoneSlab')box.tread=.11;
        layer.add(box);
        start=end;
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
      const top=rubbleHeight(o,(x-o.x)*b.s+(z-o.z)*b.c)-ground;
      if(top<=0||best&&top<=best.top||!ItemPlatforms.canLand(y,vy,top))continue;
      if(ContactMath.distanceSq(b,x,z)<=.14*.14)best={top,platform:o};
    }
    return best;
  }
  return {add,supportAt,
    collect(x0,z0,x1,z1,low,high){if(layer.count)layer.collect(x0,z0,x1,z1,low,high);},
    obstructed:id=>layer.count>0&&layer.obstructed(id),reset(){layer=new Grid(true);}};
}
