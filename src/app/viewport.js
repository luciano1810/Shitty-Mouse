let VW = 0, VH = 0, DPR = 1;
const cam = { x:0, y:0, zoom:1 };
/* =========================================================
   视口 / 相机
   ========================================================= */
function resize(){
  DPR = Math.min(2, window.devicePixelRatio || 1);
  const r = cvs.getBoundingClientRect();
  VW = r.width || window.innerWidth;
  VH = r.height || window.innerHeight;
  cvs.width = Math.round(VW*DPR);
  cvs.height = Math.round(VH*DPR);
  ctx.setTransform(DPR,0,0,DPR,0,0);

  // 世界比一屏大得多：相机跟着老鼠走。
  // zoom 下限保证一个房间看得清，上限避免在小屏上糊成一片。
  /* zoom 决定"视野有多大"和"东西看起来多大"。
     0.9 的时候一屏能看到 20x14 格，但家具只有 36px 宽，
     老鼠在屏幕上也显得慢。提到 1.15：一屏 15x11 格，
     刚好一栋房子的大小，家具 46px，动作幅度看起来才够。 */
  cam.zoom = clamp(Math.max(VW/COLS/TILE, VH/ROWS/TILE) * 2.2, 1.05, 1.7);
  clampCam();
}
window.addEventListener('resize', () => { resize(); });

function clampCam(){
  const vw = VW/cam.zoom, vh = VH/cam.zoom;
  cam.x = (vw >= W) ? (W-vw)*0.5 : clamp(cam.x, 0, W-vw);
  cam.y = (vh >= H) ? (H-vh)*0.5 : clamp(cam.y, 0, H-vh);
}
