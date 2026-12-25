// 同一份门槛和动作参数供巡逻、增援、攻击和 HUD 使用。距离以像素计。
const PursuitRules=(()=>{
  const roles={
    police:{level:2,name:'巡逻警察',short:'警察',warning:'警察伸手抓捕',hint:'绕到身后，避开扇形区域',sight:14,speed:235,
      range:51,halfAngle:.93,windup:.42,active:.23,cooldown:1.85},
    dog:{level:3,name:'警犬',short:'警犬',warning:'警犬准备扑击',hint:'侧闪避开扑击，冲水能洗掉气味',sight:11,speed:328,
      range:136,radius:34,windup:.54,active:.31,cooldown:2.4},
    drone:{level:4,name:'巡查无人机',short:'无人机',warning:'无人机正在扫描',hint:'离开光圈，别让它通报位置',sight:15,speed:224,
      range:154,radius:83,windup:.87,active:.68,cooldown:3.8}
  };
  function stand(u){
    u.vx=u.vy=u.walkSpeed=u.stepWeight=u.runMix=0;
    u.path.length=0;u.pathT=0;
  }
  const tiers = [
    { level:1, min:0,       role:'cat',     name:'家猫',       hint:'在身后留一坨，让猫滑倒' },
    { level:2, min:50000,   role:'broom',   name:'扫把住户',   hint:'绕到背后，避开横扫' },
    { level:3, min:180000,  role:'vacuum',  name:'吸尘器保洁', hint:'横向冲刺，脱离吸力' },
    { level:4, min:450000,  role:'thrower', name:'花盆邻居',   hint:'花盆落地前跑出圆圈' },
    { level:5, min:800000,  role:'agent',   name:'保险理赔员', hint:'急转弯躲网，被抓后立刻反抗' },
    { level:6, min:1600000, role:'army',    name:'军队围捕',   hint:'士兵落笼配坦克炮击，躲开红圈诱爆沿街目标' }
  ];
  const extras = {
    tank: {
      level:6, role:'tank', name:'围捕坦克', short:'坦克',
      warning:'坦克正在瞄准！快跑！',
      hint:'躲开红色炮击圈，可把炮弹引向建筑和车辆'
    }
  };
  const speed = {
    ...roles,
    // speed, trigger distance, windup, active duration, recovery. Distances in simulation pixels.
    broom:   {speed:236, range:81,  halfAngle:1.15, windup:.46, active:.24, cooldown:1.65},
    vacuum:  {speed:195, range:166, halfAngle:.57,  windup:.56, active:1.1, cooldown:2.25},
    thrower: {speed:190, range:274, radius:54,      windup:.85, active:.32, cooldown:2.6, lead:.16},
    agent:   {speed:292, range:94,  radius:43,      windup:.47, active:.32, cooldown:1.65, lead:.09},
    army:    {speed:255, range:325, radius:72,      windup:.92, active:.56, cooldown:3.1, lead:.32},
    tank:    {speed:145, range:560, minRange:96, radius:128, windup:1.35, active:.55, cooldown:3.3, lead:.48}
  };
  function info(role){
    return roles[role] || extras[role] || tiers.find(t=>t.role===role);
  }
  function label(tier){
    const extra=Object.values(roles).find(r=>r.level===tier.level)
      || Object.values(extras).find(r=>r.level===tier.level);
    return extra?tier.name+'·'+extra.short:tier.name;
  }
  function unlocked(p,role){
    const tier=info(role);
    return !!tier && p.level>=tier.level && (p.region?.heat??p.loss)>=tiers[tier.level-1].min;
  }
  const cleaned=new Set(['apartment','lobby','office','hotel','school','club','retail','restaurant','gym','medical']);
  function serves(role,area){
    if(!area)return false;
    if(role==='broom' || role==='thrower')return area==='apartment';
    if(role==='vacuum')return cleaned.has(area);
    if(role==='agent')return cleaned.has(area) || ['street','parking','industrial'].includes(area);
    return (role==='army' || role==='tank') && area==='street';
  }
  function capacity(p,now){
    const normal=p.level===tiers.length?p.level:p.level-1;
    // 额外名额随当事者离开而消失，不能用于普通增援。
    return normal+p.units.filter(u=>u.localResponse||u.borderUntil>now).length;
  }
  // 追捕与岗位移动只推进这一份行动受阻计时。带冷却的机关还会推迟下次攻击。
  function delay(u,seconds,recovery){
    u.slipT=Math.max(u.slipT||0,seconds);
    if(recovery)u.cooldown=Math.max(u.cooldown||0,seconds+recovery);
  }
  function fresh(){
    return {
      ...Ledger.create(), regions:new Map(), peak:1, incidents:[], level:1, tier:tiers[0], next:tiers[1],
      nearCats:0, catSerial:0, escapes:0, escapeUntil:0, directBroken:0, directWalls:0,
      units:[], map:null, spawnIn:0, nextAttack:0, markUntil:0, tankAnnounced:false
    };
  }
  return {roles,tiers,extras,speed,info,label,unlocked,serves,stand,capacity,delay,fresh};
})();
