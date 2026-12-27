function buildingPrograms({FLOOR_H,districtById,catalog,usedStyleSeeds,entranceSet}){
  const {hashStr}=CityMath;
  const usedLayouts=new Set();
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
  // 建筑是否单独绘制与能否进入互不依赖。各层共用楼梯井、门牌和入口。
  function registerFloors(b,production,design){
    catalog.register(b,production,design);
    b.enterable=true;
    b.complex=b.kind==='mall' && (b.marina || b.district==='downtown' ||
      b.district==='sail-city' && b.use==='mall' && b.floorCount>=5);
    b.floors=makeFloors(b,b.floorCount,b.kind,b.use);
    b.floors.forEach(function (f) {
      f.height=FLOOR_H; f.y=f.level*FLOOR_H; f.buildingId=b.id; f.buildingName=b.name;
    });
    var e=b.entrance;
    e.wx=(e.x+.5)*TILE;e.wz=(e.y+.5)*TILE;
    entranceSet.add(e.x+','+e.y);
  }
  // 地块定址之后只布置一次井道。普通楼最多两层时靠楼梯往返，专属建筑按自己的图纸。
  function placeCore(b){
    const {w,d,x0,y0,dir}=b;
    const thin=b.thin=b.jinghu||b.airport||b.complex||w<16||d<18||b.floorCount===1;
    function shaft(gx,gy,width,depth){
      const x=x0+gx+width/2,y=y0+gy+depth/2;
      return {x,y,wx:x*TILE,wz:y*TILE,w:width,h:depth,gx,gy};
    }
    if(b.production==='special'){
      const {stairs,elevator}=b.shafts;
      b.core={stairs:shaft(...stairs),elevator:shaft(...elevator)};
      if(b.museum){
        const x=MuseumPlan.cx-10.29,y=MuseumPlan.cz+1.48;
        Object.assign(b.core.elevator,{x,y,wx:x*TILE,wz:y*TILE});
      }
      if(b.shafts.service)b.serviceCore={stairs:shaft(...b.shafts.service)};
    }else if(b.floorCount>1){
      const sy=thin?0:Math.max(1,Math.floor((d-1)/2)-4);
      const sx=thin?(dir==='E'?0:w-2):1;
      b.core={stairs:shaft(sx,sy,2,Math.min(4,d-2)),
        elevator:b.floorCount>2?shaft(thin?w-2-sx:w-3,sy,2,2):null};
    }else b.core=null;
    b.elevator=b.core?.elevator||null;
  }
  return {themeFor,makeStyle,registerFloors,placeCore};
}
if(typeof module!=='undefined')module.exports=buildingPrograms;
