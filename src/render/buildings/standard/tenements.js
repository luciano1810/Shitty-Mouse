// Normalised infill between two floor slabs. Each frame is a real ring
// with an open centre, back returns, drip sill, reveal and separated sash.
// One template serves every street house, including the other three faces.
function streetBayPanels(){
  const wall=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true);
  const glass=SURFACE3.apply(new THREE.MeshBasicMaterial({map:facadeWindows().makeWindowAtlas().tex}),'glass');
  glass.userData.roomPanels=true;
  const pane={name:'street-pane',geometry:new THREE.PlaneGeometry(1,1),material:glass};
  const templates=[false,true].map(shop=>{
    const width=shop?.836:.672,low=shop?.135:.277,high=shop?.783:.787;
    const mid=(high+low)*.5-.5,h=high-low;
    const levels=[161,46,0].map((pixels,lod)=>{
      const parts=[];
      const panel=(x,y,z,w,t,d,c=0xffffff,kind='plaster')=>{
        RIG.addPart(parts,new THREE.BoxGeometry(w,t,d),c,x,y,z);
        parts.at(-1).finish=SURFACE3.codes[kind];
      };
      const stone=0xfff4e0,iron=0x445767,rim=0xeee7da;
      if(lod===2){
        // Distant frame keeps the aperture, without the small metal hardware.
        const p=[],idx=[];
        for(const [x,y] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5],
            [-width/2,low-.5],[width/2,low-.5],[width/2,high-.5],[-width/2,high-.5]])p.push(x,y,.5);
        for(let j=0;j<4;j++){const k=(j+1)%4;idx.push(j,k,k+4,j,k+4,j+4);}
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
        RIG.addPart(parts,g,stone,0,0,0);parts[0].finish=SURFACE3.codes.plaster;
      }else{
        panel(0,(low-1)/2,0,1,low,1);
        panel(0,high/2,0,1,1-high,1);
        for(const s of [-1,1])panel(s*(1+width)/4,mid,0,(1-width)/2,h,1);
        panel(0,low-.519,.218,width+.063,.038,1.56,stone,'stone');
        panel(0,mid,.274,.017,h,.42,iron,'metal');
        if(!lod){
          for(const s of [-1,1]){
            panel(s*(width-.023)*.5,mid,.264,.023,h,.468,iron,'metal');
            panel(0,mid+s*(h-.019)*.5,.264,width,.019,.468,iron,'metal');
          }
          panel(0,mid+.224*h,.319,width,.013,.357,rim,'metal');
          panel(0,low-.54,.953,width+.077,.011,.134,iron,'metal');
          panel(0,.481,.551,1,.029,.193,stone,'stone');
          // 扣座固定在中梃，不把孤立的拉手插进玻璃后方的内衬。
          panel(-.006,mid-.051,.506,.012,.045,.067,iron,'metal');
          panel(-.016,mid-.033,.563,.028,.009,.073,0xb78643,'metal');
          panel(-.026,mid-.057,.605,.009,.055,.053,0xd1a860,'metal');
        }
      }
      const geometry=RIG.bake(parts);
      geometry.computeBoundingSphere();
      return {geometry,pixels};
    });
    const geometry=levels[0].geometry;geometry.lods=levels;
    return {geometry,name:shop?'shop-frame':'street-frame',material:wall,padding:.18,width,mid,h};
  });
  return {pane,templates};
}
// 从街屋现有窗片实例取开间。进屋、重建与破坏都读取原矩阵，不能用切换楼层后
// 隐藏外壳的零矩阵，也不能按室内米格再猜一次窗位。
function streetWindowRows(building,plan,shell){
  if(!shell||plan.program==='roof')return;
  const {x0,y0,w,h,level}=plan;
  const storey=building.height/building.floorCount,base=level*storey;
  const rows=[[1,0],[-1,0],[0,1],[0,-1]].map(([nx,nz])=>({
    edge:{nx,nz,mx:x0+(nx+1)*w*.5,mz:y0+(nz+1)*h*.5,len:nx?h:w},base,level,panes:[]
  }));
  for(const {mesh,m} of shell){
    if(!mesh?.name.startsWith('bay:street-pane:')||m[13]<base||m[13]>=base+storey)continue;
    const nx=Math.sign(m[8]),nz=Math.sign(m[10]);
    const row=rows.find(({edge})=>edge.nx===nx&&edge.nz===nz);
    if(!row)continue;
    const pattern=CityMath.hashStr(building.id+':'+level+':'+m[12]+':'+m[14])>>>0;
    row.panes.push({cx:m[12],cz:m[14],cy:m[13],w:Math.hypot(m[0],m[2]),h:m[5],
      nx,nz,pattern,office:plan.program!=='apartment'&&plan.program!=='hotel'});
  }
  return rows;
}
function streetTenements(city,kit,shells,roads,fixtures){
  const {pane,templates}=streetBayPanels();
  const {pt,box,segment,solid,panel,finishSheet,mode}=kit;
  const addressPlates=[];
  const paint=['#cfb695','#bfa28b','#caa78d','#9eadac','#abc2b8','#c7b893','#d4c7af','#b29e90'];
  const marketCovers=[];
  const streetShop=b=>b?.district==='commercial' ? b.infill||b.marketShop : b?.fringe&&b.marketShop;
  // u 沿店面，v 从地块线向街道。挑檐按开间收放，转角两面的檐口不能互穿。
  function marketFront(b,x,z,ns,sign,w,d,door,face,lit,bay,fill){
    const front=d*.5+.05, half=w*.5+.05, limit=Math.min(2.7,b.path??2);
    const at=(u,v,y=0)=>ns?pt(x+u,y,z+sign*(front+v)):pt(x+sign*(front+v),y,z+u);
    const reach=half+front+4;
    const nearby=marketCovers.filter(q=>Math.abs(x-q.x)<reach+q.rx && Math.abs(z-q.z)<reach+q.rz);
    const stations=city.stations.filter(s=>s.shaft && Math.hypot(x-s.shaft.x,z-s.shaft.z)<reach+11);
    function blocked(u,v){
      const p=at(u,v,0), X=p.x,Z=p.z;
      const tile=X<0||Z<0?city.fringe.cell(X,Z):city._ground[Math.floor(Z)]?.[Math.floor(X)];
      if(roads.carriageAt(X,Z) || tile==='=' ||
         city.buildingAt(X,Z) || city.fillAt(X,Z) || city.stationApproachAt(X,Z) ||
         city.railBedAt(X,Z) || roads.overheadBlocked(X,Z,2.18,.94,.32) ||
         fixtures.roomFor(X,Z,.32)===false)return true;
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
      if(span<.45){
        if(span>0)fill(start+side*span*.5,span);
        continue;
      }
      const count=Math.max(1,Math.round(span/3.05)),step=span/count;
      for(let j=0;j<count;j++){
        const a=start+side*j*step, end=a+side*step;
        const c=end+(j===count-1?side*(side<0?left:right):0);
        cover(Math.min(a,c),Math.max(a,c));
        // 侧窗、横楣与卷闸导轨全部贴墙，三米入口保留到原有门洞。
        const u=(a+end)/2, pane=step-.24;
        bay(u,0,step,1,false,lit,true);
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
  }
  function tenement(b,i){
    if(b.production==='special')return;
    const shell=mode.shell=[];
    shells.register(b.id,shell);
    BreachTrim.shell(b,true,shell);
    const h=b.height, x=(b.x0+b.x1+1)/2,z=(b.y0+b.y1+1)/2;
    mode.house={x,z};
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
    // Do not fill the cabin behind the glass. Keep the existing camera
    // collision proxy above the entrance and all door/roof interaction data.
    const storey=h/b.floorCount;
    for(let floor=0;floor<b.floorCount;floor++){
      const base=floor*storey;
      face(0,0,base+storey-.087,w,d,.174,'#978979');
      for(const s of [-1,1]){
        face(0,s*(d/2-.18),base+storey-.256,w-.16,.233,.164,'#7b746d',false,true);
        face(s*(w/2-.18),0,base+storey-.256,.233,d-.596,.164,'#7b746d',false,true);
      }
      for(const s of [-1,1])for(const t of [-1,1])
        face(s*(w/2-.139),t*(d/2-.139),base+storey*.5,.128,.128,storey,'#887b70',false,true);
    }
    const fill=(u,span)=>face(u,d/2-.09,(storey-.174)/2,span,.18,storey-.174,wall);
    function bay(u,j,pitch,side,cross,bright,shop=false){
      if(pitch<=.01)return;
      const shape=templates[shop||glass?1:0];
      const v=side*((cross?w:d)/2-.09),a=cross?v:u,c=cross?u:v;
      const X=ns?x+a:x+c*sign,Z=ns?z+c*sign:z+a;
      const nx=cross?(ns?side:0):(ns?0:sign*side);
      const nz=cross?(ns?0:side):(ns?sign*side:0);
      const span=storey-.174,base=j*storey;
      function instance(t,y,l,depth,height,color,template){
        const p=X+nx*t,q=Z+nz*t;
        segment(pt(p-nz*l/2,y,q+nx*l/2),pt(p+nz*l/2,y,q-nx*l/2),
          depth,height,color,false,false,template);
      }
      instance(0,base+span*.5,pitch,.18,span,wall,shape);
      // 不让整格开间与八格图集周期重合。朝向和楼层参与分配。
      const hash=CityMath.hashStr(b.id+':'+j+':'+nx+':'+nz+':'+u);
      const cell=(shop?56:glass?(bright?40:16):bright?(hash&8?32:8):0)+(glass&&!shop&&!bright?hash&6:hash&7);
      const tint=new THREE.Color().setRGB(bright?1:.612,bright?.919:.692,(cell+.5)/64);
      instance(.023,base+span*(.5+shape.mid),pitch*shape.width,.01,span*shape.h,tint,pane);
    }
    face(door,d*.5-.09,2.44+(storey-.174-2.44)/2,2*jamb,.18,storey-.174-2.44,wall);
    for(const s of [-1,1])face(door+s*.884,d*.5-.493,1.22,.049,.986,2.44,wall);
    face(door,d*.5-.966,1.21,1.76,.04,2.42,'#192d34');
    face(door,d*.5-.50,.035,1.74,1.01,.07,'#867862');
    const {px,pz,nx,nz}=BuildingDoors.mounting(b);
    const entry=EntryPanels.model(b);
    function mount(source,u,y,v,detail){
      const X=px+nz*u+nx*v,Z=pz-nx*u+nz*v;
      segment(pt(X-nz*.5,y,Z+nx*.5),pt(X+nz*.5,y,Z-nx*.5),1,1,0xffffff,false,detail,source);
    }
    mount(entry,0,0,0,false);
    for(const {source,matrix} of entry.markings){
      const e=matrix.elements;
      mount(source,e[12],e[13],e[14],true);
    }
    const wings=[[-w/2,door-jamb],[door+jamb,w/2]];
    for(const [a,b] of wings){
      const u=(a+b)/2;
      if(b>a)face(u,d*.5,.193,b-a,.12,.298,'#4d5559');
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
    }
    RoofFixtures.house(b,red,dock,ns,sign,w,d,(x,y,z,l,h,t,c)=>box(x,y,z,l,h,t,c,false,true));
    for(const side of [-1,1]){
      const v=side*(d*.5+.075);
      for(let j=0;j<b.floorCount;j++){
        const lit=((i*13+j*5+(side+1)*2)%11)<4;
        if(j===0 && side===1) {
          if(b.address){
            const y=streetShop(b)?2.69:2.86;
            const p=ns?pt(x+door,y,z+sign*(v+.1)):pt(x+sign*(v+.1),y,z+door);
            addressPlates.push({text:b.address,p,dx:ns?0:sign,dz:ns?sign:0,shell});
          }
          if(streetShop(b)){
            for(const s of [-1,1])fill(door+s*(jamb+1.55)/2,1.55-jamb);
            marketFront(b,x,z,ns,sign,w,d,door,face,lit,bay,fill);
            continue;
          }
          const stripe=dock?'#d9aa50':glass?['#e8af6a','#39afaa','#c8504e','#b19ad6'][i%4]:
            ['#cb674d','#488e83','#dfb673','#d47d5f'][i%4];
          for(const [a,c] of wings){
            if(c-a<.58){if(c>a)fill((a+c)*.5,c-a);continue;}
            const count=Math.max(1,Math.round((c-a)/2.7)),pitch=(c-a)/count;
            for(let k=0;k<count;k++)bay(a+(k+.5)*pitch,0,pitch,1,false,lit,true);
          }
          face(0,v,2.76,w*.99,.8,.21,stripe);
          face(0,v+.38,2.63,w*.99,.10,.115,stripe,glass,true);
        }else{
          const panes=Math.max(2,Math.round(w/(glass?2.61:2.92))),spacing=w/panes;
          for(let k=0;k<panes;k++){
            const bright=(lit&&(i+j+k)%4!==0)||(i*7+j+3*k)%13===1;
            bay((k-(panes-1)/2)*spacing,j,spacing,side,false,bright);
          }
        }
      }
    }
    for(const k of [-1,1])for(let j=0;j<b.floorCount;j++){
      const extent=d-.36;
      if(!j){
        face(k*(w/2-.09),0,(storey-.174)/2,.18,extent,storey-.174,wall);
        continue;
      }
      const n=Math.max(1,Math.round(extent/3.16)),width=extent/n;
      for(let r=0;r<n;r++)bay((r-(n-1)*.5)*width,j,width,k,true,(i+j*7+k+r)%5===1);
    }
    mode.shell=mode.house=null;
  }
  city.fringe.lots.forEach(tenement);
  city.infill.forEach(tenement);
  // 住宅单独紧排到一张图集，单面朝街，背面从室内不可见。
  finishSheet();
  for(const a of addressPlates)panel(a.text,'',a.p,a.dx,a.dz,1.04,.29,'#184947','#fff7de',a.shell);
  finishSheet();
}
