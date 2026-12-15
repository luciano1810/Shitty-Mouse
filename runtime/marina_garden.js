// 帆影汇 · 海风花园。全楼只有一套露台模型，留在裙楼的共同外壳上。
// 平面占位、近身接触、损坏和外景使用同一份米制布置。y 从四楼踏面开始。
const TIDE_MARINA_GARDEN=(()=>{
  'use strict';
  const form=TIDE_MARINA_FORM,PI=Math.PI,tau=2*PI,{sin,cos}=Math;
  const floor=3,base=form.storey*floor+.012;
  const sand=0xe5d7b9,ivory=0xffefd1,wood=0xad724a,darkWood=0x674432,bronze=0xb9824e,
    navy=0x173e48,teal=0x206b65,black=0x213538,gold=0xf7ba6a,amber=0xffd591;
  const flowers=[0xcd4d51,0xfcac53,0xf4d9a2,0xb85979,0xe66342];
  const leaves=[0x245746,0x44805b,0x6b9755,0x97b055,0x477662,0x839b49];
  const shades=[0xcd563a,0x237d78,0xe3aa43,0x244c64,0xbd5941];
  const layouts=[],owners=[];
  let garden=null,night=null;
  const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function add(role,kind,x,z,w=1,d=1,yaw=0,style=0){
    for(const u of [x+.06,x+w-.06])for(const v of [z+.06,z+d-.06])
      if(!form.inside(2,u,v,.25))return;
    layouts.push({role,kind,x,z,w,d,yaw,style,cx:x+w/2,cz:z+d/2});
  }
  // 南北两片木甲板留出贯穿东西门的五米观景轴。海侧的桌组错开一米，
  // 中间是面向海峡的步道。北侧轨道观景廊和通向站厅屋顶的开口完全留空。
  add('bar','minibar',64,2,5,2);
  for(const [x,z,i] of [[64,6,0],[69,7,1],[64,11,3],[69,12,2],
    [64,23,1],[69,24,0],[64,27,2],[69,28,3],[3,8,1],[3,26,4],
    [10,34,2],[60,34,1]])add('cafe','diningtable',x,z,3,3,(i-1)*.11,i);
  for(const [i,[x,z]] of [[61,2],[70,4],[62,14],[67,14],[62,21],[69,21],[62,31],[68,32],
    [58,1],[3,4],[4,13],[3,22],[4,31],[14,35],[30,35],[42,35],[55,35]].entries())
    add('tree','planter',x,z,2,2,0,i);
  for(const [x,z,dir] of [[17,35,0],[21,35,0],[26,35,0],[46,35,0],[50,35,0],
    [65,32,0]])add('seat','bench',x,z,3,1,dir);
  for(const [x,z] of [[64,15],[64,21],[6,15],[6,21],[33,36],[41,36],[66,33]])
    add('light','lampitem',x,z);
  for(const z of [15,21])add('scope','telescope',72,z);
  // 花池在直线段连续布置。弧段按幕墙在花池中心的切向旋转。
  for(const x of [1,73])for(const z of (x===1?[6,9,12,22,25,28]:[8,11,14,22,25,28]))
    add('border','planter',x,z,1,z===14?2:3,PI/2);
  for(const x of [18,21,24,27,30,42,45,48,51,54])add('border','planter',x,37,3,1);
  for(const x of [6,9])add('border','planter',x,1,3,1);
  const rim=form.contour(2);
  function tangent(x,z){
    let dist=Infinity,yaw=0,last=rim.at(-1);
    for(const next of rim){
      const dx=next[0]-last[0],dz=next[1]-last[1],u=x-last[0],v=z-last[1];
      const f=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz)));
      const r=Math.hypot(u-dx*f,v-dz*f);
      if(r<dist){dist=r;yaw=Math.atan2(-dz,dx)}
      last=next;
    }
    return yaw;
  }
  for(const [x,z] of [[2,3],[4,2],[69,2],[72,5],[73,32],[71,34],[68,35],
    [65,36],[58,37],[15,37],[8,35],[6,34],[2,32]])
    add('curve','planter',x,z,1,1,tangent(x+.5,z+.5));

  function plan({put,zone,plaque}){
    zone('海风花园 · 咖啡吧',61,0,14,16,',');
    zone('临海观景台',61,16,14,5,',');
    zone('海峡露天茶座',61,21,14,18,',');
    zone('南岸木栈廊',8,33,53,6,',');
    zone('西翼树荫庭',0,2,8,33,'c');
    for(const [i,a] of layouts.entries()){
      const obj=put(a.kind,a.x,a.z,a.w,a.d,{fixture:true,gardenIndex:i,gardenRole:a.role,flip:a.yaw===PI});
      if(a.role==='bar')obj.store='海风咖啡吧';
    }
    plaque(59.92,18.5,-1,0,'海风花园　·　观海咖啡','ROOF GARDEN    /    CAFÉ',0x255351);
    plaque(8.08,18.5,1,0,'树荫庭','WEST GARDEN',0x255351,2.64);
    plaque(37.5,32.91,0,-1,'南岸木栈廊','SOUTH PROMENADE',0x255351,2.76);
  }

  // 每个构件的实体由建模时相同的平移、转角和高度变换。室内离场时不复制网格。
  function contact(k,x,z,w,d,lo,hi,disc=false){
    const m=k.matrix.elements;
    k.owner.hulls.push([m[12]+x*m[0]+z*m[8],m[14]+x*m[2]+z*m[10],
      w,d,m[13]+lo,m[13]+hi,Math.atan2(m[8],m[0]),disc]);
  }
  function attach(p){
    for(const o of p.objs){
      if(o.gardenIndex==null)continue;
      const parts=owners[o.gardenIndex];
      if(!parts)continue;
      const remove=()=>{
        if(parts.string)CITYPARTS.remove(parts.string);
        CITYPARTS.remove(parts);
      };
      if(o.broken){remove();continue}
      // 临时房间的碎片会被直接丢弃。外壳的几何区间须用可恢复的破坏记录，
      // 换层后仍保持损伤，重新开始游戏时 CITYPARTS.reset 会一起还原。
      o.beforeBreak=remove;
      CONTACT3.resetParts(o);
      for(const [x,z,w,d,lo,hi,yaw,disc] of parts.hulls)
        CONTACT3.record(o,p.x0+x,p.y0+z,w,d,p.surfaceY+lo,p.surfaceY+hi,yaw,disc);
      CONTACT3.room(p).object(o);
    }
  }

  // 交错窄木板收成椭圆，和玻璃栏杆之间仍是石质步道。板面只作饰面，
  // 不向地面查询登记额外高度或碰撞层。
  function timberDeck(k){
    const colors=[0xb47a4c,0xbc845c,0xae724a,0xc68c61,0xb88259,0xc08a63];
    function island(x,z,rx,rz,yaw){
      const n=Math.ceil(2*rz/.222);
      const edge=v=>rx*Math.sqrt(Math.max(0,1-v*v/(rz*rz)));
      k.at(x,0,z,yaw,()=>{
        for(let i=0;i<n;i++){
          const a=rz*(i*2/n-1)+.006,b=rz*((i+1)*2/n-1)-.006,A=edge(a),B=edge(b);
          // 错位接缝不穿到板边之外。
          const joint=i%3===0?.32:i%3===1?.71:.52;
          for(const [left,right] of [[-1,joint*2-1],[joint*2-1,1]]){
            const h=.006;
            k.panel([[left*A+.004,h,a],[left*B+.004,h,b],[right*B-.004,h,b],[right*A-.004,h,a]],
              [0,1,0],.009,colors[(i*7+(left===-1?0:2))%colors.length],'wood');
          }
        }
        const at=i=>[rx*cos(tau*i/56),.008,rz*sin(tau*i/56)];
        for(let i=0;i<56;i++)k.beam(at(i),at(i+1),.018,bronze,'metal',true);
      });
    }
    island(67.85,9.6,5.64,6.02,-.045);
    island(67.9,27.23,5.73,6.07,.091);
    island(4.06,9.51,2.91,5.41,0);
    island(4.03,26.51,2.96,5.46,0);
    island(22.9,35.84,12.49,2.32,0);
    island(50.9,35.8,10.67,2.32,0);
  }

  // 同一棵树采用不同尺寸与朝向的多层枝冠。叶簇与开花地被复用小型网格，
  // 一次全楼合批，不给每片叶子单独创建 Mesh。
  const plants=new Map();
  function sprig(k,name,x,y,z,w,h,d,color,yaw=0,roll=0){
    let geo=plants.get(name);
    if(!geo){
      const pts=[],rgb=[],index=[],rand=random(81961);
      function addPoint(x,y,z,t){
        pts.push(x,y,z);rgb.push(t,t*.98,t*.91);return pts.length/3-1;
      }
      if(name==='crown'){
        const n=9;
        for(let j=0;j<=5;j++){
          const v=PI*(j/5-.5),r=cos(v)*.47;
          for(let i=0;i<n;i++){
            const a=(i+j*.31)*tau/n,R=r*(.85+.27*rand());
            const o=addPoint(cos(a)*R,.49*sin(v)+r*.19*(rand()-.5),sin(a)*R,
              .59+.38*j/5+.18*rand());
            if(j){
              const f=i===n-1?o+1-n:o+1;
              index.push(o-n,o,f,o-n,f,f-n);
            }
          }
        }
      }else{
        const bloom=name==='bloom';
        for(let i=0;i<(bloom?7:11);i++){
          const a=i*2.4+rand()*.35,v=.38+rand()*.6;
          const dx=cos(a),dz=sin(a),spread=.14+.36*rand(),width=bloom?.128:.075;
          const q=addPoint(dx*.078,0,dz*.078,.45);
          addPoint(dx*spread*.5-dz*width,v*.62,dz*spread*.5+dx*width,.87);
          addPoint(dx*spread*.5+dz*width,v*.62,dz*spread*.5-dx*width,.73);
          addPoint(dx*spread,v*(bloom?.84:.95),dz*spread,1.13);
          index.push(q,q+1,q+2,q+2,q+1,q+3);
          if(bloom){
            const b=addPoint(dx*spread-.119,v*.89,dz*spread-.083,1.13);
            addPoint(dx*spread+.109,v*.93,dz*spread-.113,.94);
            addPoint(dx*spread+.114,v*.87,dz*spread+.109,1.11);
            addPoint(dx*spread-.115,v*.91,dz*spread+.087,1.03);
            index.push(b,b+2,b+1,b,b+3,b+2);
          }
        }
      }
      geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
      geo.setIndex(index);geo.computeVertexNormals();plants.set(name,geo);
    }
    k.piece(geo,TIDE_KIT.frame(x,y,z,yaw,0,roll).scale(new THREE.Vector3(w,h,d)),color,'matte');
  }
  function tree(k,a,r){
    const style=a.style%5,flowering=style===2||style===4;
    k.cyl(0,.213,0,.826,.426,sand,'stone',0,0,1.09);
    k.cyl(0,.416,0,.91,.042,bronze);
    k.cyl(0,.459,0,.944,.078,wood,'wood');
    k.cyl(0,.519,0,.706,.061,darkWood,'wood');
    k.cyl(0,.534,0,.654,.053,0x4d402e,'stone');
    contact(k,0,0,1.86,1.86,.007,.55,true);
    const high=2.24+.23*r(),sway=r()*.15-.075;
    k.beam([0,.47,0],[sway,1.62,.031],.137,darkWood,'wood');
    k.beam([sway,1.51,.031],[sway*2,high,0],.089,wood,'wood');
    contact(k,0,0,.27,.27,.5,high,true);
    for(let i=0;i<10;i++){
      const angle=i*tau/10,dx=cos(angle),dz=sin(angle);
      sprig(k,'fern',dx*.43,.55,dz*.43,.59,.34+.24*r(),.6,leaves[(style+i)%6],angle);
      if(i%3===0)sprig(k,'bloom',dx*.4,.68,dz*.4,.46,.33,.5,flowers[style],angle);
    }
    for(let i=0;i<9;i++){
      const angle=i*2.4+a.style,dx=cos(angle),dz=sin(angle);
      const len=i===8?.155:.57+r()*.31,v=Math.min(3,high+.072*i-.11+r()*.21);
      const end=[len*dx,v,len*dz],elbow=[len*.56*dx,1.8+i*.064,len*.49*dz];
      k.beam([sway,1.44+i*.064,0],elbow,.055,0x77533d,'wood');
      k.beam(elbow,end,.035,wood,'wood');
      const tint=leaves[(i+style)%leaves.length],bloom=flowering&&(i===3||i===6);
      sprig(k,'crown',end[0],v+.196,end[2],1.17+r()*.41,.889+r()*.153,1.11+r()*.35,
        bloom?(style===2?0xe08b71:0xbe6176):tint,angle,.22*dx);
      sprig(k,'crown',end[0]*1.19,v+.02,end[2]*1.19,.75,.52,.64,leaves[(i+2)%6],-angle);
    }
  }
  function border(k,a,r){
    const length=a.role==='curve'?1.27:Math.max(a.w,a.d)-.06,style=(a.x+a.z)%5;
    k.box(0,.205,0,length,.393,.72,style%2?navy:sand,'stone');
    k.box(0,.438,0,length+.026,.094,.794,wood,'wood');
    k.box(0,.492,0,length-.135,.034,.622,0x4c3c2b,'stone');
    contact(k,0,0,length,.766,.012,.525);
    for(const s of [-1,1])k.box(0,.361,s*.365,length-.12,.023,.015,amber,'emit');
    const n=Math.round(length/.287);
    for(let i=0;i<n;i++){
      const x=((i+.5)/n-.5)*(length-.17),z=i%2?.112:-.102;
      const h=.375+.29*r();
      sprig(k,'crown',x,.558,z,.55,h*.88,.51,leaves[(i+style)%6],i*.5);
      sprig(k,'fern',x,.49,-z,.52,h+.132,.52,leaves[(style+2)%6],i);
      if(i%3!==2)sprig(k,'bloom',x,.678,z,.394,h*.71,.392,flowers[style],i*.3);
    }
  }
  function parasol(k,color,radius){
    const n=12;
    k.cyl(0,1.406,0,.037,2.812,wood,'wood');
    k.cyl(0,2.02,0,.061,.144,bronze);
    k.cyl(0,2.912,0,.059,.154,bronze);
    contact(k,0,0,.089,.089,.03,2.88,true);
    // 缝线下弯，外缘略起伏。薄布面和支肋共用相同的放样点。
    function point(i,t){
      const a=tau*i/n,hem=i%1!==0;
      const u=t*radius*(hem?.961:1);
      return [u*cos(a),2.882-.67*t**.744-(hem?.056*t:0),u*sin(a)];
    }
    for(let i=0;i<n;i++){
      const tint=i%3===0?ivory:color;
      for(const j of [i,i+.5]){
        const l=point(j,1),r=point(j+.5,1),a=point(j,.42),b=point(j+.5,.42);
        k.panel([[0,2.882,0],b,a],[0,1,0],.013,tint,'cloth');
        k.panel([a,b,r,l],[0,1,0],.013,tint,'cloth');
        k.panel([l,r,[r[0],r[1]-.103,r[2]],[l[0],l[1]-.103,l[2]]],
          [cos(j*tau/n),0,sin(j*tau/n)],.011,tint,'cloth');
      }
      const edge=point(i,1),top=point(i,.42);
      k.beam([0,2.867,0],top,.016,sand,'metal',true);
      k.beam(top,edge,.017,sand,'metal',true);
      if(i%2===0)k.beam([0,2,0],top,.015,bronze,'metal',true);
    }
    k.cyl(0,2.83,0,.248,.069,color,'cloth',0,0,.384);
    k.cyl(0,2.748,0,.09,.054,amber,'emit');
  }
  function cafe(k,a,r){
    const tone=shades[a.style];
    const radius=a.x===69&&a.z===12?1.41:1.652;
    parasol(k,tone,radius);
    k.cyl(0,.051,0,.324,.077,navy);
    k.cyl(0,.409,0,.08,.707,black);
    k.cyl(0,.75,0,.59,.071,bronze);
    k.cyl(0,.787,0,.586,.047,a.style%2?ivory:wood,a.style%2?'stone':'wood');
    contact(k,0,0,.63,.63,.016,.093,true);
    contact(k,0,0,.16,.16,.083,.751,true);
    contact(k,0,0,1.184,1.184,.708,.813,true);
    for(const s of [-1,1]){
      const x=.274*s,z=.192*s;
      k.cyl(x,.826,z,.12,.022,sand,'stone');
      k.cyl(x,.886,z,.069,.113,ivory,'stone',0,0,1.11);
      k.cyl(x,.945,z,.061,.005,darkWood,'matte');
      k.box(x+s*.09,.9,z,.053,.061,.022,sand,'stone');
    }
    k.cyl(-.236,.824,.238,.124,.03,ivory,'stone');
    k.ellipse(-.23,.873,.236,.183,.101,.107,0xd78f41,'matte',.37);
    for(let i=0;i<4;i++){
      const t=i*PI/2,offset=.96+.044*r();
      k.at(offset*sin(t),0,offset*cos(t),t,()=>{
        for(const dx of [-.214,.214])for(const dz of [-.192,.192]){
          k.box(dx,.227,dz,.045,.438,.046,black,'metal');
          contact(k,dx,dz,.052,.052,.01,.44);
        }
        k.box(0,.438,0,.533,.077,.526,wood,'wood');
        k.box(0,.495,0,.486,.066,.476,i%2?teal:ivory,'cloth');
        contact(k,0,0,.539,.54,.398,.53);
        for(const side of [-1,1])k.box(.213*side,.715,.2,.046,.494,.046,black,'metal');
        for(const y of [.68,.805,.93])k.box(0,y,.224,.525,.103,.042,i%2?wood:tone,'wood');
        contact(k,0,.226,.53,.085,.45,.982);
      });
    }
  }
  function bar(k){
    // 顶棚向中间微微起拱，背架、前吧台与操作面之间保留工作通道。
    k.box(0,.579,.639,4.73,1.089,.598,teal,'metal');
    k.box(0,1.128,.603,4.918,.094,.766,ivory,'stone');
    k.box(0,.157,.946,4.72,.061,.035,bronze,'metal');
    k.box(0,1.069,.95,4.68,.029,.035,amber,'emit');
    contact(k,0,.62,4.91,.741,.019,1.18);
    for(let i=-16;i<=16;i++)k.box(.141*i,.631,.951,.064,.833,.041,wood,'wood');
    k.box(0,1.118,-.845,4.737,2.214,.179,navy,'metal');
    contact(k,0,-.849,4.74,.21,.015,2.24);
    for(const x of [-2.323,2.323])for(const z of [-.783,.766]){
      k.box(x,1.328,z,.098,2.632,.103,bronze,'metal');
      contact(k,x,z,.101,.104,.01,2.67);
    }
    for(const y of [1.08,1.584,2.063]){
      k.box(0,y,-.612,4.64,.055,.379,wood,'wood');
      k.box(0,y-.03,-.454,4.57,.018,.022,amber,'emit');
      if(y>2)continue;
      for(let i=-9;i<=9;i++){
        const h=.215+.037*((i+9)%4);
        k.cyl(i*.223,y+.033+h*.5,-.556,.068,h,[ivory,teal,bronze][(i+9)%3],'gloss');
        k.cyl(i*.223,y+.041+h,-.556,.047,.021,bronze);
      }
    }
    // 咖啡机、研磨杯和透明糕点罩都随柜台一起破坏。
    k.box(-1.346,1.407,.591,1.013,.473,.492,navy,'metal');
    k.box(-1.346,1.545,.841,1.017,.084,.03,bronze,'metal');
    for(const x of [-1.62,-1.36,-1.1])k.cyl(x,1.727,.597,.074,.151,ivory,'stone');
    k.box(.991,1.411,.592,1.849,.444,.541,0x9dd7cc,'glass');
    k.box(.991,1.647,.592,1.879,.043,.571,bronze,'metal');
    for(let i=0;i<6;i++)k.ellipse(.27+i*.281,1.273,.618,.238,.157,.198,gold,'matte');
    for(let i=0;i<16;i++){
      const x=(i-7.5)*.337,h=2.919-.044*x*x;
      k.box(x,h,.091,.34,.097,2.42,i%3?teal:sand,'cloth',0,0,-.088*x);
    }
    k.box(0,2.415,1.164,5.249,.462,.108,navy,'metal');
    k.box(0,2.175,1.16,5.21,.033,.091,amber,'emit');
    k.sign(0,2.417,1.222,3.745,.44,'海 风 咖 啡','BREEZE   /   ROOFTOP CAFÉ',0);
    for(const x of [-1.884,0,1.884]){
      k.cyl(x,2.41,.392,.018,.523,bronze);
      k.cyl(x,2.127,.392,.172,.129,bronze,'metal',0,0,.42);
      k.cyl(x,2.051,.392,.12,.034,amber,'emit');
    }
  }
  function seat(k){
    for(const x of [-1.119,1.119]){
      k.box(x,.224,0,.131,.424,.651,navy,'metal');
      k.box(x,.607,-.273,.091,.779,.093,navy,'metal');
      contact(k,x,0,.14,.659,.01,.45);
    }
    for(let i=-2;i<=2;i++)k.box(0,.449,.127*i,2.803,.071,.115,wood,'wood');
    for(let i=0;i<3;i++)k.box(0,.637+.124*i,-.287,2.803,.102,.075,wood,'wood');
    for(const x of [-.942,0,.942])k.box(x,.526,0,.889,.082,.546,x===0?ivory:teal,'cloth');
    contact(k,0,0,2.81,.67,.413,.578);
    contact(k,0,-.284,2.81,.091,.547,.953);
  }
  function light(k){
    k.cyl(0,.143,0,.247,.281,navy);
    k.cyl(0,1.133,0,.057,2.236,bronze);
    k.cyl(0,2.175,0,.244,.095,navy);
    k.cyl(0,2.37,0,.167,.339,amber,'emit');
    k.cyl(0,2.574,0,.291,.103,navy,'metal',0,0,.59);
    for(let i=0;i<6;i++)k.box(.186*cos(i*PI/3),2.364,.186*sin(i*PI/3),.021,.377,.021,bronze,'metal');
    contact(k,0,0,.49,.49,.017,.29,true);
    contact(k,0,0,.124,.124,.26,2.21,true);
    contact(k,0,0,.55,.55,2.115,2.633,true);
  }
  function scope(k){
    k.cyl(0,.057,0,.265,.095,navy);
    k.cyl(0,.702,0,.079,1.33,bronze);
    k.ellipse(0,1.339,0,.238,.239,.238,navy,'metal');
    for(const z of [-.103,.103]){
      k.cyl(.058,1.406,z,.094,.56,sand,'metal',0,PI/2);
      k.cyl(.349,1.406,z,.077,.026,0x1b424b,'gloss',0,PI/2);
      k.cyl(-.27,1.406,z,.058,.115,navy,'rubber',0,PI/2);
    }
    contact(k,0,0,.19,.19,.011,1.36,true);
    contact(k,.022,0,.711,.419,1.277,1.508);
  }
  function garlands(k){
    night=TIDE_KIT.branch(garden,'海风花园 · 夜间步道灯');
    const bulbs=new TIDE_KIT.Kit(night,0);
    const post=(x,z)=>owners[layouts.findIndex(a=>a.role==='light'&&a.x===x&&a.z===z)];
    for(const [x,z,x1,z1] of [[64,15,64,21],[6,15,6,21],[33,36,41,36]]){
      const owner={fragments:[]};
      // 灯线由两端共用，破坏任一灯柱会一并摘下线缆和夜间发光层。
      post(x,z).string=post(x1,z1).string=owner;
      const length=Math.hypot(x1-x,z1-z),n=Math.round(length/.43);
      const pt=t=>[x+.5+(x1-x)*t,2.62-.242*4*t*(1-t),z+.5+(z1-z)*t];
      k.object(owner,()=>bulbs.object(owner,()=>{
        for(let i=1;i<=n;i++){
          const p=pt(i/n);
          k.beam(pt((i-1)/n),p,.008,black,'metal',true);
          if(i===n)continue;
          const [u,h,v]=p;
          k.cyl(u,h-.054,v,.017,.109,bronze);
          k.ellipse(u,h-.14,v,.084,.099,.084,ivory,'gloss');
          bulbs.ellipse(u,h-.14,v,.092,.106,.092,i%2?0xffe4a7:0xffba6b,'emit');
        }
      }));
    }
    for(const [i,a] of layouts.entries())if(a.role==='tree'||a.role==='seat'){
      bulbs.object(owners[i],()=>{
        if(a.role==='tree')bulbs.cyl(a.cx,.394,a.cz,.91,.024,0xffc273,'emit');
        else bulbs.box(a.cx,.398,a.cz+.25,2.66,.021,.061,amber,'emit');
      });
    }
    bulbs.finish();night.visible=false;
  }
  function build(shell){
    if(garden)return garden;
    garden=TIDE_KIT.branch(shell,'4F · 海风花园',0,base,0);
    const k=new TIDE_KIT.Kit(garden,0);
    timberDeck(k);
    const draw={tree,bar,cafe,seat,light,scope,border,curve:border};
    for(const [i,a] of layouts.entries()){
      const owner=owners[i]={fragments:[],hulls:[],broken:false};
      k.object(owner,()=>k.at(a.cx,0,a.cz,a.yaw,()=>draw[a.role](k,a,random(30219+i*3233))));
    }
    garlands(k);
    k.finish();
    return garden;
  }
  function update(){
    // 楼层预览变化不切换花园几何。与北侧车站共用城市亮灯时段。
    if(night)night.visible=(DAY3.view?.lamps||0)>.16;
  }
  return {plan,build,attach,update};
})();
if(typeof module!=='undefined')module.exports=TIDE_MARINA_GARDEN;
