// Original metre-scale trim and fittings. Author the GLB here, then run bake.cjs.
// +Z is the exposed side of the wall. Shaft and beam sections are centred.
const fs=require('node:fs'), path=require('node:path'), T=require('../../vendor/three.min.js');
const {PNG}=require('pngjs');
const doc={asset:{version:'2.0',extras:{unit:'m',up:'+Y',forward:'+Z'}},scene:0,scenes:[{nodes:[]}],
  nodes:[],meshes:[],accessors:[],bufferViews:[],images:[],textures:[],materials:[]};
const bytes=[];
let length=0;
function view(data){
  const i=doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:data.length})-1;
  const pad=(-data.length)&3;
  length+=data.length+pad;
  bytes.push(data,Buffer.alloc(pad));
  return i;
}
function stream(data,n){
  const a=n===1?Uint16Array.from(data):Float32Array.from(data);
  const item={bufferView:view(Buffer.from(a.buffer)),componentType:n===1?5123:5126,
    count:a.length/n,type:n===1?'SCALAR':'VEC'+n};
  if(n===3){
    item.min=[Infinity,Infinity,Infinity];item.max=item.min.map(x=>-x);
    a.forEach((v,i)=>{item.min[i%3]=Math.min(v,item.min[i%3]);item.max[i%3]=Math.max(v,item.max[i%3]);});
  }
  return doc.accessors.push(item)-1;
}
// Four stock finishes in quadrants, each with a rolled edge, cast shadow and
// its own grain. Keep a gutter for mip sampling at oblique angles.
const size=512,tiles=size/2;
const maps=Array.from({length:3},()=>new PNG({width:size,height:size}));
const limit=x=>Math.min(255,Math.max(0,Math.round(x)));
for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=i%tiles,y=j%tiles,k=(i>=tiles?1:0)+(j>=tiles?2:0);
  const u=x-127.5,v=y-127.5;
  const edge=Math.max(Math.abs(u),Math.abs(v)),t=Math.min(1,Math.max(0,(edge-111)/10));
  const n=Math.sin(x*93+y*81)*Math.sin(x*13-y*27);
  const grain=[5*Math.sin(y*3.11)+n*6,9*n+4*Math.cos(x*.14+y*.028),
    12*Math.sin(y*.48+Math.sin(x*.06+y*.058)*1.6)+7*n,8*Math.sin(x*2.4)*Math.sin(y*2.4)+10*n][k];
  const c=limit(241+grain-12*t),s=47*t;
  maps[0].data.set([c,limit(c-2*t),limit(c-6*t),255],4*(i+size*j));
  const nx=limit(128+(Math.abs(u)>=Math.abs(v)?Math.sign(u)*s:0)+n*4);
  const ny=limit(128-(Math.abs(v)>Math.abs(u)?Math.sign(v)*s:0)+grain*.82);
  maps[1].data.set([nx,ny,limit(128+Math.sqrt(127**2-(nx-128)**2-(ny-128)**2)),255],4*(i+size*j));
  maps[2].data.set([limit(255-41*t+grain*.6),limit([103,205,161,235][k]+grain*1.8+12*t),255,255],4*(i+size*j));
}
maps.forEach((page,i)=>{
  doc.images.push({mimeType:'image/png',bufferView:view(PNG.sync.write(page))});doc.textures.push({source:i});
});
for(const [name,metallicFactor] of [['satin alloy',.64],['stoneware',.015],['oiled oak',0],['canvas',0]]){
  doc.materials.push({name,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicRoughnessTexture:{index:2},
    metallicFactor,roughnessFactor:1},normalTexture:{index:1,scale:.68},occlusionTexture:{index:2}});
}
const ink=0x284049,brass=0xd3a15e,aluminium=0xb0c1bf,milk=0xe5dbbf,slate=0x54686c;
function model(id,material,pixels,paint){
  for(const [lod,cut] of pixels.entries()){
    const pos=[],nor=[],uv=[],col=[],idx=[];
    function add(g,color,x=0,y=0,z=0,rx=0,ry=0,rz=0){
      g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
      const {position:p,normal:n,uv:t}=g.attributes,base=pos.length/3;
      const tint=new T.Color(color).convertSRGBToLinear();
      // Sphere poles include unreferenced seam vertices. Exclude them before
      // tangent generation, retaining the authored UV split on all live faces.
      const live=new Set(g.index.array),remap=new Map();
      for(let i=0;i<p.count;i++){
        if(!live.has(i))continue;
        remap.set(i,base+remap.size);
        pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));
        const shade=.93+.07*n.getY(i);
        col.push(tint.r*shade,tint.g*shade,tint.b*shade);
        uv.push(((material%2)*tiles+9+t.getX(i)*238)/size,((material>>1)*tiles+9+t.getY(i)*238)/size);
      }
      for(const i of g.index.array)idx.push(remap.get(i));
    }
    const box=(c,x,y,z,w,h,d,rz=0,rx=0)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,rx,0,rz);
    const disk=(c,x,y,z,r,h,n=24)=>add(new T.CylinderGeometry(r,r,h,n),c,x,y,z,Math.PI/2);
    const rim=(c,x,y,z,r,t,n=24)=>add(new T.TorusGeometry(r,t,5,n),c,x,y,z);
    // Sweep a closed, counterclockwise section in YZ along X. Hard edges
    // retain independent normals and UV islands on the return and drip lip.
    function rail(profile,colors){
      const v=profile.map(([y,z])=>new T.Vector2(y,z));
      for(let i=0;i<v.length;i++){
        const a=v[i],b=v[(i+1)%v.length],w=a.distanceTo(b);
        add(new T.PlaneGeometry(1,w),colors[i%colors.length],0,(a.x+b.x)/2,(a.y+b.y)/2,
          Math.atan2(a.y-b.y,a.x-b.x));
      }
      for(const s of [-1,1]){
        const g=new T.ShapeGeometry(new T.Shape(v));
        // Shape X,Y -> Y,Z with the outward end normal.
        g.rotateX(Math.PI/2).rotateZ(Math.PI/2);
        if(s<0){
          const index=g.index.array;
          for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]];
          g.attributes.normal.array.forEach((n,i,a)=>a[i]=-n);
        }
        const a=g.attributes.uv;
        for(let i=0;i<a.count;i++)a.setXY(i,.5+a.getX(i)*1.6,.5+a.getY(i)*1.6);
        add(g,colors[0],s*.5);
      }
    }
    paint({lod,box,disk,rim,rail,add});
    const attributes={POSITION:stream(pos,3),NORMAL:stream(nor,3),TEXCOORD_0:stream(uv,2),COLOR_0:stream(col,3)};
    const name=id+'-'+lod,mesh=doc.meshes.push({name,primitives:[{attributes,indices:stream(idx,1),material}]})-1;
    doc.scenes[0].nodes.push(doc.nodes.push({name,mesh,extras:{model:id,piece:id,pivot:[0,0,0],lod,pixels:cut}})-1);
  }
}
model('shutter',2,[138,41,0],({box,lod})=>{
  const paint=0x286967;
  box(0x184748,0,0,0,1,1,.044);
  if(lod===2)return;
  for(const s of [-1,1]){
    box(paint,.44*s,0,.026,.12,1,.049);
    box(paint,0,.47*s,.027,.85,.061,.052);
    box(brass,-.36,.35*s,.057,.26,.019,.011);
  }
  const bars=lod?5:13;
  for(let i=0;i<bars;i++)box(i%3===0?0x448880:0x347671,0,((i+.5)/bars-.5)*.87,.039,.76,.79/bars,.018,0,-.23);
});
model('windowGarden',1,[116,34,0],({box,lod,add})=>{
  box(0xa14931,0,0,.118,.94,.155,.232);
  box(0xe79059,0,.068,.117,1,.051,.262);
  if(lod===2)return;
  for(const s of [-1,1]){
    box(ink,s*.348,-.019,.124,.043,.212,.256);
    box(ink,s*.348,-.162,.068,.036,.039,.192,0,.71);
  }
  box(0x51382c,0,.091,.12,.92,.018,.2);
  for(let i=0;i<9;i++){
    const a=i*2.4,x=(i-4)*.1,y=.13+.055*Math.sin(a),z=.155+.045*Math.cos(a);
    add(new T.SphereGeometry(1,lod?5:7,lod?3:4).scale(.119,.091,.119),
      [0x417143,0x72a449,0x285c43][i%3],x,y,z);
    if(!lod){
      for(let j=0;j<3;j++){
        const b=a+j*2.1;
        add(new T.SphereGeometry(1,5,3).scale(.036,.029,.092),0x86a638,
          x+.05*Math.cos(b),y+.032,.199+.046*Math.sin(b),-.48,b,.2);
      }
      if(i%2===0)add(new T.SphereGeometry(.046,6,4),i%4?0xf59b43:0xe45447,x,y+.079,z+.072);
    }
  }
});
// A shallow crescent of sedum and daisy sprays. The broad ground colours
// survive down to the last LOD, while the leaves and petals resolve up close.
model('sedum',1,[206,68,0],({add,lod})=>{
  const patch=(c,x,y,z,w,h,d,a=0)=>{
    const g=new T.SphereGeometry(1,lod===2?5:7,lod===2?2:3).scale(w,h,d);
    add(g,c,x,y,z,0,a);
  };
  const n=[9,7,3][lod];
  for(let i=0;i<n;i++){
    const t=i/(n-1),a=t*2.74-1.37,x=Math.sin(a)*.87,z=.45*Math.cos(a)-.202;
    const r=lod===2?.544:.302;
    patch(0x39492b,x,.012,z,r,.031,.271,a*.44);
    patch([0x4b7943,0x80a646,0x427661][i%3],x,.047,z,r*.93,.123+.04*Math.sin(i*7),.255,a*.44);
    if(lod===2)continue;
    const y=.172+.035*Math.sin(7*i),f=i%3===0?0xec7355:i%3===1?0xffde62:0xfff4cc;
    if(lod===1){patch(f,x,y,z,.069,.049,.066);continue;}
    for(let j=0;j<6;j++){
      const b=j*Math.PI/3+.3*i,u=Math.sin(b),v=Math.cos(b);
      add(new T.SphereGeometry(1,5,3).scale(.055,.023,.15),j%2?0x93b13c:0x63934e,
        x+.113*u,y-.036,z+.106*v,-.413,b);
      add(new T.SphereGeometry(1,5,3).scale(.026,.016,.047),f,x+.048*u,y+.065,z+.048*v,-.18,b);
    }
    patch(0xf6a729,x,y+.078,z,.032,.021,.033);
  }
});
model('parkSeat',2,[175,53,0],({box,lod,add})=>{
  const n=lod===2?1:5;
  for(let i=0;i<n;i++)box(i%2?0x995735:0xb97b49,0,.421,((i+.5)/n-.5)*.42,1.25,.077,.395/n);
  for(let i=0;i<(lod===2?1:3);i++)box(0xb97b49,0,lod===2?.66:.552+.114*i,.186+.012*i,
    1.25,lod===2?.34:.095,.052,0,.11);
  for(const s of [-1,1]){
    box(ink,s*.47,.414,.17,.048,.804,.045,0,.11);
    box(ink,s*.47,.197,-.132,.055,.39,.05,0,-.12);
    if(!lod){
      box(ink,s*.47,.372,0,.067,.042,.415);
      box(ink,s*.47,.62,.015,.043,.036,.36);
      box(ink,s*.47,.5,-.16,.043,.24,.036);
      for(let j=0;j<3;j++)add(new T.CylinderGeometry(.011,.011,.007,7),brass,s*.47,.552+.114*j,.158+.012*j,Math.PI/2);
    }
  }
});
model('gardenLight',0,[125,35,0],({box,lod,add})=>{
  const n=lod?6:12;
  for(const [y,a,b,h,c] of [[.054,.074,.098,.108,slate],[.122,.048,.071,.034,brass],
    [.45,.027,.053,.66,ink],[.79,.118,.04,.057,ink],[1.032,.11,.122,.042,ink],[1.078,.032,.116,.053,slate]])
    add(new T.CylinderGeometry(a,b,h,n),c,0,y,0);
  if(lod<2)for(let j=0;j<4;j++)box(ink,.098*Math.cos(j*1.571),.903,.098*Math.sin(j*1.571),.017,.228,.017);
});
model('pantile',1,[58,21,0],({lod,add,box})=>{
  box(0x914931,0,.009,0,1,.019,.333);
  if(lod===2)return;
  // Half-round glazed ridge with a wider overlapping course at the eave.
  for(const [z,r,d] of (lod?[[0,.034,.34]]:[[-.042,.034,.254],[.128,.039,.092]])){
    const g=new T.CylinderGeometry(r,r,d,lod?4:9,1,false,0,Math.PI);
    g.rotateY(-Math.PI/2).rotateX(-Math.PI/2).scale(5.7,1,1);
    add(g,z>0?0xd28b5e:0xb46241,0,.016,z);
  }
});
model('cornice',1,[440,125,0],({rail,lod,box})=>{
  if(lod===2)return box(milk,0,0,.069,1,.18,.16);
  rail(lod?[[-.11,-.012],[.1,-.012],[.1,.19],[.035,.19],[-.11,.084]]:
    [[-.11,-.012],[.1,-.012],[.1,.17],[.076,.21],[.037,.21],[.037,.171],[.016,.171],
      [.016,.145],[-.031,.121],[-.065,.093],[-.084,.093],[-.084,.112],[-.11,.112]],
    [slate,milk,0xfbf2d7,milk,slate,0x887357,ink,milk,0xbdb195,slate,ink,brass,slate]);
});
model('sash',0,[206,67,0],({box,lod})=>{
  for(const s of [-1,1]){
    box(slate,s*.516,0,.017,.046,1.058,.098);
    box(slate,0,s*.511,.021,1,.036,.093);
    if(lod<2){
      box(aluminium,s*.521,0,.071,.027,1.056,.021);
      box(aluminium,0,s*.519,.074,1,.018,.018);
      if(!lod){
        box(ink,s*.49,0,.032,.014,1,.039);
        box(brass,s*.516,-.395,.083,.022,.123,.016);
      }
    }
  }
  box(aluminium,0,0,.038,.026,1,.067);
  if(lod<2)box(ink,0,-.545,.048,1.13,.031,.167);
  if(!lod)box(aluminium,0,-.533,.136,1.132,.018,.024);
});
model('flutedPier',1,[350,112,0],({box,lod,add})=>{
  if(lod===2)return box(milk,0,0,0,1,1,1);
  for(const s of [-1,1])box(milk,0,s*.498,0,1,.004,1);
  const rows=lod?[[-.5,1],[-.43,.87],[.43,.87],[.5,1]]:
    [[-.5,1],[-.45,1],[-.44,.93],[-.433,.93],[-.429,.88],[-.418,.88],[-.414,.91],
      [-.409,.86],[.395,.86],[.416,.93],[.43,.93],[.439,.89],[.451,1],[.5,1]];
  for(let i=1;i<rows.length;i++){
    const [a,r]=rows[i-1],[b,t]=rows[i];
    const g=new T.CylinderGeometry(t*Math.SQRT1_2,r*Math.SQRT1_2,b-a,4,1,true,Math.PI/4).toNonIndexed();
    g.computeVertexNormals();g.setIndex(Array.from({length:g.attributes.position.count},(_,j)=>j));
    add(g,lod?milk:[slate,slate,0x9e9786,milk,ink,brass,milk,slate,milk,milk,0xb0a38e,ink,brass,milk][i],0,(a+b)/2);
  }
  if(!lod)for(const s of [-1,1])for(const u of [-.22,.22]){
    box(0xaa9d84,u,0,s*.432,.046,.777,.013);
    box(0xaa9d84,s*.432,0,u,.013,.777,.046);
  }
});
model('spout',0,[320,106,0],({add,box,lod})=>{
  add(new T.CylinderGeometry(.057,.057,1,lod?6:12),slate);
  if(lod<2)for(const y of [-.37,.37]){
    add(new T.CylinderGeometry(.072,.072,.025,lod?6:14),brass,0,y);
    box(ink,0,y,-.067,.16,.024,.061);
  }
  if(!lod)for(const y of [-.39,.39])add(new T.CylinderGeometry(.064,.064,.013,14),ink,0,y);
});
model('condenser',0,[140,46,0],({box,disk,rim,lod,add})=>{
  if(lod===2)box(0xdddcd1,0,0,0,.79,.53,.408);
  else{
    // Folded sheet-metal lip and removable service cover. All levels share the feet and centre line.
    box(0xc6ccc6,0,-.008,-.015,.778,.498,.367);
    box(0x7f9394,0,.234,0,.79,.018,.399);
    box(0xe9e7db,0,.253,0,.796,.024,.413);
    box(0xdddcd1,-.118,-.012,.185,.549,.493,.038);
    box(0xd8d9cd,.275,-.012,.181,.229,.493,.043);
    box(0x859292,0,-.253,0,.783,.025,.407);
  }
  disk(0x1a2e36,-.096,0,.21,.216,.018,lod?16:48);
  if(lod===2)return;
  box(slate,.158,0,.207,.012,.494,.013);
  box(0x328c8d,.247,.159,.212,.123,.048,.016);
  for(const s of [-1,1])box(slate,s*.285,-.282,0,.051,.044,.47);
  for(let j=0;j<5;j++){
    const a=j*Math.PI*.4;
    box(0x798c8e,-.096+.101*Math.cos(a),.101*Math.sin(a),.224,.156,.066,.009,a+.51);
  }
  disk(aluminium,-.096,0,.237,.054,.025,12);
  if(!lod){
    for(const r of [.078,.109,.14,.171,.202])rim(aluminium,-.096,0,.245,r,.0038,48);
    rim(slate,-.096,0,.22,.222,.014,48);
    rim(0xe4e5de,-.096,0,.231,.219,.008,48);
    disk(slate,-.096,0,.251,.046,.01,28);
    disk(aluminium,-.096,0,.259,.034,.009,28);
    for(const side of [-1,1]){
      for(let i=0;i<11;i++)box(slate,.391*side,-.173+i*.036,-.024,.012,.017,.25);
      box(ink,.285*side,-.297,0,.084,.016,.336);
      for(const z of [-.146,.146])add(new T.CylinderGeometry(.017,.023,.046,8),slate,side*.285,-.269,z);
    }
    box(aluminium,.26,.094,.211,.147,.026,.014);
    for(let j=0;j<5;j++)box(ink,.205+j*.023,.094,.22,.017,.006,.005);
    for(let j=0;j<7;j++)box(0xe3dfcf,.268,-.172+.031*j,.22,.145,.009,.03,0,.36);
    for(let i=0;i<3;i++)box(slate,-.096,0,.234,.43,.009,.008,i*Math.PI/3);
    for(let j=0;j<7;j++)box(slate,.268,-.183+.031*j,.211,.137,.012,.013);
    for(const s of [-1,1])for(const t of [-1,1])disk(slate,s*.37,t*.236,.207,.008,.011,6);
  }
});
model('basinTap',0,[80,29,0],({add,lod,box})=>{
  const pts=[[0,0,0],[0,.17,0],[0,.202,.036],[0,.206,.105],[0,.155,.132]];
  const curve=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)));
  add(new T.TubeGeometry(curve,[16,8,4][lod],.015,lod?5:10),aluminium);
  if(lod===2)return;
  add(new T.CylinderGeometry(.028,.039,.053,12),slate,0,.027);
  box(brass,.038,.074,0,.111,.016,.024,-.19);
  if(!lod)add(new T.CylinderGeometry(.019,.019,.028,12),ink,0,.155,.132);
});
model('callPanel',0,[82,28,0],({box,lod,disk})=>{
  box(ink,0,0,0,.139,.522,.017);
  if(lod===2)return box(milk,0,-.04,.011,.08,.25,.006);
  box(slate,0,.143,.01,.11,.111,.008);
  for(let i=0;i<5;i++)for(const s of [-1,1]){
    if(!lod)disk(brass,s*.031,-.174+.059*i,.012,.022,.009,12);
    disk(milk,s*.031,-.174+.059*i,.018,.016,.009,lod?6:12);
  }
  if(lod<2)for(let i=0;i<5;i++)box(ink,0,.114+i*.013,.016,.079,.006,.006);
});
model('plinth',2,[175,55,0],({rail,lod,box})=>{
  if(lod===1)return box(0x805443,0,0,0,1,.12,.247);
  if(lod===2)return box(0x765340,0,0,0,1,.117,.23);
  rail([[-.06,-.124],[.025,-.124],[.042,-.118],[.061,-.113],[.061,.113],[.042,.118],[.025,.124],[-.06,.124]],
    [0x805443,0xe4bc80,0x362c26,0xb88859,0x362c26,0xe4bc80,0x805443,ink]);
});
model('lightTray',0,[195,64,0],({box,lod})=>{
  box(slate,0,0,0,1,.049,.24);
  if(lod<2)for(const s of [-1,1]){
    box(aluminium,0,-.023,s*.105,1,.047,.024);
    box(brass,s*.484,-.033,0,.032,.028,.211);
  }
  if(!lod)for(const s of [-1,1])for(let i=0;i<6;i++)box(ink,(i-2.5)*.112,.001,s*.121,.063,.016,.004);
});
// Contact proxies match the old faucet base and nozzle, including the two
// knobs which are still part of the ceramic fixture recipe.
for(const node of doc.nodes)if(node.extras.model==='basinTap')
  node.extras.boxes=[[0,.026,0,.078,.052,.078,'disc'],[0,.155,.132,.036,.018,.036,'disc']];
// Legacy wall fixtures store their solid proxies in model space.
for(const node of doc.nodes){
  const {model}=node.extras;
  if(model==='condenser')node.extras.boxes=[
    [0,0,0,.46/.58,.30/.57,.24/.59],[0,0,.125/.59,.40/.58,.22/.57,.02/.59],
    [0,-.18/.57,0,.05/.58,.04/.57,.26/.59]];
  if(model==='spout')node.extras.boxes=[[0,0,0,.055/.52,1,.055/.52],
    ...[-.68,.58].map(y=>[0,y/2.42,0,.1/.52,.04/2.42,.1/.52])];
}
doc.buffers=[{byteLength:length}];
const json=Buffer.from(JSON.stringify(doc)),padded=Buffer.concat([json,Buffer.alloc((-json.length)&3,32)]);
const header=Buffer.alloc(20),chunk=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+padded.length+length,8);
header.writeUInt32LE(padded.length,12);header.write('JSON',16);chunk.writeUInt32LE(length);chunk.write('BIN\0',4);
fs.writeFileSync(path.join(__dirname,'../../assets/source/atelier.glb'),Buffer.concat([header,padded,chunk,...bytes]));
