// 奇遇沿用街景的合批、材质分区和换档。随模型一起运动的细部只在近档烘入。
function EncounterCraft(box,cyl,sph,form,coat){
  const iron=0x485661,trim=0xd3dbd0,ink=0x253339;
  const fine=(finish,paint)=>coat(finish,paint,true);
  const pad=(c,x,y,z,w,h,d,ry=0,rz=0,rx=0)=>form(FORM3.bevel(w,h,d),c,x,y,z,ry,rz,rx);
  function lathe(c,x,y,z,profile,sides=12,ry=0,rz=0,rx=0){
    const rows=profile.map(([v,r])=>[v,r,r]);
    const g=FORM3.loft('y',rows,sides);
    const ends=[rows[0],rows[Math.floor(rows.length/2)],rows[rows.length-1]];
    g.streetFar=FORM3.loft('y',ends,6);
    form(g,c,x,y,z,ry,rz,rx);
  }
  function wire(c,r,points,finish='metal',nearOnly=true){
    const path=points.map(p=>new THREE.Vector3(...p));
    const g=FORM3.tube(path,r,7);
    if(!nearOnly)g.streetFar=FORM3.tube(path,r,4);
    coat(finish,()=>form(g,c,0,0,0),nearOnly);
  }
  // 法向朝前或朝上，可只围合一段，沿用管线的低档轮廓。
  function hoop(c,x,y,z,r,t,up=false,finish='metal',a=0,b=2*Math.PI,nearOnly=false){
    const path=[],n=Math.max(3,Math.ceil(Math.abs(b-a)*(r>.55?4.3:2.7)));
    for(let i=0;i<=n;i++){
      const u=a+(b-a)*i/n,v=r*Math.sin(u);
      path.push([x+r*Math.cos(u),y+(up?0:v),z+(up?v:0)]);
    }
    wire(c,t,path,finish,nearOnly);
  }
  function wheel(x,y,z,r,width,front=false){
    const rot=front?Math.PI/2:0;
    coat('rubber',()=>cyl(0x293538,x,y,z,r,width,rot,Math.PI/2));
    fine('metal',()=>{
      cyl(trim,x,y,z,r*.68,width*1.11,rot,Math.PI/2);
      cyl(iron,x,y,z,r*.52,width*1.18,rot,Math.PI/2);
      cyl(0xe6b461,x,y,z,r*.232,width*1.27,rot,Math.PI/2);
    });
  }
  function trestle(x,h,z,w,d){
    const r=Math.min(.026,h*.05),feet=.405*w;
    for(const s of [-1,1]){
      const v=z+s*d*.39;
      for(const j of [-1,1]){
        const u=x+feet*j;
        wire(iron,r,[[u,r,v+j*r],[u,r*2,v+j*r],[x-feet*j,h-r*2,v+j*r],[x-feet*j,h,v+j*r]],'metal',false);
        fine('rubber',()=>cyl(ink,u,.032,v+j*r,r*1.38,.064));
        fine('metal',()=>box(iron,u,.086,z+j*r,2*r,r*1.46,d*.78));
      }
      fine('metal',()=>cyl(trim,x,h*.5,v,r*1.69,r*4.4,0,0,Math.PI/2));
    }
    coat('metal',()=>box(iron,x,h-.036,z,w*.88,.072,d*.82));
  }
  function bottle(x,y,z,c,h=.32){
    const r=h*.179;
    coat('glass',()=>lathe(c,x,y,z,[[0,r*.82],[.06*h,r],[.57*h,r],[.69*h,r*.46],[.92*h,r*.45],[.955*h,r*.52]],10));
    fine('matte',()=>{
      cyl(0xffedbd,x,y+.339*h,z,r*1.03,h*.246);
      cyl(0xca5442,x,y+.4*h,z,r*1.05,h*.042);
    });
    fine('metal',()=>cyl(0xe7ba53,x,y+.962*h,z,r*.6,h*.076));
  }
  function spill(c,r,seed=0){
    const g=FORM3.loft('y',[[.006,r,r*.835],[.014,r*.986,r*.825],[.02,r*.63,r*.52]],36);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=Math.atan2(p.getZ(i),p.getX(i));
      const k=.84+.076*Math.sin(5*a+seed)+.09*Math.sin(8*a-1)+.05*Math.cos(13*a+.7);
      p.setXYZ(i,k*p.getX(i),p.getY(i),k*p.getZ(i));
    }
    g.computeVertexNormals();
    g.streetFar=FORM3.loft('y',[[.005,r*.835,r*.68],[.016,r*.81,r*.66]],11);
    form(g,c,0,0,0);
    fine('gloss',()=>{
      for(let i=0;i<12;i++){
        const a=2.4*i+seed,d=r*(.77+.058*(i%4));
        sph(c,Math.cos(a)*d,.009,Math.sin(a)*d*.82,r*.046,.008,r*(.024+.02*(i%3)));
      }
    });
  }
  function fascia(x,y,z,w,h,c=iron){
    pad(c,x,y,z,w,h,.04);
    fine('metal',()=>{
      for(const s of [-1,1]){
        box(trim,x,y+s*h*.414,z+.021,.916*w,.024*h,.004);
        for(const j of [-1,1])cyl(ink,x+j*.444*w,y+s*h*.32,z+.021,.012,.007,0,0,Math.PI/2);
      }
    });
  }
  function grille(x,y,z,w,h,n){
    fine('metal',()=>{
      for(let i=0;i<n;i++)box(ink,x,y+h*((i+.5)/n-.5),z,w,h*.46/n,.009,0,0,.25);
    });
  }
  function valise(c,w,h,d){
    coat('cloth',()=>pad(c,0,0,0,w,h,d));
    fine('wood',()=>{
      for(const s of [-1,1]){
        box(0x5a3a2a,s*w*.32,0,0,.039,h+.012,d+.012);
        for(const j of [-1,1])pad(0x664738,s*(w/2-.04),0,j*(d/2-.041),.083,h+.006,.086);
      }
      box(0x5d412f,0,h*.14,0,w+.005,.018,d+.006);
    });
    fine('metal',()=>{
      for(const s of [-1,1]){
        box(0xebb660,s*w*.32,h*.094,d*.5+.008,.058,.071,.013);
        box(ink,s*w*.32,h*.102,d*.5+.016,.016,.031,.006);
      }
      wire(ink,.013,[[-.074,0,d*.5],[-.067,-.02,d*.5+.041],[.067,-.02,d*.5+.041],[.074,0,d*.5]]);
    });
  }
  function speaker(x,y,z,r){
    for(const [t,c,h] of [[1,0x152433,.015],[.933,0x52616d,.022],[.807,0x1b2531,.024],[.539,0x344455,.03],[.291,0x131a23,.042]]){
      cyl(c,x,y,z+h,r*t,.02,0,0,Math.PI/2);
    }
    fine('metal',()=>{
      for(const s of [-1,1])for(const j of [-1,1])box(trim,x+r*.806*s,y+r*.806*j,z+.007,.014,.012,.018);
    });
  }
  function speakerBox(x,y,z,w,h,d,c){
    const r=Math.min(w*.198,h*.317);
    pad(c,x,y,z,w,h,d);
    for(const s of [-1,1]){
      speaker(x+s*w*.251,y-h*.062,z+d*.5,r);
      pad(ink,x+s*w*.337,y-h*.49,z,w*.133,.045,d*.681);
    }
    fine('metal',()=>{
      box(iron,x,y+h*.362,z+d*.5,w*.681,h*.112,.017);
      for(let i=0;i<5;i++)cyl(i?trim:0xda813a,x+w*(i-2)*.113,y+h*.362,z+d*.5+.012,h*.045,.023,0,0,Math.PI/2);
      wire(iron,.018,[[x-w*.224,y+h*.5,z],[x-w*.203,y+h*.592,z],[x+w*.203,y+h*.592,z],[x+w*.224,y+h*.5,z]]);
    });
  }
  // 台面、周转筐与饮料按配方尺寸共用，不把角色、文字和活动关节烘进静态底座。
  function cart(x,z,w,h,d,base,edge=0xe9d6a2){
    const r=Math.min(d*.132,h*.134);
    coat('metal',()=>{
      pad(base,x,h*.545,z,w*.968,h*.778,d*.968);
      pad(edge,x,h-.045,z,w,.09,d);
      pad(iron,x,h*.176,z,w*.984,h*.054,d*.981);
    });
    for(const s of [-1,1]){
      for(const j of [-1,1])wheel(x+s*w*.44,r,z+j*d*.341,r,w*.056);
      fine('metal',()=>{
        pad(iron,x+s*w*.484,h*.561,z,.018,h*.552,d*.821);
        pad(base,x+s*w*.493,h*.561,z,.016,h*.521,d*.785);
        box(edge,x+s*w*.499,h*.671,z,.015,.032,d*.318);
      });
    }
  }
  function crate(x,y,z,w,h,d,c,wood=false){
    const finish=wood?'wood':'plastic';
    coat(finish,()=>{
      pad(c,x,y+h*.088,z,w,h*.176,d);
      for(const s of [-1,1]){
        for(const j of [-1,1])box(c,x+s*(w*.5-.022),y+h*.51,z+j*(d*.5-.022),.044,h*.96,.044);
        for(let i=0;i<3;i++){
          const cy=y+h*(.27+i*.311);
          box(c,x,cy,z+s*(d*.5-.015),w,h*.216,.03);
          box(c,x+s*(w*.5-.015),cy,z,.03,h*.216,d);
        }
      }
    });
    fine('metal',()=>{
      for(const s of [-1,1])for(const j of [-1,1])box(iron,x+s*(w*.5-.047),y+h*.881,z+j*d*.5,.022,.02,.006);
    });
  }
  function cup(x,y,z,c,h=.205,lid=ink){
    const r=h*.332;
    coat('matte',()=>lathe(c,x,y,z,[[0,r*.74],[h*.895,r],[h*.934,r*.912]],10));
    fine('plastic',()=>{
      cyl(lid,x,y+h*.955,z,r*1.102,h*.089);
      cyl(0xb87b51,x,y+h*.522,z,r*.951,.235*h);
      cyl(0xffe8ba,x,y+h*.483,z,r*.966,.054*h);
    });
  }
  function controls(x,y,z,w,h){
    pad(ink,x,y,z,w,h,.04);
    fine('glass',()=>pad(0x5eabb2,x,y+.131*h,z+.021,.787*w,.471*h,.014));
    fine('plastic',()=>{
      for(let i=0;i<3;i++)cyl([0xb4d591,0xf7b653,0xc84c46][i],x+(i-1)*.261*w,y-h*.256,z+.029,Math.min(.078*w,.114*h),.021,0,0,Math.PI/2);
      for(const s of [-1,1])box(0xe4f8d4,x+s*w*.161,y+.118*h,z+.03,.172*w,h*.059,.006,0,s*.278);
    });
  }
  function cone(x,y,z,h,c){
    const r=h*.274;
    pad(ink,x,y+h*.046,z,h*.637,h*.092,h*.637);
    coat('plastic',()=>{
      lathe(c,x,y,z,[[h*.087,r],[h*.169,.911*r],[h*.961,.191*r],[h,.223*r]]);
      lathe(0xf7e6ca,x,y,z,[[h*.4,.727*r],[h*.553,.573*r]]);
    });
  }
  return {fine,pad,lathe,wire,hoop,wheel,trestle,bottle,spill,fascia,grille,valise,cart,crate,cup,controls,cone,speaker,speakerBox};
}

const encounterPet=makeModel=>(name,fur,ear,collar)=>makeModel(name,(box,cyl,sph,form,coat)=>{
  coat('fur',()=>{
    form(FORM3.loft('z',[[-.28,.043,.059],[-.208,.14,.12],[-.06,.123,.101],
      [.134,.138,.142],[.187,.109,.126,0,.023],[.232,.076,.083,0,.056]],10),
      fur,0,.235,0);
    sph(fur,0,.352,.221,.132,.143,.136);
    sph(0xffebc5,0,.321,.374,.093,.06,.083);
    for(const s of [-1,1]){
      form(FORM3.loft('y',[[-.104,.021,.027,.018*s],[-.048,.039,.069,.011*s],
        [.036,.044,.055],[.066,.019,.027]],8),ear,.101*s,.391,.204);
      for(const t of [-1,1]){
        sph(fur,.085*s,.174,t*.167,.052,.108,.062);
        cyl(fur,.085*s,.091,t*.167,.035,.12);
        sph(0xffe7c4,.085*s,.033,t*.167+.017,.049,.033,.064);
      }
    }
    form(FORM3.loft('y',[[0,.037,.037],[.067,.032,.032,.036,.034],
      [.151,.025,.025,.055,.042],[.181,.014,.014,.032,.02]],8),ear,0,.275,-.242);
  });
  for(const s of [-1,1]){
    sph(0x301d17,.06*s,.38,.338,.016,.022,.014);
    sph(0xfffaea,.054*s,.387,.351,.006,.007,.005);
  }
  sph(0x251925,0,.348,.453,.033,.024,.016);
  coat('cloth',()=>cyl(collar,0,.299,.187,.141,.042,0,0,.16));
  cyl(0xf3c551,0,.253,.333,.021,.008,0,0,Math.PI/2);
});

function encounterGlass(width,height,depth,tint,opacity){
  const mat=SURFACE3.apply(new THREE.MeshStandardMaterial({color:tint,roughness:.17,transparent:true,
    opacity,depthWrite:false}),'glass');
  return new THREE.Mesh(RIG.boxG(width,height,depth),mat);
}
