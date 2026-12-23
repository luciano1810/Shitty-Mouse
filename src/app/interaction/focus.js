// 交互注册表负责选取和执行，场景提供落脚位置、模型锚点、可见性与屏幕投影。
const FocusView=(()=>{
  const {tracked}=ActorModels;
  let highlightBeam = null;
  function doorFor(t){
    const o=t?.kind==='source'&&t.ref.obj;
    return o?(F3.anim(o)||P3.anim(o)):null;
  }

  function itemFx(ref, lift, scale){
    const m = tracked.items.get(ref);
    if (!m || !m.group) return;
    if (lift) m.group.position.y += lift;
    m.group.scale.setScalar(scale);
  }

  function i3Sfx(name){
    if(name==='door'||name==='search'||name==='pickup')AU.emit(name,auXY());
    else if(name==='stairs')sfx.stairs();
    else if(name==='pipe')sfx.pipeIn();
    else sfx.click();
  }
  function useSpotNear(t){
    if (!t) return null;
    if (t.handle && (t.kind==='building'||t.kind==='exit')) return t.handle;
    if (t.kind==='street') return {x:t.x,y:t.y};
    if (t.kind === 'hole') return { x: t.x, y: t.y };
    let box = null;
    if (t.kind === 'stairs' || t.kind === 'pipe'){
      box=CONTACT3.sourceBox(t.ref);
      if(!box)return {x:t.x,y:t.y};
    }
    if (t.kind === 'source') box = sourceBox(t.ref);
    else if (t.kind === 'item') box = { x0: t.ref.x - TILE/2, y0: t.ref.y - TILE/2, x1: t.ref.x + TILE/2, y1: t.ref.y + TILE/2 };
    else if (t.kind === 'npc') box = { x0: t.ref.x - 20, y0: t.ref.y - 20, x1: t.ref.x + 20, y1: t.ref.y + 20 };
    if (!box) box = { x0: t.x - TILE/2, y0: t.y - TILE/2, x1: t.x + TILE/2, y1: t.y + TILE/2 };

    const pad = 17, steps = 6;
    let best = null, bd = 1e9;
    for (let i = 0; i <= steps; i++){
      const k = i / steps;
      const xs = box.x0 + (box.x1 - box.x0) * k;
      const ys = box.y0 + (box.y1 - box.y0) * k;
      const cands = [
        { x: xs, y: box.y0 - pad }, { x: xs, y: box.y1 + pad },
        { x: box.x0 - pad, y: ys }, { x: box.x1 + pad, y: ys }
      ];
      for (const c of cands){
        if (!canStand(c.x, c.y, 11)) continue;
        if (!lineOfSight(rat.x, rat.y, c.x, c.y)) continue;
        const d = dist(rat.x, rat.y, c.x, c.y);
        if (d < bd){ bd = d; best = c; }
      }
    }
    return best || useSpotFor(t, 11);
  }
  function targetSpot(t){ return focusSpotFor(t); }

  /* 交互位缓存
     ---------------------------------------------------------
     useSpotNear 每次要做 24 次站立/视线检查，而 nearestTarget 对每个
     候选都要问一次「看不看得见」，直接每帧全算会白烧 CPU。
     按 ref + 楼层 + 玩家所在的 8px 格子缓存：玩家不动就不重算。 */
  const spotCache = new WeakMap();
  function focusSpotFor(t){
    if(t?.kind==='loose' || t?.kind==='prank' || t?.kind==='district' || t?.kind==='ebike' || t?.kind==='marinaService' || t?.ref?.machine || t?.ref?.column || t?.ref?.isle)return {x:t.x,y:t.y};
    if(t?.ref?.airport){
      const d=dist(rat.x,rat.y,t.x,t.y);
      const k=Math.max(0,1-(t.ref.owner?26:4)/Math.max(d,.01));
      return {x:rat.x+(t.x-rat.x)*k,y:rat.y+(t.y-rat.y)*k};
    }
    if (!t) return null;
    const rx = Math.round(rat.x / 8) * 8;
    const ry = Math.round(rat.y / 8) * 8;
    const rec=spotCache.get(t.ref);
    if(rec&&rec.fl===G.floor&&rec.rx===rx&&rec.ry===ry)return rec.sp;
    const sp=useSpotNear(t)||{x:t.x,y:t.y};
    if(t.ref&&typeof t.ref==='object')spotCache.set(t.ref,{fl:G.floor,rx,ry,sp});
    return sp;
  }
  function visibleTarget(t){
    if(t.kind==='district'||t.kind==='ebike')return true;
    if(t.kind==='marinaService')return CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.owner);
    if(t.ref?.machine)return !CONTACT3.ready||CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.machine);
    if(t.ref?.column)return !CONTACT3.ready||CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.column);
    if(t.ref?.service==='seat'&&TIDE_AIRPORT.seated()?.self===t.ref.owner)return true;
    if(t.talk)return lineOfSight(rat.x,rat.y,t.x,t.y);
    const sp = targetSpot(t);
    return lineOfSight(rat.x, rat.y, sp.x, sp.y);
  }

  // 投影包围盒的八个角，取画面内的可见部分。俯视时物体高度不会直接变成屏幕高度。
  const viewPoint = new THREE.Vector3();
  function projectAnchor(a){
    const camera=C3.camera;
    if (!camera) return null;
    let left=innerWidth, right=0, top=innerHeight, bottom=0;
    for (let i=0;i<8;i++){
      viewPoint.set(a.x+(i&1?1:-1)*(a.hx??a.r),a.base+(i&2?(a.height??a.h):0),
        a.z+(i&4?1:-1)*(a.hz??a.r)).applyMatrix4(camera.matrixWorldInverse);
      if (-viewPoint.z<camera.near || -viewPoint.z>camera.far) continue;
      viewPoint.applyMatrix4(camera.projectionMatrix);
      const x=(1+viewPoint.x)*innerWidth*.5, y=(1-viewPoint.y)*innerHeight*.5;
      left=Math.min(left,x); right=Math.max(right,x);
      top=Math.min(top,y); bottom=Math.max(bottom,y);
    }
    left=Math.max(0,left); right=Math.min(innerWidth,right);
    top=Math.max(0,top); bottom=Math.min(innerHeight,bottom);
    if (!(right>left && bottom>top)) return null;
    return {x:(left+right)/2,y:(top+bottom)/2,rx:(right-left)/2,ry:(bottom-top)/2};
  }

  const _aimBox = new THREE.Box3(), _aimInv = new THREE.Matrix4();
  function modelAnchor(t, map){
    const mdl = map ? map.get(t.ref) : t.ref;
    if (!mdl || !mdl.group) return null;
    if (map === tracked.npcs){
      const pos = mdl.group.position, sc = t.ref?.look?.scale || 1;
      const lying = !!(t.ref?.dead || t.ref?.state === 'downed' || t.ref?.state === 'slip');
      const height = (lying ? .42 : 1.72) * sc;
      return { x: pos.x, z: pos.z, base: pos.y, height, hx: .28 * sc, hz: .28 * sc, h: Math.max(1.2, height + .9) };
    }
    mdl.group.updateMatrixWorld(true);
    const dynamic = !!(mdl.anim || t.ref?.anim);
    if (!mdl._localAimBox || dynamic){
      _aimBox.setFromObject(mdl.group);
      if (!isFinite(_aimBox.min.x) || !isFinite(_aimBox.max.x)) return null;
      if (!dynamic){
        _aimInv.copy(mdl.group.matrixWorld).invert();
        mdl._localAimBox = _aimBox.clone().applyMatrix4(_aimInv);
      }
    } else {
      _aimBox.copy(mdl._localAimBox).applyMatrix4(mdl.group.matrixWorld);
    }
    const base = _aimBox.min.y;
    const top = _aimBox.max.y;
    return {
      x: (_aimBox.min.x + _aimBox.max.x) / 2,
      z: (_aimBox.min.z + _aimBox.max.z) / 2,
      base, height:top-base,
      hx:(_aimBox.max.x-_aimBox.min.x)/2, hz:(_aimBox.max.z-_aimBox.min.z)/2,
      h: Math.max(1.2, top - base + 0.9)
    };
  }

  function anchorOf(t){
    if(t.anchor)return t.anchor;
    const baseFloor = G.inBuilding ? CITYGAME.floorBaseY() : G.floor===1 ? FLOOR1_Y :
      (CITYGAME.groundYAt(t.x,t.y) || 0);
    if (t.kind==='cityact' && t.ref.group) return modelAnchor(t) ||
      {x:w3x(t.x),z:w3z(t.y),base:baseFloor,r:.45,h:1.6};
    if (t.kind==='elevator'){
      const obj=t.ref.plan.elevator;
      return {x:w3x(obj.wx),z:w3z(obj.wz),base:baseFloor,r:.7,h:2.2};
    }

    if (t.kind === 'item'){
      const a = modelAnchor(t, tracked.items);
      if (a) return a;
      return { x: w3x(t.x), z: w3z(t.y), base: baseFloor, r: 0.36, h: 1.35 };
    }
    if (t.kind==='street'){
      const a=t.ref;
      if(a.isle)return {x:a.x,z:a.z,base:.16,r:.42,h:.49};
      return {x:w3x(a.cx*TILE),z:w3z(a.cz*TILE),base:baseFloor,
        r:Math.max(a.width||1,a.depth||1)*.52,h:1.55};
    }
    if (t.kind === 'npc'){
      if(t.ref.rail){
        const n=t.ref;
        return {x:w3x(n.x),z:w3z(n.y),base:n.deckY,r:.44,h:1.92*n.look.scale-.34*n.seatMix};
      }
      const a = modelAnchor(t, tracked.npcs);
      if (a) return a;
      return { x: w3x(t.x), z: w3z(t.y), base: baseFloor, r: 0.46, h: 2.0 };
    }
    if (t.kind === 'source'){
      const b = sourceBox(t.ref);
      if (b){
        return {
          x: (b.x0 + b.x1) / 2 / TILE,
          z: (b.y0 + b.y1) / 2 / TILE,
          base: baseFloor,
          height: CONTACT3.bounds(t.ref.obj)?.high || (/冰箱|衣柜|货架/.test(t.label) ? 1.8 : 1),
          hx:(b.x1-b.x0)/TILE/2, hz:(b.y1-b.y0)/TILE/2,
          h: 2.6
        };
      }
    }
    return {
      x: w3x(t.x), z: w3z(t.y), base: baseFloor,
      r: (t.kind === 'stairs' || t.kind === 'pipe' || t.kind === 'hole') ? 0.62 : 0.5,
      height: ['hole','stairs','pipe'].includes(t.kind) ? .45 : 1.65, h: 2.4
    };
  }

  /* 最近的「看得见 + 在镜头前」的可交互物。
     遮挡由 visibleTarget（真实视线）筛，屏幕外由 projectAnchor 筛；
     不再像旧版那样注释写着剔除、实际第一项直接 return。 */
  const _candBuf = [];
  function nearestTarget(maxPx, frontOnly, list){
    const src = list || interactables();
    _candBuf.length = 0;
    for (let i = 0; i < src.length; i++){
      const t = src[i];
      const dx = rat.x - t.x, dy = rat.y - t.y;
      if (!t.doorFocus && (Math.abs(dx) >= maxPx || Math.abs(dy) >= maxPx)) continue;
      const d = Math.hypot(dx, dy);
      const service = t.kind==='marinaService' && d<=t.r && d<=maxPx;
      if (d >= maxPx && !t.doorFocus && !service) continue;
      const prio = (t.doorFocus || service || (t.ref?.isle && d<=t.r)) ? -1e6 + d : d;
      _candBuf.push({ t, d, service, prio });
    }
    if (!_candBuf.length) return null;
    _candBuf.sort((a, b) => a.prio - b.prio);
    const maxCheck = Math.min(_candBuf.length, 8);
    for (let i = 0; i < maxCheck; i++){
      const { t, d, service } = _candBuf[i];
      if (!visibleTarget(t)) continue;
      const anchor = anchorOf(t), screen = projectAnchor(anchor);
      if (t.doorFocus || service || (t.ref?.isle && d<=t.r)) return { t, anchor, screen };
      if (frontOnly && !screen && !((t.ref?.machine||t.ref?.column) && d<=t.r)) continue;
      return { t, anchor, screen };
    }
    return null;
  }

  function focusLabel(t){
    const name=String(t.label||'').split(' · ').pop().replace(/（\d+份）$/,'');
    switch(t.kind){
      case 'source':return (/冰箱|冷柜/.test(name)?'打开':name==='果盘'?'偷吃':'翻找')+name;
      case 'item':return t.ref?.verb || ('使用'+name);
      case 'npc':return t.talk?t.label:t.verb?.startsWith('顺走')?t.verb:(t.verb||'扑向')+t.ref.name;
      case 'pipe':return '钻进管道';
      case 'hole':return G.inHole?'钻出鼠洞':'钻进鼠洞';
      case 'station':return '呼叫电梯';
      case 'street':return (t.ref?.machine||t.ref?.column) ? t.label+' · '+t.verb : t.label;
      case 'elevator':return t.label;
      case 'building':case 'exit':return t.verb||'开门';
      default:return t.label;
    }
  }
  function focusInfo(t,f){
    const label=focusLabel(t),button=t.button||'E',st=I3.state();
    const span=st ? (st.impact>0 ? st.impact : st.dur) : 0;
    return {
      text:button+' '+label,
      focus:{label,button,screen:f.screen,reach:f.reach,busy:I3.busy(),
        rail:BAYRAIL.active(),passenger:!!t.ref?.rail,progress:span>0?Math.min(1,st.t/span):0}
    };
  }
  Interactions.connect({anchorOf,projectAnchor,focusSpotFor,nearestTarget});
  function init(){
    const bg = new THREE.CylinderGeometry(0.045, 0.075, 2.4, 10, 1, true);
    const bm = new THREE.MeshBasicMaterial({
      color: 0xffd08a, transparent: true, opacity: 0.32,
      side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    // 顶部逐渐消散，保留指示物体的亮色根部，避免日间出现贯穿房间的白柱。
    const strip=inkCanvas(4,64);
    const ctx=strip.getContext('2d'),fade=ctx.createLinearGradient(0,0,0,64);
    fade.addColorStop(0,'rgba(255,255,255,0)');
    fade.addColorStop(.54,'rgba(255,255,255,.11)');
    fade.addColorStop(.88,'rgba(255,255,255,.58)');
    fade.addColorStop(1,'rgba(255,255,255,.04)');
    ctx.fillStyle=fade;ctx.fillRect(0,0,4,64);
    bm.map=new THREE.CanvasTexture(strip);
    highlightBeam = new THREE.Mesh(bg, bm);
    highlightBeam.visible = false;
    highlightBeam.renderOrder = 4;
    R3.add(highlightBeam);

    I3.init({
      rat:()=>ActorModels.player,sfx:i3Sfx,door:doorFor,itemFx,feed:ImpactFeedback.feedEvent,
      shake(v){G.shake=Math.max(G.shake,v);G.shakeT=.1;},
      burst(px,py,color,count,power){FX3.burst(w3x(px),w3z(py),color,count,power);}
    });
  }
  function update(){
    if (!G3.started) return;
    const f=Interactions.update();
    const t = f ? f.t : null;

    const off = G3.paused || G.over || Capture.active() || CITYUI.isOpen();
    const a = f?.anchor;

    /* 光柱只用来标「是哪个东西」；地上不再画光圈（用户明确不要） */
    if (highlightBeam){
      // 入口由门楣灯指示，保持门内外的视线通透。
      if (!t || off || t.kind==='railAction' || t.kind==='building' || t.kind==='exit' || t.kind==='elevator'){
        highlightBeam.visible = false;
      } else {
        const pulse = 1 + Math.sin(G.t * 4.2) * 0.05;
        const tone = f.reach ? 0xffd08a : 0x93a7b8;
        if (highlightBeam.material.color.getHex() !== tone){
          highlightBeam.material.color.setHex(tone);
        }
        // Native HUD follows the projected object and remains visible in HDR.
        // Avoid a translucent shaft piercing the tabletop in close-up.
        highlightBeam.visible = false;
        highlightBeam.position.set(a.x, a.base + a.h / 2, a.z);
        highlightBeam.scale.set(1, (a.h / 2.4) * pulse, 1);
        highlightBeam.material.opacity = (f.reach ? 0.046 : 0.019) + Math.sin(G.t * 4.2) * 0.009;
      }
    }

    const info=!off&&t?focusInfo(t,f):null;
    UI3.setFocus(info&&f.screen&&(f.reach||info.focus.busy)?info.focus:null);
    const underground=TideSewer.active();
    const hint=off||underground||TIDE_RUNAWAY.active()?'':CITYGAME.passageHint();
    const textOnly=underground||t?.kind==='elevator'||t?.kind==='prank';
    UI3.setPrompt(textOnly&&!f?.screen?(info?.text||''):hint);
  };

  return {init,update,hide(){highlightBeam.visible=false;}};
})();
