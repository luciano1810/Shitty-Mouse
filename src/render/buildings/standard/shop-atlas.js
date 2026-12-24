function facadeLettering(){
  const {hashStr} = CityMath;
  const {cssHex, shade, warmWhite} = ColorHex;
  const {rngFor} = FacadeSeed;
  function makeSignAtlases(buildings){
    const SIZE = 2048;
    const HW = 512, HH = 64, HCOLS = 4, HROWS = 24;      /* 96 个横招牌槽 */
    const VY = 1536, VW = 96, VH = 512, VCOLS = 21;      /* 下方 512px 留给竖招 */
    const atlases = [];
    function newAtlas(){
      const canvas = inkCanvas(SIZE,SIZE);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, SIZE, SIZE);
      const a = { canvas, ctx, hUsed: 0, vUsed: 0, index: atlases.length, tex: null };
      atlases.push(a);
      return a;
    }
    let atlas = newAtlas();
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Helvetica Neue",Arial,sans-serif';

    function uvOf(a, x, y, w, h){
      const padX = 2 / SIZE, padY = 2 / SIZE;
      return {
        atlasIndex: a.index,
        u0: x / SIZE + padX,
        u1: (x + w) / SIZE - padX,
        v0: 1 - (y + h) / SIZE + padY,
        v1: 1 - y / SIZE - padY
      };
    }

    function drawHorizontal(b, a, slot){
      const col = slot % HCOLS, row = (slot / HCOLS) | 0;
      const x = col * HW, y = row * HH;
      const text = String(b.signText || b.name || b.id).slice(0, 26);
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
        fs = Math.max(19, Math.floor(fs * maxW / tw));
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
      const col = slot % HCOLS, row = (slot / HCOLS) | 0;
      const x = col * HW, y = row * HH;
      const ctx = a.ctx;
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
      ctx.fillText(text,x+width/2,y+HH/2+1,width-26);
      ctx.restore();
      b.signSlot=uvOf(a,x,y,width,HH);
    }

    function drawVertical(b, a){
      const col = a.vUsed++;
      const x = col * VW, y = VY;
      const ctx = a.ctx;
      const chars = Array.from(String(b.signText || b.name || b.id)).slice(0, 4);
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
      ctx.font = '700 58px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = cssHex(color);
      ctx.shadowBlur = 16;
      const n = chars.length || 1;
      const lh = Math.min(78, (VH - 90) / n);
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

    for (const b of buildings){
      const isRes = b.kind === 'house' || b.kind === 'apartment' || b.cat === 'residential';
      if (!atlas || atlas.hUsed >= HCOLS * HROWS) atlas = newAtlas();
      if (isRes) drawNumber(b, atlas, atlas.hUsed++);
      else {
        drawHorizontal(b, atlas, atlas.hUsed++);
        if (b.wantVSign && atlas.vUsed < VCOLS) drawVertical(b, atlas);
      }
    }
    for (const a of atlases){
      const tex = new THREE.CanvasTexture(a.canvas);
      tex.encoding = THREE.sRGBEncoding;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      tex._releaseCanvas = true;
      a.tex = tex;
    }
    return atlases;
  }

  /* 屋顶广告灯箱图集：色块 + 汉字，双面灯箱共用一张材质。 */
  function makeBillboardAtlases(buildings){
    const SIZE = 2048, CW = 512, CH = 256, COLS = 4, ROWS = 8;
    const atlases = [];
    function newAtlas(){
      const canvas = inkCanvas(SIZE,SIZE);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, SIZE, SIZE);
      const a = { canvas, ctx, used: 0, index: atlases.length, tex: null };
      atlases.push(a);
      return a;
    }
    let atlas = newAtlas();
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Helvetica Neue",Arial,sans-serif';
    const TAGLINES = ['城市之夜', '新店开业', '24H 不打烊', '悦享生活', '限时特惠', '欢迎光临', '潮流前线', '夜游指南'];
    const HOT = [0xff5f8a, 0xffb347, 0x59e0c0, 0x6fd6ff, 0xff6a3a, 0xb58cff];

    for (const b of buildings){
      if (!b.wantBillboard) continue;
      if (atlas.used >= COLS * ROWS) atlas = newAtlas();
      const slot = atlas.used++;
      const col = slot % COLS, row = (slot / COLS) | 0;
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
      const title = String(b.name || '城市广告').slice(0, 10);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(255,230,190,.75)';
      ctx.shadowBlur = 24;
      let fs = 52;
      ctx.font = '800 ' + fs + 'px ' + FONT;
      let tw = ctx.measureText(title).width;
      if (tw > CW - 60){ fs = Math.max(26, Math.floor(fs * (CW - 60) / tw)); ctx.font = '800 ' + fs + 'px ' + FONT; }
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

      const padX = 2 / SIZE, padY = 2 / SIZE;
      b.billSlot = {
        atlasIndex: atlas.index,
        u0: x / SIZE + padX,
        u1: (x + CW) / SIZE - padX,
        v0: 1 - (y + CH) / SIZE + padY,
        v1: 1 - y / SIZE - padY
      };
    }
    for (const a of atlases){
      const tex = new THREE.CanvasTexture(a.canvas);
      tex.encoding = THREE.sRGBEncoding;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      tex._releaseCanvas = true;
      a.tex = tex;
    }
    return atlases;
  }
  return {makeBillboardAtlases, makeSignAtlases};
}
