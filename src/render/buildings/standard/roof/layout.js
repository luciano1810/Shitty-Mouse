// 普通楼先装配，再把顶层轮廓传给街屋。同类设施即使分属两种模型也要避开。
const roofSpacing=(()=>{
  const standard=new WeakMap();
  return function district(buildings=[]){
    const groups=new Map();
    function add(bb,design,raw){
      if(!groups.has(design))groups.set(design,[]);
      groups.get(design).push(bb);
      if(raw)standard.set(raw,{bb,design});
    }
    for(const b of buildings){
      const saved=standard.get(b);
      if(saved)add(saved.bb,saved.design);
    }
    function distance(bb,o){
      const dx=Math.abs(bb.x0-o.x0+(bb.w-o.w)*.5),dz=Math.abs(bb.z0-o.z0+(bb.d-o.d)*.5);
      if(dx>88||dz>88)return 88;
      const gap=Math.hypot(Math.max(0,dx-(bb.w+o.w)*.5),Math.max(0,dz-(bb.d+o.d)*.5));
      return gap<=15?gap-16:Math.hypot(dx,dz);
    }
    // 先排除屋缘相距 15 米以内已有的主布局，再尽量拉开更远处同类屋面的中心距离。
    // 无法放下第一选择时，依次尝试后续候选。尺寸和色调不计作另一种布局。
    function rank(bb,options,start){
      const candidates=options.map((_,i)=>{
        const design=options[(start+i)%options.length];
        let score=88;
        for(const o of groups.get(design)||[])score=Math.min(score,distance(bb,o));
        return {design,score};
      });
      return candidates.sort((a,b)=>b.score-a.score).map(c=>c.design);
    }
    // 小街屋聚集处可能一栋楼有九个近邻。按剩余可选数减去未安排的近邻数，
    // 先移开余量最大的楼，再逆序装配。每次装配仍取实际放下的设施登记。
    function order(lots){
      for(let i=0;i<lots.length;i++){
        const a=lots[i];
        a.near=[];
        a.free=a.options.filter(k=>!groups.get(k)?.some(o=>distance(a.bb,o)<0)).length;
        for(let j=0;j<i;j++){
          const b=lots[j];
          if(distance(a.bb,b.bb)>=0||!a.options.some(k=>b.options.includes(k)))continue;
          a.near.push(b);
          b.near.push(a);
          a.free--;b.free--;
        }
      }
      const pending=new Set(lots),result=[];
      while(pending.size){
        let next;
        for(const a of pending)if(!next||a.free>next.free)next=a;
        pending.delete(next);
        for(const n of next.near)n.free++;
        result.push(next);
      }
      return result.reverse();
    }
    return {add,rank,order};
  };
})();

// 在顶层退台的可用范围内先排检修区，再排成组设施。各档模型只读这张平面图。
function facadeRoofLayout(equipment,terraces,reserveSign){
  const {clamp,hashStr,mulberry32}=CityMath;
  const {reserveRoof}=equipment;
  function assign(buildings){
    const district=roofSpacing();
    for(const b of buildings){
      if(!b.generatedRoof)continue;
      const bb=FacadeShape.polyBBox(b.tiers.at(-1).poly);
      const garden=b.style.roof==='garden',home=b.cat==='residential'||b.kind==='house';
      const saw=b.style.roof==='saw';
      let options=saw?[0,1,2,3,4,5]:garden?['circle','grove','allotment','cross']:
        b.kind==='parking'?['utility','solar']:home?
          ['orchard','terrace','laundry','solar','conservatory']:
          ['terrace','utility','solar','conservatory'];
      if(garden&&Math.min(bb.w,bb.d)<10)options=['cross'];
      if(!garden&&!saw&&b.kind!=='parking'&&Math.min(bb.w,bb.d)>=14&&bb.w*bb.d>266)options.push('court');
      const rand=mulberry32(hashStr(b.id+'/roof/use')^b.seed);
      const [best]=district.rank(bb,options,Math.floor(rand()*options.length));
      if(saw)b.sawDesign=best;
      else if(garden)b.gardenDesign=best;
      else b.flatDesign=best;
      district.add(bb,best,b.raw);
    }
  }
  // 门前走直线，在空地转弯。屋面太窄时不强行把路铺过设备或水箱。
  function footpath(bb,access,zone,obstacles){
    if(!access||!zone)return [];
    const {x,z,face}=access;
    const reach=zone.d/2+1.05,a=zone.q*Math.PI*.5;
    const endX=zone.x-Math.round(Math.sin(a))*reach,endZ=zone.z-Math.round(Math.cos(a))*reach;
    const dir=face||Math.sign(endZ-z),door=z+dir*(face?1.48:.73);
    if(dir*(endZ-door)<1.3)return [];
    const bend=zone.q%2?endZ:door+(endZ-door)*.5;
    for(const turn of [bend,endZ,door+dir*1.85]){
      if(dir*(turn-door)<1||dir*(endZ-turn)<0)continue;
      const strips=[];
      if(Math.abs(x-endX)<.85)strips.push([x,(door+endZ)/2,1,Math.abs(endZ-door)+.48]);
      else{
        strips.push([x,(door+turn)/2-dir*.25,1,Math.abs(turn-door)-.52]);
        strips.push([(x+endX)/2,turn,Math.abs(x-endX)+1,1]);
        if(Math.abs(endZ-turn)>.6)
          strips.push([endX,(turn+dir*.5+endZ)/2,1,Math.abs(endZ-turn)-.52]);
      }
      // 弯角的砖允许相接，逐段只同其他设施比较。
      if(strips.every(p=>reserveRoof(bb,obstacles.slice(),...p)))return strips;
    }
    return [];
  }
  function plan(b,top,bb){
    const rand=mulberry32(hashStr(b.id+'/roof/layout')^b.seed);
    const design=b.flatDesign,occupied=[],zones=[],units=[];
    const {w,d,x0,z0}=bb;
    const area=w*d,turn=Math.floor(rand()*4),tankTurn=Math.floor(rand()*4);
    const accent=[0xb34832,0xe19436,0x298a83,0x3976a3,0xc75846][Math.floor(rand()*5)];
    const isTank=b.style.roof==='tank';
    const sign=!isTank&&reserveSign(b,top,bb,occupied);
    const accessIndex=occupied.length;
    const access=terraces.locateAccess(b,bb,occupied);
    // 门的外侧不放花箱或管线。
    if(access?.face)reserveRoof(bb,occupied,access.x,access.z+access.face*3.18,1.52,1.08);
    const afterAccess=occupied.length;
    // 优先沿外缘布局。旋转整组而非每个小件分别抽签，使步道、坐凳朝向屋面内部。
    function plot(width,depth,start,margin=.38){
      for(let i=0;i<4;i++){
        const q=(start+i)%4,across=q%2;
        const dx=across?depth:width,dz=across?width:depth;
        const roomX=w-dx-1.46,roomZ=d-dz-1.46;
        if(roomX<0||roomZ<0)continue;
        for(const f of [.18,.82,.5,0,1]){
          const u=q===0?f:q===1?1:q===2?1-f:0;
          const v=q===0?1:q===1?1-f:q===2?0:f;
          const x=x0+.73+dx/2+u*roomX,z=z0+.73+dz/2+v*roomZ;
          if(reserveRoof(bb,occupied,x,z,dx+margin,dz+margin))
            return {x,z,w:width,d:depth,q};
        }
      }
    }
    let tank,walk=[];
    if(isTank){
      const radius=clamp(Math.min(w,d)*.17,.52,1.3);
      for(const r of [radius,radius*.8,.52]){
        const width=r*2.4+1.2,spot=plot(width,width,tankTurn,0);
        if(!spot)continue;
        tank={x:spot.x,z:spot.z,r,h:1.95+rand()*1.05,
          paint:[0x507983,0xad6544,0x658573,0x788aa0][Math.floor(rand()*4)]};
        break;
      }
    }
    function add(kind,width,depth,q){
      const zone=plot(width,depth,q%4);
      if(zone)zones.push({...zone,kind});
      return !!zone;
    }
    // 留下连续的中央空地，较小屋顶只缩减设施数量。
    if(top.poly.length===4){
      const dimensions={orchard:[8.2,6],terrace:[8.4,5.6],solar:[10.2,7.3],utility:[7.6,5.3],
        laundry:[9.2,6.8],court:[12.2,10.6],conservatory:[10.2,5.65]};
      const [l,t]=dimensions[design];
      if(!add(design,l,t,turn))add(design,l*.76,t*.82,turn);
      if(design!=='court'&&design!=='conservatory')
        walk=footpath(bb,access,zones[0],occupied.slice(0,accessIndex).concat(occupied.slice(afterAccess)));
      for(const [x,z,w,d] of walk)occupied.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,path:true});
      // 同一片区的副区也随用途变化。球场留出缓冲带，温室外留一列育苗箱。
      if(area>330){
        if(design==='terrace')add('pergola',5.8,3.4,turn+3);
        if(design==='orchard')add('herbs',7.8,2.2,turn+3);
        if(design==='solar')add('solar',7.4,4.6,turn+2);
        if(design==='utility')add('monitor',9.8,2.15,turn+3);
      }
      if(area>225){
        const strip=Math.min(6.4,Math.max(w,d)*.32);
        if(design==='solar'||design==='utility'||design==='laundry')add('monitor',strip,2.05,turn+1);
        if(design==='conservatory'||design==='orchard')add('herbs',strip,2.05,turn+1);
        if(design==='court'||design==='terrace')add('bleachers',5,2.1,turn+1);
      }
    }
    // 机组顺着一条或两条外墙排放。近景的风扇、制冷管与中远景共用坐标和尺寸。
    const count=b.kind==='house'?1:clamp(Math.round(area/(design==='utility'?78:123)),1,5);
    for(let i=0;i<4&&units.length<count;i++){
      const side=(turn+2+i)%4,along=side%2===0,length=along?w:d;
      for(let u=1.55;u<length-1.36&&units.length<count;u+=2.34){
        const x=x0+(along?u:side===1?w-1.5:1.5),z=z0+(!along?u:side===0?d-1.7:1.7);
        const width=1.09+rand()*.38,depth=.92+rand()*.31;
        if(reserveRoof(bb,occupied,x,z+.18,width+.26,depth+.58))
          units.push({x,z,w:width,d:depth,h:.63+rand()*.43});
      }
    }
    return {design,access,sign,tank,zones,units,walk,occupied,accent};
  }
  return {assign,plan};
}
