const cvs = document.getElementById('c');
const ctx = cvs.getContext('2d');
const el = id => document.getElementById(id);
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
/* 屏幕大字：世界坐标 → 屏幕坐标 */
function popText(worldX, worldY, txt, color, size){
  const sx = (worldX - cam.x)*cam.zoom;
  const sy = (worldY - cam.y)*cam.zoom;
  G.pops.push({ sx:clamp(sx, 60, VW-60), sy:clamp(sy, 90, VH-90),
                txt, color, size: size||34, life:0.78, max:0.78 });
}
