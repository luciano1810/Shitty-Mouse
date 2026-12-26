// 文本和粒子的初始状态。沿用每次爆发消费随机数的顺序，绘制不回写模拟。
function addText(x,y,txt,color,size){
  const label={ x, y, txt, color:color||'#f0e4cc', size:size||13, life:0.9, max:0.9 };
  G.texts.push(label);
  return label;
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
