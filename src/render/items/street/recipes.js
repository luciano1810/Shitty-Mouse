function streetModels(kit,CONTACT3,registerOverhang){
  const {C, PI} = kit;
  /* =========================================================
     街道道具
     ========================================================= */
  const STREET = {};
  STREET.tree = function(K){
    K.shadow(1.25, 1.25);
    K.lmodel(KerbModels.model('planeTree'),0,0,0);
    streetTreeCrown(K.b,C);
  };

  STREET.hedge = function(K){
    K.shadow(K.w - 0.12, K.h - 0.12);
    const w = K.w - 0.06, d = K.h - 0.06;
    /* 低矮的绿篱底座 + 一团团相互重叠的叶球，远看不是一只绿色方箱 */
    K.box(w, 0.34, d, C.greenD, 0, 0.17, 0);
    const n = Math.max(4, Math.round(K.L / 0.26));
    const cols = [C.green, C.greenL, C.leaf, C.greenD];
    for (let i = 0; i < n; i++){
      const t = -K.L / 2 + (i + 0.5) * (K.L / n);
      for (const s of [-1, 1]){
        const r = 0.27 + K.r() * 0.14;
        const off=s*(K.S-.064)*.237;
        const y = 0.46 + K.r() * 0.18;
        K.b.add(leafyCrown(i%2?2:1),cols[(i+(s>0?1:0))%cols.length],'rough',
          K.alongX?t:off,y,K.alongX?off:t,0,t,0,r,r*.85,r);
      }
    }
    /* 顶部一排更亮的叶尖 */
    for (let i = 0; i < Math.max(3, n - 1); i++){
      const t = -K.L / 2 + (i + .5) * K.L / Math.max(3, n - 1);
      K.ico(0.18, i % 2 ? C.greenL : C.leaf,
        K.alongX ? t : (K.r() - .5) * d * .2, 0.80 + K.r() * .10,
        K.alongX ? (K.r() - .5) * d * .2 : t, { sy: .75, low: true });
    }
  };

  STREET.planter=function(K){
    const w=Math.min(K.w-.128,2.18),d=Math.min(K.h-.128,2.18);
    K.shadow(w*1.24,d*1.24);
    K.box(w-.116,.075,d-.116,C.concreteD,0,.0375,0);
    K.box(w,.395,d,C.concreteL,0,.267,0);
    K.box(w-.116,.033,d-.116,C.dirt,0,.481,0);
    for(const s of [-1,1]){
      K.box(w+.016,.076,.078,0xb6afa5,0,.49,s*(d/2-.031));
      K.box(.078,.076,d-.139,0xb6afa5,s*(w/2-.031),.49,0);
    }
    const n=Math.max(3,Math.round((w*d)/.208));
    for(let i=0;i<n;i++){
      const x=(K.r()-.5)*(w-.364),z=(K.r()-.5)*(d-.354),r=.153+K.r()*.112;
      K.b.add(leafyCrown(i%3),i%2?C.greenL:C.leaf,'rough',x,.55+r*.18,z,.15,i*.47,0,r,r*.92,r);
      if(i%2===1)for(let j=0;j<4;j++){
        const a=j*2.4;
        K.ico(.044,j%2?0xc88362:0xd4ae64,x+.08*Math.cos(a),.55+r*.955,z+.08*Math.sin(a),{sy:.66,low:true});
      }
    }
  };

  STREET.bench = function(K){
    K.shadow(K.w - 0.10, K.h - 0.10);
    K.lmodel(KerbModels.model('esplanade'),0,0,0,Math.min(K.L-.14,2.16)/2);
  };

  STREET.fence = function(K){
    const L = K.L - 0.06, H = 1.12;
    /* 立柱 */
    const n = Math.max(2, Math.round(L / 0.52));
    for (let i = 0; i < n; i++){
      const t = -L / 2 + (i + .5) * L / n;
      K.lbox(0.10, 0.10, H, C.woodD, t, 0, H / 2);
      K.lbox(0.13, 0.13, 0.06, C.wood, t, 0, H + 0.03);
    }
    /* 两根横杆 + 竖板条 */
    K.lbox(L, 0.06, 0.10, C.wood, 0, 0, H * 0.78);
    K.lbox(L, 0.06, 0.10, C.wood, 0, 0, H * 0.30);
    const sn = Math.max(3, Math.round(L / 0.20));
    for (let i = 0; i < sn; i++){
      const t = -L / 2 + (i + .5) * L / sn;
      K.lbox(0.11, 0.045, H - 0.10, i % 3 ? C.wood : C.woodL, t, 0, H / 2 - 0.02);
    }
    /* 门页铰链 */
    K.lbox(0.05, 0.05, 0.16, C.metalD, -L / 2 + .12, 0, H * 0.55, { fin: 'metal' });
  };

  STREET.trash = function(K){
    K.shadow(0.55, 0.55);
    K.lmodel(KerbModels.model('litterBin'),0,0,0);
    /* 桶口露出来的垃圾袋：盖子掀开后能看见 */
    K.ico(0.20, C.black, 0.03, 0.72, 0.02, { sy: .40, low: true });
    K.box(0.10, 0.05, 0.14, C.cream, -0.10, 0.74, 0.06, { ry: 0.4 });
    /* 静态版本（预览 / 单件模型）保留盖子，构图完整 */
    if (K.o._hinged) return;
    K.cyl(0.30, 0.06, C.metalD, 0, 0.76, 0, { seg: 10 });
    /* 盖子前缘的一道暗暖色细线：只有盖子有，桶身没有 */
    K.glint(0.16, 0.012, 0.006, 0, 0.775, 0.303);
  };

  STREET.lamp = function(K){
    const H = 4.2;
    K.cyl(0.17, 0.22, C.metalD, 0, 0.11, 0, { seg: 8 });
    K.cyl(0.062, H - 0.26, C.metalD, 0, 0.24 + (H - 0.26) / 2, 0, { seg: 8 });
    /* 灯臂 + 灯头 */
    K.box(0.46, 0.06, 0.06, C.metalD, 0.23, H - 0.08, 0);
    K.box(0.20, 0.16, 0.24, C.metalD, 0.44, H - 0.18, 0);
    if (K.o._flicker){
      /* 选中的 2~3 盏：灯泡、辉光、地面光池交给独立的闪烁层，
         烘焙里只留一个暗灯罩，闪烁幅度才看得出来 */
      K.ico(0.15, C.metalD, 0.44, H - 0.30, 0, { fin: 'gloss', sy: 1.1 });
    } else {
      K.ico(0.15, C.warm, 0.44, H - 0.30, 0, { fin: 'emit', sy: 1.1 });
      K.glow(0.44, H - 0.30, 0, C.warm);
      K.pool(0.30, 0, 3.6, 0xffa850);
    }
    K.box(0.30, 0.04, 0.30, C.metalD, 0.44, H - 0.10, 0);
  };
  STREET.hydrant = function(K){
    K.shadow(0.45, 0.45);
    K.lmodel(KerbModels.model('standpipe'),0,0,0);
  };

  STREET.rock = function(K){
    K.shadow(0.7, 0.7);
    const b=K.b,o=b._cur||b.collider;
    K.b.add(FORM3.crown(1),C.concrete,'rough',0,.176,0,0,.27,0,.417,.238,.352);
    CONTACT3.record(o,b.ox,b.oz,.722,0,.01,.399,0,true);
    CONTACT3.record(o,b.ox+.201,b.oz-.163,.39,0,.026,.29,0,true);
    K.ico(0.22, C.concreteD, 0.22, 0.16, -0.15, { sy: .6, low: true });
    K.ico(0.14, C.concreteL, -0.20, 0.13, 0.14, { sy: .55, low: true });
  };

  STREET.pond = function(K){
    const w = K.w - 0.20, d = K.h - 0.20;
    /* 石沿 */
    K.box(w, 0.14, 0.14, C.concreteD, 0, 0.07, -d / 2);
    K.box(w, 0.14, 0.14, C.concreteD, 0, 0.07, d / 2);
    K.box(0.14, 0.14, d, C.concreteD, -w / 2, 0.07, 0);
    K.box(0.14, 0.14, d, C.concreteD, w / 2, 0.07, 0);
    K.box(w - 0.24, 0.05, d - 0.24, C.water, 0, 0.05, 0);
    K.box(w - 0.50, 0.02, d - 0.50, C.waterL, 0, 0.075, 0);
    /* 睡莲 */
    for (let i = 0; i < 3; i++){
      K.cyl(0.16, 0.015, C.green, (K.r() - .5) * (w - .7), 0.085, (K.r() - .5) * (d - .7), { seg: 8 });
    }
  };

  STREET.fountain = function(K){
    const b=K.b,owner=b._cur||b.collider,R=K.S/2-.08,inner=R-.34;
    const lip=.455,water=.40,bowl=1.03,cup=.445,foot=.405;
    const stone=0xdecdb1,slate=0x485868,brass=0xd59d54,teal=0x236674;
    const turn=(color,profile,fin='stone',sides=48)=>{
      const path=profile.map(([r,y])=>new THREE.Vector2(r,y));
      K.form(new THREE.LatheGeometry(path,sides),color,0,0,0,fin);
    };
    // 沿池壁从下往上收分。压顶内折到水下，石块的拼缝跨过外倒角。
    turn(slate,[[R-.03,0],[R-.03,.07],[R-.055,.095],[R-.085,.12],[R-.085,.31],[R-.045,.34]]);
    turn(stone,[[R-.073,.302],[R-.026,.338],[R,.363],[R,lip-.028],
      [R-.028,lip],[inner+.024,lip],[inner,lip-.023],[inner,water-.04]]);
    const seam=new THREE.LatheGeometry([[R+.002,.364],[R+.002,lip-.027],[R-.027,lip+.002],
      [inner+.023,lip+.002],[inner-.002,lip-.023]].map(p=>new THREE.Vector2(...p)),1,0,.008);
    const tiles=[0x287886,0x359599,0x245f70,0x5eaba4];
    const tile=FORM3.bevel(2*(R-.085)*Math.tan(PI/48)-.007,.154,.023,.005);
    for(let i=0;i<48;i++){
      const a=i*PI/24;
      if(i%3===0)K.form(seam,0x847c70,0,0,0,'stone',a);
      K.form(tile,tiles[(i+(i>>2))%4],(R-.084)*Math.sin(a),.21,(R-.084)*Math.cos(a),'ceramic',a);
    }
    for(const h of [.11,.298])
      turn(brass,[[R-.084,h-.013],[R-.064,h-.008],[R-.064,h+.008],[R-.084,h+.013]],'metal');

    // 上盘下方是内收的石柱，黄铜腰线与池壁呼应。
    turn(stone,[[foot,water-.03],[foot,.475],[.372,.509],[.322,.524],[.288,.563],
      [.211,.69],[.214,.745],[.257,.805],[.358,.855],[cup-.022,.914],
      [cup,.955],[cup,bowl-.016],[cup-.018,bowl],[cup-.072,bowl],[cup-.089,bowl-.054]],'stone',32);
    turn(teal,[[.304,.53],[.31,.552],[.282,.596],[.255,.631]],'ceramic',32);
    turn(brass,[[.229,.747],[.244,.762],[.246,.795],[.27,.813]],'metal',32);
    turn(brass,[[cup-.012,.927],[cup+.006,.948],[cup+.006,.971],[cup,.978]],'metal',32);
    turn(brass,[[.116,bowl-.028],[.11,bowl+.008],[.072,bowl+.036],[.032,bowl+.036]],'metal',24);
    // 池面 UV 以落点半径为单位。负区间与 surface.txt 对应，避开正值的受损标记。
    const reach=inner-.18;
    const disc=(r,y,color,impact)=>{
      const geo=new THREE.CircleGeometry(r,48).rotateX(-PI/2);
      const {position,uv}=geo.attributes;
      for(let j=0;j<uv.count;j++)uv.setXY(j,position.getX(j)/impact,position.getZ(j)/impact-8);
      K.form(geo,color,0,y,0,'gloss');
    };
    disc(inner+.002,water,0x238c9b,reach);
    disc(cup-.072,bowl-.015,0x42b8c5,.29);
    const stream=(geo,phase)=>{
      const uv=geo.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getY(j),-12-phase);
      return geo;
    };
    // 水滴共用透明批次。每滴的顶点使用相同起跳相位和方向。
    const bead=new THREE.IcosahedronGeometry(1,0);
    for(let i=0;i<6;i++){
      const a=PI*i/3,c=Math.cos(a),s=Math.sin(a),path=[],radii=[];
      for(let j=0;j<=10;j++){
        const t=j/10,r=cup-.078+(reach-cup+.078)*t;
        path.push(new THREE.Vector3(r*c,bowl-.014+(water-bowl)*t*t+.43*t*(1-t),r*s));
        radii.push(.033-.017*t);
      }
      K.form(stream(FORM3.tube(path,radii,8),i/6),0x56cce9,0,0,0,'glass');
      for(let k=0;k<6;k++){
        const phase=(i*.217+k*.618)%1,scale=.006+.005*phase;
        const uv=bead.attributes.uv;
        for(let j=0;j<uv.count;j++)uv.setXY(j,a+k*2.4,-14-phase);
        b.add(bead,0xd4fbff,'glass',reach*c,water,reach*s,0,0,0,scale,scale*1.46,scale);
      }
    }

    // 圆池底和切向拼接的石沿分开承重。高差小于最矮角色的迈步高度。
    const solid=(r,low,high)=>CONTACT3.record(owner,b.ox,b.oz,2*r,0,low,high,0,true);
    solid(R,0,water);
    const half=PI/24,mid=(R+inner)*.5*Math.cos(half);
    for(let i=0;i<24;i++){
      const a=(2*i+1)*half;
      CONTACT3.record(owner,b.ox+mid*Math.cos(a),b.oz+mid*Math.sin(a),
        R-inner,2*R*Math.sin(half)+.004,.28,lip,-a);
    }
    solid(foot,water,.76);
    solid(cup,.76,bowl);

    // 主喷口单独合批，以出水口为原点起伏，池沿和落水点保持静止。
    const spray=new kit.Bake();
    const plume=FORM3.loft('y',[[0,.034,.034],[.16,.026,.026],[.44,.013,.013],[.48,.004,.004]],8);
    spray.add(stream(plume,0),0x82e0ef,'glass');
    const drop=new THREE.SphereGeometry(1,7,5);
    spray.add(stream(drop,.4),0xbaf4ff,'glass',0,.518,0,0,0,0,.014,.026,.014);
    for(let i=0;i<6;i++){
      const a=i*PI/3,h=.28+.074*(i%2),path=[];
      for(let j=0;j<=10;j++){
        const t=j/10;
        path.push(new THREE.Vector3(.29*t,4*h*t*(1-t)-.068*t,0));
      }
      spray.add(stream(FORM3.tube(path,.014,6),i/6),i%2?0xa4f1f6:0x61cadd,'glass',0,0,0,0,a,0);
    }
    const jet=spray.finish('fountain-jet');
    jet.position.set(b.ox,bowl+.035,b.oz);
    return jet;
  };

  STREET.parkingline = function(K){
    for(const s of [-1,1]){
      K.box(.069,.005,K.h-.09,C.white,s*(K.w/2-.045),.006,0);
      for(const edge of [-1,1])
        K.box(.343,.005,.068,C.white,s*(K.w/2-.25),.006,edge*(K.h/2-.078));
    }
  };

  const parkedTemplates=new Map();
  STREET.parkedcar = STREET.parkedcar2 = function(K){
    const L=Math.min(4.39,K.L-(K.L>=4 ? .35:.105)),W=Math.min(1.82,K.S-.105,L/2.26);
    const yaw=K.alongX?PI/2:0,key=L+'|'+W;
    let car=parkedTemplates.get(key);
    if(!car){car=RoadModels.carGeometry('sedan',L,W);parkedTemplates.set(key,car);}
    const palette=[0x8a8a90,0x4f6274,0x7a6a58,0x5a6a58,0x7a4a44,0x3f4652];
    const paint=K.o.color||palette[Math.floor(K.r()*palette.length)];
    K.form(car.paint,paint,0,0,0,'metal',yaw);
    K.form(car.trim,0xffffff,0,0,0,'gloss',yaw);
    K.form(car.lights,0x9b9291,0,0,0,'gloss',yaw);
    K.shadow(K.alongX?L*1.1:W*1.22,K.alongX?W*1.22:L*1.1);
    const b=K.b,owner=b._cur||b.collider;
    if(K.o)K.o._carPose={x:b.ox,y:0,z:b.oz,yaw,wid:W,len:L,color:paint,kind:'sedan'};
    const underY=Math.min(.34,Math.max(.28,.22*W));
    CONTACT3.record(owner,b.ox,b.oz,W,L,underY,.495*W,yaw);
    CONTACT3.record(owner,b.ox,b.oz,.863*W,L*.56,.495*W,car.roof,yaw);
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const u=sx*.435*W,v=sz*.308*L;
      CONTACT3.record(owner,b.ox+(K.alongX?v:u),b.oz+(K.alongX?-u:v),.125*W,.34*W,0,.341*W,yaw);
    }
  };

  STREET.container = function(K){
    K.shadow(K.w - 0.12, K.h - 0.12);
    const L = K.L - 0.12, D = K.S - 0.12, H = 2.35;
    K.lbox(L, D, H, C.rust, 0, 0, H / 2);
    /* 顶部颜色略亮 */
    K.lbox(L + 0.02, D + 0.02, 0.08, C.rustD, 0, 0, H + 0.02);
    /* 波纹钢板：两侧竖肋 */
    const n = Math.max(4, Math.round(L / 0.36));
    for (let i = 0; i < n; i++){
      const t = -L / 2 + (i + 0.5) * (L / n);
      K.lbox(0.06, 0.045, H - 0.16, C.rustD, t, D / 2 - 0.02, H / 2);
      K.lbox(0.06, 0.045, H - 0.16, C.rustD, t, -D / 2 + 0.02, H / 2);
    }
    /* 端门：竖缝 + 门闩 */
    const endT = L / 2 - 0.02;
    K.lbox(0.03, D - 0.10, H - 0.16, C.rustD, endT, 0, H / 2);
    for (const sz of [-1, 1]){
      K.lbox(0.05, 0.05, 0.55, C.metalD, endT - 0.04, sz * D * 0.22, H * 0.55);
    }
    K.lbox(0.22, D - 0.2, 0.02, C.metalD, 0, 0, H + 0.075);
  };

  STREET.crate = function(K){
    K.shadow(K.w - 0.10, K.h - 0.10);
    const w = K.w - 0.10, d = K.h - 0.10, h = 0.68;
    K.box(w, h, d, C.wood, 0, h / 2, 0);
    /* 四个角柱 + 顶底包边 */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      K.box(0.07, h + 0.02, 0.07, C.woodD, sx * (w / 2 - .04), h / 2, sz * (d / 2 - .04));
    }
    K.box(w + 0.02, 0.06, 0.05, C.woodD, 0, 0.10, d / 2 - .02);
    K.box(w + 0.02, 0.06, 0.05, C.woodD, 0, h - 0.07, d / 2 - .02);
    K.box(w + 0.02, 0.06, 0.05, C.woodD, 0, 0.10, -d / 2 + .02);
    K.box(w + 0.02, 0.06, 0.05, C.woodD, 0, h - 0.07, -d / 2 + .02);
    /* 板缝：四面各三道，把整块木头拆成木板（暗线，不发光） */
    for (let i = 1; i < 4; i++){
      const y = i * h / 4;
      K.box(w - 0.06, 0.011, 0.006, C.woodD, 0, y, d / 2 + 0.001);
      K.box(w - 0.06, 0.011, 0.006, C.woodD, 0, y, -d / 2 - 0.001);
      K.box(0.006, 0.011, d - 0.06, C.woodD, w / 2 + 0.001, y, 0);
      K.box(0.006, 0.011, d - 0.06, C.woodD, -w / 2 - 0.001, y, 0);
    }
    /* 钉子：角柱上下各一颗，金属面接一点光 */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0.13, h - 0.10]){
      K.box(0.030, 0.030, 0.014, C.metalD, sx * (w / 2 - .04), y, sz * (d / 2 + 0.002), { fin: 'metal' });
      K.box(0.014, 0.030, 0.030, C.metalD, sx * (w / 2 + 0.002), y, sz * (d / 2 - .04), { fin: 'metal' });
    }
    /* 正面斜撑 */
    if (w > 0.5){
      K.box(w * 0.86, 0.05, 0.03, C.woodD, 0, h / 2, d / 2 + .015, { rz: 0.42 });
      K.box(w * 0.86, 0.05, 0.03, C.woodD, 0, h / 2, -d / 2 - .015, { rz: -0.42 });
    }
    /* 缝里露出一点稻草 */
    K.ico(0.10, C.cream, 0.02, h + 0.005, 0, { sy: .18, low: true });
  };

  STREET.barrel = function(K){
    K.shadow(Math.min(K.w, K.h) * 0.62, Math.min(K.w, K.h) * 0.62);
    const r = Math.min(K.w, K.h) * 0.30;
    K.cyl(r, 0.88, C.rust, 0, 0.44, 0, { seg: 10 });
    K.cyl(r * 0.94, 0.05, C.rustD, 0, 0.87, 0, { seg: 10 });
    for (const y of [0.16, 0.52, 0.78]){
      K.cyl(r + 0.012, 0.045, C.rustD, 0, y, 0, { seg: 10, fin: 'metal' });
    }
    K.cyl(r * 0.55, 0.02, C.black, 0, 0.90, 0, { seg: 10 });
  };

  STREET.bricks = function(K){
    const w = K.w - 0.12, d = K.h - 0.12;
    const rows = 4, cols = Math.max(2, Math.round(w / 0.24));
    for (let r0 = 0; r0 < rows; r0++){
      const y = 0.06 + r0 * 0.14;
      const off = (r0 % 2) * 0.08;
      for (let i = 0; i < cols; i++){
        const x = -w / 2 + 0.10 + i * (w - 0.18) / Math.max(1, cols - 1) + off * 0.4;
        K.box(0.22, 0.12, d - 0.06, r0 % 2 ? C.brick : C.brickD, x, y, 0);
      }
    }
  };

  // 铁锹的锹头、加强筋和 D 形握把只造一次，随街面道具合批。
  let spade,pebble;
  function shovel(K,p){
    if(!spade){
      const blade=FORM3.loft('y',[
        [-.113,.022,.003,0,.018],[-.074,.085,.005,0,.01],
        [-.023,.114,.006],[.143,.116,.009],[.17,.102,.008]
      ],16,.35,(row,u)=>row<2?[1.22,1.19,1.16]:[.78+.22*u*u,.81+.19*u*u,.86+.14*u*u]);
      const pos=blade.attributes.position;
      for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)+2.26*pos.getX(i)**2);
      blade.computeVertexNormals();
      const hoop=FORM3.tube([[-.076,.943],[-.074,.895],[-.046,.868],[0,.847],
        [.046,.868],[.074,.895],[.076,.943]].map(([x,y])=>new THREE.Vector3(x,y,0)),.012,7);
      const rib=FORM3.loft('y',[[.035,.006,.005],[.143,.026,.021],[.25,.023,.022]],9);
      spade={blade,hoop,rib};
    }
    const x=p.w*.217,z=-p.h*.102,y=p.sample(x,z),a=.255;
    const local=(u,h)=>[x+u*Math.cos(a)+h*Math.sin(a),y-u*Math.sin(a)+h*Math.cos(a),z];
    for(const [g,c,fin] of [[spade.blade,0x697d88,'metal'],[spade.rib,0x47545f,'metal'],[spade.hoop,0xbe4225,'rough']])
      K.b.add(g,c,fin,x,y,z,0,0,-a,1,1,1);
    // 把手按轴向分段捕获，避免一整根斜柄产生过宽的包围盒。
    for(let j=0;j<4;j++)K.cyl(.018,.151,C.woodL,...local(0,.325+j*.15),{rz:-a});
    K.cyl(.023,.058,0xa9311a,...local(0,.846),{rz:-a,seg:12});
    K.cyl(.018,.176,0xe75823,...local(0,.943),{rz:PI/2-a,seg:12});
    K.cyl(.019,.113,0x373538,...local(0,.943),{rz:PI/2-a,seg:12});
    for(const s of [-1,1])K.box(.088,.017,.03,C.steel,...local(s*.063,.163),{rz:-a,fin:'metal'});
    if(K.b._cur)CONTACT3.record(K.o,p.x+x+.021,p.z+z+.012,.228,.052,y-.065,y+.18,0,false);
  }
  STREET.sand = function(K){
    const p=sandProfile(K.o),{w,h,nx,nz,stride,levels}=p;
    const position=[],color=[],index=[];
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const k=j*stride+i,x=i/10-w/2,z=j/10-h/2,y=levels[k];
      position.push(x,y,z);
      const ash=.79+.15*K.r()+.29*y+.052*Math.sin(28*y+3*x);
      color.push(ash,ash*(.89+.22*y),ash*(.74+.38*y));
      if(i<nx&&j<nz){
        const b=k+1,c=k+stride;
        if(Math.max(y,levels[b],levels[c])>0)index.push(k,c,b);
        if(Math.max(levels[b],levels[c],levels[c+1])>0)index.push(b,c,c+1);
      }
    }
    const bed=MeshKit.geometry({position,color,index});
    bed.computeVertexNormals();
    K.form(bed,0xb78b50,0,0,0,'sand');
    // 聚在坡脚的粗粒和散石沿各自的落点取高，不给砂砾单独加阻挡。
    pebble??=new THREE.IcosahedronGeometry(1,0);
    const gravel=[0x896849,0xaa8560,0xb9a281,0x716354,0xc79659];
    for(let i=0;i<14;i++){
      const a=i*2.4+K.r()*.6,r=i%4?.78+K.r()*.13:.36+K.r()*.24;
      for(let j=0;j<4;j++){
        const x=.5*w*r*Math.cos(a)+(K.r()-.5)*.151,z=.5*h*r*Math.sin(a)+(K.r()-.5)*.147;
        const size=(.028+K.r()*.044)/(1+j*.78),base=p.sample(x,z);
        K.b.add(pebble,gravel[Math.floor(K.r()*gravel.length)],'rough',x,base+.002,z,
          .16,a+K.r(),.11,size,size*(.44+K.r()*.24),size*(.62+K.r()*.28));
      }
    }
    shovel(K,p);
  };

  STREET.junk = function(K){
    K.shadow(K.w - 0.16, K.h - 0.16);
    const n = 4;
    for (let i = 0; i < n; i++){
      const s = 0.18 + K.r() * 0.22;
      K.box(s * 1.6, s, s * 1.2, i % 2 ? C.wood : C.cardboard,
        (K.r() - .5) * (K.w - s * 2), s / 2 + (i > 1 ? 0.18 : 0), (K.r() - .5) * (K.h - s * 2),
        { ry: K.r() * 1.2, rz: (K.r() - .5) * .3 });
    }
    K.ico(0.14, C.black, -K.w * .22, 0.12, K.h * .20, { sy: .5, low: true });
    K.box(0.12, 0.26, 0.12, C.metalD, K.w * .24, 0.13, -K.h * .18, { rz: .5 });
  };

  STREET.pitmark = function(K){
    const w = K.w - 0.16, d = K.h - 0.16;
    K.box(w, 0.05, d, C.black, 0, 0.02, 0);
    /* 四边警示条 */
    for (const sz of [-1, 1]){
      for (let i = 0; i < Math.max(2, Math.round(w / 0.7)); i++){
        const x = -w / 2 + (i + .5) * w / Math.max(2, Math.round(w / 0.7));
        K.box(w / Math.max(2, Math.round(w / 0.7)) - 0.06, 0.04, 0.10,
          i % 2 ? C.gold : C.metalD, x, 0.045, sz * (d / 2 - 0.05));
      }
    }
    for (const sx of [-1, 1]){
      for (let i = 0; i < Math.max(2, Math.round(d / 0.7)); i++){
        const z = -d / 2 + (i + .5) * d / Math.max(2, Math.round(d / 0.7));
        K.box(0.10, 0.04, d / Math.max(2, Math.round(d / 0.7)) - 0.06,
          i % 2 ? C.gold : C.metalD, sx * (w / 2 - 0.05), 0.045, z);
      }
    }
  };

  STREET.scaffold = function(K){
    const L = K.L - 0.16, D = 0.34, H = 3.15;
    for (const t of [-L / 2 + .06, 0, L / 2 - .06]){
      K.lbox(0.07, 0.07, H, C.metal, t, D / 2, H / 2);
      K.lbox(0.07, 0.07, H, C.metal, t, -D / 2, H / 2);
    }
    for (const y of [1.05, 2.05, 3.0]){
      K.lbox(L, 0.06, 0.06, C.metalD, 0, D / 2, y);
      K.lbox(L, 0.06, 0.06, C.metalD, 0, -D / 2, y);
      K.lbox(0.06, D, 0.06, C.metalD, -L / 2 + .06, 0, y);
      K.lbox(0.06, D, 0.06, C.metalD, L / 2 - .06, 0, y);
    }
    /* 木板平台：单独记一段区间，镜头钻到平台下时只藏平台，不藏脚手架 */
    const ovKey = { ov: 'scaffold', o: K.o };
    K.b.beginObj(ovKey);
    K.lbox(L - 0.20, D + 0.1, 0.07, C.board, 0, 0, 3.02);
    K.b.beginObj(K.o);
    if(!K.b.collider){
      registerOverhang(ovKey, K.b.ox, K.b.oz, 2.96, L / 2 + 0.2, 0.36);
    }
    /* 斜撑 */
    for (let i = 0; i < 2; i++){
      K.lbox(L * 0.5, 0.04, 0.04, C.metalD, -L * 0.25 + i * L * 0.5, -D / 2 + .02, 1.55,
        { rz: i ? -0.62 : 0.62 });
    }
  };

  STREET.crane = function(K){
    const mast = 8.6;
    /* 混凝土底座 */
    K.box(1.25, 0.42, 1.25, C.concreteD, 0, 0.21, 0);
    /* 格构塔身 */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      K.box(0.07, mast, 0.07, C.gold, sx * 0.20, 0.42 + mast / 2, sz * 0.20);
    }
    for (let y = 1.2; y < mast; y += 1.15){
      K.box(0.48, 0.05, 0.05, C.gold, 0, y + 0.42, 0.20);
      K.box(0.48, 0.05, 0.05, C.gold, 0, y + 0.42, -0.20);
      K.box(0.05, 0.05, 0.48, C.gold, 0.20, y + 0.42, 0);
      K.box(0.05, 0.05, 0.48, C.gold, -0.20, y + 0.42, 0);
    }
    const topY = 0.42 + mast;
    /* 司机室 */
    K.box(0.65, 0.62, 0.55, C.gold, 0.35, topY - 0.30, 0);
    K.box(0.42, 0.34, 0.04, C.glass, 0.35, topY - 0.30, 0.28, { fin: 'glass' });
    /* 吊臂：主臂 + 配重臂 */
    K.box(6.4, 0.12, 0.14, C.gold, 2.4, topY + 0.06, 0);
    K.box(2.0, 0.12, 0.14, C.gold, -2.0, topY + 0.06, 0);
    K.box(0.55, 0.42, 0.55, C.concreteD, -2.75, topY - 0.12, 0);
    for (let x = -1.2; x < 5.2; x += 0.9){
      K.box(0.05, 0.34, 0.05, C.gold, x, topY + 0.22, 0.06);
    }
    /* 小车 + 吊索 + 吊钩 */
    K.box(0.30, 0.14, 0.24, C.metalD, 4.5, topY + 0.20, 0);
    K.box(0.025, 2.4, 0.025, C.metalD, 4.5, topY - 1.0, 0);
    K.box(0.24, 0.16, 0.16, C.metalD, 4.5, topY - 2.24, 0);
    /* 顶灯 */
    K.ico(0.10, C.red, 0, topY + 0.24, 0, { fin: 'emit' });
    K.glow(0, topY + 0.24, 0, 0xff5f5f);
  };

  STREET.dumpster = function(K){
    K.shadow(K.w - 0.10, K.h - 0.10);
    const w = K.w - 0.12, d = K.h - 0.12, h = 1.18;
    K.box(w, h, d, C.greenD, 0, h / 2 + 0.08, 0);
    K.box(w + 0.01, 0.07, d + 0.01, C.green, 0, h + 0.10, 0);
    /* 斜盖 */
    K.box(w - 0.04, 0.06, d - 0.06, C.green, 0, h + 0.18, -0.05, { rx: -0.18 });
    /* 侧筋 + 轮子 */
    for (let i = 0; i < 4; i++){
      const x = -w / 2 + (i + .5) * w / 4;
      K.box(0.04, h - 0.2, 0.05, C.green, x, h / 2 + 0.08, d / 2 - 0.01);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      K.cyl(0.10, 0.07, C.black, sx * (w / 2 - 0.14), 0.08, sz * (d / 2 - 0.10), { seg: 8, rz: PI / 2 });
    }
    K.box(0.06, 0.30, 0.05, C.metalD, -w / 2 - 0.01, 0.78, 0);
  };

  STREET.building = function(K){
    const w = K.w - 0.16, d = K.h - 0.16;
    const H = 8.0 + K.r() * 6.0;
    const walls = [0x6a6258, 0x5a5a66, 0x6e5a4a, 0x515660, 0x625a4e];
    const wc = walls[(K.r() * walls.length) | 0];
    K.box(w, H, d, wc, 0, H / 2, 0);
    /* 底层砖裙 + 檐口 + 门前台阶（把楼牢牢压在地上） */
    K.box(w + 0.03, 1.05, d + 0.03, C.brick, 0, 0.52, 0);
    K.box(w + 0.22, 0.17, 0.42, C.concreteL, 0, 0.085, d / 2 + 0.16);
    K.box(w + 0.10, 0.09, 0.22, C.concreteD, 0, 0.045, d / 2 + 0.32);
    K.box(w + 0.16, 0.24, d + 0.16, C.concrete, 0, H + 0.10, 0);
    K.box(w + 0.10, 0.16, d + 0.10, C.concreteD, 0, H - 0.04, 0);
    /* 窗格：三面，暗窗 + 少量暖光 */
    let budget = 160;
    const cols = Math.max(2, Math.min(6, Math.round(w / 1.6)));
    const rows = Math.max(3, Math.min(9, Math.round(H / 1.4)));
    for (let floor = 0; floor < rows && budget > 0; floor++){
      const y = 1.55 + floor * (H - 2.2) / Math.max(1, rows - 1);
      for (let c0 = 0; c0 < cols && budget > 0; c0++){
        const x = -w / 2 + (c0 + 0.5) * w / cols;
        const lit = K.r() < 0.34;
        const cc = lit ? (K.r() < .3 ? C.windowHi : C.warm) : C.black;
        const fin = lit ? 'emit' : 'glass';
        K.box(w / cols * 0.50, 0.72, 0.05, C.metalD, x, y, d / 2 + 0.015);
        K.box(w / cols * 0.40, 0.60, 0.05, cc, x, y, d / 2 + 0.045, { fin });
        K.box(w / cols * 0.50, 0.72, 0.05, C.metalD, x, y, -d / 2 - 0.015);
        K.box(w / cols * 0.40, 0.60, 0.05, cc, x, y, -d / 2 - 0.045, { fin });
        budget -= 4;
      }
      const zs = Math.max(2, Math.min(5, Math.round(d / 1.6)));
      for (let c1 = 0; c1 < zs && budget > 0; c1++){
        const z = -d / 2 + (c1 + 0.5) * d / zs;
        const lit = K.r() < 0.26;
        K.box(0.05, 0.72, d / zs * 0.50, C.metalD, w / 2 + 0.015, y, z);
        K.box(0.05, 0.60, d / zs * 0.40, lit ? C.warm : C.black, w / 2 + 0.045, y, z,
          { fin: lit ? 'emit' : 'glass' });
        budget -= 2;
      }
    }
    /* 底层店门 + 雨棚 */
    const doorX = -w * 0.16;
    K.box(1.24, 1.98, 0.10, C.metalD, doorX, 0.99, d / 2 + 0.05, { fin: 'metal' });
    K.box(1.06, 1.80, 0.04, C.windowHi, doorX, 0.94, d / 2 + 0.11, { fin: 'emit' });
    K.box(0.05, 1.80, 0.06, C.metalD, doorX, 0.94, d / 2 + 0.13, { fin: 'metal' });
    K.box(0.22, 0.04, 0.06, C.metalD, doorX + 0.30, 0.98, d / 2 + 0.15, { fin: 'metal' });
    /* 隔壁橱窗：暖光 + 商品剪影 */
    const shopX = doorX + 1.72;
    K.box(1.78, 1.36, 0.10, C.metalD, shopX, 1.22, d / 2 + 0.04, { fin: 'metal' });
    K.box(1.62, 1.20, 0.04, C.windowHi, shopX, 1.22, d / 2 + 0.10, { fin: 'emit' });
    K.box(1.62, 0.05, 0.06, C.woodD, shopX, 0.60, d / 2 + 0.13);
    K.box(0.05, 1.20, 0.06, C.metalD, shopX, 1.22, d / 2 + 0.13, { fin: 'metal' });
    K.box(0.22, 0.42, 0.03, C.clothR, shopX - 0.45, 0.90, d / 2 + 0.15);
    K.box(0.18, 0.30, 0.03, C.greenD, shopX + 0.28, 0.84, d / 2 + 0.15);
    /* 门口壁灯 */
    for (const s of [-1, 1]){
      K.box(0.14, 0.26, 0.12, C.warm, doorX + s * 1.02, 2.02, d / 2 + 0.10, { fin: 'emit' });
      K.glow(doorX + s * 1.02, 2.02, d / 2 + 0.20, 0xffc07a);
    }
    K.box(1.30, 0.14, 0.16, C.metalD, doorX, 1.98, d / 2 + 0.06, { fin: 'metal' });
    const ovKey = { ov: 'awning', o: K.o };
    K.b.beginObj(ovKey);
    for (let i = 0; i < 5; i++){
      K.box(2.5 / 5 - 0.015, 0.07, 0.95, i % 2 ? C.red : C.cream,
        doorX - 1.25 + (i + .5) * 2.5 / 5, 2.26, d / 2 + 0.48, { rx: -0.20 });
    }
    K.box(2.6, 0.05, 0.05, C.metalD, doorX, 2.36, d / 2 + 0.94, { fin: 'metal' });
    /* 棚底：暗红/暗米色条，避免整块黑板 */
    for (let i = 0; i < 5; i++){
      K.box(2.5 / 5 - 0.015, 0.025, 0.94, i % 2 ? 0x9a5a46 : 0xc8b090,
        doorX - 1.25 + (i + .5) * 2.5 / 5, 2.195, d / 2 + 0.48, { rx: -0.20, fin: 'emit' });
    }
    /* 雨棚底下的暖灯带：别让棚底变成一块黑板 */
    K.box(2.34, 0.04, 0.06, C.warm, doorX, 2.16, d / 2 + 0.90, { fin: 'emit' });
    K.b.beginObj(K.o);
    if(!K.b.collider){
      registerOverhang(ovKey, K.b.ox + doorX, K.b.oz + d / 2 + 0.48, 2.17, 1.34, 0.60);
    }
    K.glow(doorX - 0.7, 2.10, d / 2 + 0.92, 0xffc07a);
    K.glow(doorX + 0.7, 2.10, d / 2 + 0.92, 0xffc07a);
    K.glow(doorX, 2.05, d / 2 + 0.65, 0xffb45e);
    /* 门上招牌：一块青色灯箱 */
    K.box(1.62, 0.46, 0.10, C.metalD, doorX, 2.72, d / 2 + 0.03, { fin: 'metal' });
    K.box(1.46, 0.30, 0.05, C.neonTeal, doorX, 2.72, d / 2 + 0.09, { fin: 'emit' });
    K.box(1.02, 0.06, 0.03, C.white, doorX - 0.14, 2.72, d / 2 + 0.12, { fin: 'gloss' });
    K.glow(doorX, 2.72, d / 2 + 0.32, C.neonTeal);
    /* 竖向霓虹招牌：从墙面挑出的刀旗，街上看得到 */
    const nx = w / 2 - 0.02, nz = d / 2 + 0.48;
    K.box(0.14, 0.14, 0.96, C.metalD, nx - 0.06, 5.95, d / 2 + 0.46, { fin: 'metal' });
    K.box(0.14, 0.14, 0.96, C.metalD, nx - 0.06, 3.55, d / 2 + 0.46, { fin: 'metal' });
    K.box(0.36, 2.62, 0.88, C.metalD, nx, 4.78, nz, { fin: 'metal' });
    const neon = [C.neonPink, C.neonTeal, C.warm, C.neonPink];
    for (let i = 0; i < 4; i++){
      const y = 5.62 - i * 0.58;
      K.box(0.05, 0.42, 0.70, neon[i], nx + 0.19, y, nz, { fin: 'emit' });
      K.box(0.05, 0.42, 0.70, neon[i], nx - 0.19, y, nz, { fin: 'emit' });
    }
    K.box(0.40, 0.06, 0.92, C.white, nx, 6.12, nz, { fin: 'gloss' });
    K.glow(nx, 4.80, nz, C.neonPink);
    /* 霓虹在湿地面上的溢色：从墙根往街心铺一条（静态几何，不逐帧重建） */
    K.spill(nx, d / 2 + 0.06, 1.15, 3.6, C.neonPink);
    K.spill(doorX, d / 2 + 0.06, 1.30, 2.5, C.neonTeal);
    /* 霓虹在湿地面上的反光 */
    K.pool(nx, 7.6, 1.9, C.neonPink);
    K.pool(doorX, 5.9, 1.5, C.neonTeal);
    K.pool(doorX, 2.2, 2.4, 0xffa850);
    K.pool(shopX, 1.8, 1.8, 0xffd9a0);
    /* 湿沥青上的霓虹倒影（街面） */
    K.pool(nx, 10.4, 1.25, C.neonPink);
    K.pool(shopX, 9.6, 1.05, C.neonTeal);
    /* 落水管 */
    for (const s of [-1, 1]){
      K.cyl(0.05, H * 0.82, C.metalD, s * (w / 2 - 0.08), H * 0.42 + 0.4, -d / 2 - 0.03,
        { seg: 6, fin: 'metal' });
    }
    /* 屋顶：水塔 + 空调 + 天线 */
    K.cyl(0.46, 0.92, C.rust, w * 0.18, H + 0.62, -d * 0.18, { seg: 10 });
    K.cyl(0.50, 0.08, C.rustD, w * 0.18, H + 1.08, -d * 0.18, { seg: 10 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      K.box(0.06, 0.42, 0.06, C.metalD, w * 0.18 + sx * .28, H + 0.18, -d * 0.18 + sz * .28, { fin: 'metal' });
    }
    K.box(0.62, 0.44, 0.38, C.metal, -w * 0.24, H + 0.32, -d * 0.10, { fin: 'metal' });
    K.box(0.50, 0.06, 0.30, C.metalD, -w * 0.24, H + 0.55, -d * 0.10, { fin: 'metal' });
    K.cyl(0.025, 2.4, C.metalD, -w * 0.30, H + 1.2, d * 0.22, { seg: 4, fin: 'metal' });
    K.ico(0.06, C.red, -w * 0.30, H + 2.42, d * 0.22, { fin: 'emit' });
    K.glow(-w * 0.30, H + 2.42, d * 0.22, 0xff4a4a);
    /* 侧墙消防梯（高楼才有） */
    if (H > 10.5){
      for (let f = 0; f < 3; f++){
        const y = 3.0 + f * 2.2;
        K.box(2.3, 0.06, 0.55, C.metalD, w / 2 + 0.30, y, -d * 0.12, { fin: 'metal' });
        K.box(2.3, 0.05, 0.05, C.metal, w / 2 + 0.30, y + 0.85, -d * 0.12 + 0.26, { fin: 'metal' });
        for (let i = 0; i < 4; i++){
          K.box(0.04, 0.85, 0.04, C.metalD, w / 2 + 0.30 - 1.0 + i * 0.66, y + 0.45, -d * 0.12 + 0.26, { fin: 'metal' });
        }
        K.box(0.06, 2.2, 0.40, C.metalD, w / 2 + 1.42, y - 1.1, -d * 0.12, { rz: 0.55, fin: 'metal' });
      }
    }
  };

  STREET.vending=function(K){
    K.shadow(1.09,.82);
    const b=K.b;
    CONTACT3.record(b._cur||b.collider,b.ox,b.oz,.91,.67,0,1.83);
    const model=RetailModels.kit((mat,geo,c,x,y,z,w,h,d,rx,ry,rz)=>{
      const finish=mat==='glow'?'emit':mat==='solid'?'gloss':mat;
      b.add(geo,c,finish,x,y*.925,z,rx,ry,rz,w,h*.925,d);
    });
    RetailModels.vending(model,C.blue);
    K.glow(0,1.2,.389,0x8fc8ff);
  };

  STREET.trafficlight = function(K){
    const H = 4.0;
    K.cyl(0.09, H, C.metalD, 0, H / 2, 0, { seg: 8 });
    K.box(1.0, 0.08, 0.08, C.metalD, 0.5, H - 0.10, 0);
    K.box(0.28, 0.72, 0.24, C.black, 0.96, H - 0.40, 0);
    const lights = [[C.red, 0.30], [C.gold, -0.02], [C.green, -0.34]];
    for (let i = 0; i < 3; i++){
      const lit = i === 0;
      K.cyl(0.08, 0.03, lights[i][0], 0.96, H - 0.40 + lights[i][1], 0.13,
        { seg: 8, rx: PI / 2, fin: lit ? 'emit' : 'gloss' });
    }
    K.glow(0.96, H - 0.10, 0.18, 0xff4a4a);
  };

  STREET.cart=function(K){
    const pole={fin:'metal'},wire=C.metalL;
    K.shadow(.706,1.094);
    // 篮子中空，前后轮和底架单独接触。鼠可以从两根横梁之间经过。
    K.box(.51,.023,.744,wire,0,.463,.011,pole);
    for(const s of [-1,1]){
      K.box(.032,.037,.735,C.metalD,s*.219,.159,.012,pole);
      K.box(.025,.783,.025,wire,s*.244,.561,-.366,pole);
      K.box(.028,.331,.032,wire,s*.227,.326,.31,{...pole,rx:-.188});
      for(const q of [-1,1]){
        K.cyl(.067,.034,C.black,s*.219,.067,q*.317,{rz:PI/2});
        K.cyl(.034,.042,C.metalL,s*.219,.067,q*.317,{...pole,rz:PI/2});
        K.box(.032,.083,.045,C.metalD,s*.219,.128,q*.317,pole);
      }
      for(let i=0;i<4;i++){
        const r=i===3?.017:.009,y=.517+.086*i;
        K.box(r,r,.754,wire,s*.25,y,.011,pole);
        K.box(.518,r,r,wire,0,y,.012+s*.371,pole);
      }
      for(let i=-5;i<=5;i++)K.box(.009,.309,.009,wire,s*.25,.619,.011+i*.073,pole);
      for(let i=-3;i<=3;i++)K.box(.009,.309,.009,wire,i*.078,.619,.011+s*.369,pole);
    }
    K.box(.531,.041,.044,C.red,0,.954,-.366);
    K.box(.18,.241,.132,C.cream,-.068,.595,.077,{ry:.28});
    K.box(.146,.295,.123,C.red,.125,.622,-.123,{ry:-.21});
  };

  // 出生院内可以翻找的木花池。木沿和泥土承重，柔软的花叶只进静态渲染批次。
  STREET.garden=function(K){
    const w=K.w-.10,d=K.h-.10,soil=.336;
    K.shadow(w*1.22,d*1.36);
    K.box(w-.15,.065,d-.15,C.woodD,0,.0325,0);
    K.box(w-.096,.265,d-.096,C.woodD,0,.188,0);
    K.box(w-.115,.026,d-.115,C.dirt,0,soil-.013,0,{fin:'stone'});
    for(const s of [-1,1]){
      // 两层拼板，内衬在接缝处露出。压顶比泥面高四厘米。
      for(const y of [.114,.259]){
        K.box(w-.084,.137,.055,C.wood,0,y,s*(d/2-.041));
        K.box(.055,.137,d-.143,C.wood,s*(w/2-.041),y,0);
      }
      K.box(w,.05,.091,C.woodL,0,.351,s*(d/2-.0455));
      K.box(.091,.05,d-.182,C.woodL,s*(w/2-.0455),.351,0);
      for(const t of [-1,1]){
        const x=t*(w/2-.054),z=s*(d/2-.051);
        K.box(.09,.301,.09,C.board,x,.176,z);
        for(const y of [.109,.265])K.ico(.012,C.metalD,x,y,z+s*.045,{sz:.45,low:true,fin:'metal'});
      }
    }
    const rx=w/2-.114,rz=d/2-.114;
    for(let i=0;i<63;i++){
      const x=(K.r()*2-1)*rx,z=(K.r()*2-1)*rz;
      K.ico(.009+.016*K.r(),[0x593923,0x846047,0x473127,0xa27c55][i%4],x,soil,z,
        {sx:1.38,sy:.39,sz:.73,ry:K.r()*PI,low:true,fin:'stone'});
    }
    gardenFlowers(K,soil,rx,rz);
  };

  // 与公园花带沿用同样的放射状花瓣，近看有折脊、卷边与背面。
  function gardenFlowers(K,soil,rx,rz){
    const position=[],color=[],index=[],rgb=new Map(),{cos,sin}=Math;
    function vertex(x,y,z,hex,k){
      if(!rgb.has(hex))rgb.set(hex,new THREE.Color(hex).convertSRGBToLinear());
      const c=rgb.get(hex);
      color.push(c.r*k,c.g*k,c.b*k);
      position.push(x,y,z);
      return position.length/3-1;
    }
    // 每一片由三列顶点组成。背面独立法线，避免从鼠眼高度看穿花冠。
    function blade(x,y,z,a,length,width,rise,arch,hex,petal=false,tilt=0,lean=0){
      const c=cos(a),s=sin(a);
      for(const back of [false,true]){
        for(let j=0;j<=3;j++){
          const u=j/3,span=width*(petal?[.13,.77,1,.62]:[.055,.83,1,.025])[j];
          for(let i=-1;i<=1;i++){
            const t=u*length-(petal&&j===3&&i?.007:0),side=i*span;
            const dx=c*t-s*side,dz=s*t+c*side;
            const fold=i?0:span*(petal?-.26:.32);
            const h=y+rise*u+arch*4*u*(1-u)+fold-dz*tilt+dx*lean;
            const shade=(petal?.63+.39*u:.36+.61*u)*(i===0?1.12:i===1?.88:1);
            const v=vertex(x+dx,h,z+dz,hex,shade*(back?.72:1));
            if(i>-1&&j){
              if(back)index.push(v-4,v-1,v-3,v-1,v,v-3);
              else index.push(v-4,v-3,v-1,v-1,v-3,v);
            }
          }
        }
      }
    }
    function flower(x,z,h,r,a,hex){
      const dx=cos(a)*.061,dz=sin(a)*.061,top=soil+h;
      const tilt=.24+.48*K.r(),lean=cos(a)*.48;
      // 茎从叶丛深处伸到花盘下，花盘和花瓣共享倾角。
      for(let j=0;j<6;j++){
        const b=j*PI*.4,u=.006*cos(b),v=.006*sin(b);
        vertex(x+u,soil,z+v,0x447037,.55);
        const n=vertex(x+u+dx,top,z+v+dz,0x719346,1);
        if(j)index.push(n-3,n-2,n-1,n-1,n-2,n);
      }
      for(const side of [-1,1]){
        const t=side>0?.54:.36;
        blade(x+dx*t,soil+h*t,z+dz*t,a+side*1.5,.089,.024,.045,.021,0x78a447);
      }
      x+=dx;z+=dz;
      const petals=hex===cream?9:6;
      for(let j=0;j<petals;j++)
        blade(x,top,z,a+j*2*PI/petals,r*(.91+.14*K.r()),r*2.05/petals,r*.33,-r*.072,hex,true,tilt,lean);
      const hub=vertex(x,top+r*.255,z,0xffcf4b,1);
      for(let j=0;j<=10;j++){
        const b=j*PI*.2,u=cos(b)*r*.29,v=sin(b)*r*.29;
        const n=vertex(x+u,top+r*.086-v*tilt+u*lean,z+v,0xe99024,j%2?.8:1);
        if(j)index.push(hub,n,n-1);
      }
    }
    const cream=0xfff2ce,coral=0xf26854,apricot=0xffae49;
    const greens=[0x47814d,0x76a447,0x92b64c,0x397245,0x5c993f];
    // 前低后高的三丛花，中间留下可见的翻土空隙。
    const plants=[
      [-.81,-.46, .255,cream],[-.55,-.21,.32,coral],[-.66,.43,.185,apricot],
      [-.35,.31,.24,coral],[-.18,-.53,.285,cream],[.045,-.42,.205,cream],
      [.33,-.54,.29,apricot],[.51,.03,.245,coral],[.755,-.29,.33,coral],
      [.76,.46,.19,cream],[.36,.48,.178,cream]
    ];
    for(const [u,v,h,hex] of plants){
      const x=u*rx,z=v*rz,phase=K.r()*PI*2;
      for(let j=0;j<10;j++){
        const a=phase+j*2.4;
        const long=j<6;
        blade(x,soil-.006,z,a,(long?.14:.065)+K.r()*.087,.034+.027*K.r(),
          h*(long?.11+.27*K.r():.43+.28*K.r()),.035+.051*K.r(),greens[(j+Math.floor(phase))%greens.length]);
      }
      flower(x,z,h,.073+.021*K.r(),phase,hex);
    }
    const g=MeshKit.geometry({position,color,index,sphere:false});
    g.computeVertexNormals();
    K.form(g,0xffffff);
  }

  // 旧城双柱灯箱。导向牌和可抛出的原件共用一套骨架，保留原有的接触包络。
  let marker;
  function markerModel(){
    if(marker)return marker;
    const navy=0x233e4f,edge=0x47626b,silver=0xa3aeaa,brass=0xc48643;
    const panels=[0xe36d6a,0x50ba9c,0xeeb35a];
    const model=StoryProps.fixture(({box,rod,part,lod})=>{
      const steel=(x,y,z,w,h,d,c=navy)=>box(c,x,y,z,w,h,d,'metal');
      for(const s of [-1,1]){
        const x=s*.32;
        steel(x,1.15,0,.09,2.30,.09);
        steel(x,.036,0,.159,.072,.179,edge);
        if(lod===2)continue;
        steel(x,.105,0,.116,.098,.116);
        steel(x,.156,0,.115,.014,.115,brass);
        for(const face of [-1,1]){
          steel(x, .956,face*.046,.022,1.56,.005,edge);
          steel(x,1.675,face*.051,.11,.057,.021,silver);
          if(lod)continue;
          for(const side of [-1,1])
            part(RIG.cylG(.009,.009,.009,6),silver,x+side*.056,.075,face*.064,'metal');
        }
      }
      steel(0,2.2,0,.84,1.02,.105);
      steel(0,2.687,0,.855,.047,.156,edge);
      steel(0,1.706,0,.844,.035,.137,edge);
      if(!lod){
        steel(0,2.657,0,.818,.009,.153,brass);
        for(const s of [-1,1]){
          steel(s*.396,2.198,0,.022,.94,.139,edge);
          steel(s*.375,2.198,0,.008,.94,.116,navy);
        }
      }
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const y=1.88+i*.30;
        if(lod<2)steel(0,y,side*.06,.755,.277,.022,0x172933);
        box(panels[i],0,y,side*.078,.716,.247,.036,'gloss');
        if(lod)continue;
        for(const a of [-1,1]){
          part(RIG.cylG(.009,.009,.006,8),silver,a*.365,y,side*.074,'metal',PI/2);
          steel(a*.372,y,side*.067,.014,.104,.009,edge);
        }
      }
    },.97);
    const boxes=[[-.32,1.15,0,.09,2.3,.09],[.32,1.15,0,.09,2.3,.09],[0,2.2,0,.84,1.02,.1]];
    for(const f of [-1,1])for(let i=0;i<3;i++)boxes.push([0,1.88+i*.30,.075*f,.64,.24,.03]);
    boxes.push([0,2.68,0,.50,.06,.06]);
    for(const {geometry:g} of model.geometry.lods)g.__keep=g.__shared=true;
    return marker={name:'oldtown:marker',geometry:model.geometry,material:model.material,
      boxes,castShadow:false,receiveShadow:true};
  }
  STREET.sign = function(K){
    K.shadow(K.w-.20,K.h-.20);
    const source=markerModel(),L=K.L-.16;
    K.lmodel(source,0,0,0,L/.84,1,1);
    K.glow(0,2.2,0,C.neonPink);
    K.pool(0,0,1.6,0xff5f7a);
    K.spill(0,-.20,L*.92,2.2,C.neonPink);
    return source;
  };
  STREET.sign.template=markerModel;

  STREET.__fallback = function(K){
    const w = K.w - 0.10, d = K.h - 0.10;
    K.box(w, 0.42, d, C.concreteD, 0, 0.21, 0);
    K.box(w * 0.8, 0.06, d * 0.8, C.concrete, 0, 0.45, 0);
  };
  return STREET;
}
