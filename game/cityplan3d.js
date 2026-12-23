/* =========================================================
   cityplan3d.js — 潮湾市唯一数据源 CITY3D。主城、白帆岛、清岬岛与猫岛。
   旧城 x=0..98, y=0..93 完整保留；新城只填 x>=99 || y>=94。
   1 格 = 1 世界单位；模拟层 40px/格。
   classic script：IIFE + window.CITY3D；node require 同样可用。
   ========================================================= */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (root) root.CITY3D = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const region=typeof TIDE_SITE==='undefined'?null:TIDE_SITE;
  const east=region?region.x:u=>u, south=region?region.z:v=>v;
  const oldX=region?region.unX:east, oldZ=region?region.unZ:south;
  const shift=0;
  var COLS = region?region.columns:768, ROWS = region?region.rows:576, TILE = 40, FLOOR_H = 3.2;
  var LEGACY = { w: 99, h: 94, x0: 0, y0: 0, x1: 98, y1: 93 };
  var BOUNDS = { x0: 0, y0: 0, x1: COLS - 1, y1: ROWS - 1, w: COLS, h: ROWS };
  // Projected city uses the western berth. Keep the unprojected survey for legacy tooling.
  var worksite=region?region.yard:{id:'south-quay',name:'南港二期工地',x0:90,y0:395+shift,x1:123,y1:430+shift,shift,
    origin:[0,0],yaw:0,world:(x,z)=>[x,z],local:(x,z)=>[x,z],
    gate:{x:107,z:394+shift},pedestrian:{x:112,z:394+shift},floors:5,storey:3.2,
    tower:{x:98,z:407.8+shift},frame:{x0:92,z0:411+shift,x1:105,z1:427+shift},
    contains:function(x,z,pad){pad=pad||0;return x>=90-pad && x<124+pad && z>=395+shift-pad && z<431+shift+pad;},
    access:function(x,z){return x>=103.5 && x<=110.5 && z>=379+shift && z<395+shift;}};
  var WORLD_SEED = 0x5a17c17;

  function hashStr(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = (rng() * (i + 1)) | 0;
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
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

  /* =========================================================
     非网格层级路网
     高速 highway / 快速路 expressway / 主干 arterial /
     普通街 street / 支路 local / 匝道 ramp
     每条路是完整折线 points:[{x,z}]，x0..y1 为兼容 bbox。
     ========================================================= */
  var roads = [];
  var roadSeq = 0;
  var intersections = [];

  /* 直线保留完整街墙，仅在拐点切出相切的圆顺曲线。
     与全线插值不同，两端的直道不会被相邻弯道带歪。 */
  function roundedStreet(ctrl, closed, radius) {
    var n=ctrl.length, out=[];
    for(var i=0;i<n;i++) {
      var b=ctrl[i];
      if(!closed && (i===0 || i===n-1)) { out.push(b); continue; }
      var a=ctrl[(i+n-1)%n],c=ctrl[(i+1)%n];
      var l=Math.hypot(b.x-a.x,b.y-a.y), h=Math.hypot(c.x-b.x,c.y-b.y);
      if(l<0.01 || h<0.01) continue;
      var ax=(a.x-b.x)/l,ay=(a.y-b.y)/l,cx=(c.x-b.x)/h,cy=(c.y-b.y)/h;
      var angle=Math.acos(clamp(-ax*cx-ay*cy,-1,1));
      if(angle<0.008) {out.push(b);continue;}
      var trim=Math.min(l*0.49,h*0.49,Math.max(4,radius*Math.tan(angle/2)));
      var steps=Math.max(4,Math.ceil(angle/.042),Math.ceil(trim*1.3));
      for(var k=0;k<=steps;k++){
        var t=k/steps,u=1-t;
        out.push({x:b.x+trim*(u*u*ax+t*t*cx),y:b.y+trim*(u*u*ay+t*t*cy)});
      }
    }
    if(closed) out.push({x:out[0].x,y:out[0].y});
    return out;
  }
  function pathLength(pts) {
    var L = 0;
    for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return L;
  }
  function dist2Seg(px, py, ax, ay, bx, by) {
    var vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay;
    var c1 = vx * wx + vy * wy;
    if (c1 <= 0) return (px - ax) * (px - ax) + (py - ay) * (py - ay);
    var c2 = vx * vx + vy * vy;
    if (c2 <= c1) return (px - bx) * (px - bx) + (py - by) * (py - by);
    var t = c1 / c2;
    var qx = ax + t * vx, qy = ay + t * vy;
    return (px - qx) * (px - qx) + (py - qy) * (py - qy);
  }
  function distToPath(px, py, pts, closed) {
    var best = 1e12;
    for (var i = 1; i < pts.length; i++) {
      var d = dist2Seg(px, py, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }
  function segCross(a, b, c, d) {
    var rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
    var den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-9) return null;
    var qpx = c.x - a.x, qpy = c.y - a.y;
    var t = (qpx * sy - qpy * sx) / den;
    var u = (qpx * ry - qpy * rx) / den;
    if (t < -0.001 || t > 1.001 || u < -0.001 || u > 1.001) return null;
    return { x: a.x + t * rx, y: a.y + t * ry };
  }
  function crossPoints(a, b) {
    var out = [];
    for (var i = 1; i < a.length; i++) for (var j = 1; j < b.length; j++) {
      var p = segCross(a[i - 1], a[i], b[j - 1], b[j]);
      if (p) {
        var dup = out.some(function (q) { return Math.hypot(q.x - p.x, q.y - p.y) < 3; });
        if (!dup) out.push(p);
      }
    }
    return out;
  }
  function kindForClass(cls) {
    if (cls === 'highway') return 'highway';
    if (cls === 'expressway' || cls === 'arterial') return 'avenue';
    return 'street';
  }
  function addPath(o) {
    var ctrl = o.points.map(function (p) { return { x: p.x, y: p.y }; });
    var pts = (o.smooth === false) ? ctrl.slice() : roundedStreet(ctrl, !!o.closed, o.class==='arterial'?70:o.class==='street'?35:15);
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    pts.forEach(function (p) { if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x; if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y; });
    var bbox = o.bbox || { x0: Math.floor(minX), y0: Math.floor(minY), x1: Math.ceil(maxX), y1: Math.ceil(maxY) };
    var w = o.width || 3;
    var cls = o.class || 'street';
    var r = {
      id: o.id || ('rd-' + (++roadSeq)),
      name: o.name || '',
      kind: kindForClass(cls),
      class: cls,
      axis: (bbox.x1 - bbox.x0) >= (bbox.y1 - bbox.y0) ? 'x' : 'y',
      dir: (bbox.x1 - bbox.x0) >= (bbox.y1 - bbox.y0) ? 'EW' : 'NS',
      x0: bbox.x0, y0: bbox.y0, x1: bbox.x1, y1: bbox.y1,
      width: w,
      laneWidth: w >= 7 ? 3.5 : (w >= 5 ? 2.5 : (w >= 3 ? 3 : 2)),
      sidewalkWidth: 1,
      points: pts.map(function (p) { return { x: p.x, z: p.y }; }),
      _pts: pts,
      closed: !!o.closed,
      span: !!o.span,
      main: !!o.main,
      connector: !!o.connector,
      seam: !!o.seam,
      legacyEdge: o.legacyEdge || null,
      elevated: !!o.elevated,
      deckY: o.deckY || 0,
      legacy: false,
      extension: false,
      length: pathLength(pts),
      curvature: 1,
      district: o.district || null
    };
    r.curvature = r.length / Math.max(1e-6, Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].y - pts[0].y));
    roads.push(r);
    return r;
  }

  /* ---------- 旧城道路记录（只记录，不绘制） ---------- */
  var legacyV = [1, 38, 57, 76, 95], legacyH = [1, 22, 39, 56, 73, 90];
  legacyH.forEach(function (y, i) {
    addPath({ id: 'legacy-h' + i, name: '旧城横街 ' + (i + 1), class: 'street', width: 3, smooth: false, points: [{ x: 0, y: y + 1.5 }, { x: 99, y: y + 1.5 }], bbox: { x0: 1, y0: y, x1: 97, y1: y + 2 } });
    roads[roads.length - 1].legacy = true;
  });
  legacyV.forEach(function (x, i) {
    addPath({ id: 'legacy-v' + i, name: '旧城纵街 ' + (i + 1), class: 'street', width: 3, smooth: false, points: [{ x: x + 1.5, y: 0 }, { x: x + 1.5, y: 94 }], bbox: { x0: x, y0: 1, x1: x + 2, y1: 92 } });
    roads[roads.length - 1].legacy = true;
  });

  /* 用圆顺后的实测中线收口。先沿末段回找被越过的街道，再试探前方的小缺口。
     忽略平行路和真正的尽端路，联接的两条弯道不再靠近似的控制点碰运气。 */
  function fitStreetEnd(r,first,network){
    var pts=r.points,n=pts.length,i=first?0:n-1,step=first?1:-1;
    if(n<2 || r.closed || r.legacy || r.crossing || r.span || first && r.seam)return;
    var tip=pts[i],q=pts[i+step],len=Math.hypot(tip.x-q.x,tip.z-q.z);
    if(!len || tip.x===0 || tip.z===0)return;
    var reach=Math.min(5.6,(r.length||30)*.28),best=null;
    var leads=[{a:tip,b:{x:tip.x+(tip.x-q.x)*reach/len,z:tip.z+(tip.z-q.z)*reach/len},skip:0,dist:0}];
    for(var k=i,dist=0;k+step>=0 && k+step<n && dist<reach;k+=step){
      var a=pts[k],b=pts[k+step];
      leads.push({a:a,b:b,skip:Math.abs(k-i),dist:dist});
      dist+=Math.hypot(a.x-b.x,a.z-b.z);
    }
    for(var other of network){
      if(other===r || other.legacy || other.elevated)continue;
      var v=other.points;
      if(!other.closed && (Math.hypot(v[0].x-tip.x,v[0].z-tip.z)<.04 ||
         Math.hypot(v[v.length-1].x-tip.x,v[v.length-1].z-tip.z)<.04))return;
      for(var j=1;j<v.length;j++){
        var a=v[j-1],b=v[j];
        if(dist2Seg(tip.x,tip.z,a.x,a.z,b.x,b.z)>reach*reach)continue;
        var ax=b.x-a.x,az=b.z-a.z,L=Math.hypot(ax,az);
        for(var seg of leads){
          var dx=seg.b.x-seg.a.x,dz=seg.b.z-seg.a.z;
          var det=dx*az-dz*ax;
          if(!L || Math.abs(det)<.47*L*Math.hypot(dx,dz) || !det)continue;
          var rx=a.x-seg.a.x,rz=a.z-seg.a.z;
          var t=(rx*az-rz*ax)/det,u=(rx*dz-rz*dx)/det;
          if(t< -1e-6||t>1.000001||u< -1e-6||u>1.000001)continue;
          var d=seg.dist+t*Math.hypot(dx,dz);
          if(d>reach || best && d>=best.dist)continue;
          var hit={x:a.x+ax*u,z:a.z+az*u};
          if(!other.closed && (Math.hypot(hit.x-v[0].x,hit.z-v[0].z)<1 ||
             Math.hypot(hit.x-v[v.length-1].x,hit.z-v[v.length-1].z)<1))continue;
          best={point:hit,dist:d,skip:seg.skip,road:other.id,tx:ax/L,tz:az/L};
        }
      }
    }
    if(!best)return;
    // 不移动法定跨海接点，移去纵街在横街另一侧多出的全部采样。
    var count=best.skip+1,h=best.point;
    var next=pts[i+count*step];
    if(next && Math.hypot(next.x-h.x,next.z-h.z)<.025)count++;
    if(count>=n)return;
    pts.splice(first?0:n-count,count,h);
    if(!r.mouths)r.mouths=[];
    r.mouths[first?0:1]={road:best.road,tx:best.tx,tz:best.tz};
  }

  /* 旧城的模拟坐标固定不动。西北海角使用负坐标，在原地图外侧增加一圈
     真实可走的街巷和防波堤。外部轮廓与主城相接，不会另画矩形底板。 */
  var fringe=(function(){
    var edge=region?roundBank([[0,south(202)],[-22,377],[-33,330],[-39,282],
      [-42,230],[-49,179],[-56,147],[-63,97],[-62,42],[-56,4],[-45,-24],
      [-26,-43],[8,-54],[56,-53],[92,-58],[139,-56],[184,-50],
      [229,-51],[269,-44],[314,-29],[352,-24],[396,-28],[435,-22],[482,-14],
      [539,-9],[east(270),0]],false):roundBank([[0,202],[-7,189],[-10,167],[-15,150],[-14,129],[-23,111],
      [-27,93],[-28,71],[-34,53],[-34,32],[-28,11],[-18,-4],[-3,-15],[17,-22],
      [35,-23],[54,-22],[77,-26],[99,-23],[117,-16],[142,-17],[167,-12],[197,-16],
      [219,-12],[239,-12],[255,-6],[270,0]],false);
    landforms[0].outline=(region?edge.slice(1,-1):edge).concat(landforms[0].points.slice(1));
    var ring=edge.concat([[0,0]]),ox=region?128:48,oz=region?64:36;
    var W=Math.ceil(east(270))+ox+2,H=Math.ceil(south(202))+oz+2;
    var grid=Array.from({length:H},function(){return new Array(W).fill('~');});
    const yardRows=new Map();
    if(region)for(let z=worksite.y0-10;z<worksite.y1+11;z++){
      const row=new Array(ox).fill('~');
      for(let x=-ox;x<0;x++)if(inside(x+.5,z+.5,region.westBank))
        row[x+ox]=worksite.contains(x,z)?'g':'y';
      yardRows.set(z,row);
    }
    function cell(x,z){
      if(z>=worksite.y0-10&&x<0)return yardRows.get(Math.floor(z))?.[Math.floor(x)+ox]||'~';
      x=Math.floor(x)+ox; z=Math.floor(z)+oz;
      return x<0||z<0||x>=W||z>=H?'~':grid[z][x];
    }
    function inside(x,z,contour=ring){
      var hit=false;
      for(var i=0,j=contour.length-1;i<contour.length;j=i++) {
        var p=contour[i],q=contour[j];
        if((p[1]>z)!==(q[1]>z) && x<(q[0]-p[0])*(z-p[1])/(q[1]-p[1])+p[0]) hit=!hit;
      }
      return hit;
    }
    for(var z=-oz;z<H-oz;z++)for(var x=-ox;x<W-ox;x++){
      if((x<0 || z<0) && inside(x+.5,z+.5))grid[z+oz][x+ox]='y';
    }
    var lanes=[],lots=[];
    function lane(name,xy,w) {
      var pts=roundedStreet(xy.map(function(p){return {x:p[0],y:p[1]};}),false,40);
      var path=pts.map(function(p){return {x:p.x,z:p.y};});
      var r={id:'quay-'+lanes.length,name:name,points:path,width:w,class:w>3?'street':'local',
        sidewalk:w>3 ? .92 : .51,verge:0,lanes:w>3?2:1,lamps:w>3?18:0,district:'oldtown'};
      if(lanes.length)fitStreetEnd(r,true,[lanes[0]]);
      lanes.push(r);
      for(var i=1;i<path.length;i++){
        var a=path[i-1],b=path[i];
        for(var y=Math.floor(Math.min(a.z,b.z))-3;y<=Math.max(a.z,b.z)+3;y++)
          for(var x=Math.floor(Math.min(a.x,b.x))-3;x<=Math.max(a.x,b.x)+3;x++) {
            if(cell(x,y)!=='y') continue;
            if(dist2Seg(x+.5,y+.5,a.x,a.z,b.x,b.z)<w*w*.25)grid[y+oz][x+ox]='=';
          }
      }
    }
    if(region){
      // The seaward lane connects 港城大道 and 北堤街. Tee the streets
      // into the actual curved centreline so the outer and inner grids
      // have no hanging tips and keep the old station forecourt clear.
      lane('海角路',[[0,south(176.5)],[-15,south(176.5)],[-21,303],[-23,251],
        [-23,197],[-28,146],[-31,104],[-31,53],[-30,17],[-26,-6],[-8,-21],
        [18,-26],[51,-26],[98,-30],[145,-26],[213,-26],[260,-24],
        [306,-14],[361,-10],[397,-11],[east(205),-10],[east(205),0]],4.6);
      function shoreAt(c,along){
        const vertices=lanes[0].points;
        let closest=-Infinity;
        for(let i=1;i<vertices.length;i++){
          const a=vertices[i-1],b=vertices[i],first=along?a.x:a.z,last=along?b.x:b.z;
          if(last===first||c<Math.min(first,last)||c>Math.max(first,last))continue;
          const v=along?a.z:a.x,w=along?b.z:b.x;
          const hit=v+(w-v)*(c-first)/(last-first);
          if(hit<0)closest=Math.max(closest,hit);
        }
        if(!Number.isFinite(closest))throw Error('Missing waterfront connection '+c);
        return closest;
      }
      for(const row of [2.5,23.5,40.5,57.5,74.5,91.5,Math.floor(south(120.5))+.5,south(141)]){
        lane('堤西横街',[[shoreAt(row,false),row],[0,row]],row>110?3.85:2.8);
      }
      for(const col of [2.5,39.5,58.5,77.5,96.5,east(140)]){
        lane('堤北街',[[col,shoreAt(col,true)],[col,0]],col>150?3.85:2.8);
      }
      // Their original cadastral IDs and storeys survive changes in the
      // shoreline. The parcel fitter, not a second procedural pass, places
      // the 43 houses. Until then the waterfront contains no built cells.
      TIDE_DEEDS.fringe.forEach(([x,z,w,d,dir],n)=>{
        const levels=1+hashStr('quay'+n)%3;
        lots.push({id:'north-quay-'+n,x0:x,y0:z,x1:x+w-1,y1:z+d-1,w,d,dir,
          kind:'house',district:'oldtown',floorCount:levels,height:levels*FLOOR_H,infill:true});
      });
      return {edge,ring,cell,setCell,lots,roads:lanes,left:-ox,top:-oz};
    }
    lane('海角路',[[0,176.5],[-4,176.5],[-5,143],[-10,121],[-17,101],[-17,69],[-22,50],[-21,24],
      [-13,7],[4,-7],[28,-11],[60,-10],[89,-14],[116,-7],[153,-7],[186,-7],[205,-7],[205,0]],3.8);
    [[2.5,-10],[23.5,-21],[40.5,-22],[57.5,-20],[74.5,-17],[91.5,-17],[120.5,-10],[141,-5]].forEach(function(v){
      lane('堤西横街',[[v[1],v[0]],[0,v[0]]],2.7);
    });
    [[2.5,-6],[39.5,-11],[58.5,-10],[77.5,-13],[96.5,-12],[150.5,-7]].forEach(function(v){
      lane('堤北街',[[v[0],v[1]],[v[0],0]],2.7);
    });
    function lot(x,z,w,d,dir){
      for(var j=z-1;j<=z+d;j++)for(var i=x-1;i<=x+w;i++)if(cell(i,j)!=='y') return;
      // 临水侧退让连续的步道和栏杆。
      for(var j=z-3;j<=z+d+2;j++)for(var i=x-3;i<=x+w+2;i++)
        if((i<0||j<0)&&cell(i,j)==='~')return;
      if(x<0 && x+w>-17 && z<40 && z+d>24)return; // 海角站西广场
      var n=lots.length,levels=1+hashStr('quay'+n)%3;
      lots.push({id:'north-quay-'+n,x0:x,y0:z,x1:x+w-1,y1:z+d-1,w:w,d:d,dir:dir,
        kind:'house',district:'oldtown',floorCount:levels,height:levels*FLOOR_H,infill:true});
      for(var j=z;j<z+d;j++)for(var i=x;i<x+w;i++)grid[j+oz][i+ox]='#';
    }
    for(var y=5;y<125;y++) {
      lot(-9,y,7,4,'E');lot(-15,y,5,5,'W');lot(-29,y,4,5,'E');
    }
    for(var x=6;x<215;x++) {
      lot(x,-7,5,5,'S');lot(x,-18,4,4,'S');
    }
    function setCell(x,z,c){
      if(cell(x,z)==='~')return;
      if(z>=worksite.y0-10&&x<0)yardRows.get(Math.floor(z))[Math.floor(x)+ox]=c;
      else grid[Math.floor(z)+oz][Math.floor(x)+ox]=c;
    }
    return {edge:edge,ring:ring,cell:cell,setCell:setCell,lots:lots,roads:lanes,left:-ox,top:-oz};
  })();

  /* 街道从交叉口到交叉口记录。旧城街巷顺着原路口展开，新城主次干道围合
     较大的街坊。岛上的道路独立布设，跨水只走下面声明的三条桥。 */
  // 直街模拟器按砖格中心取车道。普通路中线也使用同一半格，避免两侧的
  // 街端彼此对齐、却在投影后与真正的直街中心相差半米。
  var roadSpansX = [[149,151],[391,395]], roadSpansY = [[119,121],[248,252]];
  function bandCenters(bands){
    return new Set(bands.map(function(b){return (b[0]+b[1]+1)/2;}));
  }
  var spanX=bandCenters(roadSpansX),spanZ=bandCenters(roadSpansY);
  function streetX(u){var x=east(u);return spanX.has(u)?Math.floor(x)+.5:x;}
  function streetZ(v){var z=south(v);return spanZ.has(v)?Math.floor(z)+.5:z;}
  function street(id, name, cls, xy, opt) {
    opt = opt || {};
    if(region&&!opt.world)xy=xy.map(function(p){return [streetX(p[0]),streetZ(p[1])];});
    var width = opt.width || ({ expressway:7, arterial:5, street:3, local:2, ramp:3 })[cls];
    // 旧城接缝及独立测设的桥、机场道路仍各自保留原断面。
    if(region&&!opt.world&&!opt.crossing&&!opt.seam)
      width=Math.max(width,cls==='arterial'?7:cls==='street'?4.5:cls==='local'?3.1:width);
    var r = addPath({
      id:id, name:name, class:cls, width:width, main:cls==='arterial' || cls==='expressway',
      seam:!!opt.seam, legacyEdge:opt.seam, closed:!!opt.closed, smooth:xy.length>2 && opt.smooth!==false,
      points:xy.map(function(p){ return {x:p[0],y:p[1]}; })
    });
    r.sidewalk = opt.sidewalk == null ? (cls==='local' ? 0.68 : cls==='street' ? 0.91 : 1.24) : opt.sidewalk;
    r.verge = opt.verge == null ? (cls==='arterial' ? 0.48 : 0) : opt.verge;
    r.lanes = width>=6 ? 4 : width>=3 ? 2 : 1;
    r.laneWidth=width/r.lanes;
    return r;
  }
  function boulevard(start,curves){
    // Form the lake boulevards from projected Bezier controls, so the
    // change of block spacing cannot introduce a bend part-way along an arc.
    if(region)return projected(start,curves,.8).map(p=>[oldX(p.x),oldZ(p.z)]);
    return alignment(start,curves,.8).map(function(p){return [p.x,p.z];});
  }
  function streets(list) {
    list.forEach(function(l){
      if(region&&TIDE_INTERCHANGE.replaced.has(l[0]))return;
      street(l[0],l[1],l[2],l[3],l[4]);
    });
  }

  /* 保留模拟用的直街，实际范围止于码头、滨湖路等节点。 */
  var roadSpanInfo = {x:[], y:[]};
  function span(id, name, axis, band, start, end) {
    var mid = (band[0]+band[1]+1)/2, vertical = axis==='y', width = band[1]-band[0]+1;
    var arterial=width===5;
    if(region){
      // 保留奇数格宽，gridLaneCenter 的两条车道仍以同一个格心为轴。
      width=arterial?7:5;
      mid=(vertical?streetX:streetZ)(mid);
      start=(vertical?streetZ:streetX)(start);
      end=(vertical?streetZ:streetX)(end);
      band[0]=mid-width/2;band[1]=band[0]+width-1;
    }
    var box = vertical ? { x0:band[0],x1:band[1],y0:Math.floor(start),y1:Math.floor(end) }
                       : { x0:Math.floor(start),x1:Math.floor(end),y0:band[0],y1:band[1] };
    var r = addPath({id:id, name:name, class:arterial?'arterial':'street', main:true, width:width, span:true,
      smooth:false, bbox:box, points:vertical ? [{x:mid,y:start},{x:mid,y:end}] : [{x:start,y:mid},{x:end,y:mid}] });
    r.verge=0.35; r.sidewalk=1; r.lanes=2; r.laneWidth=width/2;
    var key = vertical?'x':'y';
    roadSpanInfo[key].push(Object.assign({ axis:axis, spanAxis:key, center:mid-0.5, roadId:id },box));
  }
  span('st-west-ns','中街','y',roadSpansX[0],61,327);
  // 骑楼站西侧留站前广场，老街从站房外绕行，南侧回到中街。
  street('market-square','中街北段','street',region?
    boulevard([140,0],[[140,12,140,25,140,36],[140,50,150.5,48,150.5,61]]):
    [[150.5,0],[141,4],[140,38],[150.5,61]],{smooth:!region});
  span('art-core-ns','东埠大道','y',roadSpansX[1],27,250.5);
  span('st-north-ew','榕树街','x',roadSpansY[0],0,437);
  span('art-south-ew','南湾大道','x',roadSpansY[1],34,431);

  /* 东门外保留旧街的路口节奏。到中街以后合并为大街坊，避免在新城大道
     前出现三角地、重复横街或没有出口的半截车道。 */
  [
    [2.5, [[124,2.5],[140,2.5]]],
    [23.5,[[117,23.5],[130,21.5],[140.5,22]]],
    [40.5,[[117,40.5],[131,39.5],[141,41]]],
    [57.5,[[117,57.5],[134,59],[150.5,64],[158,63],[163,55],[167,51]]],
    [74.5,[[117,74.5],[134,76],[150.5,77],[181,77]]],
    [91.5,[[117,91.5],[134,94],[150.5,95],[181,95],[203,97],[224.5,99]]]
  ].forEach(function(l,i){
    street('seam-h-'+legacyH[i],['北门横街','茶楼街','钟楼街','绸缎街','油坊街','南门街'][i],'street',
      [[99,l[0]]].concat(l[1]),{seam:'east'});
  });
  [
    [[2.5,94],[2.5,137],[4,157],[10,176.5]],
    [[39.5,94],[39.5,120.5],[41,140],[41,152],[41,176.5]],
    [[58.5,94],[58.5,105]],
    [[77.5,94],[77.5,105]],
    [[96.5,94],[96.5,117],[95,139],[102,158],[107,176.5],[114,194],[117,226],[113,250.5]]
  ].forEach(function(p,i){
    street('seam-v-'+legacyV[i],['城西路','石梯街','街市路','粮仓街','关前路'][i],'street',p,{seam:'south'});
  });

  streets([
    ['art-central','港城大道','arterial',[[0,176.5],[151,176.5],[265,176.5],[393.5,176.5],[437,176.5],[468,174.5]],{width:7}],
    ['art-river','新城大街','arterial',[[205,9],[211,28],[220,44],[224.5,53],[224.5,70],[224.5,133],[224.5,210],[242,250.5],[246,277],[247,314]],{width:7}],
    ['art-mid','海湾中路','arterial',[[181,77],[224.5,76],[312,76],[353,75],[393.5,77],[420,81],[453,91]]],
    ['art-cbd','会展大道','arterial',[[321,22],[315,39],[312,54],[312,144],[314,177],[314,190]],{width:7}],
    ['art-north','北环大道','arterial',[[167,24.5],[181,27],[211,28],[243,34],[280,41],[316,41],[347,34],[386,27],[402,27],[419,37],[423,63],[420,109],[420,173],[417,227],[416,252],[414,275],[402,290],[380,296],[366,296]]],
    ['art-west','环市街','street',[[181,2.5],[181,77],[182,95],[187,120.5],[188,141],[185,158],[185,210]]],
    ['art-port','南港大道','arterial',[[49,273],[66,282.5],[150,282.5],[240,282.5],[332,282.5],[367,277],[393.5,250.5]]],
    ['st-w1','果栏路','street',[[4,157],[17,157],[23,165],[23,184],[27,198],[43,216],[62,224],[86,221]]],
    ['st-w2','西关正街','street',[[0,141],[26,141],[60,143],[87,142],[116,138],[150.5,140],[188,141],[224.5,144]]],
    ['st-w3','青石路','street',[[27,198],[41,190],[59,190],[87,194],[113,194],[150.5,192]]],
    ['st-w4','林荫街','street',[[41,176.5],[41,190],[43,216],[47,235],[47,250.5]]],
    ['st-w5','丝厂街','street',[[82,176.5],[87,194],[86,221],[90,250.5]]],
    ['st-w6','沙梨大街','street',[[130,3],[130,39.5],[134,93],[130,120.5],[124,138],[124,158],[125,193]]],
    ['st-w7','东坊大街','street',[[116,2.5],[117,23.5],[117,74.5],[117,91.5],[113,120.5]]],
    ['st-w8','戏院路','street',[[168,2.5],[167,24.5],[167,51],[165,95],[166,120.5],[170,140],[171,158],[171,176.5]]],
    ['st-w9','书院路','street',[[102,158],[128,159],[150.5,157],[171,158],[185,158],[224.5,158]]],
    ['st-w10','街市南路','street',[[59,120.5],[60,143],[57,161],[59,190],[63,214],[60,250.5]]],
    ['st-w11','粮仓南街','street',[[78,120.5],[78,151],[82,176.5]]],
    ['loc-w1','燕子巷','local',[[96.5,105],[114,105],[132,107]]],
    ['loc-w2','花市巷','local',[[39.5,105],[58.5,105],[77.5,105],[96.5,105]]],
    ['loc-w3','木匠里','local',[[41,152],[58,152],[78,152]]],
    // Clock Street and Silk Street now meet at the theatre. Broad shop
    // blocks between the ring, the market and Bay Avenue replace strips
    // shallower than an entire shop. Leave the tram hall and square clear.
    ['st-market-n','站北街','street',[[168,2.5],[181,2.5],[194,2.5],[205,9]]],
    ['st-market-e','钟楼东街','street',[[167,51],[181,51],[197,51],[222.5,49]]],
    ['loc-w5','月台巷','local',[[197,76.5],[198,96.5],[199,120.5]]],
    ['loc-w6','牌坊后街','local',[[197,76.5],[197,51],[197,27.5]]],
    ['loc-w8','瓦巷','local',[[61,202],[86,204],[115,204]]],
    ['loc-w9','井栏巷','local',[[89,239],[114,238],[129,240]]],
    ['loc-w10','南市巷','local',[[133,140],[133,158],[135,176.5]]],
    ['loc-w11','鱼行街','local',[[199,120.5],[199,142],[199,158],[201,176.5],[205,210]]],

    /* 新城。环北岸的街坊有轻微转角，中心商务区以会展大道为轴，
       道路在广场、车站与公园边缘收束，支路不贯穿整片城区。 */
    ['st-n1','北岸路','street',[[286,19],[310,23],[353,19],[380,15],[394,16],[411,32]]],
    ['north-approach','北堤大道','street',[[205,9],[230,9],[253,13],[274,19],[286,19]]],
    ['quay-north','北堤街','street',[[205,0],[205,9]]],
    // 西湾大道接高架落地点，两端均以直线正交横街，避开原先贴着榕树街的长斜口。
    ['west-approach','西湾大道','arterial',[[13.5,120.5],[13.5,141]],{width:7}],
    ['st-n2','新港路','street',[[222.5,49],[254,49],[284,53],[312,54],[353,53],[393.5,51],[422,55]]],
    ['st-n3','纱厂路','street',[[224.5,99],[281,99],[312,98]]],
    ['st-n4','会展西街','street',[[251,36],[251,49],[251,147],[253,176.5]]],
    ['st-n5','金穗街','street',[[286,10],[286,28],[281,53],[281,120.5]],{width:4.5}],
    ['st-n6','文化路','street',[[353,19],[353,75],[353,121],[367,144],[369,176.5]]],
    ['st-n7','金融街','street',[[224.5,144],[312,144],[367,144],[394,144],[420,142]]],
    ['st-n8','艺术街','street',[[312,98],[353,98],[393.5,101],[421,101]]],
    ['st-n9','光华路','street',[[281,120.5],[281,144],[282,160],[282,176.5]]],
    ['st-n10','帆船路','street',[[378,15],[374,51],[374,101],[374,121]]],
    ['loc-n1','画廊巷','local',[[264,50],[264,76]]],
    ['loc-n2','文创街','local',[[224.5,62],[251,62]]],
    ['loc-n3','棉行里','local',[[296,53],[296,75]]],
    ['loc-n4','云台街','local',[[313,87],[335,87],[335,98]]],
    ['loc-n5','剧院巷','local',[[339,120.5],[339,144]]],
    ['loc-n6','市府西街','local',[[339,144],[339,176.5]]],
    ['loc-n7','新城南街','local',[[282,160],[312,160],[339,160]]],
    ['loc-n8','西堤巷','local',[[237,99],[237,120.5]]],
    /* 榕荫里。用两条横向生活街和几段错开的支路，把穿行车流留在外围。 */
    ['st-m1','榕荫路','street',boulevard([86,221],[
      [127,208,146,210,185,210],[226,210,251,216,277,201],
      [303,186,348,187,380,197],[396,202,409,204,418,205]
    ]),{smooth:false}],
    ['st-m2','桂园街','street',[[113,232],[150.5,231],[179,235],[205,235],[237,230],[267,230],[294,235]]],
    ['st-m3','老站路','street',[[113,250.5],[113,265],[150.5,264],[182,267],[210,258],[210,250.5]]],
    ['st-m4','学校路','street',[[185,210],[183,224],[179,235],[180,250.5]]],
    ['st-m5','环湖西路','street',boulevard([282,176.5],[
      [282,194,294,201,294,222],[294,243,285,244,286,264],[287,283,285,296,278,315]
    ]),{smooth:false}],
    ['st-m6','环湖东路','street',boulevard([369,176.5],[
      [369,191,385,198,385,220],[385,242,349,259,357,278],[360,285.125,362,292,366,296]
    ]),{smooth:false,width:4.5}],
    ['st-m7','博物馆街','street',[[306,250.5],[314,266],[315,282.5],[308,301],[283,301]]],
    ['st-m8','荔枝路','street',[[265,207],[267,230],[269,250.5],[266,272],[266,300],[270,310],[278,315]]],
    ['loc-m1','藤萝里','local',[[205,210],[205,235]]],
    ['loc-m2','球场巷','local',[[150.5,222],[169,222],[169,234]]],
    ['loc-m3','新苑路','local',[[129,212],[129,231],[129,250.5]]],
    ['loc-m4','白栎里','local',[[210,258],[225,270],[225,282.5]]],
    ['loc-m5','天文台路','local',[[350,250.5],[346,258],[323,258],[314,266]]],
    ['loc-m6','榕树里','local',[[195,235],[195,250.5]]],
    ['loc-m7','风荷巷','local',[[237,230],[248,230],[249,212]]],

    /* 南港仓储组团。码头支路抵达三个独立泊位，东埠街道顺着岸线错开。 */
    ['st-i1','一号码头路','street',[[47,250.5],[49,273],[26,301],[23,333],[64,341],[64,361]]],
    ['st-i2','二号码头路','street',[[90,250.5],[99,282],[106,309],[107,338],[107,region?364:379]]],
    ['st-i3','三号码头路','street',[[150.5,327],[149,347],[149,367]]],
    ['st-i4','海关路','arterial',[[76,330],[95,330],[111,327],[150.5,327],[182,327],[209,327],[239,316],[253,312],[270,310]],{width:7}],
    ['st-i9','一号仓街','street',[[64,347],[81,347],[91,330]]],
    ['st-i10','装卸路','street',[[69,282.5],[70,301],[73,316],[76,330]]],
    ['st-i5','南站货运路','street',[[70,301],[106,301],[149,301],[184,300],[216,304],[244,300],[283,301]]],
    ['st-i6','南港路','arterial',[[170.5,250.5],[170.5,283],[171.5,302],[182,327]],{width:7}],
    ['st-i7','西港路','street',[[34,250.5],[36,270],[31,283],[19,296],[17,309],[25,310]]],
    ['st-i8','船坞路','street',[[229,282.5],[224,303],[220,323]]],
    ['loc-i1','转运巷','local',[[73,316],[107,316]]],
    ['loc-i2','冷库路','local',[[126,282.5],[126,302],[128,327]]],
    ['loc-i3','油库巷','local',[[203,282.5],[203,301],[202,327]]],
    // 白帆大桥两侧预留直线段。水产街及锚地路都在桥面起坡前通过。
    ['st-p1','船厂大街','street',[[411,32],[433,26],[450,28],[470,42],[475,67],[453,91],[440,109],[437,116],[437,126],[434,146],[446,157],[464,160],[468,165],[468,184],[456,212],[434,226],[431,239],[431,261],[433,278],[429,297],[426,316],[422,335]]],
    ['st-p2','堤岸路','street',[[422,55],[450,57],[476,67],[492,67]]],
    ['st-p3','灯塔街','street',[[421,101],[441,101],[462,102]]],
    ['st-p4','水产街','street',[[393.5,161],[419,160],[439,162],[455,165],[472,165],[480,183],[490,189],[486,204],[473,211],[456,212]]],
    ['st-p5','渡轮路','street',[[393.5,228],[417,227],[434,226]]],
    ['st-p6','东站路','street',[[414,273],[433,275],[451,281],[465,291],[487,291]]],
    ['st-p7','灯船街','street',[[431,250.5],[448,263],[451,281],[450,315],[441,331],[422,337],[402,326],[392,295]]],
    ['loc-p1','海味巷','local',[[419,142],[436,142]]],
    ['loc-p2','海员街','local',[[419,108],[432,109],[441,113],[447,120],[446,128],[435,134]]],
    ['loc-p3','晨澜路','local',[[448,28],[447,53],[451,78],[453,91]]],
    ['loc-p4','打铁街','local',[[402,290],[410,303],[427,304],[450,306]]],
    ['loc-p6','海堤横街','street',[[405,250.5],[405,271],[402,290]]],
    ['loc-p5','港务巷','local',[[419,195],[440,195],[463,195],[488,195]]],

    /* 白帆岛：北侧湖岸住宅，南侧会展、帆船坞，东面保留人工港池。 */
    ['sail-loop','白帆环岛路','arterial',[[596,161],[582,134],[589,115],[613,95],[641,83],[675,83],[703,99],[706,129],[697,163],[702,201],[698,236],[686,259],[661,280],[656,318],[638,338],[608,328],[597,307],[606,276],[610,247],[588,222],[575,200]],{closed:true}],
    ['sail-main','扬帆大道','arterial',[[596,161],[629,157],[661,156],[698,163],[725,176],[739,180]]],
    ['sail-boulevard','潮汐大街','arterial',[[678,82],[686,116],[681,153],[660,179],[644,211],[644,249],[634,285],[608,328]]],
    ['sail-01','北岸街','street',[[600,106],[596,88],[612,76],[637,70],[666,75],[686,65],[706,63],[719,84],[704,106]]],
    ['sail-02','岛西路','street',[[588,141],[604,139],[615,132],[623,113],[621,91]]],
    ['sail-03','梅林路','street',[[590,115],[607,115],[623,113],[646,97],[671,96],[705,116]]],
    ['sail-04','白鹭大街','street',[[575,200],[607,188],[645,182],[668,177],[698,182],[730,194],[739,180]]],
    ['sail-05','剧场街','street',[[588,222],[614,218],[642,217.5],[694,217.5],[727,229]],{width:4.5}],
    ['sail-06','游艇街','street',[[610,247],[644,249],[669,252],[692,251]]],
    ['sail-07','观澜路','street',[[615,132],[621,158],[613,187],[614,218],[626,245],[626,265],[605,276]]],
    ['sail-08','帆影街','street',[[660,156],[644,185],[635,205],[635,222],[636,244]]],
    ['sail-09','帆厂路','street',region?[[605,276],[634,285],[642.5,283],[661,280]]:[[605,276],[634,285],[661,280],[684,271],[709,264],[722,258]]],
    ['sail-10','码头街','street',[[581,327],[608,328],[633,312],[656,318],[665,324]]],
    ['sail-11','锚地路','street',[[588,141],[582.5,153],[582.5,170],[575,183],[575,200]]],
    ['sail-12','水手街','street',[[589,304],[599,300],[624,303],[658,295]]],
    ['sail-13','桥东街','street',[[705,129],[716,132],[719,150],[724,176],[725,191.2]]],
    ['sail-14','山茶街','street',[[655,73],[657,83],[658,96]]],
    ['sail-15','海洋路','street',region?[[626,265],[638,264],[644,269],[663,261],[669,252]]:[[620,277],[638,277],[661,280]]],
    ['sail-16','船协路','street',[[668,177],[671,212],[669,252]]],
    ['sail-l1','白屋巷','local',[[609,99],[607,115],[601,139]]],
    // 顺风巷在大桥以南横穿环路，避开下层桥面。
    ['sail-l2','顺风巷','local',[[575,180],[595,180],[615,176]]],
    ['sail-l3','棕榈巷','local',[[611,203],[634,205],[645,208]]],
    ['sail-l4','灯饰巷','local',[[614,219],[602,201],[606,188]]],
    ['sail-l5','风铃巷','local',[[636,157],[636,145],[663,145],[683,139]]],
    ['sail-l6','海角巷','local',region?[[633,312],[633,300],[634,285]]:[[633,312],[634,285],[649,291],[656,317]]],
    ['sail-l7','船排巷','local',[[608,328],[612,346],[636,338]]],

    /* 清岬岛：北段与东段环海公路分别在青岬大桥及双岛大桥的接地平段相交，
       西边渔村小路沿港转折，中部绿地少穿路，东侧旅馆临湾。 */
    ['cape-main','青岬大道','arterial',[[120,476],[157,459],[193,444],[213,439],[229,439],[243,439],[272,451],[315,448],[370,430],[411,428],[452,440],[469,432],[485,455]]],
    ['cape-coast','环海公路','street',[[120,476],[118,461],[148,447],[172,433],[201,424],[212,425],[224,430.5],[231,431.5],[251,423],[278,438],[311,436],[340,424],[365,401],[390,397],[419,408],[450,409],[479,408],[497,421],[491,438],[491,455],[509,465],[506,480],[481,477],[456,482],[439,486],[411,487],[383,482],[363,490],[329,502],[289,502],[256,497],[232,509],[208,523],[192,514],[180,497],[155,492],[136,506],[122,496]],{closed:true}],
    ['cape-01','渔人街','street',[[119,465],[141,474],[160,477],[196,468],[230,468],[257,474],[291,477],[310,471],[316,448]],{width:4.25}],
    ['cape-02','青砖街','street',[[172,433],[170,455],[181,471],[180,497]]],
    ['cape-03','盐仓街','street',[[209,426],[209,453],[212,474],[211,502],[208,523]]],
    ['cape-04','村口街','street',[[270,499],[275,477],[272,450],[265,431]]],
    ['cape-05','码头巷','street',[[148,447],[141,474],[144,496],[139,517]]],
    ['cape-06','港湾街','street',[[180,497],[210,492],[229,498],[242,503]]],
    ['cape-07','芦苇街','street',[[287,438],[290,476],[289,502]]],
    ['cape-08','湿地路','street',[[306,471],[308,486],[322,491],[324,502]]],
    ['cape-09','花园路','street',[[410,407],[411,428],[403,454],[410.5,473],[411,487]]],
    // 望潮路在双岛大桥南侧穿过已升高的接线，避开东岬路的低路堤。
    ['cape-10','望潮路','street',[[378,453],[405,455],[431,462],[472,464],
      ...(region?[[477,464.5],[493.5,456]]:[[497,468],[505,469]])]],
    ['cape-11','东湾街','street',[[450,409],[452,440]]],
    ['cape-12','站前路','street',[[383,482],[378,452],[370,430],[365,401]]],
    ['cape-east','东岬路','street',[[452,440],[462,453],[475,470],[481,477]],{width:4.25}],
    ['cape-13','白塔路','street',[[476,421],[486,425],[494,428]]],
    ['cape-l1','贝壳巷','local',[[157,459],[160,477],[155,492]]],
    ['cape-l2','鱼市巷','local',[[194,444],[195,468],[195,496],[192,514]]],
    ['cape-l4','船钉巷','local',[[180,483],[201,481],[215,480],[222,468]]],
    ['cape-l5','渡口路','local',[[242,471],[242,503],[227,526]]],
    ['cape-l6','礁石巷','local',[[432,409],[432,442],[431,462]]],
    ['cape-l7','海风巷','local',[[469,432],[476,421],[479,408]]],
    ['cape-l8','风车巷','local',[[431,462],[431,477],[435,486]]]
  ]);

  // 西环旧线腾出的街坊从青石路接入，巷口在匝道下方通往港城大道。
  if(region)street('loc-banyan','榕荫巷','local',
    [[216.5,384.5],[251.5,384.5],[251.5,south(176.5)]],{world:true,width:3.1});
  /* 跨海下层接地面街道，主线和铁路独立分层。
     桥头留出平坡，角色与车辆共用同一纵断面。 */
  var ordinaryCount=roads.length;
  if(region)region.access(street,alignment);
  if(region){
    function joinAt(id,z){
      const pts=roads.find(r=>r.id===id).points;
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i];
        if(a.z<=z&&b.z>z)return [a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z),z];
      }
      throw Error('Missing approach '+id);
    }
    const freight=street('west-yard','西港施工便道','local',
      [...worksite.approach,joinAt('st-i1',worksite.approach.at(-1)[1])],{world:true,width:3.1});
    for(let i=1;i<freight.points.length;i++){
      const a=freight.points[i-1],b=freight.points[i];
      for(let z=worksite.y0;z<=worksite.gate.z+2;z++)for(let x=-62;x<0;x++)
        if(dist2Seg(x+.5,z+.5,a.x,a.z,b.x,b.z)<2.56)fringe.setCell(x,z,'=');
    }
    street('plant-way','白帆电厂路','street',[joinAt('sail-13',region.plant.approach[1]),region.plant.approach,region.plant.gate],
      {world:true,width:4.5});
  }
  var bridges = [];
  function crossing(id, name, type, a, b, width, approach, run, lift, color) {
    if(region){a=region.project(a);b=region.project(b);}
    var road = street(id,name,'arterial',[a,b],{width:width,sidewalk:2.95,verge:0,world:true,crossing:true});
    var L = road.length, dx = (b[0]-a[0])/L, dz = (b[1]-a[1])/L;
    var bridge = {
      id:id, name:name, type:type, color:color, x:a[0], z:a[1], dx:dx, dz:dz, length:L,
      roadWidth:width, half:width*0.5+road.sidewalk, start:approach[0], end:L-approach[1],
      from:landAt(a[0],a[1]).id, to:landAt(b[0],b[1]).id, lift:lift,
      along:function(x,z){ return (x-a[0])*dx+(z-a[1])*dz; },
      across:function(x,z){ return (z-a[1])*dx-(x-a[0])*dz; },
      point:function(s,off){ off=off||0; return {x:a[0]+s*dx-off*dz,z:a[1]+s*dz+off*dx}; },
      height:function(s) {
        return 0.041+lift*easeGrade(Math.min(s-this.start,this.end-s)/run);
      }
    };
    road.crossing = true;
    bridges.push(bridge);
    var pad=Math.ceil(bridge.half+2);
    for (var z=road.y0-pad;z<=road.y1+pad;z++) for (var x=road.x0-pad;x<=road.x1+pad;x++){
      var s=bridge.along(x+0.5,z+0.5), off=Math.abs(bridge.across(x+0.5,z+0.5));
      if(s<0 || s>L || off>bridge.half+1.25) continue;
      var k=maskIndex(x,z);
      reserved[k]=1;
      if (off>bridge.half-0.28) {
        if (bridge.height(s)>0.24) railGrid[k]=1;
        continue;
      }
      bridgeGrid[k]=bridges.length;
      if(!districtGrid[k]) districtGrid[k]=districtGrid[indexAt(s<L/2?a[0]:b[0],s<L/2?a[1]:b[1])];
    }
  }
  crossing('bridge-sail','白帆大桥','stayed',[468,174.5],[596,161],7,[28,29],35,2.85,'#69e0ee');
  crossing('bridge-cape','青岬大桥','arch',[182,327],[229,439],5,[15,19],39,2.7,'#ff9463');
  crossing('bridge-strait','双岛大桥','viaduct',[485,455],[608,328],5,[24,24],59,3.9,'#a5baff');
  roads.forEach(function(r){
    if(r.legacy||r.closed||r.span||r.crossing)return;
    for(var first of [true,false]){
      if(!first && r.id==='west-approach' || first && r.id==='st-i4')continue;
      fitStreetEnd(r,first,roads);
    }
  });
  /* 两条街在主路两侧改名时，不能把两个相同的端点误作已经接上圆角后的主路。
     一起投影到实际路面内的中线。丁字口也在横街插入同一个点，否则车流把
     端点和曲线分别取整到厘米后，仍可能在路口前几毫米掉头。 */
  if(region)(function joinStreetEnds(){
    var streets=roads.slice(0,ordinaryCount),groups=new Map(),fixed=new Set();
    function key(p){return p.x+','+p.z;}
    for(var r of roads)if(r.crossing)for(var p of r.points)fixed.add(key(p));
    for(var r of streets){
      if(r.legacy||r.closed||r.span)continue;
      for(var k=0;k<2;k++){
        var p=r.points[k?r.points.length-1:0],id=key(p);
        if(!k&&r.seam || !p.x || !p.z || fixed.has(id))continue;
        if(k&&r.id==='west-approach'||!k&&r.id==='st-i4')continue;
        if(!groups.has(id))groups.set(id,[]);
        groups.get(id).push({r:r,k:k,p:p});
      }
    }
    for(var ends of groups.values()){
      var e=ends[0],p=e.p,m=e.r.mouths&&e.r.mouths[e.k],best=null;
      if(ends.length===1&&!m)continue;
      for(var road of roads){
        if(road.legacy||road.elevated||road.crossing||road.span)continue;
        if(m&&m.road!==road.id || ends.some(function(t){return t.r===road;}))continue;
        var reach=m ? .04 : road.width/2+1;
        if(p.x<road.x0-reach||p.x>road.x1+reach||p.z<road.y0-reach||p.z>road.y1+reach)continue;
        var pts=road.points;
        for(var i=1;i<pts.length;i++){
          var a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,ll=dx*dx+dz*dz;
          if(ll<1e-8)continue;
          var u=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/ll,0,1);
          if(!road.closed&&(i===1&&u===0||i===pts.length-1&&u===1))continue;
          var x=a.x+u*dx,z=a.z+u*dz,d2=(p.x-x)**2+(p.z-z)**2;
          if(d2>reach*reach||best&&best.d2<=d2)continue;
          var len=Math.sqrt(ll);
          best={road:road,i:i,p:u*len<.025?a:(1-u)*len<.025?b:{x:x,z:z},tx:dx/len,tz:dz/len,d2:d2};
        }
      }
      if(!best)continue;
      var v=best.road.points,h=best.p;
      // 不改动机场独立测设的线形。其车流已经保留全精度坐标。
      if(h!==v[best.i-1]&&h!==v[best.i]&&streets.includes(best.road))v.splice(best.i,0,h);
      for(var end of ends){
        var side=end.r,k=end.k;
        side.points[k?side.points.length-1:0]={x:h.x,z:h.z};
        if(!side.mouths)side.mouths=[];
        side.mouths[k]={road:best.road.id,tx:best.tx,tz:best.tz};
      }
    }
  })();
  roads.forEach(function(r){
    if(!r.mouths&&r.points.length===r._pts.length)return;
    r._pts=r.points.map(function(p){return {x:p.x,y:p.z};});
    r.length=pathLength(r._pts);
    var xs=r.points.map(function(p){return p.x;}),zs=r.points.map(function(p){return p.z;});
    r.x0=Math.floor(Math.min.apply(null,xs));r.x1=Math.ceil(Math.max.apply(null,xs));
    r.y0=Math.floor(Math.min.apply(null,zs));r.y1=Math.ceil(Math.max.apply(null,zs));
    var a=r.points[0],b=r.points[r.points.length-1];
    if(!r.closed)r.curvature=r.length/Math.max(1e-6,Math.hypot(b.x-a.x,b.z-a.z));
  });
  function bridgeHeightAt(x,z) {
    var b=bridgeAt(x,z);
    if (!b) return null;
    var walk=Math.abs(b.across(x,z))>b.roadWidth*0.5;
    return b.height(b.along(x,z))+(walk?0.105:0);
  }

  /* 高架使用独立线位。每个三次曲线段共享切线，按实际弧长做竖曲线。
     匝道从外侧车道分出，保留渐变段。平面图、桥墩和车流共用这些采样点。 */
  var highways=[], interchanges=[];
  function projected(start,curves,spacing){
    if(!region)return alignment(start,curves,spacing);
    return alignment(region.project(start),curves.map(c=>c.map((u,i)=>i%2?south(u):east(u))),spacing);
  }
  function alignment(start, curves, spacing) {
    var pts=[{x:start[0],z:start[1]}];
    curves.forEach(function(c){
      var a=pts[pts.length-1], bx=c[0],bz=c[1],cx=c[2],cz=c[3],dx=c[4],dz=c[5];
      var n=Math.max(5,Math.ceil((Math.hypot(bx-a.x,bz-a.z)+Math.hypot(cx-bx,cz-bz)+Math.hypot(dx-cx,dz-cz))/(spacing||1.25)));
      for(var i=1;i<=n;i++) {
        var t=i/n, u=1-t;
        pts.push({x:u*u*u*a.x+3*u*u*t*bx+3*u*t*t*cx+t*t*t*dx,
                  z:u*u*u*a.z+3*u*u*t*bz+3*u*t*t*cz+t*t*t*dz});
      }
    });
    return pts;
  }
  // 按实际里程对弯道做对称加权，避免不同采样密度在拼接处产生折角。
  // 两端镜像延伸，固定坡脚和并道点，坡高和桥墩随后按新里程计算。
  function roundBends(pts,radius){
    if(!region)return pts;
    const last=pts.length-1,s=[0];
    for(let i=1;i<=last;i++)s.push(s[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));
    return pts.map((p,i)=>{
      if(!i||i===last)return p;
      let x=0,z=0,sum=0;
      for(const sign of [-1,1]){
        for(let j=i;j>=-last&&j<=2*last;j+=sign){
          const k=j<0?-j:j>last?2*last-j:j;
          const edge=j<0?0:j>last?last:null;
          const d=edge===null?s[k]:2*s[edge]-s[k];
          const t=(d-s[i])/radius;
          if(Math.abs(t)>=1)break;
          const span=k===0?2*s[1]:k===last?2*(s[last]-s[last-1]):s[k+1]-s[k-1];
          const w=(1-t*t)**3*span*(j===i ? .5 : 1);
          const q=pts[k];
          x+=w*(edge===null?q.x:2*pts[edge].x-q.x);
          z+=w*(edge===null?q.z:2*pts[edge].z-q.z);
          sum+=w;
        }
      }
      return {x:x/sum,z:z/sum};
    });
  }
  function easeGrade(t,blend) {
    /* 竖曲线首尾默认各占 18%，中间匀坡。 */
    t=clamp(t,0,1);
    var a=blend||.18;
    return (t<a?t*t/(2*a):t>1-a?1-a-(1-t)*(1-t)/(2*a):t-a/2)/(1-a);
  }
  function elevated(id,name,pts,fromY,toY,opt) {
    opt=opt||{};
    var ramp=!!opt.links, w=opt.width || (ramp?3.25:8.6), L=0;
    pts.forEach(function(p,i) {
      if(i) L+=Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z);
      p.s=L;
    });
    var h={id:id,name:name,class:ramp?'ramp':'highway',kind:ramp?'ramp':'deck',deckY:Math.max(fromY,toY),
      length:L,width:w,oneWay:ramp&&!opt.twoWay,links:opt.links||null,points:pts,piers:[]};
    var first=opt.lead||0,last=L-(opt.tail||0);
    pts.forEach(function(p){
      var k=easeGrade((p.s-first)/(last-first));
      p.y=fromY+(toY-fromY)*k;
      p.w=w;
    });
    highways.push(h);
    if(!ramp) {
      var r=addPath({id:id,name:name,class:'highway',width:w,elevated:true,deckY:h.deckY,main:true,smooth:false,
        points:pts.map(function(p){return {x:p.x,y:p.z};})});
      r.highway=true;
      r.points=pts;
    }
    return h;
  }
  var lower=4.65, upper=8.95, grade=0.052;
  /* 西入口转弯后沿港城大道直穿西环、东埠两座立交，东端与白帆大桥相切。 */
  var crossDeck=elevated('hw-cross','港城高架',projected([13.5,141],[
    [13.5,165.85,54,176.5,102,176.5],
    [169,176.5,236,176.5,303,176.5],
    [345,176.5,399,176.5,445,176.5],
    [454,176.5,459,175.44921875,468,174.5]
  ]),lower,lower);
  crossDeck.points.forEach(function(p){p.y=grade+(lower-grade)*easeGrade(p.s/86);});
  /* 北侧引入后沿东岸转弯，绕过镜湖。与南港段同向同高衔接。 */
  var eastLine=roundBends(projected([233,9],[
    [289,9,393.5,51.5,393.5,109],
    [393.5,151,393.5,192,393.5,229],
    [393.5,263,367,282.5,333,282.5]
  ]),24);
  var eastDeck=elevated('hw-east','东岸高架',eastLine,upper,upper);
  var arcStart=eastLine.find(function(p){return p.z>=south(229);}).s;
  // 金穗街两侧先在低层平坡分合流，再抬升至东埠立交上层。
  var climbStart=region?200:111;
  eastLine.forEach(function(p){
    p.y=lower+(upper-lower)*(easeGrade((p.s-climbStart)/73)-easeGrade((p.s-arcStart)/(eastDeck.length-arcStart)));
  });
  var southDeck=elevated('hw-south','南港高架',projected([333,282.5],[
    [255,282.5,176,282.5,111,282.5]
  ]),lower,lower);
  var westPort=elevated('ramp-port','西港接线',projected([111,282.5],[
    [74,282.5,42,284,42,307],
    [42,322,55,330,76,330]
  ]),lower,grade,{links:['hw-south','st-i4'],width:8.6,twoWay:true,lead:region?25:0,tail:region?8:0});

  /* 两个进城口沿各自街道的切线落地。路肩先渐缩，再接续地面四车道，
     预留一段等高铺装，路网、挡土墙、交通与总图共用相同的接坡位置。 */
  var approaches=[];
  function landing(h,streetId,reverse){
    var r=roads.find(function(v){return v.id===streetId;});
    h.landing={street:streetId,reverse:reverse,run:32};
    var line=reverse?h.points.slice().reverse():h.points;
    line.forEach(function(p){
      var d=reverse?h.length-p.s:p.s;
      p.w=r.width+(h.width-r.width)*easeGrade(d/h.landing.run);
    });
    approaches.push({highway:h.id,street:streetId,foot:line[0],points:line});
  }
  landing(crossDeck,'west-approach',false);
  landing(westPort,'st-i4',true);

  /* 东埠为部分苜蓿叶形互通。外圈为 4 条顺向匝道，内圈两个 270° 环道
     处理港口到新城的主转向，另一对左转分配到地面东埠大道。 */
  function link(id,name,pts,a,b,y0,y1,lead,tail) {
    return elevated(id,name,pts,y0,y1,{links:[a,b],lead:lead,tail:tail});
  }
  (function eastJunction(){
    var X=east(393.5),Z=south(176.5), ids=[];
    function turn(id,name,sx,sz,distX,distZ,run,rise,flatX,flatZ){
      const across=laneEnd(crossDeck.points,X+sx*distX,Z,sz);
      const vertical=laneEnd(eastDeck.points,X,Z+sz*distZ,-sx);
      const reverse=sx===sz;
      const path=reverse?cornerPath(vertical,across,rise,run):cornerPath(across,vertical,run,rise);
      ids.push(link(id,name,path,reverse?'hw-east':'hw-cross',reverse?'hw-cross':'hw-east',
        reverse?upper:lower,reverse?lower:upper,reverse?flatZ:flatX,reverse?flatX:flatZ).id);
    }
    turn('ramp-nw','北往西',-1,-1,71,66,24,23,14,14);
    turn('ramp-ne','东往北',1,-1,51.5,61,26,33,17,21);
    turn('ramp-sw','西往南',-1,1,64,52,42,30,25,18);
    turn('ramp-se','南往东',1,1,55,55,16,16,12,12);
    function loop(sign,r,id,name) {
      var R=r+5.95, k=r*0.55228475,off=crossDeck.width*.347;
      var pts=alignment([1,off],[
        [7,off,R-6,R-r,R,R-r],
        [R+k,R-r,R+r,R-k,R+r,R],
        [R+r,R+k,R+k,R+r,R,R+r],
        [R-k,R+r,R-r,R+k,R-r,R],
        [R-r,R-6,off,7,off,1]
      ]);
      pts.forEach(function(p){p.x=X+sign*p.x;p.z=Z+sign*p.z;});
      ids.push(link(id,name,pts,'hw-cross','hw-east',lower,upper,14,14).id);
    }
    loop(-1,10.5,'loop-nw','东往南');
    loop(1,8.15,'loop-se','西往北');
    interchanges.push({id:'ix-east',name:'东埠立交',x:X,z:Z,deckY:upper,type:'partial-cloverleaf',
      highways:['hw-cross','hw-east'],roads:[],ramps:ids,kind:'highway-highway'});
  })();

  /* 西环南北贯通。南港接线、北岸主线间不设落地段，南北各留直线
     供匝道并入。北弯在骑楼街市东侧展开，和东岸高架共切线、同标高。 */
  var westRing=elevated('hw-west','西环高架',roundBends(projected([170.5,264],[
    [170.5,232,170.5,199,170.5,173],
    [170.5,134,177.5,96,177.5,61],
    [177.5,28,198,9,233,9]
  ],.95),30),upper,upper);
  // 西环穿过西关上层复线下方，预留桥梁净空。
  westRing.points.forEach(function(p){p.y=lower+(upper-lower)*easeGrade((p.z-9)/58)+1.15*easeGrade((140-p.z)/25)*easeGrade((p.z-65)/37);});
  westRing.deckY=upper+1.15;
  // 在实际桥面取外侧车道和行车切线。转弯半径、渐变段都按米计，
  // 不能跟着周边街坊的横纵向放大倍数一起拉长。
  function laneEnd(pts,x,z,dir){
    const i=nearestIndex(pts,x,z),p=offsetAt(pts,i,dir*(pts[i].w||8.6)*.347);
    const a=pts[i-dir],b=pts[i+dir],dx=b.x-a.x,dz=b.z-a.z,k=1/Math.hypot(dx,dz);
    const at=t=>[p.x+dx*k*t,p.z+dz*k*t];
    at.y=p.y;
    return at;
  }
  function cornerPath(from,to,lead,tail){
    return alignment(from(0),[[...from(lead),...to(-tail),...to(0)]],.8);
  }
  (function westJunction(){
    var ids=[];
    const x=east(170.5),z=south(176.5);
    function corner(id,name,dx,dz,run,rise,flatX,flatZ){
      const across=laneEnd(crossDeck.points,x+dx,z,Math.sign(dz));
      const vertical=laneEnd(westRing.points,x,z+dz,Math.sign(dx));
      const flip=dx*dz>0;
      const path=flip?cornerPath(vertical,across,rise,run):cornerPath(across,vertical,run,rise);
      ids.push(link('market-'+id,name,path,flip?'hw-west':'hw-cross',flip?'hw-cross':'hw-west',
        flip?vertical.y:across.y,flip?across.y:vertical.y,flip?flatZ:flatX,flip?flatX:flatZ).id);
    }
    corner('nw','北往西',-38,-56,26,25,13,22);
    corner('en','东往北',42,-66,25,23,11,21);
    corner('ws','西往南',-68,63,31,31,18,16);
    corner('se','南往东',39,61,26,23,13,22);
    interchanges.push({id:'ix-city',name:'西环立交',x,z,deckY:upper,type:'directional',
      highways:['hw-cross','hw-west'],roads:[],ramps:ids,kind:'highway-highway'});
  })();

  const gateProfile=projected([182,327],[
    [173.607143,307,170.5,295,170.5,264]
  ]);
  (function portJunction(){
    if(region){
      const y=south(282.5),x=east(170.5),off=southDeck.width*.347;
      const north='hw-west',port='hw-south',cape='hw-gate',ids=[];
      const quay=(dx,dir)=>laneEnd(southDeck.points,x+dx,y,dir);
      const ring=(dz,dir)=>laneEnd(westRing.points,x,y+dz,dir);
      const bridge=dir=>laneEnd(gateProfile,x+20,y+44,dir);
      function bend(id,name,path,from,to,lead,tail){
        ids.push(link(id,name,path,from,to,from===port?lower:upper,to===port?lower:upper,lead,tail).id);
      }
      bend('port-ws','西往青岬',cornerPath(quay(-68,-1),bridge(-1),25,22),port,cape,19,15);
      bend('port-se','青岬往东',cornerPath(bridge(1),quay(76,-1),24,26),cape,port,10,20);
      bend('port-nw','北往西港',cornerPath(ring(-79,-1),quay(-50,1),22,20),north,port,17,10);
      // 东侧的斜跨从两排街屋之间穿过。
      const eastIn=quay(96,1),northOut=ring(-71,1);
      bend('port-en','东往西环',alignment(eastIn(0),[
        [...eastIn(13),x+65,y-24,x+46,y-30],
        [x+27,y-36,...northOut(-30),...northOut(0)]],.8),port,north,10,13);
      // 内环在外侧定向匝道以内完成爬升，再贴青岬接线的弯道并入。
      const radius=8.5,k=radius*.55228475,cx=x-off-radius,cz=y-18;
      const loopIn=quay(13,1),loopOut=laneEnd(gateProfile,x,y-13,-1);
      bend('port-es','东往青岬',alignment(loopIn(0),[
        [...loopIn(11),cx+8,cz+radius,cx,cz+radius],
        [cx-k,cz+radius,cx-radius,cz+k,cx-radius,cz],
        [cx-radius,cz-k,cx-k,cz-radius,cx,cz-radius],
        [cx+k,cz-radius,cx+radius,cz-k,cx+radius,cz],
        [cx+radius,cz+2,...loopOut(-2),...loopOut(0)]],.7),port,cape,14,13);
      interchanges.push({id:'ix-port',name:'南港立交',x,z:y,deckY:upper,type:'partial-cloverleaf',
        highways:[port,cape,north],roads:['st-i6'],ramps:ids,kind:'highway-highway'});
      return;
    }
    var a='hw-south',b='hw-gate',ids=[];
    ids.push(link('port-ws','西往青岬',projected([111,285.65],[
      [140,285.65,163.2,289,175.15,318.7]]),a,b,lower,upper,9,5).id);
    ids.push(link('port-se','青岬往东',projected([180.9,316.3],[
      [174,299,204,285.65,241,285.65]]),b,a,upper,lower,5,10).id);
    ids.push(link('port-es','东往青岬',projected([170,279.35],[
      [163,279.35,162,276.5,156.85,276.5],
      [151.05,276.5,146.35,271.8,146.35,266],
      [146.35,260.2,151.05,255.5,156.85,255.5],
      [162.65,255.5,167.35,260.2,167.35,266]]),a,b,lower,upper,8,5).id);
    ids.push(link('port-nw','北往西港',projected([167.35,231],[
      [167.35,252,142,238,134,260],[129,273.75,124,279.35,111,279.35]
    ]),'hw-west',a,upper,lower,5,8).id);
    ids.push(link('port-en','东往西环',projected([237,279.35],[
      [198,279.35,173.65,258,173.65,231]]),a,'hw-west',lower,upper,7,6).id);
    interchanges.push({id:'ix-port',name:'南港立交',x:east(170.5),z:south(282.5),deckY:upper,type:'partial-cloverleaf',
      highways:[a,b,'hw-west'],roads:['st-i6'],ramps:ids,kind:'highway-highway'});
  })();

  /* 三座桥均设双向四车道高速和复线铁路。下层是接入本地街道的慢行层，
     岛上高速保持独立路权，匝道落在各岛的横向干道。 */
  var hById={};
  function bridgeDeck(bridge,reverse){
    var count=Math.ceil(bridge.length/1.65),pts=[];
    for(var i=0;i<=count;i++) {
      var s=bridge.length*(reverse?1-i/count:i/count);
      pts.push(bridge.point(s));
    }
    var h=elevated('hw-'+bridge.id,bridge.name,pts,lower,lower);
    h.crossing=bridge.id;
    bridge.highwayId=h.id;
    bridge.railOffset=reverse?7.65:-7.65;
    bridge.roadY=function(s){
      var portLift=bridge.id==='bridge-cape'?(upper-lower)*(1-easeGrade(s/(bridge.length*0.65))):0;
      return lower+portLift+bridge.height(s)-0.041;
    };
    pts.forEach(function(p){p.y=bridge.roadY(bridge.along(p.x,p.z));});
    h.deckY=Math.max.apply(null,pts.map(function(p){return p.y;}));
    return h;
  }
  var sailSpan=bridgeDeck(bridges[0],false);
  // 游艇街以南让主线向东展开，给帆厂路回程坡留出独立桥幅。
  // 两端分别与白帆出入口、双岛大桥相切，桥头位置不变。
  var sailBend=region?[
    [668.5,238,666.75,245.5,663.5,253.5],
    [658.625,265.5,656,280.5,644,294],
    [636,303,620,315.60976,608,328]
  ]:[[668.5,260,640,294.95935,608,328]];
  var sailHighway=elevated('hw-sail','白帆高速',projected([596,161],[
    [637,156.67578125,668.5,164,668.5,207.5],
    [668.5,214,668.5,224,668.5,230.5]
  ].concat(sailBend)),lower,lower);
  var straitSpan=bridgeDeck(bridges[2],true);
  var capeLine=projected([485,455],[
    [457,483.91057,441,497.5,418.5,497.5],
    [412,497.5,406,497.5,400,497.5],
    [382,497.5,373,510.5,343,510.5],
    [285,510.5,249,486.65957,229,439]
  ]);
  // 投影后按实桥轴线调整桥头切线，避免横纵缩放比例不同造成折角。
  function matchTangent(line,atStart,dx,dz,run){
    const i=atStart?0:line.length-1,step=atStart?1:-1,p=line[i],q=line[i+step];
    const a=q.x-p.x,b=q.z-p.z;
    const delta=Math.atan2(a*dz-b*dx,a*dx+b*dz);
    for(let j=i+step;line[j];j+=step){
      const u=line[j],x=u.x-p.x,z=u.z-p.z,t=Math.hypot(x,z)/run;
      if(t>=1)break;
      const angle=delta*(1-t)**2*(1+t);
      u.x=p.x+x*Math.cos(angle)-z*Math.sin(angle);
      u.z=p.z+x*Math.sin(angle)+z*Math.cos(angle);
    }
  }
  if(region){
    const start=straitSpan.points[0],end=bridges[1].point(0);
    matchTangent(capeLine,true,capeLine[0].x-start.x,capeLine[0].z-start.z,32);
    matchTangent(capeLine,false,capeLine.at(-1).x-end.x,capeLine.at(-1).z-end.z,32);
  }
  var capeHighway=elevated('hw-cape','环岬高速',capeLine,lower,lower);
  var capeSpan=bridgeDeck(bridges[1],true);

  var gate=elevated('hw-gate','青岬接线',gateProfile,upper,upper);

  function offsetAt(pts,i,off){
    var p=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
    var L=Math.hypot(b.x-a.x,b.z-a.z)||1;
    return {x:p.x-off*(b.z-a.z)/L,z:p.z+off*(b.x-a.x)/L,y:p.y};
  }
  function nearestIndex(pts,x,z){
    var best=Infinity,at=0;
    pts.forEach(function(p,i){
      var d=(p.x-x)*(p.x-x)+(p.z-z)*(p.z-z);
      if(d<best){best=d;at=i;}
    });
    return at;
  }
  /* 每组出入口有两个落地点，分别在横街与上下行辅道的交点上。
     先在连续主线上量取渐变段和坡长，再将端点投到横街。桥头允许跨段分流。 */
  function accessHub(id,no,name,main,local,targets,runs,curves) {
    var pts=[],ids=[],landings=[],mileage=0;
    main.forEach(function(h){
      h.points.forEach(function(p,i){
        if(i===0 && pts.length)return;
        var q=pts[pts.length-1];
        if(q)mileage+=Math.hypot(q.x-p.x,q.z-p.z);
        pts.push({x:p.x,z:p.z,y:p.y,s:mileage,owner:h.id});
      });
    });
    var street=roads.find(function(r){return r.id===local;});
    function snap(x,z){
      var best=Infinity,hit;
      for(var k=1;k<street.points.length;k++){
        var a=street.points[k-1],b=street.points[k],dx=b.x-a.x,dz=b.z-a.z;
        var t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
        var px=a.x+t*dx,pz=a.z+t*dz,d=Math.hypot(px-x,pz-z);
        if(d<best){best=d;hit={x:px,z:pz,tx:dx/(Math.hypot(dx,dz)||1),tz:dz/(Math.hypot(dx,dz)||1)};}
      }
      return hit;
    }
    [-1,1].forEach(function(side,si){
      // 注意别用 k 当外层索引：内层合并段里有两个 var k，会把它整个遮蔽掉。
      var foot=snap(east(targets[si][0]),south(targets[si][1]));
      var mid=nearestIndex(pts,foot.x,foot.z);
      var branches=[];
      [-1,1].forEach(function(dir,j){
        var end=mid,out=side!==dir;
        var run=Array.isArray(runs[si])?runs[si][j]:runs[j];
        while(pts[end+dir] && pts[end] && Math.abs(pts[end].s-pts[mid].s)<run)end+=dir;
        var merge=pts[end];
        // 从主线最外侧车道平滑外扩。用主线的法向偏移保留弯道内外侧，
        // 不能拿合流点与坡脚间的弦切穿弯道。最后一段顺着横街法线入路。
        var dist=Math.abs(pts[mid].s-merge.s);
        var off=Math.hypot(pts[mid].x-foot.x,pts[mid].z-foot.z);
        var bx=-foot.tz,bz=foot.tx;
        // 坡脚朝来车一侧退回；用反向切线会在路口多绕一个小回环。
        var runDir=pts[mid+dir]||pts[mid-dir];
        if((runDir.x-pts[mid].x)*bx+(runDir.z-pts[mid].z)*bz<0){bx=-bx;bz=-bz;}
        var branch=[],split=Math.min(17,dist*.32),orient=Math.min(17,dist*.3);
        var refPts=[];
        // 狭窄街坊单独测设弯道。控制点从坡脚向主线排列，末端
        // 沿真实车道的切线收束，桥头接缝不再被放大的横向偏移拉折。
        const curve=curves?.[ids.length];
        if(curve?.path){
          const lane=laneEnd(pts,merge.x,merge.z,side);
          const control=curve.path.slice();
          const handle=curve.last||[foot.x+curve.lead*Math.cos(curve.angle),
                                    foot.z+curve.lead*Math.sin(curve.angle)];
          control.push([...handle,...lane(-dir*side*curve.tangent),...lane(0)]);
          branch=alignment([foot.x,foot.z],control,.75);
          if(out)branch.reverse();
        }else{
          for(var i=end;;i-=dir){
            var u=Math.abs(pts[i].s-merge.s),v=dist-u;
            var k=clamp(u/split,0,1),l=clamp(u/(dist*.85),0,1);
            var spread=2.984+3.46*k*k*(3-2*k)+(off-6.444)*l*l*(3-2*l);
            var pt=offsetAt(pts,i,side*spread);
            var eta=clamp(1-v/orient,0,1),w=eta*eta*(3-2*eta);
            pt.x+=(foot.x+bx*v-pt.x)*w;
            pt.z+=(foot.z+bz*v-pt.z)*w;
            branch.push(pt);refPts.push(pts[i]);
            if(i===mid)break;
          }
          if(!out){branch.reverse();refPts.reverse();}
        }
        // 单段三次曲线的首尾切线已经确定，保留路口两侧的共同方向。
        if(region&&curve?.angle==null){
          branch=roundBends(branch,curve?.path?9:10);
          const next=pts[end-dir];
          matchTangent(branch,out,next.x-merge.x,next.z-merge.z,11);
        }
        var h=link(id+'-'+ids.length,name+(out?'出口':'入口'),branch,
          out?merge.owner:local,out?local:merge.owner,out?merge.y:grade,out?grade:merge.y,0,0);
        var flat=curve?.flat??((street.width+h.width)*.5+.45);
        var runout=curve?.runout??Math.min(h.length*.23,12.5);
        h.points.forEach(function(p,i){
          var u=out?p.s:h.length-p.s,fromFoot=h.length-u;
          var climb=easeGrade((fromFoot-flat)/(h.length-flat-runout),.12);
          // 接坡区顺主线纵坡，之后按匝道实际长度匀速下降。
          var base=curve?.path?merge.y:refPts[i].y+(merge.y-refPts[i].y)*easeGrade((u-runout)/12);
          p.y=grade+(base-grade)*climb;
        });
        h.access={exit:out,side:side,number:no,street:street.name,group:id};
        ids.push(h.id);branches[out?0:1]=h.id;
      });
      landings.push({x:foot.x,z:foot.z,exit:branches[0],entry:branches[1],side:side});
    });
    var a=landings[0],b=landings[1],p=pts[nearestIndex(pts,(a.x+b.x)/2,(a.z+b.z)/2)];
    interchanges.push({id:'ix-'+id,number:no,name:name+'出入口',x:p.x,z:p.z,deckY:p.y,
      type:'diamond',highways:main.map(function(h){return h.id;}),roads:[local],
      ramps:ids,landings:landings,kind:'arterial-highway'});
  }
  accessHub('north-exit','01','新城北',[westRing,eastDeck],'st-n5',[[286,10],[285,region?31:32]],[56,61]);
  accessHub('sail-exit','02','白帆',[sailHighway],'sail-05',region?[[686,217.5],[655,217.5]]:[[694,217.5],[655,217.5]],[[51,55],[56,57]]);
  // 青岬西行先平交望潮路，再爬升跨过环海公路。鹭湾西侧匝道在渡口路之前完成大部分爬升。
  accessHub('cape-exit','03','望潮街',[straitSpan,capeHighway],'cape-east',[[481,477],[462,453]],
    region?[[45,55],[45,82]]:[45,48],region&&{
      0:{flat:6.3,runout:10.2},
      1:{flat:12.5,runout:11},
      3:{path:[[986,801,983,802,983,816],[983,826,970,828,962,837]],last:[954,846],tangent:10,flat:26,runout:18}
    });
  // 鹭湾东侧两条匝道共用一条斜穿渔人街的切线，坡脚两侧保持平坡。
  const villageAngle=40*Math.PI/180;
  accessHub('village-exit','04','鹭湾',[capeHighway,capeSpan],'cape-01',
    region?[[230,468],[259,474]]:[[232,469],[259,474]],region?[[60,49],[69,61]]:[57,52],region&&{
      0:{path:[[489,829,497,833,512,834]],last:[528,835],tangent:12,flat:5,runout:29},
      1:{path:[[491,802,481,797,480,783]],last:[479,769],tangent:7,flat:5,runout:12},
      2:{path:[],angle:villageAngle,lead:18,tangent:10,flat:8.1,runout:24.6},
      3:{path:[],angle:villageAngle,lead:-37,tangent:13,flat:9,runout:15.4}
    });
  accessHub('mirror-exit','05','镜湖南',[eastDeck,southDeck],'st-m6',[[363,292],[355,266]],
    region?[[74,56],[94,54]]:[[59,56],[79,54]],region&&{3:{runout:11.2}});
  const airportPaths=region?TIDE_INTERCHANGE.build(sailHighway,alignment,elevated,offsetAt,interchanges):[];
  highways.forEach(function(h){hById[h.id]=h;});

  /* 贯通车流按主线和匝道的实际里程拼接。正反向在南港和东埠各走自己的
     外侧车道和转向匝道，不在一座桥或单段高架的端头掉头。 */
  var highwayRoutes=[];
  function throughRoute(id,parts){
    var line=[];
    parts.forEach(function(spec,k){
      var h=hById[spec[0]],dir=spec[1],pts=h.points;
      // Cloverleaf radii stay in metres when the map grows. Snap through
      // lanes to the real ends of their ramps instead of scaling a tangent.
      var prev=parts[(k+parts.length-1)%parts.length],next=parts[(k+1)%parts.length];
      var upstream=hById[prev[0]],downstream=hById[next[0]];
      var first=spec[2]?nearestIndex(pts,east(spec[2][0]),south(spec[2][1])):dir>0?0:pts.length-1;
      var last=spec[3]?nearestIndex(pts,east(spec[3][0]),south(spec[3][1])):dir>0?pts.length-1:0;
      if(region&&!h.oneWay){
        if(upstream.oneWay && spec[2]){
          var p0=upstream.points[prev[1]===1?upstream.points.length-1:0];
          first=nearestIndex(pts,p0.x,p0.z);
        }
        if(downstream.oneWay && spec[3]){
          var p1=downstream.points[next[1]===1?0:downstream.points.length-1];
          last=nearestIndex(pts,p1.x,p1.z);
        }
      }
      for(var i=first;i>=0 && i<pts.length;i+=dir){
        var p=offsetAt(pts,i,h.oneWay?0:dir*pts[i].w*.347),q=line[line.length-1];
        if(!q || Math.hypot(q.x-p.x,q.z-p.z)>0.35) line.push(p);
        if(i===last) break;
      }
    });
    highwayRoutes.push({id:id,name:'环湾高速',points:line,sections:parts.map(function(p){return p[0];})});
  }
  var islandSpine=[sailSpan,sailHighway,straitSpan,capeHighway,capeSpan];
  throughRoute('bay-clockwise',[
    ['hw-cross',1,[445,176.5]]
  ].concat(islandSpine.map(function(h){return [h.id,1];}),[
    ['hw-gate',1,null,[178,317]],['port-se',1],['hw-south',-1,[241,282.5]],
    ['hw-east',-1,null,[393.5,228.5]],['ramp-se',1]
  ]));
  throughRoute('bay-counterclockwise',[
    ['hw-cross',-1,null,[393,176.5]],['loop-nw',1],['hw-east',1,[393.5,175.5]],
    ['hw-south',1,null,[170,282.5]],['port-es',1],['hw-gate',-1,[170.5,266]]
  ].concat(islandSpine.slice().reverse().map(function(h){return [h.id,-1];})));
  // 两个方向的主岛环路都走西环，不再借用地面街道拼出闭环。
  throughRoute('inland-clockwise',[
    ['hw-west',1,[170.5,231]],['hw-east',1],['hw-south',1,null,[237,282.5]],['port-en',1]
  ]);
  throughRoute('inland-north',[
    ['hw-west',1,[173,133]],['hw-east',1,null,[393.5,110.5]],['ramp-nw',1],
    ['hw-cross',-1,[322.5,176.5],[239,176.5]],['market-en',1]
  ]);
  // 港城高架东行主线环路（补齐西环立交东行与东埠南向匝道，让港城高架双向均有连续车流）
  throughRoute('inland-south',[
    ['hw-west',1,[170.5,240],[170.5,208]],['market-se',1],
    ['hw-cross',1,[195,176.5],[360,176.5]],['ramp-sw',1],
    ['hw-east',1,[393.5,205]],['hw-south',1,null,[237,282.5]],['port-en',1]
  ]);
  throughRoute('bay-west',[
    ['hw-west',-1],['hw-gate',-1]
  ].concat(islandSpine.slice().reverse().map(function(h){return [h.id,-1];}),[
    ['hw-cross',-1,null,[445,176.5]],['ramp-ne',1],['hw-east',-1,[393.5,115.5]]
  ]));

  /* 一部分车走集散车道，从出口下到横街，减速过街后再上主线。
     复用主线车道的采样点，跨桥头、环路首尾也不瞬移或换向。 */
  (function accessTraffic(){
    var paths=new Map();
    interchanges.forEach(function(hub){
      (hub.landings||[]).forEach(function(k){
        var down=hById[k.exit].points,up=hById[k.entry].points;
        var a=down[0],b=up[up.length-1];
        for(var loop of highwayRoutes){
          var data=paths.get(loop),line=data?data.points:loop.points;
          var start=nearestIndex(line,a.x,a.z),end=nearestIndex(line,b.x,b.z);
          var d=function(p,q){return Math.hypot(p.x-q.x,p.z-q.z,p.y-q.y);};
          if(d(line[start],a)>.48 || d(line[end],b)>.48)continue;
          var span=(end-start+line.length)%line.length;
          if(span>280 || span<32)continue;
          if(!data){
            data={id:loop.id+'-local',name:'环湾高速辅路',points:line.slice(),sections:loop.sections.slice(),access:[]};
            paths.set(loop,data);
          }
          line=data.points;
          if(end<start){
            line.push.apply(line,line.splice(0,start));
            start=0;end=span;
          }
          data.points=line.slice(0,start).concat(down,up.slice(1),line.slice(end+1));
          data.access.push(k.exit,k.entry);
          break;
        }
      });
    });
    paths.forEach(function(route){highwayRoutes.push(route);});
  })();

  if(region)TIDE_INTERCHANGE.connect(highwayRoutes,airportPaths,nearestIndex);

  /* 环湾三线与机场快线独立双向运营。站序按真实里程排列，折返时不穿越城市首尾。
     望潮街上层两端分别接红绿线，下层中央线继续往青岬。 */
  var railways=[],stations=[],railStops=[],railById=new Map(),stationById=new Map();
  var railCut={x0:32,x1:57,z0:105,z1:113};
  // 地面站的端面、外墙和引道与渲染共用尺寸。楼梯、站台内侧另用站内坐标。
  var railSection=Object.freeze({half:region?region.terminal.stationHalf:19,lip:.024,wall:7.77,wallWidth:.24,bedWidth:5.85,retainingHeight:3});
  (function transitNetwork(){
    var coast=[];
    islandSpine.forEach(function(h){
      h.points.forEach(function(p,i){
        var a=offsetAt(h.points,i,-7.65);
        a.y=9.55;
        if(h===sailSpan)a.y+=3.85*(1-easeGrade(p.s/(h.length-21)));
        if(h===capeSpan)a.y+=3.85*easeGrade(p.s/(h.length-6));
        if(!i && coast.length) return;
        coast.push(a);
      });
    });
    function route(id,name,code,color,raw){
      var pts=[],length=0;
      raw.forEach(function(v){
        var prev=pts[pts.length-1],d=prev?Math.hypot(prev.x-v.x,prev.z-v.z):0;
        if(prev && d<.05)return;
        length+=d;pts.push({x:v.x,z:v.z,y:v.y,s:length});
      });
      // 横向偏移使用连续法向，车厢、站台和行走不会在采样点横跳。
      var tangent=pts.map(function(p,i){
        var a=pts[Math.max(i-1,0)],b=pts[Math.min(i+1,pts.length-1)];
        var d=Math.hypot(b.x-a.x,b.z-a.z)||1;
        return [(b.x-a.x)/d,(b.z-a.z)/d];
      });
      function at(s,off){
        s=clamp(s,0,length);
        var a=0,b=pts.length-1;
        while(b>a+1){var i=(a+b)>>1;if(pts[i].s<=s)a=i;else b=i;}
        var p=pts[a],q=pts[b],d=q.s-p.s,t=(s-p.s)/d;
        var dx=tangent[a][0]*(1-t)+tangent[b][0]*t,dz=tangent[a][1]*(1-t)+tangent[b][1]*t;
        var mag=Math.hypot(dx,dz)||1;dx/=mag;dz/=mag;
        return {x:p.x+(q.x-p.x)*t-dz*(off||0),z:p.z+(q.z-p.z)*t+dx*(off||0),
          y:p.y+(q.y-p.y)*t,dx:dx,dz:dz,grade:(q.y-p.y)/d};
      }
      var line={id:id,number:railways.length+1,name:name,code:code,color:color,points:pts,stations:[],piers:[],length:length,drawEnd:length,at:at};
      railways.push(line);railById.set(id,line);
      return line;
    }
    function station(line,id,name,x,z,side,hubId,shared){
      if(region&&!shared&&id!=='tide'&&line.id!=='airport'){
        x=east(x);z=south(z);
        if(id==='marina')[x,z]=region.marina.stop;
        if(id==='west'||id==='market-b')x=east(155.5)-10;
        if(id==='central')x=east(290.5)-10;
        if(id==='central-b')z=south(144)-10;
        if(id==='cape')z=south(512)+8;
      }
      var p=line.points[nearestIndex(line.points,x,z)];
      var st={id:id,hubId:hubId||id,name:name,x:p.x,z:p.z,y:p.y,s:p.s,side:side,lineId:line.id,
        code:line.code+String(line.stations.length+1).padStart(2,'0'),orient:shared?-1:1,shared:!!shared,
        underground:p.y<0,lines:[],platforms:[]};
      if(!hubId){stations.push(st);stationById.set(id,st);}
      var hub=stationById.get(st.hubId);
      hub.lines.push(line.id);
      if(shared)hub.platforms.push(id);
      else{railStops.push(st);st.platforms.push(id);}
      line.stations.push(st);
      return st;
    }
    var split,southern;
    if(region){
      southern=region.southernRail(coast,alignment,nearestIndex);
      coast=southern.points;split=southern.split;
    }else{
    // 未扩建的原版街区种子沿用青岬站场；扩建版不再占用湖区南岸。
    var i0=nearestIndex(coast,east(490.5),south(460.3)),i1=nearestIndex(coast,east(312),south(516));
    var a=coast[i0],b=coast[i1],u=coast[i1+1];
    var m=Math.hypot(u.x-b.x,u.z-b.z);
    var apron=alignment([a.x,a.z],[
      [a.x-21,a.z+21*127/123,east(460),south(512),east(433),south(512)],
      [east(420),south(512),east(404),south(512),east(388),south(512)],
      [east(354),south(512),b.x-30*(u.x-b.x)/m,b.z-30*(u.z-b.z)/m,b.x,b.z]
    ],.82);
    apron.forEach(function(q){
      q.y=.26+9.29*easeGrade(Math.max((q.x-east(431))/(a.x-east(431)),(east(389)-q.x)/(east(389)-b.x)));
    });
    coast=coast.slice(0,i0).concat(apron,coast.slice(i1+1));
    split=nearestIndex(coast,east(395.5)+15,south(512));
    }
    var first=coast[0],last=coast[coast.length-1];
    var urban=projected([4.5,2],[
      [4.5,20,4.5,42,4.5,58],
      [4.5,86,8,109,34,109],
      [62,109,121,109,155,109],
      [192,109,212,144,254,144],
      [273,144,295,144,315,144],
      [364,144,oldX(first.x)-55,oldZ(first.z)+55*13.5/128,oldX(first.x),oldZ(first.z)]
    ],.88);
    var dist=0;
    urban.forEach(function(p,i){
      if(i)dist+=Math.hypot(p.x-urban[i-1].x,p.z-urban[i-1].z);
      // 西关红线走上层，绿线从街面缓升到下层，避免出站立即爬陡坡。
      p.y=-12+28.8*easeGrade((dist-84)/130,.08)-6.1*easeGrade((oldX(p.x)-187)/71)+2.7*easeGrade((oldX(p.x)-306)/68);
    });
    var red=route('red','海湾线','R','#ff6354',urban.concat(coast.slice(0,split+25)));
    red.portal=red.points[nearestIndex(red.points,railCut.x0,109)].s;
    station(red,'old','海角站',4.5,31.5,1);
    station(red,'west','西关站',145.5,109,-1);
    station(red,'central','海湾中央站',280.5,144,-1);
    station(red,'docks','东埠港站',426,165,-1);
    station(red,'sail-west','白帆西站',595,153,-1);
    station(red,'sail','白帆站',676,218,-1);
    station(red,'marina','帆影码头站',635,311,-1);
    var terminus=station(red,region?'tide':'cape',region?'望潮街站':'青岬站',coast[split].x,coast[split].z,-1);
    red.drawEnd=terminus.s;
    var north=projected([155.5,.5],[
      [155.5,42,155.5,69,155.5,113],
      [155.5,155,153.5,183,153.5,220],
      [153.5,252,oldX(last.x)-47/112*52,oldZ(last.z)-52,oldX(last.x),oldZ(last.z)]
    ],.9);
    // 骑楼地面终点站，西关保持低位，过站后再跨越港城高架。
    north.forEach(function(p){
      p.y=.26+4.54*easeGrade((p.z-41.5)/37.5,.10)+8.60*easeGrade((oldZ(p.z)-120)/56);
    });
    var green=route('green','南北线','G','#62dc88',north.concat(coast.slice(split-24).reverse()));
    station(green,'market','骑楼站',155.5,22,1);
    station(green,'west-g','西关站',155.5,100,1,'west');
    station(green,'banyan','榕荫里站',153.5,213,1);
    station(green,'harbor','南港站',167,308,1);
    station(green,'village','鹭湾站',region?256:238,468,1);
    green.drawEnd=station(green,region?'tide-g':'cape-g',terminus.name,terminus.x,terminus.z,1,terminus.id,true).s;
    var tunnel=projected([119,25.5],[
      [160,25.5,200,25.5,247,25.5],
      [276,25.5,290.5,41,290.5,69],
      [290.5,110,290.5,156,290.5,212],
      [290.5,242,305,254,337,254],
      [365,254,415.5,249,415.5,287],
      [415.5,333,415.5,357,411,396],
      [407,431,395.5,456,395.5,487],
      [395.5,501,395.5,516,395.5,540]
    ],.93);
    tunnel.forEach(function(p){p.y=-16.5-5.5*easeGrade((oldZ(p.z)-324)/46)+5.5*easeGrade((oldZ(p.z)-370)/44);});
    var blue=route('blue','中央线','B','#59a6ff',tunnel);
    blue.portal=blue.length;
    blue.underground=true;
    station(blue,'market-b','骑楼站',145.5,25.5,-1,'market');
    station(blue,'north','新城北站',244,25.5,1);
    station(blue,'central-b','海湾中央站',290.5,134,1,'central');
    station(blue,'mirror','镜湖站',339,254,1);
    station(blue,'bay','东湾站',415.5,302,1);
    if(region){
      station(blue,'tide-b','望潮街站',405,448,-1,'tide');
      station(blue,'cape','青岬站',395.5,520,-1);
      region.airportLine(red,stationById.get('marina'),alignment,route,station);
    }else{
      station(blue,'tide','望潮街站',407,438,-1);
      station(blue,'cape-b','青岬站',395.5,520,-1,'cape');
    }
    railways.forEach(function(line){
      var stops=line.stations;
      stops.forEach(function(st,k){
        st.terminal=k===0 || k===stops.length-1;
        st.atGrade=!st.underground && st.y<1;
      });
      // 只沿与地面站相连的低位引道展开，不影响地下线、隧道口及跨海段。
      var ranges=stops.filter(function(st){return st.atGrade;}).map(function(st){
        var pts=line.points,i=nearestIndex(pts,st.x,st.z),j=i;
        while(i>0 && pts[i].y<railSection.retainingHeight)i--;
        while(j+1<pts.length && pts[j].y<railSection.retainingHeight)j++;
        return {start:pts[i].s,end:pts[j].s};
      });
      line.byGroundStation=function(s){
        return ranges.some(function(r){return s>=r.start && s<=r.end;});
      };
    });
    // 桥梁使用自身坐标系，铁路按线路方向计算桥头里程。
    bridges.forEach(function(b){
      var line=b.id==='bridge-cape'?green:red;
      var a=b.point(0,b.railOffset);
      b.railLine=line.id;b.railStart=line.points[nearestIndex(line.points,a.x,a.z)].s;
      b.railDir=b.id==='bridge-strait'?-1:1;
      if(southern&&b.railDir===-1){
        // The last span is independent of the expressway.
        var fork=southern.fork;
        b.railMin=Math.hypot(fork.x-a.x,fork.z-a.z);
        b.railStart=line.points[nearestIndex(line.points,fork.x,fork.z)].s+b.railMin;
        b.railMax=b.railStart-line.points[nearestIndex(line.points,southern.join.x,southern.join.z)].s;
      }
    });
  })();
  var railway=railways[0];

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
  var curbDistance = new Float32Array(COLS*ROWS);
  curbDistance.fill(Infinity);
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
      curbDistance[i]=Math.min(curbDistance[i],Math.sqrt(d2)-r.width*.5);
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

  /* 换乘站只占一个街口。沿各自轨道把共用梯井投影到站厅边缘，
     每一层的楼梯、候车区和换乘通道仍保持独立的方向。 */
  function projectStop(st,p){
    var l=railById.get(st.lineId),u=0;
    for(var k=0;k<3;k++){
      var q=l.at(st.s+u);u+=(p.x-q.x)*q.dx+(p.z-q.z)*q.dz;
    }
    var q=l.at(st.s+u);
    return {u:u,v:(p.z-q.z)*q.dx-(p.x-q.x)*q.dz};
  }
  // 站口与整座城市共用同一套坐标。a 朝街，b 朝楼梯，0,0 在电梯中心。
  // 街面、换乘层和各站厅使用一部贯通直梯及一座双跑楼梯。
  var stationCuts=[];
  if(region&&typeof newBayRoads!=='undefined')for(const [l,t,r,b] of newBayRoads.portals)
    stationCuts.push({hub:'xinwancheng',island:landforms.indexOf(landAt(l,t)),points:t===247?[[l,t],[r-.8,t],[r,b],[l+.8,b]]:[[l,t],[r,t],[r,b],[l,b]]});
  function entryPoint(hub,a,b){
    var f=hub.facing,k=b*hub.stairSide;
    return {x:hub.shaft.x+a*f.x-k*f.z,z:hub.shaft.z+a*f.z+k*f.x};
  }
  function entryLocal(hub,x,z){
    var f=hub.facing,u=x-hub.shaft.x,v=z-hub.shaft.z;
    return {a:u*f.x+v*f.z,b:(v*f.x-u*f.z)*hub.stairSide};
  }
  // 站口正面和转弯平台留给进出站的人。仅用于街面人流选点、寻路，不增加玩家碰撞。
  var stationApproaches=new Set();
  function stationApproachAt(x,z){
    return stationApproaches.has(Math.floor(z)*COLS+Math.floor(x));
  }
  function makeAccess(hub,levels){
    var e=hub.entrance;
    var floors=levels.map(function(st){
      st.hallHeight=st.y+5.55;
      var l=railById.get(st.lineId),q=l.at(st.s+st.exitOffset,st.side*6.74);
      st.door=entryLocal(hub,q.x,q.z);
      st.rearDoor=st.door.a< -1.4;
      return {id:st.id,y:st.hallHeight};
    });
    floors.push({id:'street',y:.13});
    floors.sort(function(a,b){return a.y-b.y;});
    var landings=[floors[0]];
    for(var j=1;j<floors.length;j++){
      var a=floors[j-1],b=floors[j],n=Math.ceil((b.y-a.y)/4.62);
      for(var i=1;i<n;i++)landings.push({id:null,y:a.y+(b.y-a.y)*i/n});
      landings.push(b);
    }
    if(region&&hub.id==='marina'){
      // Two double-height public floors align exactly with the mall. No
      // independent bridge landing or grade between lift and restaurant.
      landings[1].y=region.marina.storey;
      landings[2].y=2*region.marina.storey;
      landings[3].y=(landings[2].y+landings[4].y)/2;
    }
    hub.accessLevels=landings;
    hub.stairEntry=entryPoint(hub,2.75,2.24);
    if(floors[0].y<0){
      // 让楼梯与电梯真正在地面开洞。基地、铺装和下方的海面使用同一个轮廓。
      [[-1.38,1.38,-1.37,1.37],[-1.56,1.56,2.99,8.19]].forEach(function(r){
        var mid=entryPoint(hub,0,(r[2]+r[3])*.5);
        var island=mid.x<0||mid.z<0 ? -1 : landforms.indexOf(landAt(mid.x,mid.z));
        var poly=[[r[0],r[2]],[r[1],r[2]],[r[1],r[3]],[r[0],r[3]]].map(function(d){
          var p=entryPoint(hub,d[0],d[1]);return [p.x,p.z];
        });
        stationCuts.push({hub:hub.id,island:island,points:poly});
      });
    }
    for(var z=e.y-13;z<=e.y+13;z++)for(var x=e.x-13;x<=e.x+13;x++){
      var k=entryLocal(hub,x+.5,z+.5);
      if(k.a>=-1.74 && k.a<4.46 && k.b>=-1.55 && k.b<=3.47)stationApproaches.add(z*COLS+x);
      if(!isNew(x,z)||!landAt(x,z))continue;
      if(Math.abs(x-e.x)<=7 && Math.abs(z-e.y)<=7 || k.b>0 && k.b<9.25 && Math.abs(k.a)<2.84)
        reserved[z*COLS+x]=1;
    }
  }
  stations.forEach(function(hub){
    var levels=railStops.filter(function(v){return v.hubId===hub.id;});
    var line=railById.get(hub.lineId),best=Infinity;
    let spanLimit=14.25;
    function consider(t,d,side){
      if(hub.id==='airport' && side>0)return; // The near platform goes directly into T1.
      var a=line.at(hub.s+t),shaft=line.at(hub.s+t,side*d);
      var f={x:-side*a.dz,z:side*a.dx};
      var e={x:Math.floor(shaft.x+f.x*3.8),y:Math.floor(shaft.z+f.z*3.8)};
      var i=indexAt(e.x,e.y);
      if(hub.id!=='old' && (i<0 || !landGrid[i] || shoreDistance[i]<3 || bankMask[i] || roadMask[i] || bridgeGrid[i] || inLegacy(e.x,e.y)))return;
      var score=Math.abs(t)*.6+Math.abs(d-9.8)+(sideMask[i]?0:1)+(side!==hub.side?6:0);
      for(var v of levels){
        var p=projectStop(v,shaft);
        if(Math.abs(p.v)<8.97 || Math.abs(p.v)>spanLimit || p.u>5.15 || p.u< -11.25)return;
        score+=Math.abs(p.u)*.32+Math.abs(Math.abs(p.v)-9.7);
      }
      if(score>=best)return;
      for(var z=Math.floor(shaft.z)-2;z<=Math.floor(shaft.z)+2;z++)for(var x=Math.floor(shaft.x)-2;x<=Math.floor(shaft.x)+2;x++){
        if(hub.id==='old'){
          if(fringe.cell(x,z)!=='y')return;
          continue;
        }
        var j=indexAt(x,z);
        if(j<0||!landGrid[j]||inLegacy(x,z)||bankMask[j]||roadMask[j]||bridgeGrid[j])return;
      }
      // 梯井本身不能穿过相邻高架或有独立路权的匝道。
      for(var h of highways)for(var q of h.points){
        if(q.y>hub.y+9.5 || q.y<.25)continue;
        var r=q.w/2+2.13;
        if((q.x-shaft.x)*(q.x-shaft.x)+(q.z-shaft.z)*(q.z-shaft.z)<r*r)return;
      }
      // 在梯井两侧试排双跑楼梯。优先平整的人行区，避开第二条线的连廊、
      // 近地轨行区、海岸、匝道和支柱。街口朝向仍优先采用车站原朝向。
      for(var k of [-1,1]){
        var cost=score;
        for(var st of levels){
          var pr=projectStop(st,shaft),to=railById.get(st.lineId).at(st.s+pr.u,Math.sign(pr.v)*6.74);
          var sideDist=((to.z-shaft.z)*f.x-(to.x-shaft.x)*f.z)*k;
          if(sideDist>1.3)cost+=200;
        }
        if(cost>=best)continue;
        for(var b=1.5;b<8.61;b+=.62)for(var a of [-1.52,-.8,0,.8,1.52]){
          var sx=shaft.x+a*f.x-b*k*f.z,sz=shaft.z+a*f.z+b*k*f.x;
          var index=indexAt(sx,sz);
          if(hub.id==='old'){
            if(fringe.cell(sx,sz)!=='y')cost+=100;
          }else if(index<0 || !landGrid[index] || inLegacy(sx,sz) || bankMask[index] || bridgeGrid[index])cost+=100;
          else if(roadMask[index])cost+=8;
          else if(structureMask[index])cost+=.15;
        }
        if(cost>=best)continue;
        for(var h of highways)for(var q of h.points){
          if(q.y>hub.y+9.5 || q.y<.25)continue;
          var u=q.x-shaft.x,v=q.z-shaft.z;
          if(Math.abs(u)>16 || Math.abs(v)>16)continue;
          var dx=Math.max(0,Math.abs(u*f.x+v*f.z)-1.57);
          var dz=Math.max(0,Math.abs((v*f.x-u*f.z)*k-4.8)-3.5);
          if(dx*dx+dz*dz<(q.w/2+.32)**2)cost+=22;
        }
        if(cost>=best)continue;
        best=cost;hub.entrance=e;hub.shaft={x:shaft.x,z:shaft.z};hub.facing=f;hub.stairSide=k;
      }
    }
    if(region&&hub.id==='marina'){
      const m=region.marina;
      hub.shaft={...m.shaft};hub.facing={...m.facing};hub.stairSide=1;
      const q=entryPoint(hub,4,0);
      hub.entrance={x:Math.floor(q.x),y:Math.floor(q.z)};
    }else for(var side of [hub.side,-hub.side])for(var t=-11;t<=5;t+=.5)
      for(var d=9.1;d<14.1;d+=.5)consider(t,d,side);
    // A wider boulevard may need a longer suspended passage before the stairs.
    // Its two ends still project to the same platform and street coordinates.
    if(region && !hub.entrance){
      spanLimit=24;
      for(const side of [hub.side,-hub.side])for(let t=-11;t<=5;t+=.5)
        for(let d=9.1;d<spanLimit;d+=.5)consider(t,d,side);
    }
    if(!hub.entrance)throw new Error('没有可达的站口 '+hub.name);
    for(var v of levels){
      var p=projectStop(v,hub.shaft);
      v.shaft=hub.shaft;v.facing=hub.facing;v.entrance=hub.entrance;
      v.side=Math.sign(p.v);v.exitOffset=p.u;v.exitDistance=Math.abs(p.v);
    }
    makeAccess(hub,levels);
  });
  railways.forEach(function(l){
    l.stations.forEach(function(st){
      var h=stationById.get(st.hubId);
      if(st.shared){st.entrance=h.entrance;st.shaft=h.shaft;st.facing=h.facing;}
    });
  });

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
  function walkHeightAt(x,y) {
    if(region&&typeof newBayRoads!=='undefined'&&x>544&&x<675&&y>142&&y<269){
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
    const road=globalThis.CR3;
    const street=road?.pavingYAt?.(x,y);
    if(street!=null)return street;
    const concourse=region?.marina.surface(x,y);
    if(concourse!=null)return concourse;
    const corridor=shorePaths?.get(indexAt(x,y));
    if(corridor){
      const a=corridor.points.at(-2),b=corridor.points.at(-1);
      // Only the last, south-facing gangways rise to their decks.
      return b.y===a.y?a.y:a.y+(b.y-a.y)*clamp((y-a.z)/(b.z-a.z),0,1);
    }
    const court=globalThis.CW3?.surfaceYAt?.(x,y)??globalThis.CG3?.surfaceYAt?.(x,y);
    if(court!=null)return court;
    if(region && (region.designed(x,y)||((x>1016+region.moveX&&y>=446+region.moveZ||
        x>1088+region.moveX&&y>=371+region.moveZ)&&landAt(x,y))))return .03;
    return road?.pavingReady?.()?null:bridgeHeightAt(x,y);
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
  var usedNames = new Set();
  var usedLayouts = new Set();
  var usedStyleSeeds = new Set();
  var entranceSet = new Set();

  function uniqueBuildingName(name) {
    if (!usedNames.has(name)) { usedNames.add(name); return name; }
    var i = 2;
    while (usedNames.has(name + ' · ' + i)) i++;
    var n = name + ' · ' + i;
    usedNames.add(n); return n;
  }

  var TENANT_POOL = {
    office: ['云启科技', '海岚资本', '东岸设计', '辰星律所', '恒远贸易', '蓝湾传媒', '中洲咨询', '北斗数据', '青禾文创', '华港物流'],
    retail: ['拾光便利店', '城市集市', '南巷咖啡', '白鹭书店', '霓虹唱片', '山海茶铺', '半岛烘焙', '云端花店'],
    restaurant: ['潮汐小馆', '夜航面馆', '红砖披萨', '港湾火锅', '晨雾早茶', '铁板工坊'],
    hotel: ['云栖酒店', '港湾假日', '曙光商旅', '南湾客栈', '海风旅舍'],
    gym: ['引力健身', '晨跑俱乐部', '铁塔攀岩'],
    apartment: ['林家', '陈家', '周家', '沈家', '许家', '陆家', '苏家', '顾家'],
    data: ['城市数据中心', '东岸云机房', '金融数据仓', '港区算力中心'],
    parking: ['地下车库', '立体车库', '员工停车场', '访客停车层'],
    mechanical: ['设备层', '空调机房', '变配电层', '泵房'],
    roof: ['屋顶花园', '观景平台', '直升机坪', '屋顶露台'],
    medical: ['急诊部', '内科门诊', '影像中心', '药房', '住院部'],
    school: ['一年级教室', '图书馆', '体育馆', '食堂', '实验室', '美术教室'],
    industrial: ['一号车间', '装配线', '仓储区', '质检室', '包装线', '机修间'],
    civic: ['办事大厅', '档案室', '会议室', '展厅', '阅览室', '报告厅'],
    club: ['社区活动室', '阅览室', '多功能厅', '展览廊']
  };
  var HOUSE_THEMES = ['客厅 / 厨房 / 玄关', '主卧 / 书房 / 浴室', '儿童房 / 阁楼 / 储物间', '阳台 / 洗衣房 / 花房'];
  var APT_THEMES = ['玄关 / 客厅 / 厨房', '主卧 / 次卧 / 浴室', '书房 / 阳台 / 储物间', '儿童房 / 游戏区 / 洗衣房'];
  var OFFICE_THEMES = ['前台 / 开放办公', '会议室 / 经理室', '茶水间 / 电话间', '档案室 / 打印区'];
  var RETAIL_THEMES = ['货架 / 收银', '橱窗 / 试衣间', '仓储 / 理货'];
  var REST_THEMES = ['前厅 / 后厨', '包间 / 吧台'];
  var HOTEL_THEMES = ['客房 / 走廊', '套房 / 行李间', '行政酒廊 / 客房'];
  var CIVIC_THEMES = ['办事窗口 / 等候区', '档案室 / 会议室', '展厅 / 报告厅'];
  var SCHOOL_THEMES = ['教室 / 走廊', '图书馆 / 阅览室', '体育馆 / 食堂'];
  var IND_THEMES = ['生产区 / 仓储区', '装配线 / 质检室', '装卸区 / 机修间'];
  var MED_THEMES = ['门诊 / 候诊', '病房 / 护士站', '影像室 / 药房'];

  function pick(arr, i) { return arr[((i % arr.length) + arr.length) % arr.length]; }

  // 楼层目录、工位、值班人员和可操作设备共用一份安排。
  const officeTeams={
    finance:['投资研究','风险管理','资产管理','财务核算','客户服务','合规审查'],
    tech:['产品研发','系统测试','技术支持','交互设计','平台研发'],
    media:['新闻编辑','节目策划','音频制作','内容审核','播出调度'],
    civic:['政务受理','综合事务','城市规划','公共服务','行政管理'],
    law:['合同审查','案件研究','法律咨询'],
    consulting:['项目咨询','财务审计','行业研究'],
    trade:['国际业务','订单管理','采购结算'],
    shipping:['船期调度','航运业务','港口联络'],
    insurance:['保单管理','理赔审核','风险评估'],
    logistics:['货运调度','路线规划','仓储管理'],
    creative:['视觉设计','创意策划','项目执行'],
    office:['业务运营','市场策划','人力资源','客户服务','财务管理','综合行政']
  };
  function officeFloor(b,level,n){
    const sector=/海运|航海/.test(b.name)?'shipping':/保险/.test(b.name)?'insurance':b.use==='government'?'civic':b.use;
    const teams=officeTeams[sector]||officeTeams.office;
    let type='desks';
    if(!level)type='lobby';
    else if(n>=12 && level===n-1)type='roof';
    else if(n>=12 && level===n-2)type='mechanical';
    else if(n>=12 && level===n-3)type='data';
    else type=pick(['desks','meeting','desks','pantry','archive','desks'],level-1);
    const programs=['lobby','roof','mechanical','data'];
    const team=pick(teams,Math.floor((level-1)/2));
    const names={lobby:'访客接待',desks:'办公区',meeting:'会议室',pantry:'茶水间',
      archive:'档案室',data:'数据机房',mechanical:'设备层',roof:sector==='observation'?'观景平台':'屋顶平台'};
    const theme=names[type];
    const tenant=type==='desks'?team+'部':type==='meeting'?team+'会议室':
      type==='pantry'?'员工茶水间':type==='archive'?team+'档案室':theme;
    return {type,sector,theme,tenant,program:programs.includes(type)?type:'office'};
  }
  function programList(kind, use, n) {
    var out = [];
    if (kind === 'tower' && use === 'hotel')kind='hotel';
    if (kind === 'office' || kind === 'tower') return Array(n).fill('office');
    else if (kind === 'mall') {
      out.push('lobby'); var seq = ['retail', 'retail', 'restaurant', 'gym', 'retail'];
      for (var m = 1; m < n; m++) out.push(seq[(m - 1) % seq.length]);
    } else if (kind === 'shop') {
      out.push('retail'); for (var s = 1; s < n; s++) out.push(s % 2 ? 'restaurant' : 'retail');
    } else if (kind === 'hotel') {
      out.push('lobby'); if (n > 1) out.push('restaurant'); if (n > 2) out.push('gym');
      for (var hh = 3; hh < n; hh++) out.push('hotel');
      if(n>=12)out.splice(n-2,2,'mechanical','roof');
    } else if (kind === 'house') {
      for (var h = 0; h < n; h++) out.push('apartment');
    } else if (kind === 'apartment') {
      out.push('lobby'); for (var a = 1; a < n; a++) out.push('apartment');
    } else if (kind === 'school') {
      out.push('lobby'); for (var sc = 1; sc < n; sc++) out.push(sc === n - 1 && (n > 2 || use === 'gym') ? 'gym' : 'school');
    } else if (kind === 'civic') {
      out.push('lobby');
      var civicProg = (use === 'clinic' || use === 'health') ? 'medical' : ((use === 'government' || use === 'archive' || use === 'customs' || use === 'port' || use === 'ferry') ? 'office' : 'club');
      for (var cv = 1; cv < n; cv++) out.push(civicProg);
    } else if (kind === 'hospital') {
      out.push('lobby'); for (var md = 1; md < n; md++) out.push('medical');
    } else if (kind === 'factory' || kind === 'warehouse') {
      out.push('industrial'); for (var f = 1; f < n; f++) out.push(f === 1 ? 'office' : 'industrial');
    } else if (kind === 'parking') {
      for (var p = 0; p < n; p++) out.push(p === n - 1 && n > 2 ? 'mechanical' : 'parking');
    } else {
      for (var d = 0; d < n; d++) out.push('office');
    }
    return out.slice(0, n);
  }
  function themeFor(program, kind, level) {
    if (kind === 'house') return HOUSE_THEMES[level % HOUSE_THEMES.length];
    if (kind === 'apartment') return level === 0 ? '门厅 / 信报箱 / 电梯厅' : APT_THEMES[(level - 1) % APT_THEMES.length];
    if (program === 'office') return OFFICE_THEMES[(level + kind.length) % OFFICE_THEMES.length];
    if (program === 'retail') return RETAIL_THEMES[level % RETAIL_THEMES.length];
    if (program === 'restaurant') return REST_THEMES[level % REST_THEMES.length];
    if (program === 'hotel') return HOTEL_THEMES[level % HOTEL_THEMES.length];
    if (program === 'medical') return MED_THEMES[level % MED_THEMES.length];
    if (program === 'school') return SCHOOL_THEMES[level % SCHOOL_THEMES.length];
    if (program === 'civic' || program === 'club') return '活动室 / 展厅 / 会议室';
    if (program === 'industrial') return IND_THEMES[level % IND_THEMES.length];
    if (program === 'gym') return '器械区 / 更衣室';
    if (program === 'lobby') return '大堂 / 礼宾 / 安检';
    if (program === 'data') return '机柜 / 冷却 / 监控';
    if (program === 'parking') return '车位 / 坡道 / 收费';
    if (program === 'mechanical') return '设备 / 管井 / 配电';
    if (program === 'roof') return '屋面 / 观景 / 设备';
    return '开放空间';
  }
  function tenantFor(program, b, level, theme) {
    var idx = level + 1, name = b.name;
    if (program === 'lobby') return name + '大堂';
    if (program === 'roof') return name + '屋顶观景台';
    if (program === 'mechanical') return 'F' + idx + ' ' + pick(TENANT_POOL.mechanical, level + hashStr(name));
    if (program === 'apartment') return pick(TENANT_POOL.apartment, level + hashStr(name)) + ' · ' + idx + 'F ' + theme;
    if (program === 'parking') return pick(TENANT_POOL.parking, level + hashStr(name)) + ' P' + idx;
    if (program === 'hotel') return name + ' ' + idx + 'F 客房';
    var pool = TENANT_POOL[program] || TENANT_POOL.office;
    return pick(pool, level + hashStr(name + program)) + ' · F' + idx;
  }
  // 招商表贯穿外墙导视、选层器和实际专柜。小体量商场保留首层、美食与顶层。
  var departments=[
    ['lobby','中庭与精品','礼宾台','花房','珠宝廊'],
    ['retail','时装与配饰','潮流服饰','旅行箱包','腕表店'],
    ['retail','数码与书店','数码体验','山海书局','潮玩社'],
    ['gym','运动与生活','运动装备','健身会所','户外用品'],
    ['retail','家居与设计','灯饰馆','香氛店','家居工坊'],
    ['restaurant','美食广场','海湾茶餐厅','手作烘焙','南洋咖啡'],
    ['club','星空影城','售票处','爆米花铺','放映厅']
  ];
  // 选层器、门牌和室内生成器共用同一份场馆分区。
  function publicFloorKit(name,use,program,level){
    if(use==='school'){
      if(program==='lobby')return '校务厅';
      if(program==='school'){
        if(/幼儿/.test(name))return '幼儿活动室';
        if(/美术/.test(name))return '美术教室';
        if(/小学/.test(name))return '普通教室';
        return level%2?'科学教室':'阅览教室';
      }
    }
    if(['hospital','emergency','clinic'].includes(use)){
      if(program==='lobby')return '挂号大厅';
      if(program==='medical'){
        if(use==='emergency')return ['急诊部','检验科','护理站'][level-1]||'急诊部';
        if(use==='hospital')return ['门诊部','检验科','住院部','护理站'][level-1]||'住院部';
        return /护理/.test(name)?'护理站':level===1?'门诊部':'检验科';
      }
    }
    if(use==='museum'){
      if(/美术/.test(name))return '美术展厅';
      if(/音乐/.test(name))return '音乐展厅';
      if(/海图/.test(name))return '海图展厅';
      if(/规划/.test(name))return '城市展厅';
      return /纪念/.test(name)?'纪念展厅':'自然展厅';
    }
    if(use==='gym'&&program==='school')return '分区训练馆';
    if(use==='school'&&program==='gym')return '健身房';
    if(['cinema','theatre'].includes(use)&&['retail','club'].includes(program))return '放映厅';
  }
  function makeFloors(b, n, kind, use) {
    var progs = programList(kind, use, n);
    var floors = [], usedTenant = new Set();
    for (var level = 0; level < progs.length; level++) {
      const civicOffice=kind==='civic' && level>0 && (use==='archive'||use==='government'||use==='port'||use==='customs');
      const work=kind==='office' || (kind==='tower' && use!=='hotel') || civicOffice ? officeFloor(b,level,n) : null;
      var program = work ? work.program : progs[level];
      var theme = work ? work.theme : themeFor(program, kind, level);
      var tenant = work ? work.tenant : tenantFor(program, b, level, theme);
      if(b.complex){
        var dept=departments[level<n-2?level:departments.length+level-n];
        program=dept[0];theme=dept[1];tenant=dept[1];
      }
      const publicKit=!work&&!b.complex?publicFloorKit(b.name,use,program,level):undefined;
      if(publicKit){
        tenant=publicKit+' · F'+(level+1);
        theme=publicKit;
      }
      if (work && usedTenant.has(tenant)) tenant += ' · F'+(level+1);
      if (usedTenant.has(tenant)) {
        var k = 2;
        while (usedTenant.has(tenant + ' #' + k)) k++;
        tenant += ' #' + k;
      }
      usedTenant.add(tenant);
      var seed = (hashStr(b.id + '|' + level + '|layout') % 900000) + 100000;
      while (usedLayouts.has(seed)) seed = seed >= 999999 ? 100000 : seed + 1;
      usedLayouts.add(seed);
      floors.push({ level: level, index: level, label: program === 'roof' ? 'RF' : 'F' + (level + 1), program: program, publicKit, tenant: tenant, layout: seed, theme: theme, work, shops: b.complex ? dept.slice(2) : undefined, enterable: true });
    }
    return floors;
  }

  var STYLE_PALETTES = {
    downtown: { facade: ['glass', 'glass', 'metal', 'concrete'], base: ['#5e88ab', '#7098ba', '#82a7c4', '#547a9c'], accent: ['#6fd6ff', '#ffc96b', '#9ba8ff', '#5ee6c5'], trim: ['#eef4fa', '#d7e3ee', '#e2ecf5'], lit: ['#ffd48f', '#d6ecff', '#ffebb8'], window: ['ribbon', 'ribbon', 'grid'], roof: ['spire', 'setback', 'flat', 'spire'] },
    commercial: { facade: ['neon', 'glass', 'brick', 'metal'], base: ['#d17a69', '#de9b6d', '#7b70a8'], accent: ['#ff66a8', '#ffb85c', '#6ff2ce', '#ff8554'], trim: ['#faedf3', '#f5e4d3', '#e6f4ef'], lit: ['#ffb8cf', '#ffd694', '#b0ffeb'], window: ['ribbon', 'grid', 'punched'], roof: ['flat', 'setback', 'flat'] },
    residential: { facade: ['brick', 'brick', 'concrete'], base: ['#d69870', '#e3b386', '#c77c61'], accent: ['#e68e5e', '#f0b76e', '#88c96b', '#d97159'], trim: ['#faf0e1', '#f2e2ca', '#ebe0cc'], lit: ['#ffd694', '#ffe5b2', '#ffcb82'], window: ['punched', 'grid'], roof: ['garden', 'tank', 'flat', 'garden'] },
    civic: { facade: ['concrete', 'glass', 'brick'], base: ['#7cb5ad', '#93c4bc', '#d9ccb0'], accent: ['#58d1be', '#85ded0', '#e3c978'], trim: ['#f0f7f4', '#e6f0ec', '#f7f0de'], lit: ['#ffe5b2', '#d6f0ea', '#ffd694'], window: ['grid', 'ribbon', 'punched'], roof: ['garden', 'flat', 'setback'] },
    industrial: { facade: ['metal', 'concrete', 'metal'], base: ['#7a8b96', '#968877', '#6f818f'], accent: ['#e6923e', '#c4743f', '#ebb95b'], trim: ['#eae5da', '#ddd7ca', '#cfc9bc'], lit: ['#ffcc73', '#ffd694', '#ffbc66'], window: ['grid', 'ribbon'], roof: ['saw', 'flat', 'saw'] },
    waterfront: { facade: ['glass', 'metal', 'concrete'], base: ['#52a5ba', '#6abac9', '#e0c396'], accent: ['#47dcf0', '#5ee6c5', '#ffba5c'], trim: ['#eaf7fa', '#d2ecf2', '#f2fafc'], lit: ['#b3f2ff', '#ffd694', '#d6eeff'], window: ['ribbon', 'grid'], roof: ['flat', 'setback', 'tank'] }
  };
  function makeStyle(b, kind, districtId, seed) {
    var pal = STYLE_PALETTES[districtById[districtId].kind] || STYLE_PALETTES.downtown;
    var h = hashStr(b.id + '|style|' + seed);
    function pc(arr, salt) { return arr[(h + salt) % arr.length]; }
    var styleSeed = (h % 900000) + 100000;
    while (usedStyleSeeds.has(styleSeed)) styleSeed = styleSeed >= 999999 ? 100000 : styleSeed + 1;
    usedStyleSeeds.add(styleSeed);
    var facade = pc(pal.facade, 1), roof = pc(pal.roof, 2);
    if (kind === 'house' || kind === 'apartment') roof = pc(['garden', 'tank', 'flat'], 3);
    if (kind === 'factory' || kind === 'warehouse') roof = 'saw';
    if (kind === 'parking') roof = 'flat';
    if (b.landmark) roof = pc(['spire', 'setback', 'spire'], 4);
    return {
      facade: facade, base: pc(pal.base, 5), accent: pc(pal.accent, 6), trim: pc(pal.trim, 7), lit: pc(pal.lit, 8),
      seed: styleSeed, window: pc(pal.window, 9),
      storefront: kind !== 'warehouse' && kind !== 'factory' && kind !== 'house' && kind !== 'parking',
      signText: b.name, signColor: pc(pal.accent, 10), roof: roof
    };
  }
  var kindCounter = 0;
  // 建筑是否单独绘制与能否进入互不依赖。各层共用楼梯井、门牌和入口。
  function registerFloors(b,production,design){
    catalog.register(b,production,design);
    b.enterable=true;
    b.complex=b.kind==='mall' && (b.marina || b.district==='downtown' ||
      b.district==='sail-city' && b.use==='mall' && b.floorCount>=5);
    b.floors=makeFloors(b,b.floorCount,b.kind,b.use);
    // 楼层平面和建筑资料都以井道中心定位。单层街铺没有虚构的电梯或楼梯。
    var thin=b.infill || b.complex || b.w<8 || b.d<8;
    var size=thin && !b.complex?1:2;
    var top=thin?0:Math.max(1,Math.min(b.d-5,Math.floor(b.d/2)-3));
    function coreAt(gx){
      var x=b.x0+gx+size/2,y=b.y0+top+size/2;
      return {x:x,y:y,wx:x*TILE,wz:y*TILE,w:size,h:size,gx:gx,gy:top};
    }
    b.core=b.floorCount>1?{
      elevator:coreAt(thin?0:b.w-3),
      stairs:coreAt(thin?b.w-size:1)
    }:null;
    b.elevator=b.core && b.core.elevator;
    b.floors.forEach(function (f) {
      f.height=FLOOR_H; f.y=f.level*FLOOR_H; f.buildingId=b.id; f.buildingName=b.name;
    });
    var e=b.entrance;
    e.wx=(e.x+.5)*TILE;e.wz=(e.y+.5)*TILE;
    entranceSet.add(e.x+','+e.y);
  }
  function createBuilding(spec) {
    var x0 = spec.x0, y0 = spec.y0, x1 = spec.x1, y1 = spec.y1;
    var district = districtAt(x0, y0);
    if (!district) throw new Error('building outside district: ' + spec.name);
    var id = 'bld-' + district.id + '-' + String(++kindCounter).padStart(3, '0');
    var name = uniqueBuildingName(spec.name);
    var b = {
      id: id, name: name, kind: spec.kind, use: spec.use || spec.kind, district: district.id,
      x0: x0, y0: y0, x1: x1, y1: y1, w: x1 - x0 + 1, d: y1 - y0 + 1,
      cx: (x0 + x1) / 2, cy: (y0 + y1) / 2,
      footprint: [{ x: x0, z: y0 }, { x: x1 + 1, z: y0 }, { x: x1 + 1, z: y1 + 1 }, { x: x0, z: y1 + 1 }],
      floorCount: spec.floors, height: spec.floors * FLOOR_H, baseY: 0, floorHeight: FLOOR_H,
      landmark: !!spec.landmark, floors: [], entrance: spec.entrance, style: null, core: null, elevator: null
    };
    b.style = makeStyle(b, spec.kind, district.id, spec.seed || 1);
    registerFloors(b,'standard');
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      ground[y][x] = '#';
      buildingOcc[maskIndex(x, y)] = buildings.length;
    }
    buildings.push(b);
    return b;
  }

  var DOWNTOWN_LOW = [
    ['中环金融大厦', 'office', 'finance', 10, 10, 20], ['远东海运大厦', 'office', 'finance', 8, 8, 7], ['启明资本中心', 'office', 'finance', 10, 10, 19],
    ['北辰保险大楼', 'office', 'finance', 8, 8, 6], ['云谷科技大厦', 'office', 'tech', 10, 10, 23], ['汇丰贸易中心', 'office', 'trade', 8, 8, 7],
    ['东岸传媒大厦', 'office', 'media', 10, 10, 15], ['天衡律师楼', 'office', 'law', 8, 8, 6], ['星桥咨询中心', 'office', 'consulting', 8, 8, 9],
    ['都会广场', 'mall', 'mall', 16, 14, 7], ['中城购物中心', 'mall', 'mall', 16, 14, 7], ['金廊商业体', 'mall', 'mall', 14, 12, 6], ['银河百货', 'mall', 'mall', 14, 12, 5],
    ['君悦酒店', 'hotel', 'hotel', 9, 9, 8], ['中央商务酒店', 'hotel', 'hotel', 9, 9, 7], ['蓝塔酒店', 'hotel', 'hotel', 9, 9, 9], ['东港商务酒店', 'hotel', 'hotel', 9, 9, 6],
    ['中央停车楼', 'parking', 'parking', 8, 8, 5], ['金融城立体车库', 'parking', 'parking', 8, 8, 6], ['市民停车楼', 'parking', 'parking', 8, 8, 4],
    ['环球金融大厦', 'office', 'finance', 8, 8, 12], ['东盛银行大楼', 'office', 'finance', 8, 8, 11], ['中天证券大厦', 'office', 'finance', 10, 10, 16],
    ['云帆科技中心', 'office', 'tech', 8, 8, 9], ['金穗保险大厦', 'office', 'finance', 8, 8, 8], ['恒信会计大楼', 'office', 'consulting', 8, 8, 7],
    ['时代广场', 'mall', 'mall', 16, 12, 6], ['中央商场', 'mall', 'mall', 14, 12, 5],
    ['皇冠酒店', 'hotel', 'hotel', 9, 9, 10], ['中央公园酒店', 'hotel', 'hotel', 9, 9, 9], ['银座酒店', 'hotel', 'hotel', 9, 9, 8],
    ['东区立体车库', 'parking', 'parking', 8, 8, 6]
  ];
  var COMMERCIAL = [
    ['南城百货', 'mall', 'mall', 10, 10, 4], ['新天地购物中心', 'mall', 'mall', 10, 10, 5], ['星河广场', 'mall', 'mall', 10, 10, 3],
    ['潮流汇', 'mall', 'mall', 10, 10, 4], ['星光影城', 'mall', 'cinema', 10, 10, 3],
    ['拾光书店', 'shop', 'retail', 6, 6, 2], ['霓虹唱片行', 'shop', 'retail', 6, 6, 1], ['山海茶铺', 'shop', 'restaurant', 6, 6, 2],
    ['半岛烘焙', 'shop', 'restaurant', 6, 6, 1], ['城市集市', 'shop', 'market', 6, 6, 2], ['白鹭花店', 'shop', 'retail', 6, 6, 1],
    ['夜航面馆', 'shop', 'restaurant', 6, 6, 2], ['红砖披萨', 'shop', 'restaurant', 6, 6, 1],
    ['创意工坊', 'office', 'creative', 8, 8, 4], ['广告产业园', 'office', 'media', 8, 8, 5], ['商汇大厦', 'office', 'office', 8, 8, 6], ['东街写字楼', 'office', 'office', 8, 8, 7],
    ['商旅酒店', 'hotel', 'hotel', 8, 8, 5], ['青年旅舍', 'hotel', 'hostel', 8, 8, 6], ['霓虹酒店', 'hotel', 'hotel', 8, 8, 7],
    ['商业街停车楼', 'parking', 'parking', 8, 8, 3], ['南城车库', 'parking', 'parking', 8, 8, 4], ['影院停车楼', 'parking', 'parking', 8, 8, 5], ['步行街停车楼', 'parking', 'parking', 8, 8, 4]
  ];
  var RES_WEST = [
    ['梧桐里 1 号', 'house', 'house', 4, 4, 2], ['青石巷 3 号', 'house', 'house', 4, 4, 2], ['榆树湾 5 号', 'house', 'house', 4, 4, 2],
    ['白墙弄 7 号', 'house', 'house', 4, 4, 2], ['桂花坊 9 号', 'house', 'house', 4, 4, 2], ['河畔小筑', 'house', 'house', 5, 5, 2],
    ['柳荫人家', 'house', 'house', 5, 4, 2], ['竹篱小院', 'house', 'house', 4, 4, 2], ['石库门 12 号', 'house', 'house', 5, 5, 2], ['晚风巷 15 号', 'house', 'house', 4, 4, 2],
    ['西岸公寓 A 座', 'apartment', 'apartment', 8, 8, 4], ['西岸公寓 B 座', 'apartment', 'apartment', 8, 8, 3], ['松林公寓', 'apartment', 'apartment', 8, 8, 5],
    ['月桂公寓', 'apartment', 'apartment', 8, 8, 4], ['青禾公寓', 'apartment', 'apartment', 8, 8, 3], ['白榆公寓', 'apartment', 'apartment', 8, 8, 4], ['西城雅苑', 'apartment', 'apartment', 8, 8, 5],
    ['西城小学', 'school', 'school', 10, 8, 3], ['青石中学', 'school', 'school', 10, 8, 3],
    ['西岸社区诊所', 'civic', 'clinic', 8, 8, 2], ['青石卫生站', 'civic', 'clinic', 8, 8, 2], ['榆树湾护理站', 'civic', 'clinic', 8, 8, 2]
  ];
  var RES_MID = [
    ['云杉里 2 号', 'house', 'house', 4, 4, 2], ['红瓦巷 4 号', 'house', 'house', 4, 4, 2], ['南巷 6 号', 'house', 'house', 4, 4, 2],
    ['柿子树胡同 8 号', 'house', 'house', 4, 4, 2], ['中城小院', 'house', 'house', 5, 5, 2], ['林语人家', 'house', 'house', 5, 4, 2],
    ['半山居', 'house', 'house', 4, 4, 2], ['春晓里 11 号', 'house', 'house', 4, 4, 2],
    ['中城公寓 A 座', 'apartment', 'apartment', 8, 8, 4], ['中城公寓 B 座', 'apartment', 'apartment', 8, 8, 3], ['林语公寓', 'apartment', 'apartment', 8, 8, 5],
    ['南巷公寓', 'apartment', 'apartment', 8, 8, 4], ['晨光公寓 A 座', 'apartment', 'apartment', 8, 8, 3], ['晨光公寓 B 座', 'apartment', 'apartment', 8, 8, 4],
    ['云杉公寓', 'apartment', 'apartment', 8, 8, 5], ['白桦公寓', 'apartment', 'apartment', 8, 8, 3], ['青年公寓', 'apartment', 'apartment', 8, 8, 4], ['中城雅苑', 'apartment', 'apartment', 8, 8, 5],
    ['中城实验学校', 'school', 'school', 10, 8, 3], ['南巷小学', 'school', 'school', 10, 8, 2], ['云杉中学', 'school', 'school', 10, 8, 3],
    ['中城社区卫生中心', 'civic', 'clinic', 8, 8, 3], ['南巷诊所', 'civic', 'clinic', 8, 8, 2], ['晨光护理站', 'civic', 'clinic', 8, 8, 2]
  ];
  var CIVIC = [
    ['市民服务中心', 'civic', 'government', 8, 8, 4], ['城市图书馆', 'civic', 'library', 8, 8, 3], ['自然博物馆', 'civic', 'museum', 8, 8, 4],
    ['市政档案馆', 'civic', 'archive', 8, 8, 5], ['青少年活动中心', 'civic', 'youth', 8, 8, 3], ['城市音乐厅', 'civic', 'theatre', 8, 8, 3], ['规划展览馆', 'civic', 'museum', 8, 8, 2],
    ['中央医院', 'hospital', 'hospital', 10, 10, 5], ['市急救中心', 'hospital', 'emergency', 8, 8, 4],
    ['第二小学', 'school', 'school', 10, 8, 3], ['城市体育馆', 'school', 'gym', 10, 8, 2],
    ['公共停车楼', 'parking', 'parking', 8, 8, 4], ['公园地下车库', 'parking', 'parking', 8, 8, 3], ['文化中心车库', 'parking', 'parking', 8, 8, 5]
  ];
  var INDUSTRIAL = [
    ['远航机械厂', 'factory', 'factory', 14, 10, 2], ['东岭轴承厂', 'factory', 'factory', 14, 10, 1], ['铁桥铸造厂', 'factory', 'factory', 14, 10, 2],
    ['南站车辆厂', 'factory', 'factory', 14, 10, 2], ['恒力电机厂', 'factory', 'factory', 14, 10, 1], ['金光电子厂', 'factory', 'factory', 14, 10, 2],
    ['宏达五金厂', 'factory', 'factory', 14, 10, 1], ['长风设备厂', 'factory', 'factory', 14, 10, 2], ['新城建材厂', 'factory', 'factory', 14, 10, 1], ['南湾造船厂', 'factory', 'factory', 14, 10, 2],
    ['南站物流仓', 'warehouse', 'logistics', 12, 10, 2], ['远航物流园', 'warehouse', 'logistics', 12, 10, 2], ['恒温仓储中心', 'warehouse', 'warehouse', 12, 10, 1],
    ['粮油储备库', 'warehouse', 'warehouse', 12, 10, 2], ['集装箱堆场 A 区', 'warehouse', 'container', 12, 10, 1], ['集装箱堆场 B 区', 'warehouse', 'container', 12, 10, 1],
    ['货运中转仓', 'warehouse', 'logistics', 12, 10, 2], ['冷链仓库', 'warehouse', 'cold', 12, 10, 1], ['电商分拨中心', 'warehouse', 'logistics', 12, 10, 2], ['保税仓库', 'warehouse', 'bonded', 12, 10, 1],
    ['工业园停车楼', 'parking', 'parking', 10, 8, 3], ['货车停车场', 'parking', 'truck', 10, 8, 4], ['物流车库', 'parking', 'parking', 10, 8, 3],
    ['工业园管委会', 'office', 'government', 8, 8, 3], ['货运调度中心', 'office', 'logistics', 8, 8, 4], ['供应链大厦', 'office', 'office', 8, 8, 5]
  ];
  var WATERFRONT = [
    ['三号泊位仓库', 'warehouse', 'port', 12, 10, 2], ['五号泊位仓库', 'warehouse', 'port', 12, 10, 1], ['冷链物流仓', 'warehouse', 'cold', 12, 10, 2],
    ['水产品冷库', 'warehouse', 'cold', 12, 10, 1], ['港区保税仓', 'warehouse', 'bonded', 12, 10, 2], ['集装箱堆场', 'warehouse', 'container', 12, 10, 1], ['海运仓库', 'warehouse', 'port', 12, 10, 2],
    ['东港水产市场', 'shop', 'market', 6, 6, 2], ['渔人码头餐厅', 'shop', 'restaurant', 6, 6, 2], ['海风咖啡', 'shop', 'restaurant', 6, 6, 1],
    ['港湾集市', 'shop', 'market', 6, 6, 2], ['船具商店', 'shop', 'retail', 6, 6, 1],
    ['港务大楼', 'civic', 'port', 8, 8, 3], ['海关查验中心', 'civic', 'customs', 8, 8, 2], ['渡轮候船厅', 'civic', 'ferry', 8, 8, 2],
    ['港湾酒店', 'hotel', 'hotel', 8, 9, 6], ['海员之家', 'hotel', 'hostel', 8, 9, 5], ['海景旅舍', 'hotel', 'hostel', 8, 9, 4],
    ['码头停车楼', 'parking', 'parking', 8, 8, 3], ['港区车库', 'parking', 'parking', 8, 8, 4]
  ];

  function specsFrom(rows, districtId) {
    return rows.map(function (r, i) {
      return { name: r[0], kind: r[1], use: r[2], fw: r[3], fd: r[4], floors: r[5], pref: ['W', 'S', 'E', 'N'][i % 4], district: districtId };
    });
  }

  /* =========================================================
     建筑放置：从人行道反推轴对齐地块
     —— 不依赖规则街区；曲线路两侧都能长出大小/间距不一的地块
     ========================================================= */
  // Record only unbuilt terrain. The offline parcel fitter can then use the
  // exact same coastline, setbacks, transit boxes and bridge support mask.
  const lotsSource=typeof TIDE_PARCELS!=='undefined'?TIDE_PARCELS:null;
  const virgin=globalThis.TidePlanning?ground.map(r=>r.slice()):null;
  var prefixW = COLS + 1;
  var prefix = new Int32Array(prefixW * (ROWS + 1));
  if(!lotsSource)for (var py = 0; py < ROWS; py++) for (var px = 0; px < COLS; px++) {
    var blocked = (isNew(px, py) && !reserved[py*COLS+px] && !structureMask[py*COLS+px] && (ground[py][px] === 'c' || ground[py][px] === 'z' || ground[py][px] === 'g')) ? 0 : 1;
    prefix[(py + 1) * prefixW + (px + 1)] = blocked + prefix[py * prefixW + (px + 1)] + prefix[(py + 1) * prefixW + px] - prefix[py * prefixW + px];
  }
  function rectFree(x0, y0, x1, y1) {
    if (x0 < 0 || y0 < 0 || x1 >= COLS || y1 >= ROWS) return false;
    var a = prefix[y0 * prefixW + x0], b = prefix[y0 * prefixW + (x1 + 1)];
    var c = prefix[(y1 + 1) * prefixW + x0], d = prefix[(y1 + 1) * prefixW + (x1 + 1)];
    return d - b - c + a === 0;
  }
  var sidewalkCells = [];
  if(!lotsSource)for (var yy = 0; yy < ROWS; yy++) for (var xx = 0; xx < COLS; xx++) {
    if (xx>0 && yy>0 && xx<COLS-1 && yy<ROWS-1 && !reserved[yy*COLS+xx] && ground[yy][xx] === 'y') sidewalkCells.push([xx, yy]);
  }
  var candCache = {};
  function candidatesFor(w, d) {
    var key = w + 'x' + d;
    if (candCache[key]) return candCache[key];
    var out = {};
    for (var i = 0; i < sidewalkCells.length; i++) {
      var ex = sidewalkCells[i][0], ey = sidewalkCells[i][1];
      var dirs = ['W', 'E', 'N', 'S'];
      for (var q = 0; q < 4; q++) {
        var dir = dirs[q], x0, y0, x1, y1;
        if (dir === 'W') { x0 = ex + 1; x1 = x0 + w - 1; y0 = ey - Math.floor((d - 1) / 2); y1 = y0 + d - 1; }
        else if (dir === 'E') { x1 = ex - 1; x0 = x1 - w + 1; y0 = ey - Math.floor((d - 1) / 2); y1 = y0 + d - 1; }
        else if (dir === 'N') { y0 = ey + 1; y1 = y0 + d - 1; x0 = ex - Math.floor((w - 1) / 2); x1 = x0 + w - 1; }
        else { y1 = ey - 1; y0 = y1 - d + 1; x0 = ex - Math.floor((w - 1) / 2); x1 = x0 + w - 1; }
        if (x0 < 1 || y0 < 1 || x1 > COLS - 2 || y1 > ROWS - 2) continue;
        var d0 = districtAt(x0, y0);
        if (!d0 || d0.id === 'oldtown') continue;
        if (!rectFree(x0, y0, x1, y1)) continue;
        var d1 = districtAt(x1, y0), d2 = districtAt(x0, y1), d3 = districtAt(x1, y1);
        if (!d1 || !d2 || !d3 || d1.id !== d0.id || d2.id !== d0.id || d3.id !== d0.id) continue;
        if(districtAt(ex,ey)!==d0) continue;
        var ds=out[d0.id] || (out[d0.id]=[]);
        ds.push({ x0:x0, y0:y0, x1:x1, y1:y1, ex:ex, ey:ey, dir:dir, district:d0.id, w:w, d:d });
      }
    }
    candCache[key] = out;
    return out;
  }
  function canPlaceCandidate(c) {
    if (entranceSet.has(c.ex + ',' + c.ey)) return false;
    if (!isNew(c.ex, c.ey) || ground[c.ey][c.ex] !== 'y') return false;
    if (curbDistance[maskIndex(c.ex,c.ey)] > 1.9) return false;
    for (var y = c.y0; y <= c.y1; y++) for (var x = c.x0; x <= c.x1; x++) {
      if (buildingOcc[maskIndex(x, y)] !== -1 || districtGrid[y*COLS+x]!==districtById[c.district].index) return false;
      var ch = ground[y][x];
      if (ch !== 'c' && ch !== 'z' && ch !== 'g') return false;
    }
    return true;
  }

  function sizeOptions(spec) {
    var list = [[spec.fw, spec.fd]];
    var k = spec.kind;
    if (k === 'factory') list = list.concat([[14, 10], [12, 10], [10, 8], [8, 8]]);
    else if (k === 'warehouse') list = list.concat([[12, 10], [10, 8], [8, 8]]);
    else if (k === 'mall') {
      if(spec.district==='downtown')list=list.concat([[14,12],[12,12],[12,10]]);
      list=list.concat([[10,10],[10,8],[8,8]]);
    }
    else if (k === 'hospital') list = list.concat([[10, 10], [8, 8]]);
    else if (k === 'school') list = list.concat([[10, 8], [8, 8]]);
    else if (k === 'hotel') list = list.concat([[9, 9], [8, 8]]);
    else if (k === 'tower') list = list.concat([[10, 12], [10, 10], [9, 9], [8, 8]]);
    else if (k === 'house') list = list.concat([[4, 4], [5, 4], [4, 5]]);
    else if (k === 'shop') list = list.concat([[6, 6], [5, 5]]);
    else if (k === 'office' || k === 'apartment') list = list.concat([[8, 8], [7, 7], [6, 6]]);
    else list = list.concat([[8, 8], [6, 6]]);
    var seen = {}, out = [];
    list.forEach(function (s) {
      var kk = s[0] + 'x' + s[1];
      if (!seen[kk]) { seen[kk] = 1; out.push(s); }
    });
    return out;
  }

  var towerCenters = [];
  // 大型商场围绕中央站、北站与商务区主街成组布置，主入口尽量靠近人流。
  var retailAnchors={'都会广场':[291,132],'中城购物中心':[264,128],'银河百货':[325,104],
    '金廊商业体':[273,64],'时代广场':[239,49],'中央商场':[301,87]};
  function findCandidate(spec, towerOpts) {
    var sizes = sizeOptions(spec);
    for (var s = 0; s < sizes.length; s++) {
      var w = sizes[s][0], d = sizes[s][1];
      var list = candidatesFor(w, d)[spec.district] || [];
      if (!list.length) continue;
      var start = hashStr(spec.name + '|' + spec.kind + '|' + w + 'x' + d) % list.length;
      var anchor=retailAnchors[spec.name];
      if(anchor){
        // 排序副本。候选表由同规格的所有地块共享，不可原地修改。
        list=list.map(function(c){return {c:c,d:(c.ex-anchor[0])**2+(c.ey-anchor[1])**2};})
          .sort(function(a,b){return a.d-b.d;}).map(function(item){return item.c;});
        start=0;
      }
      for (var pass = 0; pass < 2; pass++) {
        var minDist = towerOpts ? (pass === 0 ? 17 : 10) : 0;
        for (var k = 0; k < list.length; k++) {
          var c = list[(start + k) % list.length];
          if (c.district !== spec.district) continue;
          var setback=Math.hypot(Math.max(0,c.x0-99),Math.max(0,c.y0-94));
          if (setback<13 && spec.floors>2 || setback<28 && spec.floors>4) continue;
          if (towerOpts && minDist > 0) {
            var cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
            var tooClose = towerCenters.some(function (t) { return Math.hypot(t.x - cx, t.y - cy) < minDist; });
            if (tooClose) continue;
          }
          if (!canPlaceCandidate(c)) continue;
          return { x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1, entrance: { x: c.ex, y: c.ey, dir: c.dir, wx: (c.ex + 0.5) * TILE, wz: (c.ey + 0.5) * TILE } };
        }
      }
    }
    return null;
  }

  var TOWER_SPECS = [
    { name: '环贸中心', district: 'downtown', fw: 10, fd: 12, floors: 30, kind: 'tower', use: 'finance', landmark: true },
    { name: '曙光塔', district: 'downtown', fw: 10, fd: 10, floors: 28, kind: 'tower', use: 'observation', landmark: true },
    { name: '银河广场', district: 'downtown', fw: 10, fd: 10, floors: 27, kind: 'tower', use: 'mixed', landmark: true },
    { name: '铁港大厦', district: 'downtown', fw: 10, fd: 10, floors: 26, kind: 'tower', use: 'finance', landmark: true },
    { name: '市政塔', district: 'downtown', fw: 10, fd: 10, floors: 25, kind: 'tower', use: 'civic', landmark: true },
    { name: '南湾酒店', district: 'downtown', fw: 10, fd: 10, floors: 24, kind: 'tower', use: 'hotel', landmark: true },
    { name: '滨江国际中心', district: 'downtown', fw: 10, fd: 10, floors: 22, kind: 'tower', use: 'finance', landmark: false },
    { name: '北岸银行大厦', district: 'downtown', fw: 10, fd: 10, floors: 18, kind: 'tower', use: 'finance', landmark: false },
    { name: '云际金融中心', district: 'downtown', fw: 10, fd: 10, floors: 16, kind: 'tower', use: 'finance', landmark: false },
    { name: '中央广播塔', district: 'downtown', fw: 10, fd: 10, floors: 14, kind: 'tower', use: 'media', landmark: false },
    { name: '商汇中心', district: 'commercial', fw: 10, fd: 12, floors: 15, kind: 'office', use: 'retail', landmark: false },
    { name: '东港大酒店', district: 'waterfront', fw: 10, fd: 10, floors: 16, kind: 'hotel', use: 'hotel', landmark: false }
  ];

  TOWER_SPECS.push(
    {name:'白帆之门',district:'sail-city',fw:12,fd:12,floors:26,kind:'tower',use:'hotel',landmark:true},
    {name:'航海中心',district:'sail-city',fw:12,fd:10,floors:20,kind:'tower',use:'office',landmark:true},
    {name:'揽月湾酒店',district:'cape-strand',fw:10,fd:10,floors:14,kind:'hotel',use:'hotel',landmark:true}
  );
  var failures = [];
  if(!region){
  TOWER_SPECS.forEach(function (t) {
    var c = findCandidate(t, true);
    if (!c) { failures.push({ district: t.district, name: t.name, reason: 'no tower lot' }); return; }
    createBuilding({ name: t.name, kind: t.kind, use: t.use, floors: t.floors, x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1, entrance: c.entrance, landmark: t.landmark, seed: hashStr(t.name) });
    towerCenters.push({ x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2 });
  });

  var GENERIC = [
    { district: 'downtown', specs: specsFrom(DOWNTOWN_LOW, 'downtown'), seed: 0x111001 },
    { district: 'commercial', specs: specsFrom(COMMERCIAL, 'commercial'), seed: 0x222002 },
    { district: 'residential-west', specs: specsFrom(RES_WEST, 'residential-west'), seed: 0x333003 },
    { district: 'residential-mid', specs: specsFrom(RES_MID, 'residential-mid'), seed: 0x444004 },
    { district: 'civic-park', specs: specsFrom(CIVIC, 'civic-park'), seed: 0x555005 },
    { district: 'industrial', specs: specsFrom(INDUSTRIAL, 'industrial'), seed: 0x666006 },
    { district: 'waterfront', specs: specsFrom(WATERFRONT, 'waterfront'), seed: 0x777007 }
  ];

  /* 大门对准真实街道。岛上有独立的生活圈，客运、酒店、社区设施随街区分布。 */
  var islandLots = {
    'sail-north': [
      ['白帆中学','school','school',12,10,4],['北角诊所','hospital','clinic',9,9,3],
      ['云湾公寓','apartment','apartment',10,10,8],['帆影花园','apartment','apartment',10,8,6],
      ['山茶小筑','house','house',6,6,2],['北岸书屋','shop','retail',7,7,2],
      ['白鹭幼儿园','school','school',9,9,3],['镜水楼','apartment','apartment',8,8,5],
      ['湖景阁','apartment','apartment',8,8,6],['亭仔茶室','shop','restaurant',6,6,1],
      ['航海学堂','school','school',10,8,4],['船长之家','house','house',6,6,3],
      ['风铃公馆','apartment','apartment',8,8,6],['北角社区中心','civic','civic',8,8,3],
      ['文澜居','apartment','apartment',9,9,6],['水湾别院','house','house',6,6,2]
    ],
    'sail-city': [
      ['国际帆船会馆','civic','civic',12,10,4],['双子广场','mall','mall',12,12,6],
      ['海风美术馆','civic','museum',10,10,4],['星岸中心','office','media',10,8,10],
      ['夏湾酒店','hotel','hotel',9,9,9],['远洋会展馆','mall','mall',14,10,4],
      ['水上剧场','mall','cinema',10,10,3],['深蓝创意园','office','creative',10,8,7],
      ['潮汐百货','mall','mall',12,10,5],['桥东旅店','hotel','hotel',8,8,7],
      ['沿海商会','office','finance',8,8,8],['东岛音乐厅','civic','museum',10,10,4],
      ['帆影西餐厅','shop','restaurant',8,8,2],['滩头市集','shop','market',6,6,2],
      ['新港书局','shop','retail',6,6,3],['双岛行旅','hotel','hotel',9,9,7],
      ['海运保险中心','office','finance',9,9,8],['水晶购物廊','mall','mall',10,8,4],
      ['西岸联营社','office','trade',8,8,6],['扬帆车库','parking','parking',10,8,4],
      ['帆影餐室','shop','restaurant',7,7,2],['观海钟表行','shop','retail',6,6,2],
      ['蓝湾冰室','shop','restaurant',6,6,1],['海豚书店','shop','retail',6,6,2]
    ],
    'sail-quay': [
      ['双岛客运站','civic','ferry',12,10,3],['海图档案馆','civic','museum',10,9,4],
      ['旧船帆仓','warehouse','port',10,8,1],['海员俱乐部','hotel','hostel',9,9,5],
      ['游艇会馆','civic','port',8,8,3],['海鲜交易行','shop','market',8,8,2],
      ['铜锚酒家','shop','restaurant',7,7,2],['南岸气象站','civic','civic',8,8,4],
      ['航标工作室','office','creative',8,8,3],['桅杆修配行','warehouse','port',10,8,2],
      ['海港冷藏库','warehouse','cold',10,8,1],['帆影船具行','shop','retail',6,6,2]
    ],
    'cape-village': [
      ['渔村小学','school','school',10,9,3],['晒网场市集','shop','market',8,8,2],
      ['海盐工坊','shop','retail',7,7,2],['鹭湾卫生站','hospital','clinic',8,8,2],
      ['村口民宿','hotel','hostel',8,8,3],['老船长客栈','hotel','hostel',8,8,3],
      ['榕树头茶馆','shop','restaurant',7,7,2],['渔家饭店','shop','restaurant',6,6,2],
      ['灯船小院','house','house',6,6,2],['鹭湾戏台','civic','civic',9,8,2],
      ['红瓦人家','house','house',6,6,2],['小舟记','shop','retail',6,6,1],
      ['虾酱铺','shop','retail',6,6,1],['临海公寓','apartment','apartment',8,8,4],
      ['百年饼家','shop','restaurant',6,6,2],['渔火小楼','house','house',6,6,3],
      ['贝壳里','house','house',6,6,2],['白墙院','house','house',6,6,2],
      ['老码头旅舍','hotel','hostel',9,9,4],['同兴鱼行','shop','market',6,6,2]
    ],
    'cape-park': [
      ['湿地教育馆','civic','museum',10,10,3],['青岬图书馆','civic','library',10,8,3],
      ['观鸟站','civic','civic',8,8,2],['海洋研究院','school','school',12,10,4],
      ['青岬卫生院','hospital','clinic',9,9,3],['望海茶座','shop','restaurant',6,6,2],
      ['山海自然馆','civic','museum',10,10,3],['小岛美术教室','school','school',8,8,3]
    ],
    'cape-strand': [
      ['灯塔酒店','hotel','hotel',10,10,8],['潮声旅社','hotel','hostel',8,8,4],
      ['假日广场','mall','mall',12,10,4],['望潮剧院','mall','cinema',10,8,3],
      ['海风街市','shop','market',8,8,2],['渡口甜品屋','shop','restaurant',6,6,2],
      ['听浪咖啡','shop','restaurant',6,6,2],['帆布商行','shop','retail',7,7,2],
      ['南岬书店','shop','retail',6,6,2],['珊瑚海酒店','hotel','hotel',9,9,6],
      ['潮声唱片','shop','retail',7,7,1],['灯塔纪念馆','civic','museum',8,8,3],
      ['青岬剧团','office','creative',8,8,3],['礁石海味','shop','restaurant',6,6,2]
    ]
  };
  Object.keys(islandLots).forEach(function(id) {
    GENERIC.push({district:id,specs:specsFrom(islandLots[id],id)});
  });

  GENERIC.forEach(function (g) {
    if(g.district==='downtown')g.specs.sort(function(a,b){return Number(b.kind==='mall')-Number(a.kind==='mall');});
    g.specs.forEach(function (spec, i) {
      var c = findCandidate(spec, false);
      if (!c) { failures.push({ district: g.district, name: spec.name, kind: spec.kind, fw: spec.fw, fd: spec.fd }); return; }
      createBuilding({ name: spec.name, kind: spec.kind, use: spec.use, floors: spec.floors, x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1, entrance: c.entrance, seed: hashStr(spec.name + '|' + i) });
    });
  });

  }
  var blocks = buildings.map(function (b, i) {
    return { id: 'lot-' + String(i + 1).padStart(3, '0'), district: b.district, kind: b.kind, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, w: b.w, d: b.d, area: b.w * b.d, zone: 'lot', buildingId: b.id };
  });

  /* 沿街连续排屋。按街区留不同的进深和间隙，保留公园、滨海步道及桥头的视野。
     沿街小楼外观合批，走进门后才实例化当前房间。 */
  var infill = [], infillOcc = new Int16Array(COLS * ROWS);
  infillOcc.fill(-1);
  var frontages = {
    'residential-west':[148,3,5], commercial:[168,3,5], downtown:[155,4,6],
    'residential-mid':[107,4,6], 'civic-park':[27,3,5], industrial:[55,5,8], waterfront:[77,4,6],
    'sail-north':[60,4,6], 'sail-city':[94,4,6], 'sail-quay':[49,4,6],
    'cape-village':[98,3,5], 'cape-park':[13,3,4], 'cape-strand':[52,4,6]
  };
  var frontageCount = {};
  function terrace(c, seed) {
    var zone= districtById[c.district], kind=zone.kind, rule=frontages[c.district];
    if(!rule || (frontageCount[c.district]||0)>=rule[0]) return false;
    if(!canPlaceCandidate(c)) return false;
    for(var y=c.y0;y<=c.y1;y++) for(var x=c.x0;x<=c.x1;x++)
      if(infillOcc[y*COLS+x]!==-1) return false;
    var low=kind==='residential' || c.district==='commercial', shed=kind==='industrial' || kind==='waterfront';
    var n=infill.length+1, storeys=shed?1+seed%2:kind==='downtown'?4+seed%5:low?2+seed%3:2+seed%2;
    var setback=Math.hypot(Math.max(0,c.x0-99),Math.max(0,c.y0-94));
    if(setback<16)storeys=1+(seed%2);
    else if(setback<34)storeys=Math.min(3,storeys);
    var b={
      id:'infill-'+String(n).padStart(4,'0'), name:zone.name+'街屋 '+n,
      kind:shed?'warehouse':kind==='residential'?'house':'shop', use:shed?'annex':low?'terrace':'shopfront',
      district:c.district, dir:c.dir, x0:c.x0, y0:c.y0, x1:c.x1, y1:c.y1, w:c.w,d:c.d,
      cx:(c.x0+c.x1)/2,cy:(c.y0+c.y1)/2,
      footprint:[{x:c.x0,z:c.y0},{x:c.x1+1,z:c.y0},{x:c.x1+1,z:c.y1+1},{x:c.x0,z:c.y1+1}],
      floorCount:storeys,floors:[],height:storeys*FLOOR_H,baseY:0,floorHeight:FLOOR_H,
      landmark:false,infill:true,entrance:{x:c.ex,y:c.ey,dir:c.dir}
    };
    b.style=makeStyle(b,b.kind,b.district,seed);
    for(var y=c.y0;y<=c.y1;y++) for(var x=c.x0;x<=c.x1;x++){
      ground[y][x]='#'; infillOcc[y*COLS+x]=infill.length;
    }
    registerFloors(b,'standard');
    infill.push(b);
    frontageCount[c.district]=(frontageCount[c.district]||0)+1;
    return true;
  }
  if(!region)(function growFrontages(){
    var rng=mulberry32(WORLD_SEED);
    var lots=shuffle(sidewalkCells.slice(),rng);
    for(var i=0;i<lots.length;i++) {
      var ax=lots[i][0],ay=lots[i][1],d=districtAt(ax,ay),rule=d && frontages[d.id];
      if(!rule || (frontageCount[d.id]||0)>=rule[0]) continue;
      var dx=0,dy=0;
      /* 人行道宽度随道路等级变化，在街墙一侧找门面。 */
      for (var k=1;k<=3 && !dx && !dy;k++){
        if(ground[ay][ax-k]==='=' && ground[ay][ax+1]!=='y') dx=1;
        else if(ground[ay][ax+k]==='=' && ground[ay][ax-1]!=='y') dx=-1;
        else if(ground[ay-k] && ground[ay-k][ax]==='=' && ground[ay+1][ax]!=='y') dy=1;
        else if(ground[ay+k] && ground[ay+k][ax]==='=' && ground[ay-1][ax]!=='y') dy=-1;
      }
      if(!dx && !dy) continue;
      var seed=hashStr('row|'+ax+','+ay);
      var w=rule[1]+seed%3, h=rule[2]+((seed>>>4)%3);
      for(var j=0;j<3+(seed%3);j++) {
        var ex=ax+(dx?0:j*w),ey=ay+(dx?j*w:0);
        if(ex<1 || ey<1 || ex>=COLS-1 || ey>=ROWS-1 || reserved[ey*COLS+ex] || ground[ey][ex]!=='y') break;
        var x0=ex+(dx<0?-h:dx>0?1:-Math.floor(w/2)),y0=ey+(dy<0?-h:dy>0?1:-Math.floor(w/2));
        var x1=x0+(dx?h:w)-1,y1=y0+(dx?w:h)-1;
        if(!rectFree(x0,y0,x1,y1) || districtAt(x0,y0)!==d || districtAt(x1,y1)!==d) break;
        var c={x0:x0,y0:y0,x1:x1,y1:y1,w:x1-x0+1,d:y1-y0+1,ex:ex,ey:ey,district:d.id,
          dir:dx>0?'W':dx<0?'E':dy>0?'N':'S'};
        if(!terrace(c,seed+j*13)) break;
      }
    }
  })();
  // Replay addresses in the original order so apartment tenants, office
  // schedules, damage records and building links survive the new shoreline.
  if(region)for(const row of TIDE_DEEDS){
    const [id,name,kind,use,district,ox,oy,w,d,floorCount,ex,ey,dir,landmark,rowHouse,style]=row;
    const x0=Math.round(east(ox)),y0=Math.round(south(oy));
    const b={id,name,kind,use,district,x0,y0,w,d,x1:x0+w-1,y1:y0+d-1,
      floorCount,height:floorCount*FLOOR_H,floorHeight:FLOOR_H,baseY:0,
      entrance:{x:Math.round(east(ex)),y:Math.round(south(ey)),dir},dir,landmark,
      infill:rowHouse,style:{...style}};
    usedNames.add(name);usedStyleSeeds.add(style.seed);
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
  if(globalThis.TidePlanning)globalThis.TidePlanning({COLS,ROWS,buildings,infill,allBuildings,virgin,fringe,
    districtAt,districtGrid,structureMask,reserved,sidewalkCells,curbDistance,stationApproachAt,rectFree,worksite,isNew,roads});
  if(region&&globalThis.TidePlanning&&!lotsSource)return {districts,stations,railways,highways,bridges,interchanges,highwayRoutes,landforms};
  // Building setbacks also cover the track itself. Mark public paths
  // separately so a column may land under its own elevated deck.
  var parcelApproach=region?new Uint8Array(COLS*ROWS):null;
  if(region){
    const t=region.terminal;
    const b={id:t.id,name:t.name,kind:'civic',use:'terminal',airport:true,
      district:'sail-quay',floorCount:t.floors,height:t.storey*2+1.8,floorHeight:t.storey,baseY:0,
      x0:t.x0,y0:t.y0,w:t.w,d:t.d,x1:t.x0+t.w-1,y1:t.y0+t.d-1,
      landmark:true,entrance:{x:t.x0-1,y:t.y0+Math.floor(t.entranceV),dir:'W'}};
    b.style=makeStyle(b,b.kind,b.district,1204);
    registerFloors(b,'special','terminal');
    b.floors.forEach((f,i)=>{
      f.theme=i?'出发大厅 · 安检 · 候机':'到达大厅 · 行李提取';
      f.tenant=i?'出发  DEPARTURES':'到达  ARRIVALS';
      f.program=i?'lobby':'retail';f.label=(i+1)+'F';f.y=i*t.storey;f.height=t.storey;
    });
    buildings.push(b);allBuildings.push(b);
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
      usedNames.add(name);
      // 海角站外的街铺使用堤岸网格，碰撞、拆除和门牌查询都走同一份索引。
      if(x0<0||y0<0){
        shop.fringe=true;
        fringe.lots.push(shop);
      }else infill.push(shop);
      allBuildings.push(shop);
    }
    // The station, mall, workspaces and pier share one north/south axis.
    // Append after the legacy lots so saved addresses and layouts are stable.
    const m=region.marina;
    const centre={id:m.id,name:m.name,kind:'mall',use:'mall',marina:true,district:'sail-quay',
      x0:m.x0,y0:m.y0,w:m.w,d:m.d,x1:m.x0+m.w-1,y1:m.y0+m.d-1,
      floorCount:m.floors,floorHeight:m.storey,height:m.floors*m.storey,baseY:0,
      landmark:true,entrance:{x:Math.floor(m.axis),y:m.y0-1,dir:'N'}};
    centre.style={...makeStyle(centre,centre.kind,centre.district,709),roof:'setback',facade:'glass'};
    registerFloors(centre,'special','marina');
    const uses=['retail','retail','restaurant','office','office'];
    const levels=['轨道大堂 · 客运码头','潮集百货 · 中庭','换乘站厅 · 海景餐厅','航务办公 · 空中花园','湾区航运 · 会议中心'];
    centre.floors.forEach((f,i)=>{
      f.theme=f.tenant=levels[i];f.program=uses[i];f.label=(i+1)+'F';
      f.shops=undefined;
      if(i>=3)f.work={type:i===3?'desks':'meeting',sector:'finance',program:f.program,
        theme:f.theme,tenant:f.tenant};
    });
    buildings.push(centre);allBuildings.push(centre);
    // Keep the north station shaft, ceremonial plaza and the road under R03 clear.
    const bay={id:'xinwancheng',name:'新湾城',kind:'mall',use:'mall',newBay:true,district:'downtown',
      x0:585,y0:203,x1:653,y1:238,w:69,d:36,streetLevel:2,floorCount:7,
      floorHeight:FLOOR_H,height:5*FLOOR_H,baseY:0,landmark:true,entrance:{x:624,y:202,dir:'N'}};
    bay.style={...makeStyle(bay,bay.kind,bay.district,710),facade:'stone'};
    registerFloors(bay,'special','newBay');
    const tenants=[
      ['B2','retail','海风超市'],
      ['B1','retail','湾巷书市'],
      ['1F','lobby','到达花园'],
      ['2F','retail','声光工坊'],
      ['3F','restaurant','夜航食集'],
      ['4F','office','共享办公'],
      ['5F','office','运行中心']
    ];
    bay.floors.forEach((f,i)=>{
      const [label,program,theme]=tenants[i];
      Object.assign(f,{label,program,theme,tenant:theme,y:newBayFrame.heights[i],shops:undefined,
        work:i<5?undefined:{type:i===5?'desks':'meeting',sector:'tech',program,theme,tenant:theme}});
    });
    buildings.push(bay);allBuildings.push(bay);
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
  candCache = null;
  sidewalkCells = null;
  curbDistance = null;
  prefix = null;

  /* ---------- 巷弄 / 公园路径 / 滨水步道 ---------- */
  function isProtectedCell(x, y) {
    return ground[y][x] === '#' || ground[y][x] === '=' || ground[y][x] === 'y' || ground[y][x] === 'w2' || ground[y][x] === 'V';
  }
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
  if(region&&typeof newBayRoads!=='undefined'){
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
      if(region&&typeof newBayRoads!=='undefined'&&newBayRoads.ramp(x,z,1.02))return false;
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
        const baySpan=region&&typeof newBayRoads!=='undefined'&&newBayRoads.site(p.x,p.z);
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
    COLS: COLS, ROWS: ROWS, TILE: TILE, FLOOR_H: FLOOR_H, LEGACY: LEGACY, bounds: BOUNDS,
    drivingRoads:region&&typeof newBayRoads!=='undefined'?newBayRoads.network(roads):roads,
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
});
