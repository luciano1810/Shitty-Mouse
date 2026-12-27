// 所有细部归属各自展台。只为台座登记实体，拆掉展台时微缩模型随同移除。
function planningModel(city,o,{box,land,trim}){
  const w=o.w-.16,d=o.h-.16;
  const ivory=0xfff6de,gold=0xe2a65c,pine=0x286959,sea=0x357e91,ink=0x163847;
  const red=0xe76438,grass=0x84ac71,wood=0xb67448,silver=0xd9e5df;
  box(ink,0,.365,0,w-.13,.73,d-.13,0,true);
  box(gold,0,.715,0,w,.04,d);
  box(0xffdd95,0,.09,0,w-.119,.042,d-.119);
  box(wood,0,.762,0,w,.06,d,0,true);
  box(o.diorama==='district'?grass:sea,0,.796,0,w-.123,.024,d-.123);
  for(const s of [-1,1]){
    box(ivory,0,.81,s*(d/2-.039),w,.062,.08);
    box(ivory,s*(w/2-.039),.81,0,.08,.062,d-.14);
  }
  function path(c,y,pts,width,h=.012){
    for(let i=1;i<pts.length;i++){
      const [x,z]=pts[i-1],[u,v]=pts[i],a=-Math.atan2(v-z,u-x);
      box(c,(x+u)/2,y,(z+v)/2,Math.hypot(u-x,v-z)+.003,h,width,a);
    }
  }
  if(o.diorama==='bay'){
    const shores=city.landforms.flatMap(l=>l.points);
    const limits=axis=>{
      let a=-70,b=0;
      for(const p of shores){a=Math.min(a,p[axis]);b=Math.max(b,p[axis]);}
      return [a,b];
    };
    const [l,r]=limits(0),[n,s]=limits(1);
    const scale=Math.min((w-.25)/(r-l),(d-.25)/(s-n));
    const x=u=>(u-(r+l)/2)*scale,z=v=>(v-(n+s)/2)*scale;
    const inside=(u,v)=>Math.abs(x(u))<w/2-.1&&Math.abs(z(v))<d/2-.1;
    const coastline=p=>{
      const points=[];
      for(const [u,v] of p.points){
        const last=points[points.length-1];
        if(!last||Math.hypot(x(u)-last[0],z(v)-last[1])>.022)points.push([x(u),z(v)]);
      }
      return points;
    };
    for(const p of city.landforms)land(0xc5cfac,coastline(p),.81,.031);
    for(const p of city.lagoons)land(sea,coastline(p),.842,.005);
    for(const road of city.roads){
      if(road.width<4||road.legacy||road.elevated)continue;
      const points=[];
      for(let j=0;j<road.points.length;j++){
        const p=road.points[j];
        if(!inside(p.x,p.z))continue;
        const end=points[points.length-1];
        if(!end||j===road.points.length-1||Math.hypot(x(p.x)-end[0],z(p.z)-end[1])>.16)
          points.push([x(p.x),z(p.z)]);
      }
      path(road.width>6?0xf8d28a:ivory,.849,points,road.width*scale,.009);
    }
    for(const b of city.allBuildings){
      const u=b.x0+b.w/2,v=b.y0+b.d/2;
      if(b.airport||!inside(u,v))continue;
      const h=Math.max(.018,b.height*scale*(b.tvTower?1.37:1.73));
      const color=b.planningHall?red:b.tvTower?gold:b.landmark?0xe2995f:b.kind==='hospital'?0x5ab3ae:b.infill?0xf5eee1:ivory;
      if(b.tvTower){
        box(color,x(u),.84+h/2,z(v),.021,h,.021);
        for(const p of [.69,.73])box(ivory,x(u),.84+h*p,z(v),.088,.021,.088);
      }else box(color,x(u),.84+h/2,z(v),b.w*scale*.93,h,b.d*scale*.93);
      if(b.tvTower||b.planningHall)trim?.landmark(b,x(u),z(v),h,scale);
    }
    const runway=city.site.runway;
    const strip=[runway.a,runway.b].map(([u,v])=>[x(u),z(v)]);
    path(ink,.858,strip,.055);
    trim?.runway(...strip);
    for(const b of city.bridges){
      const ends=[b.point(b.start),b.point(b.end)].map(p=>[x(p.x),z(p.z)]);
      path(ivory,.862,ends,.028);
      trim?.bridge(...ends);
    }
  }else if(o.diorama==='harbour'){
    // 港埠剖面，骑楼、栈桥、仓库和两条客轮。
    box(0xe4d3a6,0,.834,-.394,w-.23,.06,.822);
    for(let i=0;i<11;i++){
      const x=(i-5)*.39,h=.26+.076*(i%3),c=[0xd78357,ivory,0x7aaf9a][i%3];
      box(c,x,.862+h/2,-.43,.36,h,.51);
      box(ink,x,.945,-.158,.21,.165,.046);
      // 低矮骑楼净高不同，近看时上层窗框不可穿出挑檐。
      const mid=1.045+h*.29,head=trim?Math.min(mid+.0525,.845+h-.013):mid+.0525;
      const sill=trim?Math.min(mid-.0525,head-.049):mid-.0525;
      for(const q of [-1,1])box(sea,x+q*.08,trim?(sill+head)/2:mid,-.169,.07,trim?head-sill:.105,.023);
      box(red,x,.871+h,-.43,.385,.052,.54);
      box(wood,x,.908+h,-.51,.265,.036,.29);
      trim?.shop(x,h,sill,head);
    }
    for(const s of [-1,1]){
      box(wood,s*1.45,.851,.25,.26,.058,.67);
      if(trim)trim.ferry(s*1.45,.611);
      else box(ivory,s*1.45,.851,.611,.86,.089,.23);
      box(ink,s*1.45,.925,.611,.62,.075,.2);
      box(gold,s*1.45,.976,.611,.71,.04,.226);
      box(ivory,s*1.45,1.033,.611,.32,.08,.18);
    }
    for(let i=0;i<3;i++)box(0x9fe1d4,.14*i-.22,.82,.23+i*.162,.63,.012,.024);
  }else if(o.diorama==='rail'){
    // 双塔斜拉桥、桥台与轨道车辆。
    for(const s of [-1,1]){
      box(grass,s*3.14,.883,0,1.167,.151,1.605);
      for(const v of [-1,1]){
        box(ivory,s*1.42,1.41,v*.293,.084,1.2,.089);
        for(let j=0;j<5;j++)for(const t of [-1,1]){
          const a=[s*1.42,1.98-j*.061,v*.293],b=[s*1.42+t*(1.22-j*.18),1.17,v*.293];
          const thick=.009;
          // 平面图上的白线在近景中有圆形截面和下锚头。
          if(trim)trim.cable(a,b);
          else land(ivory,[[a[0]-thick,a[1]],[a[0]+thick,a[1]],[b[0]+thick,b[1]],[b[0]-thick,b[1]]],a[2],.015,true);
        }
      }
      box(ivory,s*1.42,1.894,0,.084,.063,.63);
      box(ink,s*2.98,.991,0,.213,.22,.56);
      box(ink,0,1.163,s*.104,w-.31,.032,.025);
    }
    box(silver,0,1.1,0,w-.27,.09,.579);
    trim?.viaduct(w);
    for(let j=-2;j<=2;j++){
      const x=j*.695-.355;
      box(red,x,1.243,0,.669,.127,.301);
      box(ink,x,1.338,0,.673,.115,.31);
      box(ivory,x,1.419,0,.675,.059,.312);
      for(let i=-2;i<=2;i++)box(silver,x+i*.119,1.337,0,.016,.121,.319);
      trim?.coach(x,j);
    }
  }else{
    box(sea,0,.811,0,.57,.016,d-.22);
    for(let j=-1;j<=1;j++)box(ivory,0,.846,j*.782,3.53,.048,.163);
    trim?.canal();
    for(const s of [-1,1]){
      for(let j=0;j<4;j++){
        const x=s*(.61+(j%2)*.678),z=(j<2?1:-1)*.396;
        const h=.341+(s+j+2)%4*.143;
        box(ink,x,.818+h/2,z,.456,h,.437);
        for(let k=0;k<=5;k++)box(ivory,x,.819+h*k/5,z,.534,.044,.516);
        box(grass,x,.858+h,z,.458,.036,.433);
        box(gold,x,.921+h,z,.18,.09,.212);
        trim?.tower(x,z,h);
      }
      for(let j=0;j<10;j++){
        const x=s*(.5+.127*j),z=j%2?1.005:-1.005,c=j%3?pine:grass;
        if(trim)trim.tree(x,z,c);
        else box(c,x,.887,z,.086,.152,.087);
      }
    }
  }
}
// Three.Shape uses XY. Rotate only the horizontal relief, leaving the suspension cables vertical.
function planningRelief(T,points,h,upright){
  const shape=new T.Shape(points.map(([x,v])=>new T.Vector2(x,upright?v:-v)));
  const g=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});
  return upright?g:g.rotateX(-Math.PI/2);
}
if(typeof module!=='undefined')module.exports={planningModel,planningRelief};
