// 按键和仪表读取同一组起飞阈值。挑战不提供下一个按键的提示。
function cockpitPanel({lastLift,takeSpeed,maxSpeed},keys){
  function canLeave(a){
    return a.stage==='panel'||(a.d===0&&['stand','idle','taxi'].includes(a.stage));
  }
  const labels={panel:'停靠中',pull:'舱门关闭',bridge:'廊桥收回中',stand:'已脱桥',power:'启动中',idle:'动力就绪',
    taxi:'滑行',runway:'跑道',retry:'滑跑中止',lift:'抬头',air:'已离地',fall:'失控',crash:'坠地',burning:'坠毁',
    landed:'平安着陆',home:'返回机坪',park:'进入机位',docking:'廊桥接驳中',over:'坠毁'};
  function status(ride){return labels[ride?.stage]||'';}
  function hud(a){
    if(!a)return null;
    let line='';
    if(a.warning>a.time)line=a.message;
    else if(a.waiting)line='等待前机通过';
    else if(a.stage==='taxi'){
      const distance=Math.ceil(a.plan.end-a.d);
      line=a.turn?'右弯   →   '+distance+' m':(a.d<a.plan.back?'推出机位':'距跑道')+'   '+distance+' m';
    }else if(a.stage==='runway')line='滑跑余量   '+Math.max(0,Math.round(lastLift-a.s))+' m';
    else if(a.stage==='retry')line='返回起点';
    else if(a.stage==='air')line=a.pranks?'摇晃   '+a.pranks+' / 3':'平稳飞行';
    else if(a.stage==='home'||a.stage==='park')line='地勤接管';
    return {name:a.g.flight,stage:a.stage,state:status(a),keys,chosen:a.chosen,
      lit:a.lights,blink:a.time-a.press<.22,wrong:a.warning>a.time,hint:line,exit:canLeave(a),hit:!!a.hit,
      air:a.airborne||!!a.falling,alt:Math.max(0,Math.round(a.pose?.height||0)),
      speed:Math.abs(a.pose?.speed||a.v),top:maxSpeed,green:takeSpeed/maxSpeed};
  }
  return {canLeave,status,hud};
}
