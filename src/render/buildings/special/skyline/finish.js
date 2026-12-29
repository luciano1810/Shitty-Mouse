// 楼层的固定饰面沿实际墙线放样。核心筒正面朝局部 +Z，保留电梯门与楼梯两跑的净宽。
function skylineFinishes(k,p,fixtures){
  const {design,skyline,site}=p,{box,beam,halo,drum,oval,rect,slab}=k;
  const [accent,wood,fabric]=design.theme,h=p.ceilY-p.floorY;
  const bronze=0xc39c64,rail=0x283e44,light=0xffecbf;
  const hotel=['gate','bay','moon'].includes(skyline),bridge=design.parts.some(o=>o.name==='bridge');
  const luminous=hotel?0xffe2ae:0xfff6df;
  const plaques=[],offices=[];
  for(const {head} of design.parts){
    // Each reveal is inside the coping. Small gaps at the corners keep the mullions visible.
    const inner=k.grow(head,-.19);
    for(let i=0;i<inner.length;i++){
      const [x,z]=inner[i],[a,b]=inner[(i+1)%inner.length];
      if(Math.hypot(x-a,z-b)<.05)continue;
      beam(hotel?wood:rail,[x,h-.046,z],[a,h-.046,b],.109,.083,hotel?'wood':'metal');
      beam(hotel?light:0xc2cfd2,[x,h-.092,z],[a,h-.092,b],.022,.034,hotel?'light':'metal');
    }
  }
  // Room-side ceiling trays, ventilation slots and staggered downlights.
  for(const [index,m] of design.items.entries()){
    const {x,z,c,s,w,d}=m;
    if(m.type==='studio'||m.type==='lab'){
      offices.push(m);
      skylineOffice(k,p,m,index);
    }
    if(m.type==='chart'||m.type==='model'||m.type==='counter'){
      // Slim suspended task lighting follows the actual angle of the model or reception counter.
      const path=rect(w*.816,d*.703,.175).map(([u,v])=>[x+u*c-v*s,z+u*s+v*c]);
      for(const j of [0,1,4,5]){
        const [X,Z]=path[j];
        drum(rail,X,h-.327,Z,.014,.33,.014,'metal',8);
      }
      halo(accent,path,h-.326,.124,.107);
      halo(bronze,path,h-.364,.129,.019);
      halo(luminous,k.grow(path,-.028),h-.387,.077,.022,'light');
    }
    if(skyline==='bay'&&design.story&&m.type==='dine'){
      const ring=oval(1.35,1.35,32,x,z);
      halo(bronze,ring,h-.241,.063,.067);
      for(let j=0;j<16;j++){
        const [u,v]=ring[2*j];
        if(j%4===0)drum(bronze,u,h-.266,v,.013,.268,.013,'metal',8);
        const drop=.117+.098*(j%2);
        drum(j%2?light:luminous,u,h-.246-drop,v,.037,drop,.044,'light',8);
        drum(bronze,u,h-.253-drop,v,.039,.017,.039,'metal',8);
      }
    }
    if(m.type!=='suite'&&!m.enclosed&&m.type!=='core')continue;
    function block(col,u,v,y,W,D,H,mat='stone'){
      const [X,Z]=[x+u*c-v*s,z+u*s+v*c];
      box(col,X,y,Z,c?Math.abs(c)*W+Math.abs(s)*D:D,H,Math.abs(s)*W+Math.abs(c)*D,mat);
    }
    if(m.type==='core'){
      const y=h-.12;
      // 外沿与铜条齐平，内沿留在厅门外，避免随轿厢升降时横穿镜头。
      block(rail,0,1.101,y,4.975,.096,.22,'metal');
      block(bronze,0,1.159,y-.066,4.97,.02,.027,'metal');
      block(luminous,-1.52,1.153,y-.016,1.52,.033,.028,'light');
      // The flight wall ends at u=1.66. Neither the lintel nor the directory crosses the landing.
      block(wood,.547,1.065,h*.5,2.148,.036,h-.12,'wood');
      for(let j=0;j<16;j++){
        const a=-.468+j*.134;
        block(j%3===1?0x855e41:wood,a,1.101,h*.5,.089,.051,h-.27,'wood');
        block(0x473c32,a+.048,1.093,h*.5,.014,.022,h-.27);
      }
      for(const q of [-1,1]){
        block(rail,.55+q*1.077,1.098,h*.5,.052,.071,h-.15,'metal');
        block(bronze,.55+q*1.074,1.139,h*.5,.023,.015,h-.15,'metal');
      }
      block(rail,.55,1.105,.095,2.146,.066,.166,'metal');
      block(bronze,.55,1.149,.187,2.146,.027,.025,'metal');
      block(accent,.53,1.14,1.53,1.47,.048,.864,'metal');
      block(bronze,.53,1.169,1.53,1.406,.018,.804,'metal');
      plaques.push({m,u:.53,v:1.182,y:1.53,w:1.38,h:.778,title:site.name,
        sub:skyline==='gate'?(z<0?'北翼':'南翼'):design.name,level:'F'+(p.level+1)});
      continue;
    }
    // The closed edge of each room gets the fan-coil grille. An inset head over each door
    // keeps the destination readable looking down a corridor, including both hotel wings.
    const span=Math.min(1.37,w-.52);
    block(0xadafa7,0,-d*.5+.409,h-.029,span,.255,.046,'metal');
    for(let a=-2;a<=2;a++)block(0x465554,0,-d*.5+.409+a*.041,h-.056,span-.079,.019,.017,'metal');
    for(const q of [-1,1]){
      block(0xbab9af,q*(w/2-.19),0,h-.038,.079,d-.27,.075);
      block(0xa6a69e,0,q*(d/2-.157),h-.029,w-.22,.068,.057);
    }
    if(m.type==='suite'){
      block(wood,0,-d/2+.141,h-.069,w-.265,.151,.134,'wood');
      block(light,0,-d/2+.21,h-.138,w-.346,.032,.028,'light');
      for(const q of [-1,1]){
        block(wood,q*(w/2-.134),0,h-.096,.069,d-.207,.172,'wood');
        block(bronze,q*(w/2-.143),0,h-.191,.072,d-.231,.019,'metal');
      }
    }
    // The lintel is part of the room shell, independent of both adjacent wall panels.
    const part=p.slots.find(o=>o.skyItem===index&&o.kind!=='partition');
    if(part?.broken)continue;
    k.live.owner=part?.roomSlot;
    const title=m.number?String(m.number):m.name,ww=m.number?.73:1.024;
    const y=Math.min(h-.215,2.462);
    block(bronze,m.door,d/2+.023,y,ww+.052,.053,.274,'metal');
    plaques.push({m,u:m.door,v:d/2+.055,y,w:ww,h:.238,title,slot:k.live.owner});
    k.live.owner=null;
  }
  for(const t of fixtures){
    const x=t.x+p.x0-site.x,z=t.z+p.y0-site.z;
    if(offices.some(m=>Math.hypot(m.x-x,m.z-z)<.06))continue;
    if(bridge&&Math.abs(z)<1.9&&Math.abs(x)<5.45)continue;
    if(p.skyCeilingOpenings.some(([l,a,r,b])=>x+site.x>l-.61&&x+site.x<r+.61&&z+site.z>a-.2&&z+site.z<b+.2))continue;
    if(hotel){
      const r=.232;
      drum(0x807360,x,h-.045,z,r,.044,r+.026,'metal',24);
      drum(luminous,x,h-.064,z,r-.031,.021,r-.031,'light',24);
      halo(bronze,oval(.476,.476,24,x,z),h-.056,.027,.04);
    }else{
      box(0x606f71,x,h-.037,z,1.194,.072,.325,'metal');
      box(0xc9cabe,x,h-.078,z,1.141,.028,.292,'metal');
      for(const q of [-1,1])box(luminous,x,h-.095,z+q*.065,1.061,.024,.101,'light');
      for(let j=-4;j<=4;j++)box(0xa5aeab,x+j*.118,h-.11,z,.016,.014,.276,'metal');
    }
  }
  if(skyline==='bay'&&design.story){
    // The ceiling steps up in the centre of the aisle. The rings stay above the cake stand.
    const plaza=rect(5.89,3.2,.365,1.55,-5.611);
    halo(wood,plaza,h-.075,.251,.146,'wood');
    halo(bronze,plaza,h-.139,.071,.032);
    halo(luminous,k.grow(plaza,-.164),h-.157,.063,.024,'light');
    for(const x of [.07,3.26]){
      for(let i=0;i<3;i++){
        const r=1.89-i*.478,y=h-.248-i*.112;
        const ring=oval(r,r,40,x,-5.61);
        for(const j of [0,10,20,30]){
          const [u,v]=ring[j];
          beam(bronze,[u,y,v],[u,h,v],.013);
        }
        halo(bronze,ring,y,.052,.048);
        halo(light,ring,y-.039,.044,.029,'light');
      }
    }
  }
  if(bridge){
    // 白帆之门海峡茶座。框边木格吊顶，中缝对准通廊，两侧铜环灯各自对准茶几。
    for(const q of [-1,1]){
      const x=q*2.1;
      slab(0x4f4034,rect(3.924,3.96,.119,x,0),h-.056,.048,'wood');
      for(let i=-11;i<=11;i++){
        box(i%3?wood:0xb7946b,x+i*.163,h-.093,0,.122,.086,3.886,'wood');
      }
      halo(rail,rect(4.01,4.042,.11,x,0),h-.084,.129,.156);
      halo(bronze,rect(3.968,4.01,.104,x,0),h-.17,.054,.023);
      halo(luminous,rect(3.802,3.842,.081,x,0),h-.149,.042,.027,'light');
      drum(rail,x,h-.221,0,.239,.086,.239,'metal',24);
      for(const [r,drop,shift] of [[.604,.451,.053],[.403,.596,-.108]]){
        const cx=x+q*shift,loop=oval(2*r,2*r,48,cx,0);
        for(let j=0;j<3;j++){
          const [a,b]=loop[j*16];
          beam(bronze,[x+(a-cx)*.24,h-.207,b*.24],[a,h-drop,b],.017);
        }
        halo(bronze,loop,h-drop,.051,.076);
        halo(luminous,loop,h-drop-.048,.046,.027,'light');
      }
    }
    // Intarsia in the original runner. Brass threads form a repeating wave around the woven centre.
    for(const q of [-1,1]){
      box(accent,q*.71,.023,0,.09,.007,5.27,'cloth');
      for(const n of [0,1])box(0xf0d398,q*(.58+.052*n),.024,0,.018,.006,5.23,'cloth');
      for(let j=-7;j<=7;j++){
        const z=j*.338;
        for(const s of [-1,1])beam(j%2?0xe6d5ac:0x527575,[q*.512,.024,z+s*.139],[q*.356,.024,z],.013,.008,'cloth');
      }
    }
    for(let i=-4;i<=4;i++){
      const z=i*.538;
      halo(0xc9b88f,[[0,z-.216],[.216,z],[0,z+.216],[-.216,z]],.026,.019,.006,'cloth');
    }
  }
  return plaques;
}

// One floor-local atlas for both lift directories and all room numbers.
function skylineSigns(group,p,owned,plaques,preview){
  if(!plaques.length)return;
  const rows=Math.ceil(plaques.length/2),canvas=inkCanvas(768,rows*216),ink=canvas.getContext('2d');
  const pos=[],uv=[],indices=[],tags=[];
  for(const [i,t] of plaques.entries()){
    const {m,u,v,w,h,y,level}=t,ox=i%2*384,oy=Math.floor(i/2)*216;
    const height=level?216:Math.round(384*h/w),left=ox+192;
    ink.fillStyle='#173d45';ink.fillRect(ox,oy,384,216);
    ink.textBaseline='middle';
    if(level){
      ink.fillStyle='#e3c493';ink.textAlign='center';ink.font='600 76px "PingFang SC",sans-serif';
      ink.fillText(level,ox+97,oy+103);
      ink.fillRect(ox+190,oy+46,2,124);
      ink.textAlign='left';ink.font='600 34px "PingFang SC",sans-serif';
      ink.fillStyle='#fff6d9';ink.fillText(t.title.slice(0,5),ox+202,oy+79);
      ink.fillStyle='#a8d1ce';ink.font='500 23px "PingFang SC",sans-serif';
      ink.fillText((t.sub||'').slice(0,7),ox+202,oy+135);
    }else{
      ink.textAlign='center';ink.fillStyle='#fff4d5';
      ink.font='600 '+Math.min(76,Math.floor(342/t.title.length),Math.round(height*.65))+'px "PingFang SC",sans-serif';
      ink.fillText(t.title,left,oy+height*.5);
    }
    const base=pos.length/3;
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      pos.push(p.site.x+m.x+(u+(a-.5)*w)*m.c-v*m.s,y+(b-.5)*h,
        p.site.z+m.z+(u+(a-.5)*w)*m.s+v*m.c);
      uv.push((ox+1+a*382)/768,1-(oy+1+(1-b)*(height-2))/(rows*216));
    }
    indices.push(base,base+1,base+2,base,base+2,base+3);
    if(t.slot!=null)tags.push([t.slot,base*3]);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.encoding=THREE.sRGBEncoding;
  const material=new THREE.MeshBasicMaterial({map,toneMapped:false,side:THREE.DoubleSide});
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);
  const mesh=new THREE.Mesh(g,material);
  mesh.name='ci3:skyline-signs';group.add(mesh);
  if(!preview)for(const [i,start] of tags)PartIndex.bind(p.slots[i],g.attributes.position,start,start+12);
  owned.texs.push(map);owned.geos.push(g);owned.mats.push(material);
}

// A single transparent batch grounds furniture when the dynamic light budget moves to another room.
// Each patch follows the same chair motion and damage range as its feet.
function skylineShadows(group,p,owned,preview){
  const footprints=new Map(),pos=[],uv=[],tri=[],tags=[];
  const types=new Set(['sofa','chair','desk','coffee','table','bed','cabinet','plant','bench','bookshelf','counter']);
  for(const f of p.fittings){
    if(f.slot==null||f.low>.37||f.h<.112)continue;
    const o=p.slots[f.slot];
    if(o.broken||!types.has(o.kind))continue;
    const m=p.design.items[o.skyItem],c=m?.c??1,s=m?.s??0;
    let b=footprints.get(o);
    if(!b){
      b={c,s,l:Infinity,t:Infinity,r:-Infinity,d:-Infinity};
      footprints.set(o,b);
    }
    const x=c*f.x+s*f.z,z=c*f.z-s*f.x;
    const a=f.round?0:f.yaw+Math.atan2(s,c);
    const ca=Math.abs(Math.cos(a)),sa=Math.abs(Math.sin(a));
    const w=(f.w*ca+f.d*sa)/2,h=(f.d*ca+f.w*sa)/2;
    b.l=Math.min(b.l,x-w);b.r=Math.max(b.r,x+w);
    b.t=Math.min(b.t,z-h);b.d=Math.max(b.d,z+h);
  }
  for(const [o,{c,s,l,r,t,d}] of footprints){
    const w=r-l,h=d-t;
    if(w>6||h>4)continue;
    const base=pos.length/3,margin=o.kind==='chair'?.17:.248;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const x=l-margin+u*(w+2*margin),z=t-margin+v*(h+2*margin);
      pos.push(c*x-s*z,p.surfaceY+.022,s*x+c*z);uv.push(u,v);
    }
    tri.push(base,base+2,base+1,base,base+3,base+2);
    tags.push([o,base*3]);
  }
  if(!tri.length)return;
  const n=48,data=new Uint8Array(n*n*4);
  for(let j=0,i=0;j<n;j++)for(let x=0;x<n;x++){
    const radius=Math.pow((2*x/(n-1)-1)**4+(2*j/(n-1)-1)**4,.25);
    const v=Math.min(1,Math.max(0,(1-radius)*1.87));
    data[i++]=28;data[i++]=22;data[i++]=16;data[i++]=Math.round(77*v*v*(3-2*v));
  }
  const map=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);
  map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true;
  const mat=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(tri);
  const mesh=new THREE.Mesh(g,mat);
  mesh.name='ci3:skyline-shadows';mesh.receiveShadow=false;group.add(mesh);
  if(!preview)for(const [o,start] of tags)PartIndex.bind(o,g.attributes.position,start,start+12);
  owned.texs.push(map);owned.mats.push(mat);owned.geos.push(g);
}
