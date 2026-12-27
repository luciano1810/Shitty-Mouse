// Normalise each segment once, keeping the existing ground, ramp and overhead layers.
function roadPlan(city,stats,surface){
  const {ARRIVAL_STREETS, ARRIVAL_Y, BANK_LIMIT, CLASS_ORDER, DECK_T, KIND_STYLE, NEW_X, NEW_Y, inOldCity, PAINT_LIFT, classOf, classStyle, deckMinimum, newClassStats} = RoadDesign;
  const {CAR, RESERVED, WALK, footprint, indexFace, rectFace, streetFaces} = surface;
  const {clamp,lerp,num}=CityMath;
  const {COLS,ROWS,districts:districtList,districtGrid}=city;
  const streets=[],junctions=[];
  const roadMask=new Uint8Array(COLS*ROWS),walkMask=new Uint8Array(COLS*ROWS);
  const buildingMask=new Uint8Array(COLS*ROWS);
  let highwayList,interchangeList;
  function isNewCell(x, z){ return x >= NEW_X || z >= NEW_Y; }
  function smoothPolyline(raw, yDefault, closedHint){
    if (raw.length < 2) return null;
    const closed = !!closedHint || Math.hypot(raw[0].x - raw[raw.length - 1].x, raw[0].z - raw[raw.length - 1].z) < 0.6;
    const pts = raw.map(p => ({x:p.x, y:isFinite(p.y) ? p.y : yDefault, z:p.z}));
    const distance = (a,b) => {
      const x=a.x-b.x, y=a.y-b.y, z=a.z-b.z;
      return Math.sqrt(x*x+y*y+z*z);
    };
    if (closed && pts.length > 2 && distance(pts[0],pts[pts.length - 1]) > 0.01) pts.push(pts[0]);
    const sp = [pts[0]];
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1], b=pts[i], len=distance(a,b);
      if(len<0.001) continue;
      const n=Math.ceil(len/1.5);
      for(let j=1;j<=n;j++) sp.push({x:lerp(a.x,b.x,j/n),y:lerp(a.y,b.y,j/n),z:lerp(a.z,b.z,j/n)});
    }
    if(sp.length<2)return null;
    const samples = [];
    let cum = 0;
    for (let i = 0; i < sp.length; i++){
      const p = sp[i];
      const a = sp[closed && i===0 ? sp.length-2 : Math.max(0, i-1)], b = sp[closed && i===sp.length-1 ? 1 : Math.min(sp.length-1,i+1)];
      let tx = b.x - a.x, tz = b.z - a.z;
      let tl = Math.hypot(tx, tz);
      if (tl < 1e-5){ tx = 1; tz = 0; tl = 1; }
      tx /= tl; tz /= tl;
      if (i > 0) cum += Math.hypot(p.x - sp[i - 1].x, p.z - sp[i - 1].z);
      samples.push({ x: p.x, z: p.z, y: p.y, tx, tz, nx: -tz, nz: tx, d: cum });
    }
    return { samples, length: cum, closed };
  }

  function groundStreet(r,i){
    const cls=classOf(r),cs=classStyle(cls);
    const sm=smoothPolyline(r.points,0,r.closed);
    if(!sm)return null;
    let district = r.district;
    if (!district){ const mid = sm.samples[Math.floor(sm.samples.length / 2)]; district = districtKindAt(mid.x, mid.z); }
    return {
      id:r.id,class:cls,width:clamp(r.width,2.2,16),
      lanes: clamp(Math.round(num(r.lanes, cs.lanes)), 1, 8),
      walk: clamp(num(r.sidewalk, cs.walk), 0, 4),
      verge: clamp(num(r.verge, cs.verge), 0, 6),
      curb: clamp(num(r.curb, 0.18), 0.08, 0.4),
      lamps: num(r.lamps, cs.lamps),
      crossing:!!r.crossing,seam:!!r.seam,mouths:r.mouths,junctions:[],district,
      points:r.points,samples:sm.samples,length:sm.length,closed:sm.closed,
      // 到达厅前的斑马线由航站楼装配，基准不能随道路数组顺序变化。
      surfaceY: city.site&&ARRIVAL_STREETS.has(r.id) ? ARRIVAL_Y : 0.028 + (i % 7) * 0.0011
    };
  }

  // 用最近线段内插里程和切向，弯道不再从最近的离散采样点向外推算。
  function projectJunction(road,x,z){
    const pts=road.samples;
    let best=Infinity,index=1,u=0;
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z;
      const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
      const d2=(a.x+dx*t-x)**2+(a.z+dz*t-z)**2;
      if(d2<best){best=d2;index=i;u=t;}
    }
    const a=pts[index-1],b=pts[index],tx=lerp(a.tx,b.tx,u),tz=lerp(a.tz,b.tz,u);
    const n=Math.hypot(tx,tz)||1;
    return {road,d:lerp(a.d,b.d,u),tx:tx/n,tz:tz/n};
  }
  function junctionApproaches(roads,x,z){
    const arms=roads.map(r=>projectJunction(r,x,z));
    for(const a of arms){
      // 对向道路改名后仍共用一处过街位置。每条街只采用最接近正交的横街，
      // 优先留给能布置斑马线的道路，桥面和小巷只需在路口中断标线。
      let best=-1;
      for(const b of arms){
        if(a===b)continue;
        const A=a.road,B=b.road,sin=Math.abs(a.tx*b.tz-a.tz*b.tx);
        const wide=Math.max(A.width,B.width)>=5;
        const paint=wide&&sin>=.61&&!A.crossing&&!B.crossing&&A.class!=='local'&&B.class!=='local';
        const score=(paint?2:0)+sin;
        if(score<=best)continue;
        best=score;
        a.other=B;a.sin=sin;a.paint=paint;
        a.clearR=B.width/(2*Math.max(sin,.5))+(wide&&B.class!=='local'?2.99:.42);
      }
    }
    return arms;
  }
  function buildJunctions(){
    const byId = new Map(streets.map(r=>[r.id,r]));
    for(const it of city.intersections){
      const roads=it.roads.map(id=>byId.get(id)).filter(Boolean);
      if(roads.length<2)continue;
      const arms=junctionApproaches(roads,it.x,it.z);
      junctions.push({x:it.x,z:it.z,arms});
      for(const arm of arms)arm.road.junctions.push(arm);
    }
  }
  function buildRoadMasks(){
    for (let ri = 0; ri < streets.length; ri++){
      const road = streets[ri];
      const half = road.width / 2;
      const outR = half + (.2 + road.walk + road.verge);
      for (let si = 0; si < road.samples.length; si += 1){
        const p = road.samples[si];
        const rr = Math.ceil(outR + 0.5);
        const ix0 = clamp(Math.floor(p.x - rr), 0, COLS - 1), ix1 = clamp(Math.ceil(p.x + rr), 0, COLS - 1);
        const iz0 = clamp(Math.floor(p.z - rr), 0, ROWS - 1), iz1 = clamp(Math.ceil(p.z + rr), 0, ROWS - 1);
        for (let z = iz0; z <= iz1; z++) for (let x = ix0; x <= ix1; x++){
          if (x < NEW_X && z < NEW_Y) continue;
          const dx = x + 0.5 - p.x, dz = z + 0.5 - p.z;
          const d2 = dx * dx + dz * dz;
          const idx = z * COLS + x;
          if (d2 <= half * half) {
            roadMask[idx]=1;
          }
          if (d2 <= outR * outR) walkMask[idx] = 1;
        }
      }
    }
    let rc = 0, wc = 0;
    for (let i = 0; i < roadMask.length; i++){ if (roadMask[i]) rc++; else if (walkMask[i]) wc++; }
    stats.roadCells=rc;
    stats.sidewalkCells=wc;
  }

  function normalizeCity(c){
    // 建筑 footprint：人行道不要铺到楼里
    for(const b of c.allBuildings){
      // 航站楼和新湾城的室内寻址矩形与实际落地轮廓不同。
      if((b.airport||b.newBay) && b.groundCells){
        for(const [x,z] of b.groundCells)buildingMask[z*COLS+x]=1;
        continue;
      }
      const x0 = clamp(Math.floor(num(b.x0, 0)), 0, COLS), x1 = clamp(Math.ceil(num(b.x1, 0)) + 1, 0, COLS);
      const z0 = clamp(Math.floor(num(b.y0, 0)), 0, ROWS), z1 = clamp(Math.ceil(num(b.y1, 0)) + 1, 0, ROWS);
      for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) buildingMask[z * COLS + x] = 1;
    }
    // 沿用原始顺序确定铺面标高。旧城街道由旧城地块提供，高架统一取 highways。
    const roads=c.roads.concat(c.fringe.roads);
    for(let i=0;i<roads.length;i++){
      const r=roads[i];
      if(r.legacy||r.elevated)continue;
      const street=groundStreet(r,i);
      if(street){
        street.index=streets.length;
        streets.push(street);
      }
    }
    buildJunctions();
    highwayList=normalizeHighways(c);
    interchangeList=normalizeInterchanges(c,highwayList);
    stats.roads=streets.length;
    stats.highways = highwayList.filter(h => h.kind !== 'ramp').length;
    stats.ramps = highwayList.filter(h => h.kind === 'ramp').length;
    stats.interchanges = interchangeList.length;
    stats.polyLength = +streets.reduce((a, r) => a + r.length, 0).toFixed(1);
    stats.byClass = newClassStats();
    stats.intersections=junctions.length;
    let totalLen = 0;
    for (const r of streets){
      stats.byClass[r.class].count++; stats.byClass[r.class].length += r.length; totalLen += r.length;
    }
    for (const h of highwayList){
      const cls = h.kind === 'ramp' ? 'ramp' : 'highway';
      let hl = 0;
      for (let k = 1; k < h.points.length; k++) hl += Math.hypot(h.points[k].x - h.points[k-1].x, h.points[k].z - h.points[k-1].z);
      stats.byClass[cls].count++; stats.byClass[cls].length += hl; totalLen += hl;
    }
    for (const c2 of CLASS_ORDER) stats.byClass[c2].length = +stats.byClass[c2].length.toFixed(1);
    stats.roadLength = +totalLen.toFixed(1);
    buildRoadMasks();
  }

  function districtIdxAt(x, z){
    const ix = clamp(Math.floor(x), 0, COLS - 1), iz = clamp(Math.floor(z), 0, ROWS - 1);
    return districtGrid[iz * COLS + ix] || 0;
  }
  function districtKindAt(x, z){
    const idx = districtIdxAt(x, z);
    if (idx && districtList[idx - 1] && districtList[idx - 1].kind) return districtList[idx - 1].kind;
    return 'downtown';
  }
  function styleAt(x, z){
    return KIND_STYLE[districtKindAt(x, z)] || KIND_STYLE.downtown;
  }
  function normalizeHighways(c){
    const joints=new Map();
    return c.highways.map(h=>{
      const minimum=deckMinimum(h);
      const pp=h.points.map(p=>({x:p.x,z:p.z,y:clamp(p.y,minimum,80),w:clamp(p.w??h.width,1.2,14)}));
      // 桥头两段即使端点重合，各自取单侧法向仍会留下楔形缝。
      // 相同位置、高度、宽度的顺接端，沿两侧邻点的连线共用同一横断面。
      for(const start of [true,false]){
        const p=pp[start?0:pp.length-1],q=pp[start?1:pp.length-2];
        const key=[p.x,p.z,p.y,p.w].map(v=>v.toFixed(4)).join('/');
        const peer=joints.get(key);
        if(!peer){joints.set(key,{p,q});continue;}
        if((q.x-p.x)*(peer.q.x-p.x)+(q.z-p.z)*(peer.q.z-p.z)>=0)continue;
        p.beyond=peer.q;peer.p.beyond=q;
      }
      let dx=0,dz=0;
      for(let i=1;i<pp.length;i++){
        dx+=Math.abs(pp[i].x-pp[i-1].x);
        dz+=Math.abs(pp[i].z-pp[i-1].z);
      }
      return {...h,points:pp,axis:dx>=dz?'x':'y',inter:[],isLower:false};
    });
  }

  function normalizeInterchanges(c,hws){
    const out=c.interchanges.map(ix=>({...ix,label:ix.name,number:ix.number||''}));
    // 指定上下层：优先按实际高度（polyline points 的 y / deckY），同高再按横纵轴
    for (const ix of out){
      const hs = ix.highways.map(id => hws.find(h => h.id === id)).filter(Boolean);
      if(hs.length===1){hs[0].inter.push(ix); ix.upper=hs[0].id;}
      if (hs.length < 2) continue;
      const hh=h=>h.deckY;
      const sorted = hs.slice().sort((a, b) => hh(b) - hh(a));
      let upper = sorted[0], lower = sorted[1];
      if (Math.abs(hh(upper) - hh(lower)) < 0.2){
        upper = hs.find(h => h.axis === 'x') || hs[0];
        lower = hs.find(h => h !== upper) || hs[1];
      }
      if (upper === lower) continue;
      upper.inter.push(ix);
      lower.inter.push(ix);
      lower.isLower = true;
      ix.upper = upper.id;
      ix.lower = lower.id;
      ix.deckY = Math.max(num(ix.deckY, 6), hh(upper));
    }
    return out;
  }
  function maskIndex(x, z){ return z * COLS + x; }
  function shorePoint(p,off){return {x:p.x+p.nx*off,z:p.z+p.nz*off};}
  function laneFace(a,b,lo,hi){
    return footprint([shorePoint(a,lo),shorePoint(a,hi),shorePoint(b,hi),shorePoint(b,lo)]);
  }
  // 丁字口的外角沿横街切线收进，绘制的路面与两侧人行道的切口共用端点。
  function taperFor(road){
    const mouths=[];
    road.mouths?.forEach((m,k)=>{
      if(!m)return;
      const p=road.samples[k?road.samples.length-1:0],sign=k?1:-1;
      const denom=p.tx*m.tz-p.tz*m.tx;
      if(Math.abs(denom)<.38)return;
      const skew=-(p.nx*m.tz-p.nz*m.tx)/denom;
      mouths.push({d:p.d,skew,sign,run:Math.max(4,road.width*.825*Math.abs(skew))});
    });
    return (p,off)=>{
      let back=0;
      for(const m of mouths)if(m.skew*off*m.sign<0)
        back+=m.skew*off*Math.max(0,1-Math.abs(m.d-p.d)/m.run);
      return {x:p.x+p.nx*off+p.tx*back,z:p.z+p.nz*off+p.tz*back};
    };
  }
  // 只给临水尽端收边。工地、桥头和出入口同样可能没有普通横街，
  // 不能从“最后一个节点”推断是否封口。所有尺寸都从各自最后一段反量。
  const QUAY_ENDS=new Map([
    ['st-i1','loading'],['st-i3','loading'],['st-p2','loading'],['st-p6','loading'],
    // 南港二期移到西岸后，二号码头路不再是工地入口。
    ['st-i2','loading'],
    ['st-p3','pickup'],['cape-05','pickup'],['cape-l5','walk']
  ]);
  function prepareQuayEnd(road){
    const use=QUAY_ENDS.get(road.id);
    if(!use||road.closed||road.crossing||road.mouths?.[1])return;
    const pts=road.samples,tip=pts.at(-1),prev=road.points.at(-2);
    let room=Math.min(12,Math.hypot(tip.x-prev.x,tip.z-prev.z)-.5);
    for(const ix of road.junctions)room=Math.min(room,road.length-ix.d-ix.clearR-1);
    if(room<3)return;
    road.quay={use,room};
    // 把侧石内收成四分之一圆。仅重采样最后 2.5 米，不越过原路面和两边步道。
    const radius=Math.min(.48,road.width*.10);
    const at=(back,inset=0)=>({...tip,x:tip.x-tip.tx*back,z:tip.z-tip.tz*back,
      d:road.length-back,quayInset:inset});
    while(pts.length>1&&pts.at(-1).d>road.length-2.55)pts.pop();
    pts.push(at(2.5),at(1.75),at(1));
    for(let i=0;i<=6;i++){
      const angle=Math.PI*i/12;
      pts.push(at(radius*(1-Math.sin(angle)),radius*(1-Math.cos(angle))));
    }
    stats.quayEnds++;
  }
  function quayShoulder(p,side){
    if(!p.quayInset)return p;
    return {...p,x:p.x-p.nx*side*p.quayInset,z:p.z-p.nz*side*p.quayInset};
  }
  // 两条街同时在拐角终止时，垂直端面之间会漏掉一个扇区。
  // 取两条实际外缘封角。独立登记，连同两侧街道自己的路缘一起裁掉。
  function paveBends(){
    for(const {arms} of junctions){
      if(arms.length!==2||arms.some(a=>a.road.closed||Math.min(a.d,a.road.length-a.d)>.04))continue;
      const [a,b]=arms.map(({road,d})=>{
        const sign=d<.04?1:-1;
        return {road,p:road.samples.at(sign>0?0:-1),sign};
      });
      const cross=(a.p.tx*b.p.tz-a.p.tz*b.p.tx)*a.sign*b.sign;
      if(Math.abs(cross)<.01||Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)>.04)continue;
      const [u,v]=cross>0?[a,b]:[b,a];
      const o=u.p,p=u.sign>0?o.right:o.left,q=v.sign>0?v.p.left:v.p.right;
      const points=[o,p,{x:o.x+(p.x+q.x-2*o.x)*Math.SQRT1_2,z:o.z+(p.z+q.z-2*o.z)*Math.SQRT1_2},q];
      const road=a.road.crossing?b.road:a.road,face=footprint(points);
      indexFace(face,CAR,streets.length,p,q,road.surfaceY);
      (road.bends??=[]).push({points,face});
    }
  }
  function indexStreetFaces(){
    for(const r of streets){
      prepareQuayEnd(r);
      const half=r.width/2,outer=half+(r.crossing?0:.2)+r.walk+r.verge,edge=taperFor(r);
      const pts=r.samples,last=pts.at(-1);
      if(r.seam)r.seamStart=0;
      else if(r.id.startsWith('quay-')&&
        (last.x===0&&last.z>=0&&last.z<NEW_Y||last.z===0&&last.x>=0&&last.x<NEW_X))r.seamStart=r.length;
      for(let i=0;i<pts.length;i++){
        const a=pts[i];
        const extent=half-(a.quayInset||0);
        a.left=edge(a,extent);a.right=edge(a,-extent);
        if(!i)continue;
        const b=pts[i-1];
        if(inOldCity((a.x+b.x)/2,(a.z+b.z)/2))continue;
        b.carriage=footprint([b.right,b.left,a.left,a.right]);
        indexFace(b.carriage,CAR,r.index,b,a,r.crossing ? .041 : r.surfaceY);
        if(r.walk>.04||r.verge>.04)for(const sign of [-1,1]){
          const from=quayShoulder(b,sign),to=quayShoulder(a,sign);
          indexFace(laneFace(from,to,sign*half,sign*outer),WALK,r.index,b,a);
        }
      }
    }
    paveBends();
    for(const h of highwayList){
      if(!h.landing&&!h.access)continue;
      for(let i=1;i<h.samples.length;i++){
        const a=h.samples[i-1],b=h.samples[i];
        if(Math.min(a.y,b.y)>BANK_LIMIT)continue;
        indexFace(footprint([shorePoint(a,-a.full/2),shorePoint(a,a.full/2),
          shorePoint(b,b.full/2),shorePoint(b,-b.full/2)]),CAR,-1,a,b,Math.min(a.y,b.y));
      }
    }
    // 电厂门前回车坪由厂区铺设。路缘在回车坪边界收口，脚下高度也取同一块面。
    if(city.site){
      const {apron,gate:[x]}=city.site.plant;
      indexFace(rectFace(x-apron.width/2,apron.z0,x+apron.width/2,apron.z1),RESERVED,-1,null,null,apron.top);
    }
    // T1 到达层的实体站台和触感边带由航站楼模块绘制。上层只保留 fy-dep 的平直桥面。
    const t=city.site?.terminal;
    if(t){
      const reserve=(u0,v0,u1,v1,h,profile=null,overlay=false)=>{
        const corners=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>{
          const [x,z]=city.site.world(u,v);
          return {x,z};
        });
        const face=footprint(corners);
        if(profile)face.profile=profile;
        indexFace(face,RESERVED,-1,null,null,h,overlay);
      };
      // 先登记西门坡道，它在接送平台上挖出一条通往门槛的缓坡。
      reserve(-1.65,18.85,0,22.15,.016,(x,z)=>
        lerp(.016,.1125,clamp(-city.site.local(x,z)[0]/1.65,0,1)));
      reserve(-6.676,-1.5,-.153,t.d-.5,.1125);
      // The side door crosses into the hall a few centimetres beyond its
      // centre plane. Keep the plaza level under the whole threshold.
      reserve(25.6,-.18,27.4,.1,.0415);
      reserve(1,-14.16,t.w-5,-.04,.0415);
      for(let i=0;i<6;i++){
        const v=19.05+i*.632;
        reserve(-12.9,v-.159,-7.1,v+.159,ARRIVAL_Y+PAINT_LIFT,null,true);
      }
    }
    // 地铁明挖口和地下车站的电梯、梯井始终保留真实开口。
    const cut=city.railCut;
    if(cut)indexFace(rectFace(cut.x0,cut.z0,cut.x1,cut.z1),RESERVED,-1,null,null,null);
    if(city.site)for(const [l,t,r,b] of newBayRoads.cover)
      indexFace(rectFace(l,t,r,b),RESERVED,-1);
    for(const hole of city.stationCuts||[])if(hole.points?.length===4)
      indexFace(footprint(hole.points.map(([x,z])=>({x,z}))),RESERVED,-1,null,null,null);
  }
  function surfaceCuts(bounds,owner,kind){
    const {x0,z0,x1,z1}=bounds;
    let found;
    for(let iz=Math.floor(z0/8);iz<=Math.floor(z1/8);iz++)
      for(let ix=Math.floor(x0/8);ix<=Math.floor(x1/8);ix++){
        const list=streetFaces.get(iz*2048+ix);
        if(!list)continue;
        for(const f of list){
          if(f.owner===owner||f.x0>=x1-.00001||f.x1<=x0+.00001||f.z0>=z1-.00001||f.z1<=z0+.00001)continue;
          if(kind===CAR&&f.kind!==RESERVED&&(f.kind!==CAR||f.h<bounds.h||f.h===bounds.h&&f.owner>owner))continue;
          if(kind===WALK&&f.kind===WALK&&f.owner>owner)continue;
          (found??=new Set()).add(f);
        }
      }
    return found;
  }
  // 对凸多边形作差。只递归裁切位于当前半平面内部的部分，插值保留顶点 UV 和坡高。
  function subtractFace(pieces,clip){
    const planes=clip.planes,next=[];
    for(let poly of pieces){
      let separate=false;
      for(let i=0;i<planes.length&&!separate;i+=3){
        const u=planes[i],v=planes[i+1],c=planes[i+2];
        separate=true;
        for(const p of poly)if(u*p[0]+v*p[2]+c>.000001){separate=false;break;}
      }
      if(separate){next.push(poly);continue;}
      for(let i=0;i<planes.length&&poly.length>=3;i+=3){
        const u=planes[i],v=planes[i+1],c=planes[i+2],inside=[],outside=[];
        let a=poly[poly.length-1],da=u*a[0]+v*a[2]+c;
        for(const p of poly){
          const dp=u*p[0]+v*p[2]+c;
          if(da*dp<0){
            const t=da/(da-dp),cut=a.map((d,j)=>d+(p[j]-d)*t);
            inside.push(cut);outside.push(cut);
          }
          if(dp<=0)outside.push(p);
          if(dp>=0)inside.push(p);
          a=p;da=dp;
        }
        if(outside.length>2)next.push(outside);
        poly=inside;
      }
    }
    return next;
  }
  function sampleDistance(h){
    let d = 0;
    h.cum = [0];
    for (let i = 1; i < h.samples.length; i++){
      d += Math.hypot(h.samples[i].x - h.samples[i - 1].x, h.samples[i].z - h.samples[i - 1].z);
      h.cum.push(d);
    }
    h.length = d;
  }
  function streetSample(road,d){
    const pts=road.samples;
    d=road.closed?(d%road.length+road.length)%road.length:clamp(d,0,road.length);
    let lo=0,hi=pts.length-1;
    while(hi>lo+1){
      const mid=(hi+lo)>>1;
      if(pts[mid].d<d)lo=mid;else hi=mid;
    }
    const a=pts[lo],b=pts[hi],u=(d-a.d)/(b.d-a.d||1);
    return {x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),nx:lerp(a.nx,b.nx,u),nz:lerp(a.nz,b.nz,u),d};
  }
  function sampleAt(h, d){
    const s = h.samples;
    if (!s.length) return null;
    d = clamp(d, 0, h.length);
    let lo = 0, hi = h.cum.length - 1;
    while (lo + 1 < hi){
      const mid = (lo + hi) >> 1;
      if (h.cum[mid] <= d) lo = mid; else hi = mid;
    }
    const t = (d - h.cum[lo]) / Math.max(0.0001, h.cum[hi] - h.cum[lo]);
    const a = s[lo], b = s[hi];
    return {
      x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t),
      y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t),
      full: lerp(a.full, b.full, t),
      tx: lerp(a.tx, b.tx, t), tz: lerp(a.tz, b.tz, t),
      nx: lerp(a.nx, b.nx, t), nz: lerp(a.nz, b.nz, t)
    };
  }

  function fullWidth(h, w){
    // cityplan 已确认 points[].w 是桥面总宽：deck=9，ramp 7->4；不要乘 2
    if (h.kind === 'ramp') return clamp(w, 2.6, 9);
    return clamp(w, h.landing ? 7 : 8, 10);
  }

  function buildHighwaySamples(h){
    const pts = h.points;
    const raw = [];
    for (let i = 0; i < pts.length - 1; i++){
      const a = pts[i], b = pts[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.max(1, Math.ceil(len / 3));
      for (let s = 0; s < steps; s++){
        const t = s / steps;
        raw.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t) });
      }
    }
    const last = pts[pts.length - 1];
    raw.push({ x: last.x, z: last.z, y: last.y, w: last.w });
    const out = [];
    for (let i = 0; i < raw.length; i++){
      const p = raw[i];
      const a=raw[i-1]||pts[0].beyond||p,b=raw[i+1]||last.beyond||p;
      let tx = b.x - a.x, tz = b.z - a.z;
      let tl = Math.hypot(tx, tz);
      if (tl < 1e-5){ tx = 1; tz = 0; tl = 1; }
      tx /= tl; tz /= tl;
      out.push({
        x: p.x, z: p.z, y:p.y, w: p.w,
        tx, tz, nx: -tz, nz: tx,
        full: fullWidth(h, p.w)
      });
    }
    h.samples = out;
    sampleDistance(h);
    if (h.kind === 'deck'){
      for (const s of out){
        if(s.y<4)continue;
        const clear = s.y - DECK_T;
        if (stats.minClearance === null || clear < stats.minClearance) stats.minClearance = clear;
      }
    }
  }

  function edgePoint(s, off){
    return { x: s.x + s.nx * off, z: s.z + s.nz * off, y: s.y };
  }
  const overhead=new Map();
  function indexOverhead(){
    function obstacle(p,half,bottom){
      if(bottom<.45)return;
      const item={x:p.x,z:p.z,half,bottom};
      for(let iz=Math.floor((p.z-half-7)/16);iz<=Math.floor((p.z+half+7)/16);iz++)
        for(let ix=Math.floor((p.x-half-7)/16);ix<=Math.floor((p.x+half+7)/16);ix++){
          const k=iz*1024+ix;
          let bin=overhead.get(k);
          if(!bin){bin=[];overhead.set(k,bin);}
          bin.push(item);
        }
    }
    for(const line of city.railways||[]){
      if(line.underground)continue;
      for(const p of line.points){
        if(p.s>line.drawEnd||p.y<=1.35)continue;
        const station=line.stations.some(s=>Math.abs(s.s-p.s)<20);
        obstacle(p,station?8.42:3.28,p.y-(station?2.03:1.78));
      }
    }
    for(const h of highwayList)for(const p of h.points)obstacle(p,p.w*.5+.25,p.y-DECK_T-.12);
  }
  function overheadBlocked(x,z,y,rise,radius=.3){
    const t=city.site?.terminal;
    if(t&&y<8.19&&y+rise>7.93){
      const [u,v]=city.site.local(x,z);
      if(u+radius>-15.67&&u-radius<0&&v+radius>-4&&v-radius<t.d+2)return true;
    }
    const bin=overhead.get(Math.floor(z/16)*1024+Math.floor(x/16));
    if(bin)for(const p of bin){
      if(p.bottom<y+.24||p.bottom>y+rise+.16)continue;
      if((p.x-x)**2+(p.z-z)**2<(p.half+radius)**2)return true;
    }
    return false;
  }

  normalizeCity(city);
  return {COLS,ROWS,buildHighwaySamples,buildingMask,edgePoint,highwayList,
    inOldCity,indexOverhead,indexStreetFaces,interchangeList,isNewCell,laneFace,maskIndex,overheadBlocked,
    junctions,streets,roadMask,walkMask,quayShoulder,streetSample,sampleAt,shorePoint,styleAt,subtractFace,surfaceCuts,taperFor};
}
