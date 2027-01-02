// Keep the unsplit model for sight rays, interaction and damage. Only the
// render adapter needs spatial ranges. A street full of props must not be
// visible just because one kerb near the camera intersects the frustum.
const VISIBILITY3=(()=>{
  function register(mesh,parts,finish){
    const g=mesh.geometry;
    if(!g.index||g.index.count<12288||parts.size<8)return;
    const buckets=new Map(),owners=new Map(),pos=g.attributes.position.array;
    let indices=0,vertices=0;
    // A balcony may be indexed separately from the wall below it.
    const size=g.index.count>180000?14:23;
    for(const [owner,list] of parts){
      let cell;
      for(const r of list){
        if(r.fin!==finish)continue;
        if(!cell){
          const loc=owner.tile||owner.o||owner;
          const x=Number.isFinite(loc.x)?loc.x:pos[3*r.start];
          const z=Number.isFinite(loc.y)?loc.y:pos[3*r.start+2];
          const key=Math.floor(x/size)+':'+Math.floor(z/size);
          cell=buckets.get(key);
          if(!cell){
            cell={bounds:new THREE.Box3(),runs:[],n:0,count:0,last:0,dirty:0};
            buckets.set(key,cell);
          }
          owners.set(owner,cell);
        }
        // Each primitive is indexed only within its own vertex range.
        const prev=cell.runs.at(-1);
        if(prev&&prev.start+prev.count===r.start&&prev.index+prev.length===r.index){
          prev.count+=r.count;prev.length+=r.length;
        }else cell.runs.push({start:r.start,count:r.count,index:r.index,length:r.length});
        cell.n+=r.count;cell.count+=r.length;
        vertices+=r.count;indices+=r.length;
      }
    }
    // Never drop unowned details if a painter adds decoration outside a range.
    if(indices!==g.index.count||vertices!==g.attributes.position.count||buckets.size<2)return;
    install(mesh,buckets,owners,size);
  }
  // Buf.faces only references vertices of the current section. Split a large
  // opaque park along its widest axis, with at most four draws per chunk.
  function registerPlots(mesh,ends){
    const g=mesh.geometry,idx=g.index.array,boxes=mesh._plotBounds;
    if(!g.boundingBox)g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    const axis=max.x-min.x>max.z-min.z?'x':'z';
    const span=max[axis]-min[axis];
    if(span<22||ends.length<4||ends.at(-1)!==g.attributes.position.count*3)return;
    const slices=Math.min(4,Math.ceil(span/22)),buckets=new Map();
    let start=0,cursor=0;
    for(let i=0;i<ends.length;i++){
      const end=ends[i]/3,index=cursor,box=boxes[i];
      while(cursor<idx.length&&idx[cursor]<end){
        if(idx[cursor++]<start)return;
      }
      if((cursor-index)%3)return;
      const mid=(box.min[axis]+box.max[axis])*.5;
      const key=Math.min(slices-1,Math.floor((mid-min[axis])*slices/span));
      let cell=buckets.get(key);
      if(!cell){
        cell={bounds:new THREE.Box3(),runs:[],n:0,count:0,last:0,dirty:0};
        buckets.set(key,cell);
      }
      cell.runs.push({start,count:end-start,index,length:cursor-index});
      cell.n+=end-start;cell.count+=cursor-index;
      start=end;
    }
    if(cursor!==idx.length||buckets.size<2)return;
    install(mesh,buckets,new Map(),22);
    // Dents can move vertices outside the original bounds. Switch back to
    // the complete mesh on the first position edit, including destruction.
    mesh._tideSplit.staticPlots=true;
  }
  // 室内壳体按三角形展开，没有索引。位置、颜色与破坏区间保留在原批次。
  // 只给足够大的房间划分空间，细长墙面仍由三个实际顶点提供完整边界。
  function registerRoom(mesh){
    const g=mesh.geometry,pos=g.attributes.position.array;
    if(g.index||pos.length<9*9000||!g.attributes.uv)return;
    const buckets=new Map(),size=13;
    for(let i=0;i<pos.length;i+=9){
      const x=Math.floor((pos[i]+pos[i+3]+pos[i+6])/(3*size));
      const z=Math.floor((pos[i+2]+pos[i+5]+pos[i+8])/(3*size));
      const key=x+4096*z;
      let cell=buckets.get(key);
      if(!cell){
        cell={bounds:new THREE.Box3(),runs:[],n:0,count:0,last:0,dirty:0};
        buckets.set(key,cell);
      }
      const prev=cell.runs.at(-1),start=i/3;
      if(prev&&prev.start+prev.count===start){
        prev.count+=3;prev.length+=3;
      }else cell.runs.push({start,count:3,index:start,length:3});
      cell.n+=3;cell.count+=3;
    }
    if(buckets.size>1)install(mesh,buckets,new Map(),size);
  }
  function install(mesh,buckets,owners,size){
    const g=mesh.geometry,pos=g.attributes.position.array;
    const cells=Array.from(buckets.values());
    const superMap=new Map();
    for(const c of cells){
      const {min,max}=c.bounds;
      for(const r of c.runs){
        for(let i=r.start*3,end=(r.start+r.count)*3;i<end;i+=3){
          const x=pos[i],y=pos[i+1],z=pos[i+2];
          if(x<min.x)min.x=x;if(x>max.x)max.x=x;
          if(y<min.y)min.y=y;if(y>max.y)max.y=y;
          if(z<min.z)min.z=z;if(z>max.z)max.z=z;
        }
      }
      c.bounds.expandByScalar(.035);
      const gx=Math.floor((min.x+max.x)*.5/(size*4)),gz=Math.floor((min.z+max.z)*.5/(size*4));
      const gkey=gx+':'+gz;
      let grp=superMap.get(gkey);
      if(!grp){grp={bounds:new THREE.Box3(),cells:[]};superMap.set(gkey,grp);}
      grp.bounds.union(c.bounds);
      grp.cells.push(c);
    }
    const groups=superMap.size>=2&&cells.length>=12?Array.from(superMap.values()):null;
    mesh._tideSplit={cells,groups,owners,source:g,p:g.attributes.position.version,c:g.attributes.color.version,u:g.attributes.uv.version};
  }
  function changed(mesh,owner,attr){
    const split=mesh._tideSplit;
    if(!split)return;
    const c=split.owners.get(owner);
    if(!c)return;
    const field=attr==='position'?'p':attr==='uv'?'u':'c',mask=field==='p'?1:field==='c'?2:4;
    const version=mesh.geometry.attributes[attr].version;
    if(version!==split[field]+1)for(const other of split.cells)other.dirty|=mask;
    c.dirty|=mask;split[field]=version;
  }
  const updates=Array.from({length:8},(_,mask)=>['position','color','uv'].filter((_,i)=>mask&(1<<i)));
  function compact(c,source){
    const fresh=!c.g;
    if(!fresh&&!c.dirty)return c.g;
    if(fresh){
      const indices=c.n<65535?new Uint16Array(c.count):new Uint32Array(c.count);
      const attributes={};
      for(const k of ['position','normal','color','uv']){
        const n=source.attributes[k].itemSize;
        attributes[k]=new THREE.BufferAttribute(new Float32Array(n*c.n),n);
      }
      c.g={attributes,index:new THREE.BufferAttribute(indices,1)};
    }
    const a=c.g.attributes,idx=c.g.index.array,src=source.index?.array;
    let base=0,at=0;
    const keys=fresh?['position','normal','color','uv']:updates[c.dirty];
    for(const r of c.runs){
      for(const k of keys){
        const n=a[k].itemSize,d=source.attributes[k].array;
        a[k].array.set(d.subarray(r.start*n,(r.start+r.count)*n),base*n);
      }
      if(fresh){
        const delta=base-r.start;
        if(src)for(let i=r.index,end=i+r.length;i<end;i++)idx[at++]=src[i]+delta;
        else for(let i=0;i<r.count;i++)idx[at++]=base+i;
      }
      base+=r.count;
    }
    // The source's off-map sentinel must not inflate the shadow caster AABB.
    if(fresh||c.dirty&1){
      const p=a.position.array,lo=c.bounds.min;
      for(let i=1;i<p.length;i+=3)if(p[i]===-420){p[i-1]=lo.x;p[i]=lo.y;p[i+1]=lo.z;}
    }
    if(!fresh)for(const k of keys)a[k].needsUpdate=true;
    c.dirty=0;
    return c.g;
  }
  // 对不透光的中景墙计算视锥。只在目标整个包围盒都落在同一面墙背后时剔除。
  // 不从近景窗洞、切除过的立面或中空停车楼推测遮挡。
  const cover=[],cameraPoint=new THREE.Vector3();
  let camera=null,count=0;
  const decks=[],ports=[];
  let enclosure=null;
  const axes=['x','y','z'];
  // t 表示镜头到目标包围盒的比例。在同一个 t 上，三个方向都必须能穿过开口。
  // 只排除整盒都无法穿过任一开口的批次。检查阴影时调用方传入完整投影扫掠盒。
  function reaches(box,port,p){
    let near=0,far=1;
    for(const k of axes){
      const a=box.min[k]-p[k],b=box.max[k]-p[k];
      const u=port.min[k]-p[k],v=port.max[k]-p[k];
      if(a>0)far=Math.min(far,v/a);
      else if(a<0)near=Math.max(near,v/a);
      else if(v<0)return false;
      if(b>0)near=Math.max(near,u/b);
      else if(b<0)far=Math.min(far,u/b);
      else if(u>0)return false;
      if(near>far)return false;
    }
    return true;
  }
  function insideRoom(room,view){
    if(!camera||camera.isOrthographicCamera)return;
    if(!room.inside.containsPoint(cameraPoint)&&!room.upper?.containsPoint(cameraPoint))return;
    enclosure=room;
    ports.length=0;
    // 先淘汰完全位于画面外的开口，再看目标是否有任何部分能从开口看到。
    for(const port of room.ports)if(view.intersectsBox(port))ports.push(port);
  }
  function enclosed(eye){return eye===camera&&!!enclosure;}
  function outsideView(box){
    if(enclosure.bounds.intersectsBox(box))return false;
    for(const port of ports)if(reaches(box,port,cameraPoint))return false;
    return true;
  }
  // 只登记实际铺设的凸楼板。梯井由建模时的裁切保留，不使用建筑外包矩形。
  function slab(points){
    const box=new THREE.Box3(),center=new THREE.Vector3();
    for(const [x,y,z] of points)box.expandByPoint(center.set(x,y,z));
    center.set(0,0,0);
    for(const [x,y,z] of points)center.add(new THREE.Vector3(x,y,z));
    center.divideScalar(points.length);
    const edges=[];
    let prev=points.at(-1);
    for(const next of points){
      const [x,,z]=prev,dx=next[0]-x,dz=next[2]-z;
      prev=next;
      const length=Math.hypot(dx,dz);
      if(length<.0001)continue;
      const k=Math.sign(dx*(center.z-z)-dz*(center.x-x))/length;
      edges.push({x,z,a:-dz*k,c:dx*k,b:0});
    }
    return {box,y:center.y,edges};
  }
  function blockSlab(s,view){
    if(!camera||camera.isOrthographicCamera||!view.intersectsBox(s.box))return;
    const p=cameraPoint,d=s.y-p.y;
    if(Math.abs(d)<.27||s.edges.length<3)return;
    for(const e of s.edges)e.b=(e.a*(p.x-e.x)+e.c*(p.z-e.z)-.025)/d;
    decks.push(s);
  }
  function behindSlab(s,lo,hi,p){
    if(s.y>p.y?lo.y<=s.y+.08:hi.y>=s.y-.08)return false;
    // 取每个视锥侧面最不利的角，完全在板内才算遮住。
    for(const {a,b,c} of s.edges)
      if(a*((a>0?lo:hi).x-p.x)+b*((b>0?lo:hi).y-p.y)+c*((c>0?lo:hi).z-p.z)<=0)return false;
    return true;
  }
  // 四个水平方向分别以横向斜率分列。墙只写完全覆盖的列，目标则检查
  // 碰到的每一列。不同墙可拼接遮挡，任何细缝或越过屋顶的部分都保留。
  const scale=512,half=scale*1.5,width=2*half;
  // Thin props can win the nearest-depth test without covering a full
  // facade. Keep both witnesses from the original street pass intact.
  const layerSize=4*width;
  const depth=new Float64Array(2*layerSize),bottom=new Float64Array(depth.length),top=new Float64Array(depth.length);
  let hasDetails=false;
  // A low shop wall can be closer than a tower. Keep the highest
  // uninterrupted silhouette that crosses eye level as a second witness.
  // Never mix the height of one wall with the depth or sill of another.
  const skylineDepth=new Float64Array(depth.length);
  const skylineBase=new Float64Array(depth.length),skylineTop=new Float64Array(depth.length);
  let nearPlane=null,hasWalls=false;
  function beginFrame(eye,view){
    camera=eye;count=0;decks.length=0;enclosure=null;
    if(eye)cameraPoint.copy(eye.position);
    // 与城市全景模式一致。俯瞰时保留原有视锥、楼板和独立墙面测试，
    // 不用街道视角的墙列分别裁切楼身、退台和楼冠。
    nearPlane=eye?.isPerspectiveCamera&&view&&eye.position.y<=14?view.planes[5]:null;
    hasWalls=false;hasDetails=false;
    if(nearPlane){
      depth.fill(Infinity,0,layerSize);
      skylineTop.fill(-Infinity,0,layerSize);
    }
  }
  function writeWall(side,near,far,left,right,low,high){
    if(far<=.5)return;
    // 正面完全覆盖的列可以按前沿深度判断，斜看时露出的侧面仍用
    // 最远深度。宽楼紧靠街角时，后沿可能比实际挡住视线的面远几十米。
    if(near>.5&&far-near>1)writeWall(side,near,near,left,right,low,high);
    near=Math.max(.5,near);
    const start=Math.max(-half,Math.ceil(scale*left/(left<0?near:far)));
    const end=Math.min(half,Math.floor(scale*right/(right>0?near:far)));
    if(start>=end)return;
    // 对墙体从近到远的所有深度取垂直投影的交集。记录最远深度，
    // 即使只擦过墙角，也能保证被剔除的目标整体在墙后。
    const lo=low/(low>0?near:far),hi=high/(high<0?near:far);
    if(lo>=hi)return;
    const base=side*width+half;
    for(let i=base+start;i<base+end;i++){
      if(lo<0&&hi>skylineTop[i]){
        skylineDepth[i]=far;skylineBase[i]=lo;skylineTop[i]=hi;
      }
      if(depth[i]<=far)continue;
      depth[i]=far;bottom[i]=lo;top[i]=hi;
    }
    hasWalls=true;
  }
  function detailWall(box){
    if(!nearPlane||enclosure)return;
    if(!hasDetails){
      depth.fill(Infinity,layerSize);
      skylineTop.fill(-Infinity,layerSize);
      hasDetails=true;
    }
    wall(box,0,0,4);
  }
  function wall(box,nx=0,nz=0,offset=0){
    if(!nearPlane||enclosure)return;
    const {min:a,max:b}=box,n=nearPlane.normal,p=cameraPoint;
    // 单面薄墙只取实际朝向镜头的一面。背面和开口均不能填入遮挡列。
    if((nx||nz)&&((p.x-a.x)*nx+(p.z-a.z)*nz<=.1||p.y<=a.y||p.y>=b.y))return;
    // 近裁面穿过墙时，实际可见的墙面可能只剩一角。
    if(n.x*(n.x>0?a.x:b.x)+n.y*(n.y>0?a.y:b.y)+n.z*(n.z>0?a.z:b.z)+nearPlane.constant<.2)return;
    const x0=a.x-p.x,x1=b.x-p.x,z0=a.z-p.z,z1=b.z-p.z,y0=a.y-p.y,y1=b.y-p.y;
    writeWall(offset+0,x0,x1,z0,z1,y0,y1);
    writeWall(offset+1,-x1,-x0,z0,z1,y0,y1);
    writeWall(offset+2,z0,z1,x0,x1,y0,y1);
    writeWall(offset+3,-z1,-z0,x0,x1,y0,y1);
  }
  function behindWalls(side,near,far,left,right,low,high){
    if(near<1)return false;
    const start=Math.floor(scale*left/(left<0?near:far));
    const end=Math.ceil(scale*right/(right>0?near:far));
    if(start< -half||end>half||start>=end)return false;
    const lo=low/(low<0?near:far),hi=high/(high>0?near:far);
    const base=side*width+half;
    for(let i=base+start;i<base+end;i++){
      if(near>depth[i]&&lo>bottom[i]&&hi<top[i])continue;
      if(hi<skylineTop[i]&&near>skylineDepth[i]&&lo>skylineBase[i])continue;
      if(!hasDetails)return false;
      const j=i+layerSize;
      if(near>depth[j]&&lo>bottom[j]&&hi<top[j])continue;
      if(hi>=skylineTop[j]||near<=skylineDepth[j]||lo<=skylineBase[j])return false;
    }
    return true;
  }
  function streetCovered(box,eye){
    if(!hasWalls||camera!==eye||enclosure)return false;
    const {min:a,max:b}=box,p=cameraPoint;
    const x0=a.x-p.x-.05,x1=b.x-p.x+.05,z0=a.z-p.z-.05,z1=b.z-p.z+.05;
    const low=a.y-p.y-.05,high=b.y-p.y+.05;
    if(Math.abs(x0+x1)>Math.abs(z0+z1))
      return x0>0?behindWalls(0,x0,x1,z0,z1,low,high):behindWalls(1,-x1,-x0,z0,z1,low,high);
    return z0>0?behindWalls(2,z0,z1,x0,x1,low,high):behindWalls(3,-z1,-z0,x0,x1,low,high);
  }
  function plane(xAxis,sign,d,u0,u1,v0,v1){
    if(d<1||d>135||u1-u0<1||v1-v0<1)return;
    // 同一帧优先保留覆盖角度大的面。较小的面退化为正常提交。
    const score=(u1-u0)*(v1-v0)/(d*d+.36*(u0+u1)**2+.36*(v0+v1)**2);
    let j=Math.min(count,17);
    if(count===18&&score<=cover[17].score)return;
    const rec=cover[j]??={};
    while(j>0&&score>cover[j-1].score){cover[j]=cover[j-1];j--;}
    rec.xAxis=xAxis;rec.sign=sign;rec.d=d+.035;rec.score=score;
    rec.left=u0/d;rec.right=u1/d;rec.bottom=v0/d;rec.top=v1/d;
    cover[j]=rec;
    if(count<18)count++;
  }
  function block(box){
    if(!camera||camera.isOrthographicCamera)return;
    wall(box);
    const lo=box.min,hi=box.max,p=cameraPoint;
    const x0=lo.x-p.x,x1=hi.x-p.x,z0=lo.z-p.z,z1=hi.z-p.z,y0=lo.y-p.y,y1=hi.y-p.y;
    if(x0>0)plane(true,1,x0,z0,z1,y0,y1);
    else if(x1<0)plane(true,-1,-x1,z0,z1,y0,y1);
    if(z0>0)plane(false,1,z0,x0,x1,y0,y1);
    else if(z1<0)plane(false,-1,-z1,x0,x1,y0,y1);
  }
  function covered(box,eye){
    if(eye!==camera)return false;
    if(enclosure&&outsideView(box))return true;
    if(streetCovered(box,eye))return true;
    if(!count&&!decks.length)return false;
    const lo=box.min,hi=box.max,p=cameraPoint;
    for(const s of decks)if(behindSlab(s,lo,hi,p))return true;
    const x0=lo.x-p.x,x1=hi.x-p.x,z0=lo.z-p.z,z1=hi.z-p.z,y0=lo.y-p.y,y1=hi.y-p.y;
    for(let i=0;i<count;i++){
      const a=cover[i];
      const l=a.xAxis?x0:z0,r=a.xAxis?x1:z1;
      const near=a.sign>0?l:-r;
      if(near<=a.d)continue;
      const far=a.sign>0?r:-l;
      // 角点满足全部四个半空间的最坏情形，才可能整块不可见。
      if(y0<a.bottom*(a.bottom>0?far:near)||y1>a.top*(a.top<0?far:near))continue;
      const left=a.xAxis?z0:x0,right=a.xAxis?z1:x1;
      if(left>a.left*(a.left>0?far:near)&&right<a.right*(a.right<0?far:near))return true;
    }
    return false;
  }
  return {register,registerPlots,registerRoom,changed,compact,beginFrame,block,wall,detailWall,slab,blockSlab,insideRoom,enclosed,covered,streetCovered};
})();
