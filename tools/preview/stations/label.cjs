// The wayfinding atlas and the offline viewer draw identical destination signs.
module.exports=function label(ctx,s,w,h,plaque=false){
    ctx.save();ctx.scale(w/1024,h/128);
    const bg=s.id==='bay'?'#193e38':s.id==='cape'?'#143a4b':'#192f36';
    ctx.fillStyle=bg;ctx.fillRect(0,0,1024,128);ctx.textAlign='center';ctx.textBaseline='middle';
    if(plaque){
      ctx.fillStyle='#103f39';ctx.fillRect(0,0,1024,128);
      ctx.fillStyle='#efc075';
      for(const x of [43,762])for(const y of [55,70])ctx.fillRect(x,y,219,3);
      ctx.font='bold 91px "Songti SC","PingFang SC",serif';
      [...s.name].forEach((v,i)=>ctx.fillText(v,512+(i-1)*149,63));
      ctx.restore();
      return;
    }
    ctx.fillStyle='#fffae9';ctx.font='bold 76px "PingFang SC",sans-serif';
    [...s.name].forEach((v,i)=>ctx.fillText(v,532+(i-(s.name.length-1)/2)*99,63));
    s.lines.forEach(({code,color},i)=>{
      const x=22+i*89;
      ctx.fillStyle=color;ctx.fillRect(x,30,82,68);
      ctx.font='bold 36px sans-serif';ctx.fillStyle='#112831';ctx.fillText(code,x+41,66);
    });
    ctx.fillStyle='#adbfbb';ctx.fillRect(870,29,2,70);
    ctx.font='bold 58px sans-serif';ctx.fillStyle='#f4f3e6';ctx.fillText(s.track?(s.lines.some(l=>l.y<0)?'↑ ↓':'↑'):'↓',941,65);
    if(s.id==='old'){
      ctx.fillStyle='#123d3c';ctx.fillRect(0,0,1024,128);
      ctx.fillStyle='#fff1cc';ctx.font='bold 78px "PingFang SC",sans-serif';
      [...s.name].forEach((v,i)=>ctx.fillText(v,397+i*115,47));
      ctx.font='500 24px sans-serif';ctx.fillText('H A I J I A O',512,104);
      ctx.fillStyle=s.lines[0].color;ctx.beginPath();ctx.arc(83,64,42,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#fffdf0';ctx.font='bold 54px sans-serif';ctx.fillText('R',83,67);
      ctx.font='500 32px sans-serif';ctx.fillText('01',160,66);
      ctx.font='bold 48px sans-serif';ctx.fillText('↓',935,62);
      ctx.fillStyle='#c8aa72';
      for(const y of [56,65,74])for(const x of [214,707])ctx.fillRect(x,y,103,2);
    }
    ctx.restore();
};
