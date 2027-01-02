// 直接消费 Godot 命令。一次物理按压共用一份蓄力和缓冲状态。
const PlayInput=(()=>{
  const keys = Object.create(null);
  const movementKeys = new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight']);
  const joy = {x:0,y:0,run:false};
  let touchMove = null;
  let touchLook = null;
  let touchStartT = 0;
  let touchMoved = 0;

  /* 移动方向死区：合力低于这个值当作没推（摇杆漂移、两个键互相抵消） */
  const MOVE_DEAD = 0.08;
  // 每次按键只排一发。一直按住可以跨过冷却，已松开的轻点仅在冷却末尾保留。
  const TAP_BUFFER=.24;
  let queuedCharge=null;
  function cancelChargeInput(){
    queuedCharge=null;
    rat.charging=false;rat.charge=0;rat.chargeSrc=null;
  }
  function pressCharge(src){
    if(rat.charging||queuedCharge||G.over||!G3.started||G3.paused||Capture.active()||
        TIDE_RUNAWAY.active()||TIDE_ISLES.locked()||CITYUI.isOpen())return;
    if(rat.cd>0 || rat.spray){
      queuedCharge={src,held:true};
    }else startCharge(src);
  }
  function liftCharge(src){
    if(queuedCharge?.src===src){
      if(Math.max(rat.cd/(G.evt?.cooldown||1),rat.spray?.time||0)<=TAP_BUFFER)queuedCharge.held=false;
      else queuedCharge=null;
    }else if(rat.chargeSrc===src)releaseCharge();
  }
  function charge(dt){
    if(!G3.started||G3.paused||G.over||Capture.active()||TIDE_RUNAWAY.active()||TIDE_ISLES.locked()){
      if(queuedCharge||rat.charging)cancelChargeInput();
      return;
    }
    // 静止长按左半屏才蓄力，让最初的拖动仍然只控制摇杆。
    if(touchMove&&!touchMove.escaping&&!touchMove.held&&touchMoved<14){
      touchMove.still+=dt;
      if(touchMove.still>=.23){
        touchMove.held=true;
        pressCharge('touch');
      }
    }
    if(queuedCharge&&rat.cd<=0&&!rat.spray){
      const {src,held}=queuedCharge;
      queuedCharge=null;
      pressCharge(src);
      if(!held)liftCharge(src);
    }
    if(rat.charging&&rat.charge>=CFG.chargeFull){
      const info=poopChargeInfo();
      if(info.force>=1&&info.over>=1)releaseCharge();
    }
  }

  /* 暂停 / 失焦 / 换层：按键、蓄力、摇杆一次性清干净，不留“粘键” */
  function clearKeys(keepCharge=false){
    Bite.drop();
    CITYIMPACT.follow(false);
    C3.endDrag();
    joy.x=joy.y=0;joy.run=false;
    for(const code of movementKeys)keys[code]=false;
    if(rat.sprinting)rat.dashT=0;
    rat.sprinting=false;
    queuedCharge=null;
    if (!keepCharge || rat.chargeSrc==='touch')cancelChargeInput();
    touchMove = null; touchLook = null;
  }
  function controller(x,y,rx,ry,dt,run){
    if(!G3.started||G3.paused||G.over||CITYUI.isOpen()||Tide.railState()?.mode==='choose')return;
    joy.x=x;joy.y=y;joy.run=!!run;
    if(rx||ry)C3.controllerLook(rx,ry,dt);
  }
  function padPoop(down){
    if (!down){
      liftCharge('pad');
      return;
    }
    if (!G3.started || G3.paused || G.over || CITYUI.isOpen()) return;
    if (Capture.active()){
      Capture.rebel();
      return;
    }
    pressCharge('pad');
  }
  function releaseController(){
    if((rat.bite||rat.bitePending)?.source==='pad')Bite.drop();
    // A disconnected controller must not fire a charged action, nor release
    // a simultaneous keyboard charge or the player's physical Shift key.
    joy.x=joy.y=0;joy.run=false;
    if(rat.chargeSrc==='pad'||queuedCharge?.src==='pad')cancelChargeInput();
  }
  function flight(){
    if(!G3.started||G3.paused||G.over||CITYUI.isOpen())return {drive:0,turn:0};
    const drive=(+!!keys.KeyW)-(+!!keys.KeyS)||-(touchMove?.dy||joy.y||0);
    const turn=(+!!keys.KeyD)-(+!!keys.KeyA)||touchMove?.dx||joy.x||0;
    return {drive:Math.max(-1,Math.min(1,drive)),turn:Math.max(-1,Math.min(1,turn))};
  }
  function movement(){
    if(!G3.started||G3.paused||Capture.active()||CITYUI.isOpen())return {x:0,y:0};
    const f=C3.forward(),r=C3.right();
    let mx = 0, mz = 0;
    if (keys.KeyW){ mx += f.x; mz += f.z; }
    if (keys.KeyS){ mx -= f.x; mz -= f.z; }
    if (keys.KeyD){ mx += r.x; mz += r.z; }
    if (keys.KeyA){ mx -= r.x; mz -= r.z; }
    /* 触屏左半屏摇杆：dx = 屏幕右，dy = 屏幕下 → 换算成“右 + 退”，
       不能把屏幕坐标直接当世界坐标加 */
    if (touchMove){
      mx += r.x * touchMove.dx - f.x * touchMove.dy;
      mz += r.z * touchMove.dx - f.z * touchMove.dy;
    }

    // Let keyboard and touch keep their normalised velocity. Only a physical
    // stick has a continuous throttle. A pressed key overrides stick drift.
    const stick = !mx && !mz && !!(joy.x || joy.y);
    if(stick){
      mx=r.x*joy.x-f.x*joy.y;
      mz=r.z*joy.x-f.z*joy.y;
    }
    const n = Math.hypot(mx, mz);
    if (n < (stick ? .001 : MOVE_DEAD)) return { x: 0, y: 0 };
    /* 玩家一移动就打断当前交互；cancel 会补 commit，交互不会丢 */
    if (I3.busy()) I3.cancel();
    const analog=stick?Math.min(n,1):1;
    return { x: mx / n * analog, y: mz / n * analog, analog,
      run: !!(keys.ShiftLeft || keys.ShiftRight || joy.run) };
  }

  // Godot 只在游玩且没有遮挡输入的页面时捕获鼠标。
  function locked(){
    return !Tide.mobile&&G3.started&&!G.over&&!G3.paused&&!CITYUI.isOpen();
  }
  function key(code,down,source){
    if(!down){
      if(code==='KeyE')Bite.release(source||'keyboard');
      if(movementKeys.has(code))keys[code]=false;
      return;
    }
    if(!G3.started||G.over||CITYUI.key(code))return;
    if(code==='KeyM'&&!G3.paused){
      if(CITYUI.isOpen())CITYUI.close();else CITYUI.openMap();
      return;
    }
    if(CITYUI.isOpen()){
      if(code==='Escape')CITYUI.close();
      return;
    }
    if(G3.paused){
      if(code==='Escape')G3.pauseGame(false);
      return;
    }
    const caught=Capture.active();
    if(caught&&code==='Space'){Capture.rebel();return;}
    if(BAYRAIL.keydown(code))return;
    if(code==='Escape'&&ROOFS3.stopView())return;
    if(code==='Escape'){G3.pauseGame(true);return;}
    // 抓住时仍记住方向和奔跑键，挣脱后立即恢复移动。
    if(movementKeys.has(code)){keys[code]=true;return;}
    if(caught)return;
    if((code.startsWith('Arrow')||code==='Enter')&&TIDE_DECK.key(code))return;
    if(code==='KeyQ'){
      if(rat.bite||rat.bitePending)Bite.drop();
      else if(!rat.jumpY)tumblePlayer(rat.ang,clamp(Math.hypot(rat.vx,rat.vy),112,410),3.25);
    }
    if(code==='KeyE')Interactions.use(source||'keyboard');
    if(code==='Space')tryJump();
  }
  function touch(type,id,x,y){
    if(type==='pointerdown'){
      const escaping=!!Capture.active();
      if(escaping&&(!Capture.rebel()||touchMove))return;
      if(x<innerWidth*.45){
        if(touchMove)return;
        touchMove={id,x,y,dx:0,dy:0,escaping,still:0,held:false};
        touchStartT=performance.now();
        touchMoved=0;
      }else touchLook={id,x,y};
    }else if(type==='pointerup'){
      if(touchMove?.id===id){
        const quick=!touchMove.escaping&&performance.now()-touchStartT<260&&touchMoved<14;
        if(touchMove.held)liftCharge('touch');
        else if(quick&&!rat.charging){
          pressCharge('touch');
          liftCharge('touch');
        }
        touchMove=null;
      }
      if(touchLook?.id===id)touchLook=null;
    }else if(type==='pointermove'){
      if(touchMove?.id===id){
        const dx=x-touchMove.x,dy=y-touchMove.y;
        touchMoved=Math.max(touchMoved,Math.hypot(dx,dy));
        touchMove.dx=clamp(dx/55,-1,1);
        touchMove.dy=clamp(dy/55,-1,1);
      }else if(touchLook?.id===id){
        C3.touchLook(x-touchLook.x,y-touchLook.y);
        touchLook.x=x;touchLook.y=y;
      }
    }
  }
  function pointer(type,button,x,y,dx,dy,id){
    if(type==='pointercancel'){clearKeys();return;}
    if(!G3.started||G3.paused||G.over||CITYUI.isOpen())return;
    if(id!=null){touch(type,id,x,y);return;}
    if(type==='pointermove'){C3.mouseLook(x,y,dx,dy,locked());return;}
    if(type==='pointerup'){
      C3.endDrag();
      if(button===0)liftCharge('mouse');
      return;
    }
    if(type!=='pointerdown')return;
    if(button===1||button===2)C3.startDrag(x,y);
    else if(button===0){
      if(Capture.active())Capture.rebel();
      else pressCharge('mouse');
    }
  }
  return {key,pointer,locked,movement,flight,controller,padPoop,releaseController,
    charge,cancelCharge:cancelChargeInput,clear:clearKeys};
})();
