// 抓捕、挣脱和释放共用一次判定。几何接触先于抓捕，姿态和镜头在乘客同步之后更新。
const Capture=(()=>{
  const {tracked}=ActorModels;
  const {feedDrop,fxSurfaceOf}=ImpactFeedback;
  const api={};
  let catchSeq = null;
  let releaseLift = 0;
  function qteShow(title,sub){
    Tide.struggle=[title,sub];
  }

  function showEscapePrompt(s){
    const empty = rat.gut <= 0;
    if (s.empty === empty) return;
    s.empty = empty;
    const caughtBy = {
      airportStaff:'被机场工作人员拎住了',owner:'被住户拎住了',cat:'被猫扑住了',
      police:'被警察抓住了',dog:'被警犬按住了',
      agent:'理赔员收网了',army:'被军队扣住了',vacuum:'被吸住了'
    };
    const hint = Tide.mobile ? '轻点屏幕挣脱' : '空格 / 左键 · 拉屎反抗';
    qteShow(caughtBy[s.by], empty ? '肚子空了，无法挣脱' : hint);
  }

  function captorModel(by,ref){
    if(by==='cat')return tracked.cats.get(ref)||ref.transitModel;
    if(by==='airportStaff')return tracked.npcs.get(ref);
    if(by==='police' || by==='dog')return tracked.pursuers.get(ref);
    return tracked.owners.get(ref);
  }
  function beginCatch(by, ref){
    if (catchSeq || G3.paused || !G3.started || G.inHole || G.inPipe || G.fall || rat.hidden>0 || rat.inv>0 ||
        rat.jetLift || ref?.jetLift || ((TideSewer.active() || TideSewer.transitioning()))) return false;
    if (G.over) return false;

    usePouch();
    /* 只有一条命：这里不再预先扣命。命在「没挣脱」的那一刻才归零，
       挣脱成功就还是 1 条命。 */
    G.combo = 0; G.comboT = 0;
    rat.vx = 0; rat.vy = 0; rat.dashT = 0;
    PlayInput.cancelCharge();
    stopSpray();
    rat.inv = Math.max(rat.inv, by === 'owner' ? 2.4 : 2.2);
    G.flash = Math.max(G.flash, by === 'owner' ? 0.20 : 0.16);

    if (by === 'cat' && ref){
      /* 不要把猫置成 stun：stun 的骨架姿势是四脚朝天，看起来像猫晕了，
         而这里需要的是「猫压住了老鼠」。位置由 updateCatch 每帧钉到老鼠身上，
         重新被抓由 rat.inv 阻断，不靠 stun。 */
      ref.stun = 0;
      ref.state = 'chase';
      ref.path = []; ref.pathT = 0;
    } else if(by==='airportStaff' || by==='police' || by==='dog'){
      ref.vx=ref.vy=0;ref.path=[];
      if(ref.x!==rat.x || ref.y!==rat.y)ref.ang=Math.atan2(rat.y-ref.y,rat.x-ref.x);
    } else if (by === 'owner' && ref){
      G.ownerCatches++; ref.caughtCd = 2.4;
      ref.state = 'patrol'; ref.t = 0; ref.path = [];
      G.noise=Math.min(CFG.noiseMax,G.noise+20);
      if(G.pursuit)G.pursuit.noiseUntil=G.t+1.15;
    }

    releaseLift = 0;
    catchSeq = {
      t: 0, dur: 2.0, by: by, ref: ref || null,
      from: { x: rat.x, y: rat.y },
      zoom0: C3.getSettings().dist,
      window: 0.90,               // 反抗窗口（秒）
      lift: 0, failed: false
    };

    hud();
    sfx.caught();
    showEscapePrompt(catchSeq);
    C3.kick(1.25,.34);
    FX3.hit(w3x(rat.x),w3z(rat.y),{kind:'scare',power:.55,surface:fxSurfaceOf(rat.x,rat.y)});
    // 主角骨架跟随 userData.held，避免固定时长的抓取动作覆盖挣脱后的跑步。
    /* 抓人的一方也要有「扑住/抓住」的姿态；否则猫会是躺地晕厥的 stun 姿势 */
    const m=captorModel(by,ref);
    if (m && m.playOnce && !m.holdPoint) m.playOnce(by === 'cat' ? 'bite' : 'grab', 1.2);
    UI3.pulse('bad');
    return true;
  }

  /* 反抗：把屎拉在抓你的人身上，趁他滑倒挣脱 */
  function tryRebel(){
    const s = catchSeq;
    if (G3.paused || !s || s.failed) return false;
    showEscapePrompt(s);
    if (s.empty) return false;
    const pile=releasePile(0.55,true);
    if (!pile) return false;
    G.pursuit.escapes++;
    Casebook.event('rebel');

    qteShow('挣脱了！', '');
    feedDrop(pile,true);

    const ref = s.ref;
    if(ref && s.by!=='cat' && s.by!=='dog' && !ref.altitude)Antics.humanSlip(ref,pile);
    if (s.by === 'cat' && ref){
      ref.stun = Math.max(ref.stun??0, 2.2);
      ref.state = 'patrol'; ref.path = []; ref.pathT = 0; ref.alert = 0;
    } else if ((s.by === 'owner' || s.by==='airportStaff') && ref){
      ref.state = 'slip'; ref.t = 0;
      ref.slipT = 1.9;
      ref.torch = 0.2;
      ref.path = [];
      if(s.by==='airportStaff')G.npcSlips++;else G.ownerSlips++;
    } else if (ref){
      ref.attack = null;
      ref.state = 'slip';
      ref.slipT = 2; ref.cooldown = 2.6;
    }
    if(ref && ref.state==='slip' && s.by!=='dog' && !ref.altitude){
      const a=Math.atan2(ref.y-rat.y,ref.x-rat.x);
      ref.slipVx=Math.cos(a)*300;
      ref.slipVy=Math.sin(a)*300;
      ref.ratIncidentUntil=G.t+ref.slipT;
      Evidence.attach(ref,pile);
      Mischief.beginSlide(ref,pile);
      Comedy.slip(ref,pile);
    }

    rat.slipT = 0;
    G.pursuit.escapeUntil = G.t + .3;
    rat.inv = Math.max(rat.inv, 2.6);
    releaseLift = s.lift;
    endCatch(s);

    UI3.pulse('good');
    return true;
  }

  const patrolHold = new THREE.Vector3();
  function updateCatch(dt){
    const s = catchSeq;
    if (!s) return;
    if (s.ref && (s.ref.dead || s.ref.launched || s.ref.onFire)){
      releaseLift = s.lift;
      endCatch(s);
      return;
    }
    s.t += dt;

    /* 反抗窗口：条子走完就判死 */
    if (!s.failed){
      if (s.t >= s.window){
        s.failed = true;
        qteShow('没挣脱…', '');
        G.lives = 0;
        hud();
        C3.kick(1.6, 0.4);
      } else {
        showEscapePrompt(s);
      }
    }

    /* 老鼠被叼进嘴里或被拎在手上，四爪乱蹬。 */
    const g = ActorModels.player?.group;
    if (g){
      const env = Math.min(1, s.t / 0.22);
      let px = w3x(rat.x), pz = w3z(rat.y);
      let lift = (s.by==='owner' || s.by==='airportStaff' || s.by==='police' ? .60 : s.by==='dog' ? 0 : .10)*env;
      const hm = s.ref && captorModel(s.by,s.ref);
      if(hm?.holdPoint){
        // 主角和追兵共用同一父组，手掌或前爪的局部抓取点只需乘追兵的根变换。
        const root=hm.group;
        const grip=hm.holdPoint(patrolHold,HERO3.active.id).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
        px+=(grip.x-px)*env;
        pz+=(grip.z-pz)*env;
        lift=Math.max(0,grip.y-g.position.y)*env;
        g.rotation.y=Math.atan2(root.position.x-grip.x,root.position.z-grip.z);
      } else if (hm && hm.group){
        // 猫和住户沿被捕那一刻的连线抓取，避免镜头推近时主角滑到背后。
        const cx = hm.group.position.x, cz = hm.group.position.z;
        let dx = w3x(s.from.x) - cx, dz = w3z(s.from.y) - cz;
        const dd = Math.hypot(dx, dz);
        if (dd < 0.05){
          const yw = hm.group.rotation.y;
          dx = Math.sin(yw); dz = Math.cos(yw);
        } else { dx /= dd; dz /= dd; }
        const large=HERO3.active.id==='capybara';
        const reach = large ? (s.by==='cat'?.59:.5) : (s.by==='cat'?.20:.26);
        px = cx + dx * reach;
        pz = cz + dz * reach;
        // 猫按住体型较大的卡皮巴拉，金丝熊和老鼠可以被叼起。
        lift = (s.by==='cat' ? (large?.008:HERO3.active.id==='hamster'?.178:.14) : (large?.68:.85))*env;
        /* 头朝捕食者，才是“被叼着”，不是“趴在背上” */
        g.rotation.y = Math.atan2(-dx, -dz);
      }
      s.lift = lift;
      g.position.set(px, g.position.y + lift, pz);
      /* 镜头跟随点也移过去，否则推到 2.35 格时老鼠会偏出画面中心 */
      C3.setTargetOffset((px - w3x(rat.x)) * env, (pz - w3z(rat.y)) * env);
      g.rotation.z = Math.sin(s.t * 27) * 0.14 * env;
      g.rotation.x = (s.by==='owner' || s.by==='police' ? .18 : s.by==='dog' ? 0 : .10) * env + Math.sin(s.t * 33) * .04 * env;
    }

    /* 镜头：先推近看清是谁，挣脱或判死后退回去 */
    const zoomOut = s.window + 0.25;
    if (s.t > 0.08 && s.t < zoomOut){
      const k = Math.min(1, (s.t - 0.08) / 0.35);
      const near = Math.min(s.zoom0 * 0.76, 1.75);
      C3.setZoom(s.zoom0 - (s.zoom0 - near) * k);
    } else if (s.t >= zoomOut){
      C3.setZoom(s.zoom0);
    }

    if (s.failed && s.t >= s.window + 0.55){ endCatch(s); return; }
  }

  function endCatch(s){
    catchSeq = null;
    const g = ActorModels.player?.group;
    if (g){ g.userData.held=false; g.rotation.x = 0; g.rotation.z = 0; }
    C3.setTargetOffset(0, 0);
    C3.setZoom(s.zoom0);
    hud();
    if (G.lives <= 0 && !G.over){
      gameOver(s.by);
    }
  }

  // 普通房主先通过模拟层的接触判定；新追兵只有在预警范围实际命中时才走这里。
  api.catchCat = c => beginCatch('cat',c);
  api.releaseCaptor = c => {
    if(catchSeq?.ref===c && !catchSeq.failed)endCatch(catchSeq);
  };
  api.catchStaff = n => n.airportStaff && !n.dead && beginCatch('airportStaff',n);
  api.catchOwner = o => beginCatch('owner',o);
  api.catchPursuer = u => PURSUIT.eligible(u) && G.pursuit.units.includes(u) && beginCatch(u.role,u);
  api.reset=()=>{
    Tide.struggle=null;
    catchSeq=null;
    releaseLift=0;
  };
  api.closeClaim=()=>{
    PlayInput.clear();
    api.reset();
  };
  api.rebel=tryRebel;
  api.active=()=>!!catchSeq;
  api.update=updateCatch;
  api.landing=(dt,group)=>{
    if(releaseLift<=0)return;
    if(!G3.paused)releaseLift=Math.max(0,releaseLift-3.5*dt);
    group.position.y+=releaseLift;
  };
  api.state = function(){
    return catchSeq
      ? { by: catchSeq.by, t: +catchSeq.t.toFixed(3), dur: catchSeq.dur, teleported: !!catchSeq.teleported }
      : null;
  };
  return api;
})();
