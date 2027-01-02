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
    if (catchSeq || G3.paused || !G3.started || G.inHole || G.fall || rat.hidden>0 || rat.inv>0 ||
        rat.jetLift || ref?.jetLift || ((TideSewer.active() || TideSewer.transitioning()))) return false;
    if (G.over) return false;

    usePouch();
    /* 只有一条命：这里不再预先扣命。命在「没挣脱」的那一刻才归零，
       挣脱成功就还是 1 条命。 */
    Bite.drop();rat.carFling=null;
    rat.slam=null;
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
      if(ref.boxUntil>G.t)ref.boxCatchAt=G.t;
      ref.stun = 0;
      ref.state = 'chase';
      ref.path = []; ref.pathT = 0;
    } else if(by==='airportStaff' || by==='police' || by==='dog'){
      ref.vx=ref.vy=0;ref.path=[];
      if(ref.x!==rat.x || ref.y!==rat.y)ref.ang=Math.atan2(rat.y-ref.y,rat.x-ref.x);
    } else if (by === 'owner' && ref){
      G.ownerCatches++; ref.caughtCd = 2.4;
      ref.state = 'patrol'; ref.t = 0; ref.path = [];
      recordSurfaceNoise(20,WorldManager.playerSurface());
      if(G.pursuit)G.pursuit.noiseUntil=G.t+1.15;
    }

    releaseLift = 0;
    catchSeq = {
      t: 0, dur: 2.0, by: by, ref: ref || null,
      from: { x: rat.x, y: rat.y },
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
    if (m && m.playOnce && !m.holdPoint && ref.boxCatchAt==null) m.playOnce(by === 'cat' ? 'bite' : 'grab', 1.2);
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
      stunNPC(ref,2.2);
      ref.state = 'patrol'; ref.path = []; ref.pathT = 0; ref.alert = 0;
    } else if (ref){
      const staff=s.by==='owner'||s.by==='airportStaff';
      const slide=s.by!=='dog'&&!ref.altitude;
      const a=Math.atan2(ref.y-rat.y,ref.x-rat.x),speed=slide?300:0;
      beginHumanSlip(ref,staff?1.9:2,Math.cos(a)*speed,Math.sin(a)*speed);
      if(staff){
        ref.torch=.2;ref.path=[];
        if(s.by==='airportStaff')G.npcSlips++;else G.ownerSlips++;
      }else{
        ref.attack=null;ref.cooldown=2.6;
      }
      if(slide){
        ref.ratIncidentUntil=G.t+ref.slipT;
        Evidence.attach(ref,pile);
        Mischief.beginSlide(ref,pile);
        Comedy.slip(ref,pile);
      }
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
  // 抓捕期间 AI 仍能转身巡逻。手部表演独立朝向抓获点，扭头、寻路和门扇开合
  // 均不能把主角带到另一面房间。仅操作本帧的显示矩阵，不写回两方位置或寻路状态。
  const turnSteps=[0,.314,-.314,.628,-.628,1.048,-1.048,1.571,-1.571,2.094,-2.094,Math.PI];
  function handReach(s,root,x,z){
    const {id,body}=HERO3.active;
    if(!s.hand){
      const min=id==='capybara'?.454:id==='hamster'?.295:.363;
      const max=id==='capybara'?.595:id==='hamster'?.478:.537;
      const dx=x-root.position.x,dz=z-root.position.z,d=Math.hypot(dx,dz);
      s.hand={angle:d>.015?Math.atan2(dx,dz):root.rotation.y,reach:clamp(d,min,max)};
    }
    const {angle,reach}=s.hand;
    const blocked=(a,b,r)=>CONTACT3.blocked(a*TILE,b*TILE,r*TILE,G.floor,1.29,s.ref);
    // 门可能在抬手期间移动。缓存方位和臂长，支点始终取本帧受约束后的主角位置。
    for(const turn of turnSteps){
      const a=angle+turn,u=Math.sin(a),v=Math.cos(a);
      if(blocked(x-u*reach,z-v*reach,.138)||blocked(x+u*body.hip,z+v*body.hip,body.rump)||
        blocked(x-u*body.head,z-v*body.head,body.snout))continue;
      s.hand.angle=a;break;
    }
    root.position.x=x-Math.sin(s.hand.angle)*reach;
    root.position.z=z-Math.cos(s.hand.angle)*reach;
    root.rotation.y=s.hand.angle;
    return reach;
  }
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
        const reach=s.by==='owner'||s.by==='airportStaff'?handReach(s,root,px,pz):undefined;
        const grip=hm.holdPoint(patrolHold,HERO3.active.id,reach,s.t).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
        // 住户先蹲到掌心贴上主角，再抬离地面，避免伸手时主角先悬空。
        const contact=s.hand?clamp((s.t-.102)/.046,0,1):env;
        px+=(grip.x-px)*contact;
        pz+=(grip.z-pz)*contact;
        lift=Math.max(0,grip.y-g.position.y)*contact;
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
        let reach = large ? (s.by==='cat'?.59:.5) : (s.by==='cat'?.20:.26);
        if(s.by==='cat'&&s.ref.boxCatchAt!=null){
          // 箱内探头时，抓取点随猫的体型移到纸箱前沿之外。
          hm.group.rotation.y=Math.atan2(dx,dz);
          reach=Math.max(reach,.46*hm.group.scale.z);
        }
        px = cx + dx * reach;
        pz = cz + dz * reach;
        // 猫按住体型较大的卡皮巴拉，金丝熊和老鼠可以被叼起。
        lift = (s.by==='cat' ? (large?.008:HERO3.active.id==='hamster'?.178:.14) : (large?.68:.85))*env;
        /* 头朝捕食者，才是“被叼着”，不是“趴在背上” */
        g.rotation.y = Math.atan2(-dx, -dz);
      }
      s.lift = lift;
      g.position.set(px, g.position.y + lift, pz);
      // 抓取点已在世界坐标里，抬起的高度也要跟随。推近不改存档。
      const mix=s.t<s.window+.25?clamp((s.t-.08)/.35,0,1):0;
      C3.setCapture((px-w3x(rat.x))*env,(pz-w3z(rat.y))*env,lift,mix);
      g.rotation.z = Math.sin(s.t * 27) * 0.14 * env;
      g.rotation.x = (s.by==='owner' || s.by==='police' ? .18 : s.by==='dog' ? 0 : .10) * env + Math.sin(s.t * 33) * .04 * env;
      if(s.hand)ActorModels.player.fitTail?.(CONTACT3.fitTail);
    }

    if (s.failed && s.t >= s.window + 0.55){ endCatch(s); return; }
  }

  function clearCatch(){
    if(catchSeq?.by==='cat'&&catchSeq.ref)catchSeq.ref.boxCatchAt=null;
    catchSeq=null;
  }
  function endCatch(s){
    clearCatch();
    const g = ActorModels.player?.group;
    if (g){ g.userData.held=false; g.rotation.x = 0; g.rotation.z = 0; }
    C3.setCapture();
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
    C3.setCapture();
    Tide.struggle=null;
    clearCatch();
    releaseLift=0;
  };
  api.closeClaim=()=>{
    PlayInput.clear();
    api.reset();
  };
  api.rebel=tryRebel;
  api.active=()=>!!catchSeq;
  api.update=updateCatch;
  // 抓取近景中只隐藏真正挡住主角的堆叠物。下一帧由 syncWorld 恢复可见性。
  const sight=new THREE.Raycaster(),hits=[];
  function checkSolid(o){
    if(o.isMesh&&!hits.length)o.raycast(sight,hits);
  }
  api.clearView=camera=>{
    if(!catchSeq)return;
    const {ray}=sight;
    ray.origin.copy(camera.position);
    ray.direction.copy(ActorModels.ratGroup().position);
    ray.direction.y+=HERO3.active.body.height*.5;
    ray.direction.sub(ray.origin);
    sight.far=ray.direction.length();
    ray.direction.normalize();
    for(const piles of [tracked.poops,tracked.railPoops]){
      for(const {group} of piles.values()){
        if(!group.visible||ray.distanceSqToPoint(group.position)>1)continue;
        group.updateMatrixWorld();
        hits.length=0;
        group.traverseVisible(checkSolid);
        if(hits.length)group.visible=false;
      }
    }
    hits.length=0;
  };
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
