/* =========================================================
   0. 基础
   ========================================================= */
const cvs = document.getElementById('c');
const ctx = cvs.getContext('2d');
const el = id => document.getElementById(id);

const rnd = (a,b) => a + Math.random()*(b-a);
const clamp = (v,a,b) => v<a?a:(v>b?b:v);
const dist = (ax,ay,bx,by) => Math.hypot(ax-bx, ay-by);
const pick = a => a[(Math.random()*a.length)|0];
const TAU = Math.PI*2;
const hash = (a,b) => {
  let h = (a|0)*374761393 + (b|0)*668265263;
  h = (h ^ (h>>13)) * 1274126177;
  return ((h ^ (h>>16)) >>> 0) / 4294967295;
};
function rr(x,y,w,h,r){
  r = Math.min(r, w*0.5, h*0.5);
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}

/* =========================================================
   0.5 噪音 / 特效池
   ========================================================= */
const HEAR_GAIN = 6.0;     // 噪音 → 主人们听觉刺激的换算（一坨普通屎约 0.36）
const HEAR_DECAY = 11;     // 每秒散掉多少（越大越"忘得快"）

function addNoise(amount, x, y, silent){
  amount *= G.evt?.noise ?? 1;
  if (G.quietT > 0) amount *= 0.45;
  if(!silent)Senses.noise(x,y,amount);
  G.noise = Math.min(CFG.noiseMax, G.noise + amount);
  if (G.pursuit && amount>0 && !silent && (x==null || Math.hypot(x-rat.x,y-rat.y)<3*TILE))
    G.pursuit.noiseUntil = G.t + 1.15;

  /* 声音按距离送到每户人家。
     全局 G.noise 只留给 HUD 和猫；真正决定"主人醒不醒"的是
     每个主人自己那一份 —— 远的声音到他耳朵里已经很小了。
     墙会挡掉一部分：在同一栋房子里听得最清楚，隔着街基本听不见。 */
  if (!silent && x !== undefined && y !== undefined && G.owners){
    for (const o of G.owners){
      if (!o) continue;
      const d = dist(x, y, o.x, o.y);
      // 40px 以内是满的；800px 以外基本为零
      let k = 1 - (d - 40) / 760;
      if (k <= 0) continue;
      k = k*k;
      // 同屋加成：如果发声点就在他家四壁里，听得更清
      if (o.box && x > o.box.x0*TILE && x < (o.box.x1+1)*TILE &&
                   y > o.box.y0*TILE && y < (o.box.y1+1)*TILE) k *= 1.55;
      /* 换算系数：一坨屎的动静(约4)在同一个房间里，
         乘完大约是 30 —— 拉三坨他就该醒了（门槛是 100）。 */
      o.heardRaw = Math.min(160, (o.heardRaw || 0) + amount * k * HEAR_GAIN);
      o.heardT = G.t;
      // 足够响亮才值得改道。短时间内保留较响的声源，不追着沿途细小脚步抖动。
      if(o.floor===G.floor && amount*k>2 && (!o.sound || G.t-o.sound.t>.8 || amount*k>=o.sound.strength)){
        o.sound={x,y,t:G.t,strength:amount*k};
      }
    }
    if(amount>=7 && !rat.deck && !(typeof BAYRAIL!=='undefined' && BAYRAIL.active())){
      for(const n of G.npcs || []){
        if(n.floor!==G.floor || n.dead || n.state!=='walk' || n.seesRat)continue;
        const range=Math.min(230,58+amount*6)*(n.persona.oblivious?.54:1);
        if(dist(x,y,n.x,n.y)>range)continue;
        if(n.meeting && amount>=14)npcEndMeeting(n);
        if(!n.meeting)npcHear(n,x,y,.52+(n.seed%9)*.04);
      }
    }
  }

  if (amount > 6 && x !== undefined) ring(x, y, '#9cbcff', 4, 34, 0.35);
}

function addText(x,y,txt,color,size){
  G.texts.push({ x, y, txt, color:color||'#f0e4cc', size:size||13, life:0.9, max:0.9 });
}
function note(txt){
  addText(rat.x, rat.y-34, txt, '#cbbfa8', 12);
}
function ring(x,y,color,r0,r1,dur){
  G.rings.push({ x,y,color,r0,r1,life:dur,max:dur });
}
function burst(x,y,n,color,spd){
  for (let i=0;i<n;i++){
    const a = Math.random()*TAU, v = rnd(20, spd||120);
    G.parts.push({ x,y, vx:Math.cos(a)*v, vy:Math.sin(a)*v-30,
      life:rnd(0.25,0.6), max:0.6, size:rnd(1.2,2.6), color });
  }
}

/* 屏幕大字：世界坐标 → 屏幕坐标 */
function popText(worldX, worldY, txt, color, size){
  const sx = (worldX - cam.x)*cam.zoom;
  const sy = (worldY - cam.y)*cam.zoom;
  G.pops.push({ sx:clamp(sx, 60, VW-60), sy:clamp(sy, 90, VH-90),
                txt, color, size: size||34, life:0.78, max:0.78 });
}
