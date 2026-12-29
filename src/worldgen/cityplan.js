// 潮湾市公共测绘。地契工具传入原始网格，游戏与地图工具使用投影后的地块。
// 只在地块离线拟合时把填楼前的场地交给规划器。
function createCityPlan(region, deeds, lotsSource, planning, options){
  'use strict';
  options??={};
  const east=region?region.x:u=>u, south=region?region.z:v=>v;
  const oldX=region?region.unX:east, oldZ=region?region.unZ:south;
  const shift=0;
  const COLS=region?region.columns:768, ROWS=region?region.rows:576, FLOOR_H=FLOOR1_Y;
  const LEGACY={w:WORLD_W,h:WORLD_H,x0:0,y0:0,x1:WORLD_W-1,y1:WORLD_H-1};
  var BOUNDS = { x0: 0, y0: 0, x1: COLS - 1, y1: ROWS - 1, w: COLS, h: ROWS };
  // Projected city uses the western berth. Keep the unprojected survey for legacy tooling.
  var worksite=region?region.yard:{id:'south-quay',name:'南港二期工地',x0:90,y0:395+shift,x1:123,y1:430+shift,shift,
    origin:[0,0],yaw:0,world:(x,z)=>[x,z],local:(x,z)=>[x,z],
    gate:{x:107,z:394+shift},pedestrian:{x:112,z:394+shift},floors:5,storey:3.2,
    tower:{x:98,z:407.8+shift},frame:{x0:92,z0:411+shift,x1:105,z1:427+shift},
    contains:function(x,z,pad){pad=pad||0;return x>=90-pad && x<124+pad && z>=395+shift-pad && z<431+shift+pad;},
    access:function(x,z){return x>=103.5 && x<=110.5 && z>=379+shift && z<395+shift;}};
  var WORLD_SEED = 0x5a17c17;

  const {hashStr,clamp}=CityMath;
  function inLegacy(x, y) { return x >= LEGACY.x0 && x <= LEGACY.x1 && y >= LEGACY.y0 && y <= LEGACY.y1; }
  function isNew(x, y) { return x >= 0 && x < COLS && y >= 0 && y < ROWS && !inLegacy(x, y); }

  const {landforms,lagoons,roundBank,districts,districtById,old,port,quay,village,
    landGrid,districtGrid,bridgeGrid,railGrid,reserved,alignDistrictsToStreets}=
    surveyDistricts({region,east,south,oldX,oldZ,COLS,ROWS,inLegacy});
  function indexAt(x,y) {
    return x>=0 && y>=0 && x<COLS && y<ROWS ? Math.floor(y)*COLS + Math.floor(x) : -1;
  }
  let fringeDistrict=null;
  function districtAt(tx, ty) {
    if(tx<0 || ty<0){
      if(fringe.cell(tx,ty)==='~')return null;
      const id=fringeDistrict?fringeDistrict(Math.floor(tx),Math.floor(ty)):ty>=worksite.y0-10?port:old;
      return districts[id-1];
    }
    return districts[districtGrid[indexAt(tx,ty)]-1] || null; }
  function landAt(tx,ty) { if(tx<0||ty<0)return fringe.cell(tx,ty)==='~'?null:landforms[0];return landforms[landGrid[indexAt(tx,ty)]-1] || null; }
  function bridgeAt(tx,ty) { return bridges[bridgeGrid[indexAt(tx,ty)]-1] || null; }
  function isReserved(tx,ty) { return !!reserved[indexAt(tx,ty)]; }
  function isSea(tx,ty) { if(tx<0||ty<0)return fringe.cell(tx,ty)==='~';var i=indexAt(tx,ty); return !landGrid[i] && !bridgeGrid[i] && !pierGrid[i]; }

  const {projected, alignment, roundBends, easeGrade} = roadCurves({region, east, south});
  const {roads, intersections, pathLength, dist2Seg, distToPath, crossPoints, addPath, fringe,
    roadSpansX, roadSpansY, roadSpanInfo, bridges} = surfaceStreets({region, deeds, east, south, oldX, oldZ, FLOOR_H, worksite, landforms, roundBank, districtGrid,
    bridgeGrid, railGrid, reserved, indexAt, landAt, projected, alignment, easeGrade,
    maskIndex});
  function bridgeHeightAt(x,z) {
    var b=bridgeAt(x,z);
    if (!b) return null;
    const s=b.along(x,z),walk=b.onSpan(s)&&Math.abs(b.across(x,z))>b.roadWidth*.5;
    return b.height(s)+(walk ? .105 : 0);
  }

  const {highways, interchanges, portOffset, approaches, sailSpan, capeSpan, offsetAt, nearestIndex,
    highwayRoutes, islandSpine} = highwayAlignments({region, east, south, roads, addPath, bridges, projected, alignment, roundBends, easeGrade});

  const {railways, stations, railStops, railById, stationById, railCut, railSection, railway} = railNetwork({region, east, south, oldX, oldZ, bridges, projected, alignment, easeGrade, sailSpan,
    capeSpan, offsetAt, nearestIndex, islandSpine});

  /* 逐段扫描窄包围盒，避免环城路的每个采样点都与整座城比较。 */
  // 路堤内的完整墙格和仅供布局避让的边格分开。重叠处始终保留实体。
  var HARD_BANK=1,RAIL_MARGIN=2,RAIL_BED=4;
  var bankMask = new Uint8Array(COLS * ROWS);
  function railMarginAt(x,z){
    return bankMask[indexAt(x,z)]===RAIL_MARGIN;
  }
  // 轨道本身不供街面人群生成或寻路。实际通行净空由梁、护墙和站台的模型决定。
  function railBedAt(x,z){
    var i=indexAt(x,z);
    return (bankMask[i]&(HARD_BANK|RAIL_BED))===RAIL_BED && !railGrid[i];
  }
  var roadMask = new Uint8Array(COLS * ROWS);
  var sideMask = new Uint8Array(COLS * ROWS);
  var structureMask = new Uint8Array(COLS * ROWS);
  function maskIndex(x, y) { return y * COLS + x; }
  function rasterPath(pts,radius,write) {
    var rr=radius*radius;
    for(var i=1;i<pts.length;i++) {
      var a=pts[i-1],b=pts[i];
      var x0=Math.max(0,Math.floor(Math.min(a.x,b.x)-radius)),x1=Math.min(COLS-1,Math.ceil(Math.max(a.x,b.x)+radius));
      var z0=Math.max(0,Math.floor(Math.min(a.z,b.z)-radius)),z1=Math.min(ROWS-1,Math.ceil(Math.max(a.z,b.z)+radius));
      for(var z=z0;z<=z1;z++) for(var x=x0;x<=x1;x++) {
        if(inLegacy(x,z)) continue;
        var d2=dist2Seg(x+0.5,z+0.5,a.x,a.z,b.x,b.z);
        if(d2<=rr) write(z*COLS+x,d2);
      }
    }
  }
  highways.forEach(function(h) {
    rasterPath(h.points,h.width/2+1.25,function(i){structureMask[i]=1;if(h.kind==='ramp') reserved[i]=1;});
    /* 坡脚按各格在这条匝道上的最近投影计算净高。相邻线段的圆头会交叠，
       不能让较高处的端帽盖住入口平坡。不同匝道仍各自占用独立的路基。 */
    var profile=new Map();
    h.points.forEach(function(p,k){
      if(!k) return;
      var q=h.points[k-1];
      if(Math.min(p.y,q.y)>=2.85)return;
      var dx=p.x-q.x,dz=p.z-q.z,span=dx*dx+dz*dz||1;
      rasterPath([q,p],(p.w+q.w)/4,function(i,d2){
        var prev=profile.get(i);
        if(prev && prev.d2<=d2)return;
        var x=i%COLS+.5,z=Math.floor(i/COLS)+.5;
        var t=clamp(((x-q.x)*dx+(z-q.z)*dz)/span,0,1);
        profile.set(i,{d2:d2,y:q.y+(p.y-q.y)*t});
      });
    });
    profile.forEach(function(at,i){
      if(at.y>=2.85)return;
      reserved[i]=1;
      if(at.y>.38)bankMask[i]=HARD_BANK;
      else roadMask[i]=1;
    });
  });
  // 地下线只在出入口占地，地面建筑和路网从隧道上方通过。
  var railClearance=new Float32Array(COLS*ROWS);
  railways.forEach(function(line){
    if(line.underground)return;
    var top=line.points.filter(function(p){return p.s>=(line.portal||0) && p.s<=line.drawEnd;});
    rasterPath(top,4.25,function(i){structureMask[i]=1;reserved[i]=1;});
    for(var j=1;j<top.length;j++){
      var base=top[j].y,groundRun=line.byGroundStation(top[j].s);
      rasterPath([top[j-1],top[j]],3.85,function(i,d2){
        // 线段端帽不能穿过洞口，把上方本可行车的隧道顶标为墙。
        if(line.cut && i%COLS+.5<line.cut.x0)return;
        railClearance[i]=Math.min(railClearance[i]||1e3,base);
        // 低位引道的高度沿轨变化。外沿和能钻入的梁下交给实际梁、挡墙判定。
        if(base>=2.85 || d2>=9)return;
        if(!groundRun)bankMask[i]|=HARD_BANK;
        else bankMask[i]|=(d2<railSection.bedWidth**2/4?RAIL_BED:RAIL_MARGIN);
      });
    }
  });
  railStops.forEach(function(stop){
    if(stop.underground)return;
    var loop=[],line=railById.get(stop.lineId),axis=line.at(stop.s),half=railSection.half;
    for(var t=-half;t<=half;t+=1)loop.push(line.at(stop.s+t));
    // 两端的圆形缓冲区只用于避免生成建筑和摊位，不能封住站外的空地。
    // 地面站都是直线站台。只把四角都落在实体内的砖格标为整格墙。
    var pad=(Math.abs(axis.dx)+Math.abs(axis.dz))*.5;
    rasterPath(loop,8.7,function(i,d2){
      structureMask[i]=1;reserved[i]=1;railClearance[i]=stop.y;
      if(!stop.atGrade || d2>=7.67*7.67)return;
      var x=i%COLS+.5-axis.x,z=Math.floor(i/COLS)+.5-axis.z;
      var along=Math.abs(x*axis.dx+z*axis.dz),across=Math.abs(z*axis.dx-x*axis.dz);
      var inside=along+pad<=half && across+pad<=railSection.wall+railSection.wallWidth/2;
      bankMask[i]|=(inside?HARD_BANK:RAIL_MARGIN);
    });
  });
  for(var cz=railCut.z0;cz<railCut.z1;cz++)for(var cx=railCut.x0;cx<railCut.x1;cx++){
    bankMask[cz*COLS+cx]=RAIL_BED;reserved[cz*COLS+cx]=1;
  }
  // 侧石到门前格中心的净距。以连续的中心线测量，弯道也按实际路宽退界。
  if(region)for(const r of roads){
    if(r.legacy||r.elevated||r.crossing)continue;
    r.sidewalk=Math.max(r.sidewalk||0,r.width>=5?1.85:r.width>=3?1.42:1.07);
    r.verge=r.width>=5?.24:0;
  }
  let curbDistance = planning ? new Float32Array(COLS*ROWS).fill(Infinity) : null;
  roads.forEach(function(r){
    if(r.legacy || r.elevated) return;
    var half=r.width/2+0.06;
    rasterPath(r.points,half+r.sidewalk+r.verge+0.18,function(i,d2){
      if (!landGrid[i] && !(r.crossing && bridgeGrid[i])) return;
      if(r.mouths){
        var x=i%COLS+.5,z=Math.floor(i/COLS)+.5;
        for(var k=0;k<2;k++){
          var m=r.mouths[k];if(!m)continue;
          var p=r.points[k?r.points.length-1:0],q=r.points[k?r.points.length-2:1];
          if(Math.abs(x-p.x)>half+3 || Math.abs(z-p.z)>half+3)continue;
          // 丁字口的路面和人行道掩码在横街中心线处同步截止。
          if(((x-p.x)*m.tz-(z-p.z)*m.tx)*((q.x-p.x)*m.tz-(q.z-p.z)*m.tx)<0)return;
        }
      }
      if(curbDistance)curbDistance[i]=Math.min(curbDistance[i],Math.sqrt(d2)-r.width*.5);
      if (d2<=half*half) roadMask[i]=1;
      else sideMask[i]=1;
    });
  });
  for(var cell=0;cell<landGrid.length;cell++) {
    if(bridgeGrid[cell] && !roadMask[cell]) sideMask[cell]=1;
  }

  // 环湖公园留出连续步道、林带和通向周围街道的开口。
  var lakeBelt=new Uint8Array(COLS*ROWS);
  lagoons.forEach(function(lake,i){
    var line=lake.points.map(function(p){return {x:p[0],z:p[1]};});
    line.push(line[0]);
    rasterPath(line,i===0?11:7.5,function(k,d2){
      if(!landGrid[k] || roadMask[k])return;
      lakeBelt[k]=1;
      reserved[k]=1;
    });
  });

  /* 互通内侧留作交通绿岛，不在车道围合的中心塞入楼房。 */
  var islandsInRoad = [[377.05,160.05,10],[407.6,190.6,8],[156.85,266,10]];
  if(region)islandsInRoad=[[east(393.5)-16.45,south(176.5)-16.45,10],
    [east(393.5)+14.1,south(176.5)+14.1,8],[east(170.5)-portOffset-20,south(282.5)-30,13]];
  islandsInRoad.forEach(function(a){
    var r=Math.ceil(a[2]+2);
    for(var y=Math.floor(a[1])-r;y<=a[1]+r;y++) for(var x=Math.floor(a[0])-r;x<=a[0]+r;x++) {
      if(Math.hypot(x+0.5-a[0],y+0.5-a[1])>r) continue;
      reserved[y*COLS+x]=1;
      structureMask[y*COLS+x]=2;
    }
  });

  /* 车站选址和滨水步道共用岸距。 */
  var shoreDistance=boundaryDistance(false), seaDepth=boundaryDistance(true);

  const {stationCuts, entryPoint, entryLocal, stationApproaches, stationApproachAt} = stationApproachesPlan({region, COLS, inLegacy, isNew, landforms, landGrid, bridgeGrid, reserved, indexAt, landAt,
    fringe, highways, railways, stations, railStops, railById, stationById, bankMask,
    roadMask, sideMask, structureMask, shoreDistance});

  /* ---------- 交叉点（给 life / props / UI） ---------- */
  (function computeIntersections() {
    var ground = roads.filter(function (r) { return !r.legacy && !r.elevated; });
    var id = 0;
    for (var i = 0; i < ground.length; i++) for (var j = i + 1; j < ground.length; j++) {
      var a = ground[i], b = ground[j];
      if (a.x1 < b.x0 || b.x1 < a.x0 || a.y1 < b.y0 || b.y1 < a.y0) continue;
      var cp = crossPoints(a._pts, b._pts);
      cp.forEach(function (p) {
        // 只合并同一个路口的记录，不丢掉跨过主路后改名的后半条街。
        var ix = intersections.find(function (q) { return Math.hypot(q.x-p.x,q.z-p.y)<3; });
        if(!ix){
          ix={id:'jx-'+String(++id).padStart(3,'0'),x:p.x,z:p.y,roads:[],classes:[],type:'cross'};
          intersections.push(ix);
        }
        for(var r of [a,b])if(!ix.roads.includes(r.id)){
          ix.roads.push(r.id);ix.classes.push(r.class);
        }
      });
    }
  })();

  /* 深水优先。waterRects 只描述港池的精细布景范围，不再用矩形水塘拼海岸。 */
  var waterRects = [
    { x0:79,y0:352,x1:90,y1:368 }, { x0:123,y0:352,x1:135,y1:374 },
    { x0:445,y0:136,x1:458,y1:149 }, { x0:456,y0:231,x1:471,y1:252 },
    { x0:714,y0:210,x1:739,y1:221 }, { x0:464,y0:265,x1:477,y1:278 },
    { x0:483,y0:24,x1:494,y1:35 }, { x0:167,y0:511,x1:177,y1:528 },
    { x0:715,y0:236,x1:734,y1:247 }
  ];
  var piers = [
    {id:'pier-fish',name:'东埠鱼市',x0:445,y0:142,x1:452,y1:143,height:0.46},
    {id:'pier-cargo',name:'货运栈桥',x0:467,y0:272,x1:468,y1:278,height:0.46},
    {id:'pier-yacht',name:'游艇栈桥',x0:483,y0:29,x1:488,y1:30,height:0.46}
  ];
  if(region)for(const p of waterRects.concat(piers)){
    p.x0=Math.floor(east(p.x0));p.x1=Math.ceil(east(p.x1));
    p.y0=Math.floor(south(p.y0));p.y1=Math.ceil(south(p.y1));
  }
  // Survey the fishing jetty from the lane, not from a guessed offshore
  // rectangle. One landward plank overlaps the bank across its full width.
  if(region){
    const lane=roads.find(r=>r.id==='cape-05').points.at(-1);
    const x=Math.round(lane.x),z=Math.floor(lane.z);
    let root=z;
    while(root<ROWS-1&&[-2,-1,0,1].every(i=>landAt(x+i,root)))root++;
    if(root===z||root+16>=ROWS)throw Error('Missing fishing village shore');
    piers.push({id:'pier-heron',name:'鹭湾渔埠',x0:x-2,x1:x+1,y0:root-1,y1:root+12,height:.46});
    waterRects[7]={x0:x-10,x1:x+9,y0:root-3,y1:root+16};
  }
  var pierGrid = new Uint8Array(COLS*ROWS);
  piers.forEach(function(p,i){
    for(var y=p.y0;y<=p.y1;y++) for(var x=p.x0;x<=p.x1;x++){
      var j=y*COLS+x;
      pierGrid[j]=i+1; reserved[j]=1; districtGrid[j]=p.id==='pier-heron'?village:quay;
    }
  });
  function pierAt(x,y) {
    const id=pierGrid[indexAt(x,y)];
    return id?piers[id-1]:null;
  }
  let surfaces;
  function walkHeightAt(x,y) {
    if(region&&x>=696&&x<740&&y>=543&&y<569){
      const h=HospitalPlan.thresholdHeight(x,y);
      if(h!=null)return h;
    }
    if(region&&!options.beforePolice&&PolicePlan.inside(x,y)){
      if(x>=508.39&&x<=515.61&&y>739)return .166;
      const {left,right,garage,top}=PolicePlan.drive;
      if(x>=left&&x<=right&&y>=garage)return top;
      return .115;
    }
    if(region&&MuseumPlan.inLot(x,y)){
      const gate=MuseumPlan.gates[y>575.5?1:0];
      if(Math.abs(x-gate.cx)<1.35)return .1+.03*clamp(1-(y-gate.cz)*gate.nz/.48,0,1);
      return .1;
    }
    if(region&&x>544&&x<675&&y>142&&y<269){
      if(newBayRoads.ramp(x,y))return newBayRoads.grade(x,y)??.013;
      if(!surfaces?.streets.pavingReady()&&newBayRoads.paving(x,y))return newBayRoads.plazaY;
    }
    if(region){
      for(const p of region.ports)if(Math.abs(x-p.x)<=p.half&&y>=p.land&&y<=p.z)
        return p.id==='marina'&&y<p.land+1.5?region.marina.surface(x,y):.16;
      if(region.sanctuary(x,y))return region.hillY(x,y);
    }
    const p=pierAt(x,y);
    if(p)return p.height;
    // 路面、桥头和地块使用实际几何。地图字母只描述用地，不能决定脚下高度。
    const road=surfaces?.streets;
    const street=road?.pavingYAt(x,y);
    if(street!=null)return street;
    const concourse=region?.marina.surface(x,y);
    if(concourse!=null)return concourse;
    const corridor=shorePaths?.get(indexAt(x,y));
    if(corridor){
      const a=corridor.points.at(-2),b=corridor.points.at(-1);
      // Only the last, south-facing gangways rise to their decks.
      return b.y===a.y?a.y:a.y+(b.y-a.y)*clamp((y-a.z)/(b.z-a.z),0,1);
    }
    const court=musicHallDefinition.surfaceYAt(x,y)??surfaces?.works.surfaceYAt(x,y)??surfaces?.parks.surfaceYAt(x,y);
    if(court!=null)return court;
    if(region && (region.designed(x,y)||((x>1016+region.moveX&&y>=446+region.moveZ||
        x>1088+region.moveX&&y>=371+region.moveZ)&&landAt(x,y))))return .03;
    return road?.pavingReady()?null:bridgeHeightAt(x,y);
  }
  var seamPlazas = [
    {id:'seam-plaza-east',name:'钟楼前地',edge:'east',x0:99,y0:32,x1:111,y1:48},
    {id:'seam-plaza-south',name:'关前广场',edge:'south',x0:87,y0:94,x1:106,y1:106}
  ];
  /* 每条岸线内侧留连续的步行带。由水向陆做两遍距离变换，也用于地图浅滩着色。 */
  function boundaryDistance(toLand) {
    var d=new Uint8Array(COLS*ROWS);
    for(var k=0;k<d.length;k++) d[k]=!!landGrid[k]===toLand?0:254;
    for(var y=0;y<ROWS;y++) for(var x=0;x<COLS;x++) {
      var i=y*COLS+x;
      if(x) d[i]=Math.min(d[i],d[i-1]+1);
      if(y) d[i]=Math.min(d[i],d[i-COLS]+1);
    }
    for(var y=ROWS-1;y>=0;y--) for(var x=COLS-1;x>=0;x--) {
      var i=y*COLS+x;
      if(x+1<COLS) d[i]=Math.min(d[i],d[i+1]+1);
      if(y+1<ROWS) d[i]=Math.min(d[i],d[i+COLS]+1);
    }
    return d;
  }
  var ground=[],railMargins=new Map();
  for(var gy=0;gy<ROWS;gy++){
    var row = new Array(COLS);
    for(var gx=0;gx<COLS;gx++){
      if(inLegacy(gx,gy)) { row[gx]=null; continue; }
      var gi=gy*COLS+gx, gd=districts[districtGrid[gi]-1];
      if(!landGrid[gi] && !bridgeGrid[gi]) { row[gx]='w2'; continue; }
      // 预留工地和码头尽端步道，街屋生成器不得占用工地大门或场内行车线。
      if(shoreDistance[gi]<=3 || worksite.contains(gx,gy,9))reserved[gi]=1;
      var ch = gd.kind==='residential' || gd.kind==='civic' ? 'z' : gd.kind==='industrial' ? 'g' : 'c';
      if(structureMask[gi]===2 || lakeBelt[gi]) ch='z';
      if(region&&region.airfield(gx,gy)){reserved[gi]=1;ch='c';}
      if(region&&region.designed(gx,gy)){reserved[gi]=1;ch=landGrid[gi]===4?'z':region.marina.district(gx,gy)?'y':'c';}
      if(shoreDistance[gi]<=3 || worksite.contains(gx,gy,9) && !worksite.contains(gx,gy))ch='y';
      if(sideMask[gi]) ch='y';
      if(roadMask[gi]) ch='=';
      if(!railGrid[gi] && bankMask[gi]===RAIL_MARGIN)railMargins.set(gi,ch);
      row[gx]=railGrid[gi]||bankMask[gi]?'V':ch;
    }
    ground.push(row);
  }
  seamPlazas.forEach(function(p){
    for(var y=p.y0;y<=p.y1;y++) for(var x=p.x0;x<=p.x1;x++){
      if (inLegacy(x,y)) continue;
      var i=y*COLS+x;
      reserved[i]=1;
      if(!sideMask[i] && !roadMask[i]) ground[y][x]='c';
    }
  });
  for(var my=Math.floor(south(135));my<=south(150);my++) for(var mx=Math.floor(east(441));mx<=east(444);mx++) {
    if(roadMask[my*COLS+mx]||sideMask[my*COLS+mx])continue;
    reserved[my*COLS+mx]=1;
    ground[my][mx]=mx===Math.floor(east(444))?'y':'g';
  }
  // Reserve a pedestrian corridor before placing bridge supports, shops and
  // street furniture. The map, rendered path and floor use this same survey.
  var shoreRoutes=[],shorePaths=new Map(),shoreClearance=new Set();
  if(region){
    const jetty=piers.find(p=>p.id==='pier-heron');
    const mid=(jetty.x0+jetty.x1+1)/2;
    function promenade(name,w,coords){
      const points=coords.map(([x,z,y=.065])=>({x,z,y}));
      const route={name,w,points};
      shoreRoutes.push(route);
      rasterPath(points,w*.5+.8,(i,d2)=>{
        const z=Math.floor(i/COLS),x=i%COLS;
        if(!landGrid[i]||roadMask[i]||pierGrid[i]||ground[z][x]==='V')return;
        shoreClearance.add(i);reserved[i]=1;
        if(d2<=w*w*.25){shorePaths.set(i,route);ground[z][x]='y';}
      });
    }
    const lane=roads.find(r=>r.id==='cape-05').points.at(-1);
    promenade(jetty.name,2.8,[[mid,lane.z],[mid,jetty.y0-4],[mid,jetty.y0,jetty.height]]);
    promenade('青岬灯塔',3.2,[[956,844],[956,855],[964,869],[964,889],[970,902],[970,912]]);
    promenade('北角灯塔',2.4,[[1397,61],[1397,58]]);
    // The access road rounds the headland before reaching its survey
    // corner. Keep the outside of that bend open as a continuous footway.
    const [u,v]=region.plant.approach;
    promenade('北角滨海步道',2.8,[[u-8,v+.5],[u-1,v+.5],[u+.5,v-1],[u+.5,v-10]]);
    // The marina through-route is inside the concourse. Its ramps terminate
    // on opposite sides of the building, never draw paving through the shops.
    for(let z=585;z<=685;z++)for(let x=1243;x<1336;x++){
      if(region.marina.passage(x+.5,z+.5)||region.marina.district(x,z)){
        shoreClearance.add(indexAt(x,z));
      }
    }
  }
  /* 景观节点不参与普通地块抽签，保证沿海地标有前广场和通往岸边的路。 */
  var beacons = [
    {id:'cape-light',name:'青岬灯塔',x:448,z:535,height:16,color:'#f08558'},
    {id:'sail-light',name:'北角灯塔',x:701,z:55,height:11,color:'#52ced4'}
  ];
  beacons.forEach(function(p){
    p.x=Math.round(east(p.x));p.z=Math.round(south(p.z));
    for(var z=p.z-6;z<=p.z+6;z++) for(var x=p.x-6;x<=p.x+6;x++){
      var i=z*COLS+x, d=Math.hypot(x+0.5-p.x,z+0.5-p.z);
      if(!landGrid[i] || roadMask[i] || d>6) continue;
      reserved[i]=1;
      ground[z][x]=d<1.8?'V':d<4.8?'c':'y';
    }
  });

  var buildingOcc = new Int16Array(COLS * ROWS);
  buildingOcc.fill(-1);
  var buildings = [];
  const groundRoads=roads.filter(r=>!r.legacy&&!r.elevated);
  const catalog=new BuildingCatalog();
  var usedStyleSeeds = new Set();
  var entranceSet = new Set();

  const {themeFor, makeStyle, registerFloors, placeCore} =
    buildingPrograms({FLOOR_H,districtById,catalog,usedStyleSeeds,entranceSet});
  const failures=[],blocks=[],infill=[],infillOcc=new Int16Array(COLS*ROWS);
  infillOcc.fill(-1);
  if(!region)planning({COLS,ROWS,FLOOR_H,WORLD_SEED,isNew,districtById,districtGrid,reserved,districtAt,
    maskIndex,curbDistance,ground,buildingOcc,buildings,entranceSet,makeStyle,registerFloors,
    infill,infillOcc,blocks,failures,structureMask});
  // Replay addresses in the original order so apartment tenants, office
  // schedules, damage records and building links survive the new shoreline.
  if(region)for(const row of deeds){
    const [id,name,kind,use,district,ox,oy,w,d,floorCount,ex,ey,dir,landmark,rowHouse,style]=row;
    if(MuseumPlan.absorbed.includes(id))continue;
    if(!options.beforePolice&&PolicePlan.replaces.includes(id))continue;
    const x0=Math.round(east(ox)),y0=Math.round(south(oy));
    const b={id,name,kind,use,district,x0,y0,w,d,x1:x0+w-1,y1:y0+d-1,
      floorCount,height:floorCount*FLOOR_H,floorHeight:FLOOR_H,baseY:0,
      entrance:{x:Math.round(east(ex)),y:Math.round(south(ey)),dir},dir,landmark,
      infill:rowHouse,style:{...style}};
    usedStyleSeeds.add(style.seed);
    if(id==='infill-0638')wanxinliDefinition(b,registerFloors,roads);
    else if(id===MuseumPlan.id)MuseumPlan.register(b,registerFloors);
    else if(id===HospitalPlan.id)HospitalPlan.register(b,registerFloors);
    else if(SkylinePlan.key(id))SkylinePlan.register(b,registerFloors);
    else if(id===TVTowerPlan.id)TVTowerPlan.register(b,registerFloors);
    else if(id===PlanningHall.id)PlanningHall.register(b,registerFloors);
    else if(JinghuSite.parcels[id])JinghuSite.register(b,registerFloors);
    else registerFloors(b,'standard');
    (rowHouse?infill:buildings).push(b);
  }
  // 旧城原有房间保留自己的一套室内系统。外围街屋的门则记在同一份城市索引里。
  fringe.lots.forEach(function(b,i){
    b.name='海角里 '+(i+1)+' 号';b.use='house';b.fringe=true;
    b.cx=(b.x0+b.x1)*.5;b.cy=(b.y0+b.y1)*.5;
    b.floorHeight=FLOOR_H;b.baseY=0;b.landmark=false;
    b.footprint=[{x:b.x0,z:b.y0},{x:b.x1+1,z:b.y0},{x:b.x1+1,z:b.y1+1},{x:b.x0,z:b.y1+1}];
    var ns=b.dir==='S'||b.dir==='N';
    var ex=ns?Math.floor(b.cx+.5):b.dir==='E'?b.x1+1:b.x0-1;
    var ey=ns?(b.dir==='S'?b.y1+1:b.y0-1):Math.floor(b.cy+.5);
    b.entrance={x:ex,y:ey,dir:b.dir};
    b.style=makeStyle(b,b.kind,b.district,i);
    registerFloors(b,'standard');
  });
  var allBuildings=buildings.concat(infill,fringe.lots);
  if(region&&planning)planning({COLS,ROWS,buildings,infill,allBuildings,ground,fringe,
    districtAt,districtGrid,structureMask,reserved,curbDistance,stationApproachAt,worksite,isNew,roads});
  if(region&&planning&&!lotsSource)return {districts,stations,railways,highways,bridges,interchanges,highwayRoutes,landforms};
  // Building setbacks also cover the track itself. Mark public paths
  // separately so a column may land under its own elevated deck.
  var parcelApproach=region?new Uint8Array(COLS*ROWS):null;
  if(region){
    // 新地址按原注册顺序追加，保留旧存档、租户和委托的楼号。
    function special(b){buildings.push(b);allBuildings.push(b);}
    special(terminalDefinition(region, makeStyle, registerFloors));
    // Permanent storefronts are registered after the original addresses.
    // The entrance, shop name, interior, district contracts and demolition
    // all refer to this same building. No decorative, unenterable facades.
    for(const id of Object.keys(lotsSource)){
      if(!id.startsWith('arcade-'))continue;
      const [x0,y0,w,d,ex,ey,dir,path,district,name,floorCount,use]=lotsSource[id];
      const shop={id,name,kind:'shop',use,district,dir,marketShop:true,infill:true,
        x0,y0,w,d,x1:x0+w-1,y1:y0+d-1,floorCount,height:floorCount*FLOOR_H,
        baseY:0,floorHeight:FLOOR_H,landmark:false,entrance:{x:ex,y:ey,dir},path};
      shop.style=makeStyle(shop,shop.kind,district,hashStr(id));
      shop.style.signText=name;
      registerFloors(shop,'standard');
      for(const f of shop.floors){
        // The upper storey can be the owner's flat. On three-storey lots
        // the middle level stays open to customers as a shop or tea room.
        const home=f.level>0&&f.level===floorCount-1&&w*d>=144;
        f.program=home?'apartment':use;
        f.theme=themeFor(f.program,shop.kind,f.level);
        f.tenant=home?name+' · 楼上住户':f.level?name+' · 二楼':name;
      }
      // 海角站外的街铺使用堤岸网格，碰撞、拆除和门牌查询都走同一份索引。
      if(x0<0||y0<0){
        shop.fringe=true;
        fringe.lots.push(shop);
      }else infill.push(shop);
      allBuildings.push(shop);
    }
    special(marinaDefinition(region, makeStyle, registerFloors));
    special(newBayDefinition(FLOOR_H, makeStyle, registerFloors));
    if(!options.beforePolice)special(PolicePlan.definition(makeStyle,registerFloors));
    special(HospitalPlan.westWing(lotsSource[PlanningHall.id],getBuilding(HospitalPlan.id),registerFloors));
    applyParcels(lotsSource);
    SkylinePlan.chart(allBuildings,roads);
    if(!options.beforePolice){
      const {left,right}=PolicePlan.drive;
      for(let x=Math.floor(left);x<right;x++)for(let z=753;z<758;z++){
        const i=z*COLS+x;
        if(!roadMask[i]){reserved[i]=1;ground[z][x]='y';}
      }
      for(let x=489;x<538;x++)for(let z=722;PolicePlan.inside(x,z);z++){
        const i=z*COLS+x;
        if(buildingOcc[i]<0&&!parcelApproach[i])ground[z][x]='y';
        reserved[i]=1;
      }
    }
    PlanningHall.reserve(getBuilding(PlanningHall.hospital),lotsSource,ground,reserved,COLS);
  }
  // 地块调整完成后，优先沿用原地址。只有楼名的公寓沿用原外墙编号，配最近的地面道路。
  const homeAddresses=new Set();
  const unnumbered=[];
  for(const b of allBuildings){
    placeCore(b);
    if(b.kind!=='house'&&b.kind!=='apartment')continue;
    const match=b.name.match(/^(.+?)(?:街屋)?\s*(\d+)\s*号?$/);
    if(!match){unnumbered.push(b);continue;}
    b.address=match[1].trim()+match[2]+'号';
    homeAddresses.add(b.address);
  }
  for(const b of unnumbered){
    const e=b.entrance;
    const street=distanceToRoad(e.x+.5,e.y+.5).road?.name||districtById[b.district].name;
    let number=1+hashStr(b.id+':no')%299;
    while(homeAddresses.has(street+number+'号'))number++;
    b.address=street+number+'号';
    homeAddresses.add(b.address);
  }
  function applyParcels(records){
    entranceSet.clear();
    // Keep the original addresses, relocating four small infill lots west of the plazas.
    const setback={...JinghuSite.setback,...PlanningHall.parcels,
      [HospitalPlan.wing]:records[PlanningHall.id],
      'infill-0704':[563,190,13,14,576,196,'E',3,'downtown'],
      'infill-0650':[562,222,15,13,577,228,'E',3,'downtown'],
      'infill-0642':[563,237,13,13,576,243,'E',3,'downtown'],
      'infill-0419':[562,173,13,13,575,179,'E',2,'downtown']
    };
    for(const b of allBuildings){
      const r=b.production==='special'&&!b.wanxinli&&!b.tvTower&&!b.skyline&&!b.hospital?[b.x0,b.y0,b.w,b.d,b.entrance.x,b.entrance.y,
        b.entrance.dir,b.jinghu?b.span:b.marina?27:b.newBay?3:b.museum?1:7,b.district]:setback[b.id]||records?.[b.id];
      if(!r)throw Error('Missing building parcel '+b.id);
      const [x0,y0,w,d,ex,ey,dir,span,district]=r,x1=x0+w-1,y1=y0+d-1;
      b.originalDistrict=b.district;
      if(b.district!==district&&b.infill){
        b.name=b.name.replace(/^.*街屋 /,districtById[district].name+'街屋 ');
        b.style.signText=b.name;
        for(const f of b.floors)f.buildingName=b.name;
      }
      Object.assign(b,{x0,x1,y0,y1,w,d,dir,district,cx:(x0+x1)/2,cy:(y0+y1)/2,
        footprint:[{x:x0,z:y0},{x:x1+1,z:y0},{x:x1+1,z:y1+1},{x:x0,z:y1+1}],
        entrance:{x:ex,y:ey,dir,wx:(ex+.5)*TILE,wz:(ey+.5)*TILE},path:span});
      if(!b.fringe&&!b.infill)blocks.push({id:'lot-'+String(blocks.length+1).padStart(3,'0'),
        district,kind:b.kind,x0,y0,x1,y1,w,d,area:b.museum?804:w*d,zone:'lot',buildingId:b.id});
      if(b.skyline)SkylinePlan.place(b,landforms,distanceToRoad(ex+.5,ey+.5).road?.name);
      const index=(b.infill?infill:buildings).indexOf(b);
      if(b.hospital){
        b.footprint=HospitalPlan.contour(b.hospitalWest,0);
        b.groundCells=[];
      }
      if(b.museum){
        b.entryPaths=[b.entrance,{x:639,y:584,dir:'S',span:2}];
      }
      if(b.policeStation){
        b.entrance.wx=PolicePlan.entry.cx*TILE;
        b.entryPaths=[b.entrance,...PolicePlan.bays.map(g=>({x:g.x,y:g.z+1,dir:'S',span:10}))];
      }
      if(b.tvTower||b.museum||b.policeStation){
        b.footprint=(b.museum?MuseumPlan:b.policeStation?PolicePlan:TVTowerPlan).contour(0);
        b.groundCells=[];
      }
      if(b.stadium){
        b.footprint=JinghuForm.lower.map(([x,z])=>({x,z}));
        const {x,z0,z1}=JinghuForm.busDoor;
        const team=JinghuForm.squadDoor;
        b.entryPaths=[b.entrance,{x,y:Math.floor((z0+z1)/2),dir:'E',span:2,half:(z1-z0)/2},
          {x:Math.floor(team.x),y:team.z,dir:'S',span:3,half:(team.right-team.left)/2}];
        b.groundCells=[];
      }
      if(b.airport){
        // Room tiles retain their square metre coordinates. Street occupancy,
        // navigation and the public entrance follow the surveyed curtain wall.
        const t=region.terminal;
        b.footprint=[[0,0],[w,0],[w,d],[0,d]].map(([u,v])=>{
          const [x,z]=region.world(u,v);return {x,z};
        });
        const [wx,wz]=t.entrance;
        b.entrance.wx=wx*TILE;b.entrance.wz=wz*TILE;
        b.streetEntrance={...b.entrance,x:Math.floor(wx),y:Math.floor(wz)};
        [b.cx,b.cy]=region.world(w/2,d/2);
        b.groundCells=[];
        const xs=b.footprint.map(p=>p.x),zs=b.footprint.map(p=>p.z);
        for(let y=Math.floor(Math.min(...zs));y<Math.max(...zs);y++)
          for(let x=Math.floor(Math.min(...xs));x<Math.max(...xs);x++){
            const [u,v]=region.local(x+.5,y+.5);
            if(u<0||v<0||u>=w||v>=d)continue;
            const i=y*COLS+x;
            buildingOcc[i]=index;reserved[i]=1;b.groundCells.push([x,y]);
            ground[y][x]='#';
          }
        for(let step=0;step<span;step++)for(const [u,v] of [[-step-.5,t.entranceV],[26.5,-step-.5]]){
          const [x,z]=region.world(u,v);
          const i=Math.floor(z)*COLS+Math.floor(x);
          parcelApproach[i]=1;reserved[i]=1;
          entranceSet.add(Math.floor(x)+','+Math.floor(z));
        }
        continue;
      }
      if(b.marina){
        const m=region.marina;
        b.groundCells=[];
        b.footprint=m.outline.map(([x,z])=>({x,z}));
        // The publicly accessible north wing must stay traversable by
        // ordinary transit AI. Its glass and fixtures carry real colliders.
        b.streetEntrance={x:Math.floor(m.streetX),y:Math.floor(m.streetZ),dir:'N',
          wx:m.streetX*TILE,wz:m.streetZ*TILE};
        b.transitWing=m.wing;
        entranceSet.add(b.streetEntrance.x+','+b.streetEntrance.y);
        b.pierEntrance={x:ex,y:y1+1,dir:'S',wx:m.axis*TILE,wz:(y1+1.5)*TILE};
        entranceSet.add(ex+','+(y1+1));
        for(let z=y1+1;z<=region.ports[0].z;z++){
          for(let x=ex-2;x<=ex+2;x++)parcelApproach[z*COLS+x]=1;
        }
      }
      // 新湾城的楼层地址沿用矩形地契，临街占地跟随外挑的两翼和退进的转角。
      if(b.newBay){
        b.footprint=newBayFrontage.points;
        b.groundCells=[];
      }
      const {left,right,north,south}=b.newBay?newBayFrontage.bounds:{left:x0,right:x1+1,north:y0,south:y1+1};
      for(let y=north;y<south;y++)for(let x=left;x<right;x++){
        if(b.hospital){
          if(!HospitalPlan.contains(b.hospitalWest,0,x+.5,y+.5)){
            ground[y][x]='c';reserved[y*COLS+x]=1;continue;
          }
          b.groundCells.push([x,y]);
        }
        if(b.museum){
          if(!MuseumPlan.inLot(x,y))continue;
          reserved[y*COLS+x]=1;
          if(!MuseumPlan.contains(0,x+.5,y+.5)){ground[y][x]='y';continue;}
          b.groundCells.push([x,y]);
        }
        if(b.skyline){
          if(!SkylinePlan.footprint(b,x+.5,y+.5)){
            ground[y][x]='c';reserved[y*COLS+x]=1;continue;
          }
          b.groundCells.push([x,y]);
        }
        if(b.tvTower||b.policeStation){
          // 玻璃幕墙外的四个角仍是塔前铺地，留给行人，不另放摊亭或绿篱。
          if(!(b.tvTower?TVTowerPlan:PolicePlan).contains(0,x+.5,y+.5)){
            ground[y][x]='c';reserved[y*COLS+x]=1;continue;
          }
          b.groundCells.push([x,y]);
        }
        if(b.stadium){
          if(!JinghuSite.contains(JinghuForm.lower,x+.5,y+.5))continue;
          b.groundCells.push([x,y]);
        }
        if(b.newBay){
          if(x>=617&&x<=622&&y<=210)continue;
          if(!newBayFrontage.inside(x+.5,y+.5))continue;
          b.groundCells.push([x,y]);
        }
        if(b.marina){
          if(!region.marina.inside(0,x+.5-x0,y+.5-y0))continue;
          b.groundCells.push([x,y]);
        }
        if(x<0||y<0){fringe.setCell(x,y,'#');continue;}
        ground[y][x]='#';
        (b.infill?infillOcc:buildingOcc)[y*COLS+x]=index;
      }
      // 所有临街入口共用门前退让和铺面，候车设施、绿化不占通道。
      for(const e of b.entryPaths||[b.entrance]){
        const vx=e.dir==='W'?-1:e.dir==='E'?1:0,vz=e.dir==='N'?-1:e.dir==='S'?1:0;
        entranceSet.add(e.x+','+e.y);
        for(let n=0;n<(e.span??span);n++)for(let k=-1;k<=1;k++){
          const x=e.x+vx*n+k*vz,y=e.y+vz*n-k*vx;
          if(x<0||y<0){fringe.setCell(x,y,'y');continue;}
          const i=y*COLS+x;
          reserved[i]=1;sideMask[i]=1;parcelApproach[i]=1;
          if(ground[y][x]!=='V'&&ground[y][x]!=='=')ground[y][x]='y';
        }
      }
    }
  }
  // 施工便道在原有码头地块划分后接入。保持全城原有的街屋、入口和抽签顺序。
  if(!region){
    const accessRoad=roads.find(function(r){return r.id==='st-i2';});
    const approach=[accessRoad.points[accessRoad.points.length-1],{x:worksite.gate.x,z:worksite.gate.z-1}];
    accessRoad.points.push(approach[1]);
    accessRoad.y1=approach[1].z;
    accessRoad._pts.push({x:approach[1].x,y:accessRoad.y1});
    accessRoad.length=pathLength(accessRoad._pts);
    accessRoad.curvature=accessRoad.length/Math.hypot(approach[1].x-accessRoad.x0,accessRoad.y1-accessRoad.points[0].z);
    const halfQuay=accessRoad.width/2+.06;
    rasterPath(approach,halfQuay+accessRoad.sidewalk+.18,function(i,d2){
      var x=i%COLS,z=Math.floor(i/COLS);
      if(z<379+shift || ground[z][x]==='#')return;
      if(d2<=halfQuay*halfQuay){ roadMask[i]=1;sideMask[i]=0; }
      else sideMask[i]=1;
      ground[z][x]=roadMask[i]?'=':'y';
    });
  }
  curbDistance=null;

  /* ---------- 巷弄 / 公园路径 / 滨水步道 ---------- */
  buildings.forEach(function (b, bi) {
    if (bi % 3 !== 0 && b.district !== 'industrial' && b.district !== 'residential-west' && b.district !== 'residential-mid') return;
    var side = b.entrance.dir === 'W' ? 'E' : b.entrance.dir === 'E' ? 'W' : b.entrance.dir === 'N' ? 'S' : 'N';
    for (var off = 1; off <= 4; off++) {
      var x0, y0, x1, y1;
      if (side === 'W') { x0 = b.x0 - off; x1 = x0; y0 = b.y0; y1 = b.y1; }
      else if (side === 'E') { x0 = b.x1 + off; x1 = x0; y0 = b.y0; y1 = b.y1; }
      else if (side === 'N') { y0 = b.y0 - off; y1 = y0; x0 = b.x0; x1 = b.x1; }
      else { y0 = b.y1 + off; y1 = y0; x0 = b.x0; x1 = b.x1; }
      var ok = true;
      for (var y = y0; y <= y1 && ok; y++) for (var x = x0; x <= x1; x++) {
        if (x < 1 || y < 1 || x > COLS - 2 || y > ROWS - 2 || inLegacy(x, y)) { ok = false; break; }
        var ch = ground[y][x];
        if (ch !== 'c' && ch !== 'z' && ch !== 'g') { ok = false; break; }
        if (entranceSet.has(x + ',' + y)) { ok = false; break; }
      }
      if (ok) {
        for (var yy2 = y0; yy2 <= y1; yy2++) for (var xx2 = x0; xx2 <= x1; xx2++) ground[yy2][xx2] = 'a';
        break;
      }
    }
  });
  /* 湖滨小径沿水岸自然闭合。留出绿带和休憩空间，不穿越建筑或高架。 */
  for (var pz=1;pz<ROWS-1;pz++) for(var px=1;px<COLS-1;px++) {
    var k=pz*COLS+px;
    if(ground[pz][px]==='z' && shoreDistance[k]===6 && districtAt(px,pz).kind==='civic')
      ground[pz][px]='y';
  }

  // Reserve the final concourse AFTER parcel placement, before bridge
  // supports, street stalls and automatic parking lots are allocated.
  if(region){
    // 只清出步行集散面，车行道、路口、湖岸和站口维持原标高及网格。
    for(const [l,t,r,b] of [[642,429,651,451],[639,451,657,454],[756,389,789,421]])
      for(let z=t;z<=b;z++)for(let x=l;x<=r;x++){
        const i=z*COLS+x;
        if(roadMask[i]||!landGrid[i]||ground[z][x]==='#'||ground[z][x]==='V')continue;
        reserved[i]=1;ground[z][x]='y';
      }
    for(let z=141;z<=269;z++)for(let x=543;x<=675;x++){
      const a=x+.5,b=z+.5;
      if(!newBayRoads.site(a,b))continue;
      const i=z*COLS+x;
      reserved[i]=1;
      if(ground[z][x]==='#'||ground[z][x]==='V')continue;
      ground[z][x]=newBayRoads.ramp(a,b)?'=':'y';
      roadMask[i]=+(ground[z][x]==='=');
      sideMask[i]=1-roadMask[i];
    }
    for(let j=intersections.length-1;j>=0;j--){
      const q=intersections[j];
      if(q.roads.includes('st-n7')&&q.roads.includes('st-n9'))intersections.splice(j,1);
    }
  }

  /* 立柱按里程排布，遇到地面道路或下层高架时跨过整个交叉口。
     这些支点也直接传给 3D 绘制，避免碰到一根看不见的柱子。 */
  (function placePiers(){
    var occupied=new Uint8Array(COLS*ROWS);
    // 墩身按中心定位，柱脚可能跨过相邻格。整块柱脚（含旋转余量）退出车行道，
    // 桥头的斜交段和圆弧以最终铺路折线为准。
    function inCarriage(x,z,foot){
      // 左转时车尾会扫过两条直车道之外的角落。为长车及整个柱脚留出回转区。
      const reach=5.5+foot/Math.SQRT2;
      for(const j of intersections)if((x-j.x)**2+(z-j.z)**2<reach*reach)return true;
      for(const r of groundRoads){
        const pad=r.width*.5+foot/Math.SQRT2+.32;
        if(x<r.x0-pad||x>r.x1+pad||z<r.y0-pad||z>r.y1+pad)continue;
        for(let i=1;i<r.points.length;i++){
          const a=r.points[i-1],b=r.points[i];
          if(dist2Seg(x,z,a.x,a.z,b.x,b.z)<pad*pad)return true;
        }
      }
      return false;
    }
    function support(x,z,y,h,cap){
      var i=indexAt(x,z),ch=i<0?null:ground[Math.floor(z)][Math.floor(x)];
      // The interchange is carried by its own perimeter and shared stair core.
      // Keep generic bridge and rail supports out of the public floors.
      if(region?.marina.passage(x,z))return false;
      if(region&&newBayRoads.ramp(x,z,1.02))return false;
      if(region&&reserved[i]){
        if(parcelApproach[i]||stationApproachAt(x,z)||worksite.contains(x,z,9))return false;
        if(h){
          if(!h.airport)return false;
          const [u,v]=region.local(x,z);
          if(Math.abs(u+10)<5.2&&v>=-5&&v<=44)return false;
        }else if(!railClearance[i])return false;
      }
      if(!ch || ch==='=' || ch==='#' || ch==='V' || ch==='w2' || occupied[i] || bridgeGrid[i]) return false;
      if(inCarriage(x,z,h ? .88 : 1.6))return false;
      if(railClearance[i] && railClearance[i]<y-1.5)return false;
      if(stations.some(function(st){return Math.hypot(x-st.entrance.x,z-st.entrance.y)<4 || Math.hypot(x-st.shaft.x,z-st.shaft.z)<2.7 || (Math.abs(entryLocal(st,x,z).a)<2.5 && Math.abs(entryLocal(st,x,z).b-4.72)<4.4);})) return false;
      for(var j=0;j<highways.length;j++) {
        var road=highways[j];
        if(road===h) continue;
        for(var k=0;k<road.points.length;k++){
          var pt=road.points[k];
          if(pt.y>y-0.65) continue;
          // 偏心立柱的横梁仍在轨道中心，两端不能探入下层大车的净空。
          if(cap && y-pt.y<1.665+3.15 &&
             (pt.x-cap.x)**2+(pt.z-cap.z)**2<(pt.w/2+3.05)**2)return false;
          if((pt.x-x)*(pt.x-x)+(pt.z-z)*(pt.z-z)<(pt.w/2+1.4)*(pt.w/2+1.4)) return false;
        }
      }
      return !entranceSet.has(Math.floor(x)+','+Math.floor(z));
    }
    highways.forEach(function(h){
      if(h.crossing) return;
      var place=8;
      h.points.forEach(function(p,i){
        if(!i || p.s<place || p.s>h.length-4 || p.y<2.55) return;
        var q=h.points[i-1], dx=(p.x-q.x)/(p.s-q.s), dz=(p.z-q.z)/(p.s-q.s);
        var feet=[], span=p.w*0.42;
        for(var side=-1;side<=1;side+=2){
          for(var j=0;j<3;j++){
            var off=(h.oneWay?0:span)+j*0.85;
            var x=p.x-dz*side*off,z=p.z+dx*side*off;
            if(support(x,z,p.y,h)){
              feet.push({x:x,z:z});
              span=Math.max(span,off); break;
            }
          }
          if(h.oneWay && feet.length) break;
        }
        if(feet.length<(h.oneWay?1:2)) return;
        h.piers.push({x:p.x,z:p.z,y:p.y,angle:Math.atan2(dz,dx),span:span*2+0.95,feet:feet});
        feet.forEach(function(f){
          var x=Math.floor(f.x),z=Math.floor(f.z);
          ground[z][x]='V'; occupied[z*COLS+x]=1;
        });
        place=p.s+(h.oneWay?12:16);
      });
    });
    railways.forEach(function(line){
      var next=6;
      line.points.forEach(function(p){
        if(p.s<next || p.s>line.drawEnd || p.y<2.65 || line.cut && p.s<line.portal+line.cut.x1-line.cut.x0 ||
           bridges.some(function(b){return b.railLine===line.id && b.carriesRail((p.s-b.railStart)*b.railDir,1);}))return;
        // Only the independent span off the strait bridge needs marine
        // foundations here. A footing in water must not become a land tile.
        var cell=indexAt(p.x,p.z);
        if(region&&line.id==='red'&&cell>=0&&!landGrid[cell]&&!bridgeGrid[cell]&&
          (p.z>south(405)&&p.x<east(534)&&p.x>east(478)||p.z>630&&p.z<695&&p.x>1180&&p.x<1250)){
          line.piers.push({s:p.s,offset:0,marine:true});
          next=p.s+17;return;
        }
        const baySpan=region&&newBayRoads.site(p.x,p.z);
        for(var side of baySpan?[-4.32,4.32,0,2.85,-2.85]:[0,1.9,-1.9,2.85,-2.85]){
          var q=line.at(p.s,side);
          if(!support(q.x,q.z,p.y,null,p))continue;
          line.piers.push({s:p.s,offset:side});
          ground[Math.floor(q.z)][Math.floor(q.x)]='V';
          next=p.s+15;break;
        }
      });
    });
    stations.forEach(function(st){
      // 站口留在可通过的广场上，升降井放在门后，避免挡住交互点。
      var e=st.entrance;
      for(var z=e.y-11;z<=e.y+11;z++)for(var x=e.x-11;x<=e.x+11;x++){
        var outside=x<0||z<0;
        var ch=outside?fringe.cell(x,z):ground[z][x];
        if(!ch || ch==='~' || ch==='w2' || ch==='#' || ch==='V' || ch==='=')continue;
        var v=st.facing,u=x+.5-st.shaft.x,w=z+.5-st.shaft.z;
        var forward=u*v.x+w*v.z,side=w*v.x-u*v.z;
        var stair=side*st.stairSide;
        var tile=(Math.abs(forward)<1.38 && Math.abs(side)<1.34 ||
          Math.abs(forward)<1.55 && stair>2.92 && stair<8.24)?'V':Math.abs(u)<4.5 && Math.abs(w)<4.5?'c':ch;
        if(outside)fringe.setCell(x,z,tile);
        else if(isNew(x,z))ground[z][x]=tile;
      }
      if(e.x<0 || e.y<0)fringe.setCell(e.x,e.y,'y');
      else ground[e.y][e.x]='y';
    });
  })();

  buildings.forEach(function (b) {
    var e = b.entrance;
    if (isNew(e.x, e.y) && ground[e.y][e.x] !== '#') ground[e.y][e.x] = 'y';
  });


  const {vacantLots,fillers,vacancy,fillAt,fillKinds}=planOpenSpaces({
    region,COLS,ROWS,LEGACY,worksite,isNew,districtById,landGrid,districtGrid,
    bridgeGrid,reserved,indexAt,districtAt,fringe,highways,stations,bankMask,roadMask,sideMask,maskIndex,lakeBelt,
    shoreDistance,stationApproaches,stationApproachAt,waterRects,piers,ground,railMargins,beacons,buildings,entranceSet
  });

  const byRoadClass={};
  roads.forEach(function (r) { if (!r.legacy) byRoadClass[r.class] = (byRoadClass[r.class] || 0) + 1; });


  var entranceList = allBuildings.map(function (b) {
    var e=b.streetEntrance||b.entrance;
    return { id: b.id + '-entrance', buildingId: b.id, name: b.name, kind: b.kind, district: b.district, x:e.x, y:e.y, wx:e.wx, wz:e.wz, dir:e.dir };
  });
  function buildingAt(tx, ty) {
    tx = Math.floor(tx); ty = Math.floor(ty);
    if (tx<0 || ty<0) return fringe.lots.find(function(b){
      return tx>=b.x0 && tx<=b.x1 && ty>=b.y0 && ty<=b.y1;
    }) || null;
    if (tx>=COLS || ty>=ROWS) return null;
    var idx = buildingOcc[maskIndex(tx, ty)];
    if (idx >= 0) return buildings[idx];
    var j = infillOcc[maskIndex(tx, ty)];
    return j >= 0 ? infill[j] : null;
  }
  function getBuilding(id) {
    return catalog.byId.get(id) || null;
  }
  function entrancesNear(px, py, rPx) {
    var r = rPx == null ? 240 : rPx, out = [];
    for (var i = 0; i < entranceList.length; i++) {
      var e = entranceList[i], dx = e.wx - px, dy = e.wz - py, dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= r) { var o = {}; for (var k in e) o[k] = e[k]; o.distance = dist; out.push(o); }
    }
    out.sort(function (a, b) { return a.distance - b.distance; });
    return out;
  }
  function distanceToRoad(tx, ty) {
    var best = { road: null, distance: 1e9, onRoad: false };
    groundRoads.forEach(function (r) {
      var d = distToPath(tx, ty, r._pts, r.closed);
      if (d < best.distance) best = { road: r, distance: d, onRoad: d <= r.width / 2 + 0.05 };
    });
    return best;
  }
  function roadAt(tx, ty) {
    var b = distanceToRoad(tx, ty);
    if (!b.road) return null;
    return { road: b.road, id: b.road.id, class: b.road.class, width: b.road.width, distance: b.distance, onRoad: b.onRoad, points: b.road.points };
  }

  function paintGround(grid) {
    if (!grid || !grid.length) return grid;
    for (var y = 0; y < ROWS; y++) {
      var target = grid[y]; if (!target) continue;
      var src = ground[y], maxX = Math.min(COLS - 1, target.length - 1);
      for (var x = 0; x <= maxX; x++) {
        if (inLegacy(x, y)) continue;
        var ch = src[x];
        // 老城区 w2 为浅水；新城深水用独立的不可破坏字符，木栈桥照常通行。
        if (ch != null) target[x] = ch==='w2' ? (pierGrid[y*COLS+x]?'y':'~') : ch;
      }
    }
    buildings.forEach(function (b) {
      var e = b.entrance;
      if (e.y < grid.length && e.x < grid[e.y].length && !inLegacy(e.x, e.y)) {
        if (grid[e.y][e.x] !== '#') grid[e.y][e.x] = 'y';
      }
    });
    return grid;
  }

  var statsCache = null;
  function stats() {
    if (statsCache) return statsCache;
    var tallBuildings = buildings.filter(function (b) { return b.floors.length >= 12; });
    var superTall = buildings.filter(function (b) { return b.floors.length >= 24; });
    var landmarkBuildings = buildings.filter(function (b) { return b.landmark; });
    var totalFloors = buildings.reduce(function (a, b) { return a + b.floors.length; }, 0);
    var enterableFloors = buildings.reduce(function (a, b) { return a + b.floors.filter(function (f) { return f.enterable !== false; }).length; }, 0);
    var byKind = {}, byDistrict = {}, byProgram = {};
    buildings.forEach(function (b) {
      byKind[b.kind] = (byKind[b.kind] || 0) + 1;
      byDistrict[b.district] = (byDistrict[b.district] || 0) + 1;
      b.floors.forEach(function (f) { byProgram[f.program] = (byProgram[f.program] || 0) + 1; });
    });
    var charCounts = {};
    for (var cy = 0; cy < ROWS; cy++) for (var cx = 0; cx < COLS; cx++) {
      var c = ground[cy][cx];
      if (!c) continue;
      charCounts[c] = (charCounts[c] || 0) + 1;
    }
    statsCache = {
      cols: COLS, rows: ROWS, tile: TILE, floorHeight: FLOOR_H, widthPx: COLS * TILE, heightPx: ROWS * TILE,
      legacy: { w: LEGACY.w, h: LEGACY.h, x0: LEGACY.x0, y0: LEGACY.y0, x1: LEGACY.x1, y1: LEGACY.y1 },
      newArea: COLS * ROWS - LEGACY.w * LEGACY.h, worldArea: COLS * ROWS, legacyArea: LEGACY.w * LEGACY.h,
      areaRatio: Number(((COLS * ROWS) / (LEGACY.w * LEGACY.h)).toFixed(2)),
      stations:stations.length, lines:railways.length, transfers:stations.filter(function(st){return st.lines.length>1;}).length,
      railLength:Math.round(railways.reduce(function(n,l){return n+l.drawEnd;},0)), islands:landforms.length-1, bridges:bridges.length, landTiles:districts.reduce(function(n,d){return n+d.area;},0),
      districts: districts.length, buildings: buildings.length, infill: infill.length, totalBuildings: allBuildings.length, fringeBuildings:fringe.lots.length, complexes:allBuildings.filter(function(b){return b.complex;}).length, vacantLots: vacantLots.length, fillers: fillers.length, fillKinds: Object.keys(PlotUses.FILL_KIND).length, towers: tallBuildings.length, towers24: superTall.length,
      landmarks: landmarkBuildings.length, floors: totalFloors, enterableFloors: enterableFloors,
      allFloors:allBuildings.reduce(function(n,b){return n+b.floors.length;},0),
      allEnterableFloors:allBuildings.reduce(function(n,b){return n+b.floors.filter(function(f){return f.enterable;}).length;},0),
      roads: roads.length, newRoads: roads.filter(function (r) { return !r.legacy; }).length,
      roadClasses: byRoadClass, roadSpansX: roadSpansX.length, roadSpansY: roadSpansY.length,
      curvedRoads: roads.filter(function (r) { return !r.legacy && r.points.length > 2; }).length,
      seams: roads.filter(function (r) { return r.seam; }).length,
      seamPlazas: seamPlazas.length,
      intersections: intersections.length,
      highways: highways.length, decks: highways.filter(function (h) { return h.kind === 'deck'; }).length,
      ramps: highways.filter(function (h) { return h.kind === 'ramp'; }).length, interchanges: interchanges.length,
      blocks: blocks.length, buildingsByKind: byKind, buildingsByDistrict: byDistrict, floorsByProgram: byProgram,
      ground: charCounts, roadTiles: charCounts['='] || 0, sidewalkTiles: charCounts['y'] || 0,
      buildingTiles: charCounts['#'] || 0, waterTiles: charCounts['w2'] || 0, pierTiles: charCounts['V'] || 0,
      minFloors: buildings.reduce(function (m, b) { return Math.min(m, b.floors.length); }, 999),
      maxFloors: buildings.reduce(function (m, b) { return Math.max(m, b.floors.length); }, 0),
      seed: WORLD_SEED
    };
    return statsCache;
  }

  var miniCache = null;
  function minimapData() {
    if (miniCache) return miniCache;
    var enc = { '=': '=', 'y': 'y', 'z': 'z', 'c': 'c', 'a': 'a', 'g': 'g', 'w2': 'W', '#': '#', 'V': 'V' }, rows = [];
    for (var y = 0; y < ROWS; y++) {
      var s = '';
      for (var x = 0; x < COLS; x++) { var ch = ground[y][x]; s += ch == null ? '.' : pierGrid[y*COLS+x] ? 'y' : (enc[ch] || '?'); }
      rows.push(s);
    }
    miniCache = {
      cols: COLS, rows: ROWS, tile: TILE, legacy: LEGACY, bounds: BOUNDS,
      landforms:landforms, lagoons:lagoons, bridges:bridges, beacons:beacons, piers:piers, railway:railway, railways:railways, railStops:railStops, stations:stations, railCut:railCut,
      districts: districts.map(function (d) { return { id: d.id, name: d.name, kind: d.kind, region:d.region, x0: d.x0, y0: d.y0, x1: d.x1, y1: d.y1, color: d.color, labelX: d.labelX, labelY: d.labelY, label: d.label }; }),
      roads: roads.map(function (r) {
        return { id: r.id, name: r.name, kind: r.kind, class: r.class, axis: r.axis, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, width: r.width, points: r.points.map(function (p) { return { x: p.x, z: p.z }; }), closed: r.closed, span: r.span, crossing: !!r.crossing, seam: r.seam, legacyEdge: r.legacyEdge, elevated: r.elevated, deckY: r.deckY, legacy: r.legacy };
      }),
      roadSpansX: roadSpansX.map(function (s) { return s.slice(); }), roadSpansY: roadSpansY.map(function (s) { return s.slice(); }),
      roadClasses: byRoadClass, intersections: intersections.map(function (ix) { return { id: ix.id, x: ix.x, z: ix.z, roads: ix.roads.slice(), classes: ix.classes.slice(), type: ix.type }; }),
      highways: highways.map(function (h) { return { id: h.id, name: h.name, kind: h.kind, class: h.class, oneWay:h.oneWay, links:h.links, landing:h.landing, access:h.access, deckY: h.deckY, width: h.width, points: h.points.map(function (p) { return { x: p.x, z: p.z, y: p.y, w: p.w }; }) }; }),
      interchanges: interchanges.map(function (ix) { return { id: ix.id, name: ix.name, x: ix.x, z: ix.z, deckY: ix.deckY, type: ix.type, kind: ix.kind, number:ix.number, landings:ix.landings, highways: ix.highways.slice(), roads: ix.roads.slice(), ramps: ix.ramps.slice() }; }),
      buildings: buildings.map(function (b) {
        return { id: b.id, name: b.name, kind: b.kind, use: b.use, district: b.district, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, w: b.w, d: b.d, floors: b.floors.length, height: b.height, landmark: b.landmark, complex:b.complex, entrance:b.entrance, enterable:b.enterable, style: { facade: b.style.facade, accent: b.style.accent, roof: b.style.roof, signText: b.style.signText } };
      }),
      blocks: blocks.map(function (b) { return { id: b.id, district: b.district, kind: b.kind, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, w: b.w, d: b.d, area: b.area, zone: b.zone }; }),
      waterRects: waterRects.map(function (r) { return { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }; }),
      infill: infill.map(function (b) { return { id: b.id, name: b.name, kind: b.kind, use: b.use, district: b.district, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, w: b.w, d: b.d, floorCount: b.floorCount, height: b.height, enterable:b.enterable, entrance:b.entrance, infill:true, style: { facade: b.style.facade, accent: b.style.accent, roof: b.style.roof } }; }),
      vacantLots: vacantLots.map(function (v) { return { id: v.id, anchor:v.anchor, x0: v.x0, y0: v.y0, x1: v.x1, y1: v.y1, area: v.area, district: v.district, fill: v.fill }; }),
      fillers: fillers.map(function (f) { return { id: f.id, kind: f.kind, label: f.label, district: f.district, x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, under: f.under, deckY: f.deckY, over: f.over }; }),
      seamPlazas: seamPlazas.map(function (p) { return { id: p.id, name: p.name, edge: p.edge, x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 }; }),
      groundRows: rows,
      legend: { '=': 'road', 'y': 'sidewalk', 'z': 'park', 'c': 'plaza', 'a': 'alley', 'g': 'industrial', 'W': 'water', '#': 'building', 'V': 'viaduct', '.': 'legacy' }
    };
    return miniCache;
  }

  // 保留已生成的楼址、出入口和轨道坐标，在同一条中心线上分配路权。
  // 同时供车流、步行图、碰撞、路面和街具读取。不改动三座桥的独立横断面。
  for(const r of roads){
    if(r.legacy||r.elevated||r.class==='ramp'||!r.points?.length)continue;
    r.lanes=r.width>=10.4?4:r.width>=3.4?2:1;
    if(r.crossing)continue;
    const main=r.width>=5||r.class==='arterial';
    r.sidewalk=Math.max(r.sidewalk||0,main?1.76:r.width>=3?1.36:1.05);
    r.verge=main?.18:0;
    r.curb=.20;
    // 地面灯柱由 CP3 放置和登记损坏，避免和道路批次的固定灯重叠。
    r.lamps=0;
  }

  if(region)fringeDistrict=alignDistrictsToStreets(roads,fringe,bridges);

  const stationIndex=stationSites(catalog,region,railById,stationById,railStops);
  var CITY3D = {
    stationIndex,seed:WORLD_SEED,
    bindSurfaces(queries){surfaces=queries;},
    COLS: COLS, ROWS: ROWS, TILE: TILE, FLOOR_H: FLOOR_H, LEGACY: LEGACY, bounds: BOUNDS,
    drivingRoads:region?newBayRoads.network(roads):roads,
    site:region,shoreRoutes,shorePathAt:(x,z)=>shoreClearance.has(indexAt(x,z)),
    landforms:landforms, lagoons:lagoons, bridges:bridges, beacons:beacons, piers:piers, railway:railway, railways:railways, railStops:railStops, stations:stations, railCut:railCut,
    fringe:fringe, approaches:approaches, highwayRoutes:highwayRoutes,
    stationCuts:stationCuts,entryPoint:entryPoint,entryLocal:entryLocal,stationApproachAt:stationApproachAt,
    railSection:railSection,railBedAt:railBedAt,railMarginAt:railMarginAt,
    landAt:landAt, bridgeAt:bridgeAt, pierAt:pierAt, walkHeightAt:walkHeightAt, isSea:isSea,
    isTrafficIsland:(x,z)=>structureMask[indexAt(x,z)]===2,
    overheadAt:(x,z)=>structureMask[indexAt(x,z)]===1,
    districtGrid:districtGrid, shoreDistance:shoreDistance, seaDepth:seaDepth, isReserved:isReserved,
    districts: districts, buildings: buildings, infill: infill, allBuildings: allBuildings, vacantLots: vacantLots, roads: roads, highways: highways, interchanges: interchanges, intersections: intersections,
    seams: roads.filter(function (r) { return r.seam; }), seamPlazas: seamPlazas,
    roadSpansX: roadSpansX, roadSpansY: roadSpansY, roadSpanInfo: roadSpanInfo,
    blocks: blocks, waterRects: waterRects, fillers: fillers, worksite: worksite,
    fillAt: fillAt, fillKinds: fillKinds, vacancy: vacancy,
    catalog, isNew, buildingAt: buildingAt, districtAt: districtAt, getBuilding: getBuilding, entrancesNear: entrancesNear,
    roadAt: roadAt, distanceToRoad: distanceToRoad,
    paintGround: paintGround, stats: stats, minimapData: minimapData,
    _ground: ground, _entranceList: entranceList, _failures: failures, _publicBuildingCount: buildings.length
  };
  return CITY3D;
}
if(typeof module!=='undefined')module.exports=createCityPlan;
