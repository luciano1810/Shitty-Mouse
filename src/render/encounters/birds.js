const encounterPart=StreetModels.modelFactory('区域奇遇 · ');

const EncounterBirds = (() => {
  'use strict';
  const P=Math.PI;
  // ---- 精细可动鸟类骨架（白鹭 / 鸽子 / 海鸥，含独立振翅与步态/啄食动作） ----
  // 远处保留头颈、翼尖和尾羽的轮廓，省略眼圈、分趾和小覆羽。
  function tapered(axis,rows,sides=9){
    const mesh=FORM3.loft(axis,rows,sides);
    const mid=rows[Math.floor(rows.length/2)];
    mesh.streetFar=FORM3.loft(axis,[rows[0],mid,rows.at(-1)],5);
    return mesh;
  }
  function tail(form,col,w,length,y,z){
    for(let i=-2;i<=2;i++){
      const l=length*(1-.09*Math.abs(i));
      form(tapered('z',[[-l,.011*w,.004*w],[-l*.72,w*.109,.017*w],[0,.067*w,.021*w]],6),
        col,i*w*.065,y-.003*Math.abs(i),z,-i*.127,0,-.116);
    }
  }
  function toes(form,col,x,y,z,length,r){
    for(let i=-1;i<=1;i++){
      form(FORM3.loft('z',[[0,r,r],[length*.68,r*.79,r*.71],[length,.001,.001]],5),
        col,x,y,z,i*.51);
    }
  }
  function flightFeathers(key,s,span,chord,plume,tip){
    return encounterPart(key,(_box,_cyl,_sph,form)=>{
      // Ascending stations on either wing preserve the outward normals.
      const rows=[[0,.04,.32,0,0],[.22,.079,.52,.035,.046],[.55,.06,.46,.022,.021],
        [.78,.032,.27,-.023,-.11],[.95,.009,.042,-.085,-.21]];
      if(s<0)rows.reverse();
      const skin=FORM3.loft('x',rows.map(([u,h,w,y,z])=>[s*(u-.475)*span,h*chord,w*chord,y*chord,z*chord]),10,.86,
        (i,x,y)=>{const k=.95+.14*x+.09*y;return [k,k,k];});
      skin.streetFar=FORM3.loft('x',[rows[0],rows[2],rows.at(-1)].map(
        ([u,h,w,y,z])=>[s*(u-.475)*span,h*chord,w*chord,y*chord,z*chord]),6);
      form(skin,plume,s*span*.475,0,0);
      for(let i=0;i<6;i++){
        const len=(.225+i*.018)*span;
        const g=FORM3.loft('x',[[-.5*len,.009*chord,.026*chord],[0,.026*chord,.095*chord],
          [.5*len,.009*chord,.026*chord]],8);
        if(i<5)g.streetFar=false;
        form(g,i>3?tip:plume,s*(.405+.073*i)*span,-(.025+.008*i)*chord,
          (-.45+.042*i)*chord,s*(.56-.077*i),-s*.063);
      }
    });
  }
  function makeGoose(){
    const g=new THREE.Group(),beak=0xdf842d;
    g.name='白鹅';
    g.body=encounterPart('白鹅躯干',(box,cyl,sph,form,coat)=>coat('fur',()=>{
      form(tapered('z',[[-.326,.045,.04,0,.061],[-.18,.155,.13],[.034,.178,.157],
        [.183,.138,.134,0,.032],[.261,.075,.077,0,.068]],12),0xe6e4da,0,.282,0);
      tail(form,0xc6d6cf,.241,.091,.326,-.276);
    }));
    g.neck=new THREE.Group();g.neck.position.set(0,.352,.18);
    g.neck.add(encounterPart('白鹅颈喙',(box,cyl,sph,form,coat)=>{
      coat('fur',()=>{
        form(tapered('y',[[-.066,.091,.091],[.049,.074,.081],[.163,.054,.053,0,.015],
          [.257,.047,.046],[.367,.061,.06,0,-.041]],10),0xe7e6db,0,0,0);
        sph(0xeceae1,0,.369,.061,.088,.088,.106);
      });
      coat('eye',()=>{
        for(const s of [-1,1]){
          sph(0x1f2728,s*.073,.382,.102,.013,.017,.015);
          sph(0xfaf2e7,s*.083,.389,.105,.005,.006,.006);
        }
      });
      form(tapered('z',[[.131,.039,.038],[.179,.052,.027,0,-.009],[.252,.04,.012,0,-.019]],9),beak,0,.36,0);
      sph(beak,0,.391,.147,.034,.031,.031);
    }));
    g.add(g.body,g.neck);
    for(const s of [-1,1]){
      const wing=new THREE.Group(),leg=new THREE.Group();
      wing.position.set(.149*s,.326,.066);
      wing.add(flightFeathers('白鹅翅膀'+s,s,.483,.199,0xd4dcd6,0xbdc7c6));
      leg.position.set(.082*s,.209,-.023);
      leg.add(encounterPart('白鹅蹼足',(box,cyl,sph,form)=>{
        form(tapered('y',[[-.188,.017,.018],[-.117,.024,.02,0,.021],[.026,.037,.031]],8),beak,0,0,0);
        form(tapered('z',[[-.037,.017,.008],[.015,.028,.014],[.101,.064,.008]],8),beak,0,-.19,0);
        toes(form,beak,0,-.191,.021,.112,.011);
      }));
      g[s<0?'wingL':'wingR']=wing;
      g[s<0?'legL':'legR']=leg;
      g.add(wing,leg);
    }
    return g;
  }
  function makeArticulatedBird(style='egret'){
    const g=new THREE.Group();
    if(style==='goose')return makeGoose();
    if(style==='egret'){
      g.name='精细白鹭';
      // 优雅流线型白羽躯干 + 分层尾羽
      const body=encounterPart('白鹭躯干',(box,cyl,sph,form)=>{
        form(tapered('z',[[-.365,.04,.029,0,-.024],[-.19,.123,.103],[0,.156,.142],
          [.154,.132,.134,0,.018],[.263,.067,.086,0,.042],[.294,.021,.041,0,.05]],12),0xd5dcd7,0,.64,0);
        tail(form,0xa7bac9,.297,.22,.614,-.235);
      });
      const neck=new THREE.Group();
      neck.position.set(0,.70,.20);
      const neckMesh=encounterPart('白鹭长颈',(box,cyl,sph,form,coat)=>{
        form(tapered('y',[[-.036,.077,.08],[.103,.059,.063,0,-.068],
          [.194,.047,.049,0,-.066],[.32,.041,.047,0,.012],[.438,.037,.04,0,.056],
          [.546,.04,.041,0,.025],[.598,.047,.05,0,-.039]],10),0xd5dcd7,0,0,0);
        sph(0xdce0dd,0,.60,.06,.078,.068,.105);
        for(const side of [-1,1]){
          form(tapered('z',[[-.174,.002,.001],[-.103,.011,.009],[0,.018,.027]],6),
            0xe4edf4,.022*side,.636,-.004,-side*.09,0,-.225);
          coat('eye',()=>{
            sph(0xf6c34e,side*.064,.613,.101,.014,.022,.023);
            sph(0x16191f,side*.073,.614,.104,.011,.014,.015);
            sph(0xffffff,side*.081,.619,.109,.004,.004,.004);
          });
        }
        form(tapered('z',[[.109,.036,.021],[.18,.021,.017],[.35,.001,.001,0,-.013]],7),0xf29f24,0,.597,0);
        form(tapered('z',[[.12,.029,.01],[.2,.018,.008],[.336,.001,.001]],6),0xc4741e,0,.58,0);
      });
      neck.add(neckMesh);
      // 独立左/右展开羽翼（带翼尖飞羽层次）
      const wingL=new THREE.Group();wingL.position.set(-.13,.68,.02);
      wingL.add(flightFeathers('白鹭左翼',-1,.78,.245,0xc6d0d9,0x91a7ba));
      const wingR=new THREE.Group();wingR.position.set(.13,.68,.02);
      wingR.add(flightFeathers('白鹭右翼',1,.78,.245,0xc6d0d9,0x91a7ba));
      function leg(x){
        const root=new THREE.Group();
        root.position.set(x,.54,-.02);
        root.add(encounterPart('白鹭小腿',(box,cyl,sph,form)=>{
          form(tapered('y',[[-.525,.009,.01,0,-.028],[-.293,.012,.012,0,.029],
            [-.269,.018,.019,0,.031],[-.249,.014,.014,0,.03],[.03,.019,.021]],7),0x303841,0,0,0);
          toes(form,0xe89b2d,0,-.526,.024,.124,.011);
        }));
        return root;
      }
      const legL=leg(-.07),legR=leg(.07);
      g.neck=neck;g.wingL=wingL;g.wingR=wingR;g.legL=legL;g.legR=legR;g.body=body;
      g.add(body,neck,wingL,wingR,legL,legR);
      return g;
    }
    const isGull=style==='gull';
    g.name=isGull?'精细海鸥':'精细广场鸽';
    const bodyCol=isGull?0xd2dbdc:0xdbe2ea,headCol=isGull?0xe2e5df:0x7c8e9e,wingCol=isGull?0x98aebf:0x6b7c8d;
    const body=encounterPart(style+'_躯干',(box,cyl,sph,form)=>{
      form(tapered('z',[[-.186,.029,.023,0,.012],[-.095,.083,.062],
        [.02,.102,.085],[.112,.072,.078,0,.014],[.16,.029,.043,0,.032]],11),bodyCol,0,.14,0);
      tail(form,wingCol,.19,isGull?.17:.138,.151,-.103);
      const foot=isGull?0xdd8738:0xb56058;
      for(const side of [-1,1]){
        const x=side*.041;
        form(tapered('y',[[.008,.006,.006,0,-.019],[.037,.007,.006,0,.012],[.091,.008,.009]],6),foot,x,0,0);
        toes(form,foot,x,.008,.015,.047,.006);
        if(isGull)form(tapered('z',[[0,.006,.003],[.032,.021,.004],[.039,.017,.002]],6),foot,x,.008,.016);
      }
    });
    const neck=new THREE.Group();neck.position.set(0,.19,.11);
    neck.add(encounterPart(style+'_头',(box,cyl,sph,form,coat)=>{
      form(tapered('y',[[-.054,.062,.051],[-.011,.061,.057],[.035,.048,.044]],8),
        isGull?0xe9edf2:0x3d7274,0,0,.002);
      sph(headCol,0,.04,.02,.062,.058,.068);
      const tip=isGull?.164:.123;
      form(tapered('z',[[.064,.022,.013],[.087,.018,.011],[tip-.009,.007,.006],[tip,.001,.001,0,-.007]],7),
        isGull?0xffa52a:0x645560,0,.031,0);
      if(!isGull)sph(0xe6ded3,0,.043,.079,.014,.009,.012);
      for(const side of [-1,1])coat('eye',()=>{
        sph(isGull?0x505261:0xe7a348,side*.05,.051,.052,.009,.015,.014);
        sph(0x16191f,side*.055,.051,.053,.008,.011,.01);
        sph(0xffffff,side*.06,.055,.056,.003,.003,.003);
      });
    }));
    const wingL=new THREE.Group();wingL.position.set(-.09,.17,0);
    const wingR=new THREE.Group();wingR.position.set(.09,.17,0);
    const span=isGull?.355:.285,tip=isGull?0x222831:0x485467;
    wingL.add(flightFeathers(style+'_左翼',-1,span,.14,wingCol,tip));
    wingR.add(flightFeathers(style+'_右翼',1,span,.14,wingCol,tip));
    g.neck=neck;g.wingL=wingL;g.wingR=wingR;g.body=body;
    g.add(body,neck,wingL,wingR);
    return g;
  }

  function animateBird(bird,t,phase,flying,wading=false,spread=flying?1:0){
    if(!bird)return;
    const open=clamp(spread,0,1),fold=1-open;
    const flap=Math.sin(t*13.5+phase)*.78+.12;
    const rustle=Math.max(0,Math.sin(t*2.1+phase*1.7)-.72)*.8;
    // 鸟喙沿局部 +Z。收翅时翼尖向尾部叠放，羽缘覆盖体侧。
    const length=open+fold*(bird.legL?.61:.82),yaw=fold*(1.54-rustle);
    const roll=flap*open+.104*fold;
    bird.wingL.rotation.set(-.78*fold,-yaw,roll,'YXZ');
    bird.wingR.rotation.set(-.78*fold,yaw,-roll,'YXZ');
    bird.wingL.scale.set(length,1,1-.26*fold);bird.wingR.scale.copy(bird.wingL.scale);
    const peck=Math.max(0,Math.sin(t*1.6+phase*2.3)-.55)*1.8;
    bird.neck.rotation.x=.55*open+peck*fold;
    bird.neck.rotation.y=Math.sin(t*1.9+phase)*.48*fold;
    if(bird.legL){
      const stride=wading?Math.sin(t*3.8+phase)*.38*fold:0;
      bird.legL.rotation.x=1.32*open+stride;
      bird.legR.rotation.x=1.32*open-stride;
    }
  }
  function scope(binocular){
    return encounterPart(binocular?'湿地双筒镜':'湿地长焦镜',(box,cyl,sph,form,coat)=>{
      for(let i=0;i<3;i++){
        const a=i*P*2/3,x=.316*Math.sin(a),z=.316*Math.cos(a);
        const rod=FORM3.tube([new THREE.Vector3(x,.029,z),new THREE.Vector3(0,.917,0)],[.015,.024],6);
        coat('metal',()=>form(rod,0x59666d,0,0,0));
        sph(0x2b353a,x,.025,z,.033,.025,.033);
      }
      cyl(0x243140,0,.924,0,.083,.092);
      box(0x283642,0,1.032,-.146,.232,.17,.135);
      for(const x of binocular?[-.079,.079]:[0]){
        const r=binocular?.067:.107,len=binocular?.328:.523;
        cyl(binocular?0x324343:0xe5e3d5,x,1.05,len*.5-.103,r,len,0,0,P/2);
        for(const z of [-.085,len*.58-.1,len-.123])cyl(0x222c36,x,1.05,z,r*1.057,.044,0,0,P/2);
        coat('glass',()=>cyl(0x327c94,x,1.05,len-.099,r*.847,.009,0,0,P/2));
        cyl(0x171f29,x,1.057,-.234,r*.53,.046,0,0,P/2);
      }
    });
  }

  return {makeArticulatedBird, animateBird,scope};
})();
