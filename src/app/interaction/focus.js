// 交互注册表负责选取和执行，场景提供落脚位置、模型锚点、可见性与屏幕投影。
const FocusView=(()=>{
  const {tracked}=ActorModels;
  function doorFor(t){
    const o=t?.kind==='source'&&t.ref.obj;
    const anim=o?OldFixtures.anim(o):null;
    // 已经手动拉开的门保持原角度，翻找不再合上另一扇门。
    return anim?.kind==='door'&&anim.state()>0?null:anim;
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
    else sfx.click();
  }
  // 以玩家所在的 8 像素单元缓存。目标移动时立即重算。
  const spotCache = new WeakMap();
  function focusSpotFor(t){
    if(t?.kind==='homeDoor')return {x:t.x,y:t.y};
    if(t?.kind==='loose' || t?.kind==='prank' || t?.kind==='district' || t?.kind==='ebike' || t?.kind==='marinaService' || t?.ref?.machine || t?.ref?.column || t?.ref?.isle)return {x:t.x,y:t.y};
    if(t?.ref?.jinghu||t?.ref?.wanxinli||t?.ref?.airport){
      const d=dist(rat.x,rat.y,t.x,t.y);
      const k=Math.max(0,1-(t.ref.owner?26:4)/Math.max(d,.01));
      return {x:rat.x+(t.x-rat.x)*k,y:rat.y+(t.y-rat.y)*k};
    }
    if (!t) return null;
    const rx = Math.round(rat.x / 8) * 8;
    const ry = Math.round(rat.y / 8) * 8;
    const rec=spotCache.get(t.ref);
    if(rec&&rec.fl===G.floor&&rec.rx===rx&&rec.ry===ry&&rec.x===t.x&&rec.y===t.y)return rec.sp;
    const sp=interactionSpot(t);
    if(t.ref&&typeof t.ref==='object')spotCache.set(t.ref,{fl:G.floor,rx,ry,x:t.x,y:t.y,sp});
    return sp;
  }
  function visibleTarget(t){
    if(t.kind==='district'||t.kind==='ebike')return true;
    if(t.kind==='marinaService')return CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.owner);
    if(t.ref?.jinghu||t.ref?.wanxinli)return CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.owner,1.03,t.anchor.h);
    if(t.kind==='source'&&t.ref.obj?.anchor){
      const o=t.ref.obj;
      return CONTACT3.sight(rat.x,rat.y,t.x,t.y,o,1.03,o.anchor.y);
    }
    if(t.ref?.machine)return !CONTACT3.ready||CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.machine);
    if(t.ref?.column)return !CONTACT3.ready||CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.column);
    if(t.ref?.service==='seat'&&TIDE_AIRPORT.seated()?.self===t.ref.owner)return true;
    if(t.talk)return lineOfSight(rat.x,rat.y,t.x,t.y);
    const sp = focusSpotFor(t);
    return lineOfSight(rat.x, rat.y, sp.x, sp.y);
  }

  const projectAnchor=a=>ScreenProjection.box(C3.camera,a);

  const _aimBox = new THREE.Box3(), _aimInv = new THREE.Matrix4();
  function modelAnchor(t, map){
    const mdl = map ? map.get(t.ref) : t.ref;
    if (!mdl || !mdl.group) return null;
    if (map === tracked.npcs||map===tracked.pursuers||map===tracked.owners){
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
    const baseFloor=WorldManager.groundAt(t.x,t.y);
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
      if(t.ref.post?.type==='patient'){
        const j=t.ref.post;
        return {x:w3x(t.x),z:w3z(t.y),base:baseFloor+HospitalCare.height(j),hx:.32,hz:.86,
          height:.34,h:.56};
      }
      if(t.ref.rail){
        const n=t.ref;
        return {x:w3x(n.x),z:w3z(n.y),base:n.deckY,r:.44,h:1.92*n.look.scale-.34*n.seatMix};
      }
      const a = modelAnchor(t,t.pursuer?tracked.pursuers:t.owner?tracked.owners:tracked.npcs);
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
      r: (t.kind === 'stairs' || t.kind === 'hole') ? 0.62 : 0.5,
      height: ['hole','stairs'].includes(t.kind) ? .45 : 1.65, h: 2.4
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
      case 'npc':
        if(t.talk)return t.label;
        if(t.ref.rail)return t.verb?.startsWith('顺走')?t.verb:t.verb+t.ref.name;
        if(t.ref.role==='police')return '按住咬警察裤脚';
        return t.ref.carries&&!t.ref.dropped?'轻点顺走 · 按住咬裤脚':'按住咬裤脚';
      case 'loose':return t.label+' · 按住拖拽';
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
    I3.init({
      rat:()=>ActorModels.player,sfx:i3Sfx,door:doorFor,itemFx,feed:ImpactFeedback.feedEvent,
      shake(v){G.shake=Math.max(G.shake,v);G.shakeT=.1;},
      burst(px,py,color,count,power){FX3.burst(w3x(px),w3z(py),color,count,power);}
    });
  }
  function update(){
    if (!G3.started) return;
    if(rat.bite){
      UI3.setFocus(null);UI3.setPrompt('');return;
    }
    const f=Interactions.update();
    const t = f ? f.t : null;

    const off = G3.paused || G.over || Capture.active() || CITYUI.isOpen() ||
      TIDE_RUNAWAY.active() || TIDE_ISLES.locked();
    // 站牌自带显示屏，浮动交互标签会遮住线路。仍可在牌前查图。
    const sign=t?.kind==='busSign'||t?.ref?.type==='busStop';
    const info=!off&&!sign&&t&&Interactions.valid(t)?focusInfo(t,f):null;
    UI3.setFocus(info&&f.screen&&(f.reach||info.focus.busy)?info.focus:null);
    const underground=TideSewer.active();
    const hint=off||underground||BusRide.active()?'':CITYGAME.passageHint();
    const textOnly=underground||t?.kind==='roofView'||t?.kind==='elevator'||t?.kind==='prank'||t?.kind==='busSeat'||t?.kind==='busButton';
    UI3.setPrompt(textOnly&&!f?.screen?(info?.text||''):hint);
  };

  return {init,update};
})();
