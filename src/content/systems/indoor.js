const IndoorActivities = (() => {
  'use strict';
  // 室内可跳跃家具高度表（米）
  const FURNITURE_TOP = {
    chair: 0.46, barstool: 0.62, bench: 0.46, crate: 0.52, boxes: 0.48, pallet: 0.34,
    sofa: 0.56, bed: 0.62, coffee: 0.45,
    desk: 0.76, table: 0.76, diningtable: 0.76, meeting: 0.76, counter: 0.92,
    reception: 0.98, island: 0.92, workstation: 0.80, hoststand: 1.02,
    treadmill: 0.42, weights: 0.54, tub: 0.68, sink: 0.86,
    shelf: 1.32, cabinet: 1.05, freezer: 0.94, fridge: 1.56
  };

  // 各业态的标志家具交互规则（不替换原有房间，而是给现有家具注入真正的机制）
  const PROGRAM_HOOKS = {
    office: {
      kinds: ['workstation', 'desk', 'meeting'],
      label: '咬断工位线槽（整排蓝屏！）',
      action: 'network_outage'
    },
    data: {
      kinds: ['server', 'rack'],
      label: '咬破服务器水冷/线缆（机房短路！）',
      action: 'server_short'
    },
    restaurant: {
      kinds: ['counter', 'table', 'fridge', 'sink'],
      label: '掀翻后厨油锅与餐桌',
      action: 'kitchen_oil'
    },
    club: {
      kinds: ['counter', 'barstool', 'table', 'minibar'],
      label: '打翻吧台酒水（超级打滑！）',
      action: 'kitchen_oil'
    },
    hotel: {
      kinds: ['tub', 'sink', 'bed', 'luggage'],
      label: '堵死排水开满水龙头（跨层渗水！）',
      action: 'bath_overflow'
    },
    apartment: {
      kinds: ['tub', 'sink', 'fridge', 'bed'],
      label: '开水漫浴室（渗到楼下！）',
      action: 'bath_overflow'
    },
    gym: {
      kinds: ['weights', 'treadmill', 'locker'],
      label: '推滚重哑铃与打翻蛋白粉桶',
      action: 'gym_chaos'
    },
    medical: {
      kinds: ['counter', 'shelf', 'bed', 'sink'],
      label: '撞翻配药车（消毒水 + 荧光药剂）',
      action: 'medical_spill'
    },
    industrial: {
      kinds: ['tank', 'pipe', 'crate', 'pallet'],
      label: '拧开工业阀门（蒸汽喷涌 / 燃油外泄）',
      action: 'industrial_valve'
    },
    mechanical: {
      kinds: ['tank', 'pipe', 'server', 'rack'],
      label: '拉爆设备层主水汽阀（跨层渗漏！）',
      action: 'industrial_valve'
    },
    parking: {
      kinds: ['tank', 'pipe', 'crate', 'locker'],
      label: '撞破车库油桶引燃油迹',
      action: 'parking_fuel'
    },
    school: {
      kinds: ['whiteboard', 'desk', 'shelf'],
      label: '掀翻粉笔槽与讲台（粉尘云！）',
      action: 'school_chalk'
    },
    lobby: {
      kinds: ['reception', 'counter', 'planter'],
      label: '乱按大堂总控台广播警报',
      action: 'lobby_alarm'
    },
    observatory: {
      kinds: ['telescope', 'counter', 'table'],
      label: '撞歪观景望远镜与饮品台',
      action: 'obs_tilt'
    },
    roof: {
      kinds: ['tank', 'pipe', 'planter'],
      label: '撬开天台通风管道（速降下层！）',
      action: 'vent_drop'
    }
  };
  // 判断当前楼层是否属于首批 6 类精修地标建筑，生成专属 3D 机关核心
  function detectLandmark(ctx) {
    const b = ctx.building, prog = ctx.plan.program, dist = b.district || '', name = b.name || '';
    if(b.skyline){
      // 大堂和客房只使用图纸里的登记台、饮品台和盥洗台，不能往通道里加一座机关。
      const p=ctx.plan;
      function installed(o,effect,label){
        if(!o)return null;
        return {id:effect,label,effect,fixture:o.wreckKey,slot:o.roomSlot,wx:o.centerX,wz:o.centerZ};
      }
      if(ctx.level===0){
        const desk=type=>p.objs.find(o=>o.kind==='counter'&&p.design.items[o.skyItem]?.type===type);
        if(['bay','gate','moon'].includes(b.skyline))
          return installed(desk('bar'),'champagne_tower','打翻大堂吧的酒杯');
        if(dist==='downtown')return installed(desk('counter'),'ins_vault','让登记终端短路，瘫痪理赔服务器');
      }
      if(prog==='hotel'){
        const o=p.objs.find(o=>o.kind==='sink'&&p.design.items[o.skyItem]?.type==='suite');
        return installed(o,'suite_flood','拧爆客房水阀淹穿楼下吊顶');
      }
      return null;
    }
    if(b.hospital){
      // 镜湖的通用展台会堵塞医院电梯。原五层的扬尘机关挂到已有柜台，不再生成第二件家具。
      if(b.hospitalWest||ctx.level>=5)return null;
      const o=ctx.plan.objs.find(o=>o.kind===(ctx.level===4?'coffee':'cabinet'));
      return o?{id:'hospital_storage',label:ctx.level===4?'撞翻休息厅茶几':'撞松储物柜，扬起积尘',
        effect:'dino_stand',fixture:o.wreckKey,wx:o.centerX,wz:o.centerZ}:null;
    }
    if(b.planningHall||b.wanxinli||b.jinghu||(b.tvTower||b.policeStation||b.museum))return null;
    if (ctx.level === 0 && (dist === 'downtown' || /保险|金融|环贸/.test(name)) && (prog === 'lobby' || prog === 'office')) {
      return {
        id: 'ins_vault', name: '「零拒赔」碎纸墙与理赔主服务器',
        label: '塞爆碎纸机并短路理赔服务器',
        color: 0x39c6d8, accent: 0xff5e5e,
        effect: 'ins_vault'
      };
    }
    if (ctx.level === 0 && (prog === 'retail' || b.complex || /商场|购物|超市/.test(name))) {
      return {
        id: 'mega_pyramid', name: '中庭促销汽水罐金字塔',
        label: '抽走底罐轰塌全场促销山',
        color: 0xff884d, accent: 0xffe16a,
        effect: 'mega_pyramid'
      };
    }
    if (prog === 'hotel' || /酒店|宾馆/.test(name)) {
      return {
        id: 'champagne_tower', name: ctx.level === 0 ? '大堂五层香槟塔' : '总统套房总水阀',
        label: ctx.level === 0 ? '撞翻五层香槟塔造全厅滑冰场' : '拧爆套房水阀淹穿楼下吊顶',
        color: 0xffd26a, accent: 0x9ef0ff,
        effect: ctx.level === 0 ? 'champagne_tower' : 'suite_flood'
      };
    }
    if (dist === 'waterfront' && (prog === 'retail' || prog === 'industrial' || /鱼|港|海鲜/.test(name))) {
      return {
        id: 'fish_tank', name: '巨型活鱼拍卖蓄水池',
        label: '放闸泄洪！活鱼倾泻招满街野猫',
        color: 0x45b8e6, accent: 0xffb84d,
        effect: 'fish_tank'
      };
    }
    if (dist === 'industrial' && (prog === 'industrial' || prog === 'mechanical')) {
      return {
        id: 'cryo_valve', name: '冷库液氨总阀与油桶架',
        label: '拧爆冷排泄出滑冰水雾与油桶',
        color: 0x7be0ff, accent: 0xf2a93b,
        effect: 'cryo_valve'
      };
    }
    if (dist === 'civic-park' || /博物|展馆|文化/.test(name)) {
      return {
        id: 'dino_stand', name: '镇馆巨型化石展台',
        label: '撞松底座引发千年尘雾与警报',
        color: 0xd9c298, accent: 0xff6b52,
        effect: 'dino_stand'
      };
    }
    return null;
  }

  return {FURNITURE_TOP, PROGRAM_HOOKS, detectLandmark};
})();
