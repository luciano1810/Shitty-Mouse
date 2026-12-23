/* 滨海结构。桥面、轨道、车站、沿街建筑都从 CITY3D 取线位或轮廓。
   静态部件按空间分组实例化，列车沿各自线路的实际里程独立运行。 */
const CBAY = (function () {
  'use strict';
  const unit = 52, PI = Math.PI, TAU = PI*2;
  let city, root, body, luminous, cube;
  const parts = new Map(), chunks = [], colors = new Map();
  const matrix = new THREE.Matrix4();
  const stats = {};
  const leafy=[], solids=[],facades=[],seaBridges=[];
  let frontage=null,shell=null,inside=null,spanning=false,railStructure=false,highwaySign=false,stationBag=null;
  function captureStation(bag,fn){
    const prev=stationBag;stationBag=bag;
    try{return fn();}finally{stationBag=prev;}
  }
  const shells=new Map();
  const stowed=new THREE.Matrix4().makeScale(0,0,0);
  // 街屋共用批次，进门只隐藏当前楼的外壳。已经撞坏的装饰出门后仍保持损坏。
  // 门牌与外墙共用显隐和倒塌变换，不能在房屋消失后浮在街上。
  function movePlate(arr,transform){
    const plate=arr?.plate;
    if(!plate?.attr)return;
    const {attr,offset,vertices}=plate;
    const point=new THREE.Vector3();
    for(let i=0;i<12;i+=3){
      point.fromArray(vertices,i);
      if(transform)point.applyMatrix4(transform);
      point.toArray(attr.array,offset+i);
    }
    attr.needsUpdate=true;
  }
  function setIndoor(id){
    const next=shells.get(id)||null;
    if(inside===next)return;
    for(const it of inside||[]){
      if(it.broken || inside.ruined || inside.replaced)continue;
      it.mesh.setMatrixAt(it.index,matrix.fromArray(it.m));
      it.mesh.instanceMatrix.needsUpdate=true;
    }
    if(inside&&!inside.replaced&&!inside.ruined)movePlate(inside,null);
    inside=next;
    movePlate(inside,stowed);
    for(const it of inside||[]){
      it.mesh.setMatrixAt(it.index,stowed);
      it.mesh.instanceMatrix.needsUpdate=true;
    }
  }
  function ruin(id,on){
    const arr=shells.get(id);
    if(!arr)return;
    arr.ruined=on;
    movePlate(arr,on||arr.replaced||inside===arr?stowed:null);
    for(const it of arr){
      if(it.broken)continue;
      it.mesh.setMatrixAt(it.index,on||arr.replaced||inside===arr?stowed:matrix.fromArray(it.m));
      it.mesh.instanceMatrix.needsUpdate=true;
    }
  }
  function setReplaced(ids){
    const next=new Set(Array.isArray(ids)?ids.map(String):[]);
    for(const [id,arr] of shells){
      const hide=next.has(id);
      if(!!arr.replaced===hide)continue;
      arr.replaced=hide;
      movePlate(arr,hide||arr.ruined||inside===arr?stowed:null);
      for(const it of arr){
        if(it.broken)continue;
        it.mesh.setMatrixAt(it.index,hide||arr.ruined||inside===arr?stowed:matrix.fromArray(it.m));
        it.mesh.instanceMatrix.needsUpdate=true;
      }
    }
  }
  // 同一批次里有多家铺面，只变换这栋楼的实例。每帧从原始矩阵出发，
  // 这样暂停、重开和已破碎的店招都不会积累误差或恢复错位。
  function moveShell(arr,transform){
    if(!arr||arr.ruined||arr.replaced||arr===inside)return;
    movePlate(arr,transform);
    for(const it of arr){
      if(it.broken||it.owner?.broken)continue;
      matrix.fromArray(it.m);
      if(transform)matrix.premultiply(transform);
      it.mesh.setMatrixAt(it.index,matrix);
      it.mesh.instanceMatrix.needsUpdate=true;
    }
  }
  function plant(x,y,z,w,h,c){leafy.push({x,y,z,w,h,c,owner:CITYPARTS.current()});}
  // 给镜头射线用的简化体块不进渲染队列，也不用逐个检测实例中的窗与招牌。
  function solid(x,z,w,h,d,base=0,angle=0){
    window.CONTACT3?.cityPart(x,z,w,d,base,h,angle);
    const mesh=new THREE.Mesh(cube,body);
    mesh.position.set(x,base+h/2,z);
    mesh.scale.set(w,h,d);
    mesh.rotation.y=angle;
    mesh.updateMatrixWorld(true);
    solids.push({x,z,mesh,shell,owner:CITYPARTS.current(),r:Math.max(w,d)*.72});
  }
  function occludersNear(x,z,r){
    return solids.filter(b=>!b.owner?.broken && !b.shell?.ruined && (b.x-x)**2+(b.z-z)**2<(b.r+r)**2).map(b=>b.mesh);
  }
  const color = c => {
    if (!colors.has(c)) {
      const tone=new THREE.Color(c);
      if(THREE.ColorManagement.legacyMode)tone.convertSRGBToLinear();
      colors.set(c,tone);
    }
    return colors.get(c);
  };
  const pt = (x,y,z) => ({x,y,z});
  const local = (a,along,off,y) => pt(a.x+a.dx*along-a.dz*off,y,a.z+a.dz*along+a.dx*off);

  // 每个矩阵的局部 X 是构件纵轴，Z 是水平法线。斜梁随纵坡连续变化。
  function segment(a,b,w,h,col,lamp=false,detail=false) {
    const x=(a.x+b.x)/2,y=(a.y+b.y)/2,z=(a.z+b.z)/2;
    const kx=Math.floor(x/unit), kz=Math.floor(z/unit);
    const key=((kz+2)*128+kx+2)*4+(lamp?1:0)+(detail?2:0);
    let bin=parts.get(key);
    if(!bin){bin={kx,kz,lamp,detail,items:[]};parts.set(key,bin);}
    if(spanning)bin.span=true;
    if(railStructure)bin.rail=true;
    if(highwaySign)bin.hwy=true;
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L=Math.hypot(dx,dy,dz);
    if(L<0.0001)return;
    const t=Math.hypot(dx,dz),c=t>1e-7?dx/t:1,s=t>1e-7?dz/t:0;
    matrix.set(dx,-c*h*dy/L,-s*w,x, dy,h*t/L,0,y, dz,-s*h*dy/L,c*w,z, 0,0,0,1);
    const item={m:matrix.elements.slice(),col,owner:CITYPARTS.current()};
    if(shell){item.shell=true;shell.push(item);}
    if(frontage){item.breakable=true;frontage.push(item);}
    if(stationBag && !item.owner){item.railPart=true;stationBag.push(item);}
    bin.items.push(item);return item;
  }
  function box(x,y,z,l,h,w,col,lamp=false,detail=false) {
    return segment(pt(x-l/2,y,z),pt(x+l/2,y,z),w,h,col,lamp,detail);
  }
  function post(p,y0,y1,w,col,lamp=false,detail=false){
    const owner=CITYPARTS.current();
    if(owner && y1-y0>.3)(owner.feet??=[]).push({x:p.x,z:p.z,r:w*.55});
    const item=y1>y0?box(p.x,(y0+y1)/2,p.z,w,y1-y0,w,col,lamp,detail):null;
    if(!lamp && y0<.33 && y1>.23 && y1>y0)
      window.CONTACT3?.cityPart(p.x,p.z,w,w,y0,y1-y0);
    return item;
  }
  function flush() {
    for(const bin of parts.values()){
      const mesh=new THREE.InstancedMesh(cube,bin.lamp?luminous:body,bin.items.length);
      // 用每根斜梁的实际变换包围整个批次，不能按分块边界裁掉跨街或跨海构件。
      const bounds=new THREE.Box3(), corner=new THREE.Vector3();
      for(let i=0;i<bin.items.length;i++){
        const it=bin.items[i];
        mesh.setMatrixAt(i,matrix.fromArray(it.m));
        mesh.setColorAt(i,color(it.col));
        const e=it.m;
        const dx=(Math.abs(e[0])+Math.abs(e[4])+Math.abs(e[8]))/2;
        const dy=(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]))/2;
        const dz=(Math.abs(e[2])+Math.abs(e[6])+Math.abs(e[10]))/2;
        bounds.expandByPoint(corner.set(e[12]-dx,e[13]-dy,e[14]-dz));
        bounds.expandByPoint(corner.set(e[12]+dx,e[13]+dy,e[14]+dz));
        if(it.owner){
          CITYPARTS.bind(it.owner,mesh.instanceMatrix,i*16,i*16+16,mesh.instanceColor);
          CITYPARTS.bounds(it.owner,e[12],e[13]-dy,e[14],dx*2,dy*2,dz*2);
        }
        if(it.railPart || it.shell || it.breakable){it.mesh=mesh;it.index=i;}
      }
      const x=(bin.kx+.5)*unit,z=(bin.kz+.5)*unit;
      mesh.name='bay:'+(bin.detail?'detail':bin.lamp?'light':'structure')+':'+bin.kx+','+bin.kz;
      mesh.frustumCulled=false;
      mesh.receiveShadow=!bin.lamp;
      root.add(mesh);
      const track=bin.rail||bin.items.some(it=>it.railPart);
      const range=bin.span?(bin.detail?120:325):(track||bin.hwy)?(bin.detail?108:275):(bin.detail?64:148);
      const hasHouses=bin.items.some(it=>it.shell);
      chunks.push({mesh,x,z,bounds:bounds.expandByScalar(.001),range,
        sweepBounds:hasHouses?bounds.clone().expandByScalar(14):bounds});
      stats.parts+=bin.items.length;
    }
    if(leafy.length){
      const crownGeo=FORM3.crown(1);
      const treeBins=new Map();
      for(const p of leafy){
        const kx=Math.floor(p.x/unit),kz=Math.floor(p.z/unit),key=kx+','+kz;
        let b=treeBins.get(key);
        if(!b){b={kx,kz,items:[]};treeBins.set(key,b);}
        b.items.push(p);
      }
      for(const b of treeBins.values()){
        const mesh=new THREE.InstancedMesh(crownGeo,body,b.items.length);
        const bounds=new THREE.Box3(),corner=new THREE.Vector3();
        b.items.forEach((p,i)=>{
          matrix.makeScale(p.w,p.h,p.w*.84);matrix.setPosition(p.x,p.y,p.z);
          mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color(p.c));
          bounds.expandByPoint(corner.set(p.x-p.w,p.y-p.h,p.z-p.w*.84));
          bounds.expandByPoint(corner.set(p.x+p.w,p.y+p.h,p.z+p.w*.84));
          if(p.owner){
            CITYPARTS.bind(p.owner,mesh.instanceMatrix,i*16,i*16+16);
            CITYPARTS.bounds(p.owner,p.x,p.y-p.h,p.z,p.w*2,p.h*2,p.w*1.68);
          }
        });
        mesh.name='bay:lake-trees:'+b.kx+','+b.kz;mesh.frustumCulled=false;root.add(mesh);
        chunks.push({mesh,x:(b.kx+.5)*unit,z:(b.kz+.5)*unit,bounds:bounds.expandByScalar(.1),range:180,sweepBounds:bounds});
      }
      stats.parts+=leafy.length;leafy.length=0;
    }
    parts.clear();
  }

  // 同一张 2048 图集记录多块静态标牌，几何按 52m 空间块切分并纳入 chunks 视距裁剪，
  // 确保任何车站牌或高架路牌都严格先于其依附的站房/门架结构隐藏，绝不悬空飘在天上。
  let sheet=null;
  const addressPlates=[];
  function panel(text,sub,p,dx,dz,w,h,bg,ink='#fff7de',house=null){
    const cw=house?200:512,ch=house?56:168,cols=house?10:4;
    if(!sheet || sheet.count===cols*Math.floor(2048/ch)){
      finishSheet();
      const cv=document.createElement('canvas');cv.width=2048;cv.height=2048;
      sheet={cv,g:cv.getContext('2d'),count:0,bins:new Map()};
    }
    const {g,bins}=sheet;
    const kx=Math.floor(p.x/unit),kz=Math.floor(p.z/unit),bkey=kx+','+kz;
    let sbin=bins.get(bkey);
    if(!sbin){
      sbin={kx,kz,uv:[],pos:[],idx:[],range:118};
      bins.set(bkey,sbin);
    }
    const pRange=spanning?275:(railStructure||highwaySign)?220:118;
    if(pRange>sbin.range)sbin.range=pRange;
    const {uv,pos,idx}=sbin;
    CITYPARTS.mark(sbin,pos.length);
    const n=sheet.count++,x=(n%cols)*cw,y=Math.floor(n/cols)*ch;
    // Fit the artwork inside its atlas cell at the physical panel aspect.
    const aw=house?cw-6:Math.min(cw-6,(ch-6)*w/h),ah=house?ch-6:aw*h/w;
    g.save();g.translate(x,y);
    g.fillStyle=bg;g.fillRect(0,0,cw,ch);
    if(house){
      g.lineWidth=2;g.strokeStyle=ink;g.strokeRect(5,5,cw-10,ch-10);
      g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';
      g.font='bold 31px "PingFang SC","Microsoft YaHei",sans-serif';
      g.fillText(text,cw/2,ch/2,cw-22);
    }else{
      g.lineWidth=Math.max(1,ah*.021);g.strokeStyle=ink;
      const pad=ah*.04;
      g.strokeRect((cw-aw)/2+pad,(ch-ah)/2+pad,aw-2*pad,ah-2*pad);
      g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';
      const line=(s,at,size)=>{
        const units=Array.from(s).reduce((n,c)=>n+(c.charCodeAt(0)<128?.62:1),0);
        const px=Math.floor(Math.min(ah*size,(aw-4*pad)/Math.max(1,units)));
        g.font='bold '+px+'px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText(s,cw/2,ch/2+ah*at);
      };
      line(text,sub?-.135:0,sub?.42:.58);
      if(sub)line(sub,.235,.206);
    }
    g.restore();
    const len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;
    for(const side of house?[1]:[-1,1]){
      const start=pos.length/3;
      for(const j of [-1,1])for(const k of [-1,1]){
        pos.push(p.x+side*(dx*.038+dz*w*.5*k),p.y+j*h*.5,p.z+side*(dz*.038-dx*w*.5*k));
        uv.push((x+cw/2+k*aw/2)/2048,1-(y+ch/2-j*ah/2)/2048);
      }
      idx.push(start,start+1,start+2,start+1,start+3,start+2);
      if(house){
        house.plate={offset:start*3,vertices:pos.slice(-12)};
        (sbin.plates||=[]).push(house.plate);
      }
    }
  }
  function finishSheet(){
    if(!sheet)return;
    const tex=new THREE.CanvasTexture(sheet.cv);
    tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;tex._releaseCanvas=true;
    const mat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
    for(const sbin of sheet.bins.values()){
      if(!sbin.idx.length)continue;
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(sbin.pos,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(sbin.uv,2));
      geo.setIndex(sbin.idx);
      CITYPARTS.finish(sbin,geo.attributes.position);
      for(const plate of sbin.plates||[])plate.attr=geo.attributes.position;
      geo.computeBoundingBox();
      const mesh=new THREE.Mesh(geo,mat);
      mesh.name='bay:wayfinding:'+sbin.kx+','+sbin.kz;
      mesh.matrixAutoUpdate=false;mesh.updateMatrix();
      root.add(mesh);
      const bx=geo.boundingBox.clone().expandByScalar(.08);
      chunks.push({mesh,x:(sbin.kx+.5)*unit,z:(sbin.kz+.5)*unit,bounds:bx,sweepBounds:bx,range:sbin.range});
    }
    sheet=null;
  }
  // Godot 读取材质属性。站房石材按世界尺寸取样，车厢烤漆随列车移动。
  function stationMaterial(car=false){
    const mat=new THREE.MeshStandardMaterial({
      roughness:car?.295:.63,metalness:car?.105:.022,
      color:car?0xffffff:0xfffbf5
    });
    window.SURFACE3?.apply(mat,car?'mixedProp':'stone',car);
    return mat;
  }
  // 滨海街道由 CR3 与其他道路统一铺设。
  const paint=['#cfb695','#bfa28b','#caa78d','#9eadac','#abc2b8','#c7b893','#d4c7af','#b29e90'];
  const marketCovers=[];
  const streetShop=b=>b?.district==='commercial' ? b.infill||b.marketShop : b?.fringe&&b.marketShop;
  // u 沿店面，v 从地块线向街道。挑檐按开间收放，转角两面的檐口不能互穿。
  function marketFront(b,x,z,ns,sign,w,d,door,face,lit){
    const front=d*.5+.05, half=w*.5+.05, limit=Math.min(2.7,b.path??2);
    const at=(u,v,y=0)=>ns?pt(x+u,y,z+sign*(front+v)):pt(x+sign*(front+v),y,z+u);
    const reach=half+front+4;
    const nearby=marketCovers.filter(q=>Math.abs(x-q.x)<reach+q.rx && Math.abs(z-q.z)<reach+q.rz);
    const stations=city.stations.filter(s=>s.shaft && Math.hypot(x-s.shaft.x,z-s.shaft.z)<reach+11);
    function blocked(u,v){
      const p=at(u,v,0), X=p.x,Z=p.z;
      const tile=X<0||Z<0?city.fringe.cell(X,Z):city._ground[Math.floor(Z)]?.[Math.floor(X)];
      if(window.CR3?.carriageAt?.(X,Z) || tile==='=' ||
         city.buildingAt(X,Z) || city.fillAt(X,Z) || city.stationApproachAt(X,Z) ||
         city.railBedAt(X,Z) || window.CR3?.overheadBlocked?.(X,Z,2.18,.94,.32) ||
         window.CP3?.roomFor?.(X,Z,.32)===false)return true;
      for(const s of stations){
        const q=city.entryLocal(s,X,Z);
        if(Math.abs(q.a)<2.02 && q.b> -1.85 && q.b<8.65)return true;
      }
      return false;
    }
    // 只有同向、齐平的相邻街铺才各自伸到缝中。超过两米的巷子保持露天。
    function seam(side){
      for(let gap=0;gap<=2;gap++){
        const p=at(side*(half+gap+.5),-.5), q=city.buildingAt(p.x,p.z);
        if(!q)continue;
        if(streetShop(q) && q.dir===b.dir && (ns?q.entrance.y===b.entrance.y:q.entrance.x===b.entrance.x))
          return gap*.5+.025;
        break;
      }
      return 0;
    }
    const left=seam(-1),right=seam(1);
    const seed=Math.abs(b.x0*13+b.y0*7);
    const trim=b.use==='restaurant'?'#a45240':['#367c72','#b56c4c','#517986','#b5894b','#52795e'][seed%5];
    const stone=['#e6d5b2','#d1dfd3','#efdbc5'][seed%3], iron='#374947';
    function cover(a,c){
      if(limit<.5)return;
      const u=(a+c)/2,l=c-a,cols=Math.ceil(l/.48),rows=Math.ceil(limit/.36);
      let depth=0;
      // 门前 path 只描述入口中线。按实际弯道、站口和街具逐排核对整个檐面。
      scan:for(let j=0;j<=rows;j++){
        const v=limit*j/rows;
        // 同排檐口允许共边，垂直或相向的挑檐则按实际矩形截短。
        const p=at(u,v/2),rx=(ns?l:v)/2,rz=(ns?v:l)/2;
        for(const q of nearby)if(Math.abs(p.x-q.x)<q.rx+rx-.001 && Math.abs(p.z-q.z)<q.rz+rz-.001)break scan;
        for(let k=0;k<=cols;k++)if(blocked(a+l*k/cols,.16+v))break scan;
        depth=v;
      }
      if(depth<.5)return;
      const p=at(u,depth/2);
      marketCovers.push({x:p.x,z:p.z,rx:(ns?l:depth)/2,rz:(ns?depth:l)/2});
      const lip=front+depth;
      face(u,front+depth/2-.045,2.95,l,depth+.09,.16,stone);
      face(u,lip-.077,2.796,l,.152,.235,trim);
      face(u,lip-.032,2.95,l,.089,.065,stone,false,true);
      face(u,lip-.086,2.658,l,.157,.044,iron,false,true);
      // 回挑托架只接墙与檐底，最低点高于门楣。街面没有另加柱脚或碰撞。
      for(const side of [-1,1]){
        const k=Math.max(-half+.2,Math.min(half-.2,u+side*(l*.5-.17)));
        segment(at(k,-.045,2.53),at(k,Math.min(.78,depth-.16),2.88),.105,.098,iron,false,true);
      }
    }
    const opening=1.55, edge=half-.025;
    cover(door-opening,door+opening);
    for(const side of [-1,1]){
      const start=door+side*opening, span=edge-side*start;
      if(span<.45)continue;
      const count=Math.max(1,Math.round(span/3.05)),step=span/count;
      for(let j=0;j<count;j++){
        const a=start+side*j*step, end=a+side*step;
        const c=end+(j===count-1?side*(side<0?left:right):0);
        cover(Math.min(a,c),Math.max(a,c));
        // 侧窗、横楣与卷闸导轨全部贴墙，三米入口保留到原有门洞。
        const u=(a+end)/2, pane=step-.24;
        face(u,front-.012,1.398,pane,.074,1.89,lit?'#68574a':'#253f47');
        face(u,front+.036,2.136,pane-.06,.035,.28,lit?'#d0ad77':'#608485',false,true);
        face(u,front+.044,1.401,.052,.056,1.86,stone,false,true);
        face(u,front+.049,1.957,pane,.044,.073,iron,false,true);
        for(const s of [-1,1])face(u+s*(pane/2+.043),front+.008,1.42,.086,.119,2.05,iron,false,true);
        face(u,front+.04,2.394,step-.08,.157,.172,trim,false,true);
        face(u,front+.032,.475,step-.09,.178,.097,stone,false,true);
      }
    }
    face(0,front,2.567,w,.15,.11,stone,false,true);
    if(b.floorCount>1)face(0,front,b.height-.31,w,.157,.112,stone,false,true);
    addStaticDoor(b,door,front-.01,face,stone,true);
  }
  function hexCss(n){return '#'+((n&0xffffff)|0x1000000).toString(16).slice(1);}
  function addStaticDoor(b,door,v,face,jambCol,isMarket){
    const ds=typeof CB3!=='undefined'&&CB3.doorSpec?CB3.doorSpec(b):null;
    const fCol=ds?hexCss(ds.frame):'#2e3840';
    const lCol=ds?hexCss(ds.leaf):'#6c523b';
    const aCol=ds?hexCss(ds.accent):'#caa968';
    const gCol=ds?hexCss(ds.glass):'#8fd4e4';
    const lamp=ds?hexCss(ds.lamp):'#ffdd99';
    const style=ds?.style||'wood_home';
    // 门框侧柱与顶灯留在 CITYBREACH 门洞裁切区外；门扇细节留在中央洞口内。
    for(const s of [-1,1])face(door+s*(isMarket?.919:.87),v+(isMarket?-.022:.04),1.22,isMarket?.098:.088,isMarket?.057:.15,2.44,ds?fCol:jambCol,false,true);
    face(door,v+(isMarket?.09:.11),2.48,1.76,.25,.063,lamp,true,true);
    if(style==='shutter_roll'){
      face(door,v+.05,2.46,1.66,.18,.20,fCol,false,true);
      face(door,v-.01,1.16,1.44,.04,2.24,lCol,false,true);
      for(let sy=.24;sy<2.18;sy+=.24)face(door,v+.015,sy,1.40,.025,.05,fCol,false,true);
      face(door,v+.02,0.10,1.44,.05,.10,aCol,false,true);
    }else if(style==='industrial_steel'){
      face(door,v-.01,1.16,1.38,.05,2.24,lCol,false,true);
      face(door,v+.02,1.68,.38,.03,.34,gCol,true,true);
      face(door,v+.02,.24,1.28,.03,.13,aCol,false,true);
      face(door,v+.03,1.02,.88,.04,.05,'#cfd6dc',false,true);
    }else if(style==='wood_home'){
      face(door,v-.01,1.16,1.38,.05,2.24,lCol,false,true);
      face(door,v+.018,.58,.86,.03,.70,fCol,false,true);
      face(door,v+.02,1.70,.48,.03,.40,gCol,true,true);
      face(door,v+.03,1.02,.08,.06,.08,aCol,false,true);
    }else if(style==='apt_security'){
      face(door,v-.01,1.16,1.42,.05,2.24,lCol,false,true);
      face(door,v+.018,1.32,.52,.03,1.48,gCol,true,true);
      face(door,v+.025,1.08,.045,.05,.52,aCol,false,true);
      face(door,v+.02,.18,1.34,.03,.22,aCol,false,true);
    }else if(style==='qilou_lattice'){
      face(door,v-.01,1.16,1.48,.05,2.24,lCol,false,true);
      face(door,v+.015,1.52,1.26,.03,1.30,gCol,true,true);
      for(const u of [-.42,0,.42])face(door+u,v+.028,1.52,.04,.03,1.34,fCol,false,true);
      for(const y of [.92,1.32,1.72,2.12])face(door,v+.028,y,1.36,.03,.04,fCol,false,true);
      for(const s of [-1,1])face(door+s*.10,v+.03,1.04,.05,.04,.22,aCol,false,true);
    }else if(style==='cafe_french'||style==='hotel_brass'){
      face(door,v-.01,1.42,1.44,.04,1.62,gCol,true,true);
      face(door,v+.005,.38,1.48,.05,.68,lCol,false,true);
      face(door,v+.02,1.16,.05,.04,2.24,fCol,false,true);
      for(const y of [.74,1.38,1.98])face(door,v+.02,y,1.44,.04,.045,lCol,false,true);
      for(const s of [-1,1])face(door+s*.10,v+.03,1.06,.04,.05,.46,aCol,false,true);
    }else{
      face(door,v-.01,1.16,1.48,.04,2.24,gCol,true,true);
      face(door,v+.02,1.16,.05,.04,2.24,fCol,false,true);
      for(const s of [-1,1])face(door+s*.10,v+.03,1.08,.04,.05,.52,aCol,false,true);
    }
  }
  function tenement(b,i){
    shell=[]; shells.set(b.id,shell);
    const h=b.height, x=(b.x0+b.x1+1)/2,z=(b.y0+b.y1+1)/2;
    const glass=b.district==='downtown'||b.district==='sail-city';
    const dock=b.kind==='warehouse',oldRim=Math.hypot(Math.max(0,b.x0-99),Math.max(0,b.y0-94))<27;
    const red=b.district==='cape-village'||(b.district==='oldtown'||oldRim)&&i%4!==1;
    const ns=b.dir==='N'||b.dir==='S',sign=b.dir==='N'||b.dir==='W'?-1:1;
    const w=(ns?b.w:b.d)-.10,d=(ns?b.d:b.w)-.10;
    const face=(u,v,y,l,t,height,c,lit=false,near=false)=>{
      if(ns)box(x+u,y,z+v*sign,l,height,t,c,lit,near);
      else box(x+v*sign,y,z+u,t,height,l,c,lit,near);
    };
    const wall=glass?['#728899','#647e90','#8c949a','#839897'][i%4]:dock?'#809098':paint[Math.abs(i*7+Math.floor(x))%paint.length];
    const roof=red?'#a25940':glass?'#536671':dock?'#657987':'#918d80';
    // 入户凹廊按真实门洞对齐。整栋的镜头遮挡体从门楣起算，底层两翼由街面网格挡住。
    const door=(ns?b.entrance.x+.5-x:b.entrance.y+.5-z), jamb=.87;
    solid(x,z,b.w,h-2.44,b.d,2.44);
    face(0,0,(h+2.44)/2,w,d,h-2.44,wall);
    face(0,-.49,1.22,w,d-.98,2.44,wall);
    face(door,d*.5-.966,1.21,1.76,.04,2.42,'#192d34');
    face(door,d*.5-.50,.035,1.74,1.01,.07,'#867862');
    const wings=[[-w/2,door-jamb],[door+jamb,w/2]];
    for(const [a,b] of wings){
      const u=(a+b)/2;
      face(u,d*.5-.49,1.22,b-a,.98,2.44,wall);
      face(u,d*.5,.24,b-a,.12,.4,'#4d5559');
    }
    face(0,0,h-.12,w+.13,d+.15,.21,'#616570');
    face(0,0,h+.14,w+.08,d+.08,.28,roof);
    face(0,0,h+.23,w-.35,d-.35,.18,red?'#bd7756':'#626969');
    if(red){
      // 双坡瓦顶
      const roofSide=(a,b)=>segment(a,b,w+.10,.19,'#af6045');
      const at=(v,y)=>ns?pt(x,y,z+v):pt(x+v,y,z);
      for(const k of [-1,1]) roofSide(at(k*(d/2+.10),h+.24),at(0,h+1.08));
      face(0,0,h+1.17,w+.22,.25,.19,'#813b2f');
    }else if(!dock){
      face(-w*.17,-d*.19,h+.58,w*.33,d*.26,.63,'#899293',false,true);
      face(w*.24,-d*.21,h+.48,.63,.8,.48,'#acada1',false,true);
    }
    ROOFS3.house(b,red,dock,ns,sign,w,d,(x,y,z,l,h,t,c)=>box(x,y,z,l,h,t,c,false,true));
    frontage=[];
    for(const side of [-1,1]){
      const v=side*(d*.5+.075);
      for(let j=0;j<b.floorCount;j++){
        const y=j*3.2+1.74;
        const lit=((i*13+j*5+(side+1)*2)%11)<4;
        if(j===0 && side===1) {
          if(b.address){
            const y=streetShop(b)?2.69:2.86;
            const p=ns?pt(x+door,y,z+sign*(v+.1)):pt(x+sign*(v+.1),y,z+door);
            addressPlates.push({text:b.address,p,dx:ns?0:sign,dz:ns?sign:0,shell});
          }
          if(streetShop(b)){
            marketFront(b,x,z,ns,sign,w,d,door,face,lit);
            continue;
          }
          const stripe=dock?'#d9aa50':glass?['#e8af6a','#39afaa','#c8504e','#b19ad6'][i%4]:
            ['#cb674d','#488e83','#dfb673','#d47d5f'][i%4];
          for(const [a,b] of wings){
            const u=(a+b)/2;
            face(u,v,1.42,(b-a)*.89,.095,1.89,dock?'#46515a':glass?'#466476':'#243c48');
            if(glass || lit){
              face(u,v+.06,2.08,(b-a)*.81,.038,.105,'#ffe2ab',true,true);
              face(u,v+.062,1.17,(b-a)*.78,.044,.51,glass?'#dfa070':'#c08e66',true,true);
              face(u,v+.101,1.42,.067,.053,1.89,'#313d43',false,true);
            }
          }
          face(0,v,2.76,w*.99,.8,.21,stripe);
          face(0,v+.38,2.63,w*.99,.10,.115,stripe,glass,true);
          addStaticDoor(b,door,v-.04,face,'#aebbb2',false);
        }else{
          const panes=w>=6?3:2, spacing=w*.87/panes;
          for(let k=0;k<panes;k++){
            const bright=(lit && (i+j+k)%4!==0) || (i*7+j+3*k)%13===1;
            const x=(k-(panes-1)/2)*spacing;
            face(x,v,y,spacing*(glass ? .94 : .78),.09,glass?1.94:1.36,bright?(glass?'#89b8d2':'#ddaa70'):'#172939',bright);
            if(bright)face(x,v+side*.062,y+.36,spacing*.78,.043,.16,'#3d3934',false,true);
          }
          face(0,v,y-.9,w*.93,.26,.13,wall,false,true);
          face(0,v+side*.064,y,.14,.08,2.08,wall,false,true);
          if(w>4.2) for(const f of [-1,1])face(f*w*.24,v+side*.064,y,.11,.08,2.08,wall,false,true);
        }
      }
    }
    for(const k of [-1,1])for(let j=1;j<b.floorCount;j++){
      for(const row of [-1,1]){
        const lit=(i+j*7+k+row)%5===1;
        face(k*(w*.5+.065),d*.207*row,1.69+j*3.2,.085,d*.254,1.38,lit?'#ce9559':'#223342',lit);
      }
    }
    facades.push({x,z,w:b.w,d:b.d,h,parts:frontage});frontage=null;shell=null;
  }
  // 建筑保持承重体与碰撞范围，窗、雨篷、灯箱按撞击高度分开脱落。
  function hitFacade(x,y,z,r,hit){
    for(const b of facades){
      const dx=Math.max(0,Math.abs(x-b.x)-b.w*.5),dz=Math.max(0,Math.abs(z-b.z)-b.d*.5);
      if(dx*dx+dz*dz>r*r || y>b.h+.14 || y<0)continue;
      const parts=b.parts.filter(a=>!a.broken && Math.hypot(x-a.m[12],y-a.m[13],z-a.m[14])<r+1.37);
      hit(b,parts);return true;
    }
    return false;
  }

  /* 断面沿岸线扫掠。相邻两片共用同一条法向边，消除内侧重叠和外侧楔形缝。
     栏杆、步道、挡墙和草坡都引用这条边，灯具与栏杆柱则按实际弧长排布。 */
  // 海堤按真实桥宽精确断开，避免斜桥两侧出现半格护栏或一条看得见水的缝。
  function shoreCuts(a,b,stops){
    const cut=(u,v,w)=>{
      if(Math.abs(v-u)<1e-6)return;
      for(const edge of [-w,w]){
        const t=(edge-u)/(v-u);
        if(t>.00001&&t<.99999)stops.push(t);
      }
    };
    for(const bridge of city.bridges){
      const l=bridge.along(...a),r=bridge.along(...b);
      if(Math.max(l,r)<0||Math.min(l,r)>bridge.length)continue;
      cut(bridge.across(...a),bridge.across(...b),bridge.half+.035);
    }
    if(!city.site?.runway.bridges.length)return;
    const p=city.site.survey(...a),q=city.site.survey(...b);
    for(const bank of [42,92])if(Math.abs(p.t-bank)<.15&&Math.abs(q.t-bank)<.15)
      for(const s of city.site.runway.links)cut(p.s-s,q.s-s,8.01);
  }
  // Fixed revetments sit on the water side. Their angular members share
  // the existing spatial batches and do not obstruct pedestrians or boats.
  function armour(a,airport){
    const k=Math.sin(a.s*5.17),depth=airport?1.62:1.13+.3*k;
    const foot=local(a,0,-depth,-.16);
    if(airport){
      const tip=local(a,.14*k,-depth+.17,.67+.15*k);
      segment(foot,tip,.47,.47,'#90948d',false,true);
      for(let n=0;n<3;n++){
        const t=2*PI*n/3+k;
        segment(local(a,0,-depth,.22),local(a,Math.cos(t)*.93,Math.sin(t)*.93-depth,-.07),
          .4,.4,n===1?'#858c86':'#a3a59a',false,true);
      }
    }else{
      segment(local(a,-1,-depth-.19,.06),local(a,.74,-depth+.23,.24+.16*k),
        1.03,.58,k>0?'#616e68':'#7c8176',false,true);
      segment(foot,local(a,.48,-depth-.97,.1),.72,.53,'#546461',false,true);
    }
  }
  function seatFree(a){
    for(const dx of [-1.4,0,1.4])for(const dz of [2.7,3.65]){
      const p=local(a,dx,dz,0);
      const ground=p.x<0||p.z<0?city.fringe.cell(p.x,p.z):city._ground[Math.floor(p.z)]?.[Math.floor(p.x)];
      if(ground!=='y'||city.fillAt(p.x,p.z)||city.bridgeAt(p.x,p.z)||
          STREET_SPACE.clearway(p.x,p.z)||city.overheadAt(p.x,p.z))return false;
    }
    return true;
  }
  function seawall(outline,inner,island){
    const nodes=[];
    let length=0;
    for(let i=0;i<outline.length;i++){
      const a=outline[i],b=outline[(i+1)%outline.length];
      const d=Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(d<1e-6)continue;
      const n=Math.ceil(d/1.45),stops=[0];
      for(let k=1;k<n;k++)stops.push(k/n);
      if(!inner)shoreCuts(a,b,stops);
      stops.sort((u,v)=>u-v);
      let last=-1;
      for(const t of stops){
        if(t-last<.000001)continue;
        last=t;
        nodes.push({x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,s:length+d*t});
      }
      length+=d;
    }
    const count=nodes.length;
    for(let i=0;i<count;i++){
      const a=nodes[(i+count-1)%count],b=nodes[i],c=nodes[(i+1)%count];
      const l=Math.hypot(b.x-a.x,b.z-a.z),r=Math.hypot(c.x-b.x,c.z-b.z);
      const dx=(b.x-a.x)/l+(c.x-b.x)/r,dz=(b.z-a.z)/l+(c.z-b.z)/r;
      const t=Math.hypot(dx,dz);
      b.dx=t>1e-6?dx/t:(c.x-b.x)/r;b.dz=t>1e-6?dz/t:(c.z-b.z)/r;
      const factor=(inner?-1:1)*Math.min(1.49,2/t);
      b.nx=-b.dz*factor;b.nz=b.dx*factor;
    }
    const edge=(p,o,y)=>pt(p.x+p.nx*o,y,p.z+p.nz*o);
    const pieces=new Map();
    const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    let lampAt=3,postAt=0,plantAt=2.2,seatAt=8,capAt=2;
    let rockAt=0;
    for(let i=0;i<count;i++){
      const a=nodes[i],b=nodes[(i+1)%count];
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
      const airSide=!inner&&city.site?.airfield(x,z);
      const old=island==='mainland'&&(x<0&&z<415||z<0);
      const port=island==='mainland'&&(z>564&&x<332||x>956&&z<560);
      const beach=island==='cape'&&z>865&&x>510&&x<909;
      const rock=island==='cape'&&!beach&&(z>870||x<137||x>1080)||
        island==='sail'&&z<406&&(x>1450||z<80);
      const deck=inner?'#b9a883':old?'#bcab91':port?'#82888a':
        island==='cape'?'#c1ad8b':island==='sail'&&!airSide?'#abb4ae':'#8f9290';
      let connection=!inner && city.site?.ports?.some(p=>Math.abs(z-p.z)<.1&&Math.abs(x-p.x)<6);
      if(airSide&&city.site.runway.bridges.length){
        const q=city.site.survey(x,z);
        connection=(Math.abs(q.t-42)<.16||Math.abs(q.t-92)<.16)&&
          city.site.runway.links.some(s=>Math.abs(q.s-s)<8.01);
      }
      if(!inner){
        const water=edge(a,-.5,0);
        if(city.pierAt(x,z)||city.pierAt(water.x,water.z)||
          city.waterRects.some(r=>water.x>=r.x0&&water.x<=r.x1+1&&water.z>=r.y0&&water.z<=r.y1+1))continue;
        for(const bridge of city.bridges){
          const s=bridge.along(x,z);
          if(s>=0&&s<=bridge.length&&Math.abs(bridge.across(x,z))<bridge.half+.035)connection=true;
        }
      }
      const kx=Math.floor(x/unit),kz=Math.floor(z/unit),key=kz*128+kx;
      let bin=pieces.get(key);
      if(!bin){bin={pos:[],rgb:[],idx:[],kx,kz};pieces.set(key,bin);}
      function strip(o1,h1,o2,h2,c){
        CITYPARTS.mark(bin,bin.pos.length);
        const n=bin.pos.length/3,tint=color(c);
        for(const v of [edge(a,o1,h1),edge(a,o2,h2),edge(b,o1,h1),edge(b,o2,h2)]){
          bin.pos.push(v.x,v.y,v.z);bin.rgb.push(tint.r,tint.g,tint.b);
        }
        if(inner)bin.idx.push(n,n+2,n+1,n+2,n+3,n+1);
        else bin.idx.push(n,n+1,n+2,n+2,n+1,n+3);
      }
      if(connection){
        // 桥台一直封到桥板下缘，扶栏和铺装在边梁处终止。
        strip(-.08,-1.15,-.08,.012,'#535e62');
        strip(-.08,.012,.17,.012,'#92968c');
        stats.shoreJoins++;
        continue;
      }
      if(airSide||rock||beach){
        // Raked stone and a wet tidal shelf replace the vertical city wall.
        const toe=beach?-3.6:airSide?-2.7:-1.92;
        strip(toe,-.19,toe*.52,.125,beach?'#bba57e':'#545f60');
        strip(toe*.52,.125,-.08,.09,beach?'#d8bf8f':'#838880');
        if(!beach&&a.s>=rockAt){
          armour(a,airSide);
          rockAt=a.s+(airSide?2.1:2.9)+.63*Math.sin(a.s*3);
        }
      }else strip(-.08,-1.15,-.08,-.15,'#33454b');
      strip(-.08,-.15,-.08,.09,'#606c6e');
      strip(-.08,.09,.24,.09,'#beb8a9');
      strip(.24,.09,.24,.06,'#766e65');
      const walkEnd=inner?2.75:airSide?1.21:2.14;
      strip(.24,.06,walkEnd,.06,deck);
      strip(.27,.064,.34,.064,port?'#e3b355':'#ded2b3');
      if(old||island==='cape'){
        if(Math.floor(a.s/3)!==Math.floor((a.s+Math.hypot(a.x-b.x,a.z-b.z))/3))
          segment(edge(a,.4,.065),edge(a,walkEnd-.05,.065),.032,.006,'#948977',false,true);
      }
      if(inner){
        strip(2.75,.06,2.97,.06,'#d7c999');
        strip(2.97,.059,5.9,.022,'#397052');
      }else strip(walkEnd,.06,walkEnd+.08,.015,'#777f7f');
      if(airSide)bin.air=true;
      if(airSide&&a.s>=capAt){
        const p=edge(a,.081,0),v=s=>local(pose(a,p),s,0,.099);
        segment(v(-.29),v(.29),.29,.033,'#b4b8aa');
        post(p,.112,.18,.109,'#ffe1a4',true,true);
        capAt=a.s+12;
      }
      CITYPARTS.group('railing',()=>{
        for(const y of [.54,.95]){
          strip(.09,y,.09,y+.066,'#556979');
          strip(.09,y+.066,.18,y+.066,'#a8b5b2');
        }
        if(a.s>=postAt){
          post(edge(a,.13,0),.08,1.03,.095,'#4e6268',false,true);
          postAt=a.s+2.52;
        }
      });
      if(!airSide && a.s>=lampAt){
        CITYPARTS.group('lamp',()=>{
          const p=edge(a,inner?2.89:.27,0),y=inner||beach||rock?1.04:old?2.74:3.36;
          post(p,.04,y,.13,'#2d4149');
          post(p,y-.4,y,.22,'#ffe2a4',true);
          box(p.x,y+.025,p.z,.27,.075,.27,'#38505d');
        });
        lampAt=a.s+(inner?12:rock?32:old?15:19);
      }
      if(!inner&&(airSide||port||a.s<seatAt||!seatFree(a)))continue;
      if(a.s>=seatAt){
        CITYPARTS.group('bench',()=>{
          const p=edge(a,3.2,0);
          const along=(d,y,o=0)=>local(pose(a,p),d,o,y);
          segment(along(-1.14,.49),along(1.14,.49),.47,.1,'#bd8151');
          segment(along(-1.14,.76,-.23),along(1.14,.76,-.23),.079,.49,'#ae774e');
          for(const k of [-.85,.85])post(along(k,0),.04,.49,.105,'#3b494e');
        });
        seatAt=a.s+(inner?25:39);
      }
      if(!inner)continue;
      if(a.s>=plantAt){
        CITYPARTS.group('tree',()=>{
          const p=edge(a,4.58+.66*Math.sin(a.s),0);
          const tall=Math.sin(a.s*3)>-.24;
          const h=tall?2.82+.65*Math.sin(a.s*.44):.33;
          if(tall)post(p,0,h,.23,'#694e3e');
          plant(p.x,h,p.z,tall?1.37:.65,tall?1.46:.48,tall?'#427553':'#698e59');
          if(tall)plant(p.x+.58,h+.79,p.z-.22,.95,1.14,'#608657');
        });
        plantAt=a.s+2.34+Math.sin(a.s)*.85;
      }
    }
    for(const bin of pieces.values()){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(bin.pos,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(bin.rgb,3));
      CITYPARTS.finish(bin,geo.attributes.position);
      geo.setIndex(bin.idx);geo.computeVertexNormals();
      geo.computeBoundingBox();
      const mesh=new THREE.Mesh(geo,material);
      mesh.name=inner?'bay:lakewalk':'bay:quay';
      mesh.receiveShadow=true;root.add(mesh);
      chunks.push({mesh,x:(bin.kx+.5)*unit,z:(bin.kz+.5)*unit,bounds:geo.boundingBox,range:bin.air?250:141});
      stats.shoreTriangles+=bin.idx.length/3;
    }
  }
  function pose(a,p){return {x:p.x,z:p.z,dx:a.dx,dz:a.dz};}

  function waterfrontPaths(){
    // Planks stay within the parcel. The unbroken strip at the water's
    // edge remains available for people walking past a working quay.
    for(const f of city.fillers){
      if((f.kind!=='boardwalk'&&f.kind!=='dock')||f.painted!==f.area||STREET_SPACE.reservedLot(f))continue;
      const x=f.x0+f.w/2,z=f.y0+f.h/2;
      const along=f.w>=f.h,length=Math.max(f.w,f.h),width=Math.min(f.w,f.h);
      const count=Math.ceil(length/.38),slat=length/count;
      for(let j=0;j<count;j++){
        const s=(j+.5)*slat-length*.5;
        box(x+(along?s:0),.034,z+(along?0:s),along?slat-.014:width,.044,
          along?width:slat-.014,(j+f.seed)%3?'#aa8762':'#b69571',false,true);
      }
    }
    for(const {points,w} of city.shoreRoutes){
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.z-a.z);
        const line={x:a.x,z:a.z,dx:(b.x-a.x)/length,dz:(b.z-a.z)/length};
        const pathPoint=(s,off,y)=>local(line,s,off,y+(a.y-.065)+(b.y-a.y)*s/length);
        const paving=(off,y,width,h,col)=>segment(pathPoint(i===1?0:-.1,off,y),
          pathPoint(i===points.length-1?length:length+.1,off,y),width,h,col);
        paving(0,.033,w,.064,'#c4b69d');
        for(const side of [-1,1])paving(side*(w*.5-.1),.067,.15,.012,'#e4d7ba');
        for(let d=1.6;d<length;d+=1.6)
          segment(pathPoint(d,-w*.5+.2,.066),pathPoint(d,w*.5-.2,.066),.024,.006,'#a39783',false,true);
      }
    }
  }

  function beacon(b){
    const h=b.height,owner=CITYPARTS.current();
    owner.group=new THREE.Group();root.add(owner.group);
    const bBounds=new THREE.Box3(new THREE.Vector3(b.x-2.2,0,b.z-2.2),new THREE.Vector3(b.x+2.2,h+3.4,b.z+2.2));
    chunks.push({mesh:owner.group,x:b.x,z:b.z,bounds:bBounds,sweepBounds:bBounds,range:245});
    CITYPARTS.bounds(owner,b.x,0,b.z,3.56,h,3.56);
    solid(b.x,b.z,3.1,h,3.1);
    for(let i=0;i<7;i++){
      const r=1.78-i*.128;
      const geo=new THREE.CylinderGeometry(r-.13,r,h/7+.01,14);
      const mat=new THREE.MeshLambertMaterial({color:i%2===0?'#eee8cf':b.color});
      const mesh=new THREE.Mesh(geo,mat);
      mesh.position.set(b.x,(i+.5)*h/7,b.z);owner.group.add(mesh);
    }
    box(b.x,h+.13,b.z,3.27,.32,3.27,'#4a555a');
    box(b.x,h+1,b.z,1.64,1.64,1.64,'#ffebbb',true);
    for(const x of [-1,1])for(const z of [-1,1])post(pt(b.x+x*.86,0,b.z+z*.86),h,h+2,.14,'#415259');
    box(b.x,h+1.98,b.z,2.44,.31,2.44,b.color);
    post(b,h+2,h+3.1,.13,'#394b54');
    box(b.x,h+3.08,b.z,.22,.25,.22,'#ff856a',true);
    panel(b.name,'',pt(b.x,2.45,b.z+1.76),0,1,2.68,.8,'#2b5963');
  }

  /* 上层汽车主线由 CR3 生成。这里负责共享墩台、轨道托梁和下层人行桥面。 */
  function crossing(b){
    const L=b.length,R=b.roadWidth*.5,H=b.half,dir=Math.sign(b.railOffset);
    const pos=(s,o,y)=>local(b,s,o,y);
    const surface=(s,o,y)=>pos(s,o,b.height(s)+y);
    const upper=(s,o,y)=>pos(s,o,b.roadY(s)+y);
    const n=Math.ceil(L/1.38),step=L/n;
    const joint=window.CR3?.bridgeJoint?.(b)||0;
    const dark='#394551',concrete='#88969b',accent=b.color;
    for(let i=0;i<n;i++){
      const a=i*step,z=(i+1)*step;
      const strip=(u,w,h,c,thick,light=false,near=false)=>{
        segment(surface(a-.016,u,h),surface(z+.016,u,h),w,thick,c,light,near);
      };
      strip(0,H*2,-.31,concrete,.54);
      strip(0,R*2,-.019,dark,.038);
      const head=a<joint-.001||z>L-joint+.001;
      for(const side of [-1,1]){
        if(!head){
          strip(side*(R+H)/2,H-R,.0325,'#9fa49e',.145);
          strip(side*(R+.071),.142,.059,'#c9c9bb',.108);
          strip(side*(R-.16),.082,.0015,'#eee4ce',.003,true,true);
          strip(side*.095,.08,.0015,'#e1b85b',.003,true,true);
          if(b.roadWidth>6&&i%4<2)strip(side*R*.52,.072,.0015,'#c4c5bf',.003,true,true);
        }
        strip(side*(H-.48),.66,-.65,'#4a5d67',.50);
        if(head||a<5||z>L-5)continue;
        const edge=side*(H-.145);
        strip(edge,.22,.25,'#788996',.31);
        strip(edge,.09,.68,'#5d7384',.08,false,true);
        strip(edge,.13,1.13,'#748995',.114);
        strip(edge,.079,1.202,accent,.037,true);
        if(i%2===0) post(surface(a,edge,0),b.height(a)+.25,b.height(a)+1.16,.10,'#667788',false,true);
      }
    }
    for(const station of [b.start,b.end]){
      segment(surface(station,-R,.002),surface(station,R,.002),.166,.004,'#2e3639',false,true);
      for(const k of [-1,1]){
        const s=station+k*.097;
        segment(surface(s,-R,.002),surface(s,R,.002),.035,.004,'#89959b',false,true);
      }
    }
    for(let s=Math.max(joint+.8,8);s<L-Math.max(joint,5);s+=14){
      for(const side of [-1,1]){
        const p=surface(s,side*(H-.21),0);
        post(p,p.y,p.y+3.33,.095,'#48596a');
        segment(surface(s,side*(H-.21),3.08),surface(s,side*(H-1.10),3.45),.095,.09,'#47555e');
        segment(surface(s,side*(H-1.10),3.45),surface(s,side*(H-1.66),3.45),.24,.117,'#ffe9bc',true);
      }
    }
    const A=-dir*(H+.55),B=dir*11.43;
    const cableColor=b.type==='arch'?'#d66845':'#b7c8cc';
    const cable=(p,q,w=.074,c=cableColor)=>segment(p,q,w,w,c);
    const piers=[],line=city.railways.find(l=>l.id===b.railLine);
    const railAt=s=>line.at(b.railStart+b.railDir*s).y;
    // 桥头减速车道外扩，在分流口外设整跨门架，桥柱不得落在匝道上。
    const rampPts=city.highways.filter(h=>h.access).flatMap(h=>h.points);
    function clearPier(s,off){
      const p=pos(s,off,0);
      if(window.CR3?.carriageAt(p.x,p.z)||city.buildingAt(p.x,p.z))return false;
      return !rampPts.some(q=>Math.abs(q.x-p.x)<q.w/2+1.32&&Math.hypot(q.x-p.x,q.z-p.z)<q.w/2+1.32);
    }
    const first=7,last=L-7;
    // 索、拱和横梁共用纵梁节点。主跨净空内不另插普通桥墩。
    for(let i=0;i<n;i++){
      const a=i*step,c=a+step;
      for(const off of [A,B])segment(upper(a-.018,off,-.59),upper(c+.018,off,-.59),.62,.82,'#697d87');
      if(i%4===0){
        segment(upper(a,A,-.64),upper(a,B,-.64),.42,.49,'#687b83');
        segment(surface(a,-H,-.67),surface(a,H,-.67),.45,.36,'#6a7c86');
        for(const k of [-1,1])segment(surface(a,k*(H+.03),-.57),upper(a,k*(H+.03),-.65),.25,.23,'#89999d');
        if(a>=(b.railMin||0)&&a<=(b.railMax??L))post(pos(a,b.railOffset,0),b.roadY(a)-.77,railAt(a)-.56,.54,'#839499');
      }
    }
    for(let i=0;i<=Math.ceil((last-first)/17);i++)piers.push(first+(last-first)*i/Math.ceil((last-first)/17));
    const towerAt=b.type==='stayed'?[L*.355,L*.645]:b.type==='arch'?[L*.238,L*.762]:[];
    for(const s of piers.filter(v=>!towerAt.some(t=>Math.abs(t-v)<6) &&
        !(towerAt.length && v>towerAt[0] && v<towerAt[1])).concat(towerAt)){
      const base=b.height(s)-.58,top=b.roadY(s)-.74;
      const frame= towerAt.includes(s);
      const wide=frame?1.92:1.1;
      const supports=[A,B].map(off=>{
        let u=off;
        while(!frame && !clearPier(s,u) && Math.abs(u)<20)u+=Math.sign(u)*1.2;
        if(u!==off){
          segment(pos(s,off,top-.17),pos(s,u,top-.17),wide,.54,'#84959b');
          segment(pos(s,off,base-.21),pos(s,u,base-.21),wide,.63,'#6b7d83');
        }
        return u;
      });
      for(const off of supports){
        const foot=pos(s,off,0);
        post(foot,-1.32,top-.12,wide,concrete);
        post(foot,-.82,.12,wide+.98,'#5c6d71');
        if(frame)post(foot,.1,.66,wide+.24,'#9c9c8d');
      }
      segment(pos(s,A-.5*dir,base-.21),pos(s,B+.5*dir,base-.21),wide+.14,.63,'#6b7d83');
      // 汽车行车层的盖梁，北侧外挑出铁路支座。
      segment(pos(s,A,top-.17),pos(s,B,top-.17),wide,.54,'#84959b');
      if(s>=(b.railMin||0)&&s<=(b.railMax??L)){
        const railY=railAt(s)-.64;
        post(pos(s,b.railOffset,0),top-.24,railY,.99,'#70838b');
        segment(pos(s,b.railOffset-2.81,railY),pos(s,b.railOffset+2.81,railY),1.10,.46,concrete);
      }
      if(frame)for(const side of [A,B])box(pos(s,side,0).x,top+.24,pos(s,side,0).z,1.18,.13,1.18,accent,true);
    }
    if(b.type==='stayed'){
      const rec={id:b.id||b.name,name:b.name,bridge:b,towers:[],cables:[],collapsed:false};
      seaBridges.push(rec);
      // 外侧桥塔给铁路留出净空，成对扇形斜索锚固在盖梁外缘。
      for(const s of towerAt){
        const cap=b.roadY(s)+23.3;
        const a=pos(s,A+dir*2.2,cap),c=pos(s,B-dir*2.2,cap);
        for(const off of [A,B]){
          const foot=upper(s,off,-1),k=off===A?1:-1;
          const shoulder=pos(s,off,cap-12);
          const peak=off===A?a:c;
          const tw=CITYPARTS.group('bridgeTower',()=>{
            segment(foot,shoulder,1.28,1.31,'#c6d0cb');
            segment(shoulder,peak,1.21,1.32,'#c6d0cb');
            segment(pos(s,off+.66,cap-12),pos(s,off+.66+dir*k*2.2,cap),.10,.11,accent,true);
            box(peak.x,peak.y+.35,peak.z,.3,.51,.3,'#ff7457',true);
          });
          tw.bridgeRec=rec;tw.bridgeS=s;rec.towers.push(tw);
          for(const sign of [-1,1]){
            const range=sign*(s-L/2)>0?.295:.132;
            for(let j=1;j<=9;j+=3){
              const midX=s+sign*range*L*(Math.min(9,j+1)/9);
              const cb=CITYPARTS.group('bridgeCable',()=>{
                for(let m=j;m<Math.min(10,j+3);m++){
                  const t=m/9,x=s+sign*range*L*t;
                  const high=cap-9+8.5*t;
                  const anchor=pos(s,off+dir*k*2.2*(high-(cap-12))/12,high);
                  cable(anchor,upper(x,off,-.22),.092);
                  if(off===B) cable(upper(x,B,-.22),upper(x,dir*4.3,-.22),.28,'#91a0aa');
                }
              });
              cb.bridgeRec=rec;cb.bridgeS=midX;rec.cables.push(cb);
            }
          }
        }
        segment(a,c,1.18,1.1,'#c8d3ce');
        segment(pt(a.x,a.y+.59,a.z),pt(c.x,c.y+.59,c.z),.09,.094,accent,true);
      }
    }else if(b.type==='arch'){
      const rec={id:b.id||b.name,name:b.name,bridge:b,towers:[],cables:[],collapsed:false};
      seaBridges.push(rec);
      const l=towerAt[0],r=towerAt[1];
      const arch=(j,off)=>upper(l+(r-l)*j/84,off,-.53+19.8*Math.sin(PI*j/84));
      // 两侧拱脚桥塔可炸毁，导致整座拱桥主跨坍塌
      for(const [j0,j1,sAnchor] of [[0,12,l],[72,84,r]]){
        const tw=CITYPARTS.group('bridgeTower',()=>{
          for(let j=j0;j<j1;j++){
            for(const off of [A,B]){
              const p=arch(j,off),q=arch(j+1,off);
              segment(p,q,.92,.81,'#b85a40');
              segment(pt(p.x,p.y+.41,p.z),pt(q.x,q.y+.41,q.z),.11,.12,'#ffc58c',true);
            }
          }
        });
        tw.bridgeRec=rec;tw.bridgeS=sAnchor;rec.towers.push(tw);
      }
      for(let j=12;j<72;j++){
        for(const off of [A,B]){
          const p=arch(j,off),q=arch(j+1,off);
          segment(p,q,.92,.81,'#b85a40');
          segment(pt(p.x,p.y+.41,p.z),pt(q.x,q.y+.41,q.z),.11,.12,'#ffc58c',true);
        }
        if(j%6===0){
          const sx=l+(r-l)*j/84;
          const cb=CITYPARTS.group('bridgeCable',()=>{
            for(const off of [A,B])cable(arch(j,off),upper(sx,off,-.42),.122);
          });
          cb.bridgeRec=rec;cb.bridgeS=sx;rec.cables.push(cb);
        }
        if(j>=18 && j<=60 && j%6===0){
          cable(arch(j,A),arch(j,B),.48);
          cable(arch(j,A),arch(j+6,B),.23);
        }
      }
    }else{
      // 长跨连续梁使用深蓝色斜撑和成对的航道标。
      for(let j=1;j<piers.length;j++)for(const off of [A,B]){
        const a=piers[j-1],z=piers[j],m=(a+z)/2;
        cable(upper(a,off,-.92),surface(m,off,-.73),.24,'#627fa2');
        cable(surface(m,off,-.73),upper(z,off,-.92),.24,'#627fa2');
        segment(upper(a,off,-.54),upper(z,off,-.54),.15,.12,accent,true);
      }
    }
    // 两端方向牌，桥名与目标地点一并显示。
    for(const start of [true,false]){
      const origin=Math.max(joint+2.6,6);
      const t=start?origin:L-origin,dest=city.landforms.find(l=>l.id===(start?b.to:b.from));
      for(const side of [-1,1])post(surface(t,side*(R+.28),0),b.height(t)+.104,b.height(t)+3.52,.13,'#435564');
      segment(surface(t,-R-.28,3.52),surface(t,R+.28,3.52),.14,.18,'#445665');
      panel(b.name,'↑  '+(dest?.name||'滨海大道'),surface(t,0,2.96),b.dx,b.dz,4.18,1.23,'#17645e');
    }
  }

  /* 轨顶面是线路的 y=0 基准。双线分别向左右偏移，列车轮轴、站台、
     轨枕和穿桥横梁都按里程定位，不以控制点序号估算。 */
  // 与 segment 共用最终变换。坡梁沿长度分段，单段两端的净高差至多四厘米。
  // 只有接近街面的结构进入地面碰撞，空中的轨道继续从街道上方通过。
  function railContact(part){
    if(!part)return;
    const m=part.m,len=Math.hypot(m[0],m[2]),width=Math.hypot(m[8],m[10]);
    const count=Math.max(1,Math.ceil(Math.abs(m[1])/.04));
    const h=Math.abs(m[5])+Math.abs(m[1])/count,run=len/count+Math.hypot(m[4],m[6]);
    const yaw=Math.atan2(-m[2],m[0]);
    for(let i=0;i<count;i++){
      const u=(i+.5)/count-.5;
      CONTACT3.cityPart(m[12]+u*m[0],m[14]+u*m[2],run,width,m[13]+u*m[1]-h/2,h,yaw);
    }
  }
  function railbed(rail){
    const at=rail.at, L=rail.drawEnd,profile=RailSection.profile;
    const {half,retainingHeight}=city.railSection;
    const groundStops=rail.stations.filter(st=>st.atGrade);
    const v=(s,o,h)=>{const p=at(s,o);p.y+=h;return p;};
    const flare=s=>RailSection.spread(rail,s);
    const track=(s,o,h)=>v(s,o+Math.sign(o)*flare(s),h);
    const n=Math.ceil(L/1.25);
    const onPlatform=s=>rail.stations.some(st=>Math.abs(st.s-s)<20.5);
    // 同一根轨枕和扣件共用磨损程度。沿里程取固定样色，复用原有实例批次。
    const sleeper=['#756b5e','#70665a','#7e7162','#726759','#796f62','#6d6256','#7a7166','#76695b'];
    const clips=['#5b5347','#554c42','#655a4d','#574f45','#60574b','#52493e','#63594d','#5a5045'];
    const gauges=[1.36-profile.halfGauge,1.36+profile.halfGauge];
    for(let i=0;i<n;i++){
      const a=L*i/n,b=L*(i+1)/n,mid=(a+b)*.5,grade=rail.byGroundStation(a)||rail.byGroundStation(b);
      const low=a>=(rail.portal||0) && at(a).y<retainingHeight;
      const aerial=!rail.underground && a>=(rail.portal||0) && !grade && !low && !onPlatform(mid) && at(mid).y>=2.2;
      const aerialStation=!rail.underground && a>=(rail.portal||0) && !grade && !low && onPlatform(mid) && at(mid).y>=2.2;
      const extra=flare(mid);
      const strip=(off,y,w,h,c,near=false)=>segment(track(a-.018,off,y),track(b+.018,off,y),w+(off?0:2*extra),h,c,false,near);
      const drain=TideSewer.railDoor;
      const cutDrain=rail.id===drain.line && a-.055<drain.s+drain.half && b+.055>drain.s-drain.half;
      const besideDrain=(off,y,width,height,tint)=>{
        for(const [lo,hi] of [[a-.055,drain.s-drain.half],[drain.s+drain.half,b+.055]]){
          if(hi>lo)segment(v(lo,off,y),v(hi,off,y),width,height,tint);
        }
      };
      const base=strip(0,-.48,city.railSection.bedWidth,.64,'#77848a');
      const deck=strip(0,-.17,5.48,.13,'#524f49');
      if(grade){railContact(base);railContact(deck);}
      if(aerial||aerialStation){
        BAYTRACK.recordStructure(rail,'girder',0,mid,base,aerialStation);
        BAYTRACK.recordStructure(rail,'deck',0,mid,deck,aerialStation);
      }
      for(const side of [-1,1]){
        const piece=(item,s=mid)=>BAYTRACK.record(rail,side,s,item);
        if(cutDrain && side===-1)besideDrain(-2.84,-.01,.17,.37,'#99a2a2');
        else if(!(grade&&low) && !onPlatform(mid)){
          const parapet=strip(2.84*side,-.01,.17,.37,'#99a2a2');
          if(aerial)BAYTRACK.recordStructure(rail,'parapet',side,mid,parapet,false);
        }
        const beam=strip(1.94*side,-.98,.46,.48,'#485e69');
        if(grade)railContact(beam);
        if(aerial||aerialStation)BAYTRACK.recordStructure(rail,'beam',side,mid,beam,aerialStation);
        // 分离轨腰、轨头与两线的枕木。损毁时只移除该股道命中的实例。
        for(const off of gauges){
          // 轨头朝上受光，凹进去的轨腰在小动物的视角里保持暗部。
          piece(strip(off*side,.037,.089,.125,'#656159'));
          piece(strip(off*side,profile.railTop-profile.railHeight/2,profile.railWidth,profile.railHeight,'#e5e3d6'));
        }
        for(let j=0;j<2;j++){
          const t=j?(a+b)*.5:a;
          const wear=Math.imul((2*i+j)*3+side,0x9e3779b1)>>>29;
          const y=profile.sleeperTop-.137/2;
          piece(segment(track(t,.29*side,y),track(t,2.43*side,y),.206,.137,sleeper[wear],false,true),t);
          for(const off of gauges)piece(segment(track(t,(off-.155)*side,.028),track(t,(off+.155)*side,.028),.13,.05,clips[wear],false,true),t);
        }
        const wire=strip(1.36*side,3.19,.035,.043,'#4a4e50',true);
        if(aerial||aerialStation)BAYTRACK.recordStructure(rail,'wire',side,mid,wire,aerialStation);
      }
      if(low && (grade||!onPlatform((a+b)/2))){
        // 引道只宽约六米，在站台平端处收窄。按端面裁切，避免站外留缝或站内多出围栏。
        let lo=a,hi=b;
        for(const st of groundStops){
          if(b<=st.s-half || a>=st.s+half)continue;
          if(a<st.s-half)hi=st.s-half;
          else lo=st.s+half;
        }
        if(hi>lo)for(const k of [-1,1]){
          // 挡墙下沿也接到站台板，体型最小的金丝熊不会从两者的接缝钻进轨道。
          if(grade)railContact(segment(track(lo-.018,k*2.84,-.01),track(hi+.018,k*2.84,-.01),.17,.37,'#99a2a2'));
          const fence=segment(track(lo-.018,k*2.94,.62),track(hi+.018,k*2.94,.62),.14,1.3,'#657d81');
          segment(track(lo-.018,k*2.94,1.31),track(hi+.018,k*2.94,1.31),.14,.075,'#d6d7c3');
          if(grade)railContact(fence);
          const A=track(lo,k*2.82,-.28),B=track(hi,k*2.82,-.28);
          if(Math.max(A.y,B.y)>.1){
            const wall=segment(pt(A.x,A.y/2,A.z),pt(B.x,B.y/2,B.z),.27,Math.max(A.y,B.y)+.25,'#859495');
            if(grade)railContact(wall);
          }
        }
      }
      if(rail.underground || a<rail.portal){
        const st=rail.stations.find(s=>Math.abs(s.s-(a+b)/2)<20.5);
        const wide=!!st,w=wide?8.64:3.62+extra;
        // The market stair descends through the old southern tunnel cap.
        // Behind the B3 end wall only the B4 train envelope needs a roof.
        const market=st?.id==='central-b',southEnd=market&&b+.055>st.s+14;
        const h=market?(southEnd?4.54:8.91):wide?10.4:4.49;
        // 地下梯井穿过隧道侧墙和顶板。按整段（含搭接）投影，不能只在
        // 站厅门中心挖一格，否则转角、第二跑与休息平台仍会被上层封住。
        const link=wide && StationEntry.layout(city,st),origin=st?.s??0,u=a-.055-origin,vEnd=b+.055-origin;
        const roof=wide?Math.min(w+.23,link.edge(u,vEnd)):w+.23;
        const side=st?.side||1;
        const wall=(o,y,width,high,c,glow=false)=>{
          const point=s=>v(s,o+(wide||!o?0:Math.sign(o)*(flare(s)-extra)),y);
          return segment(point(a-.055),point(b+.055),width+(extra&&!wide&&!o?.48:0),high,c,glow);
        };
        wall(0,-.89,w*2+.4,.26,'#444e5a');
        wall(side*(roof-w-.23)/2,h,roof+w+.23,.33,'#46515c');
        for(const k of [-1,1]){
          const opening=wide && side===k && link.cut(u,vEnd);
          if(k===-1 && cutDrain){
            // 只在道床边切掉约一米的墙脚和线槽，隧道其余部分完整保留。
            const top=h+.065;
            wall(-w,(top+.85)/2,.31,top-.85,'#817f7d');
            besideDrain(-w,-.385,.31,2.47,'#817f7d');
            besideDrain(-3.28,.45,.26,.43,'#374756');
            wall(-(w-.19),1.44,.078,.22,rail.color,true);
            wall(-3.13,3.92,.89,.27,'#52656e');
            if(i%5===0)wall(-3.3,3.38,.115,.185,'#f6e5c1',true);
            continue;
          }
          const inset=side===k && roof<w+.23;
          if(opening || inset){
            wall(k*w,2.05,.31,6.16,'#c3b7a3');
            // 站台层保持封闭，站厅层的墙退到梯井一侧，过梁不横穿梯段。
            if(!opening)wall(k*(roof-.16),(5.11+h)/2,.31,h-5.11,'#c3b7a3');
            else if(!inset)wall(k*w,(8.355+h)/2,.31,h-8.355,'#798995');
          }else wall(k*w,h*.5-.42,.31,h+.97,wide?'#c3b7a3':'#817f7d');
          if(!opening)wall(k*(w-.19),1.44,.078,.22,rail.color,true);
          if(wide){
            if(!opening)wall(k*(w-.19),3.34,.115,.16,'#ded4be');
            if(i%3===0)wall(k*2.59,4.79,.19,.08,'#ffefc0',true);
          }else{
            wall(k*(3.13+extra),3.92,.89,.27,'#52656e');
            wall(k*(3.28+extra),.45,.26,.43,'#374756');
            if(i%5===0)wall(k*(3.3+extra),3.38,.115,.185,'#f6e5c1',true);
          }
        }
        if(i>0 && wide!==onPlatform(a-(b-a)/2)){
          const prev=rail.stations.find(q=>Math.abs(q.s-(a-(b-a)/2))<20.5);
          if(prev?.id!=='central-b'){
            const top=market?8.91:10.44;
            segment(v(a,-8.7,(4.46+top)/2),v(a,8.7,(4.46+top)/2),.31,top-4.46,'#657683');
          }
          for(const k of [-1,1])segment(v(a,k*(3.6+flare(a)),1.83),v(a,k*8.7,1.83),.31,5.6,'#7c9498');
        }
      }
    }
    // 渡线与折返列车使用同一缓和曲线。望潮街两端分别设置一组道岔。
    for(const dir of [1,-1]){
      const st=rail.stations[dir===1?0:rail.stations.length-1];
      const cross=(t,o)=>v(st.s+dir*(17+22*t),dir*1.36*(2*t*t*(3-2*t)-1)+o,.052);
      for(const o of [-.6,.6])for(let i=0;i<28;i++){
        const t=(i+.5)/28;
        BAYTRACK.record(rail,t<.5?-dir:dir,st.s+dir*(17+22*t),segment(cross(i/28,o),cross((i+1)/28,o),.089,.16,'#d1cdc3'));
      }
    }
    if(rail.drawEnd===rail.length){
      const p=at(L);
      segment(v(L,-3.86,1.38),v(L,3.86,1.38),.45,6.1,'#637584');
    }
    // 尽头线止冲挡。望潮街红、绿共用轨道，中间不放车挡。
    for(const s of (rail.drawEnd===rail.length?[1.35,L-1.35]:[1.35])){
      for(const side of [-1,1]){
        const o=side*1.36;
        for(const k of [-1,1])segment(v(s-.56,o+k*.56,.12),v(s+.56,o+k*.56,.12),.22,.37,'#8f452d');
        segment(v(s,o-.89,.56),v(s,o+.89,.56),.25,.39,'#e76c3c');
        for(const k of [-1,1])segment(v(s,o+k*.27,.56),v(s,o+k*.66,.56),.27,.42,'#fff6ce',true);
        post(v(s,o,0),at(s).y+.76,at(s).y+1.06,.18,'#f85741',true);
      }
    }
    if(rail.stations[0].atGrade){
      railContact(segment(v(.12,-7.76,1.97),v(.12,7.76,1.97),.32,4.2,'#839597'));
      segment(v(.12,-7.77,4.11),v(.12,7.77,4.11),.5,.24,rail.color);
    }
    if(rail.underground || rail.portal){
      segment(v(0,-3.78,1.84),v(0,3.78,1.84),.36,5.5,'#536674');
    }
    if(rail.portal && !rail.underground){
      // 西关明挖段：隧道口、挡土墙、栏杆与地形孔洞对齐。
      const r=city.railCut;
      const x=(r.x0+r.x1)*.5,len=r.x1-r.x0;
      for(const z of [r.z0,r.z1]){
        box(x,-2.87,z,len,.01,.46,'#7d878a');
        box(x,-2.59,z,len,5.42,.38,'#83949a');
        box(x,.58,z,len,.1,.12,'#677782');
        box(x,1.08,z,len,.11,.15,'#a8b2b4');
        for(let j=r.x0;j<=r.x1;j+=2)box(j,.58,z,.09,1.08,.09,'#60707c');
      }
      const middle=(r.z0+r.z1)*.5,span=r.z1-r.z0;
      box(x,-5.31,middle,len,.24,span+.24,'#485761');
      box(r.x1,-2.42,middle,.36,5.34,span+.31,'#819198');
      box(r.x0,.53,middle,.57,1.08,span+.32,'#85959f');
      for(let j=r.x0+4;j<r.x1;j+=8){
        const p=rail.at(rail.portal+j-r.x0);
        post(p,-5.31,p.y-.68,1.11,'#637e89');
      }
    }
    for(let s=3;s<L;s+=18.5){
      if(onPlatform(s) || s<(rail.portal||0))continue;
      const side=Math.floor(s/18.5)%2?1:-1;
      const p=track(s,side*2.74,0);
      const aerial=!rail.underground && !rail.byGroundStation(s) && p.y>=2.2;
      const m1=post(p,p.y,p.y+3.83,.122,'#465861');
      const m2=segment(track(s,2.79*side,3.75),track(s,-1.83*side,3.75),.121,.128,'#58646c');
      if(aerial){
        BAYTRACK.recordStructure(rail,'mast',side,s,m1);
        BAYTRACK.recordStructure(rail,'mast',side,s,m2);
      }
      for(const e of [-1,1]){
        const drop=segment(track(s,1.36*e,3.72),track(s,1.36*e,3.19),.055,.06,'#4a595d',false,true);
        if(aerial)BAYTRACK.recordStructure(rail,'mast',side,s,drop);
      }
    }
    for(const support of rail.piers){
      const p=at(support.s,support.offset);
      const stop=rail.stations.find(st=>Math.abs(st.s-support.s)<20.5);
      const destructible=!rail.underground && !stop && p.y>=2.65;
      const stationPier=!rail.underground && stop && !stop.atGrade && !stop.underground &&
        stop.hubId!=='marina' && stop.id!==(typeof TIDE_SITE!=='undefined'&&TIDE_SITE.terminal?.station) && p.y>=2.65;
      const drawPier=()=>{
        post(p,support.marine?-1.65:-.25,p.y-1.4,1.15,'#8898a1');
        if(support.marine)post(p,-1.06,.28,2.14,'#546876');
        else post(p,0,.7,1.6,'#546876');
        segment(track(support.s,-2.85,-1.39),track(support.s,2.85,-1.39),1.27,.55,'#819199');
      };
      if(destructible){
        CITYPARTS.group('viaductPier',o=>{
          drawPier();
          o.railLine=rail.id;o.railS=support.s;
          o.beforeBreak=()=>BAYTRACK.collapsePier(rail,support,o);
        },'bay','street');
      }else if(stationPier){
        const physId=stop.shared?stop.hubId:stop.id;
        CITYPARTS.group('stationPier',o=>{
          drawPier();
          o.railLine=rail.id;o.railS=support.s;o.stationId=physId;
          o.beforeBreak=()=>BAYRAIL.onStationBearingBroken(physId,o,p,support);
          BAYRAIL.registerStationPier(physId,o,support);
        },'station','street');
      }else drawPier();
    }
  }

  function accessSigns(h){
    const dep=h.id==='fy-dep-in',citybound=h.id==='fy-dep-out';
    const info=(dep||citybound)?{exit:dep,number:'06',street:'白帆机场 T1'}:h.access;
    const seq=h.points;
    if(!info||!seq||seq.length<2)return;
    // 门架避开还未完全分离的车道，并往前寻找有竖向净空的断面。
    const target=info.exit?Math.min(18,h.length*.29):Math.min(6.1,h.length*.46);
    let placed=-1;
    for(let i=1;i<seq.length;i++){
      const p=seq[i],q=seq[i-1];
      if(p.s<target||p.s>h.length-2)continue;
      const d=p.s-q.s;
      if(d<.01||window.CR3?.overheadBlocked?.(p.x,p.z,p.y,4.09,p.w*.5))continue;
      const dx=(p.x-q.x)/d,dz=(p.z-q.z)/d,edge=p.w*.5-.18;
      const v=(o,y)=>pt(p.x-dz*o,p.y+y,p.z+dx*o);
      if(h.airport&&p.y<.6&&[-edge,edge].some(o=>{
        const a=v(o,0);return window.CR3?.carriageAt?.(a.x,a.z);
      }))continue;
      if(typeof CITYDECK!=='undefined'&&[-edge,0,edge].some(o=>{
        const a=v(o,0);return CITYDECK.inMerge(h,a.x,a.y,a.z);
      }))continue;
      const title=dep?'T1   出发   2F':h.id==='fy-arr-in'?'T1   到达   1F':
        citybound?'↑  白帆大桥':h.id==='fy-arr-out'?'↑  双岛大桥':info.exit?h.name:'↑  高速入口';
      const sub=dep?'06   /   DEPARTURES':h.id==='fy-arr-in'?'06   /   ARRIVALS':
        citybound?'白帆岛   /   市区':h.id==='fy-arr-out'?'环湾高速   /   清岬岛':
        info.exit?'出口  '+info.number+'    '+info.street:info.street+'    环湾高速';
      CITYPARTS.group('sign',()=>{
        for(const k of [-1,1])post(v(k*edge,0),p.y,p.y+3.97,.113,'#688694');
        segment(v(-edge-.06,3.97),v(edge+.06,3.97),.14,.14,'#81979c');
        panel(title,sub,v(0,3.54),dx,dz,edge*2,1.05,dep?'#175889':'#116453');
      });
      placed=p.s;break;
    }
    if(placed<0)return;
    for(const j of [0,4,8]){
      const a=seq.findIndex(e=>e.s>=placed+j);
      if(a<=0)continue;
      const b=seq[a],c=seq[a-1],l=b.s-c.s;
      if(l<.001)continue;
      const x=(b.x-c.x)/l,z=(b.z-c.z)/l;
      for(const k of [-1,1])
        segment(pt(c.x-k*z*.44,c.y+.036,c.z+k*x*.44),pt(b.x,b.y+.036,b.z),.116,.028,'#e4e0c9');
    }
  }

  function build(sc,c){
    if(!c || !c.railway) return null;
    if(root)return root;
    city=c;
    root=new THREE.Group();root.name='bay-city';
    cube=new THREE.BoxGeometry(1,1,1);
    body=new THREE.MeshLambertMaterial({color:0x7a8291});
    window.SURFACE3?.apply(body,'plaster');
    luminous=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
    stats.parts=0;stats.shoreTriangles=0;stats.shoreJoins=0;
    for(const land of city.landforms){
      if(land.id==='cat-island')continue; // 自然沙滩不铺城市海堤、灯柱和长椅。
      // 老城扩展区保留原坐标。外圈两端与拉长后的主岛之间补直岸，不能斜切入海。
      const outline=land===city.landforms[0]&&city.fringe?.edge&&city.site
        ?city.fringe.edge.concat(land.points.slice(1)):land.outline||land.points;
      seawall(outline,false,land.id);
    }
    for(const lake of city.lagoons)seawall(lake.points,true);
    waterfrontPaths();
    spanning=true;
    seaBridges.length=0;
    for(const b of city.bridges)crossing(b);
    spanning=false;
    for(const b of city.beacons)CITYPARTS.group('beacon',()=>beacon(b));

    city.fringe.lots.forEach(tenement);
    city.infill.forEach(tenement);
    // 住宅单独紧排到一张图集，单面朝街，背面从室内不可见。
    finishSheet();
    for(const a of addressPlates)panel(a.text,'',a.p,a.dx,a.dz,1.04,.29,'#184947','#fff7de',a.shell);
    finishSheet();
    addressPlates.length=0;
    highwaySign=true;
    city.highways.forEach(accessSigns);
    highwaySign=false;
    railStructure=true;
    city.railways.forEach(railbed);
    flush();
    const outer=body;
    body=stationMaterial();
    BAYRAIL.build({city,root,cube,body,luminous,pt,box,segment,post,panel,solid,color,railContact,captureStation,
      carFinish:stationMaterial(true)});
    flush();finishSheet();
    railStructure=false;body=outer;
    Object.assign(stats,{bridges:c.bridges.length,stations:c.stations.length,lines:c.railways.length,
      trains:BAYRAIL.trains().length,railLength:c.stats().railLength,streetHouses:c.infill.length+c.fringe.lots.length,chunks:chunks.length});
    update(0,{player:{x:22,z:16}});
    return root;
  }
  let sweeping=false;
  function update(dt,state){
    if(!root)return;
    if(globalThis.DAY3)luminous.color.setScalar(.37+.72*DAY3.view.lamps);
    sweeping=!!state.wave;
    const p=state.player;
    // 高位镜头能越过几排街屋。此时用完整的相机视锥，窗、檐和主体一起保留。
    for(const b of chunks)b.mesh.visible=b.inRange=sweeping||(p.x-b.x)**2+(p.z-b.z)**2<b.range*b.range;
  }
  function cull(view){
    // 这些静态实例只接收阴影。列车和其他运动部件由各自的模型更新。
    for(const b of chunks)b.mesh.visible=b.inRange && view.intersectsBox(sweeping&&b.sweepBounds?b.sweepBounds:b.bounds);
  }
  function breakBridgePart(o,fromRat){
    const rec=o?.bridgeRec;
    if(!rec || rec.collapsed)return false;
    const brokenCables=rec.cables.filter(c=>c.broken).length;
    const trigger=o.type==='bridgeTower' || brokenCables>=4;
    if(!trigger){
      if(fromRat && typeof CITY_NEWS!=='undefined' && CITY_NEWS.breaking){
        CITY_NEWS.breaking(rec.name+'承重拉索断裂（'+brokenCables+' / 4）',
          '跨海大桥悬索结构告警，主跨面临坍塌风险',{topic:'broken',where:rec.name});
      }
      return false;
    }
    rec.collapsed=true;
    const b=rec.bridge,sCenter=o.bridgeS??b.L*.5;
    // 连带扯断该跨附近剩余拉索
    for(const c of rec.cables){
      if(!c.broken && Math.abs((c.bridgeS??sCenter)-sCenter)<24)CITYPARTS.remove(c);
    }
    const cuts=[Math.max(12,Math.min(b.L-12,sCenter-6)),Math.max(12,Math.min(b.L-12,sCenter+6))];
    const halfW=Math.max(5.5,(b.width||11)*.52);
    for(const sc of cuts){
      const px=b.x0+b.dx*sc,pz=b.z0+b.dz*sc;
      const uy=b.roadY(sc),ly=b.height(sc);
      if(typeof RoadDamage!=='undefined' && RoadDamage.severDeck){
        RoadDamage.severDeck({x:px,y:uy,z:pz,dx:b.dx,dz:b.dz,half:halfW,r:5.2,fromRat,seaBridge:b,upperSea:true,bridgeAlong:sc});
        if(Math.abs(uy-ly)>1.8)RoadDamage.severDeck({x:px,y:ly,z:pz,dx:b.dx,dz:b.dz,half:halfW,r:5.0,fromRat,seaBridge:b,upperSea:false,bridgeAlong:sc});
      }
      WRECK3.plume({x:px,z:pz,base:0,y:.3,scope:'street'},'water',3.4,3.8);
      WRECK3.plume({x:px,z:pz,base:uy,y:uy+.5,scope:'street'},'dust',2.8,3.2);
      WRECK3.scatter({x:px,z:pz,base:uy,y:uy+.6,scope:'street'},'metal',22,2.2);
    }
    // 若桥面带跨海铁路，一并切断对应铁路跨
    if(b.railLine && typeof BAYTRACK!=='undefined' && BAYTRACK.collapseSpan){
      const line=city.railways.find(l=>l.id===b.railLine);
      if(line){
        const railS=b.railStart+b.railDir*sCenter;
        BAYTRACK.collapseSpan(line,railS,fromRat);
      }
    }
    const cx=b.x0+b.dx*sCenter,cz=b.z0+b.dz*sCenter,cy=b.roadY(sCenter);
    CITYDAMAGE.record('bridgeCollapse',{x:cx,z:cz,base:cy,y:cy+.5,scope:'street'},true,fromRat);
    if(typeof sfx!=='undefined' && sfx.carExplode)sfx.carExplode();
    G.shake=Math.max(G.shake,1.55);G.shakeT=.5;
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(1.45,.42);
    if(typeof CITY_NEWS!=='undefined' && CITY_NEWS.breaking){
      CITY_NEWS.breaking(rec.name+'断索塌塔，主跨坍塌坠海！',
        '跨海通道全面中断，海面掀起巨浪',{topic:'broken',where:rec.name});
    }
    return true;
  }
  function resetBridges(){
    for(const rec of seaBridges)rec.collapsed=false;
  }
  return {build,update,cull,setIndoor,ruin,setReplaced,moveShell,shellFor:id=>shells.get(id),facadeMaterials:()=>[body,luminous].filter(Boolean),
    hitFacade,occludersNear,seaBridges:()=>seaBridges,breakBridgePart,resetBridges,stats:()=>({...stats}),trains:()=>BAYRAIL.trains()};
})();
