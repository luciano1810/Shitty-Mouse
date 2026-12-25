'use strict';
// 先划地块所属规划区。路网定型后，再沿道路中心线划分地面辖区。
function surveyDistricts({region,east,south,oldX,oldZ,COLS,ROWS,inLegacy}){
  const {clamp}=CityMath;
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
  function include(d,x,z){
    d.area++;
    d.x0=Math.min(d.x0,x);d.x1=Math.max(d.x1,x);
    d.y0=Math.min(d.y0,z);d.y1=Math.max(d.y1,z);
  }
  for (let i=0; i<landGrid.length; i++) {
    if (!landGrid[i]) continue;
    var tx=i%COLS, ty=(i/COLS)|0;
    var zi = zoneAt(tx,ty,landGrid[i]), zd = districts[zi-1];
    districtGrid[i] = zi;
    include(zd,tx,ty);
  }
  // 地块和楼型仍用建城时的规划分区，避免重排地籍、任务建筑和道路。
  // 路网定型后才按道路中心线生成地面辖区；地图、追击和地名共用此网格。
  function alignDistrictsToStreets(roads,fringe,bridges){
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
      include(districts[id-1],x,z);
    }
    return mainland;
  }
  return {landforms,lagoons,roundBank,districts,districtById,old,port,quay,village,
    landGrid,districtGrid,bridgeGrid,railGrid,reserved,alignDistrictsToStreets};
}
if(typeof module!=='undefined')module.exports=surveyDistricts;
