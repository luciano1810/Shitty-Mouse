// 同一路段上的流量、净宽与车辆轮廓判定。
const RoadFlow = (() => {
  'use strict';
  const TRAFFIC_PLAN_INTERVAL = 0.22;
  // 按城市作息（早高峰前期/峰值、白天平峰、晚高峰前期/后期、晚间、深夜）分配片区权重
  const PHASE_DENSITY = {
    'morning-early': { downtown: 2.8, commercial: 2.2, civic: 1.8, waterfront: 1.2, residential: 3.1, industrial: 2.0, oldtown: 2.5, energy: 0.7, sanctuary: 0.25 },
    'morning-peak':  { downtown: 4.8, commercial: 3.6, civic: 2.8, waterfront: 1.4, residential: 2.0, industrial: 2.4, oldtown: 1.7, energy: 0.7, sanctuary: 0.25 },
    'day':           { downtown: 2.9, commercial: 2.7, civic: 1.9, waterfront: 1.9, residential: 1.35, industrial: 1.5, oldtown: 1.65, energy: 0.55, sanctuary: 0.3 },
    'evening-early': { downtown: 4.5, commercial: 4.0, civic: 2.4, waterfront: 2.1, residential: 2.1, industrial: 2.2, oldtown: 1.8, energy: 0.6, sanctuary: 0.25 },
    'evening-late':  { downtown: 3.1, commercial: 3.8, civic: 1.8, waterfront: 2.4, residential: 3.2, industrial: 1.3, oldtown: 2.5, energy: 0.45, sanctuary: 0.25 },
    'night-early':   { downtown: 2.4, commercial: 2.9, civic: 1.2, waterfront: 2.1, residential: 1.25, industrial: 0.9, oldtown: 1.4, energy: 0.35, sanctuary: 0.2 },
    'night-late':    { downtown: 2.0, commercial: 1.7, civic: 0.8, waterfront: 1.0, residential: 0.75, industrial: 1.2, oldtown: 0.8, energy: 0.4, sanctuary: 0.15 }
  };
  const LANE_OFF = 0.75;

  const STREET_Y = 0.045;
  function edgeY(edge){ return edge && isFinite(edge.y) ? edge.y : 0; }

  const requiredWidth=width=>width*1.062+.064;
  function laneClearance(edge,length=0){
    if(length>edge?.maxLength)return 0;
    return edge?.laneOff ? 2*Math.min(edge.laneOff,edge.width*.5-edge.laneOff):2*LANE_OFF;
  }
  // 普通车流提前看一跳。真尽头有掉头弧，普通路口不能把宽车送进只剩窄巷的方向。
  function canContinue(edge,dir,car){
    const need=requiredWidth(car.width3),length=car.length3;
    if(laneClearance(edge,length)<need)return false;
    const exits=(dir>0?edge.b:edge.a).edges;
    if(exits.length===1)return edge.len>=7.5;
    return exits.some(next=>next!==edge&&next.roadId!=='bay-park'&&laneClearance(next,length)>=need);
  }
  function normDensityKind(k){
    k = String(k || '').toLowerCase();
    if (k.indexOf('residential') === 0) return 'residential';
    if (k.indexOf('downtown') === 0) return 'downtown';
    if (k.indexOf('commercial') === 0) return 'commercial';
    if (k.indexOf('industrial') === 0) return 'industrial';
    if (k.indexOf('waterfront') === 0) return 'waterfront';
    if (k.indexOf('civic') === 0) return 'civic';
    if (k.indexOf('oldtown') === 0) return 'oldtown';
    if (k.indexOf('energy') === 0) return 'energy';
    if (k.indexOf('sanctuary') === 0) return 'sanctuary';
    return 'downtown';
  }
  // 两辆车各自的纵横轴都要检查。正值为最小穿入深度，负值表示仍有间隔。
  function bodyDepth(car,x,z,yaw,o){
    return ContactMath.boxDepth(x,z,car.length3,car.width3,yaw,
      o.x,o.z,o.length3,o.width3,o.yaw+(o.effect?.skid||0));
  }

  function normDistrict(k) {
    const district=normDensityKind(k);
    if(district==='energy')return 'industrial';
    if(district==='sanctuary')return 'civic';
    return district;
  }

  return {TRAFFIC_PLAN_INTERVAL, PHASE_DENSITY, STREET_Y, edgeY, requiredWidth, laneClearance, canContinue, normDensityKind, normDistrict, bodyDepth};
})();
