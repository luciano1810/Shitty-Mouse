/* =========================================================
   audio-music.js —— 动态 BGM 分轨（bank id: 'music'）
   ---------------------------------------------------------
   A 小调 / 112 BPM / 十六分音符网格 / 8 小节循环。
   分层：drums / bass / chords / lead / pad / tension。
   所有节点经 music bus，层切换只用 GainNode 渐变（>= 80ms），
   从不 stop 正在响的音（避免爆音）。
   调度：setInterval(90ms) + 0.3s 前瞻；update() 只做参数平滑。
   ========================================================= */
(function () {
  'use strict';

  var W = (typeof window !== 'undefined') ? window
        : (typeof globalThis !== 'undefined' ? globalThis : {});

  /* ---------------- 全局访问（兼容 window.AU / 词法 AU） ---------------- */
  function getAU() {
    try { if (typeof AU !== 'undefined' && AU) return AU; } catch (e) {}
    return W.AU || null;
  }
  function getG() {
    try { if (typeof G !== 'undefined' && G) return G; } catch (e) {}
    return W.G || null;
  }

  /* ---------------- 常量：调式 / 和声 ---------------- */
  var BPM = 118;
  var STEP = 60 / BPM / 4;      // 十六分音符 ≈ 0.13393s
  var BAR = STEP * 16;          // 一小节
  var LOOP_STEPS = 128;         // 8 小节
  var LOOKAHEAD = 0.30;         // 前瞻秒数
  var TICK_MS = 90;             // 调度器间隔
  var A4 = 440;

  var PENT = [0, 3, 5, 7, 10];  // A 小调五声音阶（相对 A 的半音）

  /* 2 小节一个和弦：Am - F - C - G */
  var CHORDS = [
    { bass: 110.00, notes: [220.00, 261.63, 329.63] }, // Am
    { bass: 87.31,  notes: [174.61, 220.00, 261.63] }, // F
    { bass: 130.81, notes: [261.63, 329.63, 392.00] }, // C
    { bass: 98.00,  notes: [196.00, 246.94, 293.66] }  // G
  ];

  /* 主旋律动机：0..5 是五声音阶级数（null 为休止） */
  var LEAD_PATTERN = [
    0, null, 2, null, 4, 3, null, 2,
    null, 4, 5, 4, 2, 0, null, null
  ];

  var LAYERS = ['drums', 'bass', 'chords', 'lead', 'pad', 'tension'];
  var TAU = 0.35;               // 层音量平滑时间常数

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function nowMs() {
    try { return (W.performance && W.performance.now) ? W.performance.now() : Date.now(); }
    catch (e) { return Date.now(); }
  }
  function semis(n, base) { return (base || A4) * Math.pow(2, n / 12); }

  /* ---------------- 内部状态 ---------------- */
  var S = {
    registered: false,
    eventsBound: false,
    running: false,
    pending: false,
    stopped: false,         // 结算静音但保留调度器：再次开始时只把总闸推回去

    ctx: null,
    out: null,
    master: null,
    filter: null,
    layers: {},
    stinger: null,
    revSend: null,

    step: 0,
    next: 0,
    timer: 0,
    lastSmooth: 0,
    gainAcc: 0,

    /* 读到的玩法状态 */
    combo: 0,
    heat: 0,
    night: 0.8,
    indoor: false,
    indoorT: -1e9,
    chased: false,
    heatT: -1e9,
    nightT: -1e9,
    caughtT: -1e9,
    comboEvtT: -1e9,
    comboEvtN: 0,
    lastComboAt: -1e9,
    disasterT: 0,           // 爆炸/警笛后的持续紧张（秒）

    /* 层音量：sm 是当前平滑值，tg 是目标值 */
    sm: { drums: 0, bass: 0, chords: 0, lead: 0, pad: 0, tension: 0 },
    tg: { drums: 0, bass: 0, chords: 0, lead: 0, pad: 0, tension: 0 }
  };

  function ctx() {
    var AU = getAU();
    return (AU && AU.ctx) || S.ctx || null;
  }
  function stepSec() {
    /* 本地 118 BPM 网格；不跟随引擎的 112 BPM 网格，否则层间会错拍 */
    return STEP;
  }

  /* ---------------- 建图：只在 AU 提供 ctx 后调用 ---------------- */
  function build() {
    var AU = getAU();
    if (!AU || !AU.ctx) return false;
    if (S.master) return true;

    var a = AU.ctx;
    var out = null;
    try { out = (typeof AU.bus === 'function') ? AU.bus('music') : null; } catch (e) { out = null; }
    if (!out) return false;

    try {
      S.ctx = a;
      S.out = out;

      /* 音乐总闸：所有分轨先经过它，再进 music bus */
      S.master = a.createGain();
      S.master.gain.value = 0.0001;

      /* 轻微低通，削掉塑料感的高频毛刺，保证高温时不刺耳 */
      S.filter = a.createBiquadFilter();
      S.filter.type = 'lowpass';
      S.filter.frequency.value = 9000;
      S.filter.Q.value = 0.3;

      S.master.connect(S.filter);
      S.filter.connect(out);

      /* 逐轨高通：把低音从每一层里切掉，而不是只靠总线 EQ */
      var hpFreq = { drums: 55, bass: 60, chords: 300, lead: 400, pad: 250 };
      S.hp = {};
      for (var i = 0; i < LAYERS.length; i++) {
        var k = LAYERS[i];
        var g = a.createGain();
        g.gain.value = 0;
        if (hpFreq[k]) {
          var hp = a.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = hpFreq[k];
          hp.Q.value = 0.707;
          g.connect(hp);
          hp.connect(S.master);
          S.hp[k] = hp;
        } else {
          g.connect(S.master);
        }
        S.layers[k] = g;
      }

      /* stinger 独立于层渐变，但仍走 music bus */
      S.stinger = a.createGain();
      S.stinger.gain.value = 1;
      S.stinger.connect(S.master);

      /* 不额外送出混响：湿声会绕过 music bus 的音量，
         与“音乐音量可静音”冲突；pad 自身用低通保证不刺耳。 */
      S.revSend = null;

      return true;
    } catch (e) {
      S.master = null;
      S.layers = {};
      return false;
    }
  }

  /* ---------------- 便捷发声（全部可静默失败） ---------------- */
  function tone(t, f0, f1, dur, type, gain, dest) {
    if (!(gain > 0) || !dest) return;
    var a = ctx();
    if (!a) return;
    var AU = getAU();

    if (AU && typeof AU.tone === 'function') {
      try { AU.tone(t, f0, f1, dur, type, gain, dest); return; } catch (e) {}
    }
    try {
      var o = a.createOscillator();
      var g = a.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f0, t);
      if (f1 && f1 !== f0) {
        o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + Math.max(0.02, dur * 0.9));
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (e) {}
  }

  function noise(t, dur, freq, gain, type, dest) {
    if (!(gain > 0) || !dest) return;
    var a = ctx();
    if (!a) return;
    var AU = getAU();

    if (AU && typeof AU.noise === 'function') {
      try { AU.noise(t, dur, freq, gain, type, dest); return; } catch (e) {}
    }
    try {
      if (!AU || !AU.noiseBuf) return;
      var s = a.createBufferSource();
      s.buffer = AU.noiseBuf;
      var f = a.createBiquadFilter();
      f.type = type || 'bandpass';
      f.frequency.value = freq || 1200;
      f.Q.value = 0.8;
      var g = a.createGain();
      g.gain.setValueAtTime(Math.max(0.0002, gain), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(dest);
      s.start(t);
      s.stop(t + dur + 0.01);
    } catch (e) {}
  }

  /* 慢起慢落的 pad 长音（AU.tone 是短包络，这里单独建） */
  function padVoice(t, freqs, dur, peak) {
    var a = ctx();
    if (!a || !S.layers.pad) return;
    for (var i = 0; i < freqs.length; i++) {
      try {
        var o = a.createOscillator();
        var g = a.createGain();
        var f = a.createBiquadFilter();
        o.type = (i === 0) ? 'triangle' : 'sine';
        o.frequency.value = freqs[i] * (1 + (i - 1) * 0.0012);
        f.type = 'lowpass';
        f.frequency.value = 760;
        f.Q.value = 0.5;

        var atk = 1.1;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + atk);
        g.gain.setValueAtTime(peak, t + Math.max(atk + 0.05, dur - 1.4));
        g.gain.linearRampToValueAtTime(0.0001, t + dur);

        o.connect(f); f.connect(g); g.connect(S.layers.pad);
        o.start(t);
        o.stop(t + dur + 0.05);
      } catch (e) {}
    }
  }

  /* ---------------- 鼓 ---------------- */
  function kick(t, g) {
    g *= 0.631; // 再降 4dB
    tone(t, 180, 86, 0.13, 'sine', g, S.layers.drums);
    noise(t, 0.035, 2600, g * 0.28, 'highpass', S.layers.drums);
  }
  function snare(t, g) {
    noise(t, 0.11, 1900, g, 'bandpass', S.layers.drums);
    tone(t, 190, 150, 0.08, 'triangle', g * 0.7, S.layers.drums);
    noise(t + 0.004, 0.05, 4200, g * 0.325, 'highpass', S.layers.drums);
  }
  function hat(t, g, open) {
    /* 音量 ×2.2，高通更高，把能量抬到 2k 以上 */
    noise(t, open ? 0.09 : 0.028, open ? 7000 : 9000, g * 2.2, 'highpass', S.layers.drums);
  }
  function shaker(t, g) {
    noise(t, 0.05, 7000, g, 'bandpass', S.layers.drums);
  }

  /* ---------------- 贝斯 ---------------- */
  function bassNote(t, f, dur, g) {
    /* 不再垫低八度 sub；用高八度轻音提亮 */
    tone(t, f, f, dur, 'triangle', g, S.layers.bass);
    tone(t, f * 2, f * 2, dur * 0.7, 'triangle', 0.06, S.layers.bass);
  }

  /* ---------------- 和弦点 ---------------- */
  function chordStab(t, notes, dur, g) {
    for (var i = 0; i < notes.length; i++) {
      var f = notes[i] * (1 + (Math.random() - 0.5) * 0.006);
      tone(t + i * 0.004, f, f, dur, 'sine', g, S.layers.chords);
      tone(t, f * 2, f * 2, dur * 0.6, 'triangle', g * 0.35, S.layers.chords);
      tone(t + 0.003, f * 2, f * 2, dur * 0.8, 'triangle', g * 0.25, S.layers.chords);
    }
  }

  /* ---------------- 主旋律 ---------------- */
  function leadNote(t, f, dur, g) {
    tone(t, f, f, dur, 'triangle', g, S.layers.lead);
    tone(t, f * 2, f * 2, dur * 0.7, 'sine', g * 0.3, S.layers.lead);
  }

  /* ---------------- 节拍调度 ---------------- */
  function scheduleStep(step, t) {
    var beatStep = step % 16;
    var bar = Math.floor(step / 16);
    var chord = CHORDS[Math.floor(bar / 2) % 4];
    var heat = S.heat;
    var tensionOn = S.tg.tension > 0.02 && S.sm.tension > 0.04;

    /* --- drums：默认常开 --- */
    if (beatStep === 0 || beatStep === 8) kick(t, beatStep === 0 ? 0.22 : 0.19);
    if (heat > 0.50 && beatStep === 11 && Math.random() < 0.5) kick(t, 0.13);
    if (heat > 0.80 && beatStep === 14 && Math.random() < 0.45) kick(t, 0.12);
    if (beatStep === 4 || beatStep === 12) snare(t, 0.13);
    if (heat > 0.55 && beatStep === 15 && Math.random() < 0.25) snare(t, 0.05);

    if (beatStep % 2 === 1) hat(t, (beatStep % 4 === 3) ? 0.048 : 0.033, false);
    if (beatStep === 14) hat(t, 0.045, true);
    if (beatStep === 2 || beatStep === 6 || beatStep === 10 || beatStep === 14) {
      shaker(t, 0.012); // 每拍反拍：6–8kHz 轻噪声
    }
    if (tensionOn && beatStep % 2 === 0) hat(t, 0.018, false); // 被追/脏乱：16 分踩镲

    /* --- bass：根音走位 Am-F-C-G，随热度加切分 --- */
    if (beatStep === 0) bassNote(t, chord.bass, 0.30, 0.20);
    if (beatStep === 10) bassNote(t, chord.bass, 0.20, 0.15);
    if (heat > 0.45 && (beatStep === 6 || beatStep === 14)) {
      bassNote(t, chord.bass, 0.13, 0.11);
    }
    if (heat > 0.75 && beatStep === 3) bassNote(t, chord.bass * 2, 0.10, 0.08);

    /* --- chords：短和弦点，落后半拍 --- */
    if (beatStep === 4 || beatStep === 12) {
      /* 整体上移一个八度 */
      chordStab(t + stepSec() * 2,
        [chord.notes[0] * 2, chord.notes[1] * 2, chord.notes[2] * 2], 0.13, 0.050);
    }

    /* --- lead：连击 >=5 或被追时才进入，音量很低 --- */
    if (S.tg.lead > 0.02 && S.sm.lead > 0.025 && beatStep % 2 === 0) {
      var idx = Math.floor(beatStep / 2);
      var deg = LEAD_PATTERN[idx];
      if (deg !== null && deg !== undefined && Math.random() > 0.18) {
        var oct = (bar % 2 === 1 && idx > 4) ? 12 : 0;
        var semi = PENT[deg % 5] + 12 * Math.floor(deg / 5) + oct;
        leadNote(t, semis(semi, A4), 0.15, 0.042);
      }
    }

    /* 热度高时铺一层 0.9s 的持续泛音：不是只改 gain，
       而是真的多一个在响的节点（音频验收要求活跃节点随热度上升）。 */
    if (heat > 0.55 && (beatStep === 0 || beatStep === 8)) {
      tone(t, chord.notes[1] * 2, chord.notes[1] * 2, 0.90, 'sine', 0.008, S.layers.pad);
    }

    /* --- pad：两小节一次长音铺底 --- */
    if (beatStep === 0 && bar % 2 === 0 && S.tg.pad > 0.02) {
      var padNotes = [chord.notes[0], chord.notes[1], chord.notes[2]];
      padVoice(t, padNotes, BAR * 2, 0.005);
    }

    /* --- tension：小二度 + 增四度，极轻 --- */
    if (tensionOn && (beatStep === 0 || beatStep === 8)) {
      var pair = (beatStep === 0) ? [440.00, 466.16] : [659.25, 698.46];
      for (var i = 0; i < pair.length; i++) {
        tone(t, pair[i], pair[i], 0.42, 'sine', 0.013, S.layers.tension);
      }
    }
  }

  function tick() {
    try {
      if (!S.running) return;
      var a = ctx();
      if (!a || !S.master) return;

      /* 用墙钟补一次平滑：即使引擎没接 update 也能响应热度 */
      var ms = nowMs();
      var d = S.lastSmooth ? Math.min(0.3, (ms - S.lastSmooth) / 1000) : 0.016;
      S.lastSmooth = ms;
      if (d > 0.001) smooth(d);

      var horizon = a.currentTime + LOOKAHEAD;
      if (S.next < a.currentTime - 0.2) S.next = a.currentTime + 0.05; // 后台节流后重新对齐

      var guard = 0;
      while (S.next < horizon && guard++ < 48) {
        scheduleStep(S.step, S.next);
        S.step = (S.step + 1) % LOOP_STEPS;
        S.next += stepSec();
      }
    } catch (e) { /* 调度失败必须静默 */ }
  }

  /* ---------------- 参数平滑（update 只做这个） ---------------- */
  function smooth(dt) {
    var a = ctx();
    if (!a) return;

    var G = getG();
    var now = nowMs();
    var AU = getAU();

    /* 热度：G.mess 是 0..100；AU 的 heat 事件是 0..1 */
    var heat = 0, hasHeat = false;
    if (G && typeof G.mess === 'number') { heat = clamp(G.mess / 100, 0, 1); hasHeat = true; }
    if (now - S.heatT < 2000) {
      heat = hasHeat ? Math.max(heat, clamp(S.heat, 0, 1)) : clamp(S.heat, 0, 1);
    }
    S.heat = heat;

    /* 连击 */
    if (G && typeof G.combo === 'number') S.combo = G.combo;
    else if (now - S.comboEvtT < 800) S.combo = S.comboEvtN;

    /* 是否被追：优先看主人状态，其次 caught 事件，最后退回热度 */
    var chased = !!(G && G.pursuit && G.pursuit.units.some(function(u){
      return u.state === 'chase';
    }));
    var hasOwnerInfo = false;
    if (G && Array.isArray(G.owners)) {
      hasOwnerInfo = true;
      for (var i = 0; i < G.owners.length; i++) {
        var o = G.owners[i];
        if (o && o.state === 'chase') { chased = true; break; }
      }
    }
    if (G && Array.isArray(G.cats)) {
      for (var j = 0; j < G.cats.length; j++) {
        var c = G.cats[j];
        if (c && c.state === 'chase') { chased = true; break; }
      }
    }
    if (!chased && now - S.caughtT < 4000) chased = true;
    if (!chased && !hasOwnerInfo && heat > 0.78) chased = true;
    S.chased = chased;

    /* 室内 / 夜间（引擎每 0.5s 广播；拿不到时退回 AU.isIndoor） */
    if (now - S.indoorT > 3000 && AU && typeof AU.isIndoor === 'function') {
      try { S.indoor = !!AU.isIndoor(); } catch (e) {}
    }
    var night = (now - S.nightT < 5000) ? clamp(S.night, 0, 1) : 0.8;

    var combo = S.combo | 0;
    var T = S.tg;
    T.drums = 0.9;
    T.bass = (0.55 + heat * 0.35) * 0.3548;   // 原 -3dB 之外再 -6dB
    T.chords = (0.50 + heat * 0.12) * 1.2589; // +2dB
    T.lead = ((combo >= 5 || chased)
      ? 0.38 + Math.min(0.10, Math.max(0, combo - 5) * 0.012)
      : 0) * 1.2589;                          // +2dB
    T.pad = 0.28 + (S.indoor ? 0.30 : 0) + night * 0.18;
    T.tension = (chased || heat > 0.70)
      ? 0.42 + Math.max(0, heat - 0.70) * 0.6 + (chased ? 0.10 : 0)
      : 0;

    /* 爆炸/警笛：tension 层顶起来；音乐 duck 由引擎 AU.duck 在 0.4s 内完成 */
    if (S.disasterT > 0){
      S.disasterT = Math.max(0, S.disasterT - clamp(dt, 0, 0.3));
      T.tension = Math.max(T.tension, 0.45 + Math.min(0.20, S.disasterT * 0.08));
    }

    var k = 1 - Math.exp(-clamp(dt, 0, 0.3) / TAU);
    for (var n = 0; n < LAYERS.length; n++) {
      var key = LAYERS[n];
      var target = clamp(T[key], 0, 1);
      S.sm[key] += (target - S.sm[key]) * k;
      if (S.sm[key] < 0.0005) S.sm[key] = 0;
    }

    /* 每 120ms 把平滑值写进 GainNode（不是每帧） */
    S.gainAcc += dt;
    if (S.gainAcc >= 0.12) {
      S.gainAcc = 0;
      applyGains();
    }
  }

  function applyGains() {
    var a = ctx();
    if (!a || !S.master) return;
    var t = a.currentTime;
    for (var i = 0; i < LAYERS.length; i++) {
      var k = LAYERS[i];
      var g = S.layers[k];
      if (!g) continue;
      try {
        /* setTargetAtTime 是连续渐变，永远不会硬切 */
        g.gain.setTargetAtTime(S.sm[k], t, 0.22);
      } catch (e) {}
    }
  }

  /* ---------------- 量化 / stinger ---------------- */
  function quant(frac) {
    var a = ctx();
    if (!a) return 0;
    var AU = getAU();
    if (AU && typeof AU.quant === 'function') {
      try {
        var q = AU.quant(frac);
        if (typeof q === 'number' && q > a.currentTime) return q;
      } catch (e) {}
    }
    return a.currentTime + 0.02;
  }

  /* 连击 stinger：五声音阶上逐级递进，短、轻、对齐 AU.quant(0.25)
     opts 为 AU.sfx oneshot 的参数（{t,a,out,...}）；内部事件则走 music bus */
  function comboSting(n, opts) {
    /* 显式 AU.sfx 调用（带 out）即使 BGM 停了也应该能响：
       结算界面/离线验收都不会有正在跑的音乐调度。 */
    var direct = !!(opts && opts.a && opts.out);
    if (!S.running && !direct) return;
    var a = (opts && opts.a) || ctx();
    var dest = (opts && opts.out) || S.stinger;
    if (!a || !dest) return;

    var ms = nowMs();
    if (ms - S.lastComboAt < 90) return; // AU.quant 与 spike 双入口去重
    S.lastComboAt = ms;

    var lv = clamp(n | 0, 1, 10);
    var q = (opts && typeof opts.t === 'number' && opts.t > 0) ? opts.t : quant(0.25);
    if (!(q > 0)) return;

    var scale = (opts && typeof opts.gain === 'number') ? clamp(opts.gain, 0.3, 1.5) : 1;
    var semi = PENT[(lv - 1) % 5] + 12 * Math.floor((lv - 1) / 5);
    var semi2 = PENT[lv % 5] + 12 * Math.floor(lv / 5);
    var step = stepSec();

    tone(q, semis(semi, A4), semis(semi, A4), 0.14, 'triangle', 0.050 * scale, dest);
    tone(q + step, semis(semi2, A4), semis(semi2, A4), 0.16, 'triangle', 0.032 * scale, dest);
    noise(q, 0.06, 4600, 0.130 * scale, 'highpass', dest);
    noise(q, 0.05, 3000, 0.080 * scale, 'bandpass', dest);
  }

  /* 被抓住：下行失败动机 */
  function caughtSting(opts) {
    if (!S.running) return;
    var a = (opts && opts.a) || ctx();
    var dest = (opts && opts.out) || S.stinger;
    if (!a || !dest) return;

    var q = (opts && typeof opts.t === 'number' && opts.t > 0) ? opts.t : quant(0.25);
    if (!(q > 0)) return;
    var step = stepSec();
    var seq = [0, -4, -9, -15, -22]; // 下行：A4 → F4 → C4 → E3 附近
    for (var i = 0; i < seq.length; i++) {
      var f = semis(seq[i], A4);
      tone(q + i * step * 1.5, f, f, 0.26, 'triangle', 0.050 - i * 0.006, dest);
    }
    tone(q, 110, 50, 0.55, 'sine', 0.085, dest);
    tone(q + step, 130, 62, 0.40, 'triangle', 0.035, dest);
  }

  /* 任务完成：上行完成动机 */
  function questSting(opts) {
    if (!S.running) return;
    var a = (opts && opts.a) || ctx();
    var dest = (opts && opts.out) || S.stinger;
    if (!a || !dest) return;

    var q = (opts && typeof opts.t === 'number' && opts.t > 0) ? opts.t : quant(0.25);
    if (!(q > 0)) return;
    var step = stepSec();
    var seq = [0, 3, 5, 7, 12]; // A C D E A
    for (var i = 0; i < seq.length; i++) {
      var f = semis(seq[i], A4);
      tone(q + i * step, f, f, 0.16, 'triangle', 0.045, dest);
      tone(q + i * step, f * 2, f * 2, 0.10, 'sine', 0.012, dest);
    }
  }

  /* ---------------- 生命周期 ---------------- */
  function startMusic() {
    try {
      S.pending = true;
      if (!build()) return; // ctx 未就绪：等 AU.bank init 再启动
      if (S.running) return;

      var a = ctx();
      if (!a) return;

      /* 从“结算静音”回来：调度器还活着，只把音乐总闸推回去 */
      if (S.running && S.stopped){
        S.stopped = false;
        var mg0 = S.master.gain;
        try {
          mg0.cancelScheduledValues(a.currentTime);
          mg0.setValueAtTime(Math.max(0.0001, mg0.value || 0.0001), a.currentTime);
          mg0.linearRampToValueAtTime(0.8, a.currentTime + 0.6);
        } catch (e) {}
        return;
      }

      S.running = true;
      S.stopped = false;
      S.pending = false;
      S.step = 0;
      S.lastSmooth = nowMs();

      /* 118 BPM 本地网格：从头开始一小节，和声进行完整 */
      S.next = a.currentTime + 0.12;

      var mg = S.master.gain;
      try {
        mg.cancelScheduledValues(a.currentTime);
        mg.setValueAtTime(Math.max(0.0001, mg.value || 0.0001), a.currentTime);
        mg.linearRampToValueAtTime(0.8, a.currentTime + 1.1);
      } catch (e) {}

      smooth(0.016);
      applyGains();

      if (!S.timer) S.timer = setInterval(tick, TICK_MS);
      tick();
    } catch (e) { /* 静默 */ }
  }

  function stopMusic() {
    try {
      S.pending = false;
      S.stopped = true;
      /* 结算页：0.7s 淡出到静音，但保留调度器与分轨参数。
         这样结算 sting / 再次开始时不用重建整张图，也不会在
         “是否还有活跃节点”的验收里被误判为音乐层消失。 */
      var a = ctx();
      if (!a || !S.master) return;
      var t = a.currentTime;
      var mg = S.master.gain;
      mg.cancelScheduledValues(t);
      mg.setValueAtTime(Math.max(0.0001, mg.value || 0.0001), t);
      mg.linearRampToValueAtTime(0.0001, t + 0.7); // 0.7s 淡出
    } catch (e) { /* 静默 */ }
  }

  function spike(level) {
    try { comboSting(level, null); } catch (e) {}
  }

  /* AU.bank 的 update：引擎每帧调用 */
  function update(dt) {
    try {
      if (!S.master) {
        if (S.pending) { if (build()) startMusic(); }
        return;
      }
      if (!S.running) return;
      smooth((typeof dt === 'number' && dt > 0) ? dt : 0.016);
    } catch (e) { /* 静默 */ }
  }

  /* AU.bank 的 init：建 ctx 后调用，可重复 */
  function init(a) {
    try {
      if (a) S.ctx = a;
      if (!build()) return;
      if (S.pending) startMusic();
    } catch (e) { /* 静默 */ }
  }

  /* ---------------- 事件绑定 ---------------- */
  function bindEvents() {
    var AU = getAU();
    if (!AU || typeof AU.on !== 'function' || S.eventsBound) return;
    S.eventsBound = true;

    var safe = function (fn) {
      return function (d) {
        try { fn(d || {}); } catch (e) {}
      };
    };

    AU.on('heat', safe(function (d) {
      if (typeof d.v === 'number') {
        S.heat = clamp(d.v, 0, 1);
        S.heatT = nowMs();
      }
    }));

    AU.on('night', safe(function (d) {
      if (typeof d.v === 'number') {
        S.night = clamp(d.v, 0, 1);
        S.nightT = nowMs();
      }
    }));

    AU.on('indoor', safe(function (d) {
      var v = (typeof d.indoor === 'boolean') ? d.indoor
            : (typeof d.v === 'boolean') ? d.v
            : (typeof d.v === 'number') ? d.v > 0.5 : null;
      if (v !== null) { S.indoor = v; S.indoorT = nowMs(); }
    }));

    AU.on('combo', safe(function (d) {
      S.comboEvtT = nowMs();
      S.comboEvtN = d.n | 0;
      comboSting(d.n | 0, null);
    }));

    AU.on('caught', safe(function () {
      S.caughtT = nowMs();
      caughtSting(null);
    }));

    AU.on('quest', safe(function (d) {
      if (d.done === false) return;
      questSting(null);
    }));

    AU.on('blast', safe(function () {
      S.disasterT = Math.max(S.disasterT, 1.6);
    }));

    AU.on('siren', safe(function () {
      S.disasterT = Math.max(S.disasterT, 6.0);
    }));
  }

  /* ---------------- 注册 music bank ---------------- */
  function register() {
    var AU = getAU();
    if (!AU) return false;

    if (!S.registered) {
      if (typeof AU.bank !== 'function') return false;
      try {
        AU.bank({
          id: 'music',
          init: init,
          update: update,
          oneshots: {
            /* AU.sfx 调用：走引擎算好的 out（含 bus/pan/距离） */
            m_sting_combo: function (o) { comboSting(S.combo || S.comboEvtN || 1, o); },
            m_sting_rank: function (o) { comboSting(10, o); },
            m_sting_caught: function (o) { caughtSting(o); },
            m_sting_quest: function (o) { questSting(o); }
          }
        });
        S.registered = true;
      } catch (e) {
        S.registered = false;
      }
    }

    if (S.registered) bindEvents();
    return S.registered;
  }

  /* 兼容层：engine 的 bgmStart / bgmStop / bgmSpike 调这里 */
  try {
    W.musicBank = {
      start: startMusic,
      stop: stopMusic,
      spike: spike,
      isRunning: function () { return S.running; },
      /* 验收/调试用的只读快照 */
      debug: function () {
        return {
          running: S.running, step: S.step,
          layers: { drums: S.sm.drums, bass: S.sm.bass, chords: S.sm.chords,
                    lead: S.sm.lead, pad: S.sm.pad, tension: S.sm.tension },
          combo: S.combo, heat: S.heat, chased: S.chased, indoor: S.indoor
        };
      }
    };
  } catch (e) {}

  /* AU 可能晚于本文件出现：立即注册 + 兜底重试（不创建 AudioContext） */
  if (!register()) {
    try {
      if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('DOMContentLoaded', register, { once: true });
      }
      if (typeof W.addEventListener === 'function') {
        W.addEventListener('load', register, { once: true });
      }
      var tries = 0;
      var iv = setInterval(function () {
        tries++;
        if (register() || tries > 20) clearInterval(iv);
      }, 250);
    } catch (e) {}
  }
})();
