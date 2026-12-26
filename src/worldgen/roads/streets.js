function surfaceStreets({region, deeds, east, south, oldX, oldZ, FLOOR_H, worksite, landforms, roundBank, districtGrid,
  bridgeGrid, railGrid, reserved, indexAt, landAt, projected, alignment, easeGrade,
  maskIndex}){
  const {hashStr, clamp} = CityMath;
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
    // 海角路两段窄岸向海侧放宽，临街屋后仍留出沿堤步道。
    var edge=region?roundBank([[0,south(202)],[-22,377],[-35,330],[-42,282],
      [-42,230],[-49,179],[-56,147],[-63,97],[-62,42],[-56,4],[-45,-24],
      [-26,-43],[8,-54],[56,-53],[92,-58],[139,-56],[184,-50],
      [229,-51],[269,-44],[314,-34],[352,-30],[396,-31],[435,-22],[482,-14],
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
      deeds.fringe.forEach(([x,z,w,d,dir],n)=>{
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
  // 骑楼站西侧留站前广场，南端留两米直线，使采样后的路缘也与中街端面平接。
  const marketX=oldX(streetX(150.5));
  street('market-square','中街北段','street',region?
    boulevard([140,0],[[140,12,140,25,140,36],[140,50,marketX,48,marketX,59]]).concat([[marketX,61]]):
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
  // 花市巷整幅北移，给红线明挖段保留南侧步行带。两条丁字口跟着中线收口。
  const flowerZ=102.5;
  [
    [[2.5,94],[2.5,137],[4,157],[10,176.5]],
    [[39.5,94],[39.5,120.5],[41,140],[41,152],[41,176.5]],
    [[58.5,94],[58.5,flowerZ]],
    [[77.5,94],[77.5,flowerZ]],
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
    ['loc-w2','花市巷','local',[[39.5,flowerZ],[58.5,flowerZ],[77.5,flowerZ],[96.5,105]]],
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
    ['loc-m7','风荷巷','local',[[248,230],[249,212]]],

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
    // 锚地路在顺风巷以南横接环岛路，避免两条道路沿同一段弯道重复铺设车道。
    ['sail-11','锚地路','street',[[588,141],[582.5,153],[582.5,170],[575,183],
      ...(region?[[575,185.5],[584.6,186]]:[[575,200]])]],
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
    ['cape-coast','环海公路','street',[[120,476],[118,461],[148,447],[172,433],[201,424],[212,425],[224,430.5],[231,431.5],[251,423],[278,438],[311,436],[340,424],[365,401],[390,397],[419,408],[450,409],[479,408],[497,421],[491,438],[491,455],[509,465],[506,480],[481,477],[456,482],[439,486],[411,487],[383,482],[364,494],[350,499],[329,502],[289,502],[256,497],[232,509],[208,523],[192,514],[180,497],[155,492],[136,506],[122,496]],{closed:true}],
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
    // 两端横街的净宽不同，平坡向外取整至完整桥节。车道、步道、栏杆和接地面共用界线。
    const sections=Math.ceil(L/1.38),step=L/sections;
    var bridge = {
      id:id, name:name, type:type, color:color, x:a[0], z:a[1], dx:dx, dz:dz, length:L,
      roadWidth:width, half:width*0.5+road.sidewalk, sections,step,overlap:.016,
      start:Math.ceil(approach[0]/step)*step,end:L-Math.ceil(approach[1]/step)*step,
      onSpan(s){return s>=this.start&&s<=this.end;},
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
  crossing('bridge-cape','青岬大桥','arch',[182,327],[229,439],5,[15,34],39,2.7,'#ff9463');
  crossing('bridge-strait','双岛大桥','viaduct',[485,455],[608,328],5,[27,24],59,3.9,'#a5baff');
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
  return {roads, intersections, pathLength, dist2Seg, distToPath, crossPoints, addPath, fringe,
    roadSpansX, roadSpansY, roadSpanInfo, bridges};
}
if(typeof module!=='undefined')module.exports=surfaceStreets;
