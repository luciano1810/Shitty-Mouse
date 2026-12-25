// 近场由 Jolt 驱动。远离玩家、离开原空间后，用交接瞬间的位姿和速度继续。
function looseFixtureMotion({swing,spin,restRotation,settle,supportY,checkFloor}){
  return function advance(it,dt,wind){
    it.age += dt;
    if(it.floor)checkFloor(it);
    if (it.jolt){
      if(it.landed)it.char=Math.min(1,it.char+dt*.5);
    }else if (it.mode === 'sway'){
      it.swayT += dt;
      const gust = Math.min(.12,Math.hypot(wind.x,wind.y)*.012);
      const damp = Math.exp(-it.swayT * 0.42);
      const ax = (Math.sin(it.swayT * 6.4) * it.swayAmp * damp) + gust * 0.5;
      const az = (Math.cos(it.swayT * 5.1 + 0.7) * it.swayAmp * 0.72 * damp);
      swing(it,ax,az);
      it.y=it.baseY+supportY(it.q,it.half);
    } else if (!it.landed){
      it.vy -= 18 * dt;
      it.vx += wind.x * 0.12 * dt;
      it.vz += wind.y * 0.12 * dt;
      it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
      spin(it,dt);
      if (it.x < 1){ it.x = 1; it.vx = Math.abs(it.vx) * 0.35; }
      if (it.x > COLS - 1){ it.x = COLS - 1; it.vx = -Math.abs(it.vx) * 0.35; }
      if (it.z < 1){ it.z = 1; it.vz = Math.abs(it.vz) * 0.35; }
      if (it.z > ROWS - 1){ it.z = ROWS - 1; it.vz = -Math.abs(it.vz) * 0.35; }
      const sy = supportY(it.q, it.half);
      const floor = it.baseY + sy;
      if (it.y <= floor){
        it.y = floor;
        if (it.vy < -2.0){
          it.vy = -it.vy * 0.30;
          it.vx *= 0.64; it.vz *= 0.64;
          it.wx *= 0.55; it.wy *= 0.55; it.wz *= 0.55;
        } else {
          it.vy = 0; it.vx *= 0.55; it.vz *= 0.55;
          it.landed = true; it.char = 0.35;it.rest=restRotation(it.q);
          if (it.o && it.o.thrown){ it.o.thrown.landed = true; }
        }
      }
    } else {
      /* 落地后慢慢焦黑、停稳，不消失 */
      if (it.char < 1) it.char = Math.min(1, it.char + dt * 0.5);
      const friction=Math.exp(-6.5*dt);
      it.vx*=friction;it.vz*=friction;
      it.x+=it.vx*dt;it.z+=it.vz*dt;
      settle(it,1-Math.exp(-15*dt));
      it.y=it.baseY+supportY(it.q,it.half);
    }
  };
}
