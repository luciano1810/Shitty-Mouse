/* 按真实尺寸建模。所有倒角都向内切，外轮廓仍是 w × h × d。
   小件只切 12 条边；软包另做鼓面，贴地面保持水平。 */
const FORM3 = (function(){
  const cache = new Map();
  const V = THREE.Vector3;
  function geometry(p, index, n, uv, deferNormals=false){
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    if (uv) g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(index);
    if(n) g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
    else if(!deferNormals)g.computeVertexNormals();
    return g;
  }
  function remember(key,build){
    if (cache.has(key)) return cache.get(key);
    const g=build();
    // 城市里有很多尺寸只出现一次的构件。缓存的都是烘焙用 CPU 模板。
    if (cache.size>=1200) cache.delete(cache.keys().next().value);
    cache.set(key,g);
    return g;
  }
  function bevel(w,h,d,r){
    const m=Math.min(w,h,d);
    r=Math.min(m*.455, r==null ? Math.min(.046, m*.235) : r*1.26);
    if (!(r>0)) return new THREE.BoxGeometry(w,h,d);
    const qr=Math.round(r*1000)/1000;
    return remember('b'+[w,h,d,qr],()=>{
      const p=[],n=[],uv=[],ix=[],dims=[w/2,h/2,d/2];
      // 24-vertex watertight chamfer with slightly pillowed corner normals:
      // keeps baseline vertex/triangle throughput while giving smooth cartoon bevel highlights.
      const id=(a,j)=>a*8+j, normal=new V();
      for(let a=0;a<3;a++) for(let j=0;j<8;j++){
        normal.set(0,0,0);
        for(let k=0;k<3;k++){
          const s=(j&(1<<k))?1:-1;
          p.push(s*(dims[k]-(a===k?0:qr)));
          normal.setComponent(k,a===k?s:s*.22);
        }
        normal.normalize();
        n.push(normal.x,normal.y,normal.z);
        uv.push((j>>((a+1)%3))&1,(j>>((a+2)%3))&1);
      }
      const va=new V(),vb=new V(),vc=new V(),out=new V();
      function tri(a,b,c){
        va.fromArray(p,a*3);vb.fromArray(p,b*3);vc.fromArray(p,c*3);
        out.copy(va).add(vb).add(vc);
        if(vb.sub(va).cross(vc.sub(va)).dot(out)>0)ix.push(a,b,c);
        else ix.push(a,c,b);
      }
      function quad(a,b,c,e){tri(a,b,c);tri(c,e,a);}
      for(let a=0;a<3;a++){
        const b=(a+1)%3,c=(a+2)%3;
        for(let j=0;j<8;j++){
          if(!(j&((1<<b)|(1<<c))))quad(id(a,j),id(a,j|1<<b),id(a,j|1<<b|1<<c),id(a,j|1<<c));
          if(!(j&(1<<c)))quad(id(a,j),id(b,j),id(b,j|1<<c),id(a,j|1<<c));
        }
      }
      for(let j=0;j<8;j++) tri(id(0,j),id(1,j),id(2,j));
      return geometry(p,ix,n,uv);
    });
  }
  // 软包边缘圆弧与中间鼓面相切。沿最薄轴做压边，适用于靠背、坐垫、被褥。
  function cushion(w,h,d){
    return remember('p'+[w,h,d],()=>{
      const dims=[w,h,d], thin=dims.indexOf(Math.min(...dims));
      const radius=Math.min(.095,dims[thin]*.43),p=[],n=[],ix=[],uv=[];
      const ro=dims.map(v=>Math.min(v*.46, Math.max(radius,Math.min(.105,v*.13))));
      const ticks=[-1,-.72,0,.72,1],colors=[];
      const a=new V(), v=new V(), u=new V(), normal=new V();
      for(let i=0;i<3;i++) for(const s of [-1,1]){
        const j=(i+1)%3,k=(i+2)%3,start=p.length/3;
        for(const z of ticks)for(const x of ticks){
          a.setComponent(i,s);a.setComponent(j,x);a.setComponent(k,z);
          normal.set(0,0,0);
          for(let l=0;l<3;l++){
            const t=a.getComponent(l);
            normal.setComponent(l,Math.sign(t)*Math.max(0,Math.abs(t)-.72));
          }
          normal.normalize();
          for(let l=0;l<3;l++){
            const t=a.getComponent(l),e=ro[l];
            v.setComponent(l,clamp(t/.72,-1,1)*(dims[l]/2-e)+normal.getComponent(l)*e);
            u.setComponent(l,normal.getComponent(l)/e);
          }
          // 枕面中央略鼓，周围留下布套滚边的软阴影
          if(i===thin && (s>0||i!==1)){
            const kx=clamp(x/.72,-1,1),kz=clamp(z/.72,-1,1);
            v.setComponent(i,v.getComponent(i)-s*.12*radius*(1-(1-kx*kx)*(1-kz*kz)));
          } else if(Math.abs(a.getComponent(thin))===1 && (a.getComponent(thin)>0||thin!==1)){
            v.setComponent(thin,v.getComponent(thin)-Math.sign(a.getComponent(thin))*.12*radius);
          }
          const piping=a.getComponent(thin)===0;
          const edge=Math.max(Math.abs(x),Math.abs(z));
          const tone=i===thin?(edge===.72?.87:edge===1?1.04:1):piping?.74:.97;
          colors.push(tone,tone,tone);
          p.push(v.x,v.y,v.z);u.normalize();n.push(u.x,u.y,u.z);
          uv.push((x+1)*.5,(z+1)*.5);
        }
        for(let y=0;y<4;y++)for(let x=0;x<4;x++){
          const t=start+y*5+x;
          if(s>0)ix.push(t,t+1,t+6,t,t+6,t+5);
          else ix.push(t,t+6,t+1,t,t+5,t+6);
        }
      }
      const pad=geometry(p,ix,n,uv);
      pad.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      return pad;
    });
  }

  // Tubes and lofts share winding and side UVs. Cache the immutable
  // construction data only. Every geometry still owns a fresh index and UV.
  const ringTemplates=new Map();
  function ringIndex(indices){
    return Array.isArray(indices)?indices:new THREE.Uint16BufferAttribute(indices,1);
  }
  function rings(count,sides,caps){
    const cacheable=count<=64&&Number.isInteger(sides)&&sides>=3&&sides<=32;
    const key=(count*33+sides)*2+Number(caps);
    const cached=cacheable&&ringTemplates.get(key);
    if(cached)return cached;
    const cos=[],sin=[],uv=[],ix=[];
    for(let j=0;j<sides;j++){
      cos.push(Math.cos(j*Math.PI*2/sides));sin.push(Math.sin(j*Math.PI*2/sides));
    }
    for(let i=0;i<count;i++)for(let j=0;j<sides;j++){
      uv.push(j/sides,i/(count-1));
      if(!i)continue;
      const t=(i-1)*sides+j,k=(i-1)*sides+(j+1)%sides;
      ix.push(t,k,k+sides,t,k+sides,t+sides);
    }
    if(caps)for(const i of [0,count-1]){
      const f=uv.length/2;
      for(let j=0;j<sides;j++){
        uv.push(.5+.5*cos[j],.5+.5*sin[j]);
        if(j>1)ix.push(f,f+j-(i?1:0),f+j-(i?0:1));
      }
    }
    const r={cos,sin,uv,indices:ix,profiles:caps?new Map():null};
    if(cacheable&&ringTemplates.size<128){
      // At most (64 + 2) * 32 vertices. Let Three choose the width for larger meshes.
      r.indices=new Uint16Array(ix);
      r.uv=new Float32Array(uv);
      ringTemplates.set(key,r);
    }
    return r;
  }

  /* 一串截面生成连续皮肤。每一环为 [轴向位置,横半径,竖半径,横偏心,竖偏心]，
     axis='z' 为由尾到头，'y' 为由下到上。power<1 是带圆角的矩形截面。 */
  function loft(axis,rows,sides=12,power=1,paint,deferNormals=false){
    const p=[],cols=[];
    const {cos,sin,uv,indices,profiles}=rings(rows.length,sides,true);
    let ring=profiles.get(power);
    if(!ring){
      const pow=a=>Math.sign(a)*Math.pow(Math.abs(a)<1e-9?0:Math.abs(a),power);
      ring=[];
      for(let j=0;j<sides;j++)ring.push(pow(cos[j]),pow(sin[j]));
      if(profiles.size<8)profiles.set(power,ring);
    }
    for(let i=0;i<rows.length;i++){
      const [v,rx,ry,ox=0,oy=0]=rows[i];
      for(let j=0;j<sides;j++){
        const cx=ring[2*j],cy=ring[2*j+1];
        const x=ox+cx*rx, y=oy+cy*ry;
        if(axis==='y')p.push(x,v,-y);
        else if(axis==='x')p.push(v,x,y);
        else p.push(x,y,v);
        if(paint)cols.push(...paint(i,cx,cy,j));
      }
    }
    // 封口复制边界环，端盖不拉扯侧壁法线。
    for(const i of [0,rows.length-1])for(let j=0;j<sides;j++){
      const t=(i*sides+j)*3;
      p.push(p[t],p[t+1],p[t+2]);
      if(paint)cols.push(cols[t],cols[t+1],cols[t+2]);
    }
    const g=geometry(p,ringIndex(indices),null,uv,deferNormals);
    g._rings={sides,rows:rows.length,caps:true};
    if(paint)g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
    return g;
  }

  // 连续变径管，法线按相邻截面平行移动。动态尾巴复用数组，无逐帧几何分配。
  function tube(points,radii,sides=8,dynamic=false){
    const count=points.length, pos=new Float32Array(count*sides*3);
    const nor=new Float32Array(pos.length);
    const tangent=new V(),right=new V(),up=new V(),v=new V();
    const {cos,sin,uv,indices}=rings(count,sides,false);
    const g=new THREE.BufferGeometry();
    const pa=new THREE.BufferAttribute(pos,3),na=new THREE.BufferAttribute(nor,3);
    g.setAttribute('position',pa);g.setAttribute('normal',na);
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ringIndex(indices));
    function reshape(points,scale=1){
      for(let i=0;i<count;i++){
        const a=points[Math.max(0,i-1)],b=points[Math.min(count-1,i+1)];
        tangent.subVectors(b,a).normalize();
        if(!i || Math.abs(right.dot(tangent))>.99){
          if(Math.abs(tangent.x)<.86) right.set(1,0,0);else right.set(0,1,0);
        }
        up.crossVectors(tangent,right).normalize();right.crossVectors(up,tangent).normalize();
        const r=(typeof radii==='number'?radii:radii[i])*scale;
        for(let j=0;j<sides;j++){
          const t=i*sides+j;
          v.copy(right).multiplyScalar(cos[j]).addScaledVector(up,sin[j]);
          na.setXYZ(t,v.x,v.y,v.z);v.multiplyScalar(r).add(points[i]);pa.setXYZ(t,v.x,v.y,v.z);
        }
      }
      pa.needsUpdate=na.needsUpdate=true;
    }
    reshape(points);
    if(!dynamic)g._rings={sides,rows:count};
    if(dynamic){
      pa.setUsage(THREE.DynamicDrawUsage);na.setUsage(THREE.DynamicDrawUsage);
      g.reshape=reshape;
    }
    return g;
  }
  // 只按方向变形，重复的三角形边界保持闭合。不同朝向的树冠共享模板。
  const foliage=[];
  function crown(variant=0){
    if(foliage[variant])return foliage[variant];
    const geo=new THREE.IcosahedronGeometry(1,1);
    const p=geo.attributes.position,n=geo.attributes.normal,v=new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=variant*1.86;
      const lobe=Math.sin(3.2*x+1.5*y+a)*Math.cos(3.5*z-1.3*y)+.40*Math.sin(4.2*y+3.0*z-x*2.6-a);
      const r=.965+.095*lobe;
      p.setXYZ(i,r*x+.052*y,r*y+.035*x*z,r*z);
      // 球面化外推树冠法线，用 80 面轻量网格即可获得饱满顺滑的卡通云团受光面。
      v.set(x*.92+.05*y*z,y*1.08+.15+.04*lobe,z*.92-.04*x).normalize();
      n.setXYZ(i,v.x,v.y,v.z);
    }
    return foliage[variant]=geo;
  }
  function spherize(geo,blend=.32,biasY=.06){
    const p=geo?.attributes?.position,n=geo?.attributes?.normal;
    if(!p||!n||!p.count)return geo;
    let cx=0,cy=0,cz=0;
    for(let i=0;i<p.count;i++){cx+=p.getX(i);cy+=p.getY(i);cz+=p.getZ(i);}
    cx/=p.count;cy/=p.count;cz/=p.count;
    const rad=new V(),cur=new V();
    for(let i=0;i<p.count;i++){
      rad.set(p.getX(i)-cx,p.getY(i)-cy+biasY,p.getZ(i)-cz);
      if(rad.lengthSq()<1e-8)continue;
      rad.normalize();
      cur.fromBufferAttribute(n,i).lerp(rad,blend).normalize();
      n.setXYZ(i,cur.x,cur.y,cur.z);
    }
    n.needsUpdate=true;
    return geo;
  }
  function frond(){
    if(foliage[3])return foliage[3];
    const points=[],ix=[];
    for(let i=0;i<=11;i++){
      const t=i/11,x=t*1.49,y=.883*t-1.37*t*t;
      const half=(.015+.177*Math.sin(Math.PI*t))*(i%2?.76:1);
      points.push(x,y,0,x-.07*half,y-.36*half,half,x+.18*half,y-.39*half,-half);
      if(i){
        const j=3*i;
        ix.push(j-3,j-2,j,j,j-2,j+1,j-3,j,j-1,j,j+2,j-1);
      }
    }
    return foliage[3]=geometry(points,ix).toNonIndexed();
  }
  // Closed rolled sections, centred on the old box envelope. A single
  // indexed template per profile also supplies the recess shadows.
  const profiles={
    mullion:[[-.50,-.50],[.50,-.50],[.50,-.32],[.32,-.26],[.32,.28],[.5,.32],
      [.5,.44],[.40,.50],[-.40,.50],[-.5,.44],[-.5,.32],[-.32,.28],[-.32,-.26],[-.50,-.32]],
    beam:[[-.50,-.5],[.5,-.5],[.5,-.35],[.18,-.29],[.18,.29],[.5,.35],
      [.5,.5],[-.5,.5],[-.5,.35],[-.18,.29],[-.18,-.29],[-.5,-.35]],
    sill:[[-.5,-.5],[.5,-.5],[.5,.3],[.37,.5],[-.28,.5],[-.28,.32],[-.5,.28]],
  };
  function section(name,axis='y'){
    return remember('section:'+name+axis,()=>{
      const shape=profiles[name].map(([u,v])=>new THREE.Vector2(u,v));
      const p=[],ix=[],col=[];
      function put({x,y},w,k){
        // cyclic permutations preserve winding
        if(axis==='y')p.push(-x,w,y);
        else if(axis==='x')p.push(w,x,y);
        else p.push(x,y,w);
        col.push(k,k,k);
      }
      for(let i=0;i<shape.length;i++){
        const a=shape[i],b=shape[(i+1)%shape.length],n=p.length/3;
        const shade=v=>.62+.38*Math.min(1,2*Math.max(Math.abs(v.x),Math.abs(v.y)));
        for(const s of [-.5,.5]){put(a,s,shade(a));put(b,s,shade(b));}
        ix.push(n,n+1,n+3,n,n+3,n+2);
      }
      const tris=THREE.ShapeUtils.triangulateShape(shape,[]);
      for(const s of [-1,1]){
        const n=p.length/3;
        for(const v of shape)put(v,s*.5,.84);
        for(const [a,b,c] of tris)ix.push(n+a,n+(s>0?b:c),n+(s>0?c:b));
      }
      const g=geometry(p,ix);
      g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
      return g;
    });
  }
  // 端部沿纤维劈开，切面独立法线。焦木、软包碎布和有弧度的盘沿都以底面着地。
  // 三个单位模板在家具残架和飞散的零件之间共用，宽、厚、长由实例变换给出。
  function tornPiece(finish='wood'){
    return remember('torn:'+finish,()=>{
      const rim=finish==='ceramic',fold=finish==='cloth';
      const pos=[],index=[],colors=[];
      function face(a,b,c,d,light,end=1){
        const n=pos.length/3;
        for(const [x,y,z,k] of [a,b,c,d]){
          pos.push(x,y,z);
          colors.push(k*light,k*light*end,k*light*end*end);
        }
        index.push(n,n+1,n+2,n,n+2,n+3);
      }
      const path=rim?[.31,.47,.34,.5,.42]:[.35,.18,.5,.23,.36,.11,.44];
      let prev;
      for(let i=0;i<path.length;i++){
        const f=i/(path.length-1),z=f-.5;
        const wave=rim?f*f:fold?Math.sin(f*Math.PI*3.2+.4)*.5+.5:0;
        const bottom=(rim||fold)?-.5+wave*(rim?.73:.66):-.5;
        const top=(rim||fold)?bottom+(rim?.27:.21):.43+.07*Math.cos(i*2.6);
        const x0=rim?-.5+.36*f*f:fold?-.5+.075*Math.sin(f*8)**2:-.5;
        const x1=rim?path[i]*(.53+.47*f):path[i];
        const grain=rim?1:1-.15*(i%3);
        const a=[x0,bottom,z,.85],b=[x1,bottom,z,grain],c=[x1,top,z,grain],d=[x0,top,z,1];
        if(!prev)face(a,d,c,b,.82);
        else{
          const [e,h,j,k]=prev;
          face(e,h,b,a,.66);
          face(k,d,c,j,1);
          face(e,a,d,k,.79);
          face(h,j,c,b,rim?1.15:fold?.93:1.42,rim||fold?1:.89);
        }
        if(i===path.length-1)face(a,b,c,d,rim?1.13:.88);
        prev=[a,b,c,d];
      }
      const geo=geometry(pos,index);
      geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      return geo;
    });
  }
  // A broken corner has a pale torn edge and a darker core. Retain full
  // extents at the remaining corners for existing instancing transforms.
  function fracture(){
    return remember('fracture',()=>{
      const g=bevel(1,1,1,.095).clone(),p=g.attributes.position,colors=[];
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const split=x*y*z>0;
        const k=split?.71+.18*y:.96+.17*y;
        p.setXYZ(i,x*(split?.81:1),y*(split?.74:1),z*(split?.94:1));
        colors.push(k,k*.97,k*.91);
      }
      g.computeVertexNormals();
      g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      return g;
    });
  }
  // 比赛和球迷店的同款用球共用球径、色带位置和几何模板。
  function football(){
    return remember('football',()=>({
      ball:new THREE.SphereGeometry(.11,16,12),
      bands:[.95,Math.PI-1.18].map(a=>new THREE.SphereGeometry(.111,16,3,0,2*Math.PI,a,.23))
    }));
  }
  return {bevel,cushion,loft,tube,crown,frond,spherize,section,fracture,tornPiece,football};
})();
