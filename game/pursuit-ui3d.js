/* 追击仪表与预警共用本局账本。所有时限跟随模拟时间，暂停时保留。 */
const PURSUIT_UI = (function(){
  'use strict';

  const money = n => '¥' + n.toLocaleString('zh-CN');
  const byId = id => document.getElementById(id);
  const loss=byId('pursuitLoss'), lives=byId('cLives'), steps=byId('pursuitSteps');
  const notice=byId('pursuitNotice'), stamina=byId('pursuitStamina');
  const type=byId('poopType'), noise=byId('noiseStat');
  const gut=byId('gutStat'), slack=byId('slackStat');
  steps.innerHTML='<i></i>'.repeat(PURSUIT.tiers.length);
  document.body.classList.add('has-pursuit');
  let run, lastLevel, lastLoss, lastNotice, lastStamina, upgradeUntil, lastType, typeUntil;
  const put=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
  function meter(node,percent,label,warn){
    const fill=node.querySelector('.bar i'), width=percent+'%';
    if(fill.style.width!==width)fill.style.width=width;
    node.classList.toggle('low',warn);
    put(node.querySelector('b'),label);
  }
  function update(p){
    const now=G.t;
    if(p!==run){
      run=p;
      lastLevel=lastLoss=lastStamina=lastType=lastNotice=undefined;
      upgradeUntil=typeUntil=0;
      type.hidden=noise.hidden=notice.hidden=true;
      document.body.classList.remove('pursuit-alert');
    }
    if(lastLevel!==p.level){
      if(lastLevel!=null && p.level>lastLevel)upgradeUntil=now+3.2;
      lastLevel=p.level;
      [...steps.children].forEach((el,i)=>el.classList.toggle('on',i<p.level));
      steps.setAttribute('aria-label','追击 '+p.level+' 级');
    }
    if(p.loss!==lastLoss){
      lastLoss=p.loss;
      loss.textContent=money(p.loss);
      loss.style.setProperty('--digits',Math.max(7,loss.textContent.length));
    }
    put(lives,'❤︎'.repeat(Math.max(0,G.lives))||'—');
    const percent=Math.round(100*rat.stamina/CFG.staminaMax);
    stamina.hidden=rat.stamina>=CFG.staminaMax;
    if(percent!==lastStamina){
      lastStamina=percent;
      meter(stamina,percent,percent+'%',rat.stamina<CFG.dashCost);
    }
    const amount=Math.round(clamp(100*rat.gut/CFG.gutMax,0,100)),k=rat.slack||0;
    meter(gut,amount,rat.gut<=0?'空了':rat.gut<CFG.gutEmpty?'只够挣脱':amount+'%',rat.gut<poopCostFor(1));
    meter(slack,Math.round(k*100),canDribble()?'正在滴漏':k>CFG.leakThreshold?'夹不住':k>.45?'有点松':k>.25?'还紧':'很紧',k>CFG.leakThreshold);
    const kind=pooType();
    if(kind!==lastType){
      if(lastType!=null)typeUntil=now+2.2;
      lastType=kind;
      byId('pdot').style.background=POO[kind].light;
      put(byId('pTxt'),POO[kind].name);
    }
    type.hidden=now>=typeUntil;
    noise.hidden=!(now<p.noiseUntil);
    if(!noise.hidden){
      const loud=G.noise/CFG.noiseMax;
      put(byId('noiseV'),loud>.75?'很响':loud>.45?'有点响':'轻微');
      noise.classList.toggle('low',loud>.75);
    }

    // 同一位置只显示一条消息。临近命中的攻击优先，吸尘器持续生效时继续提示。
    let threat = null;
    for (const u of p.units){
      const a = u.attack;
      if (!a || a.hit) continue;
      if (a.phase === 'windup'){
        if (!threat || threat.attack.phase !== 'windup' || a.progress > threat.attack.progress) threat = u;
      } else if (!threat && (u.role==='vacuum' || u.altitude)) threat = u;
    }
    const seconds=Math.ceil(p.markUntil-now),duty=p.watch?.alert;
    const alert = threat ? threat.role : seconds>0 ? 'mark'+seconds :
      now<duty?.until ? 'watch'+duty.role : now<upgradeUntil ? p.level : null;
    if (lastNotice === alert) return;
    lastNotice = alert;
    notice.hidden = alert == null;
    document.body.classList.toggle('pursuit-alert', !notice.hidden);
    if (notice.hidden) return;
    notice.classList.toggle('danger', !!threat || seconds>0);
    let title,hint;
    if(threat){
      const role=PURSUIT.info(threat.role);
      title=role.warning || '快躲！'+role.name;
      hint=role.hint;
    }else if(seconds>0){
      title='位置已暴露 · '+seconds+' 秒';
      hint='附近追兵可追踪你，躲藏能解除标记';
    }else if(now<duty?.until){
      const role=PURSUIT.info(duty.role);
      title=role.name+'发现了你';
      hint=role.hint;
    }else{
      title='追击升至 '+p.level+' 级 · '+PURSUIT.label(p.tier);
      hint=p.tier.hint;
    }
    notice.firstElementChild.textContent=title;
    notice.lastElementChild.textContent=hint;
  }

  return {update};
})();
