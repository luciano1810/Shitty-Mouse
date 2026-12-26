// 场所按楼层恢复可用的机关。交互和冲刺共用对象选择与消耗规则。
const TideIndoorSystems=(()=>{
  const T=TILE;
  const {FURNITURE_TOP,PROGRAM_HOOKS,detectLandmark}=IndoorActivities;
  const stock=indoorStock();
  const {landmarks,recordCeilingDrop}=stock;
  const {triggerLandmark,triggerProgramObject}=indoorEffects(stock);
  let landmarkRoot = null;
  let lastScopeKey = '';
  let activeLandmark = null;

  function currentCtx(){
    if(!G.inBuilding)return null;
    const cur=CITYGAME.current();
    if(!cur||cur.plan.airport)return null;
    return {building:cur.building,level:cur.level,plan:cur.plan,
      scope:WorldManager.layer(),baseY:CITYGAME.floorBaseY()};
  }
  // 室内家具跳跃支撑（由 TideStreetEcology.supportAt 转发调用）
  function supportAt(wx, wz, baseY, curJumpY, jumpVy) {
    const ctx = currentCtx();
    if (!ctx || !ctx.plan.objs) return null;
    if(ctx.plan.newBay&&ctx.level===2&&!G.inBuilding.riding&&!CITYGAME.onStairs()){
      const {x,z,seat,seatTop,soil,soilTop}=newBayTree;
      const radius=Math.hypot(wx-x,wz-z);
      if(radius<=seat+.08){
        const top=(radius<=soil+.04?soilTop:seatTop)-ctx.plan.surfaceY;
        if(curJumpY>=top-.075&&jumpVy<=.8)return {top,moving:false,platform:true};
      }
    }
    let best=null;
    for(const o of CITYPARTS.solidsAt(ctx.scope,wx-.14,wz-.14,wx+.14,wz+.14)){
      if(!o.pieces)continue;
      for(const b of o.contacts){
        if((!best||b.high>best.top)&&ItemPlatforms.canLand(curJumpY,jumpVy,b.high)&&
           ContactMath.distanceSq(b,wx,wz)<=.14*.14)best={top:b.high,moving:false,platform:o};
      }
    }
    // 固定柜台、凳面和桌面沿用房间碰撞的尺寸和家具的落脚判定。
    if(ctx.plan.fittings)for(const a of ctx.plan.fittings){
      if(a.key||best&&a.h<=best.top||a.round&&Math.hypot(wx-a.x,wz-a.z)>a.w/2+.14)continue;
      if(ItemPlatforms.supports(wx,wz,curJumpY,jumpVy,a.x,a.z,a.w/2,a.d/2,a.h))
        best={top:a.h,moving:false,platform:a};
    }
    for (const o of ctx.plan.objs) {
      if (o.broken) continue;
      const topY = FURNITURE_TOP[o.kind];
      if (!topY) continue;
      const hw=(o.w||1)/2,hd=(o.h||1)/2;
      if((!best||topY>best.top)&&ItemPlatforms.supports(wx,wz,curJumpY,jumpVy,o.x+hw,o.y+hd,hw,hd,topY)){
        best={top:topY,moving:false,car:null,platform:o};
      }
    }
    return best;
  }

  function clearLandmark(){
    if(!activeLandmark)return;
    CITYPARTS.unregisterGroup(landmarkRoot);
    landmarkRoot.removeFromParent();
    activeLandmark.mesh=null;
    landmarkRoot=activeLandmark=null;
  }

  function locate(ctx){
    const spec=detectLandmark(ctx);
    if(!spec)return;
    // 在本层安全空地里挑选靠近中部的摆放点
    const free = MAP[0]?.free || [];
    const cx = ctx.plan.x0 + ctx.plan.w * 0.5, cz = ctx.plan.y0 + ctx.plan.h * 0.5;
    let spot = null, bestD = Infinity;
    for (const f of free) {
      if (f.x <= ctx.plan.x0 + 1 || f.y <= ctx.plan.y0 + 1 || f.x >= ctx.plan.x0 + ctx.plan.w - 2 || f.y >= ctx.plan.y0 + ctx.plan.h - 2) continue;
      if (Math.hypot((f.x + 0.5) * T - rat.x, (f.y + 0.5) * T - rat.y) < 2.2 * T) continue;
      const d = Math.hypot(f.x - cx, f.y - cz);
      if (d<bestD&&!CONTACT3.nearOwners(f.x+.5,0,f.y+.5,.84,1.97).size) { bestD = d; spot = f; }
    }
    if (!spot) return;

    const wx = spot.x + 0.5, wz = spot.y + 0.5;
    return {...spec,wx,wz,x:wx*T,y:wz*T,px:wx*T,py:wz*T,baseY:ctx.baseY,scope:ctx.scope,
      type:spec.id==='ins_vault'?'server':spec.id==='dino_stand'?'fossilStand':'counter',
      indoor:true,used:false};
  }
  function mountLandmark(ctx){
    clearLandmark();
    if(!landmarks.has(ctx.scope))landmarks.set(ctx.scope,locate(ctx));
    const lm=landmarks.get(ctx.scope);
    if(!lm||lm.broken||!R3.scene)return;
    activeLandmark=lm;
    landmarkRoot=new THREE.Group();
    landmarkRoot.position.set(lm.wx,lm.baseY,lm.wz);
    lm.mesh=LandmarkModel.build(lm);
    if(lm.used)LandmarkModel.pose(lm.mesh);
    landmarkRoot.add(lm.mesh);
    R3.scene.add(landmarkRoot);
    CITYPARTS.registerGroup(landmarkRoot,{
      type:lm.type,
      scope:ctx.scope,layerY:ctx.baseY,
      beforeBreak(){
        if(!lm.used)triggerLandmark(lm,ctx);
        lm.broken=true;
      }
    });
  }
  function offer() {
    const ctx = currentCtx();
    if (!ctx) return null;
    // 1) 优先提示本层地标精修大机关
    if (activeLandmark && !activeLandmark.used && activeLandmark.scope === ctx.scope) {
      if (Math.hypot(activeLandmark.x - rat.x, activeLandmark.y - rat.y) < 2.3 * T) {
        return {
          kind: 'indoorLandmark', ref: activeLandmark, x: activeLandmark.x, y: activeLandmark.y,
          r: 2.3 * T, label: activeLandmark.label, button: 'E',
          anchor: { x: activeLandmark.wx, z: activeLandmark.wz, base: activeLandmark.baseY, r: 0.85, h: 1.1 }
        };
      }
    }
    // 2) 业态专属家具机制

    const hook=PROGRAM_HOOKS[ctx.plan.program];
    const candidate=stock.nearest(ctx,hook,2.1*T,rat.x,rat.y);
    if(!candidate)return null;
    const {o,wx,wz}=candidate;
    return {
      kind:'indoorProgram',ref:{o,hook},x:wx*T,y:wz*T,r:2.1*T,
      label:hook.label,button:'E',anchor:{x:wx,z:wz,base:ctx.baseY,r:.65,h:.9}
    };
  }
  function use(t) {
    const ctx = currentCtx();
    if (!ctx || !t) return false;
    if (t.kind === 'indoorLandmark') return triggerLandmark(t.ref, ctx);
    if (t.kind === 'indoorProgram' && t.ref) return triggerProgramObject(t.ref.o, t.ref.hook, ctx);
    return false;
  }

  function update(dt) {
    if (!(dt > 0) || !G.running || G.over) return;

    const ctx = currentCtx();
    if (!ctx) {
      if (lastScopeKey) { clearLandmark(); lastScopeKey = ''; }
      return;
    }

    if (ctx.scope !== lastScopeKey) {
      lastScopeKey = ctx.scope;
      mountLandmark(ctx);
      // 检查楼上是否炸穿或坍塌过：进入楼下时真实掉落碎屑刚体！

      stock.drop(ctx,cd=>{
        TideWorldSystems.spawnLoose('carton',cd.x,ctx.baseY+1.8,cd.z,ctx.scope,3,2.2);
        WRECK3.plume({x:cd.x,z:cd.z,base:ctx.baseY,y:ctx.baseY+2.4,scope:ctx.scope},'dust',1.4,1.5);
        addText(cd.x*T,cd.z*T-36,'楼上炸穿的碎砖与杂物砸了下来！','#ffd48a',16);
      });
    }
    if(rat.dashT<=0)return;
    if(activeLandmark&&!activeLandmark.used&&Math.hypot(activeLandmark.x-rat.x,activeLandmark.y-rat.y)<1.7*T){
      triggerLandmark(activeLandmark,ctx);
      return;
    }
    const hook=PROGRAM_HOOKS[ctx.plan.program];
    const candidate=stock.nearest(ctx,hook,1.35*T,rat.x,rat.y);
    if(candidate)triggerProgramObject(candidate.o,hook,ctx);
  }
  function reset(){
    clearLandmark();
    lastScopeKey='';
    stock.clear();
  }

  return {
    update, reset, offer, use, supportAt, recordCeilingDrop,
    PROGRAM_HOOKS, activeLandmark: () => activeLandmark
  };
})();
