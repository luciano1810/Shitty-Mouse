/* 南港二期。以米为单位，进场、楼梯和起重设备共用同一套坐标。
   固定件按材质合批。旋转、举升件保留自己的轴心，随整车一起损毁和复原。 */
const SITE3=(()=>{
  'use strict';
  // Author the machinery, frame and lift shafts in the original survey
  // plane. Apply the quay rotation once to the root and all world queries.
  const footprint={x0:92,z0:411,x1:105,z1:427};
  const PI=Math.PI,half=PI/2,grade=.16,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const yellow=0xf5ae29,amber=0xe17c26,ink=0x263038,tire=0x22272c,steel=0x77818a,
    silver=0xbdc6cb,glass=0x3b616f,white=0xeeeae0,red=0xd44431,rust=0x874b36,
    cement=0xb8b5aa,shadow=0x777572,blue=0x215573,teal=0x1e756d,timber=0xbb8154;
  const codes=SURFACE3.codes;
  const finishes=new Map([[steel,codes.metal],[silver,codes.metal],[rust,codes.metal],
    [tire,codes.rubber],[glass,codes.glass],[timber,codes.wood],[cement,codes.stone],
    [shadow,codes.stone],[yellow,codes.gloss],[amber,codes.gloss],[red,codes.gloss],
    [blue,codes.gloss],[teal,codes.gloss],[white,codes.gloss]]);
  let plan,root,structure,slewing,trolley,mast,collapsed,assets,vehicles,frameParts,columns;
  const loads=[];
  let stone,aggregate,cementMix,paving;
  let t=0,seed=0,meshGroup,parts,transform,yaw,mat,lit,shadeMat,boxGeo;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function branch(parent,x=0,y=0,z=0){
    const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);
    return g;
  }
  function at(x,y,z,angle,fn){
    const m=transform,a=yaw;
    transform=m.clone().multiply(new THREE.Matrix4().makeRotationY(angle).setPosition(x,y,z));
    yaw+=angle;
    fn();
    transform=m;yaw=a;
  }
  function put(g,c,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0,glow=false){
    const list=glow?parts.light:parts.solid;
    RIG.addPart(list,g,c,x,y,z,rx,ry,rz,w,h,d);
    const p=list.at(-1);
    p.m.premultiply(transform);
    p.owner=CITYPARTS.current();
  }
  function box(x,y,z,w,h,d,c,rx=0,ry=0,rz=0){put(boxGeo,c,x,y,z,w,h,d,rx,ry,rz);}
  function lamp(x,y,z,w,h,d,c){put(boxGeo,c,x,y,z,w,h,d,0,0,0,true);}
  function cyl(x,y,z,r,h,c,rx=0,rz=0,n=10,top=1){
    put(RIG.cylG(top,1,1,n),c,x,y,z,r,h,r,rx,0,rz);
  }
  const up=new THREE.Vector3(0,1,0);
  function beam(a,b,r,c,tube=false){
    const v=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=v.length();
    const q=new THREE.Quaternion().setFromUnitVectors(up,v.normalize());
    const p=new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    const m=new THREE.Matrix4().compose(p,q,new THREE.Vector3(r,length,r));
    parts.solid.push({g:tube?RIG.cylG(.5,.5,1,7):boxGeo,c,m:m.premultiply(transform),owner:CITYPARTS.current()});
  }
  function batch(parent,fn){
    const old=[meshGroup,parts,transform,yaw];
    meshGroup=parent;parts={solid:[],light:[],shade:[]};transform=new THREE.Matrix4();yaw=0;
    fn();
    for(const [list,material] of [[parts.solid,mat],[parts.light,lit]]){
      if(!list.length)continue;
      if(material===mat)for(const p of list)p.finish=finishes.get(p.c)??codes.matte;
      const g=RIG.bake(list),mesh=new THREE.Mesh(g,material);
      if(list===parts.solid&&parts.treadEnd)paving.addTreads(g,.005,.26,parts.treadEnd);
      mesh.castShadow=mesh.receiveShadow=material===mat;
      parent.add(mesh);
      let i=0;
      for(const p of list){
        const end=i+p.g.attributes.position.count*3;
        if(p.owner)CITYPARTS.bind(p.owner,g.attributes.position,i,end);
        i=end;
      }
    }
    if(parts.shade.length)shadows(parent,parts.shade);
    [meshGroup,parts,transform,yaw]=old;
  }
  // 相机移出太阳阴影范围时，底盘、堆料和立柱仍应有贴地感。
  // 内外两圈之间淡出，损毁时和投影物一起移除。
  function shadows(parent,list){
    const xyz=[],rgba=[],ix=[],v=new THREE.Vector3();
    for(const [m,x,z,w,d,y] of list){
      const start=xyz.length/3,falloff=Math.min(.51,Math.min(w,d)*.26+.108);
      for(const r of [0,1])for(let j=0;j<4;j++){
        const u=(w*.466+r*falloff)*(j<2?-1:1),q=(d*.466+r*falloff)*(j===1||j===2?1:-1);
        v.set(x+u,y+.014,z+q).applyMatrix4(m);
        // 门柱阴影伸出场地的部分要顺坡落下，避免阴影片穿过尾巴和脚掌。
        if(parent===root&&v.y<=grade+.015&&v.z<apron.z1&&v.x>apron.x0-.25&&v.x<apron.x1+.25)
          v.y=apron.start+(grade-apron.start)*clamp((v.z-apron.z0)/(apron.z1-apron.z0),0,1)+.001;
        xyz.push(v.x,v.y,v.z);rgba.push(.03,.023,.017,r?0:.43);
      }
      ix.push(start,start+1,start+2,start,start+2,start+3);
      for(let i=0;i<4;i++){
        const a=start+i,b=start+(i+1)%4;
        ix.push(a,a+4,b,b,b+4,a+4);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
    g.setIndex(ix);
    const shade=new THREE.Mesh(g,shadeMat);
    shade.name='site:contact-shadow';parent.add(shade);
    list.forEach((p,i)=>CITYPARTS.bind(p[6],g.attributes.position,i*24,i*24+24));
  }
  function asset(type,fn){
    const owner=CITYPARTS.group(type,fn,'site');
    assets.push(owner);
    if(meshGroup===structure)frameParts.push(owner);
    return owner;
  }
  function movable(o,x,y,z){
    const group=branch(meshGroup);
    group.applyMatrix4(transform);
    group.translateX(x);group.translateY(y);group.translateZ(z);
    o.group=group;
    return group;
  }
  function solid(x,z,w,d,y,h){
    const p=new THREE.Vector3(x,y,z).applyMatrix4(transform),o=CITYPARTS.current();
    const [wx,wz]=plan.world(p.x,p.z),angle=yaw+plan.yaw;
    const co=Math.abs(Math.cos(angle)),si=Math.abs(Math.sin(angle));
    CONTACT3.cityPart(wx,wz,w,d,p.y,h,angle,false,o);
    if(h>.24 && Math.abs((p.y-grade)/plan.storey-Math.round((p.y-grade)/plan.storey))<.005)
      parts.shade.push([transform,x,z,w,d,y,o]);
    CITYPARTS.bounds(o,wx,p.y,wz,co*w+si*d,h,co*d+si*w);
    return o;
  }
  function sign(parent,x,y,z,w,h,title,caption,color,angle=PI){
    const canvas=document.createElement('canvas');
    canvas.width=768;canvas.height=Math.round(768*h/w);
    const ctx=canvas.getContext('2d'),hh=canvas.height;
    ctx.fillStyle=color;ctx.fillRect(0,0,768,hh);
    ctx.strokeStyle='#ebeae1';ctx.lineWidth=4;ctx.strokeRect(9,9,750,hh-18);
    ctx.fillStyle='#ffcb4e';ctx.fillRect(26,hh*.23,10,hh*.54);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#fffdfa';ctx.font='bold '+hh*.43+'px sans-serif';
    ctx.fillText(title,392,hh*.39,687);
    ctx.fillStyle='#ffe7a7';ctx.font='bold '+hh*.19+'px sans-serif';
    ctx.fillText(caption,392,hh*.76,680);
    const map=new THREE.CanvasTexture(canvas);
    if(THREE.SRGBColorSpace)map.colorSpace=THREE.SRGBColorSpace;
    else map.encoding=THREE.sRGBEncoding;
    const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map}));
    face.position.set(x,y,z);face.rotation.y=angle;parent.add(face);
  }

  // 车辆局部原点在底盘中心，+Z 为车头方向。作业器械和车身共用一个物件。
  function axle(z,r,track,dual=false){
    cyl(0,r,z,r*.28,track*2,ink,0,half,8);
    const heavy=r>.60;
    const shoulder=RIG.cachedGeo('site:tyre:'+heavy,()=>{
      const a=heavy?.959:1;
      return FORM3.loft('x',[[-.305,.814,.814],[-.293,.909,.909],[-.235,a,a],
        [.235,a,a],[.293,.909,.909],[.305,.814,.814]],24);
    });
    for(const side of [-1,1]){
      for(let i=0;i<(dual?2:1);i++){
        const x=side*(track-i*r*.62);
        put(shoulder,tire,x,r,z,r,r,r);
        if(heavy)for(let j=0;j<20;j++){
          const a=2*PI*j/20;
          box(x,r+.953*r*Math.cos(a),z+.953*r*Math.sin(a),.525*r,.094*r,.171*r,0x303337,a,side*.209);
        }
        cyl(x+side*r*.31,r,z,r*.61,r*.04,steel,0,half,18);
        cyl(x+side*r*.33,r,z,r*.507,r*.022,ink,0,half,16);
      }
      const x=side*(track+r*.344);
      cyl(x,r,z,r*.39,.075,track<.9?yellow:silver,0,half,10);
      for(let k=0;k<6;k++)
        cyl(x+side*.04,r+Math.sin(k*PI/3)*r*.29,z+Math.cos(k*PI/3)*r*.29,.033,.038,ink,0,half,6);
    }
  }
  function cab(x,base,z,w,h,d,color){
    at(x,base,z,0,()=>{
      put(FORM3.bevel(w,.36,d,.048),color,0,.18,0);
      put(FORM3.loft('y',[[.294,w*.464,d*.472],[.45,w*.474,d*.483],
        [h-.19,w*.471,d*.47],[h-.037,w*.456,d*.457]],20,.204,i=>{
        const k=[.49,.68,1.16,1.42][i];
        return [k,k,k];
      }),glass,0,0,0);
      put(FORM3.bevel(w+.1,.14,d+.18,.05),color,0,h,0);
      box(0,h-.1,d*.53,w,.14,.105,ink);
      for(const k of [-1,1]){
        for(const m of [-1,1])box(k*w*.476,h/2,m*d*.47,.074,h,.089,color);
        box(k*w*.477,h*.55,-d*.125,.064,h*.85,.055,ink);
        box(k*w*.506,.285,-d*.18,.035,.05,.23,silver);
        box(k*(w*.5+.102),h*.64,d*.43,.2,.055,.055,ink);
        put(FORM3.bevel(.1,.32,.14,.035),ink,k*(w*.5+.21),h*.63,d*.43);
        box(k*(w*.5+.21),h*.63,d*.43-.076,.086,.26,.024,silver);
        for(const y of [.408*h,.784*h]){
          cyl(k*w*.497,y,d*.414,.023,.108,steel);
          box(k*w*.491,y,d*.424,.025,.052,.125,color);
        }
      }
      box(0,h*.6,d*.486,.046,h*.78,.04,ink);
      box(0,h*.32,d*.492,w*.92,.068,.05,ink);
      for(const s of [-1,1]){
        const x=s*w*.23;
        beam([x,.331*h,d*.505],[x+.141*w,.564*h,d*.507],.023,ink);
        box(x+.084*w,.54*h,d*.508,w*.292,.028,.016,ink,0,0,.11);
      }
      cyl(w*.33,h+.12,0,.088,.14,amber);
      lamp(w*.33,h+.19,0,.12,.08,.12,0xffb82e);
    });
  }
  function truck(c){
    box(0,.8,0,1.72,.42,7,ink);
    box(0,1.16,2.5,2.24,.74,2.1,c);
    cab(0,1.46,2.52,2.19,1.44,1.99,c);
    box(0,1.21,3.569,1.52,.64,.075,ink);
    box(0,.69,3.6,2.34,.32,.18,silver);
    for(let n=0;n<4;n++)box(0,.99+n*.14,3.615,1.49,.035,.03,steel);
    for(const s of [-1,1]){
      box(s*1.109,1.875,2.577,.065,.134,1.807,c===white?teal:white);
      for(let i=0;i<5;i++)box(s*1.224,1.175,-1.08-i*.47,.058,.126,.35,i%2?red:white);
      lamp(s*.91,.95,3.58,.37,.18,.07,0xffedbd);
      lamp(s*.93,.85,-3.48,.31,.14,.085,red);
      box(s*1.1,1.12,2.49,.26,.15,1.48,ink);
      box(s*1.08,.45,1.57,.31,.1,.57,steel);
      put(FORM3.bevel(.45,.56,1.22,.067),steel,s*.92,.79,.51);
      for(const z of [.135,.886])box(s*1.147,.79,z,.018,.474,.051,ink);
      box(s*1.06,1.17,-2.08,.36,.16,2.55,steel);
      for(let i=0;i<3;i++)box(s*1.145,.73+i*.13,.18,.06,.06,1.85,silver);
    }
    for(const z of [2.45,-1.35,-2.74])axle(z,.52,1,z<0);
    box(0,.72,3.7,.54,.16,.027,yellow);
    cyl(-.91,1.87,1.26,.093,2.52,steel);
    cyl(-.91,3.14,1.26,.08,.02,ink);
  }
  function vehicle(type,name,x,z,angle,w,d,h,draw){
    at(x,grade,z,angle,()=>asset(type,o=>{
      solid(0,0,w,d,0,h);
      const [x0,z0]=plan.world(x,z);
      Object.assign(o,{name,run:0,x0,z0,chassis:{...o.box}});
      draw(o);
      vehicles.push(o);
    }));
  }
  function drumFinish(){
    const azimuth=1.88;
    // 随圆筒半径变化的螺旋漆带，顶点与滚筒共用周向分段。
    const profile=[[-2.02,.43],[-1.63,.64],[-.29,1.056],[.1,1.056],[.69,1.056],[.94,1.02],[2.04,.53]];
    for(let i=1;i<profile.length;i++){
      const [z,r]=profile[i-1],[end,rt]=profile[i];
      cyl(0,0,(z+end)*.5,r,end-z,i===1||i===6?blue:white,half,0,48,rt/r);
    }
    const pos=[],ix=[];
    for(let j=0;j<3;j++){
      for(let k=0;k<=96;k++){
        const z=-1.628+3.506*k/96,a=2*j*PI/3+azimuth*(z+.22);
        const i=profile.findIndex(p=>p[0]>=z);
        const [z0,r0]=profile[i-1],[z1,r1]=profile[i];
        const r=.006+r0+(r1-r0)*(z-z0)/(z1-z0);
        const n=pos.length/3;
        for(let seg=0;seg<=7;seg++){
          const theta=a+.647*seg/7;
          pos.push(Math.sin(theta)*r,Math.cos(theta)*r,z);
          if(k<96 && seg<7){
            const vertex=n+seg;
            ix.push(vertex,vertex+8,vertex+1,vertex+1,vertex+8,vertex+9);
          }
        }
      }
    }
    const stripes=new THREE.BufferGeometry();
    stripes.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    stripes.setIndex(ix);stripes.computeVertexNormals();
    put(stripes,teal,0,0,0);
  }
  function roadFleet(){
    vehicle('dumpTruck','自卸车',96,398.5,half,2.44,7.38,3.07,o=>{
      truck(amber);
      // 货斗铰链在尾端，油缸随动；卡车、石料与车头分开着色。
      const base=movable(o,0,0,0);
      const pivot=branch(base,0,1.31,-3.57);
      batch(pivot,()=>{
        box(0,.09,2.38,2.36,.18,4.86,yellow);
        box(0,.65,4.73,2.38,1.29,.14,amber);
        box(0,.62,.03,2.34,1.15,.13,yellow);
        for(const s of [-1,1]){
          box(s*1.112,.67,2.4,.136,1.04,4.77,yellow);
          box(s*1.115,1.215,2.4,.18,.107,4.87,amber);
          for(let j=0;j<6;j++)box(s*1.208,.685,.28+j*.84,.1,1.1,.13,amber,.16);
          for(let j=0;j<5;j++)box(s*1.218,.184,.32+j*.84,.026,.106,.56,white);
        }
        for(let j=0;j<37;j++)
          box(rand()*1.48-.74,.4+rand()*.48,.54+rand()*2.82,.55,.62,.63,j%2?shadow:0x987458,rand(),rand(),rand());
      });
      const rod=branch(base,0,1.02,-2.32);
      batch(rod,()=>{cyl(0,.5,0,.109,1,silver);cyl(0,.235,0,.158,.47,amber);});
      o.pose=(_,pulse)=>{
        pivot.rotation.x=-.31-pulse*.31;
        const h=.29-3.3*Math.sin(pivot.rotation.x),d=3.3*Math.cos(pivot.rotation.x)-1.25;
        rod.rotation.x=Math.atan2(d,h);rod.scale.y=Math.hypot(h,d);
      };
    });
    vehicle('concreteMixer','搅拌车',102,400.3,PI,2.45,7.42,3.33,o=>{
      truck(white);
      for(const s of [-1,1]){
        box(s*.82,1.24,-1.1,.24,.27,4.59,blue);
        beam([s*.8,1.22,-2.85],[s*.58,2.15,-2.75],.155,blue);
      }
      const pivot=movable(o,0,2.32,-.92);
      pivot.rotation.x=.155;
      const drum=branch(pivot);
      batch(drum,drumFinish);
      cyl(0,3,-3.23,.27,.59,steel,0,0,9,2.6);
      box(0,2,-3.315,.62,.18,1.7,silver,-.82);
      for(const x of [.52,1])box(x,1.78,-3.58,.055,2.61,.056,silver);
      for(let k=0;k<8;k++)box(.76,.57+.31*k,-3.6,.49,.052,.071,silver);
      o.pose=(dt,pulse)=>{drum.rotation.z+=dt*(.7+3.5*pulse);};
    });
    vehicle('pumpTruck','泵车',115,424,0,2.42,7.32,3.3,o=>{
      truck(0xdb4d37);
      box(0,1.55,-1.08,2.08,.81,4.66,white);
      for(const s of [-1,1]){
        box(s*1.046,1.58,-1.12,.024,.29,4.18,red);
        for(const k of [-1,1]){
          const z=-1.16+1.66*k;
          box(s*1.85,.97,z,2.34,.25,.28,red);
          cyl(s*2.9,.67,z,.117,1.26,silver);
          box(s*2.9,.088,z,.62,.18,.62,ink);
          solid(s*2.9,z,.48,.47,0,1.26);
          for(let i=0;i<4;i++)box(s*(1.54+.35*i),.974,z,.15,.256,.288,white);
        }
      }
      cyl(0,2.05,.13,.81,.42,red);
      const boom=[[0,2.28,.13],[-.85,9.84,.31],[-4.25,17.16,.29],[-10.48,20.22,.1],[-13.49,19.06,.05]];
      for(let i=1;i<boom.length;i++){
        const a=boom[i-1],b=boom[i];
        beam(a,b,.42-i*.044,red);
        beam([a[0],a[1],a[2]-.31],[b[0],b[1],b[2]-.31],.131,white,true);
        cyl(...b,.245,.53,red,half);
        cyl(...b,.115,.585,steel,half);
        const p=boom[i+1];if(!p)continue;
        const pt=(v,d)=>v.map((val,j)=>val*d+b[j]*(1-d));
        beam(pt(a,.22),pt(p,.21),.135,ink,true);
        beam(pt(a,.22),pt(p,.11),.215,silver,true);
      }
      const hose=movable(o,-13.49,19.06,-.24);
      batch(hose,()=>{cyl(0,-1.3,0,.116,2.71,ink);cyl(0,-2.63,0,.141,.13,steel);});
      o.pose=(dt,pulse)=>{hose.rotation.z=.034*Math.sin(t*1.1)+.22*pulse;};
    });
  }

  function scoop(width,depth,height){
    box(0,.075,depth*.45,width,.136,depth,ink,.11);
    box(0,height*.48,.077,width,height,.177,ink,-.19);
    for(const s of [-1,1]){
      box(s*(width/2-.041),height*.356,depth*.36,.09,height*.72,depth*.82,0x444749,.34);
      box(s*(width/2-.041),height*.63,depth*.174,.104,height*.39,depth*.37,0x444749,.34);
    }
    for(let j=-2;j<=2;j++)box(j*width*.2,.034,depth,.128,.083,.27,silver,.054);
  }
  function earthFleet(){
    vehicle('excavator','履带挖掘机',117.64,402.3,0,2.81,3.56,2.7,o=>{
      for(const s of [-1,1]){
        const x=s*1.013;
        box(x,.45,0,.661,.86,2.96,ink);
        for(let k=-2;k<=2;k++){
          cyl(x,.47,k*.677,.427,.7,tire,0,half,12);
          cyl(x+s*.36,.47,k*.677,.305,.093,steel,0,half,10);
          cyl(x+s*.41,.47,k*.677,.161,.102,ink,0,half,8);
        }
        for(let j=0;j<13;j++){
          for(const y of [.08,.86])box(x,y,-1.44+.233*j,.81,.128,.207,0x45494c);
        }
        for(const k of [-1,1])for(let j=1;j<6;j++){
          const a=PI*j/6;
          box(x,.47+.394*Math.cos(a),k*(1.44+.394*Math.sin(a)),.803,.112,.21,0x45494c,k*a);
        }
      }
      cyl(0,.91,0,.953,.39,ink,0,0,16);
      const house=movable(o,0,1.04,0);
      batch(house,()=>{
        box(0,.21,-.14,2.6,.42,3.24,yellow);
        box(0,.76,-1.163,2.66,1.03,1.51,yellow);
        box(0,.75,-1.93,2.67,.47,.055,ink);
        for(let i=0;i<4;i++)box(1.335,.654+i*.111,-1.2,.02,.048,.86,ink);
        cyl(.89,1.46,-1.24,.09,.57,ink);
        cab(-.68,.372,.552,1.22,1.81,1.68,ink);
        box(.677,.577,.21,1.24,.87,1.42,yellow);
        lamp(-.67,2.124,1.492,.52,.083,.074,0xffe9a5);
      });
      const shoulder=branch(house,.466,.68,.79);
      batch(shoulder,()=>{
        for(const s of [-1,1]){
          const x=.219*s;
          beam([x,0,0],[x,2.35,1.49],.32,yellow);
          beam([x,2.33,1.42],[x,2.97,3.58],.31,yellow);
          beam([x*1.77,.04,.48],[x*1.77,2.33,1.68],.114,silver,true);
          beam([x*1.77,.04,.48],[x*1.77,1.21,1.06],.19,ink,true);
          beam([x,2.53,1.12],[x,3.193,3.558],.049,ink,true);
        }
        beam([0,2.65,1.68],[0,3.41,3.52],.133,silver,true);
        beam([0,2.65,1.68],[0,3.1,2.76],.213,ink,true);
        cyl(0,2.96,3.55,.213,.93,steel,0,half);
      });
      const arm=branch(shoulder,0,2.96,3.55);
      batch(arm,()=>{
        beam([0,.47,-.04],[0,-3.69,1.24],.43,yellow);
        beam([0,.2,.33],[0,-3.56,1.66],.116,silver,true);
        beam([0,.2,.33],[0,-2.04,1.11],.21,ink,true);
        cyl(0,-3.56,1.22,.195,.973,steel,0,half);
      });
      const bucket=branch(arm,0,-3.56,1.22);
      batch(bucket,()=>at(0,-.8,.3,PI,()=>scoop(1.28,1.04,1.08)));
      const bucketPosition=new THREE.Vector3(),bucketShape=CONTACT3.trackingPart(o,1.26,1.08,.91);
      o.pose=(dt,pulse)=>{
        house.rotation.y=.178*Math.sin(t*.29);
        shoulder.rotation.x=-.104-.093*Math.sin(t*.92)-pulse*.18;
        arm.rotation.x=.036+.117*Math.sin(t*.92-.69);
        bucket.rotation.x=-.27+.35*Math.sin(t*.92-.34)-pulse*.46;
        bucketShape(bucket.localToWorld(bucketPosition.set(0,-.39,-.16)),plan.yaw+house.rotation.y);
      };
    });
    vehicle('wheelLoader','轮式装载机',120.67,414.75,PI,2.45,4.27,2.68,o=>{
      axle(-1.34,.756,1);axle(1.244,.756,1);
      box(0,.92,0,1.578,.585,4.11,ink);
      box(0,1.424,-1.585,2.16,.877,1.64,yellow);
      box(0,1.426,-2.412,1.49,.58,.09,ink);
      for(let i=0;i<4;i++)box(0,1.21+i*.14,-2.478,1.24,.04,.025,steel);
      cab(0,1.41,-.065,1.626,1.47,1.574,yellow);
      for(const s of [-1,1]){
        box(s,1.586,-1.378,.8,.105,1.851,yellow);
        box(s,1.586,1.378,.8,.105,1.851,yellow);
      }
      const lift=movable(o,0,1.61,.63);
      batch(lift,()=>{
        for(const s of [-1,1]){
          beam([s*.602,0,0],[s*.61,-.886,1.98],.222,yellow);
          beam([s*.38,-.41,.17],[s*.38,-.812,1.67],.14,silver,true);
          beam([s*.38,-.41,.17],[s*.38,-.67,1.05],.225,ink,true);
          cyl(s*.626,-.886,1.98,.163,.328,steel,0,half);
        }
        at(0,-1.5,1.943,0,()=>scoop(2.75,1.214,1.09));
      });
      const bucketPosition=new THREE.Vector3(),bucketShape=CONTACT3.trackingPart(o,2.71,1.19,1.06);
      o.pose=(dt,pulse)=>{
        lift.rotation.x=-pulse*.42;
        bucketShape(lift.localToWorld(bucketPosition.set(0,-.997,2.536)),plan.yaw+PI);
      };
    });
    vehicle('roadRoller','单钢轮压路机',114.58,414.01,PI,2.19,4.78,2.7,o=>{
      box(0,.914,0,1.72,.55,3.52,amber);
      axle(-1.55,.64,.86);
      box(0,1.285,-1.52,2.1,.582,1.692,yellow);
      cab(0,1.144,-.199,1.5,1.49,1.366,ink);
      box(0,2.758,-.113,1.955,.134,1.81,yellow);
      for(const s of [-1,1]){
        box(s*1.05,.786,1.26,.145,.374,2.13,yellow);
        cyl(s*1.13,.81,1.594,.297,.097,ink,0,half);
        cyl(s*1.185,.81,1.594,.184,.059,yellow,0,half);
      }
      const roll=movable(o,0,.807,1.594);
      batch(roll,()=>{
        cyl(0,0,0,.805,1.97,steel,0,half,24);
        for(const k of [-1,1])cyl(.989*k,0,0,.71,.039,shadow,0,half,24);
        box(0,.803,0,1.936,.012,.066,shadow);
      });
      o.pose=(dt,pulse)=>{roll.rotation.x+=dt*3.5*pulse;};
    });
  }

  function towerCrane(){
    const [x,z]=plan.local(plan.tower.x,plan.tower.z);
    at(x,grade,z,0,()=>{
      mast=asset('towerCrane',o=>{
        solid(0,0,2.97,2.97,0,.6);
        solid(0,0,1.65,1.65,.6,23.28);
        box(0,.3,0,3,.6,3,cement);
        for(const s of [-1,1])for(const v of [-1,1]){
          box(s*.755,.664,v*.755,.421,.156,.421,ink);
          box(s*.755,12.1,v*.755,.144,23.05,.144,yellow);
        }
        for(let k=0;k<14;k++){
          const y=.72+k*1.63;
          for(let side=0;side<4;side++)at(0,y,0,side*half,()=>{
            box(0,0,.741,1.6,.085,.089,amber);
            const x=k%2?.746:-.746;
            beam([x,0,.76],[-x,1.62,.76],.08,yellow);
          });
          if(k%4===2)box(0,y,0,1.881,.111,1.867,steel);
        }
        for(const k of [-1,1])box(k*.272,11.87,-.435,.043,22.16,.041,silver);
        for(let i=0;i<70;i++)box(0,1.146+i*.312,-.435,.57,.045,.042,silver);
        cyl(0,23.573,0,1.373,.499,ink,0,0,16);
        slewing=movable(o,0,23.88,0);
        batch(slewing,()=>{
          box(0,0,0,2.77,.38,4.693,yellow);
          box(0,.09,-4.15,1.863,.342,7.04,yellow);
          cab(-1.224,.152,1.22,1.372,1.83,1.867,yellow);
          box(0,.86,-3.233,1.51,1.195,2.174,steel);
          for(let j=0;j<5;j++)box(0,.267,-5.651-j*.433,2.03,1.738,.397,cement);
          // 三角截面桁架，起重臂拉杆与平衡臂共用塔帽。
          for(const s of [-1,1]){
            beam([s*.729,0,-1.52],[s*.27,4.672,0],.17,yellow);
            beam([s*.729,0,1.13],[s*.27,4.672,0],.17,yellow);
            for(const z of [-6.76,9.52,18.238])
              beam([s*.22,4.605,0],[s*.52,.421,z],.053,ink,true);
            box(s*.594,.19,11,.131,.194,20.737,yellow);
            box(s*.82,.628,-4.42,.047,.052,6.13,yellow);
            for(let k=1;k<=7;k++)box(s*.82,.433,-k,.057,.643,.055,amber);
          }
          box(0,1.323,11,.107,.127,20.737,yellow);
          for(let k=0;k<16;k++){
            const a=.63+k*1.294,b=a+1.294;
            box(0,.191,a,1.179,.095,.093,amber);
            for(const s of [-1,1]){
              beam([s*.578,.213,a],[0,1.323,(a+b)/2],.083,yellow);
              beam([0,1.323,(a+b)/2],[s*.578,.213,b],.083,yellow);
            }
          }
          box(0,.724,21.28,1.199,1.257,.152,amber);
          for(const p of [[0,4.835,0],[0,1.418,21.28],[0,1.235,-7.54]])lamp(...p,.159,.22,.156,0xff4a28);
          for(const x of [-.977,.977])lamp(x,-.242,.945,.63,.13,.47,0xffefb6);
        });
        sign(slewing,0,.267,-7.593,1.938,1.04,'南港','NG  •  02','#16485c');
        trolley=branch(slewing,0,0,10.47);
        batch(trolley,()=>{
          box(0,-.051,0,1.58,.299,1.24,ink);
          for(const s of [-1,1]){
            cyl(s*.45,-4.221,0,.271,.187,amber,half);
            box(s*.435,-2.257,0,.039,4.092,.041,ink);
            beam([s*.273,-4.47,0],[s*1.31,-5.97,0],.051,ink,true);
          }
          box(0,-4.451,0,.663,.317,.341,yellow);
          put(RIG.torusG(.154,.045,5,10),ink,0,-4.696,0);
          for(let k=0;k<9;k++)
            cyl(0,-6.04-Math.floor(k/5)*.19,(k%5-2)*.216,.106,4.26,k%3?rust:0x793929,0,half,8);
          for(const s of [-1,1])box(s*1.31,-6.146,0,.092,.474,1.103,ink);
        });
      });
    });
  }

  function rail(x,y,z,length,angle=0,owned=true){
    const run=()=>{
      box(0,y+.15,0,length,.221,.061,amber);
      box(0,y+.994,0,length,.072,.062,red);
      box(0,y+.557,0,length,.051,.052,white);
      const n=Math.ceil(length/2.06);
      for(let k=0;k<=n;k++)box(length*(k/n-.5),y+.539,0,.066,1.07,.066,red);
      for(let k=.42;k<length-.14;k+=1.1)
        box(k-length/2,y+.994,0,.337,.074,.064,white);
      if(owned)solid(0,0,length,.082,y,1.042);
    };
    at(x,0,z,angle,()=>owned?asset('safetyFence',run):run());
  }
  // 双跑楼梯的两座平台与受力梁分开，楼板在梯井处真实留洞。
  const well={x0:92.91,x1:97.34,mid:94.38,z0:422.22,z1:425.68,split:423.95};
  function stairView(x,z){
    if(!plan || collapsed || rat.siteFall)return null;
    [x,z]=plan.local(x,z);
    const w=well,u=w.x1-x,v=z-w.split;
    if(u<=-1.2 || x<w.x0 || z<=w.z0 || z>=w.z1)return null;
    const s={alongX:true,azimuth:plan.yaw,run:w.x1-w.mid,depth:w.x1-w.x0-.04,lane:w.split-w.z0-.04,
      center:.047,rise:plan.storey};
    return {s,u,v,gap:u<0?-u:undefined};
  }
  function stairs(y){
    const w=well;
    const run=w.x1-w.mid,rise=plan.storey/2,depth=(w.z1-w.z0)/2;
    box((w.x0+w.mid)/2,y+rise-.1,w.split,w.mid-w.x0,.2,depth*2,cement);
    for(let i=0;i<2;i++){
      const z=i?w.split+depth/2:w.split-depth/2;
      const h=i?y+rise:y,dir=i?1:-1;
      for(let k=0;k<10;k++){
        const x=(i?w.mid:w.x1)+dir*run*(k+.5)/10,top=h+(k+1)*rise/10;
        box(x,top-.17,z,run/10+.003,.34,depth-.02,cement);
        box(x-dir*(run*.05-.024),top+.009,z,.046,.018,depth-.049,yellow);
      }
      const x0=i?w.mid:w.x1,x1=i?w.x1:w.mid;
      for(const side of [-1,1]){
        const edge=z+side*(depth/2-.044);
        beam([x0,h+.981,edge],[x1,h+rise+.981,edge],.059,red);
        beam([x0,h+.42,edge],[x1,h+rise+.42,edge],.042,white);
        for(let j=0;j<=4;j++)box(x0+(x1-x0)*j/4,h+rise*j/4+.509,edge,.059,.974,.056,red);
      }
    }
    for(const z of [w.z0,w.z1])rail((w.x0+w.mid)/2,y+rise,z,w.mid-w.x0,0,false);
    rail(w.x0,y+rise,w.split,w.z1-w.z0,half,false);
  }
  function scaffold(x,z,n,angle){
    at(x,grade,z,angle,()=>{
      for(let bay=0;bay<n;bay++)at((bay+.5-n*.5)*2.54,0,0,0,()=>asset('scaffold',()=>{
        solid(0,0,2.52,1.17,0,17.25);
        for(const u of [-1,1]){
          box(u*1.253,8.69,.51,.067,17.38,.071,steel);
          box(u*1.253,8.69,-.51,.061,17.38,.071,silver);
        }
        box(0,17.319,.504,2.53,.077,.08,yellow);
        for(let k=0;k<11;k++){
          const y=k*1.6+.093;
          box(0,y,.524,2.542,.061,.062,silver);
          if(k%2===0)box(0,y,0,2.54,.112,1.12,timber);
          if(k===10)continue;
          beam([-1.24,y,.511],[1.24,y+1.54,.511],.061,steel);
          beam([1.24,y,.511],[-1.24,y+1.54,.511],.06,silver);
          // 透空网布条带在转角接缝处收边，保留底部运料通道。
          if(k>=2 && k<10 && !(k>=8 && bay===0)){
            box(0,y+.8,.424,2.51,1.474,.034,k%4===0?0x33857e:teal);
            for(let r=1;r<4;r++)box(0,y+r*.39,.45,2.521,.031,.028,0x529889);
          }
        }
        for(let k=1;k<=5;k++)box(0,k*3.2+.242,.575,2.538,.16,.064,k%2?yellow:amber);
      }));
    });
  }
  function concreteFrame(){
    const w=well,f=footprint,h=plan.storey,n=plan.floors;
    // 楼板限制镜头，行走则按梯面高度计算，避免最后两级与楼板侧边顶住。
    const soffit={type:'stairs',family:'site',cameraOnly:true,get broken(){return collapsed;}};
    const xs=[92.33,98.47,104.66],zs=[411.38,416.45,421.57,426.65];
    function slab(x0,z0,x1,z1,y){
      const x=(x0+x1)/2,z=(z0+z1)/2;
      box(x,y-.117,z,x1-x0,.234,z1-z0,cement);
      CONTACT3.cityPart(...plan.world(x,z),x1-x0,z1-z0,y-.234,.234,plan.yaw,false,soffit);
    }
    function cage(x,y,z,height){
      asset('rebarCage',()=>{
        for(const s of [-1,1])for(const k of [-1,1])
          cyl(x+s*.177,y+height/2,z+k*.177,.031,height,rust,0,0,6);
        for(let i=.181;i<height-.12;i+=.362){
          for(const s of [-1,1]){
            box(x,y+i,z+s*.197,.428,.032,.028,rust);
            box(x+s*.193,y+i,z,.029,.03,.418,rust);
          }
        }
        solid(x,z,.43,.429,y,height);
      });
    }
    for(let k=0;k<n;k++){
      const y=grade+h*k,top=y+h;
      slab(f.x0,f.z0,f.x1,w.z0,top);slab(f.x0,w.z1,f.x1,f.z1,top);
      slab(f.x0,w.z0,w.x0,w.z1,top);slab(w.x1,w.z0,f.x1,w.z1,top);
      stairs(y);
      for(const z of zs)box(98.5,top-.356,z,12.91,.32,.42,0xa4a196);
      for(const x of xs){
        box(x,top-.332,419,.45,.31,15.749,0x96968e);
        for(const z of zs)asset('concretePost',o=>{
          if(!k)columns.push(o);
          box(x,y+h/2,z,.495,h,.507,k%2?0xadaea7:0xb7b4a9);
          box(x,y+.281,z,.518,.434,.534,shadow);
          if(!k){
            for(let j=0;j<4;j++)box(x,y+.443+j*.21,z,.513,.207,.522,j%2?ink:yellow);
          }
          solid(x,z,.5,.51,y,h-.2);
        });
      }
      for(let j=0;j<2;j++){
        const a=xs[j],b=xs[j+1];
        rail((a+b)/2,top,411.124,b-a);
        rail((a+b)/2,top,426.93,b-a);
      }
      for(const x of [92.12,104.894])for(let j=0;j<3;j++)
        rail(x,top,(zs[j]+zs[j+1])/2,zs[j+1]-zs[j],half);
      // 洞口防护只在三个封闭边设置，东侧是楼梯出入口。
      for(const z of [w.z0,w.z1])rail((w.x0+w.x1)/2,top,z,w.x1-w.x0,0,false);
      rail(w.x0,top,w.split,w.z1-w.z0,half,false);
      if(k===n-1)rail(w.x1,top,(w.z0+w.split)/2,w.split-w.z0,half,false);
      // 墙体进度由下往上递减，灰缝和构造柱分段收口。
      for(let section=0;section<3;section++){
        const rows=[10,6,3,0,0][k]-(section===1?3:0);
        if(rows<=0)continue;
        at(section===2?101.6:92.379,y,section===2?426.57:413.92+section*5.1,section===2?0:half,()=>{
          asset('blockWall',()=>{
            for(let j=0;j<rows;j++)for(let i=0;i<7;i++){
              if(j>rows-3 && i>j%3+3)continue;
              if(k===0 && i>1 && i<5 && j>=4 && j<9)continue;
              box((i-3)*.598+(j%2-.5)*.3,.128+j*.254,0,.585,.244,.203,(i+j)%3?0xc39877:0xcba482);
            }
            solid(0,0,4.28,.208,0,rows*.254);
          });
        });
      }
    }
    const y=grade+n*h;
    for(const x of xs)for(const z of zs){
      if(x<94 && z<421 || x>103 && z>422){
        asset('formwork',()=>{
          box(x,y+1.42,z,.683,2.84,.709,timber);
          for(let i=0;i<6;i++)box(x,y+.27+i*.449,z,.752,.07,.761,ink);
          for(const s of [-1,1])beam([x,y+2.16,z],[x+(x<94?1.22:-1.22),y+.046,z+s*.95],.088,steel);
          solid(x,z,.76,.769,y,2.883);
        });
        cage(x,y+2.836,z,.65);
      }else cage(x,y,z,1.35+rand()*.663);
    }
    // 小块双向绑筋面及模板堆，泵管末端正下方是浇筑作业区。
    for(let j=0;j<=16;j++){
      box(101.47,y+.021,421.89+j*.242,4.748,.026,.025,rust);
      box(99.14+j*.293,y+.046,423.82,.027,.025,3.86,rust);
    }
    stock(95.28,y,418.46,0,'timber');
    stock(101.21,grade+h*2,414.58,0,'block');
    scaffold(91.31,419,6,half);
    scaffold(98.5,427.715,5,0);
    // 东侧留下两个通行跨，避免把楼梯厅围死。
    scaffold(105.648,413.82,2,-half);
    asset('siteSign',o=>{
      box(95.35,grade+7.062,411.016,5.196,1.175,.142,blue);
      solid(95.35,411.016,5.196,.14,grade+6.477,1.175);
      sign(movable(o,95.35,grade+7.062,410.94),0,0,0,5.13,1.147,'南港二期 · 1 号楼','主体施工    /    注意上方吊物','#185467');
    });
  }
  function stock(x,y,z,a,kind){
    at(x,y,z,a,()=>asset(kind==='block'?'blockPallet':kind==='pipe'?'steelPipes':'woodPallet',()=>{
      const w=kind==='block'?1.7:3.455;
      for(const v of [-1,1])box(v*w*.352,.07,0,.168,.144,1.513,timber);
      if(kind==='pipe'){
        box(0,.174,0,w,.085,1.49,shadow);
        for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){
          const yy=.372+j*.27,zz=(i-1.5+j*.5)*.326;
          cyl(0,yy,zz,.16,3.513,steel,0,half,10);
          cyl(0,yy,zz,.126,3.534,ink,0,half,10);
        }
        for(const s of [-1,1])for(const k of [-1,1])
          beam([s*1.189,.228,k*.675],[s*1.189,1.059,k*.278],.052,ink);
      }else if(kind==='block'){
        for(let j=0;j<5;j++)for(let i=-1;i<2;i++)
          for(const s of [-1,1])box(i*.563,.26+j*.236,s*.313,.547,.218,.611,(i+j)%3===0?0xa97b5c:0xc59673);
      }else{
        for(let j=0;j<9;j++)box(0,.191+j*.086,0,w,.074,1.316,j%2?timber:0xd6a267);
        for(const s of [-1,1])box(s*1.014,.54,0,.047,.78,1.333,ink);
      }
      solid(0,0,w,1.449,0,kind==='block'?1.34:.97);
    }));
  }
  function cone(x,z){
    asset('trafficCone',()=>{
      box(x,.046,z,.445,.092,.432,ink);
      cyl(x,.364,z,.176,.599,amber,0,0,8,.19);
      cyl(x,.387,z,.124,.121,white,0,0,8,.759);
      solid(x,z,.309,.313,0,.606);
    });
  }
  function panels(x,z,len,angle){
    const n=Math.ceil(len/3.14),w=len/n;
    at(x,0,z,angle,()=>{
      for(let i=0;i<n;i++)asset('hoarding',()=>{
        const a=w*(i+.5)-len*.5;
        box(a,1.037,0,w,1.98,.094,i%2?blue:0x226382);
        box(a,.171,0,w,.342,.31,cement);
        box(a,1.834,0,w,.16,.106,white);
        box(a,.443,0,w,.067,.107,0x87c4ca);
        box(a-w/2,1.023,0,.121,2.121,.146,silver);
        for(let k=1;k<6;k++)box(a+w*(k/6-.5),1.08,0,.034,1.401,.124,0x376e88);
        solid(a,0,w,.219,.017,1.993);
      });
    });
  }

  function perimeter(){
    panels(96.84,395.25,13.18,0);
    panels(118.505,395.25,10.49,0);
    panels(107,430.75,33.5,0);
    for(const x of [90.25,123.75])panels(x,413,35.5,half);
    asset('siteGate',o=>{
      for(const x of [103.43,110.58,113.24]){
        const h=x>112?2.786:4.9;
        box(x,h/2,395.25,.445,h,.542,blue);
        box(x,.37,395.25,.53,.74,.66,cement);
        solid(x,395.25,.5,.604,0,h);
        lamp(x,h+.061,395.25,.263,.155,.238,0xffb65e);
      }
      box(107,4.426,395.25,7.594,.966,.509,blue);
      box(111.944,2.515,395.25,2.728,.585,.409,teal);
      for(const x of [104.13,109.82,111.941])lamp(x,x<111?3.913:2.202,395.25,1.069,.056,.26,0xffefd1);
      const g=movable(o,0,0,0);
      sign(g,107,4.436,394.988,7.431,.928,'南 港 二 期   •   施 工 现 场','车辆通道    /    限速 5 km/h     •     出场冲洗','#144565');
      sign(g,111.94,2.515,395.038,2.416,.561,'人员入口','佩戴安全帽','#176156');
      sign(g,107,4.436,395.518,7.41,.933,'驶出工地   请慢行','南港工业区    /    西港施工便道','#184860',0);
    });
    // 两个门之间留步行线。岗亭的检视窗与屋檐朝向车辆入口。
    asset('siteBooth',()=>{
      const x=115,z=397.13;
      box(x,1.265,z,2.73,2.52,2.883,white);
      box(x,2.59,z,3.011,.192,3.17,blue);
      box(x,1.446,z,2.77,.929,2.921,glass);
      box(x,.372,z,2.774,.283,2.9,blue);
      for(const s of [-1,1])for(const k of [-1,1])box(x+s*1.354,1.359,z+k*1.37,.113,2.463,.155,blue);
      box(x+.516,1.06,z+1.476,1.028,2.128,.067,blue);
      box(x+.516,1.519,z+1.525,.786,.793,.052,glass);
      box(x+.907,.964,z+1.537,.119,.072,.069,silver);
      lamp(x-.615,2.239,z+1.481,.614,.11,.052,0xffe6aa);
      solid(x,z,2.762,2.904,0,2.56);
    });
    for(const x of [103.94,110.06])for(const z of [396.463,398.46,400.457])cone(x,z);
    for(const x of [112.506,121.85]){
      asset('workLamp',()=>{
        box(x,.276,404,.851,.548,.896,cement);
        cyl(x,2.472,404,.089,4.92,steel);
        for(const s of [-1,1]){
          box(x+s*.315,4.766,404,.543,.401,.37,ink,.298);
          lamp(x+s*.315,4.714,404.18,.452,.279,.076,0xffebbe);
        }
        solid(x,404,.672,.644,0,4.9);
      });
    }
    at(121.399,0,424.91,-half,()=>asset('toolContainer',()=>{
      box(0,1.33,0,6.027,2.58,2.437,0x256079);
      box(0,2.639,0,6.11,.145,2.47,silver);
      for(let j=0;j<26;j++)box(j*.232-2.9,1.343,0,.081,2.389,2.528,blue);
      for(const x of [-3,3]){
        box(x,1.364,0,.111,2.661,2.58,silver);
        for(const s of [-1,1]){
          box(x*1.023,1.372,s*.619,.086,2.4,1.146,blue);
          box(x*1.04,1.395,s*.784,.034,2.2,.069,silver);
        }
      }
      solid(0,0,6.1,2.525,.004,2.655);
    }));
  }

  // 市政沥青标高与场内硬地相差约 14 cm。人员、车行两个入口共用找坡层。
  const apron={x0:103.24,x1:113.47,z0:392.99,z1:395.01,start:.028};
  function gradeAt(x,z){
    if(plan.contains(x,z))return grade;
    if(!plan.contains(x,z,2.1))return null;
    [x,z]=plan.local(x,z);
    const a=apron;
    if(x<a.x0 || x>a.x1 || z<a.z0 || z>a.z1)return null;
    return a.start+(z-a.z0)/(a.z1-a.z0)*(grade-a.start);
  }
  function driveway(){
    const a=apron,d=a.z1-a.z0,dy=grade-a.start,slant=-Math.atan2(dy,d),len=Math.hypot(d,dy);
    const y=(grade+a.start)*.5,z=(a.z0+a.z1)*.5;
    box((a.x0+a.x1)/2,y-.085,z,a.x1-a.x0,.17,len,0x8a867f,slant);
    box(107,y+.007,z,6.8,.016,len,0x636668,slant);
    box(107,y+.017,z,.079,.014,len,white,slant);
    box(111.93,y+.013,z,1.796,.031,len,0x438073,slant);
    for(const x of [111.11,112.75])box(x,y+.034,z,.09,.015,len,yellow,slant);
    for(const x of [103.71,110.26])box(x,y+.026,z,.101,.025,len,white,slant);
  }
  function yard(){
    box(107,-.0915,413,34,.183,36,0x94897a);
    box(98.5,.009,419,13.103,.018,16.078,0xa8a39a);
    box(107,.005,412.8,5.78,.011,35.6,0x868481);
    box(111.927,.014,399.43,1.8,.027,8.84,0x438073);
    for(const x of [111.11,112.748])box(x,.033,399.45,.092,.015,8.86,yellow);
    for(let i=0;i<7;i++)box(107,.023,402.7+i*.354,5.767,.024,.169,white);
    for(let i=0;i<19;i++)box(107,.018,396.8+1.764*i,.106,.027,.855,white);
    for(const s of [-1,1]){
      const x=107+1.457*s;
      box(x,.035,399.07,1.005,.042,3.948,ink);
      for(let j=0;j<22;j++)box(x,.066,397.26+j*.17,1.019,.049,.088,steel);
      for(let j=0;j<2;j++){
        at(x,.031,405.54+j*15.2,s===1?PI:0,()=>{
          box(0,0,0,.133,.013,1.933,white);
          for(const k of [-1,1])box(k*.172,0,.766,.112,.016,.638,white,0,-k*.58);
        });
      }
    }
    // 运输带切缝与洗车槽后方交错的湿轮印。
    for(let k=0;k<7;k++)box(107,.014,396.17+k*5.418,5.76,.007,.034,shadow);
    for(let j=0;j<2;j++)for(const side of [-1,1]){
      for(let k=0;k<29;k++){
        const a=j*.4+k*.074,x=105.66+2.89*j+.89*side;
        box(x+.21*Math.sin(a),.018,401.48+k*.231,.208,.008,.128,
          k<12?0x6f6c69:0x7b7875,0,.095*Math.cos(a));
      }
    }
    // 压实土、雨水车辙、砂石堆与开挖面。
    for(let i=0;i<199;i++){
      const x=90.563+rand()*32.913,z=395.647+rand()*34.668;
      if(x>104 && x<113 || x<105 && z>410.9 && z<427)continue;
      box(x,.002+rand()*.003,z,.064+rand()*.39,.006,.079+rand()*.362,i%2?0x82786d:0xaa9986,0,rand()*PI);
    }
    for(const x of [115.22,120.31])for(const s of [-1,1])for(let k=0;k<24;k++)
      box(x+s*.981+.219*Math.sin(k*.28),.009,408.875+k*.417,.453,.014,.192,0x786957,0,.214*s);
    box(117.988,.01,407.546,5.269,.019,3.515,0x705341);
    // 截到最后一块固定地面，排除可破坏的石堆、机械和上层楼板。
    parts.treadEnd=parts.solid.reduce((n,p)=>n+(p.g.index?.count??p.g.attributes.position.count),0);
    for(const [x,z,r] of [[121.486,407.586,1.53],[120.169,408.392,1.134],[116.518,407.62,.899],[92.202,398.672,1.263],[92.324,400.17,.91]]){
      asset('gravelPile',()=>{
        cyl(x,.418*r,z,r,.836*r,0x986844,0,0,9,.31);
        for(let i=0;i<19;i++){
          const a=rand()*2*PI,d=r*(.33+.657*rand()),s=.119+rand()*.393;
          box(x+d*Math.sin(a),Math.max(.094,r-d*.95),z+d*Math.cos(a),s,.8*s,s,
            [0xc49b70,0x895e42,0x9f7451,shadow][i%4],rand(),a,rand());
        }
        solid(x,z,r*1.515,r*1.512,0,r*.813);
      });
    }
    for(const [x,z] of [[115.03,406.01],[114.392,407.93],[115.155,409.527],[119.633,409.983],[121.691,409.783]])cone(x,z);
    stock(93.56,0,403.37,0,'pipe');stock(93.56,0,405.29,0,'pipe');
    stock(93.318,0,408.24,0,'timber');stock(101.85,0,407.76,half,'timber');
    stock(121.217,0,397.476,0,'timber');stock(112.78,0,429.221,0,'pipe');
    for(const x of [117.738,119.739,121.744])stock(x,0,429.405,0,'block');
    for(const x of [111.174,121.09,122.245]){
      const z=x<116?415.843:419.567;
      asset('barrel',()=>{
        cyl(x,.474,z,.331,.948,red,0,0,14);
        for(const h of [.069,.34,.671,.935])cyl(x,h,z,.349,.052,h<.15?ink:white,0,0,14);
        solid(x,z,.64,.64,0,.95);
      });
    }
  }

  let shaft;
  function stairRails(){
    const w=well,y=grade,mid=(w.x1+w.x0)/2,run=w.x1-w.mid,H=plan.storey*plan.floors;
    // 固定护栏也是上下跑的分界。它和楼梯属于结构，随整栋框架坍塌。
    shaft={family:'site',type:'stairs'};
    const barrier=(x,z,width,depth,low,h)=>CONTACT3.cityPart(...plan.world(x,z),width,depth,low,h,plan.yaw,false,shaft);
    for(const z of [w.z0,w.z1]){
      barrier(mid,z,w.x1-w.x0,.08,y,H+1);
      rail(mid,y,z,w.x1-w.x0,0,false);
    }
    barrier(w.x0,w.split,.08,w.z1-w.z0,y,H+1);
    rail(w.x0,y,w.split,w.z1-w.z0,half,false);
    barrier((w.mid+w.x1)/2,w.split,run,.094,y,H+1);
    const d=(w.z1-w.z0)/2;
    barrier(w.x1,w.split+d/2,.09,d,y,1.1);
    rail(w.x1,y,w.split+d/2,d,half,false);
    barrier(w.x1,w.split-d/2,.09,d,y+H,1.1);
  }
  function build(parent,data){
    plan=data;root=branch(parent,plan.origin[0],0,plan.origin[1]);root.name=plan.name;
    root.rotation.y=plan.yaw;
    structure=branch(root);structure.name='1号楼 · 主体结构';
    seed=187453;collapsed=false;t=0;
    assets=[];vehicles=[];frameParts=[];columns=[];
    boxGeo=new THREE.BoxGeometry(1,1,1);
    mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.81,metalness:.032});
    SURFACE3.apply(mat,'mixedProp',true);
    lit=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    shadeMat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.86,
      depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    paving=CR3.walkLayer();
    batch(root,()=>{
      driveway();
      at(0,grade,0,0,()=>{yard();perimeter();});
      roadFleet();earthFleet();towerCrane();
    });
    batch(structure,()=>{concreteFrame();stairRails();});
    stone=new THREE.DodecahedronGeometry(1,0);
    aggregate=new THREE.MeshStandardMaterial({color:0x927663,roughness:.92});
    cementMix=new THREE.MeshStandardMaterial({color:0x9a9c9a,roughness:.86});
    root.visible=false;
    for(const o of vehicles)o.pose(0,0);
    return {itemCount:assets.length,topMax:grade+28.94};
  }
  // The origin is the discharge end of each machine, measured from its chassis.
  // Loose material follows an arc. Only actual contact with yard stock causes loss.
  const discharge={
    wheelLoader:[0,1.56,-3.23,0,-2.35],excavator:[.22,2.18,4.1,-.9,2.35],
    roadRoller:[0,.36,-2.47,.15,-3.42],dumpTruck:[-3.68,1.77,0,-2.58,.92],
    concreteMixer:[0,1.54,3.72,0,3.61],pumpTruck:[-13,16.38,-.24,1.22,-.45]
  };
  function release(o){
    const [dx,h,dz,vx,vz]=discharge[o.type],side=Math.abs(vz)>=Math.abs(vx);
    const mix=o.type==='concreteMixer'||o.type==='pumpTruck';
    const [x,z]=plan.local(o.x0,o.z0);
    Evidence.hop(o,mix?'混凝土溢出':'碎石滚落');
    for(let i=-2;i<=2;i++){
      const m=new THREE.Mesh(stone,mix?cementMix:aggregate),r=.17+.024*(i&1);
      m.scale.set(r*1.1,r*.93,r);m.castShadow=true;
      m.position.set(x+dx+(side?i*.24:0),grade+h+Math.abs(i)*.095,z+dz+(side?0:i*.24));
      root.add(m);
      loads.push({mesh:m,source:o,cause:Evidence.of(o),mix,r,t:0,bounces:0,
        vx:vx+(side?i*.31:0),vy:mix?-.75:1.64,vz:vz+(side?0:i*.31)});
    }
  }
  function moveLoads(dt){
    for(let i=loads.length-1;i>=0;i--){
      const l=loads[i],p=l.mesh.position;
      l.t+=dt;l.vy-=9.81*dt;
      p.x+=l.vx*dt;p.y+=l.vy*dt;p.z+=l.vz*dt;
      l.mesh.rotation.x+=dt*l.vz/l.r;l.mesh.rotation.z-=dt*l.vx/l.r;
      let retire=l.t>3.25;
      if(p.y<grade+l.r){
        p.y=grade+l.r;l.vy=Math.abs(l.vy)*.31;l.vx*=.81;l.vz*=.81;
        retire=retire||l.mix||++l.bounces>3;
      }
      const [x,z]=plan.world(p.x,p.z);
      if(!retire){
        for(const a of CITYPARTS.query(x,p.y-l.r,z,l.r,l.r*2,'street')){
          if(a===l.source||a.family!=='site'||a.broken||a.chassis||a.type==='towerCrane')continue;
          const hit={x,z,base:grade,y:p.y,scope:'street'};
          Evidence.within(l.cause,CITYDAMAGE.damage,a,2,true,true,hit);
          retire=true;break;
        }
      }
      if(retire){
        if(!G.inBuilding&&!G.floor)WRECK3.scatter({x,y:p.y,z,base:grade,scope:'street'},'stone',4,.58);
        root.remove(l.mesh);loads.splice(i,1);
      }
    }
  }
  function update(dt,eye){
    if(!root)return;
    const near=(eye.x-(plan.x0+plan.x1+1)*.5)**2+(eye.z-(plan.y0+plan.y1+1)*.5)**2;
    root.visible=near<185**2;
    if(!root.visible)return;
    const step=Number.isFinite(dt)?Math.min(dt,.1):0;
    t+=step;
    if(!mast.broken){
      slewing.rotation.y=-.021+.143*Math.sin(t*.118);
      trolley.position.z=10.19+3.72*Math.sin(t*.26);
    }
    if(near>89**2)return;
    for(const o of vehicles){
      if(o.broken)continue;
      const was=o.run;
      o.run=Math.max(0,o.run-step);
      if(was>2.32&&o.run<=2.32)release(o);
      o.pose(step,Math.sin(o.run*PI/3.5));
    }
    if(step&&loads.length)moveLoads(step);
  }
  function inFrame(x,z){
    const f=plan.frame;
    return x>=f.x0 && x<=f.x1 && z>=f.z0 && z<=f.z1;
  }
  function inStairwell(x,z){
    return x>=well.x0 && x<well.x1 && z>well.z0 && z<well.z1;
  }
  function stairY(x,z,last){
    [x,z]=plan.local(x,z);
    const w=well,H=plan.storey;
    const inside=inStairwell(x,z);
    const u=clamp((w.x1-x)/(w.x1-w.mid),0,1);
    // 取离脚底最近的一跑。只根据实际水平位移爬升，可停步、倒退或在平台掉头。
    const lift=inside?(z<w.split?u:2-u)*H/2:0;
    const level=clamp(Math.round((last-grade-lift)/H),0,plan.floors-(inside?1:0));
    return grade+level*H+lift;
  }
  function clear(r){r.siteY=null;r.siteFall=0;}
  function move(r,dt){
    const startX=r.x/TILE,startZ=r.y/TILE;
    const base=plan && gradeAt(startX,startZ);
    if(base==null){
      if(r.siteY!=null)clear(r);
      return false;
    }
    const scale=!collapsed && !r.siteFall && !r.spray && !r.pushed &&
      inStairwell(...plan.local(startX,startZ)) ? CFG.stairSpeedScale : 1;
    const dx=r.vx*dt*scale,dz=r.vy*dt*scale;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/(.084*TILE)));
    r.siteY??=base;
    for(let i=0;i<n;i++){
      const ox=r.x,oz=r.y;
      CONTACT3.move(r,dx/n,dz/n,11);
      const x=r.x/TILE,z=r.y/TILE;
      if(!inFrame(x,z) && !r.siteFall && r.siteY<=grade){
        r.siteY=gradeAt(x,z);
        continue;
      }
      if(r.siteFall || collapsed || !inFrame(x,z)){
        // 撞开临边护栏之后可以跌落，落地前仍按自身高度查询接触。
        if(r.siteY>grade){
          r.siteFall=(r.siteFall||0)+dt*15/n;
          r.siteY=Math.max(grade,r.siteY-r.siteFall*dt/n);
          if(r.siteY===grade)r.siteFall=0;
        }
        continue;
      }
      const y=stairY(x,z,r.siteY);
      if(Math.abs(y-r.siteY)>.31){r.x=ox;r.y=oz;continue;}
      r.siteY=y;
    }
    return true;
  }
  // siteY 继续描述结构层和跌落状态，钢条等凸起只改变实际落脚高度。
  function elevated(){return rat.siteY>grade+.001||!!rat.siteFall;}
  function pavingPeak(x,z,r){
    if(!plan||!plan.contains(x,z,2.1+r))return -Infinity;
    return paving.peak(...plan.local(x,z),r);
  }
  function ground(px,pz){
    if(!plan)return null;
    const x=px/TILE,z=pz/TILE,y=gradeAt(x,z);
    if(y==null)return null;
    if(px===rat.x&&pz===rat.y&&elevated())return rat.siteY;
    return Math.max(y,paving.at(...plan.local(x,z))??y);
  }
  // 交互点投影到车身近侧，避免必须走到不可穿过的底盘中心才能操作。
  const actions={dumpTruck:'升起货斗',concreteMixer:'加速搅拌',pumpTruck:'启动泵送',
    excavator:'操纵挖斗',roadRoller:'转动钢轮',wheelLoader:'升起铲斗'};
  function nearby(){
    if(!plan || !plan.contains(rat.x/TILE,rat.y/TILE,3) || rat.siteY>grade+.5)return [];
    const hits=[],x=rat.x/TILE,z=rat.y/TILE;
    for(const o of vehicles){
      if(o.broken || o.run>0)continue;
      // 交互点落在底盘外 25cm，确保从任意方向走近都能稳定锁定。
      const b=o.chassis,cx=clamp(x,b.x0-.25,b.x1+.25),cz=clamp(z,b.z0-.25,b.z1+.25);
      if(Math.hypot(cx-x,cz-z)>3.2)continue;
      hits.push({kind:'street',ref:{machine:o,cx,cz},x:cx*TILE,y:cz*TILE,r:2.6*TILE,
        label:o.name,verb:actions[o.type],hint:''});
    }
    if(!collapsed){
      for(const col of columns){
        if(col.broken || !col.box)continue;
        const b=col.box,cx=clamp(x,b.x0-.25,b.x1+.25),cz=clamp(z,b.z0-.25,b.z1+.25);
        if(Math.hypot(cx-x,cz-z)>2.2)continue;
        hits.push({kind:'street',ref:{column:col,cx,cz},x:cx*TILE,y:cz*TILE,r:2.0*TILE,
          label:'底层承重柱',verb:'啃松钢筋拆柱',hint:''});
      }
    }
    return hits;
  }
  function operate(o){
    if(o.broken || !nearby().some(a=>a.ref.machine===o &&
       Math.hypot(a.x-rat.x,a.y-rat.y)<=a.r))return false;
    o.run=3.5;
    Evidence.begin('machine',o.name+' · '+actions[o.type],o,{x:o.x0,z:o.z0});
    questTick('machine');
    UI3.toast(o.name+' · '+actions[o.type],'info');
    sfx.click();addNoise(11,o.x0*TILE,o.z0*TILE);
    return true;
  }
  function smashColumn(col){
    if(!plan || collapsed || !col || col.broken || !columns.includes(col))return false;
    if(!col.indexed && typeof CITYPARTS!=='undefined' && CITYPARTS.commit)CITYPARTS.commit();
    const b=col.box,at=b?{x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,base:grade,y:grade+.4,scope:'street'}:null;
    return CITYDAMAGE.damage(col,2,false,true,at);
  }
  function broken(o,fromRat){
    if(!plan)return;
    if(o===mast || o.type==='towerCrane'){
      toppleCrane(fromRat);
      return;
    }
    if(collapsed || o.type!=='concretePost' || !columns.includes(o))return;
    const down=columns.filter(c=>c.broken).length;
    if(down<4){
      if(fromRat && typeof CITY_NEWS!=='undefined' && CITY_NEWS.breaking){
        CITY_NEWS.breaking('南港二期底层承重柱受损（'+down+' / 4）',
          '在建工地主体结构出现明显晃动',{topic:'broken',where:'南港工地'});
      }
      return;
    }
    collapseFrame(fromRat,false);
  }
  function toppleCrane(fromRat){
    if(!plan || !mast)return;
    const wx=plan.tower.x,wz=plan.tower.z;
    const ang=(slewing?.rotation.y||0)+plan.yaw;
    const dirX=Math.sin(ang),dirZ=Math.cos(ang);
    const cause=Evidence.active;
    if(fromRat && typeof CITY_NEWS!=='undefined' && CITY_NEWS.breaking){
      CITY_NEWS.breaking('南港二期 24 米塔吊轰然倾倒！',
        '工地吊臂砸向地面，周边人员紧急避险',{topic:'broken',where:'南港工地'});
    }
    if(typeof sfx!=='undefined' && sfx.carExplode)sfx.carExplode();
    G.shake=Math.max(G.shake,1.15);G.shakeT=.38;
    WRECK3.plume({x:wx,z:wz,base:grade,y:grade+1.5,scope:'street'},'dust',2.4,2.6);
    WRECK3.toppleProp({x:wx,z:wz,base:grade,scope:'street'},'towerCrane',dirX,dirZ,{
      len:22.5,rad:.72,topW:1.5,topH:1.3,topD:18.0,color:0xf5ae29,topColor:0xe17c26,duration:1.75,stay:28
    },(tipX,tipZ,midX,midZ)=>{
      const impact=()=>{
        for(const [ix,iz,r] of [[midX,midZ,4.8],[tipX,tipZ,5.6]]){
          const p={x:ix,z:iz,base:grade,y:grade+.6,scope:'street',fromRat};
          WRECK3.plume(p,'dust',3.2,3.1);
          WRECK3.scatter(p,'metal',24,2.1);
          WRECK3.scatter(p,'stone',18,1.85);
          WRECK3.scar(p,'blast');
          if(typeof RoadDamage!=='undefined')RoadDamage.blast(p,r,2.2);
          if(typeof CL3!=='undefined' && CL3.markHazard)CL3.markHazard(ix,iz,r+1.5,grade);
          CITYDAMAGE.area(p,r,fromRat,{blast:2.2,facades:3,guards:true});
          // 玩家如果在砸落线上被气浪安全掀飞，不直接秒杀
          const rdx=rat.x/TILE-ix,rdz=rat.y/TILE-iz,rd=Math.hypot(rdx,rdz);
          if(!G.inHole && rd<r+2.2){
            const a=rd>.1?Math.atan2(rdz,rdx):ang+Math.PI/2;
            rat.vx=Math.cos(a)*340;rat.vy=Math.sin(a)*340;
            rat.dazed=Math.max(rat.dazed||0,.75);
            rat.inv=Math.max(rat.inv||0,1.0);
            addText(rat.x,rat.y-42,'被塔吊气浪掀飞！','#ffd98a',17);
          }
        }
        G.shake=Math.max(G.shake,1.45);G.shakeT=.45;
        if(typeof C3!=='undefined'&&C3.kick)C3.kick(1.35,.4);
        if(!collapsed && (inFrame(midX,midZ) || inFrame(tipX,tipZ)))collapseFrame(fromRat,false);
      };
      if(typeof Evidence!=='undefined')Evidence.within(cause,impact);
      else impact();
    });
  }
  function collapseFrame(fromRat,wave){
    if(!plan||collapsed)return;
    collapsed=shaft.broken=true;
    structure.visible=false;
    for(const piece of frameParts)if(!piece.broken)CITYPARTS.remove(piece);
    const f=plan.frame;
    const rubble={id:plan.id+'-frame',x0:f.x0,y0:f.z0,x1:f.x1-1,y1:f.z1-1,
      height:plan.floors*plan.storey,w:f.x1-f.x0,d:f.z1-f.z0};
    WRECK3.collapse(rubble,wave);
    CITYDAMAGE.record('building',{x:(f.x0+f.x1)/2,z:(f.z0+f.z1)/2},true,fromRat,rubble);
    if(fromRat&&!wave&&typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking){
      CITY_NEWS.breaking('南港二期主体结构全面坍塌！',
        '在建工程化作废墟，查勘员紧急奔赴现场',{topic:'building',where:'南港工地'});
    }
  }
  function reset(){
    if(!root)return;
    clear(rat);t=0;
    shaft.broken=collapsed=false;structure.visible=true;
    for(const l of loads)root.remove(l.mesh);
    loads.length=0;
    for(const o of vehicles){o.run=0;o.pose(0,0);}
  }
  return {build,update,move,ground,elevated,pavingPeak,stairView,clear,nearby,operate,smashColumn,broken,reset,sweep:()=>collapseFrame(true,true),
    state:()=>({root,vehicles,assets,columns,mast,trolley,slewing,collapsed,grade})};
})();
