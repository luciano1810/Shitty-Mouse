function facadeLettering(){
  const {hashStr} = CityMath;
  const {cssHex, shade, warmWhite} = ColorHex;
  const {rngFor} = FacadeSeed;
  const SIZE=1024;
  const FONT='"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Helvetica Neue",Arial,sans-serif';
  function page(atlases){
    const canvas=inkCanvas(SIZE,SIZE),ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,SIZE,SIZE);
    const a={canvas,ctx,index:atlases.length,tex:null};
    atlases.push(a);
    return a;
  }
  function complete(atlases){
    for(const a of atlases){
      const tex=a.tex=new THREE.CanvasTexture(a.canvas);
      tex.encoding=THREE.sRGBEncoding;
      tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
      tex.minFilter=THREE.LinearMipmapLinearFilter;
      tex.magFilter=THREE.LinearFilter;
      tex.anisotropy=4;
      tex.needsUpdate=true;
      tex._releaseCanvas=true;
      // The texture owns the finished page until the first native upload.
      a.ctx=a.canvas=null;
    }
    return atlases;
  }
  function uvOf(a,x,y,w,h){
    return {atlasIndex:a.index,u0:(x+2)/SIZE,u1:(x+w-2)/SIZE,
      v0:1-(y+h-2)/SIZE,v1:1-(y+2)/SIZE};
  }
  function makeSignAtlases(buildings){
    const HW=512,HH=64,HCOLS=SIZE/HW;
    const VW=96,VH=512,VCOLS=Math.floor(SIZE/VW);
    const atlases=[];
    function drawHorizontal(b, a, slot){
      const col = slot % HCOLS, row = (slot / HCOLS) | 0;
      const x = col * HW, y = row * HH;
      const text = String(b.signText || b.name || b.id);
      const color = b.signColor;
      const ctx = a.ctx;
      ctx.save();
      /* 深色灯箱底 + 地区色描边 */
      ctx.fillStyle = 'rgba(7,9,13,.92)';
      ctx.fillRect(x + 3, y + 3, HW - 6, HH - 6);
      ctx.fillStyle = 'rgba(245,236,218,.05)';
      ctx.fillRect(x + 8, y + 8, HW - 16, HH - 16);
      ctx.strokeStyle = cssHex(color);
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 6.5, y + 6.5, HW - 13, HH - 13);
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = cssHex(color);
      ctx.fillRect(x + 14, y + 13, 5, HH - 26);
      /* 顶部细灯带 */
      ctx.globalAlpha = 0.7;
      ctx.fillRect(x + 14, y + 8, HW - 28, 1.6);
      ctx.globalAlpha = 1;

      let fs = 36;
      ctx.font = '700 ' + fs + 'px ' + FONT;
      let tw = ctx.measureText(text).width;
      const maxW = HW - 64;
      if (tw > maxW){
        fs = Math.max(1, Math.floor(fs * maxW / tw));
        ctx.font = '700 ' + fs + 'px ' + FONT;
        tw = ctx.measureText(text).width;
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = cssHex(color);
      ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(255,250,238,.98)';
      ctx.fillText(text, x + HW / 2 + 6, y + HH / 2 + 1);
      ctx.shadowBlur = 0;
      ctx.fillStyle = cssHex(warmWhite(color, 0.22));
      ctx.globalAlpha = 0.92;
      ctx.fillText(text, x + HW / 2 + 6, y + HH / 2);
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = cssHex(color);
      ctx.fillRect(x + HW - 96, y + HH - 13, 62, 2);
      ctx.restore();
      b.signSlot = uvOf(a, x, y, HW, HH);
    }

    function drawNumber(b, a, slot){
      const x=slot%4*256,y=Math.floor(slot/4)*HH;
      const ctx=a.ctx;
      const text=b.raw.address||b.name;
      const width=224;
      ctx.save();
      ctx.fillStyle='#184947';
      ctx.fillRect(x,y,width,HH);
      ctx.strokeStyle='#f5eed4';
      ctx.lineWidth=2;
      ctx.strokeRect(x+6,y+6,width-12,HH-12);
      ctx.font='700 34px '+FONT;
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillStyle='#fff7de';
      const tw=ctx.measureText(text).width;
      if(tw>width-26)ctx.font='700 '+Math.floor(34*(width-26)/tw)+'px '+FONT;
      ctx.fillText(text,x+width/2,y+HH/2+1);
      ctx.restore();
      b.signSlot=uvOf(a,x,y,width,HH);
    }

    function drawVertical(b,a,col){
      const x=col*VW,y=SIZE-VH;
      const ctx = a.ctx;
      const chars = Array.from(String(b.signText || b.name || b.id).replace(/\s+/g,''));
      const color = b.signColor;
      ctx.save();
      ctx.fillStyle = 'rgba(8,10,14,.94)';
      ctx.fillRect(x + 1, y + 1, VW - 2, VH - 2);
      ctx.strokeStyle = cssHex(color);
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 4.5, y + 4.5, VW - 9, VH - 9);
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = cssHex(color);
      ctx.fillRect(x + 6, y + 12, VW - 12, VH - 24);
      ctx.globalAlpha = 1;
      const n=chars.length||1;
      const lh=Math.min(78,(VH-64)/n);
      ctx.font = '700 '+Math.min(58,Math.floor(lh*.84))+'px '+FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = cssHex(color);
      ctx.shadowBlur = 16;
      const y0 = y + VH / 2 - (n - 1) * lh / 2;
      for (let i = 0; i < n; i++){
        ctx.fillStyle = 'rgba(255,250,238,.98)';
        ctx.fillText(chars[i], x + VW / 2, y0 + i * lh);
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = cssHex(warmWhite(color, 0.3));
      for (let i = 0; i < n; i++){
        ctx.fillText(chars[i], x + VW / 2, y0 + i * lh);
      }
      ctx.restore();
      b.vsignSlot = uvOf(a, x, y, VW, VH);
    }

    // 竖招和横招共用同一栋楼的绘制批次，先配对再排版。住宅门牌只需
    // 半格。不再为整页住宅保留空的竖招区域，也不会因竖槽用尽漏掉标牌。
    const blades=[],shops=[],plates=[];
    for(const b of buildings){
      const res=b.kind==='house'||b.kind==='apartment'||b.cat==='residential';
      (res?plates:b.wantVSign?blades:shops).push(b);
    }
    let v=0,h=0,n=0;
    while(v<blades.length||h<shops.length||n<plates.length){
      const a=page(atlases),vertical=Math.min(VCOLS,blades.length-v);
      const slots=HCOLS*(SIZE-(vertical?VH:0))/HH;
      let used=0;
      for(let i=0;i<vertical;i++){
        const b=blades[v++];
        drawHorizontal(b,a,used++);
        drawVertical(b,a,i);
      }
      while(used<slots&&h<shops.length)drawHorizontal(shops[h++],a,used++);
      for(let i=used*2;i<slots*2&&n<plates.length;i++)drawNumber(plates[n++],a,i);
    }
    return complete(atlases);
  }

  /* 屋顶灯箱保持 512 × 256 原画。单次上传最多一张 1024 方图。 */
  function makeBillboardAtlases(buildings){
    const CW=512,CH=256,COLS=SIZE/CW,ROWS=SIZE/CH;
    const atlases=[];
    let atlas,slot=0;
    const TAGLINES = ['城市之夜', '新店开业', '24H 不打烊', '悦享生活', '限时特惠', '欢迎光临', '潮流前线', '夜游指南'];
    const HOT = [0xff5f8a, 0xffb347, 0x59e0c0, 0x6fd6ff, 0xff6a3a, 0xb58cff];

    for (const b of buildings){
      if (!b.wantBillboard) continue;
      if(!atlas||slot===COLS*ROWS){atlas=page(atlases);slot=0;}
      const col=slot%COLS,row=Math.floor(slot/COLS);
      slot++;
      const x = col * CW, y = row * CH;
      const ctx = atlas.ctx;
      const hot = HOT[(hashStr(b.id + ':bbh') >>> 0) % HOT.length];
      const accent = b.signColor || hot;
      const rnd = rngFor((b.seed ^ 0xB00B1E) >>> 0);
      ctx.save();
      /* 底色 + 大色块构成 */
      const bg = ctx.createLinearGradient(x, y, x + CW, y + CH);
      bg.addColorStop(0, cssHex(shade(b.style.base, 0.45)));
      bg.addColorStop(1, cssHex(shade(b.style.accent, 0.42)));
      ctx.fillStyle = bg; ctx.fillRect(x, y, CW, CH);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = cssHex(hot);
      ctx.beginPath();
      ctx.moveTo(x, y + CH * (0.55 + rnd() * 0.2));
      ctx.lineTo(x + CW * 0.46, y);
      ctx.lineTo(x + CW * 0.72, y);
      ctx.lineTo(x, y + CH);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = cssHex(accent);
      ctx.fillRect(x + CW * 0.68, y + CH * 0.12, CW * 0.24, CH * 0.12);
      ctx.globalAlpha = 1;
      /* 边框与灯带 */
      ctx.strokeStyle = cssHex(warmWhite(accent, 0.3));
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 5, y + 5, CW - 10, CH - 10);
      ctx.strokeStyle = 'rgba(255,250,235,.6)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 11, y + 11, CW - 22, CH - 22);
      /* 主文案 */
      const title = String(b.name || '城市广告');
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(255,230,190,.75)';
      ctx.shadowBlur = 24;
      let fs = 52;
      ctx.font = '800 ' + fs + 'px ' + FONT;
      let tw = ctx.measureText(title).width;
      if (tw > CW - 60){ fs = Math.max(1, Math.floor(fs * (CW - 60) / tw)); ctx.font = '800 ' + fs + 'px ' + FONT; }
      ctx.fillStyle = '#fff7e8';
      ctx.fillText(title, x + 30, y + CH * 0.42);
      ctx.shadowBlur = 0;
      /* 副文案 */
      ctx.font = '700 20px ' + FONT;
      ctx.fillStyle = 'rgba(255,247,232,.9)';
      const tag = TAGLINES[(hashStr(b.id + ':tag') >>> 0) % TAGLINES.length];
      ctx.fillText(tag, x + 32, y + CH * 0.68);
      ctx.font = '600 13px ' + FONT;
      ctx.fillStyle = cssHex(warmWhite(accent, 0.4));
      ctx.fillText('NIGHT · BAY CITY', x + 32, y + CH * 0.84);
      /* 右下角品牌圆点 */
      ctx.fillStyle = cssHex(hot);
      ctx.beginPath(); ctx.arc(x + CW - 38, y + CH - 34, 14, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.font = '800 16px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('★', x + CW - 38, y + CH - 33);
      ctx.restore();

      b.billSlot=uvOf(atlas,x,y,CW,CH);
    }
    return complete(atlases);
  }
  return {makeBillboardAtlases, makeSignAtlases};
}
