// 公园游乐设施共用地块轴、净空检查和破坏归属。模型局部坐标按米计。
function parkPlayground(plan,kit,paving,fixtures,gardens,batch){
  const {WX,WZ,fits,roomFor}=plan;
  const {C,PAL,model,finish,shade,hash2,quad}=kit;
  const {paintTile,discL}=paving;
  const plastic=hex=>finish(hex,'plastic');
  const ink=finish('#314758','metal'),steel=finish('#a2b5b7','metal'),teal=plastic('#2e9b9a');
  const lemon=plastic('#ffbf45'),red=plastic('#eb6546'),cream=plastic('#fff0cd'),blue=plastic('#428ccd');
  const dark=finish('#283942','rubber'),sand=C('#e3c18b');
  const ball=(x,y,z,w,h,d)=>FORM3.loft('y',[
    [y-h,.26*w,.26*d,x,-z],[y-.62*h,.84*w,.84*d,x,-z],
    [y+.22*h,w,d,x,-z],[y+.84*h,.6*w,.6*d,x,-z],[y+h,.25*w,.25*d,x,-z]
  ],8);
  function place(type,u,v,w,d,h,r,draw,angle=0,scale=1){
    if(!fits(u,v,w*scale,d*scale,h*scale,angle)||!roomFor(WX(u,v),WZ(u,v),r*scale,type))return;
    CITYPARTS.group(type,()=>draw(model(u,v,angle,scale)),'park');
  }

  function sandpit(m,w,d){
    const {pad,stamp,solid,lathe,wire,point}=m;
    const center=point(0,0,0),fine=batch.fine(center[0],center[2]);
    const cedar=finish('#b46a40','wood'),honey=finish('#d5985e','wood');
    // 双层木围板与内陷沙床。床面和边框用同一物件，移除后不留下隐形踏板。
    pad(sand,0,.123,0,w-.21,.222,d-.21,.012);
    for(const s of [-1,1]){
      const x=s*(w/2-.064),z=s*(d/2-.064);
      pad(cedar,0,.124,z,w,.214,.122,.009);
      pad(cedar,x,.124,0,.122,.214,d-.25,.009);
      pad(honey,0,.263,z,w,.077,.164,.016);
      pad(honey,x,.263,0,.164,.077,d-.296,.016);
      for(const t of [-1,1]){
        const a=t*(w/2-.091);
        pad(s===t?teal:red,a,.302,z,.21,.03,.205,.01,false);
        lathe(steel,a,z,[[.317,.025],[.325,.019]],6,true);
      }
    }
    // 城堡轮廓保留在常规批次，齿形城垛和沙粒在近处显示。
    const cx=w*.155,cz=d*.175;
    if(w>1.8&&d>1.65){
      pad(shade(sand,.89),cx,.284,cz,.45,.103,.34,.036);
      for(const s of [-1,1])for(const t of [-1,1]){
        const a=cx+s*.176,b=cz+t*.123;
        lathe(sand,a,b,[[.233,.105],[.362,.081],[.39,.088]],8);
        solid(a,.231,b,.165,.159,.165,true);
        for(let i=0;i<4;i++){
          const r=i*TAU/4;
          stamp(FORM3.bevel(.048,.042,.04,.006),sand,a+.058*Math.cos(r),.404,b+.058*Math.sin(r),true);
        }
      }
      lathe(shade(sand,1.04),cx,cz,[[.32,.116],[.485,.091],[.507,.099]],9);
      solid(cx,.317,cz,.202,.19,.202,true);
      wire(ink,.01,[[cx,.506,cz],[cx,.718,cz]],5,true);
      kit.tri(fine,
        point(cx,.716,cz),point(cx+.147,.678,cz-.02),point(cx,.637,cz),red);
    }
    // 敞口锥桶，翻边、内筒、提手与耳轴。
    const x=w*.18,z=-d*.185;
    lathe(blue,x,z,[[.233,.103],[.433,.135],[.438,.148],[.466,.148],[.466,.119],[.26,.091]],14);
    lathe(shade(blue,.47),x,z,[[.258,.09],[.266,.092]],12);
    solid(x,.232,z,.284,.234,.284,true);
    const handle=[];
    for(let i=0;i<=10;i++){
      const a=i*Math.PI/10;
      handle.push([x+.145*Math.cos(a),.416+.132*Math.sin(a),z+.071*Math.sin(a)]);
    }
    wire(lemon,.013,handle);
    for(const sign of [-1,1])stamp(ball(x+sign*.141,.416,z,.019,.023,.023),lemon,0,0,0,true);
    // 沙铲的铲面向下弯，D 形握把留孔。
    const u=-w*.205;
    stamp(FORM3.loft('z',[[-.384,.088,.012,u,.239],[-.319,.115,.024,u,.252],
      [-.192,.094,.035,u,.267],[-.118,.033,.027,u,.268]],8,.61),red);
    wire(lemon,.022,[[u,.268,-.141],[u,.26,.236]]);
    wire(lemon,.018,[[u,.26,.214],[u-.072,.26,.283],[u-.072,.26,.339],
      [u+.072,.26,.339],[u+.072,.26,.283],[u,.26,.214]]);
    for(let i=0;i<64;i++){
      const a=(hash2(i,34)-.5)*(w-.4),b=(hash2(47,i)-.5)*(d-.4),r=.009+.023*hash2(i,21);
      const c=shade(sand,i%3===0?1.18:.79);
      kit.tri(fine,point(a-r,.236,b),point(a,.238,b+r*.66),point(a+r,.236,b-r*.5),c);
    }
  }

  function pony({stamp,lathe,wire,rail,solid,pad}){
    const mane=plastic('#b64531'),saddle=plastic('#167983');
    lathe(ink,0,0,[[.017,.264],[.054,.264],[.083,.224],[.088,.157]],16);
    lathe(red,0,0,[[.083,.144],[.117,.144]],12);
    solid(0,.018,0,.28,.396,.28,true);
    const helix=[];
    for(let i=0;i<=36;i++){
      const a=TAU*i/10;
      helix.push([.114*Math.cos(a),.106+.295*i/36,.114*Math.sin(a)]);
    }
    wire(lemon,.026,helix,6);
    lathe(ink,0,0,[[.391,.15],[.438,.15]],12);
    // 躯干、颈部、口鼻各有独立截面，保留马背的凹弧及朝前抬起的下巴。
    stamp(FORM3.loft('x',[[-.325,.051,.07,.551],[-.27,.129,.137,.554],
      [-.157,.138,.146,.548],[.054,.119,.132,.538],[.205,.143,.13,.567],[.279,.082,.092,.584]],10),lemon);
    stamp(FORM3.loft('y',[[.539,.117,.117,.167],[.674,.121,.101,.203],
      [.802,.095,.083,.251],[.889,.078,.079,.278]],10),lemon);
    stamp(FORM3.loft('x',[[.178,.062,.062,.875],[.26,.118,.108,.874],[.346,.096,.099,.851],
      [.422,.079,.087,.806]],10),lemon);
    stamp(ball(.412,.806,0,.098,.079,.091),cream);
    solid(-.021,.413,0,.578,.267,.278);
    solid(.242,.638,0,.206,.326,.194);
    solid(.404,.737,0,.187,.16,.172);
    stamp(FORM3.loft('x',[[-.234,.057,.149,.686],[-.172,.049,.153,.664],
      [.032,.038,.149,.657],[.115,.055,.137,.684]],10,.73),saddle);
    wire(mane,[.05,.066,.041,.026],[[-.273,.597,0],[-.363,.61,0],[-.401,.525,0],[-.459,.483,0]]);
    for(let i=0;i<4;i++)stamp(ball(.095+.033*i,.705+.074*i,0,.061,.074,.075),mane);
    for(const s of [-1,1]){
      stamp(FORM3.loft('y',[[.928,.047,.033,.239,-s*.061],
        [1.003,.034,.027,.227,-s*.078],[1.057,.009,.009,.209,-s*.094]],7),lemon);
      stamp(ball(.315,.894,s*.092,.029,.033,.012),ink);
      stamp(ball(.324,.905,s*.103,.009,.009,.005),cream,0,0,0,true);
      stamp(ball(.47,.821,s*.063,.013,.014,.008),mane,0,0,0,true);
      stamp(ball(.292,.836,s*.099,.028,.018,.007),red,0,0,0,true);
      for(const dir of [-1,1]){
        const x=dir*.193-.012;
        wire(lemon,.047,[[x,.53,s*.088],[x+dir*.026,.412,s*.109]],8);
        pad(mane,x+dir*.032,.397,s*.109,.114,.066,.097,.021,false);
      }
      wire(red,.028,[[.179,.735,s*.15],[.179,.735,s*.233]]);
      wire(dark,.022,[[.103,.39,s*.114],[.103,.39,s*.219]]);
    }
    rail(steel,.018,[[.179,.735,-.23],[.179,.735,.23]]);
    solid(.103,.361,0,.052,.054,.429,false,false);
  }

  function slide({point,pad,rail,wire,lathe,span,solid,stamp}){
    const deck=1.54;
    pad(lemon,0,deck-.055,0,.98,.11,.98,.021);
    for(const side of [-1,1]){
      for(const dir of [-1,1]){
        const x=.428*dir,z=.428*side;
        rail(teal,.054,[[x,.03,z],[x,2.49,z]],9);
        lathe(ink,x,z,[[.017,.098],[.123,.084],[.139,.059]],8);
        lathe(lemon,x,z,[[1.563,.073],[1.64,.073]],8,true);
      }
      rail(teal,.044,[[-.715,.03,side*.33],[-.507,1.59,side*.33],[-.473,1.89,side*.33],
        [-.382,1.993,side*.36],[-.243,1.996,side*.427]]);
      pad(red,0,1.741,side*.432,.78,.396,.056,.024);
      rail(lemon,.038,[[-.437,2.012,side*.432],[.425,2.012,side*.432]]);
      for(const x of [-.225,0,.225]){
        stamp(ball(x,1.749,side*.432,.054,.054,.046),cream,0,0,0,true);
      }
    }
    for(let i=1;i<=6;i++){
      const y=deck*i/7;
      pad(i%2?lemon:red,-.714+.208*y/1.59,y,0,.152,.055,.712,.016);
    }
    // 四坡檐屋顶，搭在角柱上，滑道口和梯口中间留空。
    for(let i=0;i<4;i++){
      const corner=(j,r,h)=>point(j===0||j===3?-r:r,h,j<2?-r:r);
      const k=(i+1)%4;
      quad(batch.detail.solid,corner(i,.655,2.457),corner(i,.655,2.527),
        corner(k,.655,2.527),corner(k,.655,2.457),cream);
      quad(batch.detail.solid,corner(i,.655,2.527),corner(i,.106,2.827),
        corner(k,.106,2.827),corner(k,.655,2.527),i%2?red:shade(red,.84));
    }
    pad(lemon,0,2.834,0,.226,.056,.226,.018,false);
    solid(0,2.455,0,1.31,.076,1.31);
    // 由缓入、陡坡和缓出截面围成有底的 U 形滑道。斜盒与截面共用同一条中心线。
    const path=[[.49,deck],[.632,1.513],[.879,1.411],[2.198,.44],[2.43,.317],[2.65,.257],[2.88,.247]];
    const row=([x,y])=>[[-.394,.16],[-.341,.16],[-.306,0],[.306,0],[.341,.16],[.394,.16],
      [.365,-.075],[-.365,-.075]].map(([z,dy])=>point(x,y+dy,z));
    const B=batch.detail.solid;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],p=row(a),q=row(b);
      for(let k=0;k<p.length;k++){
        const n=(k+1)%p.length;
        quad(B,p[k],p[n],q[n],q[k],k===2?blue:k===6?teal:lemon);
      }
      // 模型截面厚度沿竖直方向给出，换算到斜板法线方向。
      const k=(b[0]-a[0])/Math.hypot(b[0]-a[0],b[1]-a[1]);
      const at=([x,y],dy,z)=>[x,y+dy,z];
      span(at(a,-.0375,0),at(b,-.0375,0),.663,.075*k,true);
      for(const s of [-1,1])span(at(a,.057,.354*s),at(b,.057,.354*s),.084,.264*k,true);
    }
    const end=row(path.at(-1));
    for(const [a,b,c,d] of [[0,1,2,7],[2,3,6,7],[3,4,5,6]])quad(B,end[a],end[b],end[c],end[d],lemon);
    for(const s of [-1,1]){
      wire(red,.034,path.map(([x,y])=>[x,y+.159,s*.368]),7);
      pad(ink,2.634,.119,s*.266,.126,.215,.103,.021);
    }
  }

  function swing({rail,wire,pad,lathe}){
    for(const s of [-1,1]){
      const x=s*1.35;
      rail(teal,.067,[[x,.055,-.72],[x,2.33,0],[x,.055,.72]],9);
      rail(ink,.036,[[x,1.19,-.367],[x,1.19,.367]]);
      for(const t of [-1,1])lathe(ink,x,t*.71,[[.018,.12],[.072,.12],[.148,.081]],9);
      pad(lemon,x,2.306,0,.178,.199,.248,.041);
      const a=s*.559;
      for(const t of [-1,1]){
        const b=a+t*.238;
        pad(steel,b,2.291,0,.078,.188,.149,.018,false);
        rail(steel,.016,[[b,.631,0],[b,2.27,0]],6);
        wire(lemon,.024,[[b,.64,0],[b,1.133,0]],6,true);
      }
      pad(dark,a,.598,0,.548,.075,.296,.026);
      pad(s<0?red:lemon,a,.638,0,.535,.047,.286,.016);
    }
    rail(ink,.075,[[-1.466,2.334,0],[1.466,2.334,0]],10);
  }

  function dome({rail,lathe}){
    // 六组锚脚和交错的攀爬杆。下部开口可供小角色穿过。
    const ring=(r,y,turn)=>Array.from({length:6},(_,i)=>{
      const a=i*TAU/6+turn;
      return [Math.cos(a)*r,y,Math.sin(a)*r];
    });
    const feet=ring(.849,.067,0),mid=ring(.727,.545,TAU/12),top=ring(.422,.915,0);
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      rail(teal,.033,[feet[i],mid[i],feet[j]]);
      rail(blue,.031,[mid[i],top[j],mid[j]]);
      rail(red,.031,[top[i],top[j]],6);
      rail(lemon,.032,[top[i],[0,1.077,0]],6);
      for(const [x,y,z] of [feet[i],mid[i],top[i]])lathe(lemon,x,z,[[y-.048,.063],[y+.049,.063]],7);
    }
    lathe(red,0,0,[[1.04,.075],[1.13,.064]],8);
  }

  return function specPlayground(){
    const {L,S}=batch.plot;
    const mat=['#528e94','#72b4ae','#db9663','#e0b459'].map(t=>finish(t,'rubber'));
    // 每格只铺一次，消除旧地垫与同高深色边框的闪烁。
    for(let v=0;v<S;v++)for(let u=0;u<L;u++){
      const edge=!u||!v||u===L-1||v===S-1;
      paintTile(u,v,edge?C(PAL.rubberD):shade(mat[((u>>1)+2*(v>>1))%4],.94+.1*hash2(u,v)));
    }
    const w=Math.min(2.6,L*.34),d=Math.min(2.4,S*.42);
    if(L>=4&&S>=3.2)place('sandpit',1.05+w/2,1.05+d/2,w+.058,d+.058,.74,
      Math.max(w,d)*.53,m=>sandpit(m,w,d));
    const big=L>=9&&S>=5.5;
    // 梯脚到出口的净空检查和搭建使用相同朝向，避免转置后横档平行于梯脚。
    function slideAt(u,v,angle,s){
      const a=u+1.175*s*Math.cos(angle),b=v+1.175*s*Math.sin(angle);
      if(!fits(a,b,4.13*s,1.38*s,2.87*s,angle)||!roomFor(WX(a,b),WZ(a,b),1.47*s,'slide'))return;
      CITYPARTS.group('slide',()=>{
        slide(model(u,v,angle,s));
        discL(u+2.82*s*Math.cos(angle),v+2.82*s*Math.sin(angle),.588*s,.024,C(PAL.rubberD),null,18);
      },'park');
    }
    if(big)slideAt(Math.min(5.4,L*.56),1.66,Math.PI/2,1);
    else if(L>=7&&S>=4)slideAt(L-3.74,S*.54,0,.82);
    if(big)place('swing',L-2.26,2.05,2.96,2.18,2.45,1.45,swing);
    else if(L>=5&&S>=3)place('swing',L-2.04,S*.5,2.96,2.18,2.45,1.45,swing,0,.85);
    if(S>=3.2)place('spring',1.26,S-1.15,1.05,.55,1.07,.52,pony,-.18);
    if(big)place('dome',L-2.26,S-1.68,1.84,1.84,1.15,.91,dome);
    if(S>=4.6&&L>=8)fixtures.benchAt(Math.max(5.4,L*.55),S-.9,Math.PI,{len:1.5,col:PAL.blue});
    fixtures.parkLampAt(L-.7,.7);
    if(L>=8)fixtures.parkLampAt(.7,S-.7);
    if(L>=5&&S>=3.4)gardens.perimeter('fence',.62,{side:2,at:L-3.35,w:1.8});
  };
}
