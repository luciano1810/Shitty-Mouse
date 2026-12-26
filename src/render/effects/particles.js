// 一个绘制批次只登记一次。所有点材质使用同一帧的时间、镜头和缓冲高度。
function particleKit(frame){
  const systems=[];
  const _dummy = new THREE.Object3D();
  const _col = new THREE.Color();
  /* =========================================================
     颜色工具：CSS 字符串 → THREE.Color，带缓存
     ========================================================= */
  const colorCache = {};
  function col3(c, fallback){
    const isNum = (typeof c === 'number' && isFinite(c));
    const key = isNum ? ('#' + c.toString(16))
      : ((c === undefined || c === null) ? ('#' + (fallback || 0xffffff).toString(16)) : String(c));
    if (colorCache[key]) return colorCache[key];
    const col = new THREE.Color(isNum ? c : key);
    colorCache[key] = col;
    return col;
  }

  /* =========================================================
     贴图
     ========================================================= */
  function canvas2(w, h){
    const c = inkCanvas(Math.max(1, Math.ceil(w)),Math.max(1, Math.ceil(h)));
    return c;
  }

  /* 烟：边缘不规则一点，普通混合下比圆形更像烟 */
  let _smokeTex = null;
  function smokeTexture(){
    if (_smokeTex) return _smokeTex;
    const c = canvas2(96, 96), g = c.getContext('2d');
    const gr = g.createRadialGradient(48, 48, 3, 48, 48, 46);
    gr.addColorStop(0, 'rgba(255,255,255,.9)');
    gr.addColorStop(.45, 'rgba(255,255,255,.42)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 16; i++){
      const a = Math.random() * Math.PI * 2, r = Math.random() * 30;
      const x = 48 + Math.cos(a) * r, y = 48 + Math.sin(a) * r;
      const rr = 8 + Math.random() * 22;
      const g2 = g.createRadialGradient(x, y, 0, x, y, rr);
      g2.addColorStop(0, 'rgba(255,255,255,.16)');
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = g2;
      g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    }
    _smokeTex = new THREE.CanvasTexture(c);
    _smokeTex.encoding = THREE.sRGBEncoding;
    return _smokeTex;
  }

  /* =========================================================
     软粒子系统（自定义 shader：逐点颜色 / 透明度 / 世界尺寸）
     ========================================================= */
  const PARTICLE_VS = [
    'attribute vec3 aColor;',
    'attribute float aAlpha;',
    'attribute float aSize;',
    'uniform float uScale;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vColor = aColor;',
    '  vAlpha = aAlpha;',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  gl_PointSize = clamp(aSize * uScale / max(0.35, -mv.z), 1.0, 196.0);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  const PARTICLE_FS = [
    'uniform sampler2D uMap;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vec4 tex = texture2D(uMap, gl_PointCoord);',
    '  float a = tex.a * vAlpha;',
    '  if (a < 0.01) discard;',
    '  gl_FragColor = vec4(vColor, a);',
    '  #include <encodings_fragment>',
    '}'
  ].join('\n');

  // 烟团按像素卷动，不复用一个固定形状。脉动相位与粒子颜色、尺寸解耦。
  const SMOKE_FS = PARTICLE_FS.replace('uniform sampler2D uMap;', 'uniform sampler2D uMap; uniform float uTime;')
    .replace('vec4 tex = texture2D(uMap, gl_PointCoord);', `
      vec2 p=gl_PointCoord-.5;
      float k=uTime*.9+vColor.r*5.2+vAlpha*2.;
      float a0=.68*sin(k+dot(p,p)*9.);
      p=mat2(cos(a0),-sin(a0),sin(a0),cos(a0))*p;
      p+=.019*vec2(sin(26.*p.y+k),cos(19.*p.x-k));
      vec4 tex=texture2D(uMap,p+.5);
      float billow=texture2D(uMap,fract(p*1.68+vec2(.5,.5+uTime*.16))).a;
      tex.a*=.79+.51*billow;
    `);
  function makePoints(max, blending, map, order){
    const pos = new Float32Array(max * 3);
    const col = new Float32Array(max * 3);
    const alp = new Float32Array(max);
    const siz = new Float32Array(max);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor',   new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha',   new THREE.BufferAttribute(alp, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize',    new THREE.BufferAttribute(siz, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap:   { value: map },
        uScale: { value: 700 }, uTime: { value: 0 }
      },
      vertexShader: PARTICLE_VS,
      fragmentShader: map===_smokeTex ? SMOKE_FS : PARTICLE_FS,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: blending
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = order || 4;
    frame.scene.add(points);

    const sys = {
      points, geo, mat, max,
      pos, col, alp, siz,
      count: 0,
      begin(){ this.count = 0; },
      push(x, y, z, r, g, b, a, s){
        if (this.count >= this.max || a <= 0.004 || s <= 0) return;
        const i = this.count++;
        const i3 = i * 3;
        this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
        this.col[i3] = r; this.col[i3 + 1] = g; this.col[i3 + 2] = b;
        this.alp[i] = a; this.siz[i] = s;
      },
      end(){
        this.geo.setDrawRange(0, this.count);
        this.geo.attributes.position.needsUpdate = true;
        this.geo.attributes.aColor.needsUpdate = true;
        this.geo.attributes.aAlpha.needsUpdate = true;
        this.geo.attributes.aSize.needsUpdate = true;
        this.points.visible = this.count > 0;
      }
    };
    systems.push(sys);
    return sys;
  }
  /* InstancedMesh 的 instanceColor 要配 USE_COLOR：几何上必须有 color 属性，
     否则默认值会把它乘成 0（整块变黑）。这里补一条全白顶点色。 */
  function ensureWhiteColors(geo){
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    arr.fill(1);
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  }
  const FONT_STACK = '-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';

  function project(){
    const pixels=(R3.renderer?.height??innerHeight)/ScreenProjection.height(frame.camera);
    for(const sys of systems){
      sys.mat.uniforms.uScale.value=pixels;
      sys.mat.uniforms.uTime.value=frame.time;
    }
  }
  function reset(){
    for(const sys of systems){
      sys.count=0;
      sys.points.visible=false;
      sys.geo.setDrawRange(0,0);
    }
  }
  // 只交换已失效的槽位。调用方先在出生点绘制，再按各自的阻力和弹性推进。
  function particlePool(cap,record){
    return {
      items:Array.from({length:cap},record),n:0,peak:0,cap,dropped:0,
      take(){
        if(this.n>=cap){this.dropped++;return null;}
        const p=this.items[this.n++];
        if(this.n>this.peak)this.peak=this.n;
        return p;
      },
      age(i,dt){
        const p=this.items[i];
        p.life-=dt;
        if(p.life>0)return p;
        this.items[i]=this.items[--this.n];
        this.items[this.n]=p;
        return null;
      }
    };
  }
  function integrate(p,dt,verticalDrag=false){
    p.vy-=p.grav*dt;
    if(p.drag>0){
      const k=1/(1+p.drag*dt);
      p.vx*=k;p.vz*=k;
      if(verticalDrag)p.vy*=k;
    }
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
  }
  function counts({n,peak,cap,dropped}){
    return {n,peak,cap,dropped};
  }
  return {_dummy,_col,col3,canvas2,smokeTexture,makePoints,ensureWhiteColors,FONT_STACK,project,reset,counts,particlePool,integrate};
}
