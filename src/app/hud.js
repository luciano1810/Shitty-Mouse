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
    const k=rat.slack||0,loud=surfaceNoiseAt(WorldManager.layer(),WorldManager.playerBase())/CFG.noiseMax;
    fields.slackLabel=canDribble()?'正在滴漏':k>CFG.leakThreshold?'夹不住':k>.45?'有点松':k>.25?'还紧':'很紧';
    fields.noise=now<p.noiseUntil?(loud>.75?'很响':loud>.45?'有点响':'轻微'):'';
    const title=warning(p,now);
    if(title!==fields.notice?.[0])fields.notice=title?[title,'']:null;
  }
  function slamHint(){
    if(rat.bite){
      const b=rat.bite;
      if(b.door)return '';
      if(b.n){
        const pull=b.down?'拖拽':rat.hero==='capybara'?'后退拽倒':'牵制';
        return '咬住裤脚 · '+pull+(b.source==='click'?' · 再点松口':' · 松开 E 放手');
      }
      return '咬住'+b.name+(b.source==='click'?' · 再点甩出':b.source==='pad'?' · 松开 E 甩出':' · 松开 E 甩出 · Q 放下');
    }
    const s=rat.slam;
    if(!s||s.diving||Tide.mobile||rat.charging)return '';
    if(s.mark?.grip>0)return s.chain===2?'空格 · 第三弹回满体力':'空格 · 屁股墩反弹';
    if(s.chain>0)return '连弹 ×'+s.chain+(s.chain<3?' · 三连回满体力':' · 找下一摊继续弹');
    return '';
  }
  function snapshot(ui,p,catcher,paused){
    const news=CITY_NEWS.snapshot(),urgent=G.killfeed.at(-1);
    const rail=Tide.railState();
    const charge=rat.charging?poopChargeInfo():null;
    const spare=charge&&rat.hero==='hamster'&&charge.remaining<CFG.gutEmpty?rat.pouch||0:0;
    const recentFeed=p.recent.filter(r=>r.at!=null&&G.t-r.at<4.2).slice(0,2)
      .map(r=>({amount:r.amount,label:r.label,count:r.count||1,age:+(G.t-r.at).toFixed(3),big:!!r.big,chain:r.chain||1}));
    const inSewer=TideSewer.active(),show=!G.over&&!catcher&&!inSewer;
    const threats=show&&!G.inHole&&!paused?nearbyThreats(p):[];
    const storyMarker=show?storyTarget(C3.camera):null;
    const speechBubbles=show&&C3.camera?visibleSpeech(C3.camera):[];
    return {task:Assignments.card(),banner:Casebook.banner(),medal:Casebook.medal(),chain:Evidence.live(),
      recent:recentFeed,threats,storyMarker,bubbles:speechBubbles,
      cinema:TideStory.cinemaSnapshot(),
      sewer:TideSewer.mapData(),
      sewerFade:+TideSewer.fadeAlpha().toFixed(3),
      storyMap:TideStory.mapNote(),
      effect:eventHint(),pouch:rat.pouch||0,senses:Senses.status(),
      flightDeck:TIDE_DECK.hud(),isles:TIDE_ISLES.hud(),jet:TIDE_JET_HAZARD.warning(),loss:p.loss,level:p.level,district:p.region?.name||ui.zone,lives:G.lives,stamina:rat.stamina/CFG.staminaMax,
      aircraft:!paused&&!G.over&&(ui.map||!G.inBuilding)?TIDE_AIRFIELD.mapAircraft(ui.map,rat.x/TILE,rat.y/TILE):undefined,
      gut:rat.gut/CFG.gutMax,slack:rat.slack||0,empty:rat.gut<=0,
      minGut:CFG.gutEmpty/CFG.gutMax,leakAt:CFG.leakThreshold,charge:charge?.force??-1,
      budget:charge&&{limit:charge.limit,over:charge.over,cost:charge.cost/CFG.gutMax,blocked:!!sprayBlocked(),
        reload:spare>0,remaining:(spare+(charge.remaining<1e-8?0:charge.remaining))/CFG.gutMax},
      ...fields,
      flash:urgent&&G.t-urgent.t<3.6?[urgent.text,urgent.sub]:null,
      news,focus:Tide.focus,
      slamHint:show&&!paused?slamHint():'',
      prompt:inSewer ? '' : (Tide.prompt || StoryKit.prompt()),
      catch:catcher,struggle:catcher?Tide.struggle:null,pulse:Tide.pulse?.until>Tide.time?Tide.pulse.kind:'',
      player:[rat.x/TILE,rat.y/TILE,rat.ang,C3.yaw],floor:G.floor,
      rail:rail?.mode||'',deck:!!rat.deck,inv:rat.inv,run:!!rat.sprinting};
  }
  return {fields,update,snapshot};
})();

function hud(){
  if(G.pursuit)HUD.update(G.pursuit);
}
