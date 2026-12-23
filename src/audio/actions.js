/* =========================================================
   actions bank —— 拉屎 / 吃 / 连击 / 碰撞 / 猫与主人 / 交互 / UI
   ---------------------------------------------------------
   声音引擎见 src/audio/core.js。
   这里只做程序化合成：
   - 只拿 AU.ctx / o.a 建节点，绝不创建 AudioContext
   - 只往 o.out 接（引擎已经算好 pan 与距离衰减），不直连 bus/destination
   - 每个音效：瞬态（噪声/点击）+ 低频冲击 + 短尾，至少两层
   - 同一音效的各层共享声压预算
   - 音高抖动由引擎 AU.sfx 统一做（±6%），这里不再重复
   ========================================================= */
(function(){
  'use strict';
  function dataOf(o){ return (o && o.data) || o || {}; }

  var S = {
    energy: 0,          // update 里平滑：最近拉了多少，影响湿润度
    budget:{voices:0,peakVoices:0,dropped:0},
    last: {},           // 节流

    /* 灾难层：常驻火床 + 爆炸限速/统计 */
    fire: null,
    lastBlastAt: -1e9,
    blastBurst: 0,
    counts: { ignite:0, burn:0, blast:0, debris:0, glass:0, scream:0,
              steam:0, firePop:0, chain:0 }
  };

  /* 峰值预算：一次事件所有层增益之和不超过 PEAK（交给 Godot 总线压缩器兜底防削波，冲击感更厚实） */
  var PEAK = 0.21;
  var PEAK_UI = 0.072;

  /* ---------------- 节点与包络 ---------------- */
  /* 一次事件的声部：所有层 → vg → o.out（引擎的 pan/距离节点） */
  function voice(o, bus){
    const vg=AU.ctx.createGain();
    vg.gain.value=rnd(.85,1.15);
    vg.connect(o.out);
    return {t:o.t,rate:o.rate,left:bus==='ui'?PEAK_UI:PEAK,vg};
  }

  /* 从剩余预算里取一层增益，保证总和 ≤ 预算 */
  function amp(v, want){
    var w = Math.min(want, v.left);
    v.left = Math.max(0, v.left - w);
    return Math.max(0.0002, w);
  }

  function tone(v,dt,f0,f1,dur,type,a,att=.006){
    if(!openVoice(S.budget))return null;
    return shortTone(v.vg,v.t+(dt||0),dur,type,Math.max(18,f0*v.rate),
      Math.max(18,(f1??f0)*v.rate),a,att,.03,S.budget);
  }
  function nz(v,dt,dur,f0,f1,type,q,a,att=.005){
    if(!a||!openVoice(S.budget))return null;
    return shortNoise(AU.noiseBuf,v.vg,v.t+(dt||0),dur,type,Math.max(30,f0*rnd(.98,1.02)),
      Math.max(30,(f1??f0)*v.rate),q??1,a,att,Math.random()*.1,S.budget);
  }

  /* 塑料/金属的小点击：极短高通噪声 */
  function tick(v, dt, freq, a){
    return nz(v, dt, 0.014, freq, freq * 0.8, 'highpass', 0.7, a, 0.002);
  }

  function gridDelay(step){return clamp(AU.quant(step)-AU.now(),.004,.28);}

  function cooldown(name, ms){
    var now = performance.now();
    var last = S.last[name] || 0;
    if (now - last < ms) return false;
    S.last[name] = now;
    return true;
  }

  function buildFireBed(a){
    const src=a.createBufferSource(),bp=a.createBiquadFilter(),lp=a.createBiquadFilter();
    const g=a.createGain(),pan=AU.panner(0);
    src.buffer=AU.noiseBuf;
    src.loop=true;
    bp.type='bandpass';bp.frequency.value=1650;bp.Q.value=.55;
    lp.type='lowpass';lp.frequency.value=5200;lp.Q.value=.4;
    g.gain.value=.0001;
    src.connect(bp).connect(lp).connect(g).connect(pan).connect(AU.bus('sfx'));
    src.start(a.currentTime);
    S.fire={lp,g,pan,popT:0,level:0};
  }

  function nearestFire(){
    let best=null,count=0;
    function listen(f){
      const d=Math.hypot(f.x-rat.x,f.y-rat.y);
      if(!best||d<best.d)best={x:f.x,y:f.y,d};
      count++;
    }
    for(const f of G.fires)if(AU.scene.localFire(f))listen(f);
    for(const list of [G.npcs,G.cats,G.owners]){
      for(const n of list)if(!n.dead&&n.onFire&&(n.floor??0)===G.floor)listen(n);
    }
    if(best)best.count=count;
    return best;
  }

  function firePop(){
    const v={t:AU.now()+rnd(.002,.02),rate:1,vg:S.fire.g};
    const f=rnd(1500,4600);
    nz(v,0,rnd(.012,.035),f,f*.55,'bandpass',rnd(1.6,4),rnd(.0035,.0085),.002);
    S.counts.firePop++;
  }

  function updateFireBed(dt){
    var near = nearestFire();
    var target = 0, pan = 0;
    if (near){
      var k = clamp(1 - near.d / 1400, 0, 1);
      target = 0.030 * k * k * (0.55 + Math.min(1, near.count * 0.15));
      const sp=AU.spatial(near.x,near.y);
      pan=sp.pan;
      target*=clamp(sp.gain,.35,1);
    }
    S.fire.level+=(target-S.fire.level)*Math.min(1,dt*3.5);
    const t=AU.now();
    S.fire.g.gain.setTargetAtTime(Math.max(.0001,S.fire.level),t,.15);
    S.fire.lp.frequency.setTargetAtTime(AU.isIndoor()?900:5200,t,.30);
    S.fire.pan.pan.setTargetAtTime(pan,t,.25);

    if (S.fire.level > 0.002){
      S.fire.popT -= (dt || 0.016);
      if (S.fire.popT <= 0){
        firePop();
        S.fire.popT = rnd(0.08, 0.24);
      }
    } else {
      S.fire.popT = 0;
    }
  }

  /* =========================================================
     1. poop —— 按 kind / runny 变音色
     kind: normal | chili | milk | glow | chilmilk | glowmilk | debris
     ========================================================= */
  function a_poop(o){
    var d = dataOf(o);
    const v = voice(o, 'sfx');
    v.left = 0.40;                 // 高频头 + 低频主体都要留出余量

    var kind = String(d.kind || 'normal');
    var runny = clamp(d.runny != null ? d.runny : 0.12, 0, 1);
    var wet = clamp(runny + S.energy * 0.10, 0, 1);
    var chili = kind.indexOf('chili') >= 0;
    var milky = kind.indexOf('milk') >= 0;
    var glow  = kind.indexOf('glow') >= 0;
    var debris = kind === 'debris';

    /* 低频上移：起音 170–210Hz，收在 80–100Hz，不再往 40Hz 钻 */
    var base = 190;
    if (chili) base = 200;
    if (milky) base = 170;
    if (glow) base = 210;
    if (debris) base = 178;

    /* 瞬态：弹性噗啵 + 湿润溅射，去掉刺耳的 2.6kHz 电子长蜂鸣 */
    tick(v, 0, debris ? 2200 : 1950, amp(v, debris ? 0.016 : 0.036));
    nz(v, 0.002, 0.032, 2200, 1400, 'bandpass', 1.4, amp(v, 0.052), 0.002);
    /* 喜剧气压弹跳“噗-啵”：先下压再上弹 */
    tone(v, 0.002, 285, 138, 0.068, 'triangle', amp(v, 0.036), 0.003);
    if (!debris) tone(v, 0.032, 168, 395 + wet * 140, 0.065, 'sine', amp(v, 0.026), 0.004);

    /* 湿声：带通噪声下滑，圆润有水感 */
    nz(v, 0.004, 0.095 + wet * 0.07, 1450 + wet * 280, 420,
       'bandpass', 1.1 + wet * 0.8, amp(v, 0.036 + wet * 0.010), 0.004);
    nz(v, 0.03, 0.16 + wet * 0.10, 1050, 380,
       'bandpass', 0.9, amp(v, 0.020 + wet * 0.010), 0.008);

    /* 低频支撑：结实弹跳主体 */
    var lo = 215 + (base - 170) * 0.5;
    tone(v, 0, lo, lo * 0.46, 0.16, 'sine', amp(v, 0.048));
    tone(v, 0, 118, 76, 0.18, 'sine', amp(v, 0.022));
    tone(v, 0, 175, 128, 0.16, 'triangle', amp(v, 0.046));

    /* 尾巴：闷噪收短收薄 */
    nz(v, 0.08, 0.22 + wet * 0.08, 640, 320, 'lowpass', 0.6,
       amp(v, 0.004 + wet * 0.002), 0.02);

    if (debris){
      /* 碎屑：干的砂砾，没有湿声 */
      for (var i = 0; i < 4; i++){
        nz(v, rnd(0.01, 0.13), 0.02, rnd(1600, 3200), 1200,
           'bandpass', 1.6, amp(v, 0.007), 0.002);
      }
    }
    if (milky){
      /* 稀：更闷更长的一摊 */
      nz(v, 0.01, 0.24, 900, 360, 'lowpass', 0.8, amp(v, 0.006), 0.02);
    }
    if (chili){
      /* 辣椒：一层灼热嘶声 + 零星爆点（高频 ×1.25） */
      nz(v, 0.02, 0.30, 4400, 5600, 'highpass', 0.7, amp(v, 0.0175), 0.03);
      for (var c = 0; c < 2; c++){
        nz(v, rnd(0.05, 0.24), 0.02, 6200, 5200, 'bandpass', 2.2,
           amp(v, 0.0075), 0.002);
      }
    }
    if (glow){
      /* 荧光：塑料铃似的亮尾 */
      tone(v, 0.01, 620, 660, 0.22, 'triangle', amp(v, 0.010), 0.01);
      nz(v, 0.02, 0.16, 5200, 6200, 'bandpass', 3, amp(v, 0.0075), 0.02);
    }


    S.energy = Math.min(1, S.energy + 0.12);
  }

  /* 稀的一坨：独立 oneshot，强行更湿 */
  function a_splat(o){
    var d = dataOf(o);
    var oo = { t: o && o.t, a: o && o.a, out: o && o.out, gain: o && o.gain,
               rate: o && o.rate, data: { kind: d.kind || 'milk', runny: 0.92 } };
    a_poop(oo);
  }

  /* =========================================================
     2. combo —— 五声音阶上行 + 3/5/8 连击金属泛音
     ========================================================= */
  var PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];

  function a_combo(o){
    if (!cooldown('combo', 45)) return;
    var d = dataOf(o);
    const v = voice(o, 'sfx');

    var n = Math.round(clamp(d.n || 1, 1, 16));
    var semi = PENTA[n - 1];
    /* 整体上移一个八度，上行更亮 */
    var f = 659.26 * Math.pow(2, semi / 12);
    var loud = 0.85 + Math.random() * 0.3;

    /* 瞬态：敲塑料的硬点（高频 ×1.25） */
    tick(v, 0, 5400, amp(v, 0.020) * loud);
    /* 音体：根音 + 五度，五声音阶保证上行不刺耳 */
    tone(v, 0, f, f, 0.10, 'triangle', amp(v, 0.040) * loud);
    tone(v, 0.004, f * 1.5, f * 1.5, 0.085, 'sine', amp(v, 0.020) * loud);
    /* 低频：固定的短垫，减半并把终点抬到 72Hz */
    tone(v, 0, 110, 72, 0.10, 'sine', amp(v, 0.006) * loud);
    tone(v, 0, f * 0.5, f * 0.5, 0.15, 'sine', amp(v, 0.012) * loud);
    /* 尾巴：高八度的余音 */
    tone(v, 0.01, f * 2, f * 2, 0.20, 'sine', amp(v, 0.009) * loud);

    if (n === 3 || n === 5 || n === 8 || n === 13){
      /* 金属泛音：非整数泛音 + 一小撮高频噪声 */
      tone(v, 0.002, f * 4.02, f * 4.02, 0.11, 'triangle', amp(v, 0.014) * loud, 0.003);
      tone(v, 0.002, f * 6.01, f * 6.01, 0.085, 'sine', amp(v, 0.008) * loud, 0.003);
      nz(v, 0.002, 0.05, 7200, 5200, 'bandpass', 4, amp(v, 0.011), 0.002);
    }
  }

  /* =========================================================
     3. eat —— 两次噪声脉冲 + 高频点击
     kind: cheese | chili | milk | glow
     ========================================================= */
  function a_eat(o){
    var d = dataOf(o);
    const v = voice(o, 'sfx');
    var kind = String(d.kind || 'cheese');

    var f1 = kind === 'chili' ? 2600 : (kind === 'glow' ? 3200 : 2200);
    var f2 = kind === 'chili' ? 3000 : (kind === 'glow' ? 3800 : 2600);

    /* 瞬态：三下酥脆咀嚼 + 轻快满足上扬小音 */
    nz(v, 0, 0.040, f1, f1 * 0.72, 'bandpass', 1.3, amp(v, 0.042), 0.003);
    nz(v, 0.052, 0.036, f2, f2 * 0.70, 'bandpass', 1.4, amp(v, 0.032), 0.003);
    tick(v, 0.002, 5200, amp(v, 0.014));
    tone(v, 0.065, 523, 659, 0.095, 'triangle', amp(v, 0.018), 0.005);

    /* 低频：咬下去那一下（抬到 180→110，略减薄） */
    tone(v, 0, 180, 110, 0.085, 'sine', amp(v, 0.020));

    if (kind === 'milk'){
      /* 奶：湿、低 */
      nz(v, 0.06, 0.18, 832, 384, 'lowpass', 0.8, amp(v, 0.0098), 0.012);
      tone(v, 0.07, 260, 150, 0.10, 'sine', amp(v, 0.012));
    } else if (kind === 'cheese'){
      nz(v, 0.07, 0.12, 900, 420, 'lowpass', 0.7, amp(v, 0.009), 0.01);
    }
    if (kind === 'chili'){
      nz(v, 0.10, 0.22, 4800, 6000, 'highpass', 0.7, amp(v, 0.0138), 0.02);
    }
    if (kind === 'glow'){
      tone(v, 0.08, 1560, 1620, 0.13, 'triangle', amp(v, 0.009), 0.004);
    }
  }

  /* =========================================================
     4. search —— 翻容器：纸箱 / 冰箱 / 柜子；锅碗是短金属音
     ========================================================= */
  var SEARCH_MAT = {
    box:'paper', cardboard:'paper', bin:'plastic', outdoorBin:'plastic',
    fridge:'metal', freezer:'metal', sewer:'metal', gutter:'metal',
    cabinet:'wood', desk:'wood', atticShelf:'wood', atticChest:'wood', trunk:'wood',
    jar:'glass', coffee:'glass', garden:'soil', island:'wood',
    shelf:'plastic', counter2:'wood', pot:'metal', pan:'metal'
  };

  function a_search(o){
    var d = dataOf(o);
    const v = voice(o, 'sfx');

    var kind = String(d.kind || 'box');
    var mat = d.mat || SEARCH_MAT[kind] || 'paper';

    /* 低频：搬动/拉开容器的份量（上移并减薄） */
    tone(v, 0, 180, 85, 0.11, 'sine', amp(v, 0.012));

    if (mat === 'paper'){
      /* 纸箱：三四下干脆的摩擦 */
      for (var i = 0; i < 3; i++){
        nz(v, i * rnd(0.03, 0.06), rnd(0.04, 0.07), rnd(2400, 3600), 2000,
           'highpass', 0.8, amp(v, 0.022), 0.003);
      }
      nz(v, 0.02, 0.14, 1400, 700, 'bandpass', 0.9, amp(v, 0.012), 0.01);
    } else if (mat === 'metal'){
      /* 冰箱：金属门 + 磁吸“咔” + 气流 */
      nz(v, 0, 0.09, 1800, 900, 'bandpass', 2.0, amp(v, 0.020), 0.004);
      tone(v, 0.002, 940, 780, 0.13, 'triangle', amp(v, 0.016), 0.003);
      nz(v, 0.005, 0.20, 700, 1200, 'bandpass', 0.6, amp(v, 0.010), 0.02);
    } else if (mat === 'wood'){
      /* 柜子：低通摩擦 + 门轴吱一下 */
      nz(v, 0, 0.13, 760, 420, 'lowpass', 0.7, amp(v, 0.024), 0.006);
      tone(v, 0.01, 215, 168, 0.18, 'sawtooth', amp(v, 0.012), 0.01);
      tick(v, 0.10, 2000, amp(v, 0.007));
    } else if (mat === 'glass'){
      /* 玻璃/瓷罐：很短的叮 */
      tone(v, 0.002, 1480, 1400, 0.09, 'sine', amp(v, 0.016), 0.002);
      nz(v, 0.002, 0.04, 5200, 4200, 'bandpass', 2.5, amp(v, 0.0125), 0.002);
    } else if (mat === 'plastic'){
      /* 垃圾桶/货架：塑料的咯吱 */
      nz(v, 0, 0.08, 1100, 620, 'bandpass', 1.4, amp(v, 0.020), 0.004);
      tone(v, 0.004, 320, 250, 0.09, 'triangle', amp(v, 0.010), 0.004);
      tick(v, 0.05, 3000, amp(v, 0.007));
    } else {
      /* 泥土/花池 */
      nz(v, 0, 0.12, 960, 480, 'lowpass', 0.6, amp(v, 0.0154), 0.006);
    }

    /* 锅碗碰撞：一层短金属音 */
    if (d.clank){
      tone(v, 0.03, 1860, 1720, 0.10, 'triangle', amp(v, 0.016), 0.002);
      tone(v, 0.032, 2790, 2650, 0.07, 'sine', amp(v, 0.009), 0.002);
      nz(v, 0.03, 0.05, 6400, 5200, 'bandpass', 3, amp(v, 0.011), 0.002);
    }
  }

  /* 单独的锅碗碰撞 oneshot */
  function a_clank(o){
    const v = voice(o, 'sfx');
    tone(v, 0, 1760, 1640, 0.12, 'triangle', amp(v, 0.026), 0.002);
    tone(v, 0.002, 2640, 2480, 0.08, 'sine', amp(v, 0.012), 0.002);
    nz(v, 0, 0.05, 6400, 5200, 'bandpass', 3.5, amp(v, 0.015), 0.002);
    tone(v, 0, 220, 95, 0.10, 'sine', amp(v, 0.010));
  }

  /* =========================================================
     5. pickup —— 上扬两音，音高随价值（0..1）
     ========================================================= */
  function a_pickup(o){
    var d = dataOf(o);
    const v = voice(o, 'sfx');

    var val = (typeof d.value === 'number') ? d.value : valueOf(d.what);
    var f = 392 * (0.88 + clamp(val, 0, 1) * 0.55);

    tick(v, 0, 4800, amp(v, 0.016));
    tone(v, 0, 160, 85, 0.09, 'sine', amp(v, 0.006));
    tone(v, 0, f, f, 0.09, 'triangle', amp(v, 0.034));
    tone(v, 0.07, f * 1.5, f * 1.5, 0.13, 'triangle', amp(v, 0.030));
    tone(v, 0.012, f * 2, f * 2, 0.22, 'sine', amp(v, 0.009));
  }

  function valueOf(what){
    if (what == null) return 0.5;
    var table = {
      cheese:0.35, milk:0.3, chili:0.55, glow:0.75,
      coin:0.45, key:0.85, bell:0.8, toy:0.6, clock:0.65,
      fan:0.7, fan2:0.7, gem:1, star:0.95, treasure:1
    };
    var k = String(what);
    return table[k] != null ? table[k] : 0.5;
  }

  /* =========================================================
     6. crash / explode —— 宽频噪声 + 低频下扫 + 长尾
     ========================================================= */
  function a_crash(o){
    var d = dataOf(o);
    const v = voice(o, 'sfx');
    var p = clamp(d.power != null ? d.power : 1, 0.3, 1.6);
    var k = 0.7 + Math.min(1, p) * 0.3;

    AU.duck(0.35, 0.25);

    /* 瞬态：金属/玻璃的宽频撞击 */
    nz(v, 0, 0.28, 1100, 320, 'bandpass', 0.8, amp(v, 0.048) * k, 0.003);
    nz(v, 0, 0.10, 3600, 2400, 'highpass', 0.7, amp(v, 0.0325) * k, 0.002);
    /* 低频：车身闷响，再降 6dB */
    tone(v, 0, 250, 100, 0.36, 'sawtooth', amp(v, 0.019) * k);
    tone(v, 0.01, 120, 80, 0.30, 'square', amp(v, 0.006) * k);
    /* 尾巴：碎屑与回响 */
    nz(v, 0.10, 0.50, 352, 192, 'lowpass', 0.6, amp(v, 0.005) * k, 0.03);
    /* 金属碎片：2.5–4kHz，保证不低于低频的 0.6 倍 */
    nz(v, 0, 0.22, 2500, 4000, 'bandpass', 1.6, amp(v, 0.014) * k, 0.003);
    tone(v, 0.01, 2800, 2600, 0.12, 'triangle', amp(v, 0.008) * k, 0.002);
    tone(v, 0.03, 3600, 3300, 0.09, 'triangle', amp(v, 0.006) * k, 0.002);
  }

  function a_explode(o){
    const v = voice(o, 'sfx');

    AU.duck(0.7, 0.5);

    /* 瞬态：炸开的宽频噪声 */
    nz(v, 0, 0.20, 3200, 1400, 'bandpass', 0.7, amp(v, 0.036), 0.002);
    nz(v, 0, 0.12, 5200, 3200, 'highpass', 0.6, amp(v, 0.042), 0.002);
    /* 2–6kHz 的碎裂层，+6dB */
    nz(v, 0.005, 0.35, 5000, 2600, 'bandpass', 1.1, amp(v, 0.030), 0.004);
    /* 低频：sub 再降 8dB、压到 0.30s */
    tone(v, 0, 150, 70, 0.30, 'sine', amp(v, 0.008), 0.006);
    tone(v, 0.01, 240, 96, 0.30, 'sawtooth', amp(v, 0.006), 0.008);
    nz(v, 0.01, 0.30, 992, 192, 'lowpass', 0.6, amp(v, 0.004), 0.01);
    /* 碎片：几粒随机金属/石头（提高 6dB） */
    for (var i = 0; i < 4; i++){
      nz(v, rnd(0.06, 0.36), rnd(0.015, 0.03), rnd(2600, 4400), 2200,
         'bandpass', 3, amp(v, 0.008), 0.002);
    }
    /* 长尾：更薄，避免整段 2s 被 0–150Hz 占满 */
    nz(v, 0.20, 0.55, 256, 144, 'lowpass', 0.5, amp(v, 0.002), 0.06);
    nz(v, 0, 0.18, 5600, 4200, 'highpass', 0.7, amp(v, 0.020), 0.002);
  }

  /* =========================================================
     7. hit —— car / cat / npc / owner / rat
     ========================================================= */
  function a_hit(o){
    var d = dataOf(o);
    const v = voice(o, 'sfx');
    var what = String(d.what || 'npc');
    var p = clamp(d.power != null ? d.power : 1, 0.3, 1.5);
    var k = 0.7 + Math.min(1, p) * 0.3;
    v.left = 0.28;                 // 高频点击需要预算，别被低频主体吃光

    /* 通用瞬态：撞上的一下硬点；4.2k 窄带让它在混音里站得住 */
    nz(v, 0, 0.040, 1800, 1200, 'highpass', 0.7, amp(v, 0.050) * k, 0.002);
    nz(v, 0, 0.045, 4200, 3400, 'bandpass', 1.6, amp(v, 0.080) * k, 0.001);
    /* 通用低频：闷响（240→96，减半） */
    tone(v, 0, 300, 96, 0.20, 'sine', amp(v, 0.019) * k);

    if (what === 'car'){
      nz(v, 0, 0.16, 2600, 1600, 'bandpass', 1.4, amp(v, 0.022) * k, 0.003);
      tone(v, 0.01, 280, 100, 0.38, 'sawtooth', amp(v, 0.012) * k);
      nz(v, 0.05, 0.30, 480, 240, 'lowpass', 0.6, amp(v, 0.0084) * k, 0.02);
    } else if (what === 'cat'){
      /* 尖啸：先上再砸下来 */
      tone(v, 0.01, 900, 1520, 0.09, 'sawtooth', amp(v, 0.022) * k, 0.004);
      tone(v, 0.10, 1500, 420, 0.13, 'square', amp(v, 0.016) * k, 0.004);
      nz(v, 0.01, 0.10, 4400, 3000, 'bandpass', 2, amp(v, 0.0113), 0.003);
      tone(v, 0.06, 260, 100, 0.15, 'sine', amp(v, 0.008) * k);
    } else if (what === 'owner'){
      /* 主人：更闷更长，像人整个倒下 */
      tone(v, 0, 240, 95, 0.50, 'sine', amp(v, 0.022) * k);
      nz(v, 0.01, 0.34, 512, 256, 'lowpass', 0.55, amp(v, 0.0182) * k, 0.02);
      tone(v, 0.08, 158, 86, 0.36, 'sawtooth', amp(v, 0.012) * k, 0.02);
      nz(v, 0.22, 0.30, 384, 208, 'lowpass', 0.5, amp(v, 0.0063), 0.03);
    } else if (what === 'rat'){
      /* 老鼠：短促、干净 */
      tone(v, 0, 240, 90, 0.09, 'square', amp(v, 0.020) * k);
      tone(v, 0.01, 1500, 880, 0.07, 'sawtooth', amp(v, 0.010), 0.003);
      nz(v, 0.02, 0.07, 900, 500, 'bandpass', 1.6, amp(v, 0.009), 0.003);
    } else {
      /* 路人：身体的钝响 + 短促“呃” */
      nz(v, 0.005, 0.16, 832, 416, 'lowpass', 0.6, amp(v, 0.0154) * k, 0.008);
      tone(v, 0.01, 248, 130, 0.18, 'triangle', amp(v, 0.012) * k, 0.01);
      nz(v, 0.06, 0.18, 544, 288, 'lowpass', 0.5, amp(v, 0.0056), 0.02);
    }
  }

  /* =========================================================
     8. slip —— 高频摩擦渐弱 + 低频扑倒
     ========================================================= */
  function a_slip(o){
    const v = voice(o, 'sfx');

    /* 经典喜剧滑哨：脚底一溜向上飙，紧接着失重下坠 */
    tone(v, 0, 440, 1160, 0.11, 'triangle', amp(v, 0.026), 0.005);
    tone(v, 0.10, 980, 230, 0.15, 'sine', amp(v, 0.020), 0.005);
    /* 瞬态与鞋底打滑摩擦 */
    nz(v, 0, 0.05, 3800, 2800, 'highpass', 0.7, amp(v, 0.015), 0.002);
    nz(v, 0.01, 0.28, 3000, 1150, 'bandpass', 0.9, amp(v, 0.024), 0.008);
    /* 结实摔地闷响 */
    tone(v, 0.11, 240, 82, 0.22, 'sine', amp(v, 0.032), 0.004);
    nz(v, 0.11, 0.16, 460, 220, 'lowpass', 0.6, amp(v, 0.016), 0.006);
  }

  /* =========================================================
     9. caught —— 下行小三度 + 闷响
     ========================================================= */
  function a_caught(o){
    const v = voice(o, 'sfx');

    /* 失败动机：G4 → E4（小三度） */
    tone(v, 0, 392, 380, 0.16, 'triangle', amp(v, 0.034), 0.01);
    tone(v, 0.13, 330, 300, 0.30, 'triangle', amp(v, 0.028), 0.012);
    tone(v, 0.14, 165, 150, 0.34, 'sine', amp(v, 0.011), 0.02);
    /* 低频：被抓那一下的闷响（240→90，减半） */
    tone(v, 0, 240, 90, 0.26, 'sine', amp(v, 0.021));
    nz(v, 0.01, 0.22, 384, 208, 'lowpass', 0.6, amp(v, 0.0126), 0.012);
  }

  /* =========================================================
     10. door / stairs / pipe
     ========================================================= */
  function a_door(o){
    const v = voice(o, 'sfx');
    var style = o && o.style;
    if (style === 'shutter_roll'){
      /* 金属卷帘门：高频滚轴哒哒 + 金属摩擦上升/落位 */
      tick(v, 0, 1800, amp(v, 0.018));
      nz(v, 0.01, 0.30, 920, 1720, 'bandpass', 1.8, amp(v, 0.026), 0.015);
      tone(v, 0.02, 290, 420, 0.22, 'sawtooth', amp(v, 0.010), 0.012);
      tone(v, 0.26, 150, 78, 0.09, 'triangle', amp(v, 0.020), 0.004);
      return;
    }
    if (style === 'industrial_steel' || style === 'apt_security'){
      /* 钢门/防盗门：厚重门锁弹开 + 金属闷响 */
      tick(v, 0, 2100, amp(v, 0.022));
      tone(v, 0.004, 340, 175, 0.06, 'triangle', amp(v, 0.022), 0.003);
      nz(v, 0.02, 0.19, 440, 820, 'bandpass', 1.4, amp(v, 0.020), 0.012);
      tone(v, 0.15, 138, 68, 0.11, 'sine', amp(v, 0.022), 0.005);
      return;
    }
    if (style === 'wood_home' || style === 'cafe_french' || style === 'hotel_brass'){
      /* 木门/法式门/酒店黄铜门：温润门锁咔嗒 + 木门推开风声 */
      tick(v, 0, 2900, amp(v, 0.018));
      tone(v, 0.005, 420, 260, 0.045, 'triangle', amp(v, 0.019), 0.003);
      nz(v, 0.02, 0.21, 520, 920, 'bandpass', 1.1, amp(v, 0.021), 0.015);
      tone(v, 0.14, 175, 92, 0.09, 'sine', amp(v, 0.017), 0.004);
      return;
    }
    if (style === 'qilou_lattice'){
      /* 木格栅推拉门：清脆木轨滑行声 + 轻停落位 */
      tick(v, 0, 2400, amp(v, 0.015));
      nz(v, 0.015, 0.24, 780, 1320, 'bandpass', 1.6, amp(v, 0.023), 0.015);
      tone(v, 0.01, 480, 390, 0.05, 'triangle', amp(v, 0.014), 0.003);
      tone(v, 0.20, 210, 125, 0.07, 'triangle', amp(v, 0.016), 0.003);
      return;
    }

    /* 默认玻璃自动滑门：门锁咔哒 + 柔和滑轨风声 + 轻停落位 */
    tick(v, 0, 2600, amp(v, 0.016));
    tone(v, 0.003, 520, 340, 0.038, 'triangle', amp(v, 0.018), 0.002);
    nz(v, 0.02, 0.22, 680, 1180, 'bandpass', 1.2, amp(v, 0.024), 0.018);
    tone(v, 0.14, 190, 96, 0.10, 'sine', amp(v, 0.018), 0.004);
    nz(v, 0.14, 0.07, 540, 280, 'lowpass', 0.7, amp(v, 0.012), 0.004);
  }

  function a_stairs(o){
    const v = voice(o, 'sfx');

    /* 一级脚步 + 楼梯井的回响（高频瞬态 + 抬高的木声） */
    tick(v, 0, 3600, amp(v, 0.012));
    nz(v, 0, 0.05, 760, 480, 'lowpass', 0.7, amp(v, 0.014), 0.003);
    tone(v, 0, 220, 120, 0.08, 'sine', amp(v, 0.016), 0.003);
    nz(v, 0.15, 0.06, 900, 700, 'lowpass', 0.6, amp(v, 0.005), 0.004);
    tone(v, 0.15, 190, 110, 0.09, 'sine', amp(v, 0.007), 0.004);
    nz(v, 0.31, 0.07, 700, 520, 'lowpass', 0.6, amp(v, 0.003), 0.006);
    tone(v, 0.31, 200, 120, 0.09, 'sine', amp(v, 0.002), 0.006);
    tone(v, 0.02, 160, 95, 0.20, 'sine', amp(v, 0.003), 0.01);
  }

  function a_pipe(o){
    const v = voice(o, 'sfx');

    /* 气流：带通噪声在管子里拐一下 */
    nz(v, 0, 0.42, 520, 900, 'bandpass', 2.2, amp(v, 0.024), 0.03);
    nz(v, 0.02, 0.28, 3200, 2600, 'highpass', 0.6, amp(v, 0.010), 0.04);
    /* 管壁的低频共鸣（上移、减薄） */
    tone(v, 0.02, 170, 140, 0.45, 'sine', amp(v, 0.009), 0.03);
    tone(v, 0.02, 198, 176, 0.30, 'triangle', amp(v, 0.006), 0.03);
    nz(v, 0.30, 0.22, 640, 420, 'lowpass', 0.6, amp(v, 0.004), 0.05);
  }

  /* =========================================================
     11. ui —— 极短（<60ms），走 ui bus，音量克制
     ========================================================= */
  function a_ui_click(o){
    if (!cooldown('ui_click', 35)) return;
    const v = voice(o, 'ui');
    tone(v, 0, 900, 880, 0.022, 'square', amp(v, 0.024), 0.001);
    tone(v, 0, 620, 480, 0.018, 'sine', amp(v, 0.006), 0.002);
    nz(v, 0, 0.012, 5200, 4600, 'highpass', 0.7, amp(v, 0.0113), 0.001);
  }

  function a_ui_hover(o){
    if (!cooldown('ui_hover', 55)) return;
    const v = voice(o, 'ui');
    tone(v, 0, 1240, 1420, 0.028, 'sine', amp(v, 0.013), 0.004);
    tone(v, 0, 560, 460, 0.018, 'sine', amp(v, 0.005), 0.002);
    nz(v, 0, 0.008, 4600, 4200, 'highpass', 0.7, amp(v, 0.005), 0.001);
  }

  function a_ui_confirm(o){
    const v = voice(o, 'ui');
    tone(v, 0, 660, 660, 0.038, 'triangle', amp(v, 0.022), 0.002);
    tone(v, 0.032, 990, 990, 0.045, 'triangle', amp(v, 0.020), 0.002);
    nz(v, 0, 0.010, 5200, 4600, 'highpass', 0.7, amp(v, 0.0063), 0.001);
  }

  function a_ui_back(o){
    const v = voice(o, 'ui');
    tone(v, 0, 620, 460, 0.045, 'triangle', amp(v, 0.022), 0.002);
    nz(v, 0, 0.010, 3600, 3000, 'highpass', 0.7, amp(v, 0.0063), 0.001);
  }

  /* =========================================================
     猫的一声嘶（被撞/被踩时的短促尖啸，单独可用）
     ========================================================= */
  function a_cat_hiss(o){
    const v = voice(o, 'sfx');
    nz(v, 0, 0.16, 3600, 5200, 'highpass', 0.8, amp(v, 0.0275), 0.01);
    tone(v, 0, 880, 1240, 0.12, 'sawtooth', amp(v, 0.016), 0.006);
    tone(v, 0.02, 1320, 640, 0.16, 'square', amp(v, 0.010), 0.006);
    tone(v, 0, 180, 85, 0.12, 'sine', amp(v, 0.007));
  }

  /* =========================================================
     12. 灾难层（天气/燃烧/爆炸/尖叫）
     ---------------------------------------------------------
     尖叫用“声带锯齿 + 三个共振峰”合成，不做方波电子音；
     爆炸固定三层：低频冲击 / 中频炸裂 / 碎片雨。
     ========================================================= */
  function formantScream(v, f0, dur, formants, breathFreq){
    if(!openVoice(S.budget))return;
    const a=AU.ctx,t=v.t;
    var o = a.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(Math.max(60, f0 * 0.82), t);
    o.frequency.linearRampToValueAtTime(Math.max(60, f0 * 1.34), t + dur * 0.18);
    o.frequency.exponentialRampToValueAtTime(Math.max(60, f0 * 0.68), t + dur);

    for (var i = 0; i < formants.length; i++){
      var bp = a.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = formants[i][0];
      bp.Q.value = formants[i][1];
      var g = a.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0003, amp(v, formants[i][2])), t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(bp).connect(g).connect(v.vg);
    }

    o.onended=()=>{S.budget.voices--;};
    o.start(t);o.stop(t+dur+.04);

    /* 换气声：尖叫不是纯振荡器 */
    nz(v, 0.015, Math.min(0.28, dur * 0.6), breathFreq, breathFreq * 1.5,
       'bandpass', 0.8, amp(v, 0.012), 0.02);
  }

  function a_scream(o){
    var d = dataOf(o);
    if (String(d.kind || 'human') === 'cat'){ a_cat_scream(o); return; }
    if (!cooldown('scream_h', 70)) return;
    const v = voice(o, 'sfx');
    v.left = 0.135;
    formantScream(v, rnd(190, 300), rnd(0.55, 0.80),
      [[700, 8, 0.045], [1180, 10, 0.032], [2600, 9, 0.018]], 1400);
    S.counts.scream++;
  }

  function a_cat_scream(o){
    if (!cooldown('scream_c', 70)) return;
    const v = voice(o, 'sfx');
    v.left = 0.15;
    formantScream(v, rnd(520, 720), 0.72,
      [[900, 9, 0.050], [1800, 11, 0.034], [3300, 8, 0.020]], 2600);
    /* 猫的喉音与嘶声，和人的尖叫拉开 */
    tone(v, 0.05, 130, 80, 0.30, 'sawtooth', amp(v, 0.018));
    nz(v, 0.02, 0.18, 2400, 3800, 'bandpass', 1.4, amp(v, 0.011), 0.012);
    S.counts.scream++;
  }

  /* 点燃：先是一口吸气，再“呼”地窜起来 */
  function a_ignite(o){
    const v = voice(o, 'sfx');
    v.left = 0.16;
    nz(v, 0, 0.16, 260, 720, 'bandpass', 0.9, amp(v, 0.045), 0.012);
    nz(v, 0.02, 0.34, 720, 2300, 'bandpass', 0.8, amp(v, 0.040), 0.018);
    nz(v, 0.05, 0.30, 2400, 700, 'highpass', 0.7, amp(v, 0.020), 0.02);
    tone(v, 0, 132, 74, 0.22, 'sine', amp(v, 0.028));
    for (var i = 0; i < 3; i++){
      nz(v, rnd(0.10, 0.32), 0.02, rnd(1800, 4200), 1800,
         'bandpass', 2.2, amp(v, 0.007), 0.002);
    }
    S.counts.ignite++;
  }

  /* 单次噼啪（持续火床在 updateFireBed 里；这个给 burn 事件用） */
  function a_burn(o){
    const v = voice(o, 'sfx');
    v.left = 0.075;
    var f = rnd(1800, 4300);
    nz(v, 0, 0.028, f, f * 0.55, 'bandpass', 2.4, amp(v, 0.030), 0.002);
    nz(v, 0.005, 0.12, 640, 260, 'lowpass', 0.6, amp(v, 0.012), 0.01);
    S.counts.burn++;
  }

  /* 爆炸三层：次低频冲击 / 中频炸裂 / 碎片雨，另加玻璃与殉爆尾 */
  function a_blast(o){
    const v = voice(o, 'sfx');
    var d = dataOf(o);
    var p = clamp(d.power != null ? d.power : 1, 0.4, 2.0);

    var ms = performance.now();
    if (ms - S.lastBlastAt < 600) S.blastBurst = Math.min(8, S.blastBurst + 1);
    else S.blastBurst = 0;
    S.lastBlastAt = ms;
    /* 五连爆时逐发收一点，主输出还有压缩 + 软限幅兜底 */
    v.left = 0.62 / (1 + S.blastBurst * 0.18);

    AU.duck(0.4, 0.55);

    /* 1. 次低频冲击 */
    tone(v, 0, 108, 46, 1.0, 'sine', amp(v, 0.050 * p), 0.004);
    nz(v, 0, 0.9, 430, 108, 'lowpass', 0.6, amp(v, 0.060 * p), 0.006);

    /* 2. 中频炸裂 */
    nz(v, 0, 0.22, 1700, 380, 'bandpass', 0.7, amp(v, 0.075 * p), 0.001);
    nz(v, 0, 0.12, 4400, 2500, 'highpass', 0.7, amp(v, 0.052 * p), 0.001);
    tone(v, 0.01, 250, 62, 0.32, 'sawtooth', amp(v, 0.028 * p), 0.004);

    /* 3. 碎片雨 */
    for (var i = 0; i < 8; i++){
      nz(v, rnd(0.10, 0.85), rnd(0.015, 0.05), rnd(2400, 6200), rnd(900, 2200),
         'bandpass', rnd(1.4, 4), amp(v, 0.007), 0.002);
    }
    for (var j = 0; j < 3; j++){
      tone(v, rnd(0.15, 0.70), rnd(900, 2400), rnd(500, 1200), 0.045,
           'triangle', amp(v, 0.0035), 0.002);
    }

    /* 玻璃：CX 若补发 glass 事件会再叠一层，这里只做爆炸自带的碎玻璃 */
    if (d.noGlass !== true){
      for (var k = 0; k < 4; k++){
        nz(v, rnd(0.03, 0.35), 0.018, rnd(4200, 7800), 3200,
           'highpass', 0.8, amp(v, 0.006), 0.002);
      }
    }

    /* 连环殉爆：二次/三次闷响（车爆炸后面还会再来一发 blast 事件） */
    if (p >= 1.1 && d.noChain !== true){
      for (var c = 0; c < 2; c++){
        var tt = 0.34 + c * 0.33;
        tone(v, tt, 86, 42, 0.66, 'sine', amp(v, 0.020 * (1 - c * 0.3)), 0.01);
        nz(v, tt, 0.55, 320, 92, 'lowpass', 0.6, amp(v, 0.030 * (1 - c * 0.3)), 0.02);
      }
    }
    S.counts.blast++;
  }

  /* 碎片雨独立事件 */
  function a_debris(o){
    const v = voice(o, 'sfx');
    var d = dataOf(o);
    var n = clamp(d.n || 12, 6, 18);
    v.left = 0.20;

    for (var i = 0; i < Math.min(12, n); i++){
      var f = rnd(2200, 6400);
      nz(v, rnd(0.01, 0.75), rnd(0.012, 0.04), f, f * rnd(0.4, 0.8),
         'bandpass', rnd(1.4, 4), amp(v, 0.0075), 0.002);
    }
    /* 大块落地 */
    nz(v, rnd(0.05, 0.30), 0.18, 380, 120, 'lowpass', 0.6, amp(v, 0.025), 0.006);
    tone(v, rnd(0.10, 0.50), 220, 70, 0.16, 'sine', amp(v, 0.014));

    if (String(d.kind || '') === 'glass' || Math.random() < 0.4){
      for (var g = 0; g < 4; g++){
        nz(v, rnd(0.05, 0.60), 0.015, rnd(5000, 8000), 4000,
           'highpass', 0.8, amp(v, 0.005), 0.002);
      }
    }
    S.counts.debris++;
  }

  function a_glass(o){
    const v = voice(o, 'sfx');
    v.left = 0.22;
    nz(v, 0, 0.05, 3200, 2200, 'highpass', 0.7, amp(v, 0.060), 0.001);
    nz(v, 0, 0.22, 6000, 3000, 'bandpass', 0.9, amp(v, 0.035), 0.004);
    for (var i = 0; i < 10; i++){
      nz(v, rnd(0.01, 0.40), rnd(0.010, 0.03), rnd(4200, 8600), 3000,
         'highpass', 0.7, amp(v, 0.0065), 0.002);
    }
    S.counts.glass++;
  }

  function a_wood_break(o){
    const v = voice(o, 'sfx');
    v.left = 0.18;
    nz(v, 0, 0.04, 2600, 1600, 'highpass', 0.7, amp(v, 0.045), 0.001);
    nz(v, 0, 0.18, 900, 320, 'bandpass', 0.8, amp(v, 0.045), 0.004);
    tone(v, 0, 180, 68, 0.16, 'sine', amp(v, 0.030));
    for (var i = 0; i < 4; i++){
      nz(v, rnd(0.04, 0.20), 0.02, rnd(1600, 3600), 1200,
         'bandpass', 2, amp(v, 0.006), 0.002);
    }
  }

  function a_metal_hit(o){
    const v = voice(o, 'sfx');
    var p = clamp(dataOf(o).power || 1, 0.5, 1.6);
    v.left = 0.20;
    tone(v, 0, 320, 300, 0.50, 'triangle', amp(v, 0.028 * p), 0.002);
    tone(v, 0, 547, 530, 0.42, 'triangle', amp(v, 0.020 * p), 0.002);
    tone(v, 0, 891, 860, 0.30, 'sine', amp(v, 0.014 * p), 0.002);
    nz(v, 0, 0.10, 2600, 1500, 'bandpass', 0.8, amp(v, 0.030), 0.002);
    nz(v, 0.02, 0.40, 4000, 2800, 'highpass', 0.6, amp(v, 0.012), 0.01);
  }

  /* 连环爆炸：三发错开，用于脚本/车辆殉爆的显式调用 */
  function a_chain(o){
    var base = (o && o.t != null) ? o.t : AU.now();
    /* 两发就够“连环”；三发会在注册表全量回放时把振荡器峰值顶到 60 以上 */
    for (var i = 0; i < 2; i++){
      a_blast({
        t: base + i * 0.32, a: o && o.a, out: o && o.out,
        gain: o && o.gain, rate: o && o.rate,
        data: { power: 1.0 - i * 0.18, noGlass: i > 0, noChain: true }
      });
    }
    S.counts.chain++;
  }

  /* 雨/雪把火浇灭：白汽“嗤”的一声 */
  function a_steam(o){
    const v = voice(o, 'sfx');
    v.left = 0.10;
    nz(v, 0, 0.50, 4200, 3000, 'highpass', 0.7, amp(v, 0.040), 0.02);
    nz(v, 0.02, 0.30, 320, 140, 'lowpass', 0.6, amp(v, 0.018), 0.02);
    tone(v, 0.03, 220, 92, 0.18, 'sine', amp(v, 0.010));
    S.counts.steam++;
  }

  function a_tank_fire(o){
    const v = voice(o);
    /* 120mm 主炮发射：超低频重锤 + 炮口爆裂瞬态 + 炮闩金属余震 */
    tone(v, 0, 128, 28, 0.34, 'sine', amp(v, 0.068), 0.004);
    tone(v, 0.01, 74, 22, 0.48, 'triangle', amp(v, 0.032), 0.008);
    nz(v, 0, 0.14, 1450, 260, 'bandpass', 0.7, amp(v, 0.036), 0.003);
    nz(v, 0.02, 0.56, 360, 75, 'lowpass', 0.6, amp(v, 0.024), 0.01);
    tone(v, 0.16, 480, 290, 0.11, 'square', amp(v, 0.008), 0.003);
  }

  /* =========================================================
     注册表：名字 -> 实现（全部 a_ 开头）
     ========================================================= */
  var ONESHOTS = {
    a_poop: a_poop,
    a_splat: a_splat,
    a_combo: a_combo,
    a_eat: a_eat,
    a_search: a_search,
    a_clank: a_clank,
    a_pickup: a_pickup,
    a_crash: a_crash,
    a_explode: a_explode,
    a_tank_fire: a_tank_fire,
    a_hit: a_hit,
    a_slip: a_slip,
    a_caught: a_caught,
    a_door: a_door,
    a_stairs: a_stairs,
    a_pipe: a_pipe,
    a_ui_click: a_ui_click,
    a_ui_hover: a_ui_hover,
    a_ui_confirm: a_ui_confirm,
    a_ui_back: a_ui_back,
    a_cat_hiss: a_cat_hiss,

    /* 灾难层 */
    a_ignite: a_ignite,
    a_burn: a_burn,
    a_blast: a_blast,
    a_debris: a_debris,
    a_glass: a_glass,
    a_wood_break: a_wood_break,
    a_metal_hit: a_metal_hit,
    a_chain: a_chain,
    a_steam: a_steam,
    a_scream: a_scream,
    a_cat_scream: a_cat_scream
  };

  var NAMES = Object.keys(ONESHOTS);

  /* =========================================================
     事件订阅：只转成 AU.sfx（引擎负责 pan/距离/音量/±6% 音高）
     ========================================================= */
  var EVT_SFX = {
    poop: 'a_poop',
    combo: 'a_combo',
    eat: 'a_eat',
    search: 'a_search',
    pickup: 'a_pickup',
    crash: 'a_crash',
    explode: 'a_explode',
    tankFire: 'a_tank_fire',
    hit: 'a_hit',
    slip: 'a_slip',
    caught: 'a_caught',
    door: 'a_door',
    stairs: 'a_stairs',
    pipe: 'a_pipe'
  };

  function onEvent(name){
    return function(d){
      d = d || {};
      var opts = { x: d.x, y: d.y, data: d, gain: 1 };
      if (name === 'combo' || name === 'pickup') opts.delay = gridDelay(2);
      AU.sfx(EVT_SFX[name], opts);
    };
  }

  function onUI(d){
    d = d || {};
    var n = d.name;
    var name = n === 'hover' ? 'a_ui_hover'
             : n === 'confirm' ? 'a_ui_confirm'
             : n === 'back' ? 'a_ui_back' : 'a_ui_click';
    AU.sfx(name, { bus:'ui', data:d, gain:1 });
  }

  /* ---------- 灾难事件：CX 发什么就接什么 ---------- */
  var DIS_EVT = {
    ignite: 'a_ignite',
    burn: 'a_burn',
    blast: 'a_blast',
    debris: 'a_debris',
    glass: 'a_glass',
    steam: 'a_steam',
    chain: 'a_chain'
  };

  function onDisaster(name){
    return function(d){
      d = d || {};
      var opts = { x: d.x, y: d.y, data: d, gain: 1 };
      if (name === 'blast') opts.hold = 1.5;
      else if (name === 'debris') opts.hold = 1.1;
      else if (name === 'chain') opts.hold = 1.9;
      else if (name === 'steam') opts.hold = 0.9;
      AU.sfx(DIS_EVT[name], opts);
    };
  }

  function onScreamEvent(d){
    d = d || {};
    var kind = String(d.kind || 'human');
    var name = (kind === 'cat') ? 'a_cat_scream' : 'a_scream';
    AU.sfx(name, { x: d.x, y: d.y, data: d, gain: 1, hold: 1.0 });
  }
  function bind(){
    for(const name in EVT_SFX)AU.on(name,onEvent(name));
    for(const name in DIS_EVT)AU.on(name,onDisaster(name));
    AU.on('scream',onScreamEvent);
    AU.on('ui',onUI);
  }
  function init(a){
    buildFireBed(a);
    bind();
  }
  function update(dt){
    /* 只做参数平滑与火床调参，不建常驻节点 */
    var k = Math.min(1, (dt || 0.016) * 2.5);
    S.energy += (0 - S.energy) * k;
    if (S.energy < 0.0005) S.energy = 0;

    updateFireBed(dt);
    var now = performance.now();
    if (now - S.lastBlastAt > 1200) S.blastBurst = 0;
  }

  function stats(){
    return {
      fireLevel: +S.fire.g.gain.value.toFixed(4),
      firePops: S.counts.firePop,
      screams: S.counts.scream,
      ignite: S.counts.ignite,
      burn: S.counts.burn,
      blast: S.counts.blast,
      debris: S.counts.debris,
      glass: S.counts.glass,
      steam: S.counts.steam,
      chain: S.counts.chain,
      blastBurst: S.blastBurst
    };
  }

  var bank = {
    id: 'actions',
    init: init,
    update: update,
    stats: stats,
    oneshots: ONESHOTS,
    names: NAMES,
    peak: PEAK
  };
  AU.bank(bank);
})();
