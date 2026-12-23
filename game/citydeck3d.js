/* 高速与桥下道路在同一平面位置可能相差数层。只在坡脚接地处进入，
   此后沿实际桥面插值，越过合流口和分段接缝时才更换所在路段。 */
const CITYDECK = (function(){
  'use strict';
  const tile=40, cell=12, stride=256, margin=.56, bankLimit=.38, bins=new Map(), peers=new Map();
  let departures=null;
  const key=(x,z)=>Math.floor(x/cell)+Math.floor(z/cell)*stride;
  const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y);
  const ends=h=>[h.points[0],h.points[h.points.length-1]];
  function build(city){
    bins.clear();peers.clear();
    const roads=city.highways;
    departures=roads.find(h=>h.id==='fy-dep');
    for(const h of roads){
      const linked=new Set([h]);
      peers.set(h,linked);
      for(const k of roads){
        if(h.links?.includes(k.id) || k.links?.includes(h.id) ||
           ends(h).some(p=>ends(k).some(q=>length(p,q)<.25)))linked.add(k);
      }
      for(let i=1;i<h.points.length;i++){
        const a=h.points[i-1],b=h.points[i],dx=b.x-a.x,dz=b.z-a.z,len=b.s-a.s;
        if(len<1e-6)continue;
        const r=Math.max(a.w,b.w)*.5+.7;
        const e={h,a,b,dx,dz,len,low:!!(h.access || h.landing) && Math.min(a.y,b.y)<=bankLimit};
        for(let iz=Math.floor((Math.min(a.z,b.z)-r)/cell);iz<=Math.floor((Math.max(a.z,b.z)+r)/cell);iz++)
          for(let ix=Math.floor((Math.min(a.x,b.x)-r)/cell);ix<=Math.floor((Math.max(a.x,b.x)+r)/cell);ix++){
            const t=ix+stride*iz;
            if(!bins.has(t))bins.set(t,[]);
            bins.get(t).push(e);
          }
      }
    }
    // 分合流段可能横跨桥头的里程接缝。只补上接缝另一侧的主线，不串到其他匝道。
    for(const ramp of roads){
      if(!ramp.oneWay)continue;
      for(const main of roads){
        if(main.oneWay || !ramp.links?.includes(main.id))continue;
        for(const next of peers.get(main)){
          if(next===main || next.oneWay)continue;
          if(ends(next).some(p=>ends(ramp).some(q=>length(p,q)<18))){
            peers.get(ramp).add(next);
            peers.get(next).add(ramp);
          }
        }
      }
    }
  }
  // 把路侧设施投影到相邻路段。两条匝道也可能共用一段车道（镜湖南）。
  function inMerge(h,x,y,z){
    const entries=bins.get(key(x,z));
    if(!entries)return false;
    for(const e of entries){
      if(e.h.id===h.id || !(h.oneWay || e.h.oneWay))continue;
      const u=x-e.a.x,v=z-e.a.z,along=(u*e.dx+v*e.dz)/e.len;
      if(along<-.25 || along>e.len+.25)continue;
      const t=Math.min(1,Math.max(0,along/e.len));
      if(Math.abs(e.a.y+(e.b.y-e.a.y)*t-y)>.65)continue;
      const half=(e.a.w+(e.b.w-e.a.w)*t)*.5;
      // 保留并道后最外侧的护栏，去掉伸进另一幅路面的内侧护栏。
      if(Math.abs(v*e.dx-u*e.dz)<(half-.10)*e.len)return true;
    }
    return false;
  }
  // 只取在横断面内的投影，端点特意留出几厘米公差，不能隔着护栏吸到远处的弯道。
  function curb(x,z,uv){
    if(!departures)return null;
    const [u,v]=uv||TIDE_SITE.local(x,z),b=TIDE_INTERCHANGE.berth;
    if(u<b.walkU||u>.52||v<b.walkMin||v>b.walkMax)return null;
    if(u>-.28&&(Math.abs(v-b.door)>1.41||TIDE_AIRPORT.opening(1)<=.87))return null;
    if(Math.abs(u-b.postU)<.39&&b.posts.some(k=>Math.hypot(u-b.postU,v-k)<.39))return null;
    const t=TIDE_SITE.terminal;
    return {h:departures,x,z,y:t.storey,s:b.start-v,lateral:u-b.lane,tx:-t.forward[0],tz:-t.forward[1]};
  }
  // 同一高架的路面可能有超高、拓宽、三角拼接。只投影到当前分支。
  function deckHeight(h,x,z,fallback){
    return globalThis.CR3?.deckYAt?.(h,x,z)??fallback;
  }
  function surface(x,z,prev,dx,dz){
    if(departures&&prev?.h===departures){
      const uv=TIDE_SITE.local(x,z),b=TIDE_INTERCHANGE.berth;
      if(uv[0]>b.walkU&&uv[1]>=b.walkMin&&uv[1]<=b.walkMax)return curb(x,z,uv);
    }
    const entries=bins.get(key(x,z));
    if(!entries)return null;
    let best=null,score=Infinity;
    for(const e of entries){
      if(prev ? !peers.get(prev.h).has(e.h) : !e.low)continue;
      const u=x-e.a.x,v=z-e.a.z;
      const along=(u*e.dx+v*e.dz)/e.len;
      if(along<-.12 || along>e.len+.12)continue;
      const t=Math.min(1,Math.max(0,along/e.len));
      const lateral=(v*e.dx-u*e.dz)/e.len;
      const width=(e.a.w+(e.b.w-e.a.w)*t)*.5-margin;
      const dist=Math.abs(lateral)-width;
      if(dist>1e-4)continue;
      const y=deckHeight(e.h,x,z,e.a.y+(e.b.y-e.a.y)*t);
      if(RoadDamage.gap(x,z,y))continue;
      const s=e.a.s+t*e.len;
      if(!prev){
        // 横穿平交口时保持街面碰撞。沿坡道前进才开始爬坡。
        const inward=e.h.points[0].y<.2?1:-1;
        if(y>bankLimit || (dx*e.dx+dz*e.dz)*inward<.38*e.len*Math.hypot(dx,dz))continue;
      }else{
        if(Math.abs(prev.y-y)>.16 || (prev.h===e.h && Math.abs(prev.s-s)>1.3))continue;
      }
      const cost=(prev && prev.h!==e.h?.34:0)+Math.abs(lateral)/width+
        Math.abs(along-t*e.len)*4+(prev?Math.abs(y-prev.y)*5:0);
      if(cost<score){
        score=cost;
        best={x,z,y,h:e.h,s,tx:e.dx/e.len,tz:e.dz/e.len,lateral};
      }
    }
    return best;
  }
  // 坠落物只接触当前高度以下的最高一层桥面，不能吸到上方的立交。
  function below(x,z,ceiling){
    const entries=bins.get(key(x,z));
    let best=null;
    if(departures&&ceiling>=departures.deckY){
      const t=TIDE_SITE.terminal,b=TIDE_INTERCHANGE.berth;
      if(Math.abs(x-t.origin[0])<t.d+10&&Math.abs(z-t.origin[1])<t.d+10){
        const [u,v]=TIDE_SITE.local(x,z);
        if(u>=b.walkU&&u<=0&&v>=b.walkMin&&v<=b.walkMax)
          best={h:departures,y:t.storey,w:-b.lane,lateral:u-b.lane,tx:-t.forward[0],tz:-t.forward[1]};
      }
    }
    if(!entries)return best;
    for(const e of entries){
      const u=x-e.a.x,v=z-e.a.z,t=(u*e.dx+v*e.dz)/(e.len*e.len);
      if(t<-.15 || t>1.15)continue;
      const w=(e.a.w+(e.b.w-e.a.w)*t)*.5;
      const lateral=(v*e.dx-u*e.dz)/e.len;
      if(Math.abs(lateral)>w)continue;
      const y=deckHeight(e.h,x,z,e.a.y+(e.b.y-e.a.y)*t);
      if(RoadDamage.gap(x,z,y)||y>ceiling || (best && best.y>=y))continue;
      best={h:e.h,y,w,lateral,tx:e.dx/e.len,tz:e.dz/e.len};
    }
    return best;
  }
  function dropFromGap(r,x,z,y){
    r.deck=null;
    r.x=x*tile;r.y=z*tile;
    if(typeof rat!=='undefined'&&r===rat&&y>.45&&typeof G!=='undefined'&&!G.fall){
      G.fall={height:y,speed:0};
    }
    return true;
  }
  function move(r,dt){
    if(r.deck?.roof)return ROOFS3.move(dt);
    if(typeof rat!=='undefined' && r===rat && ROOFS3.approach(dt))return true;
    let x=r.x/tile,z=r.y/tile,p=r.deck;
    // 重生、切场景和调试定位都不能继承原桥面。
    if(p && Math.hypot(x-p.x,z-p.z)>.52)r.deck=p=null;
    if(p&&RoadDamage.gap(x,z,p.y)){dropFromGap(r,x,z,p.y);return false;}
    const distance=Math.hypot(r.vx,r.vy)*dt/tile;
    if(distance<1e-7)return !!p;
    const n=Math.ceil(distance/.16),dx=r.vx*dt/tile/n,dz=r.vy*dt/tile/n;
    let used=!!p;
    for(let i=0;i<n;i++){
      let q=surface(x+dx,z+dz,p,dx,dz);
      if(!q && p){
        if(RoadDamage.gap(x+dx,z+dz,p.y)){
          return dropFromGap(r,x+dx,z+dz,p.y);
        }
        if(p.y<=bankLimit && (p.h.access || p.h.landing)){
          // 平缓的最后几米允许从任一侧回到人行道。
          r.deck=null;
          r.x=(x+dx*(n-i))*tile;r.y=(z+dz*(n-i))*tile;
          if(typeof resolveTile==='function')resolveTile(r,11,x*tile,z*tile);
          return true;
        }
        // 接触护栏后仅消去法向速度，仍能沿着弯曲的路肩跑。
        const along=dx*p.tx+dz*p.tz;
        const inward=Math.sign(p.lateral)*Math.abs(along)*.046;
        q=surface(x+p.tx*along+p.tz*inward,z+p.tz*along-p.tx*inward,p,dx,dz);
        if(!q)break;
      }
      if(!q)return false;
      x=q.x;z=q.z;used=true;p=q;
    }
    if(used){r.x=x*tile;r.y=z*tile;r.deck=p;}
    return used;
  }
  // 桥上的猫只沿当前路段的里程与横向偏移移动，不能投影到桥下或另一层匝道。
  function catZone(p){
    const h=p.h,pts=h.points;
    return {key:h,u:p.s,v:p.lateral,aisle:0,point(u,v){
      if(u<0 || u>h.length)return null;
      let l=0,r=pts.length-1;
      while(r-l>1){
        const m=(l+r)>>1;
        if(pts[m].s<u)l=m;else r=m;
      }
      const a=pts[l],b=pts[r],len=b.s-a.s,t=(u-a.s)/len;
      if(h===departures){
        const bay=TIDE_INTERCHANGE.berth,side=bay.lane+v,along=bay.start-u;
        if(side>bay.walkU&&along>=bay.walkMin&&along<=bay.walkMax){
          const [x,z]=TIDE_SITE.world(side,along);
          return curb(x,z,[side,along]);
        }
      }
      if(Math.abs(v)>(a.w+(b.w-a.w)*t)*.5-margin)return null;
      const dx=b.x-a.x,dz=b.z-a.z;
      const x=a.x+dx*t-dz*v/len,z=a.z+dz*t+dx*v/len;
      return {x,z,y:deckHeight(h,x,z,a.y+(b.y-a.y)*t)};
    }};
  }
  return {build,move,below,inMerge,catZone,margin,curb,bankLimit};
})();
if(typeof module!=='undefined' && module.exports)module.exports=CITYDECK;
