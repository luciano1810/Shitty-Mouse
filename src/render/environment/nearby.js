/* 鼠眼高度的细节。仅创建一组可复用的实例池，不修改格子、导航或拾取表。
   每格固定种子；跟随镜头平移和往返同一层时，静物位置不漂移。 */
const NEAR3=(()=>{
  'use strict';
  const kinds=new Map(),bits=[],drips=[],prints=[],spray=[];
  const q=new THREE.Quaternion(),e=new THREE.Euler(),m=new THREE.Matrix4(),pos=new THREE.Vector3(),
    scale=new THREE.Vector3();
  const PI=Math.PI,near=DAY3.view;
  let root,seed=0,last='',lastStaticKey='',lastPx=-1e9,lastPz=-1e9,damp=0,lastStep=null,foot=1,rainT=0,dust;
  function pool(name,parts,cap=80,mat=RIG.matBody()){
    const mesh=new THREE.InstancedMesh(RIG.bake(parts),mat,cap);
    mesh.frustumCulled=false;mesh.name='near:'+name;mesh.count=0;
    mesh.receiveShadow=!mat.transparent;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.raycast=()=>{};
    kinds.set(name,mesh);root.add(mesh);
  }
  function build(scene){
    root=new THREE.Group();root.name='tide:close-up';scene.add(root);
    const {addPart:P,addSeg:line,cylG,sphG,boxG,torusG}=RIG;
    const leaf=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84});
    SURFACE3.apply(leaf,'foliage',true);
    const low=new THREE.IcosahedronGeometry(1,0);
    let a=[];
    const v=(x,y,z)=>new THREE.Vector3(x,y,z);
    for(let i=0;i<6;i++)P(a,low,i%2?'#a95726':'#ebbc6e',Math.sin(3*i)*.069,.009,Math.cos(2*i)*.046,
      1,i,.4,.007+.003*i,.007+.0009*i,.009);
    pool('crumb',a,140);a=[];
    P(a,cylG(.031,.031,.004,16),'#ac7d3e',0,.003,0);
    P(a,torusG(.027,.002,4,16),'#efbc67',0,.006,0,PI/2);
    P(a,boxG(.005,.001,.026),'#ffcb77',0,.006,0);
    pool('coin',a,48,RIG.matMetal());a=[];
    for(let i=0;i<5;i++){
      const y=.034+.01*i;
      line(a,v(i*.012-.025,0,0),v(.052*Math.sin(i*4),y,.04*Math.cos(i)),.008,.0004,
        ['#6e802c','#5e923d','#8ca754'][i%3],4);
    }
    pool('grass',a,384,leaf);a=[];
    P(a,low,'#b07c35',0,.007,0,.04,0,.11,.035,.008,.078);
    line(a,v(0,.01,-.088),v(0,.014,.048),.0024,.001,'#74502e',4);
    pool('leaf',a,160,leaf);a=[];
    P(a,cylG(.022,.025,.012,14),'#ad3a21',0,.008,0);
    P(a,torusG(.017,.003,4,14),'#e57b4a',0,.014,0,PI/2);
    pool('cap',a,64,RIG.matMetal());a=[];
    P(a,cylG(.039,.037,.141,12),'#2c8278',0,.038,0,0,0,PI/2);
    for(const side of [-1,1]){
      P(a,cylG(.034,.032,.006,12),'#a3b5bc',side*.071,.038,0,0,0,PI/2);
      P(a,cylG(.039,.039,.013,12),'#fbe7ad',side*.048,.038,0,0,0,PI/2);
    }
    pool('can',a,48,RIG.matGloss());a=[];
    P(a,boxG(.094,.002,.073),'#e5c89d',0,.006,0,.1,0,0);
    P(a,boxG(.035,.002,.073),'#e9d5b3',.063,.013,0,.09,0,.42);
    for(let j=0;j<3;j++)P(a,boxG(.046-j*.009,.001,.004),'#825448',0,.009-j*.001,-.02+j*.012,.10);
    pool('paper',a,72,RIG.matCloth());a=[];
    P(a,cylG(.007,.007,.046,8),'#d6b58a',0,.007,0,0,0,PI/2);
    P(a,cylG(.007,.007,.022,8),'#a66a30',-.012,.007,0,0,0,PI/2);
    P(a,low,'#444044',.024,.007,0,.3,.05,0,.008,.006,.007);
    pool('butt',a,80);a=[];
    for(let i=-1;i<=1;i++){
      P(a,sphG(1,6,4),'#322122',0,.008,i*.013,0,0,0,.008,.007,.009);
      for(const s of [-1,1])line(a,v(0,.008,i*.009),v(s*.014,.001,i*.016),.0014,.0006,'#39221a',3);
    }
    pool('ant',a,144);a=[];
    P(a,boxG(.184,.137,.015),'#e6ded2',0,.238,0);
    for(const i of [-1,1]){
      for(const s of [-1,1])P(a,boxG(.008,.026,.003),'#25262c',i*.04+s*.017,.229,.008,0,0,-s*.37);
      P(a,boxG(.007,.023,.003),'#33353c',i*.04,.263,.008);
    }
    for(let j=0;j<6;j++){
      const cable=k=>v(.04+.026*k,.23-.225*Math.sin(k*PI/12),.117*Math.sin(k*.39)+.016);
      line(a,cable(j),cable(j+1),.005,.005,'#46382f',5);
    }
    pool('plug',a,40,RIG.matGloss());a=[];
    // 贴墙蛛丝，两侧根部固定在踢脚线的接缝。
    const web=(j,k)=>v(Math.cos(j*.26)*.21*k,Math.sin(j*.26)*.19*k,.002);
    for(let j=0;j<=6;j++){
      line(a,web(j,0),web(j,1),.0008,.00046,'#b8b6ac',3);
      if(j)for(let k=1;k<=4;k++)line(a,web(j-1,k*.24),web(j,k*.24),.00044,.00044,'#bab8b0',3);
    }
    pool('web',a,28);a=[];
    // 旧街嵌入式雨水格栅，顶面不超过 3 mm。新街已按道路切线生成。
    P(a,boxG(.39,.0015,.24),'#211f20',0,.00075,0);
    for(let i=-5;i<=5;i++){
      P(a,boxG(.015,.003,.221),i%3?'#635e56':'#795640',i*.034,.0015,0);
      P(a,boxG(.003,.0005,.21),'#b69c7f',i*.034-.005,.00275,0);
    }
    for(const s of [-1,1])for(const z of [-.086,.086])
      P(a,cylG(.007,.007,.002,6),'#b1936d',s*.172,.002,z);
    for(const s of [-1,1])P(a,boxG(.39,.003,.013),'#736f66',0,.0015,s*.116);
    pool('drain',a,36,RIG.matMetal());a=[];
    P(a,low,'#c4dfea',0,0,0);
    pool('spray',a,136,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.63,depthWrite:false}));
    a=[];
    P(a,cylG(.016,.016,.001,8),'#192235',0,0,0);
    for(let i=-1;i<=1;i++)P(a,cylG(.006,.006,.001,6),'#192235',i*.012,0,.019-.002*Math.abs(i));
    pool('print',a,64,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.42,depthWrite:false}));
    const g=new THREE.BufferGeometry(),xyz=new Float32Array(176*3);
    g.setAttribute('position',new THREE.BufferAttribute(xyz,3).setUsage(THREE.DynamicDrawUsage));
    dust=new THREE.Points(g,new THREE.PointsMaterial({color:0xffe3ad,map:glowTexture(),size:.014,
      transparent:true,opacity:.46,depthWrite:false,blending:THREE.AdditiveBlending}));
    dust.frustumCulled=false;dust.name='near:pollen';root.add(dust);
  }
  function instance(name,x,y,z,yaw,s,rx=0,rz=0,sy=s,sz=s){
    const a=kinds.get(name);
    if(a.count>=a.instanceMatrix.count)return;
    q.setFromEuler(e.set(rx,yaw,rz,'YXZ'));
    m.compose(pos.set(x,y,z),q,scale.set(s,sy,sz));
    a.setMatrixAt(a.count++,m);
  }
  const home=['crumb','crumb','paper','coin','ant'];
  const street=['leaf','leaf','butt','cap','paper','can','ant'];
  function refresh(p,world,slab){
    bits.length=0;drips.length=0;
    const grid=MAP[G.floor]?.grid;
    const venue=G.inBuilding?.building;
    if(!grid||venue?.newBay||venue?.policeStation||venue?.hospital)return;
    const tx=Math.floor(p.x),tz=Math.floor(p.z),r=[4,6,8,10][Graphics.level];
    const b=venue,base=world.base(),density=Graphics.preset.detail;
    const outside=!G.inBuilding&&!G.floor;
    for(let j=tz-r;j<=tz+r;j++)for(let i=tx-r;i<=tx+r;i++){
      // 只剔除整格都在淡出圈以外的地块，跨格时不能删掉仍在圈内的物件。
      if(Math.max(0,Math.abs(i-tx)-1)**2+Math.max(0,Math.abs(j-tz)-1)**2>r*r)continue;
      if(b && (i<=b.x0||j<=b.y0||i>=b.x1||j>=b.y1))continue;
      const tile=grid[j]?.[i];
      // 老城的室内和街道在同一网格。光照按镜头渐变，静物只认各自脚下的格子。
      const indoor=SurfaceTiles.interior.has(tile);
      if(!indoor&&(!outside||!SurfaceTiles.street.has(tile)))continue;
      // Hand-built surfaces have their own details. No upstairs litter,
      // ants on the remote beach or grass coming through a concrete floor.
      if(!indoor&&(TIDE_SITE.designed(i+.5,j+.5)||TIDE_SITE.airfield(i+.5,j+.5)))continue;
      const h=(a)=>hash(i*19+seed+a,j*47+a*31);
      const x=i+.16+.68*h(7),z=j+.16+.68*h(9);
      if(slab?.gap(x,z)||outside&&world.openCutAt(x,z))continue;
      const walls=[grid[j-1]?.[i],grid[j]?.[i+1],grid[j+1]?.[i],grid[j]?.[i-1]];
      const edge=walls.indexOf('#');
      const outer=edge>=0;
      const scatter=h(11)<=(indoor?.105:.175)*density*(outer?2.35:1);
      const grass=!indoor&&(tile==='z'||tile==='o'||outer)&&h(47)<.51*density&&world.pavingYAt(x,z)==null;
      const drain=!indoor&&i>=0&&i<99&&j>=0&&j<94&&tile==='='&&walls.includes('y')&&h(44)<.21;
      // 空格不查地形。墙根的雨滴、草丛、排水口和散物仍按原顺序摆放。
      if(!outer&&!grass&&!drain&&!scatter)continue;
      const y=(indoor?base:world.height(x,z))+.005;
      if(outer){
        const a=-edge*PI/2,dx=-Math.round(Math.sin(a)),dz=-Math.round(Math.cos(a));
        const wx=i+.5-.477*Math.sin(a),wz=j+.5-.477*Math.cos(a);
        if(!indoor)drips.push({x:wx,z:wz,y});
        if(indoor && h(41)<.18*density){
          const face=world.wallFace(i,j,dx,dz,G.floor);
          if(face)bits.push({name:h(8)<.65?'plug':'web',x:face.x,y,z:face.z,a,s:1});
        }
      }
      if(grass){
        bits.push({name:'grass',x,y,z,a:h(17)*6,s:.76+.83*h(20)});
      }
      if(drain){
        const dir=walls.indexOf('y')*PI/2;
        const gx=i+.5+.32*Math.sin(dir),gz=j+.5-.32*Math.cos(dir);
        bits.push({name:'drain',x:gx,z:gz,y:world.height(gx,gz),a:-dir,s:1});
      }
      if(!scatter)continue;
      const options=indoor?home:street;
      const name=options[Math.min(options.length-1,Math.floor(h(12)*options.length))];
      bits.push({name,x,y,z,a:h(13)*6.28,s:.72+h(14)*.61,wind:!indoor&&(name==='leaf'||name==='paper')});
    }
    // 实例池满时先舍弃远端的点，不能因视野北侧多了一排草而删掉脚边的植被。
    const distance=b=>(b.x-p.x)**2+(b.z-p.z)**2;
    bits.sort((a,b)=>distance(a)-distance(b));
  }
  const random=rng3(15878);
  function spit(x,y,z,vx,vy,vz,life){
    if(spray.length<124)spray.push({x,y,z,vx,vy,vz,life,max:life});
  }
  function water(p,dt,interior,floor){
    const wet=near.wet*(G.weather?.rain||0);
    if(!interior && wet>.05)damp=1;
    else damp=Math.max(0,damp-dt*.19);
    if(!lastStep||Math.hypot(lastStep.x-p.x,lastStep.z-p.z)>1.8)lastStep={x:p.x,z:p.z};
    if(dt && Math.hypot(lastStep.x-p.x,lastStep.z-p.z)>.155){
      const a=Math.atan2(p.x-lastStep.x,p.z-lastStep.z);
      foot=-foot;lastStep.x=p.x;lastStep.z=p.z;
      if(damp>.06){
        if(prints.length>=64)prints.shift();
        prints.push({x:p.x+.04*foot*Math.cos(a),z:p.z-.04*foot*Math.sin(a),y:p.y+.012,
          a,floor,life:damp*3.3});
      }
      if(!interior && wet>.06)for(let j=0;j<6;j++)spit(p.x,p.y+.012,p.z,random()-.5,random()*1.3,random()-.5,.19);
    }
    for(let i=prints.length-1;i>=0;i--){
      const f=prints[i];f.life-=dt;
      if(f.life<=0||f.floor!==floor){prints.splice(i,1);continue;}
      instance('print',f.x,f.y,f.z,f.a,Math.min(1,f.life)*1.3);
    }
    rainT-=dt;
    if(!interior && wet>.06 && rainT<=0 && dt){
      rainT=.055/Math.max(.2,wet*Graphics.presets[Graphics.fx].detail);
      if(drips.length){
        const d=drips[Math.floor(random()*drips.length)];
        spit(d.x,d.y+2.46,d.z,0,-1,0,.6);
      }
      for(const c of LIGHT3.cars){
        if(Math.hypot(p.x-c.x,p.z-c.z)>8 || Math.abs(c.id.speed||0)<.65)continue;
        const co=Math.cos(c.a),si=Math.sin(c.a);
        for(const k of [-1,1])for(let j=0;j<5;j++){
          const speed=k*(1+random()*1.55);
          spit(c.x+.76*k*co,c.y+.053,c.z-.76*k*si,speed*co-1.6*si,random()*1.95,-speed*si-1.6*co,.28);
        }
      }
    }
    for(let i=spray.length-1;i>=0;i--){
      const d=spray[i];d.life-=dt;
      if(d.life<=0){spray.splice(i,1);continue;}
      d.x+=dt*d.vx;d.z+=dt*d.vz;d.y+=dt*d.vy;d.vy-=dt*10.8;
      instance('spray',d.x,d.y,d.z,0,.008,0,0,.013+.006*Math.abs(d.vy));
    }
  }
  function update(dt,scene,p,world){
    if(!root)build(scene);
    const pausedTransit=world.inTransit();
    root.visible=!pausedTransit;
    if(pausedTransit){reset();return;}
    const t=CityTime.elapsed,indoor=near.indoor>.5, floor=G.inBuilding?G.inBuilding.level:G.floor;
    seed=floor*213+35;
    const slab=world.floor(),dmg=world.damage(p.x,p.z);
    const id=[Math.floor(p.x),Math.floor(p.z),floor,G.inBuilding?.id,Graphics.level,dmg,G.wallsBroken,slab?.removed].join('/');
    if(last!==id){
      last=id;
      refresh(p,world,slab);
    }
    const wind=(G.weather?.windSpeed||0)*.07;
    const windy=wind>1e-4;
    const rebuildStatic=lastStaticKey!==id||Math.abs(p.x-lastPx)>.015||Math.abs(p.z-lastPz)>.015;
    if(rebuildStatic){lastStaticKey=id;lastPx=p.x;lastPz=p.z;}
    const isDynPool=name=>name==='ant'||name==='print'||name==='spray'||(windy&&(name==='leaf'||name==='paper'));
    for(const [name,mesh] of kinds){
      if(rebuildStatic||isDynPool(name)){mesh.count=0;mesh._dirtyNow=true;}
      else mesh._dirtyNow=false;
    }
    for(const b of bits){
      if(!kinds.get(b.name)._dirtyNow)continue;
      const d=Math.hypot(p.x-b.x,p.z-b.z);
      const R=[3.8,5.7,7.7,9.7][Graphics.level];
      const fade=CityMath.smooth01((R-d)/1.4);
      if(fade<=0)continue;
      const s=b.s*fade;
      if(b.name==='ant'){
        const f=t*1.45+b.a;
        for(let j=0;j<3;j++){
          const a=f-j*.47;
          instance('ant',b.x+.124*Math.sin(a),b.y,b.z+.124*Math.cos(a),a+PI*.5,s);
        }
      }else if(b.wind){
        const lift=wind*Math.pow(Math.max(0,Math.sin(t*2.27+b.a)),5);
        instance(b.name,b.x+.13*lift,b.y+.008+.18*lift,b.z+.1*Math.sin(t*3+b.a)*lift,b.a+lift*2,s,.43*lift);
      }else instance(b.name,b.x,b.y,b.z,b.a,s);
    }
    water(p,dt,indoor,floor);
    for(const a of kinds.values()){
      a.visible=a.count>0;
      if(a.visible&&a._dirtyNow)a.instanceMatrix.needsUpdate=true;
    }
    const count=Math.floor(110*Graphics.presets[Graphics.fx].detail);
    dust.visible=Graphics.fx>0 && (indoor||near.day>.2) && (indoor||near.cloud<.64);
    if(!dust.visible)return;
    dust.material.opacity=(.06+.14*near.day)*(indoor?.72:1);
    const attr=dust.geometry.attributes.position;
    const wrap=x=>x-8*Math.floor(x/8);
    for(let i=0;i<count;i++){
      const x=wrap(i*2.47+t*(indoor?.025:.11)-p.x)+p.x-4;
      const z=wrap(i*5.36+.08*Math.sin(t+i)-p.z)+p.z-4;
      attr.setXYZ(i,x,p.y+.18+(i*.831)%2.17+.079*Math.sin(t*.9+i),z);
    }
    attr.needsUpdate=true;dust.geometry.setDrawRange(0,count);
  }
  function reset(){last='';lastStaticKey='';lastPx=lastPz=-1e9;damp=rainT=0;lastStep=null;prints.length=spray.length=0;}
  return {reset,update,stats:()=>({bits:bits.length,prints:prints.length,spray:spray.length})};
})();
