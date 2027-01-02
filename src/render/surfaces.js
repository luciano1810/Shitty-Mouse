/* 批次共用一张可平铺的线性纹理。动态模型用自身坐标，静态模型用世界坐标。
   材质保留原有的颜色、贴花、阴影和天气控制。 */
const SURFACE3 = (function(){
  // Shared with the Godot shader. Untextured batches may store a single
  // finish per triangle in UV.x without splitting by finish or re-indexing.
  const codes=Object.freeze({plaster:1,rough:1,stone:2,asphalt:3,wood:4,cloth:5,fur:6,
    metal:7,gloss:8,glass:9,foliage:10,interior:11,loftWall:12,television:14,smoke:16,guardHair:18,water:19,
    matte:20,skin:21,eye:22,rubber:23,mixedProp:24,atlas:25,ceramic:26,plastic:27,sportsTurf:28});
  let grain;
  function detail(){
    if (grain) return grain;
    const n=256, data=new Uint8ClampedArray(n*n*4);
    const rand=CityMath.lcg(794237);
    const lattice=Float32Array.from({length:n*n},()=>rand()-.5);
    function noise(x,y,wx,wy){
      const i=Math.floor(x),j=Math.floor(y),a=i&(wx-1),b=j&(wy-1),c=(i+1)&(wx-1),d=(j+1)&(wy-1);
      x-=i; y-=j;
      x=x*x*(3-2*x); y=y*y*(3-2*y);
      return (1-y)*((1-x)*lattice[b*n+a]+x*lattice[b*n+c])+y*((1-x)*lattice[d*n+a]+x*lattice[d*n+c]);
    }
    for(let j=0,k=0;j<n;j++) for(let i=0;i<n;i++){
      const x=i/n,y=j/n, pore=rand()-.5;
      const large=noise(8*x,8*y,8,8),small=noise(64*x,64*y,64,64);
      const ring=y+.042*noise(4*x,8*y,4,8)+.006*noise(16*x,32*y,16,32);
      const growth=Math.sin(2*Math.PI*ring*27);
      data[k++]=128+78*large+102*small+86*pore; // 碎石、抹灰
      data[k++]=136+26*growth-51*Math.pow(Math.max(0,growth),4)+
        62*noise(8*x,128*ring,8,128)+pore*35; // 木纤维
      data[k++]=128+117*pore+58*((i+j)&1)-29+33*large; // 织物
      data[k++]=128+133*noise(128*x,16*y,128,16)+65*noise(256*x,32*y,256,32)+36*pore; // 毛、拉丝
    }
    grain=new THREE.DataTexture(new Uint8Array(data.buffer),n,n,THREE.RGBAFormat);
    grain.name='磨砂 / 木纹 / 织纹 / 拉丝';
    grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
    grain.generateMipmaps=true;
    grain.minFilter=THREE.LinearMipmapLinearFilter;
    grain.magFilter=THREE.LinearFilter;
    grain.anisotropy=4; grain.needsUpdate=true;
    return grain;
  }

  // 电视和毛束沿用 Godot 对应的材质分支，几何与材质编号一起传递。

  function television(){
    const m=new THREE.MeshBasicMaterial({toneMapped:false});
    m.name='Tide TV';
    return apply(m,'television',true);
  }

  // 原材质与 NPC、烘焙资源共享。按毛束宽度缓存主角专用变体，负值沿腿向下梳。
  const coats=new WeakMap();
  function groom(source,width,snout=0){
    if(Array.isArray(source))return source.map(m=>groom(m,width,snout));
    let variants=coats.get(source);
    if(!variants)coats.set(source,variants=new Map());
    const key=width+'/'+snout;
    if(!variants.has(key)){
      const material=source.clone();
      material.tideSurface={...source.tideSurface,fibreMM:width,snout};
      material.__keep=true;
      variants.set(key,material);
    }
    return variants.get(key);
  }

  const hairCache=new WeakMap();
  function coat(mesh,length,count,width=0,snout=0,g=mesh.geometry,pack=null){
    mesh.userData.furLength=length;
    if(width)mesh.material=groom(mesh.material,width,snout);
    let geo=pack&&hairCache.get(g);
    if(!geo){
      geo=strands(g,length,count,snout,pack);
      if(pack){geo.__keep=true;hairCache.set(g,geo);}
    }
    const mat=new THREE.LineBasicMaterial({transparent:true,depthWrite:false,vertexColors:true});
    apply(mat,'guardHair',true);
    if(width)mat.tideSurface.fibreMM=width;
    const hairs=pack?new THREE.SkinnedMesh(geo,mat):new THREE.LineSegments(geo,mat);
    if(pack){
      hairs.isLineSegments=true;
      hairs.frustumCulled=false;
      hairs.bind(mesh.skeleton,mesh.bindMatrix);
    }
    hairs.name='coat:guard-hairs';
    hairs.raycast=()=>{};
    mesh.add(hairs);
    return hairs;
  }
  function strands(g,length,count,snout,pack){
    // 按三角形面积分配细小的毛束。根跟随躯干几何，尖端向后倾斜并随湿度贴伏。
    const {position:p,normal:n,color:c}=g.attributes,index=g.index;
    const at=i=>index?index.getX(i):i;
    const area=[],a=new THREE.Vector3(),b=a.clone(),d=a.clone(),vec=a.clone();
    const countT=(index?.count||p.count)/3;
    let total=0;
    for(let i=0;i<countT;i++){
      a.fromBufferAttribute(p,at(3*i));b.fromBufferAttribute(p,at(3*i+1)).sub(a);
      d.fromBufferAttribute(p,at(3*i+2)).sub(a);total+=b.cross(d).length();area.push(total);
    }
    const points=[],colors=[],normals=[],tips=[],random=rng3(8031);
    const joints=pack?new Uint16Array(count*8):null,weights=pack?new Uint8Array(count*8):null;
    for(let i=0;i<count;i++){
      let lo=0,hi=countT-1;const r=random()*total;
      while(lo<hi){const mid=(lo+hi)>>1;if(area[mid]<r)lo=mid+1;else hi=mid;}
      const u=Math.sqrt(random()),v=random();
      const blend=(t,target)=>target.fromBufferAttribute(t,at(lo*3)).multiplyScalar(1-u)
        .addScaledVector(vec.fromBufferAttribute(t,at(lo*3+1)),u*(1-v))
        .addScaledVector(vec.fromBufferAttribute(t,at(lo*3+2)),u*v);
      blend(p,a);blend(n,b).normalize();blend(c,d).multiplyScalar(.73+random()*.52);
      // 从鼻梁向鼻尖缩短护毛。只在皮肤上取样，跳过同批次的唇线和触须。
      if(pack){
        // 毛根的骨骼权重来自所落三角形。两端同步，转头时护毛不会留在原位。
        const {skinIndex,skinWeight}=g.attributes,w=[];
        for(let j=0;j<3;j++){
          const off=4*at(lo*3+j),k=j===0?1-u:j===1?u*(1-v):u*v;
          for(let m=off;m<off+4;m++){
            const bone=skinIndex.array[m];
            w[bone]=(w[bone]||0)+skinWeight.array[m]*k;
          }
        }
        const off=i*8;
        pack(w,off,joints,weights);
        joints.copyWithin(off+4,off,off+4);weights.copyWithin(off+4,off,off+4);
      }
      const guard=snout?Math.max(.04,Math.min(1,(1-a.z/snout)*4)):1;
      const leg=pack?Math.max(0,Math.min(1,1.35-a.y/snout*4)):0;
      const l=length*(.42+.76*random())*guard*(1-.58*leg);
      if(pack)d.multiplyScalar(.82-.32*leg);
      // 护毛按局部位置成束，保留单根的少量散开。共享骨骼权重和原有采样顺序。
      const lock=pack?Math.sin(94*a.x+17*a.z+1.6*Math.sin(47*a.y+29*a.z)):0;
      const drift=(random()-.5)*(pack?.31:.53)+.24*lock;
      for(const k of [0,1]){
        points.push(a.x,a.y,a.z);normals.push(b.x,b.y,b.z);
        const tip=pack?.77+.42*k+.092*lock:1;
        colors.push(d.x*tip,d.y*tip,d.z*tip);
        tips.push(k*l,k*l*drift,pack?leg:i/count);
      }
    }
    const geo=new THREE.BufferGeometry();
    for(const [name,arr] of Object.entries({position:points,color:colors,normal:normals,tip:tips}))
      geo.setAttribute(name,new THREE.Float32BufferAttribute(arr,3));
    if(pack){
      geo.setAttribute('skinIndex',new THREE.BufferAttribute(joints,4));
      geo.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4,true));
    }
    return geo;
  }
  function apply(m,kind,local=false,plan=null){
    if(m.tideSurface)return m;
    m.tideSurface={kind,plan,local};
    m.needsUpdate=true;
    return m;
  }
  const floorCodes={'.':1,'*':1,w:1,b:1,h2:1,c2:1,',':2,k2:2,r:3,b2:3,z:4,o:4,g:4,y:5,t:5,c:5,a:5,'=':6};
  function ground(m,grid,x,z,w,h,originX=x,originZ=z){
    const data=new Uint8Array(4*w*h),tex=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);
    const plan={tex,area:new THREE.Vector4(originX,originZ,1/w,1/h)};
    function solid(i,j){const ch=grid[j]?.[i];return +(ch==='#'||ch==='V');}
    function set(i,j,ch){
      const a=((j-z)*w+i-x)*4;
      const parquet=typeof ch==='number'&&ch>=256&&ch<352;
      data[a]=parquet?7:(floorCodes[ch]||0);
      data[a+1]=solid(i-1,j)+2*solid(i+1,j);
      data[a+2]=solid(i,j-1)+2*solid(i,j+1);
      data[a+3]=parquet?ch-256:255;
    }
    for(let j=z;j<z+h;j++)for(let i=x;i<x+w;i++)set(i,j,grid[j]?.[i]);
    tex.needsUpdate=true;
    plan.update=(i,j,ch)=>{
      if(i<x||j<z||i>=x+w||j>=z+h) return;
      grid[j][i]=ch;
      for(let b=Math.max(z,j-1);b<=Math.min(z+h-1,j+1);b++)
        for(let a=Math.max(x,i-1);a<=Math.min(x+w-1,i+1);a++)set(a,b,grid[b][a]);
      tex.needsUpdate=true;
    };
    m.addEventListener('dispose',()=>tex.dispose());
    return apply(m,'stone',false,plan);
  }
  function update(m,i,j,ch){ m.tideSurface.plan.update(i,j,ch); }
  function group(mats,kinds,local=false){
    for(const name in kinds)if(mats[name])apply(mats[name],kinds[name],local);
  }
  return {apply,group,ground,update,groom,coat,television,detail,codes};
})();
