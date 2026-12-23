function fixtureMotion(syncFixture,emit){
  const smooth = k => k * k * (3 - 2 * k);
  const easeOut = k => 1 - (1 - k) * (1 - k);
  function startAnim(rec, mode, dur, opts){
    opts = opts || {};
    if(mode==='topple')rec.toppleDir=opts.dir||1;
    rec.anim = {
      mode: mode, t: 0, dur: dur || 0.5, dir: opts.dir || 1,
      acc: 0, baseRot: rec.pivot ? rec.pivot.rotation.z : 0
    };
    if (mode === 'cover' && rec.parts && rec.parts.cover){
      rec.parts.coverBase = { x: rec.parts.cover.position.x, y: rec.parts.cover.position.y };
    }
  }

  function resetPivot(rec){
    if (!rec.pivot) return;
    rec.pivot.rotation.set(0, 0, 0);
    rec.pivot.position.set(0, 0, 0);
    rec.pivot.visible = true;
    syncFixture(rec);
  }

  function updateAnim(rec,dt,now){
    if (rec.toppled && !rec.anim && !rec.needsNpcRepair && rec.recoverAt && now >= rec.recoverAt){
      startAnim(rec, 'recover', 0.55, {});
      rec.toppled = false;
    }
    if (rec.respawnAt && !rec.needsNpcRepair && now >= rec.respawnAt){
      rec.respawnAt = 0;
      resetPivot(rec);
      emit(rec, 0xd9742a, 6, 30, 'up');
    }
    const a = rec.anim;
    if (!a) return;
    a.t += dt;
    const k = clamp(a.t / a.dur, 0, 1);
    if(a.mode==='rattle'){
      const shake=Math.sin(k*Math.PI*5)*(1-k);
      rec.pivot.rotation.z=shake*.115*a.dir;
      rec.pivot.position.y=Math.abs(shake)*.058;
      if(k>=1){resetPivot(rec);rec.anim=null;}
    }else if (a.mode === 'topple'){
      const e = easeOut(k);
      rec.pivot.rotation.z = a.dir * 1.28 * e;
      rec.pivot.position.y = 0.20 * e;
      if (k >= 1){ rec.toppled = true; rec.recoverAt = rec.needsNpcRepair ? 0 : now + 9.0; rec.anim = null; }
    } else if (a.mode === 'recover'){
      const e = smooth(k);
      rec.pivot.rotation.z = a.dir * 1.28 * (1 - e);
      rec.pivot.position.y = 0.20 * (1 - e);
      if (k >= 1){ resetPivot(rec); rec.anim = null; }
    } else if (a.mode === 'kick'){
      const e = k;
      rec.pivot.position.x = a.dir * 1.9 * e;
      rec.pivot.position.y = Math.sin(e * Math.PI) * 1.25;
      rec.pivot.rotation.x = e * 4.2;
      rec.pivot.rotation.z = a.dir * e * 1.2;
      if (k >= 1){
        rec.pivot.visible = false;
        rec.toppled = true;
        rec.respawnAt = rec.needsNpcRepair ? 0 : now + 4.2;
        rec.anim = null;
      }
    } else if (a.mode === 'lean'){
      rec.pivot.rotation.x = Math.sin(k * Math.PI) * 0.28;
      if (k >= 1){ resetPivot(rec); rec.anim = null; }
    } else if (a.mode === 'nudge'){
      rec.pivot.rotation.y = Math.sin(k * Math.PI) * 0.24 * a.dir;
      if (k >= 1){ resetPivot(rec); rec.anim = null; }
    } else if (a.mode === 'open'){
      const open = k < 0.25 ? k / 0.25 : (k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1);
      rec.pivot.rotation.y = 0.0;
      if (rec.parts && rec.parts.door) rec.parts.door.rotation.y = -open * 1.25;
      if (k >= 1){ rec.anim = null; }
    } else if (a.mode === 'slide'){
      const open = k < 0.18 ? k / 0.18 : (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
      if (rec.parts && rec.parts.drawer) rec.parts.drawer.position.z = open * 0.30;
      if (k >= 1){ rec.anim = null; }
    } else if (a.mode === 'cover'){
      const open = k < 0.22 ? k / 0.22 : (k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1);
      const cv = rec.parts && rec.parts.cover;
      if (cv){
        const b = rec.parts.coverBase || { x: 0, y: 0.07 };
        cv.position.x = b.x + open * 0.62;
        cv.position.y = b.y + open * 0.03;
        cv.rotation.z = -open * 0.25;
      }
      if (rec.parts && rec.parts.ring) rec.parts.ring.material.opacity = 0.8 * open;
      if (k >= 1){
        if (cv){ cv.position.x = (rec.parts.coverBase || {}).x || 0; cv.position.y = (rec.parts.coverBase || {}).y || 0.07; cv.rotation.z = 0; }
        if (rec.parts && rec.parts.ring) rec.parts.ring.material.opacity = 0;
        rec.anim = null;
      }
    } else if (a.mode === 'jet'){
      a.acc += dt;
      if (a.acc > 0.14){
        a.acc = 0;
        emit(rec, 0xbfe8ff, 5, 90, 'jet');
      }
      if (rec.parts && rec.parts.jet){
        rec.parts.jet.rotation.z = Math.sin(now * 7) * 0.08;
      }
      if (k >= 1){
        if (rec.parts && rec.parts.jet) rec.parts.jet.visible = false;
        if (rec.parts && rec.parts.puddle) rec.parts.puddle.visible = true;
        rec.anim = null;
      }
    } else {
      if (k >= 1) rec.anim = null;
    }
    if(['topple','recover','kick','lean','nudge','rattle'].includes(a.mode))
      syncFixture(rec,a.mode==='topple'||a.mode==='recover');
  }

  return {startAnim,resetPivot,updateAnim};
}
