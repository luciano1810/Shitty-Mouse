'use strict';
// 按街面通行图给剩余地块分配用途。先保留路肩、站口和门前通路，最后补齐零散空地。
function planOpenSpaces({region,COLS,ROWS,LEGACY,worksite,isNew,districtById,landGrid,districtGrid,
    bridgeGrid,reserved,indexAt,districtAt,fringe,highways,stations,bankMask,roadMask,sideMask,maskIndex,lakeBelt,
    shoreDistance,stationApproaches,stationApproachAt,waterRects,piers,ground,railMargins,beacons,buildings,entranceSet}){
  const {hashStr,mulberry32}=CityMath;
  const {FILL_KIND,pickFillKind,fillMeta}=PlotUses;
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
  const fillers=[];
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
    return f;
  }
  // 固定用途只占完整空地，不解除道路、入口和环湖步道的保护。
  if(region)for(const [kind,x,z,r,b,label] of JinghuSite.plots){
    if(!rectFillFree(x,z,r,b))continue;
    const f=createFiller(kind,x,z,r,b);
    if(!f)continue;
    f.jinghu=true;
    if(label){f.label=label;f.forecourt=JinghuSite.stadium;}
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
            if (fi < 0 || fillers[fi].jinghu || fillers[fi].marketCourt || fillers[fi].quayApron || fillers[fi].under || lighthouseGarden(x2,y2)) continue;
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
    const {painted,byKind}=counts();
    const kinds=Object.keys(byKind).length;
    const total=COLS*ROWS-LEGACY.w*LEGACY.h;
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
  let totals;
  function counts(){
    if(totals)return totals;
    const byKind={};
    let painted=0;
    for(const f of fillers){
      painted+=f.painted;
      const count=byKind[f.kind]??={count:0,area:0};
      count.count++;
      count.area+=f.area;
    }
    return totals={painted,byKind};
  }
  function fillKinds(){
    const {byKind}=counts();
    return Object.keys(FILL_KIND).filter(k=>byKind[k]).map(kind=>({
      kind,label:FILL_KIND[kind].label,...byKind[kind]
    }));
  }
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
  // 补齐街区后再合并南广场，保留周边地块的编号和布置种子。
  // 每行登记实际铺装区间，斜街外的人行道、路肩以及跨界地块均不变。
  if(region){
    const court=fillers.findIndex(f=>f.forecourt===JinghuSite.stadium);
    if(court>=0){
      const {x0,y0,x1,y1}=JinghuSite.forecourt;
      const spans=[],merged=new Set();
      let area=0;
      for(let z=y0;z<=y1;z++)for(let x=x0;x<=x1;x++){
        const cell=z*COLS+x,id=fillOcc[cell],lot=fillers[id];
        if(!lot&&!fillFree(x,z))continue;
        if(lot&&id!==court){
          if(lot.under||lot.over||lot.jinghu||lot.x0<x0||lot.y0<y0||lot.x1>x1||lot.y1>y1)continue;
          merged.add(id);
        }
        ground[z][x]=FILL_KIND.plaza.char;
        fillOcc[cell]=court;
        const last=spans[spans.length-1];
        if(last&&last[1]===z&&last[0]+last[2]===x)last[2]++;
        else spans.push([x,z,1,1]);
        area++;
      }
      Object.assign(fillers[court],{x0,y0,x1,y1,w:x1-x0+1,h:y1-y0+1,area,painted:area,spans});
      // 只压紧内部索引。地块对象和存档引用的 id 不变。
      const index=new Int16Array(fillers.length);
      let n=0;
      for(let i=0;i<fillers.length;i++)if(!merged.has(i)){
        index[i]=n;
        fillers[n++]=fillers[i];
      }
      fillers.length=n;
      for(let i=0;i<fillOcc.length;i++)if(fillOcc[i]>=0)fillOcc[i]=index[fillOcc[i]];
    }
  }
  return {vacantLots,fillers,vacancy,fillAt,fillKinds};
}
if(typeof module!=='undefined')module.exports=planOpenSpaces;
