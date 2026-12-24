// 爆炸的抛飞都是平面像素速度、米制高度。叠加第二次冲击时保留原旋转与离地高度。
const IMPACT_GRAVITY=18;
function launchImpulse(o,imp){
  if(!o.launched){o.launched=imp;return;}
  const current=o.launched;
  current.vx+=imp.vx*.5;
  current.vy+=imp.vy*.5;
  current.vz=Math.max(current.vz,imp.vz);
}
function airborneMotion(o,dt,drag){
  const L=o.launched;
  L.t+=dt;
  L.z+=L.vz*dt;
  L.vz-=IMPACT_GRAVITY*dt;
  o.x+=L.vx*dt;
  o.y+=L.vy*dt;
  L.vx*=1-drag*dt;
  L.vy*=1-drag*dt;
  L.rot+=L.spin*dt;
  return L;
}
function impactShake(v){
  G.shake = Math.max(G.shake || 0, v);
  G.shakeT = Math.max(G.shakeT || 0, 0.16);
}

function landActor(e,dt){
  const x=e.x,y=e.y;
  const L=airborneMotion(e,dt,1.1);
  resolveTile(e,12,x,y);
  if (L.z <= 0 && L.vz < 0){
    if (Math.abs(L.vz) > 3.2){
      L.z = 0; L.vz = -L.vz * 0.34;
      L.vx *= 0.55; L.vy *= 0.55;
      burst(e.x, e.y, 6, '#d8c8b0', 120);
      if (Math.abs(L.vz) > 4) impactShake(0.35);
    } else {
      L.z = 0; L.vz = 0;
      L.vx *= 0.6; L.vy *= 0.6;
      if (L.t > 1.5 && Math.hypot(L.vx, L.vy) < 26){
        e.launched = null;
        if(e.state==='launched')e.state='downed';
        e.stun=Math.max(e.stun||0,1.2);
        e.t=0;
        e.downT=1.6;
        if (Math.random() < 0.45){
          addText(e.x, e.y - 40, pick(['哎哟……', '我的腰', '谁撞的我']), '#e0c8a8', 11);
        }
      }
    }
  }
  e.x=clamp(e.x,minWorldX()+12,W-36);
  e.y=clamp(e.y,minWorldY()+12,H-40);
}
function landVehicles(dt,crash){
  for(const c of G.cars){
    if(c.launched){
      const L=airborneMotion(c,dt,.9);
      if (L.z <= 0 && L.vz < 0){
        if (Math.abs(L.vz) > 3.2){
          L.z = 0; L.vz = -L.vz * 0.28;
          L.vx *= 0.5; L.vy *= 0.5;
          L.spin *= 0.6;
          burst(c.x, c.y, 10, '#c8b8a0', 160);
          impactShake(0.5);
        } else {
          L.z = 0; L.vz = 0;
          c.launched = null;
          c.landedT = 0.01;
          c.landTiltX = rnd(0.06, 0.24);
          c.landTiltZ = rnd(-0.45, 0.45);
          if(!c.crashed)crash(c,'boom');
        }
      }
      c.x = Math.max(60, Math.min(W - 60, c.x));
      c.y = Math.max(60, Math.min(H - 60, c.y));
    }
    if(c.landedT>0)c.landedT+=dt;
  }
}
