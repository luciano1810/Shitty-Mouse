const MarinaGardenView = (() => {
  'use strict';
  const {layouts}=MarinaGardenPlan;
  const PI=Math.PI,tau=2*PI,{sin,cos}=Math;
  const base=TIDE_MARINA_FORM.storey*3+.012,owners=[];
  const sand=0xe5d7b9,ivory=0xffefd1,wood=0xad724a,darkWood=0x674432,bronze=0xb9824e,
    navy=0x173e48,teal=0x206b65,black=0x213538,gold=0xf7ba6a,amber=0xffd591;
  const flowers=[0xcd4d51,0xfcac53,0xf4d9a2,0xb85979,0xe66342];
  const leaves=[0x245746,0x44805b,0x6b9755,0x97b055,0x477662,0x839b49];
  const shades=[0xcd563a,0x237d78,0xe3aa43,0x244c64,0xbd5941];
  let garden=null,night=null;
  const random=CityMath.lcg;
  // 每个构件的实体由建模时相同的平移、转角和高度变换。室内离场时不复制网格。
  function contact(k,x,z,w,d,lo,hi,disc=false){
    const m=k.matrix.elements;
    k.owner.hulls.push([m[12]+x*m[0]+z*m[8],m[14]+x*m[2]+z*m[10],
      w,d,m[13]+lo,m[13]+hi,Math.atan2(m[8],m[0]),disc]);
  }
  const covers=[];
  function prepareCover(eye,view){
    if(!garden||!eye?.isPerspectiveCamera)return;
    const p=eye.position,m=TIDE_MARINA_FORM;
    if(p.y<9||p.y>15||Math.abs(p.x-m.axis)>46||Math.abs(p.z-m.y0-19)>26)return;
    for(let n=garden;n;n=n.parent)if(!n.visible)return;
    for(const {owner,box} of covers)
      if(!owner.broken&&view.intersectsBox(box)&&!box.containsPoint(p))VISIBILITY3.detailWall(box);
  }
  // Only opaque, intact and axis-aligned items can hide the city behind them.
  function blocker(k,x,y,z,w,h,d){
    const e=k.matrix.elements,m=TIDE_MARINA_FORM;
    if(Math.abs(e[0]-1)>.00001)return;
    const center=new THREE.Vector3(m.x0+e[12]+x,base+e[13]+y,m.y0+e[14]+z);
    const size=new THREE.Vector3(w-.014,h-.014,d-.014);
    covers.push({owner:k.owner,box:new THREE.Box3().setFromCenterAndSize(center,size)});
  }
  // Lathed optical and ceramic rims stay in the fixture batch.
  const lip=new THREE.TorusGeometry(1,.083,4,16);
  function rim(k,x,y,z,r,c,vertical=false){
    k.piece(lip,TIDE_KIT.frame(x,y,z,vertical?PI/2:0,vertical?0:PI/2)
      .scale(new THREE.Vector3(r,r,r)),c,'metal');
  }
  function rosette(k,x,z,scale){
    // Two-tone compass inlay aligned with the channel and the cafe axis.
    k.at(x,0,z,0,()=>{
      const disk=new THREE.CircleGeometry(scale,48).rotateX(-PI/2);
      k.piece(disk,TIDE_KIT.frame(0,.028,0),navy,'stone');
      for(const [r,w,c] of [[1,.034,bronze],[.918,.012,ivory],[.63,.012,bronze]])
        k.piece(new THREE.RingGeometry((r-w)*scale,r*scale,48).rotateX(-PI/2),
          TIDE_KIT.frame(0,.031,0),c,'metal');
      for(let i=0;i<8;i++){
        const t=i*PI/4,L=(i%2?.52:.86)*scale;
        k.at(0,0,0,t,()=>{
          for(const side of [-1,1]){
            const p=[[0,.033,0],[0,.033,L],[side*.133*scale,.033,.179*scale]];
            if(side<0)p.reverse();
            const g=MeshKit.geometry({position:p.flat(),index:[0,1,2]});
            g.computeVertexNormals();
            k.piece(g,new THREE.Matrix4(),side<0?teal:i===0?0xe67145:ivory,'stone');
          }
        });
      }
    });
  }
  // 甲板和罗盘均为饰面，不改变行走面高度。
  function timberDeck(k){
    const colors=[0xb47a4c,0xbc845c,0xae724a,0xc68c61,0xb88259,0xc08a63];
    function island(x,z,rx,rz,yaw){
      const n=Math.ceil(2*rz/.222);
      const edge=v=>rx*Math.sqrt(Math.max(0,1-v*v/(rz*rz)));
      k.at(x,0,z,yaw,()=>{
        for(let i=0;i<n;i++){
          const a=rz*(i*2/n-1)+.006,b=rz*((i+1)*2/n-1)-.006,A=edge(a),B=edge(b);
          // 错位接缝不穿到板边之外。
          const phase=sin(i*43.17+x*11.8+z*.57);
          const joint=.5+.245*phase;
          for(const [left,right] of [[-1,joint*2-1],[joint*2-1,1]]){
            const h=.006;
            k.panel([[left*A+.004,h,a],[left*B+.004,h,b],[right*B-.004,h,b],[right*A-.004,h,a]],
              [0,1,0],.009,colors[Math.floor(Math.abs(sin(i*7.73+x+left*1.7))*5.99)],'wood',null,
              [.76+.083*phase,.91+.084*phase,1.04-.06*phase,.87-.09*phase]);
          }
        }
        const at=i=>[rx*cos(tau*i/56),.008,rz*sin(tau*i/56)];
        for(let i=0;i<56;i++)k.beam(at(i),at(i+1),.018,bronze,'metal',true);
      });
    }
    rosette(k,68.5,18.5,1.54);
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
              if(j<5)index.push(o-n,o,f);
              if(j>1)index.push(o-n,f,f-n);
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
      if(name==='crown')geo._rings={sides:9,rows:6};
      geo.setIndex(index);geo.computeVertexNormals();plants.set(name,geo);
    }
    k.piece(geo,TIDE_KIT.frame(x,y,z,yaw,0,roll).scale(new THREE.Vector3(w,h,d)),color,
      name==='bloom'?'matte':'foliage');
  }
  function tree(k,a,r){
    const style=a.style%5,flowering=style===2||style===4;
    k.cyl(0,.213,0,.826,.426,sand,'stone',0,0,1.09);
    k.cyl(0,.416,0,.91,.042,bronze);
    k.cyl(0,.101,0,.927,.13,navy);
    for(let i=0;i<24;i++){
      const t=tau*i/24;
      k.box(.883*sin(t),.278,.883*cos(t),.19,.22,.042,i%2?teal:navy,'metal',t);
    }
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
      // Outer leaf sprays break up the faceted balls along the skyline.
      for(const dir of [-.51,.51]){
        const a=angle+dir;
        sprig(k,'fern',end[0]+cos(a)*.533,v+.213,end[2]+sin(a)*.533,
          1.04,.63,.96,leaves[(i+style+3)%6],a,.71*dx);
      }
      if(i%3===1)sprig(k,'bloom',end[0]+dx*.576,v+.42,end[2]+dz*.576,
        .77,.436,.71,flowering?0xff8769:0xffc55a,angle);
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
    for(const x of [-1,1]){
      k.box(x*(length*.5-.076),.232,0,.087,.424,.771,bronze,'metal');
      k.box(x*(length*.5-.076),.064,0,.142,.104,.787,navy,'metal');
    }
    const n=Math.round(length/.287);
    for(let i=0;i<n;i++){
      const x=((i+.5)/n-.5)*(length-.17),z=i%2?.112:-.102;
      const h=.375+.29*r();
      sprig(k,'crown',x,.558,z,.55,h*.88,.51,leaves[(i+style)%6],i*.5);
      sprig(k,'fern',x,.49,-z,.52,h+.132,.52,leaves[(style+2)%6],i);
      if(sin(a.cx*.73+i*2.1)>.12)sprig(k,'bloom',x,.692,z,.51,h*1.05,.49,flowers[style],i*.3);
      if(i%3===1)sprig(k,'fern',x,.613,-.205,.776,.68,.69,leaves[(i+4)%6],i*.86,.56);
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
      const hem=point(i,1),dip=point(i+.5,1),next=point(i+1,1);
      for(const v of [hem,next])
        k.beam([v[0],v[1]-.106,v[2]],[dip[0],dip[1]-.144,dip[2]],.021,gold,'metal',true);
      for(const j of [i,i+.5]){
        const l=point(j,1),r=point(j+.5,1),a=point(j,.42),b=point(j+.5,.42);
        // Adjacent fabric gores are continuous. Keep both fabric faces,
        // with an open underside for the radial brass ribs.
        k.panel([[0,2.882,0],b,a],[0,1,0],.013,tint,'cloth',0,[.61,.96,.96]);
        k.panel([a,b,r,l],[0,1,0],.013,tint,'cloth',4,[.96,.96,1.07,1.07]);
        k.panel([l,r,[r[0],r[1]-(j%1?.106:.144),r[2]],[l[0],l[1]-(j%1?.144:.106),l[2]]],
          [cos(j*tau/n),0,sin(j*tau/n)],.011,tint,'cloth');
      }
      const edge=point(i,1),top=point(i,.42);
      k.beam([0,2.867,0],top,.016,sand,'metal',true);
      k.beam(top,edge,.017,sand,'metal',true);
      if(i%2===0)k.beam([0,2,0],top,.015,bronze,'metal',true);
    }
    k.cyl(0,2.83,0,.248,.069,color,'cloth',0,0,.384);
    k.cyl(0,2.748,0,.09,.054,amber,'emit');
    k.cyl(0,2.432,0,.108,.154,bronze,'metal',0,0,.6);
    k.cyl(0,2.281,0,.081,.162,ivory,'gloss');
    k.cyl(0,2.216,0,.162,.039,bronze);
    k.cyl(0,2.174,0,.138,.069,ivory,'ceramic',0,0,.72);
    rim(k,0,2.138,0,.141,navy);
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
      k.piece(lip,TIDE_KIT.frame(x+s*.077,.89,z).scale(new THREE.Vector3(.032,.038,.077)),ivory,'ceramic');
      rim(k,x,.944,z,.066,ivory);
      k.ellipse(x,.949,z,.083,.006,.047,0xe4b479,'matte',a.yaw+.65*s);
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
        k.pad(0,.495,0,.486,.066,.476,i%2?teal:ivory);
        for(const dx of [-.214,.214]){
          k.box(dx,.181,0,.027,.033,.399,bronze,'metal');
          k.box(dx,.972,.2,.063,.046,.073,gold,'metal');
        }
        contact(k,0,0,.539,.54,.398,.53);
        for(const side of [-1,1])k.box(.213*side,.715,.2,.046,.494,.046,black,'metal');
        for(const y of [.68,.805,.93])k.box(0,y,.224,.525,.103,.042,i%2?wood:tone,'wood');
        contact(k,0,.226,.53,.085,.45,.982);
      });
    }
  }
  let steam=null,barOwner;
  const puff=new THREE.Matrix4();
  function steamAt(k){
    const m=k.matrix.elements;
    barOwner=k.owner;
    const mat=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.19,color:0xfff5dd});
    steam=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),mat,9);
    steam.position.set(m[12]-1.34,1.657,m[14]+.6);
    steam.name='海风咖啡 · 暖杯';
    steam.visible=false;
    garden.add(steam);
  }
  function steamTick(){
    const m=TIDE_MARINA_FORM;
    const dx=rat.x/TILE-m.x0-steam.position.x,dz=rat.y/TILE-m.y0-steam.position.z;
    steam.visible=!barOwner.broken&&dx*dx+dz*dz<169;
    if(!steam.visible)return;
    for(let i=0;i<9;i++){
      const t=(G.t*(.86+.059*(i%3))+i*.382)%1;
      const r=(.022+.026*t)*sin(PI*t);
      puff.makeScale(r,r*1.96,r*.84).setPosition((i%3-1)*.26+.11*t*t+.024*sin(t*7+i),
        .146+.414*t,.034*cos(i+t*4));
      steam.setMatrixAt(i,puff);
    }
    steam.instanceMatrix.needsUpdate=true;
  }
  function bar(k){
    steamAt(k);
    blocker(k,0,1.118,-.845,4.737,2.214,.179);
    blocker(k,0,.579,.639,4.73,1.089,.598);
    blocker(k,0,2.415,1.164,5.249,.462,.108);
    // 顶棚向中间微微起拱，背架、前吧台与操作面之间保留工作通道。
    k.box(0,.579,.639,4.73,1.089,.598,teal,'metal');
    k.box(0,1.128,.603,4.918,.094,.766,ivory,'stone');
    k.box(0,.157,.946,4.72,.061,.035,bronze,'metal');
    k.box(0,1.069,.95,4.68,.029,.035,amber,'emit');
    contact(k,0,.62,4.91,.741,.019,1.18);
    for(let i=-16;i<=16;i++)
      k.box(.141*i,.631,.951,.064,.833,.041,i%5===0?darkWood:wood,'wood');
    for(const s of [-1,1]){
      k.box(2.31*s,.629,.96,.105,.881,.074,bronze,'metal');
      for(const x of [.42,2.08])k.beam([x*s,.185,.958],[x*s,.215,1.093],.027,bronze,'metal');
      for(const y of [.294,1.032])k.box(1.394*s,y,.981,1.685,.024,.025,gold,'metal');
    }
    k.beam([-2.11,.215,1.093],[2.11,.215,1.093],.03,bronze,'metal');
    k.cyl(0,.661,.998,.365,.069,bronze,'metal',PI/2);
    k.cyl(0,.661,1.04,.319,.027,navy,'metal',PI/2);
    for(const x of [-.087,.087]){
      k.ellipse(x,.663,1.063,.164,.294,.034,gold,'matte',0,0,-.39);
      k.box(x,.667,1.081,.014,.201,.009,darkWood,'wood',0,0,-.39);
    }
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
        if(i===-4||i===6||y>1.5&&i===1)continue;
        const x=i*.223,t=y+.028,h=.152+.074*(1+sin(i*14.46+y*33));
        const color=[0x275442,0x803727,0x2d6171,0xad5823,teal][(i+10+(y>1.5?3:0))%5];
        const bottle=FORM3.loft('y',[[0,.071,.071],[h,.071,.071],
          [h+.056,.028,.028],[h+.112,.028,.028]],12);
        k.piece(bottle,TIDE_KIT.frame(x,t,-.556),color,'gloss');
        k.cyl(x,t+h+.122,-.556,.033,.023,gold);
        k.box(x,t+h*.54,-.486,.103,.108,.012,i%3?ivory:gold,'matte');
        k.box(x,t+h*.54,-.478,.063,.031,.007,color,'matte');
      }
    }
    // 咖啡机、研磨杯和透明糕点罩都随柜台一起破坏。
    k.box(-1.346,1.407,.591,1.013,.473,.492,navy,'metal');
    k.box(-1.346,1.545,.841,1.017,.084,.03,bronze,'metal');
    for(const x of [-1.62,-1.36,-1.1])k.cyl(x,1.727,.597,.074,.151,ivory,'stone');
    // Clear display front: one pane, side returns and two actual trays.
    for(const x of [-1.62,-1.36,-1.1]){
      k.cyl(x,1.726,.597,.076,.024,bronze);
      k.cyl(x,1.804,.597,.063,.008,darkWood,'matte');
      k.box(x,1.508,.869,.079,.093,.044,black,'metal');
      k.box(x,1.426,.889,.032,.093,.026,bronze,'metal');
      k.box(x,1.559,.865,.059,.024,.018,amber,'emit');
    }
    k.box(-1.346,1.303,.857,.951,.165,.053,black,'metal');
    for(let i=0;i<11;i++)k.box(-1.74+i*.078,1.309,.886,.027,.116,.018,bronze,'metal');
    k.glass(.991,1.411,.865,1.849,.444,0xb3e1dc);
    for(const side of [-1,1]){
      k.glass(.991+side*.923,1.411,.592,.541,.444,0xb3e1dc,PI/2);
      for(const z of [.328,.872])k.box(.991+side*.92,1.411,z,.033,.466,.034,bronze,'metal');
    }
    k.box(.991,1.595,.593,1.769,.016,.128,amber,'emit');
    for(const h of [1.202,1.406]){
      k.box(.991,h,.592,1.812,.025,.521,navy,'metal');
      k.box(.991,h,.868,1.852,.026,.022,bronze,'metal');
    }
    k.box(.991,1.647,.592,1.879,.043,.571,bronze,'metal');
    for(let i=0;i<6;i++){
      const x=.27+i*.281;
      k.ellipse(x,1.287,.618,.238,.15,.198,0xce7137,'matte');
      k.cyl(x,1.461,.641,.096,.081,i%2?darkWood:gold,'matte');
      k.cyl(x,1.511,.641,.098,.021,ivory,'matte');
      k.ellipse(x,1.542,.641,.067,.051,.067,i%2?0xc62f36:0x653a40,'gloss');
    }
    for(const dir of [-1,1]){
      for(const x of [1.76,2.24])k.beam([dir*x,2.22,.769],[dir*x,2.648,1.111],.027,bronze,'metal');
      k.box(dir*2.19,2.407,1.225,.292,.026,.014,gold,'metal');
    }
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
    for(const x of [-.942,0,.942]){
      k.pad(x,.526,0,.889,.082,.546,x===0?ivory:teal);
      k.pad(x,.738,-.184,.884,.118,.353,x===0?0xf1b660:teal,1.44);
    }
    for(const s of [-1,1]){
      k.box(s*1.334,.68,0,.067,.085,.625,bronze,'metal');
      k.box(s*1.334,.566,.233,.05,.245,.05,navy,'metal');
      for(const y of [.637,.761,.885])k.box(s*1.119,y,-.334,.048,.045,.034,bronze,'metal');
    }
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
    k.cyl(0,.216,0,.177,.257,teal,'metal',0,0,.69);
    k.cyl(0,.719,0,.098,.742,navy);
    for(const h of [.36,1.072,1.229])k.cyl(0,h,0,.117,.044,gold);
    for(let j=0;j<6;j++)k.cyl(.211*sin(j*PI/3),.116,.211*cos(j*PI/3),.018,.035,bronze);
    for(const s of [-1,1]){
      k.cyl(0,1.335,.213*s,.087,.092,bronze,'metal',PI/2);
      k.beam([0,1.32,.239*s],[-.095,1.19,.301*s],.022,navy,'metal');
      k.beam([-.095,1.19,.301*s],[-.228,1.19,.301*s],.031,black,'rubber');
    }
    k.ellipse(0,1.339,0,.238,.239,.238,navy,'metal');
    for(const z of [-.103,.103]){
      k.cyl(.058,1.406,z,.094,.56,sand,'metal',0,PI/2);
      k.cyl(.349,1.406,z,.077,.026,0x1b424b,'gloss',0,PI/2);
      for(const x of [-.206,.22,.328])k.cyl(x,1.406,z,.101,.032,bronze,'metal',0,PI/2);
      rim(k,.361,1.406,z,.083,navy,true);
      rim(k,-.329,1.406,z,.058,bronze,true);
      k.cyl(-.33,1.406,z,.046,.009,0x145777,'gloss',0,PI/2);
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
    // Match the actual parasol ribs and the existing warm point lights.
    for(const [i,a] of layouts.entries())if(a.role==='cafe'){
      const r=a.x===69&&a.z===12?1.41:1.652;
      bulbs.object(owners[i],()=>bulbs.at(a.cx,0,a.cz,a.yaw,()=>{
        for(let j=0;j<6;j++){
          const t=j*PI/3,u=cos(t),v=sin(t);
          bulbs.beam([.421*r*u,2.50,.421*r*v],[r*u,2.19,r*v],.009,amber,'emit',true);
          bulbs.cyl(r*u,2.144,r*v,.035,.094,amber,'emit');
        }
        bulbs.cyl(0,2.28,0,.087,.163,amber,'emit');
        bulbs.cyl(0,2.174,0,.14,.072,0xffcc83,'emit',0,0,.72);
      }));
    }
    bulbs.finish();night.visible=false;
  }
  function build(shell){
    if(garden)return garden;
    garden=TIDE_KIT.branch(shell,'4F · 海风花园',0,base,0);
    // Keep the opposite terrace out of close views, even for small material batches.
    const k=new TIDE_KIT.Kit(garden,18,true);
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
  function update(lamps){
    // 楼层预览变化不切换花园几何。与北侧车站共用城市亮灯时段。
    if(night)night.visible=lamps>.16;
    if(steam)steamTick();
  }

  return {owners, build, update, prepareCover};
})();
