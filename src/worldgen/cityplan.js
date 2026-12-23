// 潮湾市公共测绘。地契工具传入原始网格，游戏与地图工具使用投影后的地块。
// 只在地块离线拟合时把填楼前的场地交给规划器。
function createCityPlan(region, deeds, lotsSource, planning){
  'use strict';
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

  const {hashStr, mulberry32, clamp} = CityMath;
  function inLegacy(x, y) { return x >= LEGACY.x0 && x <= LEGACY.x1 && y >= LEGACY.y0 && y <= LEGACY.y1; }
  function isNew(x, y) { return x >= 0 && x < COLS && y >= 0 && y < ROWS && !inLegacy(x, y); }

  /* 潮湾市。主岛西北沿旧城外缘收岸。折线保留防波堤、船坞和填海直岸，
     岬角与河湾用较短的折线；所有地表、街区归属以及小地图共用同一个栅格。 */
  var landforms = [
    { id: 'mainland', name: '主城', points: [
      [0,0],[270,0],[290,8],[315,13],[342,12],[375,4],[396,4],[413,14],[441,14],
      [453,6],[478,6],[483,14],[483,36],[498,36],[504,50],[504,79],[488,94],
      [465,102],[465,106],[480,106],[480,118],[468,118],[468,124],[459,124],
      [459,136],[445,136],[445,150],[477,150],[477,160],[493,160],[507,172],
      [510,190],[505,207],[493,222],[478,230],[456,231],[449,238],[451,248],
      [459,253],[475,253],[475,265],[464,265],[464,279],[494,279],[494,294],
      [483,307],[462,317],[447,339],[423,348],[401,344],[376,327],[357,312],
      [339,307],[319,308],[296,318],[279,334],[255,339],[234,337],[221,351],
      [210,355],[188,356],[181,350],[162,350],[162,376],[136,376],[136,352],
      [123,352],...(region?[[123,370],[91,370]]:[[123,389],[128,394],[128,430],[123,435],[91,435],[86,430],[86,394],[91,389]]),
      [91,352],[79,352],[79,371],[50,371],[50,349],
      [19,352],[8,335],[8,304],[14,292],[29,278],[31,264],[27,248],[17,230],
      [9,210],[0,202]
    ] },
    { id: 'sail', name: '白帆岛', points: [
      [561,137],[568,112],[583,102],[592,84],[612,65],[633,59],[652,66],[671,62],
      [685,49],[707,48],[728,66],[735,96],[725,115],[720,133],[726,152],[749,166],
      [749,198],[737,210],[714,210],[714,222],[742,222],[742,236],[715,236],[715,248],
      [735,248],[735,266],[712,279],[695,282],[682,289],[677,308],[681,323],
      [668,345],[645,361],[615,364],[596,358],[576,342],[571,318],[576,301],
      [590,275],[589,257],[574,240],[558,228],[550,205],[552,185],[561,173]
    ] },
    { id: 'cape', name: '清岬岛', points: [
      [92,472],[99,453],[113,445],[128,447],[148,437],[160,423],[189,418],
      [204,407],[235,403],[259,408],[285,420],[307,421],[331,412],[347,392],
      [372,381],[393,382],[408,393],[433,396],[455,390],[478,392],[501,404],
      [517,421],[521,441],[536,459],[536,477],[529,489],[514,494],[497,491],
      [485,495],[473,511],[468,532],[450,550],[426,555],[412,548],[397,536],
      [382,530],[371,532],[349,541],[326,544],[306,535],[293,522],[279,517],
      [256,520],[241,537],[221,544],[191,543],[178,531],[178,510],[166,505],
      [158,513],[149,527],[130,527],[112,516],[108,497]
    ] }
  ];
  var lagoons = [
    { name:'镜湖', points:[[304,215],[311,205],[326,202],[342,210],[359,208],[373,215],[374,226],[365,235],[342,237],[330,231],[314,231],[306,224]] },
    { name:'风帆湾', points:[[631,117],[647,108],[664,110],[670,122],[666,134],[653,138],[639,132]] },
    { name:'芦湾湿地', points:[[325,465],[343,457],[355,460],[367,474],[366,487],[350,496],[331,491],[323,480]] }
  ];
  /* 天然岸线按曲率加密，保留真实船坞的折角和与旧城拼接的端点。
     这里生成的点同时用于陆地三角化、碰撞、沿岸构件和两种地图。 */
  function roundBank(path,closed,quay){
    var out=[],n=path.length;
    for(var i=0;i<n;i++){
      var p=path[i],a=path[(i+n-1)%n],b=path[(i+1)%n];
      if((!closed&&(i===0||i===n-1)) || (quay&&quay(p))) {out.push(p);continue;}
      var ax=a[0]-p[0],az=a[1]-p[1],bx=b[0]-p[0],bz=b[1]-p[1];
      var L=Math.hypot(ax,az),R=Math.hypot(bx,bz);
      var bend=Math.acos(clamp(-(ax*bx+az*bz)/(L*R),-1,1));
      if(bend<.01) {out.push(p);continue;}
      var steps=Math.ceil(Math.max(4,bend/.038,(L+R)*.48/1.3));
      for(var k=0;k<=steps;k++){
        var t=k/steps, u=1-t;
        out.push([p[0]+.48*(u*u*ax+t*t*bx),p[1]+.48*(u*u*az+t*t*bz)]);
      }
    }
    return out;
  }
  // 闭合三次 B 样条在首尾保持曲率连续，凹岸也不会向水中冒出尖角。
  function lagoonCurve(ctrl){
    var n=ctrl.length,out=[];
    for(var i=0;i<n;i++){
      var a=ctrl[(i+n-1)%n],b=ctrl[i],c=ctrl[(i+1)%n],d=ctrl[(i+2)%n];
      var steps=Math.max(24,Math.ceil(Math.hypot(b[0]-c[0],b[1]-c[1])/.55));
      for(var k=0;k<steps;k++){
        var t=k/steps,u=1-t,v=t*t,w=v*t;
        var A=u*u*u/6,B=(4-6*v+3*w)/6,C=(1+3*t+3*v-3*w)/6,D=w/6;
        out.push([A*a[0]+B*b[0]+C*c[0]+D*d[0],A*a[1]+B*b[1]+C*c[1]+D*d[1]]);
      }
    }
    return out;
  }
  var mainland=landforms[0];
  mainland.points=[[0,0]].concat(roundBank(mainland.points.slice(1),false,function(p){
    return (p[0]>=444 && p[1]>=37 && p[1]<=307) || (p[0]<=185 && p[1]>=346);
  }));
  landforms[1].points=roundBank(landforms[1].points,true,function(p){
    return p[0]>=714 && p[1]>=166 && p[1]<=266;
  });
  landforms[2].points=roundBank(landforms[2].points,true);
  lagoons.forEach(function(l){l.points=lagoonCurve(l.points);});
  if(region)region.shores(landforms,lagoons,roundBank);
  var districts = [], districtById = {};
  function zone(id, name, kind, color, labelX, labelY, region) {
    labelX=east(labelX);labelY=south(labelY);
    var d = { id:id, name:name, kind:kind, color:color, labelX:labelX, labelY:labelY,
      label:{ x:labelX, y:labelY }, region:region || 'mainland', index:districts.length + 1,
      x0:COLS, y0:ROWS, x1:-1, y1:-1, area:0 };
    districts.push(d);
    districtById[id] = d;
    return d.index;
  }
  var old = zone('oldtown', '老城区', 'oldtown', '#d9a36c', 51, 56);
  var west = zone('residential-west', '西关里', 'residential', '#9bad74', 61, 164);
  var shops = zone('commercial', '骑楼街市', 'commercial', '#e48470', 152, 80);
  var core = zone('downtown', '海湾新城', 'downtown', '#7cabe0', 295, 104);
  var homes = zone('residential-mid', '榕荫里', 'residential', '#8fc39d', 196, 220);
  var park = zone('civic-park', '镜湖', 'civic', '#56b8a0', 335, 255);
  var port = zone('industrial', '南港工业区', 'industrial', '#c69867', 115, 306);
  var quay = zone('waterfront', '东埠港', 'waterfront', '#7fbbcc', 429, 183);
  var sailN = zone('sail-north', '白帆北', 'residential', '#97baa0', 638, 92, 'sail');
  var sailC = zone('sail-city', '白帆中心', 'downtown', '#9c9fdf', 639, 203, 'sail');
  var sailS = zone('sail-quay', '帆影码头', 'waterfront', '#78bbc4', 641, 307, 'sail');
  var village = zone('cape-village', '鹭湾渔村', 'residential', '#e2aa7a', 185, 481, 'cape');
  var cape = zone('cape-park', '清岬', 'civic', '#73b283', 345, 477, 'cape');
  var strand = zone('cape-strand', '望潮街', 'commercial', '#df91a2', 454, 459, 'cape');
  var cats = region && zone('cat-island','外海','sanctuary','#dfac69',oldX(region.offshore.x),oldZ(region.offshore.z),'cat-island');

  var landGrid = new Uint8Array(COLS * ROWS);
  var districtGrid = new Uint8Array(COLS * ROWS);
  var bridgeGrid = new Uint8Array(COLS * ROWS), railGrid = new Uint8Array(COLS * ROWS);
  var reserved = new Uint8Array(COLS * ROWS);
  function scanPolygon(points, value) {
    var ymin = ROWS, ymax = 0;
    points.forEach(function(p){ ymin = Math.min(ymin,p[1]); ymax = Math.max(ymax,p[1]); });
    for (var y = Math.max(0,Math.floor(ymin)); y < Math.min(ROWS,ymax); y++) {
      var cuts = [], z = y + 0.5;
      for (var i=0, j=points.length-1; i<points.length; j=i++) {
        var a=points[j], b=points[i];
        if ((a[1] > z) === (b[1] > z)) continue;
        cuts.push(a[0] + (b[0]-a[0]) * (z-a[1])/(b[1]-a[1]));
      }
      cuts.sort(function(a,b){ return a-b; });
      // The western quay also has negative x. Never wrap those cells into
      // the previous row, on the other side of the bay.
      for (var k=0; k+1<cuts.length; k+=2)
        landGrid.fill(value, y*COLS + clamp(Math.ceil(cuts[k]-.5),0,COLS), y*COLS + clamp(Math.ceil(cuts[k+1]-.5),0,COLS));
    }
  }
  landforms.forEach(function(l,i){ scanPolygon(l.points,i+1); });
  lagoons.forEach(function(l){ scanPolygon(l.points,0); });

  /* 建城用的地块规划分区。生成完路网后，地面辖区由 alignDistrictsToStreets 划定。 */
  function zoneAt(x,y,land) {
    if(land===4)return cats;
    x=oldX(x);y=oldZ(y);
    if (land === 2) return y < 155 + (655-x)*0.18 ? sailN : y > (region ? 217.5 : 261 - (x-640)*0.30) ? sailS : sailC;
    if (land === 3) return x < (region ? 286 : 267) + (y-472)*0.25 ? village : x > 409 - (y-464)*0.17 ? strand : cape;
    if (inLegacy(x,y)) return old;
    if (x >= 405 - 0.12 * (y-105) + 9*Math.sin(y/32)) return quay;
    if (y > 266 + 0.086*x && x < 271 - (y-285)*0.37) return port;
    // The housing quarter now extends to the long blocks west of the
    // market. The original six streets in the starting quarter stay fixed.
    if (x < (region?135:105) + (y-110)*0.20 && y >= 94) return west;
    if (y < 152 + 0.11*x && x < 207 + y*0.13) return shops;
    if (y < 195 - 0.105*(x-225) && x >= 207 + y*0.13) return core;
    return x < 270 + 0.15*(y-228) ? homes : park;
  }
  for (var i=0; i<landGrid.length; i++) {
    if (!landGrid[i]) continue;
    var tx=i%COLS, ty=(i/COLS)|0;
    var zi = zoneAt(tx,ty,landGrid[i]), zd = districts[zi-1];
    districtGrid[i] = zi;
    zd.area++;
    zd.x0=Math.min(zd.x0,tx); zd.x1=Math.max(zd.x1,tx);
    zd.y0=Math.min(zd.y0,ty); zd.y1=Math.max(zd.y1,ty);
  }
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
    var walk=Math.abs(b.across(x,z))>b.roadWidth*0.5;
    return b.height(b.along(x,z))+(walk?0.105:0);
  }

  const {highways, interchanges, southDeck, approaches, sailSpan, capeSpan, offsetAt, nearestIndex,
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
    bankMask[cz*COLS+cx]=HARD_BANK;reserved[cz*COLS+cx]=1;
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
    [east(393.5)+14.1,south(176.5)+14.1,8],[east(170.5)-southDeck.width*.347-20,south(282.5)-30,13]];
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
  function pierAt(x,y) { return piers[pierGrid[indexAt(x,y)]-1] || null; }
  let surfaces;
  function walkHeightAt(x,y) {
    if(region&&x>544&&x<675&&y>142&&y<269){
      if(newBayRoads.ramp(x,y))return newBayRoads.grade(x,y)??.013;
      if(newBayRoads.paving(x,y))return .038;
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
    const court=surfaces?.works.surfaceYAt(x,y)??surfaces?.parks.surfaceYAt(x,y);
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
  const catalog=new BuildingCatalog();
  var usedStyleSeeds = new Set();
  var entranceSet = new Set();

  const {themeFor, makeStyle, registerFloors} =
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
    const x0=Math.round(east(ox)),y0=Math.round(south(oy));
    const b={id,name,kind,use,district,x0,y0,w,d,x1:x0+w-1,y1:y0+d-1,
      floorCount,height:floorCount*FLOOR_H,floorHeight:FLOOR_H,baseY:0,
      entrance:{x:Math.round(east(ex)),y:Math.round(south(ey)),dir},dir,landmark,
      infill:rowHouse,style:{...style}};
    usedStyleSeeds.add(style.seed);
    registerFloors(b,'standard');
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
    applyParcels(lotsSource);
  }
  // 地块调整完成后，优先沿用原地址。只有楼名的公寓沿用原外墙编号，配最近的地面道路。
  const homeAddresses=new Set();
  const unnumbered=[];
  for(const b of allBuildings){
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
    const setback={
      'infill-0704':[563,190,13,14,576,196,'E',3,'downtown'],
      'infill-0650':[562,222,15,13,577,228,'E',3,'downtown'],
      'infill-0642':[563,237,13,13,576,243,'E',3,'downtown'],
      'infill-0419':[562,173,13,13,575,179,'E',2,'downtown']
    };
    for(const b of allBuildings){
      const r=b.production==='special'?[b.x0,b.y0,b.w,b.d,b.entrance.x,b.entrance.y,
        b.entrance.dir,b.marina?27:b.newBay?3:7,b.district]:setback[b.id]||records?.[b.id];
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
      const thin=b.thin=b.airport||b.complex||b.w<16||b.d<18||b.floorCount===1;
      const sy=thin?0:Math.max(1,Math.floor((d-1)/2)-4);
      const sx=thin?(dir==='E'?0:w-2):1;
      const ex0=thin?w-2-sx:w-3;
      function shaft(gx,gy,width,depth){
        const x=x0+gx+width/2,y=y0+gy+depth/2;
        return {x,y,wx:x*TILE,wz:y*TILE,w:width,h:depth,gx,gy};
      }
      b.core=b.newBay?{elevator:shaft(37,25,3,2),stairs:shaft(42,23,3,4)}:
        b.marina?{elevator:shaft(22,10,3,3),stairs:shaft(28,8,3,5)}:
        b.airport?{elevator:shaft(20,9,3,3),stairs:shaft(30,7,3,5)}:
        b.floorCount>1?{elevator:shaft(ex0,sy,2,2),stairs:shaft(sx,sy,2,Math.min(4,d-2))}:null;
      b.elevator=b.core?.elevator||null;
      if(!b.fringe&&!b.infill)blocks.push({id:'lot-'+String(blocks.length+1).padStart(3,'0'),
        district,kind:b.kind,x0,y0,x1,y1,w,d,area:w*d,zone:'lot',buildingId:b.id});
      const index=(b.infill?infill:buildings).indexOf(b);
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
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        if(b.newBay){
          if(x>=617&&x<=622&&y<=210)continue;
          if((x<591||x>647)&&(y<208||y>233))continue;
        }
        if(b.marina){
          if(!region.marina.inside(0,x+.5-x0,y+.5-y0))continue;
          b.groundCells.push([x,y]);
        }
        if(x<0||y<0){fringe.setCell(x,y,'#');continue;}
        ground[y][x]='#';
        (b.infill?infillOcc:buildingOcc)[y*COLS+x]=index;
      }
      const vx=dir==='W'?-1:dir==='E'?1:0,vz=dir==='N'?-1:dir==='S'?1:0;
      entranceSet.add(ex+','+ey);
      for(let n=0;n<span;n++){
        // Both shoulders were budgeted by the parcel fitter. Keep them
        // out of the street-furniture, landscaping and pier placement passes.
        for(let k=-1;k<=1;k++){
          const x=ex+vx*n+k*vz,y=ey+vz*n-k*vx;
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
  var quay=roads.find(function(r){return r.id==='st-i2';});
  var approach=[quay.points[quay.points.length-1],{x:worksite.gate.x,z:worksite.gate.z-1}];
  quay.points.push(approach[1]);
  quay.y1=approach[1].z;
  quay._pts.push({x:approach[1].x,y:quay.y1});
  quay.length=pathLength(quay._pts);
  quay.curvature=quay.length/Math.hypot(approach[1].x-quay.x0,quay.y1-quay.points[0].z);
  var halfQuay=quay.width/2+.06;
  rasterPath(approach,halfQuay+quay.sidewalk+.18,function(i,d2){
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
    function support(x,z,y,h){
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
      if(railClearance[i] && railClearance[i]<y-1.5)return false;
      if(stations.some(function(st){return Math.hypot(x-st.entrance.x,z-st.entrance.y)<4 || Math.hypot(x-st.shaft.x,z-st.shaft.z)<2.7 || (Math.abs(entryLocal(st,x,z).a)<2.5 && Math.abs(entryLocal(st,x,z).b-4.72)<4.4);})) return false;
      for(var j=0;j<highways.length;j++) {
        var road=highways[j];
        if(road===h) continue;
        for(var k=0;k<road.points.length;k++){
          var pt=road.points[k];
          if(pt.y>y-0.65) continue;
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
        if(p.s<next || p.s>line.drawEnd || p.y<2.65 || p.x<railCut.x1 && Math.abs(p.z-109)<.01 ||
           bridges.some(function(b){return b.railLine===line.id && (p.s-b.railStart)*b.railDir>=(b.railMin||0)-1 && (p.s-b.railStart)*b.railDir<=(b.railMax??b.length)+1;}))return;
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
          if(!support(q.x,q.z,p.y,null))continue;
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


  /* =========================================================
     空地类型化：剩余 'c' 连续区域 → vacantLots + 地面字符
     ========================================================= */
  var vacantLots = [];
  (function classifyVacant() {
    var seenC = new Uint8Array(COLS * ROWS);
    var comps = [];
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      if (!isNew(x, y) || ground[y][x] !== 'c' || seenC[maskIndex(x, y)]) continue;
      var q = [[x, y]], cells = [], x0 = x, x1 = x, y0 = y, y1 = y;
      seenC[maskIndex(x, y)] = 1;
      while (q.length) {
        var p = q.pop(), px = p[0], py = p[1];
        cells.push([px, py]);
        if (px < x0) x0 = px; if (px > x1) x1 = px;
        if (py < y0) y0 = py; if (py > y1) y1 = py;
        var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var di = 0; di < 4; di++) {
          var xx = px + dirs[di][0], yy = py + dirs[di][1];
          if (!isNew(xx, yy) || ground[yy][xx] !== 'c' || seenC[maskIndex(xx, yy)]) continue;
          if(districtGrid[maskIndex(xx,yy)]!==districtGrid[maskIndex(x,y)])continue;
          seenC[maskIndex(xx, yy)] = 1;
          q.push([xx, yy]);
        }
      }
      comps.push({ x0: x0, y0: y0, x1: x1, y1: y1, area: cells.length, cells: cells });
    }
    function fillFor(area, kind, edge) {
      if (kind === 'industrial') return area < 50 ? 'parking' : 'construction';
      if (kind === 'residential') return area < 35 ? 'pocket-park' : area < 90 ? 'garden' : area < 220 ? 'playground' : 'park';
      if (kind === 'civic') return area < 30 ? 'court' : area < 100 ? 'garden' : 'park';
      if (kind === 'waterfront') return area < 40 ? 'market' : area < 120 ? 'parking' : 'construction';
      if (kind === 'downtown') return area < 45 ? 'plaza' : area < 140 ? 'market' : 'parking';
      if (kind === 'commercial') return area < 40 ? 'garden' : area < 120 ? 'plaza' : 'market';
      return area < 60 ? 'garden' : 'park';
    }
    var budget = Math.floor((COLS * ROWS - LEGACY.w * LEGACY.h) * 0.08);
    var cArea = 0;
    comps.forEach(function (c, i) {
      var cx = Math.floor((c.x0 + c.x1) / 2), cy = Math.floor((c.y0 + c.y1) / 2);
      // 弯月形地块的包围盒中心可能在海中，以地块内最靠近中心的格子标记。
      var nearest=Infinity;
      c.cells.forEach(function(p){
        var d2=(p[0]-cx)*(p[0]-cx)+(p[1]-cy)*(p[1]-cy);
        if(d2<nearest){nearest=d2;c.anchor={x:p[0],y:p[1]};}
      });
      var d = districtAt(c.anchor.x, c.anchor.y);
      c.id = 'vac-' + String(i + 1).padStart(3, '0');
      c.district = d.id;
      c.fill = fillFor(c.area, d.kind, null);
      if (c.fill === 'plaza' || c.fill === 'market') cArea += c.area;
    });
    if (cArea > budget) {
      var cand = comps.filter(function (c) { return c.fill === 'plaza' || c.fill === 'market'; }).sort(function (a, b) { return b.area - a.area; });
      for (var ci = 0; ci < cand.length && cArea > budget; ci++) {
        var lot = cand[ci];
        var d2 = districtById[lot.district];
        var k2 = d2 ? d2.kind : 'downtown';
        var alt = (k2 === 'downtown' || k2 === 'commercial') ? 'parking' : (k2 === 'waterfront' ? 'parking' : (k2 === 'residential' ? 'garden' : 'construction'));
        cArea -= lot.area;
        lot.fill = alt;
      }
    }
    comps.forEach(function (c) {
      var ch = (c.fill === 'plaza' || c.fill === 'market') ? 'c' : (c.fill === 'parking' ? 'a' : ((c.fill === 'construction') ? 'g' : 'z'));
      for (var i = 0; i < c.cells.length; i++) ground[c.cells[i][1]][c.cells[i][0]] = ch;
      vacantLots.push({ id: c.id, anchor:c.anchor, x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1, area: c.area, district: c.district, fill: c.fill });
    });
  })();

  /* =========================================================
     填充物 fillers
     ---------------------------------------------------------
     为什么要有这一层：
       vacantLots 只回答了「这块空地该是停车场还是广场」，面积从
       29 格到 9201 格都有，直接拿去渲染会得到一个 151×118 的空
       停车场。真正需要的是「能落物件的矩形」——所以这里用贪心
       矩形铺装把空地切成 3–20 格的小地块，再按区/尺寸/位置给每块
       一个 kind 与内部布局 meta。渲染层只读 fillers，不再自己猜。
     ========================================================= */
  var FILL_KIND = {
    plaza:           { theme: 'paving',  char: 'c', label: '广场' },
    steps:           { theme: 'paving',  char: 'c', label: '台阶广场' },
    cafe:            { theme: 'paving',  char: 'c', label: '露天咖啡座' },
    newsstands:      { theme: 'paving',  char: 'c', label: '报刊亭群' },
    bikeshare:       { theme: 'paving',  char: 'c', label: '共享单车站' },
    art:             { theme: 'paving',  char: 'c', label: '公共艺术' },
    fountain:        { theme: 'paving',  char: 'c', label: '喷泉' },
    pool:            { theme: 'paving',  char: 'c', label: '水池' },
    market:          { theme: 'paving',  char: 'c', label: '露天市集' },
    nightmarket:     { theme: 'paving',  char: 'c', label: '夜市' },
    tempmarket:      { theme: 'paving',  char: 'c', label: '临时集市' },
    fishmarket:      { theme: 'paving',  char: 'c', label: '水产市场' },
    courtyard:       { theme: 'paving',  char: 'c', label: '社区内院' },
    playground:      { theme: 'paving',  char: 'c', label: '儿童游乐场' },
    basketball:      { theme: 'paving',  char: 'c', label: '篮球场' },
    tennis:          { theme: 'paving',  char: 'c', label: '网球场' },
    skate:           { theme: 'paving',  char: 'c', label: '滑板场' },
    setbackgarden:   { theme: 'grass',   char: 'z', label: '退线绿带' },
    pocketpark:      { theme: 'grass',   char: 'z', label: '口袋公园' },
    communitygarden: { theme: 'dirt',    char: 'z', label: '社区花园' },
    allotment:       { theme: 'dirt',    char: 'z', label: '社区菜地' },
    maze:            { theme: 'grass',   char: 'z', label: '绿篱迷宫' },
    dogpark:         { theme: 'grass',   char: 'z', label: '宠物公园' },
    opencinema:      { theme: 'grass',   char: 'z', label: '露天影院' },
    parking:         { theme: 'asphalt', char: 'a', label: '停车场' },
    construction:    { theme: 'dirt',    char: 'g', label: '施工工地' },
    loading:         { theme: 'asphalt', char: 'a', label: '卸货区' },
    busterminal:     { theme: 'asphalt', char: 'a', label: '公交总站' },
    wastetransfer:   { theme: 'asphalt', char: 'a', label: '垃圾中转站' },
    substation:      { theme: 'gravel',  char: 'g', label: '变电站' },
    walled:          { theme: 'gravel',  char: 'g', label: '围墙院落' },
    openstorage:     { theme: 'gravel',  char: 'g', label: '露天仓储' },
    containeryard:   { theme: 'asphalt', char: 'g', label: '集装箱堆场' },
    railsiding:      { theme: 'gravel',  char: 'g', label: '铁路侧线' },
    compost:         { theme: 'dirt',    char: 'g', label: '堆肥场' },
    underparking:    { theme: 'asphalt', char: 'a', label: '桥下停车场' },
    understorage:    { theme: 'asphalt', char: 'a', label: '桥下仓储' },
    underskate:      { theme: 'paving',  char: 'c', label: '桥下滑板场' },
    undergreen:      { theme: 'grass',   char: 'z', label: '桥下绿化' },
    dock:            { theme: 'wood',    char: 'y', label: '码头' },
    boardwalk:       { theme: 'wood',    char: 'y', label: '滨水栈道' },
    pier:            { theme: 'wood',    char: null, label: '栈桥' }
  };

  /* 每个区允许的填充物：[kind, 权重, 最小面积, 最大面积, 最小宽, 最小高] */
  var FILL_TABLE = {
    downtown: [
      ['plaza', 11, 20, 420, 4, 4], ['cafe', 9, 12, 90, 3, 3],
      ['newsstands', 6, 4, 24, 2, 2], ['bikeshare', 5, 3, 16, 2, 2],
      ['art', 5, 4, 26, 2, 2], ['market', 6, 30, 280, 5, 5],
      ['pocketpark', 8, 28, 340, 4, 4], ['steps', 5, 40, 320, 5, 5],
      ['parking', 9, 90, 900, 7, 6], ['construction', 4, 120, 800, 8, 6]
    ],
    commercial: [
      ['market', 12, 24, 320, 5, 5], ['nightmarket', 8, 60, 420, 6, 6],
      ['tempmarket', 6, 40, 340, 5, 5], ['plaza', 9, 20, 320, 4, 4],
      ['cafe', 10, 12, 90, 3, 3], ['opencinema', 4, 60, 320, 7, 6],
      ['parking', 8, 80, 620, 7, 6], ['newsstands', 6, 4, 20, 2, 2],
      ['bikeshare', 5, 3, 14, 2, 2], ['busterminal', 3, 70, 300, 10, 8]
    ],
    residential: [
      ['pocketpark', 12, 20, 320, 4, 4], ['communitygarden', 8, 40, 320, 5, 5],
      ['allotment', 6, 40, 320, 5, 5], ['playground', 9, 32, 240, 5, 5],
      ['basketball', 5, 40, 240, 8, 6], ['dogpark', 4, 36, 220, 5, 5],
      ['parking', 7, 60, 520, 6, 5], ['courtyard', 6, 18, 180, 4, 4],
      ['maze', 3, 60, 280, 6, 6], ['setbackgarden', 8, 4, 70, 2, 2]
    ],
    civic: [
      ['fountain', 7, 16, 130, 4, 4], ['pool', 4, 60, 320, 6, 5],
      ['tennis', 6, 45, 240, 8, 6], ['basketball', 6, 40, 240, 8, 6],
      ['playground', 7, 30, 240, 5, 5], ['plaza', 10, 20, 420, 4, 4],
      ['art', 7, 6, 32, 2, 2], ['steps', 5, 40, 320, 5, 5],
      ['pocketpark', 9, 24, 360, 4, 4], ['opencinema', 3, 60, 320, 7, 6]
    ],
    industrial: [
      ['parking', 10, 60, 900, 6, 5], ['construction', 7, 80, 820, 8, 6],
      ['loading', 9, 22, 320, 4, 4], ['openstorage', 8, 40, 520, 5, 5],
      ['containeryard', 6, 90, 720, 8, 6], ['railsiding', 4, 90, 720, 10, 6],
      ['compost', 4, 40, 320, 5, 5], ['walled', 5, 30, 320, 5, 5],
      ['substation', 5, 24, 220, 4, 4], ['wastetransfer', 4, 30, 260, 4, 4],
      ['busterminal', 5, 70, 340, 10, 8]
    ],
    waterfront: [
      ['dock', 10, 28, 320, 4, 4], ['boardwalk', 10, 14, 220, 3, 3],
      ['fishmarket', 7, 40, 280, 5, 5], ['openstorage', 7, 40, 420, 5, 5],
      ['parking', 6, 60, 520, 6, 5], ['market', 6, 24, 220, 5, 5],
      ['containeryard', 5, 90, 620, 8, 6], ['pocketpark', 5, 24, 260, 4, 4]
    ]
  };

  var fillers = [], fillerById = {};
  // 海角路以南这组地块在 z < 0 的独立海岸网格上，不能用负行号写 fillOcc。
  const northQuay=new Map();
  var fillOcc = new Int16Array(COLS * ROWS);
  fillOcc.fill(-1);
  var fillGuard = lakeBelt.slice();
  if(region)for(var i=0;i<reserved.length;i++)if(reserved[i])fillGuard[i]=1;
  if(!region)for(var sz=387;sz<=438;sz++)for(var sx=82;sx<=131;sx++)fillGuard[sz*COLS+sx]=1;
  // 站口及路堤不再被自动生成的市集或停车棚占用。
  stations.forEach(function(st){
    var e=st.entrance;
    if(e.x<0 || e.y<0)return;
    for(var y=e.y-6;y<=e.y+6;y++)for(var x=e.x-6;x<=e.x+6;x++)fillGuard[y*COLS+x]=1;
  });
  entranceSet.forEach(function (key) {
    var p = key.split(','), ex = +p[0], ey = +p[1];
    for (var y = ey - 2; y <= ey + 2; y++) for (var x = ex - 2; x <= ex + 2; x++) {
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS) fillGuard[y * COLS + x] = 1;
    }
  });

  function fillOpenChar(ch) { return ch === 'c' || ch === 'z' || ch === 'g' || ch === 'a'; }
  function fillFree(x, y) {
    if (!isNew(x, y)) return false;
    var i = y * COLS + x;
    if (fillGuard[i]) return false;
    if (fillOcc[i] !== -1) return false;
    return fillOpenChar(ground[y][x]);
  }
  function rectFillFree(x0, y0, x1, y1) {
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) if (!fillFree(x, y)) return false;
    return true;
  }
  function growRect(ax, ay, maxW, maxH) {
    var w = 1;
    while (w < maxW && fillFree(ax + w, ay)) w++;
    var h = 1;
    while (h < maxH) {
      var ok = true;
      for (var x = ax; x < ax + w; x++) if (!fillFree(x, ay + h)) { ok = false; break; }
      if (!ok) break;
      h++;
    }
    return [ax, ay, ax + w - 1, ay + h - 1];
  }

  function fillMeta(kind, w, h, seed) {
    var rng = mulberry32(seed), m = {};
    if (kind === 'parking' || kind === 'underparking') {
      m.aisle = 6 + Math.floor(rng() * 2);
      m.bay = 5.2;
      m.fill = 0.52 + rng() * 0.38;
      m.rows = Math.max(1, Math.floor((h - 2) / (m.bay * 2 + m.aisle)));
    } else if (kind === 'market' || kind === 'nightmarket' || kind === 'tempmarket' || kind === 'fishmarket') {
      m.stallW = 3.2; m.stallD = 2.6;
      m.aisles = Math.max(1, Math.floor((h - 3) / 6));
      m.wet = kind === 'fishmarket';
    } else if (kind === 'playground') {
      m.kit = ['slide', 'swing', 'sandbox', 'spring', 'climb'];
    } else if (kind === 'basketball') { m.court = 'basketball'; m.hoops = 2; }
    else if (kind === 'tennis') { m.court = 'tennis'; m.net = true; }
    else if (kind === 'skate' || kind === 'underskate') { m.ramps = 3 + Math.floor(rng() * 3); }
    else if (kind === 'construction') { m.crane = 1; m.floors = 4 + Math.floor(rng() * 12); m.hoarding = true; }
    else if (kind === 'containeryard') { m.stackRows = 3; m.high = 2 + Math.floor(rng() * 2); }
    else if (kind === 'railsiding') { m.cars = 2 + Math.floor(rng() * 2); }
    else if (kind === 'compost') { m.windrows = Math.max(1, Math.floor(h / 6)); }
    else if (kind === 'dock' || kind === 'boardwalk' || kind === 'pier') { m.plank = true; }
    else if (kind === 'pool' || kind === 'fountain') { m.water = true; }
    else if (kind === 'maze') { m.cells = 4; }
    else if (kind === 'busterminal') { m.bays = 2 + Math.floor(rng() * 2); }
    else if (kind === 'steps') { m.tiers = 3; }
    return m;
  }

  // Count direct frontage, not proximity to the district label. At least
  // three neighbouring lanes must reach water across a clear public apron.
  function waterFront(kind,x0,y0,x1,y1){
    const max=kind==='dock'?6:8;
    function face(x,z,dx,dz,n){
      let run=0;
      for(let j=0;j<n;j++,x+=Math.abs(dz),z+=Math.abs(dx)){
        let clear=false;
        if(shoreDistance[z*COLS+x]<=max)for(let k=1;k<=max;k++){
          const u=x+k*dx,v=z+k*dz,i=indexAt(u,v);
          if(i<0||roadMask[i]||bridgeGrid[i]||bankMask[i]||fillOcc[i]>=0)break;
          if(!landGrid[i]){
            clear=kind==='boardwalk'||waterRects.some(r=>u>=r.x0&&u<=r.x1&&v>=r.y0&&v<=r.y1);
            break;
          }
          if(ground[v][u]!=='y')break;
        }
        run=clear?run+1:0;
        if(run>=3)return true;
      }
      return false;
    }
    return face(x0,y0,0,-1,x1-x0+1)||face(x0,y1,0,1,x1-x0+1)||
      face(x0,y0,-1,0,y1-y0+1)||face(x1,y0,1,0,y1-y0+1);
  }
  function lighthouseGarden(x,z){
    return region&&beacons.some(b=>Math.hypot(x-b.x,z-b.z)<(b.id==='cape-light'?34:13));
  }
  function createFiller(kind, x0, y0, x1, y1, opt) {
    opt = opt || {};
    if(region&&!opt.under&&!opt.over&&!opt.northQuay){
      const w=x1-x0+1,h=y1-y0+1;
      if(lighthouseGarden(x0+w/2,y0+h/2)){
        kind=Math.min(w,h)<5?'setbackgarden':w*h>=80?'pocketpark':'plaza';
      }else if((kind==='boardwalk'||kind==='dock')&&!waterFront(kind,x0,y0,x1,y1)){
        const storage=opt.district==='waterfront'&&w>=6&&h>=5;
        kind=storage?'loading':Math.min(w,h)<4?'setbackgarden':w*h>=80?'pocketpark':'courtyard';
      }
    }
    // Street markets belong on connected public forecourts. An isolated
    // rear lot is a garden or courtyard, not another row of identical stalls.
    if(region&&opt.district==='commercial'&&!opt.marketCourt&&!opt.under){
      const width=Math.min(x1-x0+1,y1-y0+1),a=(x1-x0+1)*(y1-y0+1);
      if(kind==='market'||kind==='nightmarket'||kind==='tempmarket'||kind==='cafe'){
        const type=hashStr(x0+'|'+y0)%6;
        if(width<4)kind='setbackgarden';
        else if(kind!=='cafe'||type>=3)
          kind=a>78&&width>6?(type%2?'pocketpark':'plaza'):(type<3?'setbackgarden':'courtyard');
      }
    }
    var def = FILL_KIND[kind];
    if (!def) return null;
    x0 = Math.max(opt.westQuay?fringe.left:1, Math.round(x0));
    y0 = Math.max(opt.northQuay?fringe.top:1, Math.round(y0));
    x1 = Math.min(COLS - 2, Math.round(x1)); y1 = Math.min(ROWS - 2, Math.round(y1));
    if (x1 <= x0 || y1 <= y0) return null;
    if(opt.northQuay){
      if(x0<0||y1>=0)return null;
      // 整块落在空地才登记，避免地图上的规则矩形盖过弯道、房屋或井口。
      for(let z=y0;z<=y1;z++)for(let x=x0;x<=x1;x++)
        if(fringe.cell(x,z)!=='y'||stationApproachAt(x,z)||entranceSet.has(x+','+z))return null;
    }
    var idx = fillers.length;
    var id = 'fl-' + String(idx + 1).padStart(4, '0');
    var seed = hashStr(id + '|' + kind + '|' + x0 + ',' + y0);
    var dist = opt.district ? null : districtAt((x0 + x1) >> 1, (y0 + y1) >> 1);
    var f = {
      id: id, kind: kind, label: def.label,
      district: opt.district || (dist ? dist.id : 'downtown'),
      x0: x0, y0: y0, x1: x1, y1: y1,
      w: x1 - x0 + 1, h: y1 - y0 + 1,
      area: (x1 - x0 + 1) * (y1 - y0 + 1),
      theme: def.theme, seed: seed, rot: seed % 4,
      under: !!opt.under, deckY: opt.deckY == null ? null : opt.deckY,
      over: !!opt.over, painted: 0,
      meta: fillMeta(kind, x1 - x0 + 1, y1 - y0 + 1, seed)
    };
    if(opt.northQuay){f.northQuay=true;f.northWalk=!!opt.northWalk;}
    var char = def.char;
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      if(opt.northQuay){
        fringe.setCell(x,y,char);
        northQuay.set(y*COLS+x,f);
        f.painted++;
        continue;
      }
      if(opt.westQuay&&x<0){
        if(fringe.cell(x,y)==='g')f.painted++;
        continue;
      }
      if (!isNew(x, y)) continue;
      var i = y * COLS + x;
      if (opt.over) continue;
      if (fillGuard[i]) continue;
      if (!fillOpenChar(ground[y][x]) && !(opt.reclaim && ground[y][x] === 'y')) continue;
      if (char && ground[y][x] !== char) ground[y][x] = char;
      fillOcc[i] = idx;
      f.painted++;
    }
    if (!opt.over && f.painted === 0) return null;
    fillers.push(f);
    fillerById[id] = f;
    return f;
  }

  function pickFillKind(districtKind, w, h, rng, avoid) {
    var table = FILL_TABLE[districtKind];
    if (!table) return null;
    var area = w * h, pool = [];
    for (var i = 0; i < table.length; i++) {
      var t = table[i];
      if (area < t[2] || area > t[3]) continue;
      if (w < t[4] || h < t[5]) continue;
      if (avoid && avoid[t[0]]) continue;
      var copies = Math.max(1, t[1] | 0);
      for (var j = 0; j < copies; j++) pool.push(t[0]);
    }
    if (!pool.length) return null;
    return pool[Math.floor(rng() * pool.length)];
  }

  /* 高架桥下：只保留「与桥面投影真的有重叠」的地块。
     原来的 ±(6.5/10.5/14.5) 里，后两档最近边已经离桥中心 7 格，比半宽
     4.5 还远——头顶没有桥面，等于在桥边空地上假装桥下。现在改成：
       · 地块 5×5；
       · 偏移 半宽+1.2 / +3.7 / +6.2，逐个算「地块最近点到桥中心线的距离」；
       · 只有距离 ≤ 半宽+0.5（至少有一角在桥面投影内）才落；
       · 桥墩 'V' 与道路 '=' 仍然不能压。
     这样每块都真的在桥面边缘下方，渲染器加暗色顶影就不会穿帮。 */
  (function fillUnderDecks() {
    var UBD = ['underparking', 'understorage', 'underskate', 'undergreen'];
    function distToPath(px, pz, pts) {
      var best = 1e9;
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1];
        var vx = b.x - a.x, vz = b.z - a.z;
        var wx = px - a.x, wz = pz - a.z;
        var L = vx * vx + vz * vz;
        var t = L > 0.0001 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / L)) : 0;
        var dx = px - (a.x + vx * t), dz = pz - (a.z + vz * t);
        var d = Math.sqrt(dx * dx + dz * dz);
        if (d < best) best = d;
      }
      return best;
    }
    function minDistRect(x0, y0, x1, y1, pts) {
      var best = 1e9;
      for (var y = y0; y <= y1; y += (y1 - y0)) {
        for (var x = x0; x <= x1; x += (x1 - x0)) {
          var d = distToPath(x, y, pts);
          if (d < best) best = d;
        }
      }
      return best;
    }
    function underRectFree(x0, y0, x1, y1) {
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
        if (!isNew(x, y)) return false;
        var i = y * COLS + x;
        if (fillGuard[i] || fillOcc[i] !== -1 || sideMask[i] || roadMask[i] ||
            !fillOpenChar(ground[y][x])) return false;
      }
      return true;
    }
    var ubc = { underparking: 0, understorage: 0, underskate: 0, undergreen: 0 };
    highways.filter(function (h) { return h.kind === 'deck'; }).forEach(function (h) {
      var kept = [];
      for (var i = 6; i < h.points.length - 4; i += 3) {
        var p = h.points[i], q = h.points[Math.min(i + 1, h.points.length - 1)];
        var dx = q.x - p.x, dz = q.z - p.z, len = Math.max(0.001, Math.hypot(dx, dz));
        var nx = -dz / len, nz = dx / len;
        for (var side = -1; side <= 1; side += 2) {
          for (var band = 0; band < 3; band++) {
            var off = h.width / 2 + 1.2 + band * 2.5;
            var cx = Math.round(p.x + nx * side * off), cz = Math.round(p.z + nz * side * off);
            var x0 = cx - 2, y0 = cz - 2, x1 = cx + 2, y1 = cz + 2;
            if (x0 < 2 || y0 < 2 || x1 > COLS - 3 || y1 > ROWS - 3) continue;
            if (!underRectFree(x0, y0, x1, y1)) continue;
            var md = minDistRect(x0, y0, x1, y1, h.points);
            if (md > h.width / 2 + 0.5) continue;
            kept.push({ x0: x0, y0: y0, x1: x1, y1: y1, d: md, deckY: h.deckY });
          }
        }
      }
      kept.forEach(function (k) {
        // 相邻候选会互相覆盖。逐一复核，保证整块地面都归属于该设施。
        if(!underRectFree(k.x0,k.y0,k.x1,k.y1))return;
        /* 四类轮转：每次挑当前最少的，保证桥下不会只剩停车场 */
        var kind = UBD.slice().sort(function (a, b) {
          var d = (ubc[a] || 0) - (ubc[b] || 0);
          return d !== 0 ? d : (hashStr('ub' + a + k.x0 + ',' + k.y0) % 7) - (hashStr('ub' + b + k.x0 + ',' + k.y0) % 7);
        })[0];
        if (createFiller(kind, k.x0, k.y0, k.x1, k.y1, { under: true, deckY: k.deckY })) {
          ubc[kind] = (ubc[kind] || 0) + 1;
        }
      });
    });
  })();

  /* 栈桥由水面层绘制。在港池后方留一段装卸铺面，公共通道不摆货箱。 */
  piers.forEach(function(p){
    createFiller('pier',p.x0,p.y0,p.x1,p.y1,{district:p.id==='pier-heron'?'cape-village':'waterfront',over:true});
  });
  if(region)for(const r of waterRects){
    // Survey landward from a straight quay. A quay may face either axis.
    let placed=false;
    for(const [dx,dz] of [[0,-1],[-1,0],[0,1],[1,0]]){
      const len=dx?r.y1-r.y0+1:r.x1-r.x0+1;
      for(let offset=0;offset+7<=len&&!placed;offset++){
        const x=(dx>0?r.x1:r.x0)+dx*4+(dx?0:offset);
        const z=(dz>0?r.y1:r.y0)+dz*4+(dz?0:offset);
        const a=x+Math.min(0,2*dx),b=z+Math.min(0,2*dz);
        const u=a+(dx?2:6),v=b+(dz?2:6);
        if(!rectFillFree(a,b,u,v)||!waterFront('dock',a,b,u,v))continue;
        const wharf=createFiller('dock',a,b,u,v,{district:districtAt(a,b).id});
        if(wharf){wharf.quayApron=true;placed=true;}
      }
    }
  }

  // Keep the largest street-market courts intact during the small-lot
  // variety pass. Only registered unoccupied land can host a stall. Each
  // court must have a clear path to a public sidewalk, never through a shop.
  if(region)(function arcadeCourts(){
    const zone=districtById.commercial,chosen=[];
    const shapes=[
      ['nightmarket',20,13,2],['plaza',13,10,4],['market',16,10,5],
      ['market',12,8,8],['pocketpark',12,8,5],['tempmarket',11,7,9],['tempmarket',8,5,7]
    ];
    // This index lets us reject closed courtyards and the backs of houses
    // without a second search of the entire map during startup.
    function publicSide(x,y,w,h){
      for(const [u,v,dx,dy] of [[x,y+(h>>1),-1,0],[x+w-1,y+(h>>1),1,0],
        [x+(w>>1),y,0,-1],[x+(w>>1),y+h-1,0,1]]){
        for(let k=1;k<=10;k++){
          const i=u+k*dx,j=v+k*dy,t=j*COLS+i;
          if(j<1||i<1||!ground[j]||fillOcc[t]>=0||['V','#','W','~'].includes(ground[j][i]))break;
          if(sideMask[t])return [i+.5,j+.5];
          if(roadMask[t])return [i+.5-dx,j+.5-dy];
        }
      }
      return false;
    }
    for(const [kind,a,b,limit] of shapes){
      let used=0;
      for(let y=Math.max(2,zone.y0);y<zone.y1-b&&used<limit;y+=2){
        for(let x=zone.x0+1;x<zone.x1-b&&used<limit;x+=2){
          if(districtGrid[y*COLS+x]!==zone.index||!fillFree(x,y))continue;
          for(const [w,h] of (x+y)%4===0?[[a,b],[b,a]]:[[b,a],[a,b]]){
            const u=x+w-1,v=y+h-1;
            if(districtGrid[v*COLS+u]!==zone.index||!rectFillFree(x,y,u,v))continue;
            if(chosen.some(q=>Math.hypot(q.x-x-w*.5,q.y-y-h*.5)<(a>=12?39:27)))continue;
            const access=publicSide(x,y,w,h);
            if(!access)continue;
            const f=createFiller(kind,x,y,u,v,{district:zone.id,marketCourt:true});
            if(!f)continue;
            f.marketCourt=true;f.marketEntry=access;
            chosen.push({x:x+w*.5,y:y+h*.5});
            used++;break;
          }
        }
      }
    }
  })();


  /* 关键 kind 保底：灌装/桥下/铁路/堆场这些在按面积抽签时很容易抽不到，
     但它们决定「城市是不是真的在运转」，所以单独补一轮。 */
  (function ensureKeyKinds() {
    var WANT = [
      { kind: 'busterminal', min: 3, w: 10, h: 8, zones: ['industrial', 'commercial', 'waterfront'] },
      { kind: 'railsiding', min: 3, w: 10, h: 7, zones: ['industrial'] },
      { kind: 'containeryard', min: 4, w: 9, h: 7, zones: ['industrial', 'waterfront'] },
      { kind: 'compost', min: 3, w: 6, h: 5, zones: ['industrial'] },
      { kind: 'wastetransfer', min: 4, w: 6, h: 5, zones: ['industrial', 'waterfront'] },
      { kind: 'skate', min: 3, w: 8, h: 6, zones: ['civic', 'commercial', 'residential'] }
    ];
    WANT.forEach(function (w, wi) {
      var have = fillers.filter(function (f) { return f.kind === w.kind; }).length;
      if (have >= w.min) return;
      for (var y = 2; y < ROWS - w.h - 2 && have < w.min; y += 4) {
        for (var x = 2; x < COLS - w.w - 2 && have < w.min; x += 4) {
          var d = districtAt(x + 2, y + 2);
          if (!d || w.zones.indexOf(d.kind) < 0) continue;
          var x1 = x + w.w - 1, y1 = y + w.h - 1;
          if (!rectFillFree(x, y, x1, y1)) continue;
          if (createFiller(w.kind, x, y, x1, y1, { district: d.id })) have++;
        }
      }
    });
  })();

  /* 主铺装：4 遍由大到小，先铺整块空地，再用小块填缝 */
  (function packFillers() {
    var PASSES = [
      { step: 10, maxW: 20, maxH: 16, minArea: 80 },
      { step: 7, maxW: 14, maxH: 11, minArea: 30 },
      { step: 5, maxW: 10, maxH: 8, minArea: 12 },
      { step: 3, maxW: 6, maxH: 5, minArea: 4 }
    ];
    for (var p = 0; p < PASSES.length; p++) {
      var cfg = PASSES[p];
      for (var y = 2; y < ROWS - 3; y += cfg.step) {
        var ox = hashStr('pack' + p + '_' + y) % cfg.step;
        for (var x = 2 + ox; x < COLS - 3; x += cfg.step) {
          if (!fillFree(x, y)) continue;
          var r = growRect(x, y, cfg.maxW, cfg.maxH);
          var w = r[2] - r[0] + 1, h = r[3] - r[1] + 1;
          if (w * h < cfg.minArea) continue;
          var d = districtAt((r[0] + r[2]) >> 1, (r[1] + r[3]) >> 1);
          var dk = d ? d.kind : null, did = d ? d.id : null;
          if (!dk){
            /* 区界有洞（用户仍在调整 14 区 rect）：按 6/12/18 格半径找最近的区，
               找不到就按 downtown 兜底，别把这块陆地留成裸地。 */
            for (var rr = 6; rr <= 18 && !dk; rr += 6){
              for (var a = 0; a < 12 && !dk; a++){
                var nx = Math.round((r[0] + r[2]) / 2 + Math.cos(a / 12 * 6.283) * rr);
                var nz = Math.round((r[1] + r[3]) / 2 + Math.sin(a / 12 * 6.283) * rr);
                var nd = districtAt(nx, nz);
                if (nd){ dk = nd.kind; did = nd.id; }
              }
            }
            if (!dk){ dk = 'downtown'; did = 'unassigned'; }
          }
          var kind = pickFillKind(dk, w, h, mulberry32(hashStr('k' + r.join(','))));
          if (!kind) continue;
          createFiller(kind, r[0], r[1], r[2], r[3], { district: did });
        }
      }
    }
  })();

  /* 建筑退线：每栋楼除主入口那一面外，四周补 1–2 格宽的绿带/卸货区 */
  (function fillSetbacks() {
    buildings.forEach(function (b) {
      var d = districtAt((b.x0 + b.x1) >> 1, (b.y0 + b.y1) >> 1);
      var dk = b.district;
      var sideKind = 'setbackgarden';
      if (dk === 'industrial') sideKind = 'openstorage';
      else if (dk === 'waterfront') sideKind = 'loading';
      else if (dk === 'commercial') sideKind = 'cafe';
      else if (dk === 'downtown') sideKind = ((b.x0 + b.y0) % 3 === 0) ? 'cafe' : 'setbackgarden';
      var sides = [
        { x0: b.x0, y0: b.y0 - 2, x1: b.x1, y1: b.y0 - 1, dir: 'N' },
        { x0: b.x0, y0: b.y1 + 1, x1: b.x1, y1: b.y1 + 2, dir: 'S' },
        { x0: b.x0 - 2, y0: b.y0, x1: b.x0 - 1, y1: b.y1, dir: 'W' },
        { x0: b.x1 + 1, y0: b.y0, x1: b.x1 + 2, y1: b.y1, dir: 'E' }
      ];
      for (var s = 0; s < sides.length; s++) {
        var q = sides[s];
        if (b.entrance && q.dir === b.entrance.dir) continue;
        var w = q.x1 - q.x0 + 1, h = q.y1 - q.y0 + 1;
        if (Math.max(w, h) < 6 || Math.min(w, h) < 1) continue;
        if (!rectFillFree(q.x0, q.y0, q.x1, q.y1)) {
          q = { x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1 };
          if (!rectFillFree(q.x0, q.y0, q.x1, q.y1)) continue;
        }
        var kind = sideKind;
        if (kind === 'openstorage' && (w * h) < 20) kind = 'setbackgarden';
        if (kind === 'cafe' && (w * h) < 14) kind = 'setbackgarden';
        createFiller(kind, q.x0, q.y0, q.x1, q.y1, { district: d ? d.id : b.district });
      }
    });
  })();

  /* 收尾扫缝：主铺装按 9/7/5/3 步长扫描，仍会漏掉被 '#'、'='、'V' 围住的
     小口袋（新扩区的岛岸尤其多）。这一轮逐 2 格扫，能把 4 格以上的口袋
     都补成小广场/报刊亭，避免「20×20 窗口里一个功能物都没有」。 */
  (function sweepPockets() {
    for (var y = 2; y < ROWS - 3; y += 2) {
      for (var x = 2; x < COLS - 3; x += 2) {
        if (!fillFree(x, y)) continue;
        var r = growRect(x, y, 5, 4);
        var w = r[2] - r[0] + 1, h = r[3] - r[1] + 1;
        if (w * h < 4) continue;
        var d = districtAt((r[0] + r[2]) >> 1, (r[1] + r[3]) >> 1);
        var kind = pickFillKind(d ? d.kind : 'downtown', w, h, mulberry32(hashStr('sweep' + r.join(','))));
        if (!kind) kind = w * h >= 12 ? 'plaza' : 'newsstands';
        createFiller(kind, r[0], r[1], r[2], r[3], { district: d ? d.id : 'unassigned' });
      }
    }
  })();

  /* 20×20 窗口多样性：窗口内少于 3 类时，从窗口里最大的一块「抠」出
     一个 3×3 的小地块换一种功能（报刊亭/小咖啡座/雕塑），剩下的部分
     按原样补回去。
     为什么不是把整块一分为二：很多窗口里最大的填充物只有 6×5，或者
     骑在窗口边界上，对半切出来的新块落在窗外，窗口本身还是 ＜3 类。
     抠中心块则一定落在窗口内，而且剩余四块可以精确补回，不留缝。 */
  (function diversifyFillers() {
    function windowKinds(wx, wy) {
      var out = {}, n = 0;
      for (var y = wy; y < wy + 20; y++) for (var x = wx; x < wx + 20; x++) {
        var fi = fillOcc[y * COLS + x];
        if (fi < 0) continue;
        var k = fillers[fi].kind;
        if (!out[k]) { out[k] = 1; n++; }
      }
      out.__n = n;
      return out;
    }
    function windowOpen(wx, wy) {
      var n = 0;
      for (var y = wy; y < wy + 20; y++) for (var x = wx; x < wx + 20; x++) {
        if (isNew(x, y) && fillOpenChar(ground[y][x])) n++;
      }
      return n;
    }
    function paintCells(f, kind) {
      var def = FILL_KIND[kind], n = 0;
      for (var y = f.y0; y <= f.y1; y++) for (var x = f.x0; x <= f.x1; x++) {
        if (!isNew(x, y)) continue;
        var i = y * COLS + x;
        if (fillGuard[i]) continue;
        var ch = ground[y][x];
        if (!fillOpenChar(ch) && ch !== 'y') continue;
        if (def.char && ch !== def.char) ground[y][x] = def.char;
        fillOcc[i] = fillers.indexOf(f);
        n++;
      }
      return n;
    }
    function carve(f, cx0, cy0, cx1, cy1, kind) {
      if (f.over) return false;
      var fx0 = f.x0, fy0 = f.y0, fx1 = f.x1, fy1 = f.y1;
      var rem = [];
      if (cy0 > fy0) rem.push([fx0, fy0, fx1, cy0 - 1]);
      if (cy1 < fy1) rem.push([fx0, cy1 + 1, fx1, fy1]);
      if (cx0 > fx0) rem.push([fx0, cy0, cx0 - 1, cy1]);
      if (cx1 < fx1) rem.push([cx1 + 1, cy0, fx1, cy1]);
      var oldKind = f.kind, dist = f.district;
      for (var y = fy0; y <= fy1; y++) for (var x = fx0; x <= fx1; x++) fillOcc[y * COLS + x] = -1;
      f.x0 = cx0; f.y0 = cy0; f.x1 = cx1; f.y1 = cy1;
      f.w = cx1 - cx0 + 1; f.h = cy1 - cy0 + 1; f.area = f.w * f.h;
      f.kind = kind; f.label = FILL_KIND[kind].label;
      f.theme = FILL_KIND[kind].theme;
      f.seed = hashStr(f.id + '|' + kind + '|' + cx0 + ',' + cy0);
      f.rot = f.seed % 4;
      f.meta = fillMeta(kind, f.w, f.h, f.seed);
      f.painted = paintCells(f, kind);
      for (var r = 0; r < rem.length; r++) {
        var q = rem[r];
        if ((q[2] - q[0] + 1) * (q[3] - q[1] + 1) < 2) continue;
        createFiller(oldKind, q[0], q[1], q[2], q[3], { district: dist, reclaim: true });
      }
      return f.painted > 0;
    }
    var POOL = ['newsstands', 'bikeshare', 'art', 'cafe', 'courtyard', 'plaza'];
    for (var pass = 0; pass < 5; pass++) {
      for (var wy = 1; wy + 20 <= ROWS; wy += 20) for (var wx = 1; wx + 20 <= COLS; wx += 20) {
        var openN = windowOpen(wx, wy);
        if (openN < 80 || !windowHasBuildable(wx, wy)) continue;
        for (var attempt = 0; attempt < 3; attempt++) {
          var seen = windowKinds(wx, wy);
          if (seen.__n >= 3) break;
          var touched = {}, y2, x2;
          for (y2 = wy; y2 < wy + 20; y2++) for (x2 = wx; x2 < wx + 20; x2++) {
            var fi = fillOcc[y2 * COLS + x2];
            if (fi < 0 || fillers[fi].marketCourt || fillers[fi].quayApron || fillers[fi].under || lighthouseGarden(x2,y2)) continue;
            touched[fi] = (touched[fi] || 0) + 1;
          }
          var bestI = -1, bestOv = 0;
          for (var id in touched) if (touched[id] > bestOv) { bestOv = touched[id]; bestI = +id; }
          if (bestI < 0) break;
          var f = fillers[bestI];
          if (!f || f.over) break;
          var size = Math.min(f.w, f.h, openN < 150 ? 2 : 3);
          if (size < 2) break;
          var ix0 = Math.max(f.x0, wx + 1), ix1 = Math.min(f.x1, wx + 18);
          var iy0 = Math.max(f.y0, wy + 1), iy1 = Math.min(f.y1, wy + 18);
          if (ix1 - ix0 + 1 < size || iy1 - iy0 + 1 < size) {
            ix0 = f.x0; ix1 = f.x1; iy0 = f.y0; iy1 = f.y1;
          }
          if (ix1 - ix0 + 1 < size || iy1 - iy0 + 1 < size) break;
          var cx0 = Math.max(ix0, Math.min(ix1 - size + 1, Math.round((ix0 + ix1) / 2) - 1));
          var cy0 = Math.max(iy0, Math.min(iy1 - size + 1, Math.round((iy0 + iy1) / 2) - 1));
          var kind = null;
          for (var pi = 0; pi < POOL.length; pi++) {
            if (seen[POOL[pi]]) continue;
            kind = POOL[pi]; break;
          }
          if (!kind) break;
          if (carve(f, cx0, cy0, cx0 + size - 1, cy0 + size - 1, kind)) continue;
          /* 抠不动（块太薄/换层失败）：在窗口里找 2×2 空地直接补一件 */
          var placed = false;
          for (var sy = wy; sy <= wy + 17 && !placed; sy++){
            for (var sx = wx; sx <= wx + 17; sx++){
              if (!rectFillFree(sx, sy, sx + 1, sy + 1)) continue;
              var pd = districtAt(sx + 1, sy + 1);
              createFiller(kind, sx, sy, sx + 1, sy + 1, { district: pd ? pd.id : 'unassigned' });
              placed = true;
              break;
            }
          }
          if (!placed) break;
        }
      }
    }
  })();

  /* ---------- 空地指标：12 格内有没有功能物 ---------- */
  var vacancyCache = null;
  // 大型工地保留为完整的一宗地，多个工序共用围挡、塔吊与运料走廊。
  if(!region)for(var sz=worksite.y0;sz<=worksite.y1;sz++)for(var sx=worksite.x0;sx<=worksite.x1;sx++)
    fillGuard[sz*COLS+sx]=0;
  var project=createFiller('construction',worksite.x0,worksite.y0,worksite.x1,worksite.y1,{district:'industrial',westQuay:!!region});
  project.label=worksite.name;
  project.meta={project:worksite.id,floors:worksite.floors,crane:1,hoarding:true};
  worksite.filler=project.id;

  function computeVacancy() {
    var N = COLS * ROWS;
    var dist = new Uint8Array(N), queue = new Int32Array(N);
    dist.fill(255);
    var head = 0, tail = 0;
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      if (!isNew(x, y)) continue;
      var i = y * COLS + x, ch = ground[y][x];
      var isFeat = (ch === '#' || ch === 'w2' || ch === 'V' || fillOcc[i] !== -1);
      if (!isFeat) continue;
      dist[i] = 0; queue[tail++] = i;
    }
    var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (head < tail) {
      var i2 = queue[head++], d = dist[i2];
      if (d >= 12) continue;
      var cx = i2 % COLS, cy = (i2 / COLS) | 0;
      for (var k = 0; k < 8; k++) {
        var nx = cx + DIRS[k][0], ny = cy + DIRS[k][1];
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        var j = ny * COLS + nx;
        if (dist[j] !== 255) continue;
        dist[j] = d + 1; queue[tail++] = j;
      }
    }
    var open = 0, vacant = 0, isVac = new Uint8Array(N);
    for (var yy = 0; yy < ROWS; yy++) for (var xx = 0; xx < COLS; xx++) {
      if (!isNew(xx, yy)) continue;
      var ch2 = ground[yy][xx];
      if (!fillOpenChar(ch2)) continue;
      open++;
      if (dist[yy * COLS + xx] > 12) { vacant++; isVac[yy * COLS + xx] = 1; }
    }
    var maxRun = 0;
    for (var ry = 0; ry < ROWS; ry++) {
      var run = 0;
      for (var rx = 0; rx < COLS; rx++) {
        if (isVac[ry * COLS + rx]) { run++; if (run > maxRun) maxRun = run; }
        else run = 0;
      }
    }
    for (var rx2 = 0; rx2 < COLS; rx2++) {
      var run2 = 0;
      for (var ry2 = 0; ry2 < ROWS; ry2++) {
        if (isVac[ry2 * COLS + rx2]) { run2++; if (run2 > maxRun) maxRun = run2; }
        else run2 = 0;
      }
    }
    /* 街区 = 连续的可走空地；≥400 格且一个填充物都没有 → 记一笔 */
    var seen = new Uint8Array(N), blocksBad = 0, blocks = 0;
    for (var by = 0; by < ROWS; by++) for (var bx = 0; bx < COLS; bx++) {
      var bi = by * COLS + bx;
      if (seen[bi] || !isNew(bx, by) || !fillOpenChar(ground[by][bx])) continue;
      var q2 = [bi], area = 0, hasFill = 0;
      seen[bi] = 1;
      while (q2.length) {
        var ci = q2.pop(), cxx = ci % COLS, cyy = (ci / COLS) | 0;
        area++;
        if (fillOcc[ci] !== -1) hasFill = 1;
        var nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var ni = 0; ni < 4; ni++) {
          var nxx = cxx + nb[ni][0], nyy = cyy + nb[ni][1];
          if (nxx < 0 || nyy < 0 || nxx >= COLS || nyy >= ROWS) continue;
          var nj = nyy * COLS + nxx;
          if (seen[nj] || !isNew(nxx, nyy) || !fillOpenChar(ground[nyy][nxx])) continue;
          seen[nj] = 1; q2.push(nj);
        }
      }
      if (area >= 400) { blocks++; if (!hasFill) blocksBad++; }
    }
    /* 20×20 窗口多样性（只看可开发窗口：老城/建筑/道路占满的窗口不算） */
    var winTotal = 0, winBad = 0, winSkipped = 0;
    for (var wy2 = 1; wy2 + 20 <= ROWS; wy2 += 20) for (var wx2 = 1; wx2 + 20 <= COLS; wx2 += 20) {
      var openW = 0;
      for (var oy = wy2; oy < wy2 + 20; oy++) for (var ox2 = wx2; ox2 < wx2 + 20; ox2++) {
        if (isNew(ox2, oy) && fillOpenChar(ground[oy][ox2])) openW++;
      }
      /* 只统计「可开发窗口」：20×20 里连一块 2×2 空地都没有的（防波堤、
         1 格宽的海岸带）不算城市街区，计入 skipped。 */
      if (openW < 80 || !windowHasBuildable(wx2, wy2)) { winSkipped++; continue; }
      winTotal++;
      var ks = {}, kn = 0;
      for (var y2 = wy2; y2 < wy2 + 20; y2++) for (var x2 = wx2; x2 < wx2 + 20; x2++) {
        var fi2 = fillOcc[y2 * COLS + x2];
        if (fi2 < 0) continue;
        var kk = fillers[fi2].kind;
        if (!ks[kk]) { ks[kk] = 1; kn++; }
      }
      if (kn < 3) winBad++;
    }
    var painted = 0, byKind = {}, kinds = 0;
    fillers.forEach(function (f) {
      painted += f.painted;
      if (!byKind[f.kind]) { byKind[f.kind] = { count: 0, area: 0 }; kinds++; }
      byKind[f.kind].count++;
      byKind[f.kind].area += f.area;
    });
    var total = 0;
    for (var ty = 0; ty < ROWS; ty++) for (var tx = 0; tx < COLS; tx++) if (isNew(tx, ty)) total++;
    return {
      ratio: open ? vacant / open : 0,
      ratioNew: total ? vacant / total : 0,
      coverage: open ? painted / open : 0,
      vacant: vacant, open: open, total: total,
      maxEmptyRun: maxRun,
      blocksWithoutFeature: blocksBad, blocks: blocks,
      windows: { total: winTotal, bad: winBad, skipped: winSkipped },
      fillers: fillers.length, kinds: kinds, painted: painted,
      byKind: byKind
    };
  }
  function vacancy() { if (!vacancyCache) vacancyCache = computeVacancy(); return vacancyCache; }
  function fillAt(tx, ty) {
    tx = Math.floor(tx); ty = Math.floor(ty);
    if(tx<0&&worksite.contains(tx,ty))return project;
    if(ty<0&&tx>=0&&tx<COLS)return northQuay.get(ty*COLS+tx)||null;
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return null;
    var i = fillOcc[ty * COLS + tx];
    return i >= 0 ? fillers[i] : null;
  }
  function fillKinds() {
    var out = [];
    Object.keys(FILL_KIND).forEach(function (k) {
      var n = 0, a = 0;
      fillers.forEach(function (f) { if (f.kind === k) { n++; a += f.area; } });
      if (n) out.push({ kind: k, label: FILL_KIND[k].label, count: n, area: a });
    });
    return out;
  }

  /* ---------- 统计 / 索引 ---------- */
  var buildingCount = buildings.length;
  var tallBuildings = buildings.filter(function (b) { return b.floors.length >= 12; });
  var superTall = buildings.filter(function (b) { return b.floors.length >= 24; });
  var landmarkBuildings = buildings.filter(function (b) { return b.landmark; });
  var totalFloors = buildings.reduce(function (a, b) { return a + b.floors.length; }, 0);
  var enterableFloors = buildings.reduce(function (a, b) { return a + b.floors.filter(function (f) { return f.enterable !== false; }).length; }, 0);
  // 只恢复纯预留区的铺面。与轨床、实体或桥墩重叠的格子仍然禁止街面生成。
  railMargins.forEach(function(ch,i){
    var row=ground[Math.floor(i/COLS)],x=i%COLS;
    if(row[x]==='V'){
      row[x]=ch;
      fillGuard[i]=1; // 路肩可通行，不能盖报亭或摆放自行车架。
    }
  });
  railMargins.clear();
  // 按最终铺面统计开敞比例，在轨道退距外补齐可用的小地块。
  repairSparseWindows();

  // 保留原有地块编号。站轴对准共用出入口，不对准相隔十米的两座站台。
  if(region){
    const e=stations.find(s=>s.id==='market').entrance;
    const plot=(kind,x,z,x1,z1,northWalk=false)=>createFiller(kind,x,z,x1,z1,
      {district:'oldtown',northQuay:true,northWalk});
    plot('pocketpark',145,-8,173,-2);
    plot('pocketpark',186,-19,211,-7);
    plot('plaza',231,-18,249,-7);
    plot('setbackgarden',257,-14,275,-7);
    // 五米宽主步道与三米宽后巷在同一平面相接。靠站一段沿用现有地块与站前铺面。
    const axis=plot('plaza',e.x-2,-22,e.x+2,-1,true);
    plot('plaza',183,-4,e.x-3,-2,true);
    plot('plaza',e.x+3,-4,275,-2,true);
    if(axis){
      axis.stationEntry=e;
      for(let z=0;z<=e.y;z++)for(let x=e.x-1;x<=e.x+1;x++){
        if(!isNew(x,z)||!['c','z','y'].includes(ground[z][x]))continue;
        stationApproaches.add(z*COLS+x);
        const f=fillAt(x,z);
        if(f&&(f.kind==='courtyard'||f.kind==='plaza'))f.northWalk=true;
      }
    }
  }

  var byKind = {}, byDistrict = {}, byProgram = {}, byRoadClass = {};
  buildings.forEach(function (b) {
    byKind[b.kind] = (byKind[b.kind] || 0) + 1;
    byDistrict[b.district] = (byDistrict[b.district] || 0) + 1;
    b.floors.forEach(function (f) { byProgram[f.program] = (byProgram[f.program] || 0) + 1; });
  });
  roads.forEach(function (r) { if (!r.legacy) byRoadClass[r.class] = (byRoadClass[r.class] || 0) + 1; });
  var charCounts = {};
  for (var cy = 0; cy < ROWS; cy++) for (var cx = 0; cx < COLS; cx++) {
    var c = ground[cy][cx];
    if (!c) continue;
    charCounts[c] = (charCounts[c] || 0) + 1;
  }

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
  function groundRoads() { return roads.filter(function (r) { return !r.legacy && !r.elevated; }); }
  function distanceToRoad(tx, ty) {
    var best = { road: null, distance: 1e9, onRoad: false };
    groundRoads().forEach(function (r) {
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
  function windowHasBuildable(wx, wy){
    for (var y = wy; y <= wy + 18; y++) for (var x = wx; x <= wx + 18; x++) {
      if (fillFree(x, y) && fillFree(x + 1, y) && fillFree(x, y + 1) && fillFree(x + 1, y + 1)) return true;
    }
    return false;
  }

  /* 最后的兜底：仍不足 3 类的窗口，逐格找一个 2×2 空地补一件。
     斜向海岸/公园边角用栅格扫描很容易整块漏掉，逐格找最可靠。 */
  function repairSparseWindows(){
    var POOL = ['newsstands', 'bikeshare', 'art', 'cafe'];
    for (var wy = 1; wy + 20 <= ROWS; wy += 20) {
      for (var wx = 1; wx + 20 <= COLS; wx += 20) {
        var open = 0, kinds = {}, kn = 0;
        for (var y = wy; y < wy + 20; y++) for (var x = wx; x < wx + 20; x++) {
          if (fillOpenChar(ground[y][x]) && isNew(x, y)) open++;
          var fi = fillOcc[y * COLS + x];
          if (fi >= 0 && fillers[fi] && !kinds[fillers[fi].kind]) { kinds[fillers[fi].kind] = 1; kn++; }
        }
        if (open < 80 || kn >= 3) continue;
        var missing=POOL.filter(function(k){return !kinds[k];});
        for (var sy = wy; sy <= wy + 18 && kn<3; sy++) {
          for (var sx = wx; sx <= wx + 18 && kn<3; sx++) {
            if (!rectFillFree(sx, sy, sx + 1, sy + 1)) continue;
            var d = districtAt(sx, sy);
            if (!d) continue;
            createFiller(missing.shift(), sx, sy, sx + 1, sy + 1, { district:d.id });
            kn++;
          }
        }
      }
    }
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
    statsCache = {
      cols: COLS, rows: ROWS, tile: TILE, floorHeight: FLOOR_H, widthPx: COLS * TILE, heightPx: ROWS * TILE,
      legacy: { w: LEGACY.w, h: LEGACY.h, x0: LEGACY.x0, y0: LEGACY.y0, x1: LEGACY.x1, y1: LEGACY.y1 },
      newArea: COLS * ROWS - LEGACY.w * LEGACY.h, worldArea: COLS * ROWS, legacyArea: LEGACY.w * LEGACY.h,
      areaRatio: Number(((COLS * ROWS) / (LEGACY.w * LEGACY.h)).toFixed(2)),
      stations:stations.length, lines:railways.length, transfers:stations.filter(function(st){return st.lines.length>1;}).length,
      railLength:Math.round(railways.reduce(function(n,l){return n+l.drawEnd;},0)), islands:landforms.length-1, bridges:bridges.length, landTiles:districts.reduce(function(n,d){return n+d.area;},0),
      districts: districts.length, buildings: buildingCount, infill: infill.length, totalBuildings: allBuildings.length, fringeBuildings:fringe.lots.length, complexes:allBuildings.filter(function(b){return b.complex;}).length, vacantLots: vacantLots.length, fillers: fillers.length, fillKinds: Object.keys(FILL_KIND).length, towers: tallBuildings.length, towers24: superTall.length,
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

  // 地块和楼型仍用建城时的规划分区，避免重排地籍、任务建筑和道路。
  // 路网定型后才按道路中心线生成地面辖区；地图、追击和地名共用此网格。
  function alignDistrictsToStreets(){
    const paths=new Map(roads.map(r=>[r.id,r.points]));
    // 对单调路段逐行（或逐列）采样。道路两端以相同横坐标或纵坐标延至海岸。
    function trace(axis,...segments){
      const cross=axis==='x'?'z':'x';
      const points=segments.flatMap(s=>typeof s==='string'?paths.get(s):s);
      if(points[0][axis]>points.at(-1)[axis])points.reverse();
      const low=axis==='x'?fringe.left:fringe.top;
      const high=axis==='x'?COLS:ROWS;
      const values=new Float32Array(high-low);
      let i=1;
      for(let k=low;k<high;k++){
        const at=k+.5;
        while(i<points.length-1&&points[i][axis]<at)i++;
        const a=points[i-1],b=points[i],span=b[axis]-a[axis];
        const t=span>0?clamp((at-a[axis])/span,0,1):0;
        values[k-low]=a[cross]+(b[cross]-a[cross])*t;
      }
      return k=>values[k-low];
    }
    const middle=trace('z','market-square','st-west-ns'); // 中街，沿北段绕广场
    const banyan=trace('x','st-north-ew');
    const central=trace('x','art-central');
    const southBay=trace('x','art-south-ew');
    const river=trace('z','art-river');
    const portRoad=trace('z','st-i6');
    // 东埠大道南端转南港大道，接环湖东路南段。取两条路在交点以南更靠东的一条。
    const portTurn=paths.get('art-port').filter(p=>p.x>=east(330)).reverse();
    const wharf=trace('z','art-core-ns',portTurn);
    const lake=trace('z','st-m6');
    const sailAvenue=trace('x','bridge-sail','sail-main');
    const theatre=trace('x','sail-05');
    const villageRoad=trace('z','cape-04'),stationRoad=trace('z','cape-12');
    function mainland(x,z){
      if(x+.5>=Math.max(wharf(z),lake(z)))return quay;
      if(x+.5>=river(z))return z+.5<central(x)?core:park;
      if(z+.5>=southBay(x))return x+.5<portRoad(z)?port:homes;
      if(x+.5<middle(z))return z+.5<banyan(x)?old:west;
      return z+.5<central(x)?shops:homes;
    }
    function territory(x,z,land){
      if(land===1)return mainland(x,z);
      if(land===2)return z+.5<sailAvenue(x)?sailN:z+.5<theatre(x)?sailC:sailS;
      if(land===3)return x+.5<villageRoad(z)?village:x+.5<stationRoad(z)?cape:strand;
      return cats;
    }
    const labels={
      oldtown:[70,44],'residential-west':[108,298],commercial:[334,139],downtown:[663,151],
      'residential-mid':[363,444],'civic-park':[663,421],industrial:[174,595],waterfront:[959,292],
      'sail-north':[1270,130],'sail-city':[1315,349],'sail-quay':[1243,546],
      'cape-village':[337,816],'cape-park':[697,766],'cape-strand':[981,803]
    };
    for(const d of districts){
      const point=labels[d.id];
      if(point){
        [d.labelX,d.labelY]=point;
        d.label={x:d.labelX,y:d.labelY};
      }
      Object.assign(d,{area:0,x0:COLS,x1:-1,y0:ROWS,y1:-1});
    }
    fringeDistrict=mainland;
    for(let z=fringe.top;z<ROWS;z++)for(let x=fringe.left;x<COLS;x++){
      let id;
      if(x<0||z<0){
        if(fringe.cell(x,z)==='~')continue;
        id=mainland(x,z);
      }else{
        const k=z*COLS+x;
        if(!districtGrid[k])continue;
        const land=landGrid[k];
        if(land)id=territory(x,z,land);
        else if(bridgeGrid[k]){
          const bridge=bridges[bridgeGrid[k]-1];
          const first=bridge.along(x+.5,z+.5)<bridge.length/2;
          const end=bridge.point(first?0:bridge.length,0);
          const a=Math.floor(end.x),b=Math.floor(end.z);
          id=territory(a,b,landGrid[b*COLS+a]);
        }else id=districtGrid[k]; // 独立栈桥
        districtGrid[k]=id;
      }
      const d=districts[id-1];
      d.area++;
      d.x0=Math.min(d.x0,x);d.x1=Math.max(d.x1,x);
      d.y0=Math.min(d.y0,z);d.y1=Math.max(d.y1,z);
    }
  }
  if(region)alignDistrictsToStreets();

  const stationIndex=stationSites(catalog,region,railById,stationById,railStops);
  var CITY3D = {
    stationIndex,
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
    catalog, buildingAt: buildingAt, districtAt: districtAt, getBuilding: getBuilding, entrancesNear: entrancesNear,
    roadAt: roadAt, distanceToRoad: distanceToRoad,
    paintGround: paintGround, stats: stats, minimapData: minimapData,
    _ground: ground, _entranceList: entranceList, _failures: failures, _publicBuildingCount: buildingCount
  };
  return CITY3D;
}
if(typeof module!=='undefined')module.exports=createCityPlan;
