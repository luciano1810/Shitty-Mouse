// 沿用人群低语的采样范围、拖尾与边界。无须创建二维画布或移动场景相机。
const CrowdArea=(()=>{
  let left=0,top=0,zoom=1,VW=0,VH=0;
  function bound(){
    const w=VW/zoom,h=VH/zoom;
    left=w>=W?(W-w)*.5:clamp(left,0,W-w);
    top=h>=H?(H-h)*.5:clamp(top,0,H-h);
  }
  function resize(w,h){
    VW=w;VH=h;
    zoom=clamp(Math.max(w/W,h/H)*2.2,1.05,1.7);
    bound();
  }
  function reset(){
    left=rat.x-VW/zoom*.5;
    top=rat.y-VH/zoom*.5;
    bound();
  }
  function followPlayer(dt){
    const sx = (rat.x - left) * zoom;
    const sy = (rat.y - top) * zoom;
    const mx = VW * 0.18, myTop = VH * 0.14, myBot = VH * 0.12;

    let tx = left, ty = top;
    const cx = VW * 0.5, cy = VH * 0.58;
    if (sx > cx + mx)      tx = left + (sx - (cx + mx)) / zoom;
    else if (sx < cx - mx) tx = left - ((cx - mx) - sx) / zoom;
    if (sy > cy + myBot)   ty = top + (sy - (cy + myBot)) / zoom;
    else if (sy < cy - myTop) ty = top - ((cy - myTop) - sy) / zoom;

    const follow = 2600 * dt;
    const dx = tx - left, dy = ty - top;
    const d = Math.hypot(dx, dy);
    if (d <= follow || d < 0.5){
      left = tx; top = ty;
    } else {
      left += dx/d*follow;
      top += dy/d*follow;
    }
    bound();

  }
  function count(){
    const right=left+VW/zoom+60,bottom=top+VH/zoom+60;
    let n=0;
    for(const p of G.npcs){
      if(p.dead||p.floor!=null&&p.floor!==G.floor)continue;
      if(p.x>=left-60&&p.y>=top-60&&p.x<=right&&p.y<=bottom)n++;
    }
    return n;
  }
  return {resize,reset,followPlayer,count};
})();
