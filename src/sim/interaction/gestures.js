const Gestures = (() => {
  'use strict';
  /* =========================================================
     演出表
     ---------------------------------------------------------
     t / id：进入该时间点播放哪个姿态；dur 是该段持续时长。
     impact：命中帧（调用 commit）。< 0 表示只演动作、不改模拟。
     ========================================================= */
  const SHOW = {
    source: {
      dur: 0.42, impact: 0.28,
      phases: [
        { t: 0.00, id: 'reach',    dur: 0.08 },   // 两爪扒门
        { t: 0.08, id: 'rummage',  dur: 0.20 },   // 探身进去翻找
        { t: 0.28, id: 'pull',     dur: 0.14 }    // 翻出收手，门回弹
      ]
    },
    item: {
      dur: 0.24, impact: 0.12,
      phases: [
        { t: 0.00, id: 'pickup', dur: 0.12 },     // 低头叼
        { t: 0.12, id: 'taunt',  dur: 0.12 }      // 抬头，道具上浮
      ]
    },
    npc: {
      dur: 0.38, impact: 0.20,
      phases: [{ t: 0.00, id: 'leap', dur: 0.38 }] // 蹲 → 抛物线 → 落地缓冲
    },
    stairs: {
      dur: 0.38, impact: 0.18,
      phases: [{ t: 0.00, id: 'climb', dur: 0.38 }]
    },
    pipe: {
      dur: 0.38, impact: 0.28,
      phases: [{ t: 0.00, id: 'squeeze', dur: 0.38 }]
    },
    hole: {
      dur: 0.32, impact: -1,
      phases: [{ t: 0.00, id: 'duck', dur: 0.32 }]
    },
    eat: {
      dur: 0.52, impact: -1,
      phases: [{ t: 0.00, id: 'nibble', dur: 0.52 }]
    },
    poop: {
      dur: 0.32, impact: 0.10,
      phases: [{ t: 0.00, id: 'strain', dur: 0.32 }]
    },
    dash: {
      dur: 0.32, impact: 0.08,
      phases: [
        { t: 0.00, id: 'run',  dur: 0.08 },       // 起跑压低
        { t: 0.08, id: 'dash', dur: 0.24 }        // 尾巴拉直 + 落地缓冲
      ]
    }
  };

  /* 会挡住 E 的交互：看得见“正在做事”的这段时间不接受重复触发。
     吃/钻洞/拉屎/冲刺是表现叠加，不挡操作。 */
  const BLOCKING = {
    source: 1, item: 1, npc: 1, stairs: 1, pipe: 1
  };
  const FEED_NAME = {
    source: 'flip', item: 'pickup', npc: 'pounce', stairs: 'land', pipe: 'flip'
  };

  return {SHOW, BLOCKING, FEED_NAME};
})();
