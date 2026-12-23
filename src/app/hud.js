// 追击仪表快照。以模拟时间为准，暂停不推进提示，换局清空类型计时。
const HUD=(()=>{
  let run, lastType, typeUntil;
  const fields={notice:null,slackLabel:'',noise:'',type:''};

  function warning(p,now){
    // 同一位置只显示一条消息。临近命中的攻击优先，吸尘器持续生效时继续提示。
    let threat = null;
    for (const u of p.units){
      const a = u.attack;
      if (!a || a.hit) continue;
      if (a.phase === 'windup'){
        if (!threat || threat.attack.phase !== 'windup' || a.progress > threat.attack.progress) threat = u;
      } else if (!threat && (u.role==='vacuum' || u.altitude)) threat = u;
    }
    if(threat){
      const role=PURSUIT.info(threat.role);
      return role.warning || '快躲！'+role.name;
    }
    if(p.markUntil>now)return '位置已暴露';
    const duty=p.watch?.alert;
    if(now<duty?.until)return PURSUIT.info(duty.role).name+'发现了你';
    return '';
  }

  function update(p){
    const now=G.t,kind=pooType();
    if(run!==p){
      run=p;
      lastType=kind;
      typeUntil=0;
    }else if(lastType!==kind){
      typeUntil=now+2.2;
      lastType=kind;
    }
    fields.type=now<typeUntil?POO[kind].name:'';
    const k=rat.slack||0,loud=G.noise/CFG.noiseMax;
    fields.slackLabel=canDribble()?'正在滴漏':k>CFG.leakThreshold?'夹不住':k>.45?'有点松':k>.25?'还紧':'很紧';
    fields.noise=now<p.noiseUntil?(loud>.75?'很响':loud>.45?'有点响':'轻微'):'';
    const title=warning(p,now);
    if(title!==fields.notice?.[0])fields.notice=title?[title,'']:null;
  }
  return {fields,update};
})();

function hud(){
  if(G.pursuit)HUD.update(G.pursuit);
}
