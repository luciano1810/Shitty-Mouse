// 主残骸与临时碎屑分开存储。按街区和几何体合批，支撑变化只重建所属街区。
const RubbleView=(()=>{
  const cells=new Map();
  const key=(x,z)=>Math.floor(x/72)+':'+Math.floor(z/72);
  function add(site){
    const {x,z}=site,id=key(x,z);
    let cell=cells.get(id);
    if(!cell){
      cell={x:(Math.floor(x/72)+.5)*72,z:(Math.floor(z/72)+.5)*72,sites:[],batches:[]};
      cells.set(id,cell);
    }
    cell.sites.push(site);
    cell.dirty=true;
  }
  function damage(site){cells.get(key(site.x,site.z)).dirty=true;}

  // 上下截面错开的碎石。棱角、断面和平面法线合用一个低面数网格。
  let rock;
  function stone(){
    if(rock)return rock;
    const lower=[[-.5,-.46,-.23],[.13,-.5,-.5],[.5,-.48,-.32],[.44,-.42,.35],[-.19,-.5,.5],[-.48,-.45,.19]];
    const upper=[[-.37,.17,-.33],[.03,.45,-.33],[.39,.26,-.22],[.34,.36,.38],[-.07,.5,.36],[-.48,.19,.04]];
    const position=[];
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      position.push(...lower[i],...upper[i],...lower[j],...lower[j],...upper[i],...upper[j]);
      if(i>0&&i<5)position.push(...lower[0],...lower[i],...lower[j],...upper[0],...upper[j],...upper[i]);
    }
    rock=MeshKit.geometry({position});
    rock.computeVertexNormals();
    return rock;
  }

  function remains(site,boxes,chips,detail){
    const {w,d,high,base,point,yaw}=site;
    const tint=high>26?0x64636a:site.old?0x885740:0x756962;
    const tones=[0x534840,0x403b3a,tint,0x948474,0x827972,0x834835,0x605653];
    const seed=Math.floor(313*site.x+127*site.z);
    const rand=i=>hash(seed,Math.floor(i*257+2337));
    const volume=Math.min(1,w*d/135);
    boxes.push([site.x,base-.026,site.z,w*.975,.067,d*.98,0x29272a,yaw]);
    // 散落在通道上的砖屑低于最小步高。显著的起伏由实际可破坏构件支撑。
    if(detail)for(let i=0;i<96*volume;i++){
      const g=rand(i+16),r=.094+.29*g;
      const [x,z]=point((rand(i)-.5)*w*.968,(rand(132+i)-.5)*d*.968);
      chips.push([x,base+.022,z,r,.038+g*.046,r*.76,tones[i%7],i*.86,.043*g,.09*rand(i+48)]);
    }
    for(const o of site.parts){
      if(o.broken)continue;
      const {x,z,low,top,solidShape:p}=o,a=o.w,c=o.d,h=top-low;
      const place=batch=>(u,y,v,width,depth,length,color,turn=0,roll=0,pitch=0)=>{
        batch.push([x+u*p.c+v*p.s,low+y,z-u*p.s+v*p.c,width,depth,length,color,yaw+turn,roll,pitch]);
      };
      const block=place(boxes),chip=place(chips);
      const wall=o.name==='wall',pile=o.type==='stonePile',landing=o.name==='landing';
      const cap=Math.min(.21,h*.26),pitch=o.run?Math.atan2(h-.035,c):0;
      const surface=v=>o.run?h-(h-.035)*(.5+v/c):h;
      // 裂纹落在与脚底探针一致的斜面上，沿裂口分出短枝。
      function crack(u,v,angle,length,n){
        for(let i=0;i<n;i++){
          const k=angle+(i%2?-.39:.27)+.45*(rand(i+76)-.5);
          const du=length*Math.cos(k),dv=-length*Math.sin(k);
          if(Math.abs(u+du)>a*.49||Math.abs(v+dv)>c*.49)break;
          const y=surface(v+dv*.5);
          block(u+du*.5,y+.004,v+dv*.5,length+.023,.014,.019+.031*(1-i/n),0x392f2c,
            k,Math.atan(Math.sin(k)*Math.tan(pitch)),pitch*Math.cos(k));
          if(i===1&&n>3)crack(u,v,k+1.2,length*.68,3);
          u+=du;v+=dv;
        }
      }
      if(o.fracture){
        const {severity,u,v,y}=o.fracture;
        if(o.run||y>h*.75)crack(u,v,Math.atan2(v,-u),.17,4+Math.ceil(6*severity));
        else {
          const front=c*.5-Math.abs(v)<a*.5-Math.abs(u);
          for(let i=0;i<Math.ceil(severity*6);i++){
            const k=i-1;
            const dx=front?clamp(u+.074*k,-a*.48,a*.48):Math.sign(u)*(a*.5+.008);
            const dz=front?Math.sign(v)*(c*.5+.008):clamp(v+.074*k,-c*.48,c*.48);
            block(dx,clamp(y+.135*k,.08,h-.06),dz,.048,.223,.024,0x362921,front?0:Math.PI/2,i%2?.42:-.73);
          }
        }
      }
      if(o.run){
        const rise=h-.035,len=Math.hypot(c,rise);
        block(0,h-rise*.5-.09/Math.cos(pitch),0,a,.18,len,0x938a79,0,0,pitch);
        for(let i=0;i<4;i++){
          const depth=c/4,dy=Math.max(.025,rise*(.725-i*.25)-.105);
          block(0,dy*.46,c*(-.375+i*.25),a*.956,dy,depth+.015,tones[i%3]);
        }
        if(detail){
          for(const sign of [-1,1]){
            block(sign*(a*.5-.026),h-rise*.5-.088,0,.082,.075,len,0x573a2a,0,0,pitch);
            for(let j=0;j<10;j++){
              const v=c*(.09*j-.43);
              chip(sign*(a*.5-.072),surface(v)-.103,v,.21,.157,.31+rand(220+j)*.23,tones[j%7],.12*sign,0,pitch);
            }
          }
          crack(a*.47,-c*.27,Math.PI+.36,.28,9);
          crack(-a*.47,c*.31,.57,.25,6);
        }
        continue;
      }
      if(!pile&&!wall&&!landing){
        block(0,h*.5,0,a,h,c,tint);
        if(o.name==='lintel'){
          block(0,h-.067,0,a+.013,.132,c+.016,0x9f9385);
          if(detail){
            crack(-a*.46,c*.19,.47,.24,7);
            for(let i=-3;i<=3;i++){
              block(i*a*.135,.102,c*.5+.049,.034,.042,.21,0x643c2e,i*.16,.13*i);
              chip(i*a*.138,h-.16,c*.5-.038,.32,.146,.2,tones[i+3],i*.061);
            }
          }
        }
        continue;
      }
      // 深色芯材露在错开的混凝土板和砖墙之间。保持碰撞外缘和可落脚的高度。
      const levels=pile?Math.min(6,Math.ceil(h/.89)):1,dy=(h-cap)/levels;
      block(0,(h-cap)*.5,0,a-.084,h-cap,c-.061,wall?0x4d3531:0x3c3736);
      block(0,h-cap*.5,0,a,cap,c,0x8f8576);
      for(let j=1;j<levels;j++){
        block(0,dy*j,0,a,.136,c,0x897e75,0,(rand(j+144)-.5)*.095/Math.max(1,a));
      }
      // 横向断面与相邻侧面都保留破碎边缘。远景只留轮廓和主板。
      for(let side=0;side<(wall?2:4);side++){
        const across=side<2,sign=side%2?1:-1,width=across?a:c,edge=across?c:a;
        const angle=across?0:Math.PI/2;
        const n=Math.min(14,Math.ceil(width/(detail?.67:1.82)));
        for(let i=0;i<n;i++){
          const index=side*29+i,g=rand(index+239),u=((i+.5)/n-.5)*width;
          const v=sign*(edge*.5-.079),dx=across?u:v,dz=across?v:u;
          if(wall||detail){
            chip(dx,h-cap*.82,dz,width/n*(.82+g*.53),cap*(.94+g*.55),.31,
              tones[(index+3)%7],angle+.27*(g-.5),.26*(g-.5),.22*(rand(index+410)-.5));
          }
          if(!detail)continue;
          if(wall){
            const rows=Math.min(8,Math.ceil((h-cap)/.28));
            for(let j=0;j<rows;j++){
              const k=rand(111+j*19+index);
              if(k<.13)continue;
              const slice=(h-cap)/rows;
              block(u+(j%2?.085:-.016),slice*(j+.51),v,width/n*.978,slice*.927,.16+.054*k,
                [0x96573d,0x864637,0x894f3d,0x734438][Math.floor(k*3.999)],k*.12-.06,(g-.5)*.05);
            }
          }else{
            for(let j=0;j<levels;j++){
              const r=rand(index+221+117*j),thickness=Math.min(dy,1.51);
              chip(dx,dy*j+thickness*(.37+.18*g),dz,width/n*(.9+.36*r),thickness*.9,.26+.12*r,
                tones[Math.floor(r*6.99)],angle+.16*(r-.5),(r-.46)*.58,g*.32-.16);
            }
          }
        }
      }
      if(detail){
        crack(-a*.46,-c*.24,-.65,Math.min(.48,a*.14,c*.17),9);
        crack(a*.47,c*.25,2.67,Math.min(.36,a*.16,c*.17),7);
      }
      if(landing)continue;
      const count=wall?Math.ceil(a/.49):Math.min(24,Math.ceil(a*c*.51));
      for(let i=0;i<count;i++){
        const g=rand(i+301),r=rand(i+389);
        const u=wall?((i+.5)/count-.5)*a:(r-.5)*a*.9;
        const v=wall?(r-.5)*c*.25:(rand(i+511)-.5)*c*.89;
        const width=wall?a/count:Math.min(a*.4,c*.45,1.95);
        // 拱起的断口在墙脊，平台上的碎屑不高于脚部探针。
        const rise=wall?.09+.48*g:.053+.028*r;
        chip(u,h+rise*.21,v,width*(.82+.53*g),rise*1.2,wall?c*.85:width*.67,
          tones[(i+2)%7],wall?(g-.5)*.31:r*5,wall?(r-.5)*.46:0);
      }
      if(!detail)continue;
      for(let i=0;i<5;i++){
        const g=rand(i+321),u=(g-.5)*a*.87,v=(rand(i+287)-.5)*c*.64;
        const length=.19+g*(pile?.64:.47),lean=(rand(i+72)-.5)*.89;
        const rod=i%2?0x312927:0x613a28;
        block(u-length*Math.sin(lean)*.38,h+.38*length*Math.cos(lean),v,.034,length,.034,rod,0,lean);
        const bend=lean+(i%2?.77:-.94);
        block(u-length*(.87*Math.sin(lean)+.14*Math.sin(bend)),h+length*(.87*Math.cos(lean)+.14*Math.cos(bend)),v,
          .034,length*.31,.034,rod,0,bend);
      }
    }
  }

  function batch(cell,i,geometry,opaque,list,append){
    let mesh=cell.batches[i];
    if(!mesh||mesh.instanceMatrix.count<list.length){
      if(mesh){mesh.removeFromParent();mesh.dispose();}
      mesh=cell.batches[i]=new THREE.InstancedMesh(geometry,opaque.material,Math.max(32,Math.ceil(list.length*1.18)));
      mesh.name=i?'wreck:stone':'wreck:street';
      mesh.userData.rubble=true;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
      opaque.parent.add(mesh);
    }
    mesh.count=0;
    for(const part of list)append(mesh,...part);
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.count)mesh.instanceColor.needsUpdate=true;
  }
  function draw(show,eye,range,opaque,append){
    for(const cell of cells.values()){
      const distance=show&&eye?Math.hypot(cell.x-eye.x,cell.z-eye.z):Infinity;
      if(distance>range){
        for(const m of cell.batches)m.visible=false;
        continue;
      }
      const detail=distance<(cell.detail?121:99);
      if(cell.dirty||detail!==cell.detail){
        const boxes=[],chips=[];
        for(const site of cell.sites)remains(site,boxes,chips,detail);
        batch(cell,0,opaque.geometry,opaque,boxes,append);
        batch(cell,1,stone(),opaque,chips,append);
        cell.dirty=false;cell.detail=detail;
      }
      for(const m of cell.batches)m.visible=m.count>0;
    }
  }
  function attach(scene){for(const cell of cells.values())for(const mesh of cell.batches)scene.add(mesh);}
  function reset(){
    for(const cell of cells.values())for(const mesh of cell.batches){mesh.removeFromParent();mesh.dispose();}
    cells.clear();
  }
  return {add,damage,attach,draw,reset};
})();
