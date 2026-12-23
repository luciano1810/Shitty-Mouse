// 用最初的岸线和门牌顺序重建地契，另供地块适配器采集尚未开发的网格。
// 正式开局直接读取选定地块，只有离线测绘需要候选缓存、前缀和与路缘距离。
'use strict';
function originalTenants(){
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
  return {DOWNTOWN_LOW, COMMERCIAL, RES_WEST, RES_MID, CIVIC, INDUSTRIAL, WATERFRONT, specsFrom};
}

function prepare({COLS,ROWS,ground,isNew,reserved,structureMask}){
  var prefixW = COLS + 1;
  var prefix = new Int32Array(prefixW * (ROWS + 1));
  for (var py = 0; py < ROWS; py++) for (var px = 0; px < COLS; px++) {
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
  for (var yy = 0; yy < ROWS; yy++) for (var xx = 0; xx < COLS; xx++) {
    if (xx>0 && yy>0 && xx<COLS-1 && yy<ROWS-1 && !reserved[yy*COLS+xx] && ground[yy][xx] === 'y') sidewalkCells.push([xx, yy]);
  }
  return {rectFree,sidewalkCells};
}
function seed(terrain){
  const {hashStr,mulberry32}=CityMath;
  const {COLS,ROWS,FLOOR_H,WORLD_SEED,isNew,districtById,districtGrid,reserved,districtAt,maskIndex,curbDistance,
    ground,buildingOcc,buildings,entranceSet,makeStyle,registerFloors,infill,infillOcc,blocks,failures}=terrain;
  const {rectFree,sidewalkCells}=prepare(terrain);
  const usedNames=new Set();
  function shuffle(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = (rng() * (i + 1)) | 0;
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function uniqueBuildingName(name) {
    if (!usedNames.has(name)) { usedNames.add(name); return name; }
    var i = 2;
    while (usedNames.has(name + ' · ' + i)) i++;
    var n = name + ' · ' + i;
    usedNames.add(n); return n;
  }

  let kindCounter=0;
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
  const {DOWNTOWN_LOW, COMMERCIAL, RES_WEST, RES_MID, CIVIC, INDUSTRIAL, WATERFRONT, specsFrom} = originalTenants();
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
  blocks.push(...buildings.map(function (b, i) {
    return { id: 'lot-' + String(i + 1).padStart(3, '0'), district: b.district, kind: b.kind, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, w: b.w, d: b.d, area: b.w * b.d, zone: 'lot', buildingId: b.id };
  }));

  /* 沿街连续排屋。按街区留不同的进深和间隙，保留公园、滨海步道及桥头的视野。
     沿街小楼外观合批，走进门后才实例化当前房间。 */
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
  (function growFrontages(){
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
}
function capture(terrain){
  const virgin=terrain.ground.map(r=>r.slice());
  return {...terrain,virgin,...prepare(terrain)};
}
module.exports={seed,capture};
