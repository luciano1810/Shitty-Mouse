/* =========================================================
   audio-world —— 脚步 / 环境底噪 / 雨 / 车 / 人群 / 夜晚
   ---------------------------------------------------------
   分工：
     · actions 负责刹车、打滑、碰撞；这里只维护“车一直在响”的
       那一层：引擎低鸣 + 轮胎滚地。
     · 雨的视觉（fx 层的雨丝、雾、闪电）是另一条线，这里不读也不写。
     · 声音全部程序化生成，不加载任何音频文件。

   节点策略：
     · bank.init 里一次性建好所有循环音的节点（底噪、雨、引擎池、人群），
       之后永久常驻，只调 Gain/Filter 参数。
     · update 里只做参数平滑与节流触发；唯一允许新建节点的是雨滴、
       窗玻璃轻响、夜间虫鸣/狗叫 —— 都是低频随机事件，且严格节流。
     · 不直连 destination，全部汇入 AU.bus('amb')。
     · oneshot 内部不建 panner、不接总线：pan 与距离衰减由 AU.sfx 算好，
       只往 o.out 里接。

   材质 → 音色（详见 stepSynth；整体低音收、高频亮）：
     wood     200→105Hz 短咚 + 430→300Hz 木质中频 + 2.5k 木刺
     tile     3.6k 高频点击 + 2.3k 短音 + 36/78ms 两下短混响 + 微量托底
     carpet   200Hz 低通闷噪，无低频正弦，几乎无声
     grass    3.1k / 1.5k 带通沙沙，无低频层
     asphalt  3.1k 硬起音 + 4.9k 细砂，无低频层
     water    900Hz 带通水花 + 2.3k 水沫 + 720→250Hz 下滑

   EQ 取向（主线已有 -7dB@130Hz / +2.6dB@3.2kHz）：
     底噪白噪 400Hz 高通 + 室外 160Hz / 室内 120Hz 高通，另叠 3–6k 极轻嘶声；
     车引擎基频 120–190Hz、低通 760Hz + 160Hz 高通，最多 2 辆且总贡献封顶 0.012。
     雨更“沙沙”；人群带通 1100Hz；脚步去掉多余的低频垫底。
   ========================================================= */
(function(){
'use strict';

const AU = (typeof window !== 'undefined') ? window.AU : null;
if (!AU || typeof AU.bank !== 'function') return;   // 引擎缺席时静默不注册

/* ---------- 本地小工具（不污染全局） ---------- */
const cl = (v, a, b) => (v < a ? a : (v > b ? b : v));
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = (a, b) => a + Math.random() * (b - a);
const rndSign = () => (Math.random() * 2 - 1);

const SURFACES = ['wood', 'tile', 'carpet', 'grass', 'asphalt', 'water'];
const FADE = 0.35;                    // 室内外交叉淡化

const LVL = {
  ambOut: 0.012, ambIn: 0.008,
  hissOut: 0.0015, hissIn: 0.0007,
  rain: 0.0345,       // 小雨层
  rainHeavy: 0.052,   // 暴雨层
  wind: 0.020,
  snow: 0.0050,       // 雪天“几乎无声”，只留空气感
  ash: 0.012,         // 灰烬天干裂风
  siren: 0.010,
  car: 0.036, tire: 0.115,
  crowd: 0.020,
  night: 0.006
};

const W = {
  ready: false,
  a: null,
  amb: null,
  white: null,        // 瞬态/雨/轮胎用的平坦白噪
  pink: null,         // 人群低语用的粉噪（带通后使用）

  base: { src:null, hp400:null, fOut:null, hpOut:null, fIn:null, hpIn:null,
          gOut:null, gIn:null, hiss:null, hbpHi:null, hbpLo:null,
          hgOut:null, hgIn:null, hlpIn:null },
  rain: { src:null, hp:null, lp:null, gain:null, level:0, target:0,
          dropT:0, glassT:2.0, seen:false },
  rainHeavy: { src:null, hp:null, lp:null, gain:null },
  wind: { src:null, hp:null, bp:null, lp:null, gain:null, lfo:null, depth:null, pan:null },
  snow: { src:null, hp:null, lp:null, gain:null, lfo:null, depth:null },
  ash: { src:null, hp:null, bp:null, lp:null, gain:null, lfo:null, depth:null },
  siren: { osc:null, lfo:null, depth:null, bp:null, lp:null, gain:null, pan:null, level:0 },
  wx: { type:'rain', intensity:0.55, windSpeed:0.55, windX:0.55, windY:0.22,
        wetness:0.65, snow:0, rain:0.55, light:0, heavy:0 },
  thunderCount: 0,
  cars: { pool: [] },
  crowd: { src:null, bp:null, gain:null, lfo:null, depth:null, level:0 },
  night: { level:0, t:6 },

  indoor: 0,
  indoorKnown: false,
  lastRainFlag: -1,
  steps: []
};

/* =========================================================
   0. 噪声缓冲（自建，2 秒循环）
   ---------------------------------------------------------
   引擎的 AU.noiseBuf 是 0.5s 带衰减的，循环会听见“呼吸”；
   所以循环音用我们自己这两块。头尾各 20ms 交叉，循环点无接缝。
   ========================================================= */
function buildWhite(a){
  const sr = Math.max(8000, a.sampleRate | 0);
  const len = Math.floor(sr * 2);
  const buf = a.createBuffer(2, len, sr);
  const fade = Math.floor(sr * 0.02);
  for (let ch = 0; ch < 2; ch++){
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < fade; i++){
      const k = i / fade;
      d[i] = d[i] * k + d[len - fade + i] * (1 - k);
    }
  }
  return buf;
}

/* Paul Kellet 粉噪：给人群低语用（带通 1100Hz） */
function buildPink(a){
  const sr = Math.max(8000, a.sampleRate | 0);
  const len = Math.floor(sr * 2);
  const buf = a.createBuffer(2, len, sr);
  const fade = Math.floor(sr * 0.02);
  for (let ch = 0; ch < 2; ch++){
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++){
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = cl((b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11, -1, 1);
      b6 = w * 0.115926;
    }
    for (let i = 0; i < fade; i++){
      const k = i / fade;
      d[i] = d[i] * k + d[len - fade + i] * (1 - k);
    }
  }
  buf.pink = true;
  return buf;
}

/* =========================================================
   1. oneshot 积木（只创建，立即 stop；不建 panner）
   ========================================================= */
function oscHit(a, out, t, f0, f1, dur, type, gain, rate){
  if (!a || !out) return;
  try{
    const r = rate || 1;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(Math.max(20, f0 * r), t);
    if (f1 && f1 !== f0)
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * r), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + dur + 0.02);
  }catch(e){}
}

function nzHit(a, buf, out, t, dur, type, freq, q, gain, rate, delay, off){
  if (!a || !out || !buf) return;
  try{
    const r = rate || 1;
    const tt = t + (delay || 0);
    const s = a.createBufferSource(); s.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = type || 'bandpass';
    f.frequency.setValueAtTime(cl(freq * r, 40, 12000), tt);
    f.Q.value = q || 0.8;
    const g = a.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, gain), tt);
    g.gain.exponentialRampToValueAtTime(0.0001, tt + dur);
    s.connect(f).connect(g).connect(out);
    /* 偏移必须在缓冲长度内：引擎噪声 0.5s，自建循环噪声 2s。
       否则离线渲染时 start(offset>buffer) 会直接静音。 */
    let maxOff = 1.4;
    try{ maxOff = Math.max(0, (buf.duration || 2) - (dur + 0.03)); }catch(e){}
    /* 只在缓冲头部 0–120ms 内抖动：0.5s 缓冲尾部是衰减的，
       随机到尾部会把高频层直接听没。 */
    const o = (off == null) ? Math.random() * Math.min(0.12, maxOff)
                            : Math.min(Math.max(0, off), maxOff);
    s.start(tt, o, dur + 0.02);
    s.stop(tt + dur + 0.02);
  }catch(e){}
}

/* =========================================================
   2. 脚步音色
   ---------------------------------------------------------
   gain 是相对值（1 = 满），实际音量由 AU.sfx 的 out 决定，
   这样不会和引擎的距离衰减重复相乘。
   ========================================================= */
function stepSynth(surface, a, t, out, rate){
  const g = 1;
  const r = rate || 1;
  if (!a || !out) return;
  /* 离线渲染会把同一个 oneshot 接到另一个采样率的 OfflineAudioContext；
     自建 2s 噪声缓冲跨 context 会掉高频，所以离线时改用引擎的噪声。 */
  const nbuf = (W.a && a !== W.a && AU.noiseBuf) ? AU.noiseBuf : W.white;

  if (surface === 'wood'){
    oscHit(a, out, t, 200, 105, 0.085, 'sine', 0.085 * g, r);
    oscHit(a, out, t, 430, 300, 0.045, 'triangle', 0.048 * g, r);
    nzHit(a, nbuf, out, t, 0.055, 'bandpass', 2500, 1.1, 0.260 * g, r);
    nzHit(a, nbuf, out, t, 0.025, 'highpass', 6200, 0.8, 0.030 * g, r);
  } else if (surface === 'tile'){
    nzHit(a, nbuf, out, t, 0.026, 'highpass', 3600, 0.7, 0.090 * g, r);
    oscHit(a, out, t, 2300, 1900, 0.022, 'sine', 0.034 * g, r);
    /* 短混响：两下逐渐变弱的反射 */
    nzHit(a, nbuf, out, t, 0.030, 'bandpass', 2700, 1.4, 0.027 * g, r, 0.036);
    nzHit(a, nbuf, out, t, 0.040, 'bandpass', 2300, 1.4, 0.015 * g, r, 0.078);
    oscHit(a, out, t + 0.004, 150, 90, 0.05, 'sine', 0.030 * g, r);
  } else if (surface === 'carpet'){
    nzHit(a, nbuf, out, t, 0.055, 'lowpass', 200, 0.6, 0.022 * g, r);
  } else if (surface === 'grass'){
    nzHit(a, nbuf, out, t, 0.055, 'bandpass', 3100, 0.7, 0.052 * g, r);
    nzHit(a, nbuf, out, t, 0.075, 'bandpass', 1500, 0.6, 0.030 * g, r, 0.012);
  } else if (surface === 'asphalt'){
    nzHit(a, nbuf, out, t, 0.018, 'highpass', 3100, 0.6, 0.060 * g, r);
    nzHit(a, nbuf, out, t, 0.075, 'bandpass', 4900, 0.9, 0.018 * g, r, 0.006);
  } else { /* water */
    nzHit(a, nbuf, out, t, 0.160, 'bandpass', 900, 0.9, 0.090 * g, r);
    nzHit(a, nbuf, out, t, 0.100, 'highpass', 2300, 0.8, 0.034 * g, r, 0.018);
    oscHit(a, out, t, 720, 250, 0.130, 'triangle', 0.045 * g, r);
    oscHit(a, out, t + 0.03, 1500, 950, 0.05, 'sine', 0.022 * g, r);
  }
}

function stepVoice(surface){
  return function(o){
    try{
      if (!o) return;
      const a = o.a || W.a;
      if (!a) return;
      stepSynth(surface, a, (o.t == null ? a.currentTime : o.t),
                o.out, (o.rate == null ? 1 : o.rate));
    }catch(e){}
  };
}

/* 地面推断（只在事件没带 surface 时兜底；不碰 map.js） */
function inferSurface(x, y){
  try{
    if (typeof tileFloorKind !== 'function' || typeof TILE === 'undefined') return 'asphalt';
    const ch = tileFloorKind(Math.floor(x / TILE), Math.floor(y / TILE));
    switch (ch){
      case '.': case 'c2': case 'h2': case 'w': case 'b': return 'wood';
      case ',': case 'k2': return 'tile';
      case 'r': case 'b2': return 'carpet';
      case 'z': case 'o': case 'g': return 'grass';
      case 'w2': case 'V': return 'water';
      default: return 'asphalt';
    }
  }catch(e){ return 'asphalt'; }
}

/* =========================================================
   3. 步频：速度 → 间隔（0.42s 慢走 … 0.18s 快跑）
   ---------------------------------------------------------
   speed 可能是 0~1 的归一化速度，也可能是 px/s（旧埋点），
   两种都吃：≤2.5 当归一化，否则按 px/s 映射。

   埋点侧已经按实体做过 ≥0.18s 的节流，这里只挡“同一帧重复触发”：
   40px 邻域归并 + 0.22×间隔的软门槛（≤0.09s），不抢它的节奏。
   ========================================================= */
function speedNorm(speed){
  const s = isFinite(+speed) ? +speed : 0.5;
  if (s <= 2.5) return cl(s, 0, 1);
  return cl((s - 40) / 160, 0, 1);
}
function stepInterval(speed){
  const base = lerp(0.42, 0.18, speedNorm(speed));
  return base * (1 + rndSign() * 0.06);   // ±6% 随机，避免机械重复
}

function stepSlot(x, y){
  let best = null, bd = 1e9;
  for (let i = 0; i < W.steps.length; i++){
    const s = W.steps[i];
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bd){ bd = d; best = s; }
  }
  if (best && bd < 40) return best;
  const s = { x, y, t: -1e9 };
  W.steps.push(s);
  if (W.steps.length > 12) W.steps.shift();
  return s;
}

function onFootstep(d){
  try{
    if (!W.ready) return;
    d = d || {};
    const x = +d.x, y = +d.y;
    const hx = isFinite(x), hy = isFinite(y);
    const sx = hx ? x : 0, sy = hy ? y : 0;
    const surface = (typeof d.surface === 'string' && SURFACES.indexOf(d.surface) >= 0)
      ? d.surface : inferSurface(sx, sy);
    const speed = isFinite(+d.speed) ? +d.speed : 0.5;

    /* 同一只脚的重复保护：门槛压到 0.22×间隔（≤0.09s），
       远低于埋点侧的 0.18s，不会把正常的脚步吃掉 */
    const slot = stepSlot(sx, sy);
    const now = AU.now();
    if (now - slot.t < stepInterval(speed) * 0.22) return;
    slot.t = now; slot.x = sx; slot.y = sy;

    const n = speedNorm(speed);
    /* 音量随速度：站着几乎不响，跑起来才实 */
    const vol = (0.20 + 0.30 * n) * rnd(0.86, 1.14);
    const pitch = 1 + rndSign() * 0.06;
    const opts = { gain: vol, rate: pitch, noJitter: true };
    if (hx && hy){ opts.x = x; opts.y = y; }
    AU.sfx('w_step_' + surface, opts);
  }catch(e){}
}

/* =========================================================
   4. init：常驻节点只在这里建一次
   ========================================================= */
function init(a){
  if (W.ready) return;
  a = a || AU.ctx;
  if (!a || typeof a.createGain !== 'function') return;
  const amb = (typeof AU.bus === 'function') ? AU.bus('amb') : null;
  if (!amb) return;

  try{
    W.a = a;
    W.amb = amb;
    W.white = buildWhite(a);
    W.pink = buildPink(a);

    buildBaseNoise(a, amb);
    buildRain(a, amb);
    buildRainHeavy(a, amb);
    buildWind(a, amb);
    buildSnow(a, amb);
    buildAsh(a, amb);
    buildSiren(a, amb);
    buildCrowd(a, amb);
    W.cars.pool.length = 0;
    for (let i = 0; i < 6; i++) W.cars.pool.push(buildCarVoice(a, amb, i));

    /* 起手先定一次室内/室外，避免第一帧硬切 */
    const ind = AU.isIndoor ? (AU.isIndoor() ? 1 : 0) : 0;
    W.indoor = ind; W.indoorKnown = true;
    indoorMix(ind, 0.05);
    setFade(W.rain.gain.gain, 0.0001, 0.05);

    W.ready = true;
    /* 事件可能在监听挂上之前就发过，读一次当前天气兜底 */
    const rain = readRain();
    if (rain !== null){
      W.rain.level = rain; W.rain.target = rain;
      W.lastRainFlag = rain > 0.02 ? 1 : 0;
    }
    updateWeather(0.016);
  }catch(e){
    W.ready = false;
  }
}

/* ---------- 4.1 环境底噪：高频偏重的白噪，室内外双路 + 极轻 3–6k 嘶声 ---------- */
function buildBaseNoise(a, amb){
  const src = a.createBufferSource();
  src.buffer = W.white; src.loop = true;
  /* 400Hz 高通：不再用粉噪的低频撑厚度 */
  const hp400 = a.createBiquadFilter();
  hp400.type = 'highpass'; hp400.frequency.value = 400; hp400.Q.value = 0.7;

  const fOut = a.createBiquadFilter();
  fOut.type = 'lowpass'; fOut.frequency.value = 1100; fOut.Q.value = 0.5;
  const hpOut = a.createBiquadFilter();
  hpOut.type = 'highpass'; hpOut.frequency.value = 160; hpOut.Q.value = 0.7;
  const fIn = a.createBiquadFilter();
  fIn.type = 'lowpass'; fIn.frequency.value = 380; fIn.Q.value = 0.4;
  const hpIn = a.createBiquadFilter();
  hpIn.type = 'highpass'; hpIn.frequency.value = 120; hpIn.Q.value = 0.7;

  const gOut = a.createGain(); gOut.gain.value = 0.0001;
  const gIn = a.createGain(); gIn.gain.value = 0.0001;
  src.connect(hp400);
  hp400.connect(fOut).connect(hpOut).connect(gOut).connect(amb);
  hp400.connect(fIn).connect(hpIn).connect(gIn).connect(amb);
  src.start(a.currentTime);

  /* 3–6kHz 极轻嘶声：绕过 1100 低通，只给“明快”留一点空气 */
  const hiss = a.createBufferSource();
  hiss.buffer = W.white; hiss.loop = true;
  const hbpHi = a.createBiquadFilter();
  hbpHi.type = 'highpass'; hbpHi.frequency.value = 3000; hbpHi.Q.value = 0.6;
  const hbpLo = a.createBiquadFilter();
  hbpLo.type = 'lowpass'; hbpLo.frequency.value = 6000; hbpLo.Q.value = 0.5;
  const hgOut = a.createGain(); hgOut.gain.value = 0.0001;
  const hgIn = a.createGain(); hgIn.gain.value = 0.0001;
  const hlpIn = a.createBiquadFilter();
  hlpIn.type = 'lowpass'; hlpIn.frequency.value = 3500; hlpIn.Q.value = 0.4;
  hiss.connect(hbpHi).connect(hbpLo);
  hbpLo.connect(hgOut).connect(amb);
  hbpLo.connect(hlpIn).connect(hgIn).connect(amb);
  hiss.start(a.currentTime);

  W.base.src = src; W.base.hp400 = hp400;
  W.base.fOut = fOut; W.base.hpOut = hpOut; W.base.fIn = fIn; W.base.hpIn = hpIn;
  W.base.gOut = gOut; W.base.gIn = gIn;
  W.base.hiss = hiss; W.base.hbpHi = hbpHi; W.base.hbpLo = hbpLo;
  W.base.hgOut = hgOut; W.base.hgIn = hgIn; W.base.hlpIn = hlpIn;
}

/* ---------- 4.2 雨：一条常驻高频噪声 + 节流的水滴 ---------- */
function buildRain(a, amb){
  const src = a.createBufferSource();
  src.buffer = W.white; src.loop = true;
  const hp = a.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 1200; hp.Q.value = 0.6;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 7800; lp.Q.value = 0.4;
  const g = a.createGain(); g.gain.value = 0.0001;
  src.connect(hp).connect(lp).connect(g).connect(amb);
  src.start(a.currentTime);
  W.rain.src = src; W.rain.hp = hp; W.rain.lp = lp; W.rain.gain = g;
}

/* ---------- 4.2b 暴雨层：更厚的雨幕，和上面的小雨层按 intensity 交叉 ---------- */
function buildRainHeavy(a, amb){
  const src = a.createBufferSource();
  src.buffer = W.white; src.loop = true;
  /* 900Hz 高通：不和 A8 的 400Hz 底噪支路混淆 */
  const hp = a.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 900; hp.Q.value = 0.6;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = 0.4;
  const g = a.createGain(); g.gain.value = 0.0001;
  src.connect(hp).connect(lp).connect(g).connect(amb);
  src.start(a.currentTime);
  W.rainHeavy.src = src; W.rainHeavy.hp = hp;
  W.rainHeavy.lp = lp; W.rainHeavy.gain = g;
}

/* ---------- 4.2c 风：带通噪声 + 缓慢阵风；风雪灰都能复用 ---------- */
function buildWind(a, amb){
  const src = a.createBufferSource();
  src.buffer = W.white; src.loop = true;
  const hp = a.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 620; hp.Q.value = 0.6;
  const bp = a.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.55;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 2200; lp.Q.value = 0.5;
  const g = a.createGain(); g.gain.value = 0.0001;

  /* 阵风：LFO 只推滤波器，增益仍由 update 控制，避免负增益 */
  const lfo = a.createOscillator();
  lfo.type = 'sine'; lfo.frequency.value = 0.17;
  const depth = a.createGain(); depth.gain.value = 220;

  let pan = null;
  try{ pan = (typeof AU.panner === 'function') ? AU.panner(0) : null; }catch(e){ pan = null; }

  src.connect(hp).connect(bp).connect(lp).connect(g);
  if (pan){ g.connect(pan); pan.connect(amb); } else { g.connect(amb); }
  lfo.connect(depth).connect(bp.frequency);
  src.start(a.currentTime);
  lfo.start(a.currentTime);

  W.wind.src = src; W.wind.hp = hp; W.wind.bp = bp; W.wind.lp = lp;
  W.wind.gain = g; W.wind.lfo = lfo; W.wind.depth = depth; W.wind.pan = pan;
}

/* ---------- 4.2d 雪：几乎无声，只剩很薄的一层空气 ---------- */
function buildSnow(a, amb){
  const src = a.createBufferSource();
  src.buffer = W.white; src.loop = true;
  const hp = a.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 760; hp.Q.value = 0.5;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 3800; lp.Q.value = 0.4;
  const g = a.createGain(); g.gain.value = 0.0001;
  const lfo = a.createOscillator();
  lfo.type = 'sine'; lfo.frequency.value = 0.06;
  const depth = a.createGain(); depth.gain.value = 0;   // 只有下雪时 updateWeather 才放开
  src.connect(hp).connect(lp).connect(g).connect(amb);
  lfo.connect(depth).connect(g.gain);
  src.start(a.currentTime);
  lfo.start(a.currentTime);
  W.snow.src = src; W.snow.hp = hp; W.snow.lp = lp;
  W.snow.gain = g; W.snow.lfo = lfo; W.snow.depth = depth;
}

/* ---------- 4.2e 灰烬天：干裂的风，带一点高频颤动 ---------- */
function buildAsh(a, amb){
  const src = a.createBufferSource();
  src.buffer = W.white; src.loop = true;
  const hp = a.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 820; hp.Q.value = 0.6;
  const bp = a.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.7;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 2800; lp.Q.value = 0.5;
  const g = a.createGain(); g.gain.value = 0.0001;
  const lfo = a.createOscillator();
  lfo.type = 'triangle'; lfo.frequency.value = 6.3;
  const depth = a.createGain(); depth.gain.value = 0;   // 只有灰烬天 updateWeather 才放开
  src.connect(hp).connect(bp).connect(lp).connect(g).connect(amb);
  lfo.connect(depth).connect(g.gain);
  src.start(a.currentTime);
  lfo.start(a.currentTime);
  W.ash.src = src; W.ash.hp = hp; W.ash.bp = bp; W.ash.lp = lp;
  W.ash.gain = g; W.ash.lfo = lfo; W.ash.depth = depth;
}

/* ---------- 4.2f 远处警笛：常驻，chaosLevel≥3 渐入 ---------- */
function buildSiren(a, amb){
  const osc = a.createOscillator();
  osc.type = 'sawtooth'; osc.frequency.value = 560;
  const osc2 = a.createOscillator();
  osc2.type = 'triangle'; osc2.frequency.value = 840;

  /* 慢速上下滑音：像远处巡逻车，不是电子警报器 */
  const lfo = a.createOscillator();
  lfo.type = 'sine'; lfo.frequency.value = 0.22;
  const depth = a.createGain(); depth.gain.value = 150;
  const depth2 = a.createGain(); depth2.gain.value = 220;

  const bp = a.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 1050; bp.Q.value = 1.2;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 2100; lp.Q.value = 0.5;
  const g = a.createGain(); g.gain.value = 0.0001;

  let pan = null;
  try{ pan = (typeof AU.panner === 'function') ? AU.panner(0.15) : null; }catch(e){ pan = null; }

  const mix = a.createGain(); mix.gain.value = 1;
  osc.connect(mix); osc2.connect(mix);
  mix.connect(bp).connect(lp).connect(g);
  if (pan){ g.connect(pan); pan.connect(amb); } else { g.connect(amb); }
  lfo.connect(depth).connect(osc.frequency);
  lfo.connect(depth2).connect(osc2.frequency);
  osc.start(a.currentTime); osc2.start(a.currentTime); lfo.start(a.currentTime);

  W.siren.osc = osc; W.siren.osc2 = osc2; W.siren.lfo = lfo;
  W.siren.depth = depth; W.siren.depth2 = depth2;
  W.siren.bp = bp; W.siren.lp = lp; W.siren.gain = g; W.siren.pan = pan;
}

/* ---------- 4.3 人群：带通噪声 + 缓慢 LFO ---------- */
function buildCrowd(a, amb){
  const src = a.createBufferSource();
  src.buffer = W.pink; src.loop = true;
  const bp = a.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 1.3;
  const g = a.createGain(); g.gain.value = 0.0001;
  src.connect(bp).connect(g).connect(amb);

  const lfo = a.createOscillator();
  lfo.type = 'sine'; lfo.frequency.value = 0.09;
  const depth = a.createGain(); depth.gain.value = 0;
  lfo.connect(depth).connect(g.gain);
  lfo.start(a.currentTime);
  src.start(a.currentTime);

  W.crowd.src = src; W.crowd.bp = bp; W.crowd.gain = g;
  W.crowd.lfo = lfo; W.crowd.depth = depth;
}

/* ---------- 4.4 过车声池：一辆车 = 极柔和低通三角波底鸣 + 柏油路胎噪风声（无刺耳锯齿嗡嗡声） ---------- */
function buildCarVoice(a, amb, i){
  const osc = a.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = 78;
  osc.detune.value = rnd(-9, 9);

  const lp = a.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 210; lp.Q.value = 0.6;
  const hp = a.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 48; hp.Q.value = 0.7;

  const gEng = a.createGain(); gEng.gain.value = 0.0001;

  const tire = a.createBufferSource();
  tire.buffer = W.pink || W.white; tire.loop = true;
  if (tire.buffer) tire.buffer.pink = true;
  const tbp = a.createBiquadFilter();
  tbp.type = 'bandpass'; tbp.frequency.value = 620; tbp.Q.value = 0.65;
  const gTire = a.createGain(); gTire.gain.value = 0.0001;

  let pan = null;
  try{ pan = (typeof AU.panner === 'function') ? AU.panner(0) : null; }catch(e){ pan = null; }

  const sink = pan || amb;
  osc.connect(lp).connect(hp).connect(gEng).connect(sink);
  tire.connect(tbp).connect(gTire).connect(sink);
  if (pan) pan.connect(amb);

  osc.start(a.currentTime);
  tire.start(a.currentTime, (i * 0.37) % 1.6);

  return { car: null, osc, lp, hp, gEng, tire, tbp, gTire, pan };
}

/* =========================================================
   5. 参数平滑
   ========================================================= */
function setFade(param, target, dur){
  if (!param || !W.a) return;
  try{
    const t = W.a.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(Math.max(0.0001, param.value), t);
    param.linearRampToValueAtTime(Math.max(0.0001, target), t + (dur || FADE));
  }catch(e){}
}
function glide(param, target, tc){
  if (!param || !W.a) return;
  try{ param.setTargetAtTime(target, W.a.currentTime, tc || 0.12); }catch(e){}
}

/* 室内外对拉：底噪两路 + 嘈杂嘶声两路，一起 0.35s 交叉 */
function indoorMix(v, dur){
  const out = v ? 0.0001 : LVL.ambOut;
  const inn = v ? LVL.ambIn : 0.0001;
  const hOut = v ? 0.0001 : LVL.hissOut;
  const hInn = v ? LVL.hissIn : 0.0001;
  setFade(W.base.gOut.gain, out, dur);
  setFade(W.base.gIn.gain, inn, dur);
  setFade(W.base.hgOut.gain, hOut, dur);
  setFade(W.base.hgIn.gain, hInn, dur);
}

/* =========================================================
   6. 世界状态（全部带兜底，绝不抛错）
   ---------------------------------------------------------
   优先用引擎每 0.5s 广播的 'indoor' / 'weather' / 'night'，
   广播还没到时再退回直接读。
   ========================================================= */
function readIndoor(){
  try{ if (typeof AU.isIndoor === 'function') return !!AU.isIndoor(); }catch(e){}
  return false;
}
function readRain(){
  try{
    if (typeof G !== 'undefined' && G && isFinite(G.evtRain)) return cl(+G.evtRain, 0, 1);
  }catch(e){}
  return null;
}

/* G.weather 是共享状态：能读多少读多少，读不到就用事件层兜底 */
function readWeather(){
  const out = { type:'clear', intensity:0, windSpeed:0, windX:0, windY:0,
                wetness:0, snow:0, rain:0 };
  let wx = null;
  try{ if (typeof G !== 'undefined' && G && G.weather) wx = G.weather; }catch(e){}
  if (wx){
    if (typeof wx.type === 'string') out.type = wx.type;
    if (isFinite(wx.intensity)) out.intensity = cl(+wx.intensity, 0, 1);
    if (isFinite(wx.windSpeed)){
      /* WX 用 0–22 的“米/秒”刻度；旧事件层用 0–1。两种都吃。 */
      const ws = +wx.windSpeed;
      out.windSpeed = cl(ws > 2.5 ? ws / 22 : ws, 0, 1);
    }
    if (wx.wind){
      let vx = +wx.wind.x || 0, vy = +wx.wind.y || 0;
      const mag = Math.hypot(vx, vy);
      if (mag > 2.5){ vx /= mag; vy /= mag; }
      out.windX = cl(vx, -1, 1);
      out.windY = cl(vy, -1, 1);
    }
    if (isFinite(wx.wetness)) out.wetness = cl(+wx.wetness, 0, 1);
    if (isFinite(wx.snow)) out.snow = cl(+wx.snow, 0, 1);
  } else {
    out.type = W.wx.type; out.intensity = W.wx.intensity;
    out.windSpeed = W.wx.windSpeed; out.windX = W.wx.windX;
    out.windY = W.wx.windY; out.wetness = W.wx.wetness; out.snow = W.wx.snow;
  }
  try{
    if (typeof G !== 'undefined' && G && isFinite(G.evtRain)) out.rain = cl(+G.evtRain, 0, 1);
  }catch(e){}
  if (out.type === 'rain' || out.type === 'storm') out.rain = Math.max(out.rain, out.intensity);
  if (out.type === 'snow' && out.snow <= 0) out.snow = Math.max(0.6, out.intensity);
  return out;
}

/* weather 每 0.5s 会重复到达；这里只把新值记下来，真正的电平在 updateWeather 里平滑 */
function onWeather(d){
  try{
    if (!d) return;
    if (typeof d.type === 'string') W.wx.type = d.type;
    if (isFinite(d.intensity)) W.wx.intensity = cl(+d.intensity, 0, 1);
    if (isFinite(d.windSpeed)) W.wx.windSpeed = cl(+d.windSpeed, 0, 1);
    if (isFinite(d.wetness)) W.wx.wetness = cl(+d.wetness, 0, 1);
    if (isFinite(d.snow)) W.wx.snow = cl(+d.snow, 0, 1);

    let v = null;
    if (typeof d.rain === 'boolean') v = d.rain ? 1 : 0;
    else if (d.rain != null && isFinite(+d.rain)) v = cl(+d.rain, 0, 1);
    if (v !== null){
      W.rain.seen = true;
      W.wx.rain = v;
      if (!d.type) W.wx.type = v > 0.02 ? (v > 0.6 ? 'storm' : 'rain') : 'clear';
      if (Math.abs(v - W.rain.target) > 0.001) W.rain.target = v;
    }
    if (W.ready) updateWeather(0.016);
  }catch(e){}
}

/* 雷声：按落雷距离延迟 0.2–2.5s，低频轰鸣 + 炸裂两层 */
function onThunder(d){
  try{
    if (!W.ready) return;
    d = d || {};
    const x = +d.x, y = +d.y;
    let dist = 900;
    if (isFinite(x) && isFinite(y)){
      try{ if (typeof rat !== 'undefined' && rat) dist = Math.hypot(x - rat.x, y - rat.y); }catch(e){}
    } else if (isFinite(d.dist)) dist = +d.dist;
    dist = cl(dist, 0, 4000);

    /* 近处 0.2s，最远 2.5s；用 0.72 次幂让中距离也听得出来 */
    let delay = 0.2 + 2.3 * Math.pow(dist / 1800, 0.72);
    delay = cl(delay + rnd(-0.04, 0.04), 0.2, 2.5);

    let pan = 0, att = 1;
    try{
      if (isFinite(x) && isFinite(y) && typeof AU.spatial === 'function'){
        const sp = AU.spatial(x, y);
        pan = sp.pan || 0; att = sp.gain == null ? 1 : sp.gain;
      }
    }catch(e){}
    const gain = cl(0.45 + 0.65 * att, 0.40, 1.05);
    W.thunderCount++;
    try{
      AU.sfx('w_thunder', { pan: pan, gain: gain, delay: delay, hold: 3.4 });
    }catch(e){}
  }catch(e){}
}

/* 远处警笛：事件只是一次“确认”，常驻循环靠 G.chaosLevel 持续渐入 */
function onSiren(d){
  try{
    d = d || {};
    const lv = isFinite(d.level) ? +d.level : 3;
    if (lv >= 3) W.siren.boostT = Math.max(W.siren.boostT || 0, 12);
  }catch(e){}
}
function onNight(d){
  try{
    W.night.level = (d && isFinite(+d.v)) ? cl(+d.v, 0, 1) : 0;
  }catch(e){}
}
function onIndoor(d){
  try{
    if (!d) return;
    const v = d.indoor ? 1 : 0;
    if (!W.indoorKnown || v !== W.indoor){
      W.indoor = v; W.indoorKnown = true;
      if (!W.ready) return;
      indoorMix(v, FADE);
    }
  }catch(e){}
}

/* =========================================================
   7. 夜间：虫鸣 / 远处狗叫（每 4~9s 一次，极低音量）
   ========================================================= */
function nightCricket(t, out, k){
  const a = W.a; if (!a || !out) return;
  const base = rnd(2950, 3900);
  const n = 3 + (Math.random() < 0.4 ? 1 : 0);
  for (let i = 0; i < n; i++){
    oscHit(a, out, t + i * 0.052, base, base * 0.94, 0.028, 'sine',
           0.0055 * k, rnd(0.97, 1.03));
  }
}
function nightDog(t, out, k){
  const a = W.a; if (!a || !out) return;
  const f = rnd(155, 205);
  oscHit(a, out, t, f, f * 0.62, 0.15, 'triangle', 0.010 * k, 1);
  oscHit(a, out, t + 0.19, f * 1.06, f * 0.60, 0.13, 'triangle', 0.008 * k, 1);
  nzHit(a, W.white, out, t, 0.14, 'lowpass', 900, 0.7, 0.006 * k, 1);
}
function nightTick(dt){
  if (W.night.level <= 0.02) return;
  W.night.t -= dt;
  if (W.night.t > 0) return;
  W.night.t = rnd(4, 9);
  const t = AU.now() + 0.02;
  if (Math.random() < 0.62) nightCricket(t, W.amb, W.night.level);
  else nightDog(t, W.amb, W.night.level);
}

/* =========================================================
   8. 雨滴 / 窗玻璃（严格节流）
   ========================================================= */
function rainDrop(indoor){
  const a = W.a; if (!a) return;
  const t = AU.now() + rnd(0, 0.02);
  const k = W.rain.level;
  if (indoor){
    nzHit(a, W.white, W.amb, t, rnd(0.03, 0.06), 'bandpass', rnd(900, 1800), 2.2,
          0.0045 * k, rnd(0.9, 1.1));
    if (Math.random() < 0.12)
      oscHit(a, W.amb, t, rnd(700, 1100), 500, 0.05, 'sine', 0.0025 * k, 1);
  } else {
    nzHit(a, W.white, W.amb, t, rnd(0.018, 0.045), 'bandpass', rnd(2600, 5600), 2.6,
          rnd(0.004, 0.008) * (0.4 + 0.6 * k), rnd(0.92, 1.08));
    if (Math.random() < 0.10)
      oscHit(a, W.amb, t, rnd(2200, 3600), 1700, 0.03, 'sine', 0.0028 * k, 1);
  }
}
function glassTick(indoor, dt){
  if (!indoor || W.rain.level < 0.15) return;
  W.rain.glassT -= dt;
  if (W.rain.glassT > 0) return;
  W.rain.glassT = rnd(1.6, 4.2);
  const t = AU.now() + rnd(0, 0.05);
  const k = W.rain.level;
  oscHit(W.a, W.amb, t, rnd(190, 240), 95, 0.10, 'sine', 0.009 * k, 1);
  nzHit(W.a, W.white, W.amb, t, 0.05, 'lowpass', 620, 0.7, 0.004 * k, 1);
}

/* =========================================================
   9. 车：“路过才听见”
   ---------------------------------------------------------
   · 同时最多 2 辆发声，按到玩家的距离取最近两辆
   · 平方衰减，600px 外静音；屏幕外再 ×0.4
   · 两辆靠近时 amb 总贡献封顶 0.012
   · 车速≈0 / 停住 → 0.25s 内淡到 0；G.running=false 全部静音
   ========================================================= */
const CAR_MAX = 2;
const CAR_RANGE = 560;
const CAR_TOTAL = 0.18;
let lastHornAt = -10;

function maybeCarHorn(c, d, sp, indoor){
  if (indoor || d > 175 || (c.speed || 0) < 120) return;
  const now = (typeof G !== 'undefined' && G && isFinite(G.t)) ? G.t : 0;
  if (now - lastHornAt < 14.0 || !AU.ok || sp.gain < 0.24) return;
  lastHornAt = now;
  const out = AU.ctx.createGain();
  out.gain.value = cl(sp.gain * 0.45, 0.06, 0.48);
  const pan = AU.panner ? AU.panner(sp.pan || 0) : null;
  if (pan) out.connect(pan).connect(AU.bus('sfx'));
  else out.connect(AU.bus('sfx'));
  const lp = AU.ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 1150;
  lp.connect(out);
  const heavy = c.kind === 'bus' || c.kind === 'truck' || c.kind === 'container';
  const f1 = heavy ? 255 : 415, f2 = heavy ? 320 : 520;
  const t = AU.now() + 0.01;
  AU.tone(t, f1, f1, 0.13, 'triangle', 0.028, lp);
  AU.tone(t, f2, f2, 0.13, 'sine', 0.022, lp);
  AU.tone(t + 0.17, f1, f1, 0.19, 'triangle', 0.030, lp);
  AU.tone(t + 0.17, f2, f2, 0.19, 'sine', 0.024, lp);
  setTimeout(() => { try{ lp.disconnect(); out.disconnect(); if (pan) pan.disconnect(); }catch(e){} }, 650);
}

function carVisible(c){
  try{
    if (typeof G3 !== 'undefined' && G3 && G3.started) return true;
    if (typeof cam === 'undefined' || typeof VW === 'undefined' || typeof VH === 'undefined') return true;
    const z = cam.zoom || 1;
    const m = 160;
    return c.x > cam.x - m && c.x < cam.x + VW / z + m &&
           c.y > cam.y - m && c.y < cam.y + VH / z + m;
  }catch(e){ return true; }
}
function carSpatial(c){
  try{
    if (typeof AU.spatial === 'function'){
      const sp = AU.spatial(c.x, c.y);
      if (sp && isFinite(sp.gain)) return sp;
    }
  }catch(e){}
  return { pan: 0, gain: 1, dist: 0 };
}
function carDist(c){
  try{
    if (typeof rat !== 'undefined' && rat) return Math.hypot(c.x - rat.x, c.y - rat.y);
  }catch(e){}
  return 0;
}

function updateCars(){
  const pool = W.cars.pool;
  /* 3D：暂停时静音；结算页（G.running=false 但没暂停）保留街道底噪。
     2D 仍按原来的 G.running 规则。 */
  let live;
  if (typeof G3 !== 'undefined' && G3) live = G3.paused !== true;
  else live = !(typeof G !== 'undefined' && G && G.running === false);
  let list = [];
  try{
    if (live && typeof CL3 !== 'undefined' && CL3.eachCarNear && typeof rat !== 'undefined'){
      CL3.eachCarNear(rat.x / 40, rat.y / 40, (CAR_RANGE + 40) / 40, c => {
        if (!c || c.crashed) return;
        const d = carDist(c);
        if (d >= CAR_RANGE) return;
        const att = 1 - d / CAR_RANGE;
        const k = att * att * att;               // 立方衰减：只有近身驶过时才柔和扫过，不残留远处嗡嗡声
        if (k <= 0.002) return;
        list.push({ c, d, k, sp: carSpatial(c) });
      });
    }
    if (live && typeof G !== 'undefined' && G && G.cars && G.cars.length){
      for (let i = 0; i < G.cars.length; i++){
        const c = G.cars[i];
        if (!c || c.crashed) continue;
        const d = carDist(c);
        if (d >= CAR_RANGE) continue;
        const att = 1 - d / CAR_RANGE;
        const k = att * att * att;               // 立方衰减
        if (k <= 0.002) continue;
        list.push({ c, d, k, sp: carSpatial(c) });
      }
    }
  }catch(e){ list = []; }

  /* 只取最近的两辆 */
  list.sort((p, q) => p.d - q.d);
  if (list.length > CAR_MAX) list = list.slice(0, CAR_MAX);

  /* 先松开不发声的，再回填 */
  for (let i = 0; i < pool.length; i++){
    const v = pool[i];
    if (v.car && !list.some(e => e.c === v.car)) v.car = null;
  }
  for (let i = 0; i < list.length; i++){
    const c = list[i].c;
    if (pool.some(v => v.car === c)) continue;
    const free = pool.find(v => !v.car);
    if (free) free.car = c;
  }

  /* 目标增益：立方距离衰减（只留近身驶过感）+ 室内隔音 + 总贡献封顶 */
  const indoor = readIndoor();
  const inMul = indoor ? 0.12 : 1.0;
  const targets = new Map();
  let sum = 0;
  for (let i = 0; i < list.length; i++){
    const it = list[i];
    const speed = it.c.speed || 0;
    const sn = cl(speed / 220, 0, 1);
    let k = it.k * inMul;
    if (!carVisible(it.c)) k *= 0.4;
    const stopped = speed < 10;
    const eng = stopped ? 0 : k * LVL.car * (0.25 + 0.75 * sn);
    const tire = stopped ? 0 : k * LVL.tire * (0.30 + 0.70 * sn);
    targets.set(it.c, { eng, tire, sn, speed, kind: it.c.kind, pan: it.sp.pan || 0, stopped });
    sum += eng + tire;
    if (i === 0) maybeCarHorn(it.c, it.d, it.sp, indoor);
  }
  if (sum > CAR_TOTAL){
    const sc = CAR_TOTAL / sum;
    for (const t of targets.values()){ t.eng *= sc; t.tire *= sc; }
  }

  for (let i = 0; i < pool.length; i++){
    const v = pool[i];
    const t = v.car ? targets.get(v.car) : null;
    if (!t){
      /* 0.25s 内淡到 0（时间常数 0.06s，约 4τ） */
      if (v.gEng.gain.value > 0.0002) glide(v.gEng.gain, 0.0001, 0.06);
      if (v.gTire.gain.value > 0.0002) glide(v.gTire.gain, 0.0001, 0.06);
      continue;
    }
    const tc = t.stopped ? 0.06 : 0.11;
    const heavy = t.kind === 'bus' || t.kind === 'truck' || t.kind === 'container';
    const med = t.kind === 'van' || t.kind === 'pickup';
    const baseHz = heavy ? 54 : med ? 66 : 78;
    const spanHz = heavy ? 28 : med ? 34 : 42;
    glide(v.osc.frequency, baseHz + t.sn * spanHz, 0.12);
    glide(v.lp.frequency, (heavy ? 175 : 210) + t.sn * 70, 0.12);
    glide(v.tbp.frequency, 480 + t.speed * 2.1, 0.12);
    glide(v.gEng.gain, t.eng, tc);
    glide(v.gTire.gain, t.tire, tc);
    if (v.pan) glide(v.pan.pan, cl(t.pan, -1, 1), 0.10);
  }
}

/* =========================================================
   10. 人群低语：视野内 NPC > 6 才出现
   ========================================================= */
function crowdCount(){
  try{
    if (typeof G === 'undefined' || !G || !G.npcs) return 0;
    if (typeof cam === 'undefined' || typeof VW === 'undefined' || typeof VH === 'undefined')
      return G.npcs.length;
    const z = cam.zoom || 1;
    let n = 0;
    for (let i = 0; i < G.npcs.length; i++){
      const p = G.npcs[i];
      if (!p || p.dead) continue;
      if (typeof G.floor === 'number' && typeof p.floor === 'number' && p.floor !== G.floor) continue;
      if (p.x < cam.x - 60 || p.x > cam.x + VW / z + 60) continue;
      if (p.y < cam.y - 60 || p.y > cam.y + VH / z + 60) continue;
      n++;
    }
    return n;
  }catch(e){ return 0; }
}

function updateCrowd(indoor){
  const n = crowdCount();
  const target = n > 6 ? Math.min(LVL.crowd, (n - 6) * 0.0026) : 0;
  W.crowd.level = target * (indoor ? 0.45 : 1);
  glide(W.crowd.gain.gain, Math.max(0.0001, W.crowd.level), 0.35);
  glide(W.crowd.depth.gain, W.crowd.level * 0.45, 0.35);
  glide(W.crowd.bp.frequency, 1100 + Math.min(n, 24) * 12, 0.5);
}

/* =========================================================
   10.5 天气层：小雨/暴雨交叉、风、雪、灰烬、警笛
   ---------------------------------------------------------
   所有层都是 init 时建好的常驻节点；这里只调 Gain/Filter/Pan，
   不新建节点，满足 6s 稳态“每帧新节点 <3”的验收。
   ========================================================= */
function updateWeather(dt){
  if (!W.ready) return;
  const wx = readWeather();
  W.wx.type = wx.type;
  W.wx.intensity = wx.intensity;
  W.wx.windSpeed = wx.windSpeed;
  W.wx.windX = wx.windX;
  W.wx.windY = wx.windY;
  W.wx.wetness = wx.wetness;
  W.wx.snow = wx.snow;
  W.wx.rain = wx.rain;

  const wetType = (wx.type === 'rain' || wx.type === 'storm');
  let inten = wetType ? cl(Math.max(wx.intensity, wx.rain), 0, 1) : 0;
  /* WX 不在时 G.evtRain 仍是唯一来源 */
  if (!wetType && wx.rain > 0.02) inten = wx.rain;

  /* 0.35 以下几乎全是小雨；往上暴雨层迅速变厚。storm 至少 75% 暴雨。 */
  let heavyMix = cl((inten - 0.35) / 0.65, 0, 1);
  if (wx.type === 'storm') heavyMix = Math.max(heavyMix, 0.75);
  const light = inten * (1 - heavyMix * 0.82);
  const heavy = inten * heavyMix;
  W.wx.light = light; W.wx.heavy = heavy;

  const inK = W.indoor ? 0.42 : 1;
  glide(W.rain.gain.gain, Math.max(0.0001, light * LVL.rain * inK), 0.25);
  glide(W.rainHeavy.gain.gain, Math.max(0.0001, heavy * LVL.rainHeavy * inK), 0.25);
  W.rain.target = inten;

  /* 风：gale/storm 最大，ash 干风次之，雪天只有很轻的底 */
  const ty = wx.type;
  const base = ty === 'gale' ? 1
             : ty === 'storm' ? 0.9
             : ty === 'ash' ? 0.62
             : ty === 'snow' ? 0.30
             : ty === 'fog' ? 0.12
             : ty === 'rain' ? 0.42 : 0.18;
  const wk = cl(Math.max(base, wx.windSpeed * 0.85), 0, 1);
  const wTarget = Math.max(0.0001, LVL.wind * wk * wk * (W.indoor ? 0.45 : 1));
  glide(W.wind.gain.gain, wTarget, 0.30);
  glide(W.wind.bp.frequency, 650 + 900 * wk, 0.40);
  glide(W.wind.lp.frequency, W.indoor ? 260 : 1300 + 1400 * wk, 0.35);
  if (W.wind.pan) glide(W.wind.pan.pan, cl(wx.windX * 0.75, -0.8, 0.8), 0.40);

  /* 雪：几乎无声，只留一层空旷的空气；灰烬：干裂的高频风 */
  const snowK = ty === 'snow' ? cl(Math.max(wx.snow, wx.intensity, 0.55), 0, 1) : 0;
  glide(W.snow.gain.gain, Math.max(0.0001, snowK * LVL.snow * (W.indoor ? 0.35 : 1)), 0.45);
  glide(W.snow.lp.frequency, W.indoor ? 420 : 3800, 0.50);
  if (W.snow.depth) glide(W.snow.depth.gain, snowK * 0.0006, 0.40);

  const ashK = ty === 'ash' ? 1 : 0;
  glide(W.ash.gain.gain, Math.max(0.0001, ashK * LVL.ash * (W.indoor ? 0.40 : 1)), 0.40);
  glide(W.ash.lp.frequency, W.indoor ? 420 : 2800, 0.50);
  if (W.ash.depth) glide(W.ash.depth.gain, ashK * 0.0035, 0.40);

  /* 远处警笛：chaosLevel 2→5 渐入；事件给 12s 的确认 boost */
  let lvK = 0;
  try{
    if (typeof G !== 'undefined' && G && isFinite(G.chaosLevel))
      lvK = cl((G.chaosLevel - 2) / 3, 0, 1);
  }catch(e){}
  if (W.siren.boostT > 0){
    W.siren.boostT = Math.max(0, W.siren.boostT - (dt || 0.016));
    lvK = Math.max(lvK, 1);
  }
  W.siren.level += (lvK - W.siren.level) * Math.min(1, (dt || 0.016) * 1.2);
  glide(W.siren.gain.gain, Math.max(0.0001, W.siren.level * LVL.siren * (W.indoor ? 0.5 : 1)), 0.50);
  glide(W.siren.lp.frequency, W.indoor ? 900 : 2100, 0.50);
  if (W.siren.pan) glide(W.siren.pan.pan, W.indoor ? 0 : 0.25, 0.60);
}

/* =========================================================
   11. 环境底噪 + 雨
   ========================================================= */
function updateAmbient(indoor, dt){
  /* 事件没来时（例如引擎静音或旧版本）也保证室内外正确 */
  if (W.indoorKnown && (indoor ? 1 : 0) !== W.indoor){
    W.indoor = indoor ? 1 : 0;
    indoorMix(W.indoor, FADE);
  }

  /* 事件优先；只有事件一次都没来过时才退回读 G.evtRain */
  if (!W.rain.seen){
    const rr = readRain();
    if (rr !== null){
      const flag = rr > 0.02 ? 1 : 0;
      if (flag !== W.lastRainFlag){
        W.lastRainFlag = flag;
        W.rain.target = rr;
      }
    }
  }
  /* 增益在 updateWeather 里按小雨/暴雨两层分配；这里只做室内滤波 */
  glide(W.rain.hp.frequency, indoor ? 520 : 1200, 0.3);
  glide(W.rain.lp.frequency, indoor ? 2100 : 7800, 0.3);
  glide(W.rainHeavy.hp.frequency, indoor ? 560 : 900, 0.3);
  glide(W.rainHeavy.lp.frequency, indoor ? 1700 : 5200, 0.3);
  W.rain.level += (W.rain.target - W.rain.level) * Math.min(1, dt * 3);

  /* 雨滴：每 40~120ms 一个（雨越大间隔越短），每帧最多补 2 个 */
  if (W.rain.level > 0.03){
    W.rain.dropT -= dt;
    let guard = 0;
    while (W.rain.dropT <= 0 && guard++ < 2){
      rainDrop(indoor);
      W.rain.dropT += rnd(0.04, 0.12) / cl(W.rain.level, 0.3, 1);
    }
    if (W.rain.dropT < 0) W.rain.dropT = 0;
  } else {
    W.rain.dropT = 0;
  }
  glassTick(indoor, dt);
}

/* =========================================================
   12. update
   ========================================================= */
function update(dt){
  if (!W.ready) return;
  try{
    dt = (isFinite(dt) && dt > 0) ? Math.min(dt, 0.1) : 0.016;
    const indoor = readIndoor();

    updateAmbient(indoor, dt);
    updateWeather(dt);
    updateCars();
    updateCrowd(indoor);
    nightTick(dt);
  }catch(e){ /* 环境层永远不能把游戏拖死 */ }
}

/* =========================================================
   13. 注册
   ========================================================= */
/* 验收用：天气层实时电平（只读） */
function weatherStats(){
  const val = (node) => {
    try{ return node && node.gain ? +node.gain.value.toFixed(4) : 0; }catch(e){ return 0; }
  };
  return {
    ready: W.ready,
    indoor: W.indoor,
    type: W.wx.type,
    intensity: +W.wx.intensity.toFixed(3),
    wetness: +W.wx.wetness.toFixed(3),
    windSpeed: +W.wx.windSpeed.toFixed(3),
    rainLight: +W.wx.light.toFixed(4),
    rainHeavy: +W.wx.heavy.toFixed(4),
    rainGain: val(W.rain.gain),
    rainHeavyGain: val(W.rainHeavy.gain),
    windGain: val(W.wind.gain),
    snowGain: val(W.snow.gain),
    ashGain: val(W.ash.gain),
    sirenGain: val(W.siren.gain),
    sirenLevel: +W.siren.level.toFixed(3),
    thunder: W.thunderCount,
    cars: W.cars.pool.map(function(v){
      return { car: !!v.car,
               eng: (v.gEng && v.gEng.gain) ? +v.gEng.gain.value.toFixed(5) : 0,
               tire: (v.gTire && v.gTire.gain) ? +v.gTire.gain.value.toFixed(5) : 0 };
    })
  };
}

AU.bank({
  id: 'world',
  init: init,
  update: update,
  stats: weatherStats,
  oneshots: {
    w_step_wood: stepVoice('wood'),
    w_step_tile: stepVoice('tile'),
    w_step_carpet: stepVoice('carpet'),
    w_step_grass: stepVoice('grass'),
    w_step_asphalt: stepVoice('asphalt'),
    w_step_water: stepVoice('water'),
    w_night_cricket: function(o){
      try{ nightCricket((o && o.t != null) ? o.t : AU.now(),
                        (o && o.out) || W.amb, 1); }catch(e){}
    },
    w_night_dog: function(o){
      try{ nightDog((o && o.t != null) ? o.t : AU.now(),
                    (o && o.out) || W.amb, 1); }catch(e){}
    },
    w_rain_glass: function(o){
      try{
        const a = (o && o.a) || W.a;
        if (!a) return;
        const t = (o && o.t != null) ? o.t : AU.now();
        oscHit(a, (o && o.out) || W.amb, t, 210, 95, 0.10, 'sine', 0.008, 1);
        nzHit(a, W.white, (o && o.out) || W.amb, t, 0.05, 'lowpass', 620, 0.7, 0.004, 1);
      }catch(e){}
    },
    /* 雷声：高频炸裂 + 三段错开的低频轰鸣（约 1.8s） */
    w_thunder: function(o){
      try{
        const a = (o && o.a) || W.a;
        const out = (o && o.out) || W.amb;
        if (!a || !out) return;
        const t = (o && o.t != null) ? o.t : AU.now();

        /* 炸裂层：先到的高频头 */
        nzHit(a, W.white, out, t, 0.075, 'highpass', 2600, 0.7, 0.100, 1, 0, 0);
        nzHit(a, W.white, out, t + 0.006, 0.045, 'bandpass', 1100, 0.8, 0.060, 1, 0, 0.02);

        /* 低频轰鸣：三段错开，形成滚动的“轰——隆隆隆” */
        nzHit(a, W.white, out, t + 0.010, 0.95, 'lowpass', 150, 0.6, 0.110, 1, 0, 0);
        nzHit(a, W.white, out, t + 0.420, 0.95, 'lowpass', 120, 0.6, 0.085, 1, 0, 0);
        nzHit(a, W.white, out, t + 0.850, 0.90, 'lowpass', 96, 0.6, 0.060, 1, 0, 0);

        /* 冲击：92→48Hz，短促，不往 sub 钻 */
        oscHit(a, out, t + 0.010, 92, 48, 0.85, 'sine', 0.032, 1);
        oscHit(a, out, t + 0.020, 140, 70, 0.30, 'triangle', 0.016, 1);

        /* 尾巴的碎响 */
        for (let i = 0; i < 3; i++){
          nzHit(a, W.white, out, t + rnd(0.12, 0.70), rnd(0.02, 0.05),
                'bandpass', rnd(700, 1800), 1.2, 0.018, 1, 0, 0);
        }
      }catch(e){}
    }
  }
});

/* 3D 版不加载 draw-fx.js，但验收/室内判定会按名字调用 fxIndoorChar。
   这里补一个与 3D 地图语义一致的最小实现（2D 版会被 draw-fx.js 的同名函数覆盖）。 */
try{
  if (typeof window !== 'undefined' && typeof window.fxIndoorChar !== 'function'){
    window.fxIndoorChar = function(ch){ return '.,*wbr'.indexOf(ch) >= 0; };
  }
}catch(e){}

/* 事件监听：ctx 还没建时监听也是安全的 */
try{
  if (typeof AU.on === 'function'){
    AU.on('footstep', onFootstep);
    AU.on('weather', onWeather);
    AU.on('night', onNight);
    AU.on('indoor', onIndoor);
    AU.on('thunder', onThunder);
    AU.on('siren', onSiren);
  }
}catch(e){}

})();
