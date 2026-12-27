function facadeLamps(state){
  function flickerColor(f, on){
    if (!f.attr) return;
    const k = on ? 1 : 0.15;
    const base = f.base;
    const a = f.start * 3;
    const arr = f.attr.array;
    for (let v = 0; v < 4; v++){
      const o = a + v * 3;
      arr[o] = base[0] * k;
      arr[o + 1] = base[1] * k;
      arr[o + 2] = base[2] * k;
    }
    f.attr.needsUpdate = true;
  }

  function updateFlicker(dt){
    for (const b of state.buildings){
      if (!b.flickers.length) continue;
      if (b.lod !== 0 || !b.lod0 || !b.lod0.visible || !b.shell.visible) continue;
      for (const f of b.flickers){
        f.timer -= dt;
        if (f.timer <= 0){
          f.on = !f.on;
          f.timer = f.on ? (0.18 + f.rng() * 1.4) : (0.04 + f.rng() * 0.32);
          flickerColor(f, f.on);
        }
      }
    }
  }
  function updateLighting(dt){
    updateFlicker(dt);
    const lamps=DAY3.view.lamps;
    const mats=state.mats;
    // 近景玻璃会在入夜后才首次创建。灯火也要跟随首次进入街区的时刻。
    if(mats.galleryGlass){
      mats.galleryGlass.emissiveIntensity=.33*lamps;
      mats.galleryGlass.opacity=.62*(1-.23*lamps);
    }
    if(mats.galleryEntryGlass)mats.galleryEntryGlass.opacity=.28*(1-.23*lamps);
    if (state.lastLamps == null || Math.abs(lamps - state.lastLamps) > 5e-4){
      state.lastLamps = lamps;
      mats.win.color.setRGB(.32+.85*lamps,.58+.53*lamps,.84+.16*lamps);
      for(const k in mats.lod1)mats.lod1[k].emissiveIntensity=(k.startsWith('glass')?.86:.73)*(.04+.96*lamps);
      for(const batch of state.farBatches)batch.mesh.material.emissiveIntensity=.77*(.04+.96*lamps);
    }
    const pulse = (.51+.73*lamps) * (1+Math.sin(state.time*2.1)*.065);
    state.mats.neon.color.setRGB(pulse, pulse * 0.97, pulse * 0.94);
    const bp = 0.35 + (Math.sin(state.time * 3.7) > 0.45 ? 0.65 : 0.08);
    state.mats.beacon.color.setRGB(bp, bp * 0.22, bp * 0.16);
  }
  return {updateLighting};
}
