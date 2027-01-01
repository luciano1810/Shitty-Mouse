function roadBatches(city,plan,chunkList,stats,barriers,indexTops,cityPart,CHUNK,materials,indexLamp){
  const {mats}=materials;
  const {clamp}=CityMath;
  const {CAR, footprint, rectFace, streetFaces}=RoadSurface;
  const CHUNKS_X=Math.ceil(plan.COLS/CHUNK),CHUNKS_Y=Math.ceil(plan.ROWS/CHUNK);
  const chunkByKey=new Map(),streetSurfaces=new Map();
  const baseGroup=new THREE.Group();
  const binding={guard:null};
  /* ---------- 几何桶 ---------- */
  function Bucket(){
    this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = [];
  }
  Bucket.prototype.count = function(){ return this.pos.length / 3; };
  Bucket.prototype.quad = function(p1, p2, p3, p4, n, uv, col){
    CITYPARTS.mark(this,this.pos.length);
    const b = this.pos.length / 3;
    const ps = [p1, p2, p3, p4];
    for (let i = 0; i < 4; i++){
      const p = ps[i];
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0], n[1], n[2]);
      this.uv.push(uv[i * 2], uv[i * 2 + 1]);
      this.col.push(col[0], col[1], col[2]);
    }
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  Bucket.prototype.tri = function(p1, p2, p3, n, col){
    CITYPARTS.mark(this,this.pos.length);
    const b = this.pos.length / 3;
    const ps = [p1, p2, p3];
    for (let i = 0; i < 3; i++){
      const p = ps[i];
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0], n[1], n[2]);
      this.uv.push(p[3]??0,p[4]??0);
      this.col.push(col[0], col[1], col[2]);
    }
    this.idx.push(b, b + 1, b + 2);
  };

  // 护栏仍在原来的合批网格内。只记录各段的顶点范围，撞断时局部收起。
  function guardRange(b,first){
    const rail=binding.guard;
    if(!rail)return;
    // 同一根梁的正反面共用断裂状态与碰撞体。
    if(rail.first==null){
      rail.first=first;
      (b.guards??=[]).push(rail);
    }
    rail.end=b.pos.length;
  }
  Bucket.prototype.geometry = function(){
    const g=MeshKit.geometry({position:this.pos,normal:this.nor,uv:this.uv,color:this.col,
      index:MeshKit.indices(this.idx,this.pos.length/3),box:true});
    CITYPARTS.finish(this,g.attributes.position);
    if(this.guards)for(const a of this.guards){
      a.attr=g.attributes.position;
      a.family='guardrail';
      barriers.push(a);
      cityPart(a.x,a.z,a.len ? .08 : .17,a.len||.17,a.low??a.y,a.height??1.06,a.yaw||0,false,a);
    }
    return g;
  };

  /* 带朝向的盒子（护栏、匝道、斜向梁） */
  function addOrientedBox(bucket, cx, cz, len, wid, y0, y1, angle, col, uvScale){
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const ax = [ca, sa], pv = [-sa, ca];
    const hl = len / 2, hw = wid / 2, s = uvScale || 4;
    const P = (u, v) => [cx + ax[0] * u + pv[0] * v, cz + ax[1] * u + pv[1] * v];
    const neg = P(-hl, -hw), pos = P(hl, -hw), pos2 = P(hl, hw), neg2 = P(-hl, hw);
    // 顶面朝上、底面朝下，桥墩盖梁和雨箅的两面都按实际宽度展开。
    bucket.quad([neg[0], y1, neg[1]], [neg2[0], y1, neg2[1]], [pos2[0], y1, pos2[1]], [pos[0], y1, pos[1]], [0, 1, 0],
      [0, 0, 0, wid/s, len/s, wid/s, len/s, 0], col);
    bucket.quad([neg2[0], y0, neg2[1]], [neg[0], y0, neg[1]], [pos[0], y0, pos[1]], [pos2[0], y0, pos2[1]], [0, -1, 0],
      [0, wid/s, 0, 0, len/s, 0, len/s, wid/s], col);
    const nx = ax[0], nz = ax[1], px = pv[0], pz = pv[1];
    bucket.quad([pos[0], y0, pos[1]], [pos[0], y1, pos[1]], [pos2[0], y1, pos2[1]], [pos2[0], y0, pos2[1]], [nx, 0, nz],
      [0, y0 / s, 0, y1 / s, wid / s, y1 / s, wid / s, y0 / s], col);
    bucket.quad([neg[0], y0, neg[1]], [neg2[0], y0, neg2[1]], [neg2[0], y1, neg2[1]], [neg[0], y1, neg[1]], [-nx, 0, -nz],
      [0, y0 / s, wid / s, y0 / s, wid / s, y1 / s, 0, y1 / s], col);
    bucket.quad([neg2[0], y0, neg2[1]], [pos2[0], y0, pos2[1]], [pos2[0], y1, pos2[1]], [neg2[0], y1, neg2[1]], [px, 0, pz],
      [0, y0 / s, len / s, y0 / s, len / s, y1 / s, 0, y1 / s], col);
    bucket.quad([neg[0], y0, neg[1]], [neg[0], y1, neg[1]], [pos[0], y1, pos[1]], [pos[0], y0, pos[1]], [-px, 0, -pz],
      [0, y0 / s, 0, y1 / s, len / s, y1 / s, len / s, y0 / s], col);
  }
  function chunkKey(cx, cz){ return cx + ',' + cz; }

  function ensureChunk(cx, cz){
    const key = chunkKey(cx, cz);
    let ch = chunkByKey.get(key);
    if (!ch){
      ch = {
        cx, cz, key,
        walk: new Bucket(),paint:new Bucket(),mark:new Bucket(),sign:new Bucket(),
        group: null, meshes: []
      };
      chunkByKey.set(key, ch);
      chunkList.push(ch);
    }
    return ch;
  }

  function bucketOf(cx, cz, name){
    const ch = ensureChunk(cx, cz);
    return ch[name];
  }
  function streetBucket(x,z,name){
    const key=name+':'+Math.floor(x/160)+','+Math.floor(z/160);
    let b=streetSurfaces.get(key);
    if(!b){b=new Bucket();b.surface=name;streetSurfaces.set(key,b);}
    return b;
  }
  // 一块网格可以同时含主线和数条相交的匝道。按原始线路分段记下索引范围，
  // 不拆网格、不多发绘制调用，亦不把上下两条路按平面坐标合并。
  function routeRange(b,road){
    const list=(b.routes??=[]);
    if(list.at(-1)?.road!==road)list.push({road,first:b.idx.length});
  }
  function indexRoutes(b,geo,surface){
    for(let k=0;k<b.routes.length;k++){
      const {first,road}=b.routes[k];
      indexTops(geo,surface,first,b.routes[k+1]?.first??geo.index.count,road);
    }
  }
  function finishStreetSurfaces(){
    for(const [key,b] of streetSurfaces){
      if(!b.count())continue;
      // 地形的 paint 是路缘及过街铺面，分块小物件的 paint 才是金属护栏和灯柱。
      const geo=b.geometry(),mesh=new THREE.Mesh(geo,b.surface==='paint'?mats.curb:mats[b.surface]);
      if(b.routes)indexRoutes(b,geo,b.surface);
      else if(b.surface!=='deck')indexTops(geo,b.surface,0,geo.index.count,null);
      mesh.name='cityroads:street:'+key;
      mesh._tideBox=true;
      mesh.matrixAutoUpdate=false;mesh.updateMatrix();
      mesh.receiveShadow=true;
      baseGroup.add(mesh);
      stats.triangles+=geo.index.count/3;
    }
    // 门前通道与步道的裁切轮廓到此已完成使命，避免在三角面索引之外
    // 再为整座城市保留一套步道。街具和桥墩仍需查询行车道边界。
    for(const [key,list] of streetFaces){
      let count=0;
      for(const face of list)if(face.kind===CAR)list[count++]=face;
      if(count)list.length=count;
      else streetFaces.delete(key);
    }
  }
  function trimFrontage(bucket,points,n,uv,col,cuts){
    let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
    for(const [x,,z] of points){
      x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);
    }
    let lots;
    for(let z=Math.floor(z0);z<z1;z++)for(let x=Math.floor(x0);x<x1;x++){
      if(x>=0&&z>=0&&x<plan.COLS&&z<plan.ROWS&&!plan.buildingMask[z*plan.COLS+x])continue;
      const b=city.buildingAt(x,z);
      if(b)(lots??=new Set()).add(b);
    }
    if(!lots&&!cuts)return false;
    let pieces=[points.map((p,i)=>[...p,uv[2*i],uv[2*i+1]])];
    if(lots)for(const b of lots)pieces=plan.subtractFace(pieces,
      b.airport&&b.footprint?.length===4?footprint(b.footprint):rectFace(b.x0,b.y0,b.x1+1,b.y1+1));
    if(cuts)for(const clip of cuts){
      if(!pieces.length)break;
      if(clip.x0>=x1-.00001||clip.x1<=x0+.00001||clip.z0>=z1-.00001||clip.z1<=z0+.00001)continue;
      pieces=plan.subtractFace(pieces,clip);
    }
    if(!pieces.length)stats.stripSkipped++;
    for(const p of pieces)for(let i=2;i<p.length;i++)bucket.tri(p[0],p[i-1],p[i],n,col);
    return true;
  }
  function addChunkQuad(name,p1,p2,p3,p4,n,uv,col,midX,midZ,frontage=false,cuts=null){
    const b=streetBucket(midX,midZ,name);
    if(frontage&&trimFrontage(b,[p1,p2,p3,p4],n,uv,col,cuts))return;
    b.quad(p1,p2,p3,p4,n,uv,col);
  }
  function addOrientedRect(name, cx, cz, len, wid, y0, y1, angle, col, uvScale, profile){
    const owner=CITYPARTS.current();
    if(owner && y1-y0>1 && len<1.35 && wid<1.35)
      (owner.feet??=[]).push({x:cx,z:cz,r:Math.max(len,wid)*.5});
    if(name==='walk' && y0<.22 && y1>.42)
      cityPart(cx,cz,len,wid,y0,y1-y0,-angle);
    const b = name==='mark'?streetBucket(cx,cz,name):bucketOf(
      clamp(Math.floor(cx / CHUNK), 0, CHUNKS_X - 1),
      clamp(Math.floor(cz / CHUNK), 0, CHUNKS_Y - 1),
      name
    );
    const first=b.pos.length;
    // Split the render section only after registering the original support
    // footprint, height and damage owner exactly once.
    if(profile==='shaft'&&y1-y0>.7){
      addOrientedBox(b,cx,cz,len,wid,y0,y0+.29,angle,[.24,.26,.26],uvScale);
      // Set a narrow reveal below the crosshead and above the plinth.
      addOrientedBox(b,cx,cz,len*.90,wid*.90,y0+.29,y0+.336,angle,[.17,.18,.19],uvScale);
      addOrientedBox(b,cx,cz,len*.94,wid*.94,y0+.336,y1-.243,angle,col,uvScale);
      addOrientedBox(b,cx,cz,len*.966,wid*.966,y1-.243,y1-.17,angle,[.37,.38,.365],uvScale);
      addOrientedBox(b,cx,cz,len,wid,y1-.17,y1,angle,[.17,.21,.22],uvScale);
    }else addOrientedBox(b, cx, cz, len, wid, y0, y1, angle, col, uvScale);
    guardRange(b,first);
  }
  function addBridgeQuad(name, p1, p2, p3, p4, n, uv, col, midX, midZ){
    const cx = clamp(Math.floor(midX / CHUNK), 0, CHUNKS_X - 1);
    const cz = clamp(Math.floor(midZ / CHUNK), 0, CHUNKS_Y - 1);
    const ch = ensureChunk(cx, cz);
    const first=ch[name].pos.length;
    ch[name].quad(p1, p2, p3, p4, n, uv, col);
    guardRange(ch[name],first);
  }
  function addDeckFace(name,p1,p2,p3,p4,n,uv,col,midX,midZ,road=null){
    const b=streetBucket(midX,midZ,name);
    if(road)routeRange(b,road);
    b.quad(p1,p2,p3,p4,n,uv,col);
  }
  // 灯罩与灯位一起登记。光心在下表面外，灯柱被撞断时与同一批顶点一起熄灭。
  const glowBucket=new Bucket();
  function addLamp(x,z,ground,angle,len,wid,low,high,c){
    const bottom=ground+low;
    addOrientedBox(glowBucket,x,z,len,wid,bottom,ground+high,angle,c,2);
    indexLamp({x,y:bottom-.035,z,c,owner:CITYPARTS.current(),ground});
    stats.lamps++;
  }
  return {Bucket, CHUNKS_X, CHUNKS_Y, addLamp, addBridgeQuad, addChunkQuad, addDeckFace, addOrientedRect,
    baseGroup, binding, bucketOf, finishStreetSurfaces, glowBucket, streetBucket};
}
