// 结构残骸在楼体落地时确定。沿原建筑的局部轴留出十字通道和一处低矮的楼板下沿。
function ruinStructure(b,x,z,yaw,base){
  const c=Math.cos(yaw),s=Math.sin(yaw),{w,d}=b,parts=[];
  const high=b.height||b.floorCount*3.2;
  const size=hash(Math.floor(x*8),Math.floor(z*8));
  const height=Math.min(11.8,1.25+high*(.12+.105*size));
  const point=(u,v)=>[x+c*u+s*v,z-s*u+c*v];
  function part(name,type,u,v,width,depth,low,top,run=0){
    const [wx,wz]=point(u,v);
    const site=b.id,id=site+'/'+name;
    const owner={id,site,name,type,family:'ruin',scope:'street',broken:false,fragments:[],
      x:wx,z:wz,w:width,d:depth,low:base+low,top:base+top,yaw,run};
    const primary=ContactMath.shape(owner,wx,wz,width,depth,owner.low,owner.top,yaw,false);
    owner.solidShape=primary;
    parts.push(owner);
    return owner;
  }
  // 留出沿地块边缘绕行的余量。窄屋只保留断墙，不向邻街挤出通道。
  const halfW=w*.459,halfD=d*.46,aisle=Math.min(1.32,w*.144);
  const gap=Math.min(.83,d*.14),crest=-gap;
  const left=-(halfW+aisle)*.5,span=halfW-aisle;
  const depth=halfD-gap,back=-(halfD+gap)*.5;
  const wallDepth=Math.min(.46,depth*.42);
  part('wall','stoneWall',-left,-back,span,wallDepth,0,Math.min(3.5,1.61+height*.32));
  const core=part('east','stonePile',-left,back,span,depth,0,height*.62);
  if(span>2.5&&depth>3.2){
    const crown=part('crown','stonePile',-left+span*(.11-size*.19),back-depth*.14,
      span*(.52+.16*size),depth*.49,height*.62,height*.93);
    crown.supportedBy=[core];
  }
  if(w>=4&&d>=4){
    const run=Math.min(5.6,halfD-crest),rise=run*.19;
    const deck=rise+.035;
    part('landing','stoneSlab',left,back,span,depth,0,deck);
    part('ramp','stoneSlab',left,crest+run*.5,Math.min(2.94,span),run,0,deck,run);
    // 净空按实际身体高度判定。身材较小的动物能从倾倒的梁底穿行。
    const post=Math.min(.265,aisle*.23),clear=aisle-post;
    const length=Math.min(2.45,depth*.83);
    const lintel=part('lintel','stoneLintel',0,-back,2*aisle,length,.343,.838);
    lintel.supportedBy=[-1,1].map(sign=>
      part('cheek'+sign,'stonePier',sign*(clear+post*.5),-back,post,length,0,.344));
  }
  return {id:b.id,x,z,w,d,high,height,parts,point,yaw,base,old:b.district==='oldtown'};
}

// 斜板的表面连续插值。横截面按同一条坡线给地面探针、视线和 Jolt 生成阶差小于鼠步高的碰撞盒。
function ruinContacts({Grid,key}){
  let layer=new Grid(true);
  function add(o){
    const b=o.solidShape;
    if(!o.run){
      if(o.name==='landing')b.tread=.11;
      layer.add(b);
      return;
    }
    const n=Math.ceil((o.top-o.low)/.052);
    for(let i=0;i<n;i++){
      const v=b.hd-(i+.5)*o.run/n;
      const box=ContactMath.shape(o,b.x+v*b.s,b.z+v*b.c,o.w,o.run/n,
        o.low,slope(o,v),o.yaw,false);
      // 吻部探针先于腰部接触前方坡面，留出一次步进和探针前伸对应的高差。
      box.tread=.11;
      layer.add(box);
    }
  }
  function slope(o,v){
    const t=clamp(.5-v/o.run,0,1);
    return o.low+.035+t*(o.top-o.low-.035);
  }
  function supportAt(x,z,ground,y,vy){
    if(!layer.count)return null;
    const bin=layer.bins.get(key(Math.floor(x/2),Math.floor(z/2)));
    if(!bin)return null;
    let best=null;
    for(const b of bin){
      const o=b.owner;
      if(o.broken)continue;
      const dx=x-o.x,dz=z-o.z,u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c;
      if(o.run&&Math.abs((x-b.x)*b.s+(z-b.z)*b.c)>b.hd+.14)continue;
      const top=(o.run?slope(o,v):o.top)-ground;
      if(top<=0||best&&top<=best.top)continue;
      if(ItemPlatforms.supports(u,v,y,vy,0,0,o.w*.5,o.d*.5,top))best={top,platform:o};
    }
    return best;
  }
  return {add,supportAt,
    collect(x0,z0,x1,z1,low,high){if(layer.count)layer.collect(x0,z0,x1,z1,low,high);},
    obstructed:id=>layer.count>0&&layer.obstructed(id),reset(){layer=new Grid(true);}};
}
