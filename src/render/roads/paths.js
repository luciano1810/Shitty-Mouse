function roadPaths(city,plan,stats,palette,batches,strips){
  const {Y_BASE, hexRGB}=palette;
  const {addChunkQuad, streetBucket}=batches;
  const {addPolyStrip, gradeNormal}=strips;
  const {lerp}=CityMath;
  const {NEW_X, NEW_Y, PAINT_LIFT}=RoadDesign;
  const {ENTRY, WALK, carriageAt, indexFace, lowerSpans, onFace}=RoadSurface;
  // b.path 是从门外第一格到路侧最后一格的格数。窄巷按实际空隙收宽，
  // 入口两端落在门槛和人行带轮廓上，不用矩形延伸到车流中心。
  const ENTRY_Y=.137;
  function buildEntrancePaths(){
    const entrances=new Set();
    let id=-10;
    for(const b of city.allBuildings)for(const e of b.entryPaths||[b.entrance]){
      const span=e?.span??b.path;
      if(!e||!Number.isInteger(span)||span<1||b.airport||b.marina||b.newBay||b.policeStation)continue;
      const dir=e.dir||b.dir,dx=dir==='E'?1:dir==='W'?-1:0,dz=dir==='N'?-1:dir==='S'?1:0;
      if(!dx&&!dz)continue;
      const x=e.x+.5-dx*.5,z=e.y+.5-dz*.5;
      const local=(u,v)=>({x:x+u*dx-v*dz,z:z+u*dz+v*dx});
      let half=e.half??((b.complex||b.landmark) ? .98 : b.infill ? .68 : .82);
      for(let k=0;k<span;k++){
        const tx=e.x+k*dx,tz=e.y+k*dz;
        if(half>.49&&(city.buildingAt(tx+dz,tz-dx)||city.buildingAt(tx-dz,tz+dx)))half=.49;
        if(tx<0||tz<0||tx>=plan.COLS||tz>=plan.ROWS||!plan.isNewCell(tx,tz))continue;
        const i=plan.maskIndex(tx,tz);
        if(plan.roadMask[i]||plan.buildingMask[i]||entrances.has(i))continue;
        entrances.add(i);stats.entranceCells++;
        if(!plan.walkMask[i])stats.sidewalkCells++;
      }
      const length=span+.34,owner=id--;
      const start={x,z,nx:-dz,nz:dx,d:0},end={...local(length,0),nx:-dz,nz:dx,d:length};
      const shape=plan.laneFace(start,end,-half,half),cuts=plan.surfaceCuts(shape,owner,ENTRY);
      const st=plan.styleAt(x,z);
      const top=hexRGB(st.walk).map(v=>v*1.07),trim=hexRGB(st.curb);
      const inset=half-.074;
      addPolyStrip('walk',start,end,-inset,inset,ENTRY_Y,top,2.25,ENTRY_Y,cuts);
      for(const side of [-1,1]){
        const v=side*half,w=side*inset;
        addPolyStrip('paint',start,end,Math.min(v,w),Math.max(v,w),ENTRY_Y,trim,2.25,ENTRY_Y,cuts);
        const a=local(side>0?0:length,v),q=local(side>0?length:0,v);
        addChunkQuad('paint',[a.x,Y_BASE,a.z],[q.x,Y_BASE,q.z],[q.x,ENTRY_Y,q.z],[a.x,ENTRY_Y,a.z],
          [-dz*side,0,dx*side],[0,0,length,0,length,.12,0,.12],trim,(a.x+q.x)*.5,(a.z+q.z)*.5,true,cuts);
      }
      indexFace(shape,ENTRY,owner,null,null,ENTRY_Y);
      stats.entrancePaths++;
    }
  }
  function finishQuayEdge(road,col){
    const end=road.samples.at(-1),half=road.width*.5-end.quayInset;
    const face=(lo,hi,top)=>{
      const a=plan.shorePoint(end,lo),b=plan.shorePoint(end,hi);
      addChunkQuad('paint',[a.x,Y_BASE,a.z],[a.x,top,a.z],[b.x,top,b.z],[b.x,Y_BASE,b.z],
        [end.tx,0,end.tz],[0,0,0,.1,hi-lo,.1,hi-lo,0],col,end.x,end.z,true);
    };
    face(-half,half,road.surfaceY);
    for(const side of [-1,1]){
      const inner=side*half,curb=side*(half+.2),outer=side*(half+.2+road.walk);
      face(Math.min(inner,curb),Math.max(inner,curb),end.walkY-.009);
      face(Math.min(curb,outer),Math.max(curb,outer),end.walkY);
    }
  }
  // 门前铺面登记完成后再选边。黄色虚线标出港区临时装卸段，白色短线用于接送。
  // 街尾留出掉头和过街空间，狭窄渡口巷不划停车位。
  function markQuayEnds(){
    for(const road of plan.streets){
      if(!road.quay)continue;
      const {use,room}=road.quay,half=road.width/2,y=road.surfaceY+PAINT_LIFT;
      const chalk=[.62,.61,.56],amber=[.83,.53,.12],at=d=>plan.streetSample(road,road.length-d);
      const stripe=(u,v,l,r,col)=>addPolyStrip('mark',at(v),at(u),Math.min(l,r),Math.max(l,r),y,col,1);
      const narrow=use==='walk'||road.width<4.3;
      // 停止线止于两侧路缘内，来向减速标线由疏至密。
      stripe(.54,.68,-half+.17,half-.17,chalk);
      for(const back of [2,2.85,4.05]){
        if(back+.2>room)break;
        stripe(back,back+.106,narrow?-half+.32:.2,half-.24,chalk);
      }
      const start=5.5,finish=start+(use==='loading'?5.4:4.35);
      if(narrow||finish+.45>room)continue;
      for(const side of [1,-1]){
        const pad=plan.laneFace(at(finish+.45),at(start-.45),side*(half-1.7),side*(half+.75+road.walk));
        if(plan.surfaceCuts(pad,road.index,ENTRY)?.size)continue;
        // 直接开向人行道的门没有独立引道，另留半扇门的净宽。
        if(city._entranceList.some(e=>onFace(pad,e.x+.5,e.y+.5,.85)))continue;
        const col=use==='loading'?amber:chalk,edge=side*(half-.14),inner=side*(half-1.7);
        for(const d of [start,finish-.09])stripe(d,d+.09,edge,inner,col);
        for(let d=start+.09;d<finish-.22;d+=1.12)
          stripe(d,Math.min(d+.68,finish-.09),edge,edge-side*.095,col);
        if(use==='loading')stats.quayLoading++;else stats.quayPickup++;
        break;
      }
    }
  }
  // 接送区的路缘至站台只剩 42.4 cm。横向放坡，路面一侧与过街漆齐平，
  // 靠楼一侧始终接到黑黄边带。沿路的两端渐变回正常路缘高度。
  function arrivalsKerb(a,b,half,curbCol,walkCol,cuts){
    const edge=-6.676-TIDE_INTERCHANGE.berth.lane;
    const span=edge-half,midX=(a.x+b.x)*.5,midZ=(a.z+b.z)*.5;
    const run=Math.hypot(a.x-b.x,a.z-b.z)||1;
    const corner=(p,d)=>{
      const q=plan.shorePoint(p,d);
      return [q.x,lerp(p.berthY,.1125,(d-half)/span),q.z];
    };
    const cross=(.1125-(a.berthY+b.berthY)*.5)/span;
    const rise=(b.berthY-a.berthY)*.5/run;
    const k=1/Math.hypot(1,cross,rise);
    const normal=[-k*(cross*a.nx+rise*a.tx),k,-k*(cross*a.nz+rise*a.tz)];
    const uv=[0,a.d,span,a.d,span,b.d,0,b.d];
    const band=(name,start,end,col)=>addChunkQuad(name,corner(a,start),corner(a,end),
      corner(b,end),corner(b,start),normal,uv,col,midX,midZ,true,cuts);
    band('paint',half,half+.20,curbCol);
    band('walk',half+.20,edge,walkCol);
    const l=corner(b,half),r=corner(a,half);
    addChunkQuad('paint',[l[0],Y_BASE,l[2]],[r[0],Y_BASE,r[2]],r,l,
      [-a.nx,0,-a.nz],[0,0,run,0,run,.1,0,.1],curbCol,midX,midZ,true,cuts);
  }
  function joinOldStreet(road,asphalt,walk){
    const start=road.seamStart===0;
    const p=start?road.samples[0]:road.samples.at(-1);
    const dx=start?p.tx:-p.tx,dz=start?p.tz:-p.tz;
    const inner={x:p.x-dx,z:p.z-dz},half=road.width/2;
    const point=(u,v,h)=>[inner.x+u*dx-v*dz,h,inner.z+u*dz+v*dx];
    function strip(name,l,r,left,right,h,color,scale){
      const face=[point(0,l,0),point(0,r,0),point(1,right,h),point(1,left,h)];
      if(l===r){
        streetBucket(inner.x,inner.z,name).tri(face[0],[...face[2],(right-left)/scale,1/scale],
          [...face[3],0,1/scale],gradeNormal(inner,p,0,h),color);
        return;
      }
      addChunkQuad(name,...face,gradeNormal(inner,p,0,h),
        name==='asphalt'?[0,0,1,0,1,1/scale,0,1/scale]:[0,0,(r-l)/scale,0,(right-left)/scale,1/scale,0,1/scale],
        color,inner.x+dx*.5,inner.z+dz*.5);
    }
    strip('asphalt',-1.5,1.5,-half,half,road.surfaceY,asphalt,6);
    for(const side of [-1,1]){
      // 四角的两条坡道按对角线拼合，不叠放两层人行道。
      const [x,,z]=point(1,side*2.5,0);
      const corner=dx?Math.min(z,NEW_Y-z)<.01:Math.min(x,NEW_X-x)<.01;
      const a=corner?1.5:2.5,b=corner?2.5:half+.2+road.walk;
      // 补齐坡道侧面，低机位横看路缘时不露底。
      function edge(v,w,low,sign){
        const base=point(1,w,low),top=point(1,w,p.walkY);
        streetBucket(inner.x,inner.z,'paint').tri(point(0,v,0),sign>0?base:top,sign>0?top:base,
          [-dz*sign,0,dx*sign],walk);
      }
      edge(side*1.5,side*half,road.surfaceY,-side);
      if(!corner)edge(side*a,side*b,Y_BASE,side);
      if(side<0)strip('walk',-a,-1.5,-b,-half,p.walkY,walk,2.25);
      else strip('walk',1.5,a,half,b,p.walkY,walk,2.25);
    }
  }

  /* 老街路口的横道只在外街绘制一次。 */
  function buildSeamAprons(){
    for(const road of plan.streets){
      if(road.seamStart==null)continue;
      const c=road.seamStart===0 ? .77 : road.length-.77;
      const a=plan.streetSample(road,c-.46),b=plan.streetSample(road,c+.46),p=plan.streetSample(road,c);
      const blocked=[-1,1].some(sign=>{
        const q=plan.shorePoint(p,sign*(road.width/2+.36));
        return city.isSea(q.x,q.z)||city.buildingAt(q.x,q.z)||carriageAt(q.x,q.z,road.index);
      });
      if(!blocked)for(let i=-3;i<=3;i++){
        const v=i*(road.width-.31)/7,y=road.surfaceY+PAINT_LIFT;
        addPolyStrip('mark',a,b,v-.086,v+.086,y,[.42,.415,.376],1);
      }
      stats.seamAprons++;
    }
  }

  // 桥两端实际落地节间，由路网批次裁出人行道和横街开口。
  // 桥梁主体仍由 CBAY 沿原有纵断面生成。
  function buildBridgeEnds(r){
    const bridge=city.bridges.find(b=>b.id===r.id);
    if(!bridge)return;
    const half=bridge.roadWidth/2,edge=bridge.half;
    const end=bridge.point(bridge.length);
    lowerSpans.push({b:bridge,
      x0:Math.min(bridge.x,end.x)-edge,x1:Math.max(bridge.x,end.x)+edge,
      z0:Math.min(bridge.z,end.z)-edge,z1:Math.max(bridge.z,end.z)+edge});
    const stone=hexRGB(0x9fa49e),curb=hexRGB(0xc9c9bb);
    for(const p of r.samples)p.walkY=bridge.height(p.d)+.105;
    for(const side of [-1,1])for(const [start,finish] of [[0,bridge.start],[bridge.end,r.length]]){
      const a=plan.streetSample(r,start),b=plan.streetSample(r,finish);
      const shape=plan.laneFace(a,b,side*half,side*edge);
      const cuts=plan.surfaceCuts(shape,r.index,WALK),h=bridge.height(start);
      const kerb=side*(half+.071),inn=side*(half+.142),out=side*edge;
      addPolyStrip('walk',a,b,Math.min(inn,out),Math.max(inn,out),h+.105,stone,2.25,h+.105,cuts);
      addPolyStrip('paint',a,b,kerb-.071,kerb+.071,h+.113,curb,2,h+.113,cuts);
      for(const sign of [-1,1]){
        const d=side*(sign<0?half:edge),p=plan.shorePoint(a,d),q=plan.shorePoint(b,d);
        const l=side*sign>0?p:q,t=side*sign>0?q:p;
        addChunkQuad('walk',[l.x,0,l.z],[t.x,0,t.z],[t.x,h+.105,t.z],[l.x,h+.105,l.z],
          [a.nx*side*sign,0,a.nz*side*sign],[0,0,2,0,2,.14,0,.14],stone,
          (p.x+q.x)/2,(p.z+q.z)/2,true,cuts);
      }
    }
  }
  return {arrivalsKerb, buildBridgeEnds, buildEntrancePaths, buildSeamAprons, finishQuayEdge,
    joinOldStreet, markQuayEnds};
}
