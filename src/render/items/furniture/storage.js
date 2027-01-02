// 旧城和楼层共用同一组屏幕与指示灯实例。熄屏只收起本机的两个实例，
// 留下后面的深色玻璃。关机期间的受损形变仍会更新 held 里的姿态。
const TvDisplay=(()=>{
  const geometry=new THREE.BoxGeometry(1,1,1);
  geometry.__keep=true;
  function part(name,material){
    material.__keep=true;
    return {name,geometry,material,boxes:[],castShadow:false,receiveShadow:false};
  }
  const screen=part('tvScreen',SURFACE3.television());
  const led=part('tvPower',new THREE.MeshBasicMaterial({color:0x59e0c0,toneMapped:false}));
  function sync(o){
    const on=Televisions.on(o);
    for(const f of o.fragments||[]){
      if(f.geometry!==geometry)continue;
      const dst=placedBuffer(f);
      if(!on&&!f.held){
        f.held=dst.slice();
        dst.fill(0);
      }else if(on&&f.held){
        dst.set(f.held);
        f.held=null;
      }else continue;
      f.attr.needsUpdate=true;
    }
  }
  return {screen,led,geometry,sync};
})();

function storageModels({C, FURN, PI, book, emitter, roundProfile, shadowAlong, tabletopPlant}){
  /* =========================================================
     客厅 / 杂物 / 阁楼
     ========================================================= */
  FURN.tv = function(K){
    const L=Math.min(K.L-.16,1.8),D=Math.min(K.S-.13,.46);
    shadowAlong(K,L*1.17,D*1.56);
    for(const s of [-1,1])for(const u of [-1,1])
      K.lbox(.057,.057,.085,C.woodD,s*(L/2-.086),u*(D/2-.068),.0425);
    K.lbox(L-.027,D-.025,.282,0x503423,0,0,.223);
    K.lbox(L,D,.041,C.wood,0,0,.3845);
    for(let i=-1;i<=1;i++){
      if(i===0){
        // 中间的影音设备略缩进两扇柜门，留出散热缝和面板调节轮。
        const width=L/3-.025;
        K.lbox(width,.01,.246,0x2f241e,0,D/2-.005,.224);
        K.lbox(width,.026,.017,C.wood,0,D/2+.004,.203);
        K.lbox(width*.86,.017,.067,C.black,0,D/2+.004,.25,{fin:'metal'});
        K.lbox(width*.29,.005,.022,0x344c58,0,D/2+.014,.25,{fin:'gloss'});
        const u=width*.333,v=D/2+.017;
        K.cyl(.021,.015,C.metal,K.alongX?u:v,.25,K.alongX?v:u,
          {rx:K.alongX?PI/2:0,rz:K.alongX?0:PI/2,fin:'metal'});
        continue;
      }
      K.lbox(L/3-.022,.022,.252,0x8c6146,i*L/3,D/2-.002,.224,{fin:'wood'});
      const front=i*L/3;
      K.lbox(L/3-.061,.011,.207,0x522f24,front,D/2+.012,.224,{fin:'wood'});
      for(let j=-6;j<=6;j++){
        K.lbox((L/3-.076)/18,.016,.195,j%2?0xb4703c:0xa05835,
          front+j*(L/3-.082)/13,D/2+.024,.224,{fin:'wood'});
      }
      K.lbox(.173,.026,.019,0xdca549,front,D/2+.042,.269,{fin:'metal'});
    }
    // 屏幕按 16∶9 留出边框，底座、颈部、后壳和面板共用一条中心线。
    const sw=Math.min(L*.82,1.225),sh=sw*9/16,off=-.058,y=.505+sh/2;
    K.lbox(.394,.216,.019,C.black,0,off,.415,{fin:'gloss'});
    K.lbox(.106,.065,.164,C.metalD,0,off-.029,.505,{fin:'metal'});
    K.lbox(sw*.61,.07,sh*.56,C.black,0,off-.046,y-.052);
    K.lbox(sw+.032,.039,sh+.049,0x1a1e24,0,off,y-.006,{fin:'metal'});
    K.lbox(sw,.006,sh,0x101820,0,off+.022,y,{fin:'gloss'});
    if(!K.b.solid){
      K.lmodel(TvDisplay.screen,0,y,off+.026,sw-.004,sh-.004,.002);
      K.lmodel(TvDisplay.led,sw/2-.019,.487,off+.021,.008,.006,.004);
    }
    emitter(K,K.alongX?0:off+.045,y,K.alongX?off+.045:0,0x7cbcff,.55,3.6);
    K.lbox(.044,.003,.005,0xb3b2a8,0,off+.021,.487,{fin:'metal'});
  };

  FURN.bookshelf = function(K){
    const L=K.L-.12,D=Math.min(K.S-.1,.36);
    const style=K.b._cur?K.seed%3:0;
    K.lmodel(ReadingRoomModels.shelf(L,D,style,K.alongX?1:-1),0,0,0);
    shadowAlong(K,L+.065,D+.094);
  };

  FURN.sideboard = function(K,front=1){
    const L=K.L-.14,D=Math.min(K.S-.12,.50),top=.865;
    const wood={fin:'wood'},metal={fin:'metal'};
    // 底座、柜体、压边与台面共用相接的标高。茶水柜中部留给罐子。
    shadowAlong(K,L+.08,D+.16);
    K.lbox(L-.08,D-.076,.089,C.woodD,0,0,.0445,wood);
    K.lbox(L,D,.705,0x603827,0,0,.4415,wood);
    K.lbox(L+.016,D+.014,.024,C.woodD,0,0,.805,wood);
    K.lbox(L+.045,D+.046,.048,0xb47645,0,0,top-.024,wood);
    K.lbox(L+.012,D+.019,.032,C.woodL,0,0,.101,wood);
    const bays=Math.max(2,Math.round(L/.615)),pitch=(L-.062)/bays;
    for(let i=0;i<bays;i++){
      const u=pitch*(i-(bays-1)/2);
      K.lbox(pitch-.012,.029,.641,0x975937,u,front*(D/2+.009),.454,wood);
      K.lbox(pitch-.091,.014,.554,0x673621,u,front*(D/2+.024),.454,wood);
      K.lbox(pitch-.111,.017,.532,0x86492e,u,front*(D/2+.034),.454,wood);
      for(const sign of [-1,1])
        K.lbox(.018,.046,.022,0x98703c,u+sign*.064,front*(D/2+.062),.651,metal);
      K.lbox(.162,.021,.022,0xe1ae62,u,front*(D/2+.087),.651,metal);
    }
    if(L<.68||D<.29)return;
    const t=-L*.305;
    tabletopPlant(K,K.alongX?t:0,top,K.alongX?0:t);
    // 二楼梯口右侧放煤油灯，书放在中间。书的原点在下封面。
    const at=K.o.floor===1&&K.o.kind==='sideboard'?0:L*.275;
    book(K,at,.018,top,.304,.218,.047,0x315665,-.09);
    book(K,at-.023,.008,top+.047,.248,.187,.035,0x984531,.127);
  };

  FURN.boxes=function(K){
    const nx=Math.max(1,Math.round(K.w/.87)),nz=Math.max(1,Math.round(K.h/.93));
    const w=Math.min(.632,(K.w-.084)/nx*.884),d=Math.min(.472,(K.h-.113)/nz*.835);
    shadowAlong(K,K.L,K.S);
    function carton(x,y,z,h,color,a){
      const c=Math.cos(a),s=Math.sin(a);
      function part(W,H,D,t,u,v,C){
        K.box(W,H,D,C,x+c*t+s*v,y+u,z-s*t+c*v,{ry:a});
      }
      part(w,h,d,0,h/2,0,color);
      part(.057,.004,d+.002,0,h+.001,0,0xc1aa81);
      for(const sign of [-1,1]){
        part(.057,.095,.003,0,h-.048,sign*(d/2+.001),0xc1aa81);
      }
      part(.002,.003,d-.004,0,h+.004,0,0x786242);
      part(.143,.085,.002,w*.23,h*.524,d/2+.001,0xd9ceaf);
      for(let i=0;i<6;i++)part(.004+((i*7)%3)*.003,.034,.001,w*.23+(i-2.5)*.012,h*.526,d/2+.0025,0x453933);
    }
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const x=(i-(nx-1)*.5)*w*1.183,z=(j-(nz-1)*.5)*d*1.296;
      const n=i+j===0?2:i===1&&j===1?3:1;
      let y=0;
      for(let k=0;k<n;k++){
        const h=.29+.12*K.r();
        carton(x,y,z,h,[0xad8457,0x856345,0xb29672][(k+i+j)%3],(K.r()-.5)*.215);
        y+=h+.004;
      }
    }
  };

  FURN.atticShelf = function(K){
    const w = K.w - 0.10, d = Math.min(K.h - 0.08, 0.30), H = 1.55;
    K.box(w, H, 0.04, C.woodD, 0, H / 2, -K.h / 2 + .04);
    for (const y of [0.42, 0.92, 1.42]){
      K.box(w, 0.05, d, C.wood, 0, y, -K.h / 2 + .04 + d / 2);
      // Sketchbooks, pigment tins and paper files grouped by shelf.
      const colors=[0x245859,0xa64937,0xcd985a,0x435974,0x9a754c],z=-K.h/2+.04+d/2;
      const n=Math.max(1,Math.floor(w/.59)),span=(w-.09)/n;
      for(let i=0;i<n;i++){
        const x=(i+.5-n/2)*span,kind=(i+Math.round(2*y))%3;
        if(kind===0){
          K.box(span*.85,.198,.252,0xaa7450,x,y+.124,z);
          K.box(span*.89,.038,.267,0x74432e,x,y+.236,z);
          K.box(.117,.049,.007,C.cream,x,y+.132,z+.128);
        }else if(kind===1){
          for(let j=-1;j<=1;j++){
            const h=.132+j*.018,t=x+j*.153;
            K.cyl(.063,h,colors[(i+j+2)%5],t,y+.025+h/2,z,{seg:12});
            K.cyl(.065,.022,C.gold,t,y+.036+h,z,{seg:12,fin:'metal'});
            K.box(.071,.045,.012,C.cream,t,y+.097,z+.059);
          }
        }else{
          for(let j=0;j<5;j++){
            const h=.206+.026*((i+j*5)%4),t=x+(j-2)*.073;
            K.box(.068,h,.204,colors[(i+j)%5],t,y+.025+h/2,z);
            K.box(.052,.012,.006,C.cream,t,y+.072,z+.103);
          }
        }
      }
    }
    for (const s of [-1, 1]){
      K.box(0.05, H, d, C.woodD, s * (w / 2 - .03), H / 2, -K.h / 2 + .04 + d / 2);
    }
  };

  FURN.atticChest = FURN.trunk = function(K){
    const w=Math.min(1.01,K.w-.16),d=Math.min(.558,K.h-.14),H=.54;
    /* 箱体做成开口的壳，盖子单独绕后沿翻；不然掀开还是一块木头 */
    K.box(w, 0.06, d, C.wood, 0, 0.03, 0);
    K.box(w, H - 0.06, 0.05, C.wood, 0, H / 2, -d / 2 + 0.025);
    K.box(w, H - 0.06, 0.05, C.wood, 0, H / 2,  d / 2 - 0.025);
    K.box(0.05, H - 0.06, d, C.wood, -w / 2 + 0.025, H / 2, 0);
    K.box(0.05, H - 0.06, d, C.wood,  w / 2 - 0.025, H / 2, 0);
    /* 内壁深色 + 旧布料 */
    K.box(w - 0.10, 0.03, d - 0.10, C.woodD, 0, 0.075, 0);
    K.ico(0.14, C.clothR, -w * 0.18, 0.12, 0.02, { sy: .45, low: true });
    /* 铁包角 */
    for (const s of [-1, 1]){
      K.box(0.05, H + 0.01, d + 0.01, C.metalD, s * (w / 2 - .06), H / 2, 0, { fin: 'metal' });
    }
    /* 锁扣留在箱体正面 */
    K.box(0.08, 0.08, 0.03, C.metalD, 0, H * 0.65, d / 2 + 0.03, { fin: 'metal' });
  };

  // 桶身参与合批，活动盖子由铰链单独驱动。
  FURN.bin = function(K){
    const r=.191;
    K.shadow(.573,.573);
    roundProfile(K,[[0,.15],[.032,.155],[.041,.149],[.494,.18],[.515,r],[.535,r],
      [.535,r-.012],[.493,.168],[.186,.141]],C.metal,'metal');
    K.cyl(.151,.009,C.black,0,.283,0);
    K.cyl(.154,.024,C.black,0,.014,0);
    K.box(.115,.018,.081,C.metalD,0,.027,.181,{fin:'metal'});
  };
}
