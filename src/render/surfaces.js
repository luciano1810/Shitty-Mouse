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

  function coat(mesh,length,count){
    mesh.userData.furLength=length;
    // 按三角形面积分配细小的毛束。根跟随躯干几何，尖端向后倾斜并随湿度贴伏。
    const g=mesh.geometry,{position:p,normal:n,color:c}=g.attributes,index=g.index;
    const at=i=>index?index.getX(i):i;
    const a=new THREE.Vector3(),b=a.clone(),d=a.clone(),vec=a.clone();
    const countT=(index?.count||p.count)/3;
    const area=new Float64Array(countT);
    let total=0;
    for(let i=0;i<countT;i++){
      a.fromBufferAttribute(p,at(3*i));b.fromBufferAttribute(p,at(3*i+1)).sub(a);
      d.fromBufferAttribute(p,at(3*i+2)).sub(a);total+=b.cross(d).length();area[i]=total;
    }
    // Each hair contributes exactly two vertices. Keep the sampling math
    // in doubles and round once when writing the final attribute streams.
    const points=new Float32Array(count*6),colors=new Float32Array(count*6);
    const normals=new Float32Array(count*6),tips=new Float32Array(count*6),random=rng3(8031);
    function blend(t,target,i0,i1,i2,w0,w1,w2){
      return target.fromBufferAttribute(t,i0).multiplyScalar(w0)
        .addScaledVector(vec.fromBufferAttribute(t,i1),w1)
        .addScaledVector(vec.fromBufferAttribute(t,i2),w2);
    }
    for(let i=0;i<count;i++){
      let lo=0,hi=countT-1;const r=random()*total;
      while(lo<hi){const mid=(lo+hi)>>1;if(area[mid]<r)lo=mid+1;else hi=mid;}
      const u=Math.sqrt(random()),v=random();
      const i0=at(lo*3),i1=at(lo*3+1),i2=at(lo*3+2),w0=1-u,w1=u*(1-v),w2=u*v;
      blend(p,a,i0,i1,i2,w0,w1,w2);
      blend(n,b,i0,i1,i2,w0,w1,w2).normalize();
      blend(c,d,i0,i1,i2,w0,w1,w2).multiplyScalar(.73+random()*.52);
      const l=length*(.46+.66*random());
      const drift=(random()-.5)*.53;
      for(let k=0;k<2;k++){
        const j=i*6+k*3;
        a.toArray(points,j);b.toArray(normals,j);d.toArray(colors,j);
        tips[j]=k*l;tips[j+1]=k*l*drift;tips[j+2]=i/count;
      }
    }
    const geo=new THREE.BufferGeometry();
    for(const [name,arr] of Object.entries({position:points,color:colors,normal:normals,tip:tips}))
      geo.setAttribute(name,new THREE.BufferAttribute(arr,3));
    const mat=new THREE.LineBasicMaterial({transparent:true,depthWrite:false,vertexColors:true});
    apply(mat,'guardHair',true);
    const hairs=new THREE.LineSegments(geo,mat);
    hairs.name='coat:guard-hairs';
    hairs.raycast=()=>{};
    mesh.add(hairs);
    return hairs;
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
      data[a]=floorCodes[ch]||0;
      data[a+1]=solid(i-1,j)+2*solid(i+1,j);
      data[a+2]=solid(i,j-1)+2*solid(i,j+1);
      data[a+3]=255;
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
  return {apply,group,ground,update,coat,television,detail,codes};
})();
