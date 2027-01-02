// 雨丝最远伸到镜头前 6.6 + 9.5 米。以世界坐标对齐网格，留出移动余量，
// 转身不重采样。每列只需要从天空往下遇到的第一层，桥上和桥下仍共用室外光照。
const RainCover=(()=>{
  const span=40,step=.25,size=span/step;
  let heights=new Array(size*size),previous=null;
  let left,top,serial,roads,rail,replaced,overhangs,dirty=false;
  function paint(x0,z0,x1,z1,height){
    if(x1<=left||z1<=top||x0>=left+span||z0>=top+span)return;
    const l=Math.max(0,Math.floor((x0-left)/step)),r=Math.min(size,Math.ceil((x1-left)/step));
    const t=Math.max(0,Math.floor((z0-top)/step)),b=Math.min(size,Math.ceil((z1-top)/step));
    for(let j=t;j<b;j++)for(let i=l;i<r;i++){
      const y=typeof height==='number'?height:height(left+(i+.5)*step,top+(j+.5)*step);
      const index=j*size+i;
      if(y>heights[index])heights[index]=Math.round(y*100)/100;
    }
  }
  function buildings(){
    for(const s of W3.slabs)paint(s.x-s.hw,s.z-s.hd,s.x+s.hw,s.z+s.hd,s.high);
    for(const a of W3.overhangs){
      const alongX=Math.abs(a.x-a.owner.x-.5)<.5;
      const depth=a.key.ov==='awning'?.27:.21;
      const rx=alongX?.49:depth,rz=alongX?depth:.49;
      paint(a.x-rx,a.z-rz,a.x+rx,a.z+rz,1.7);
    }
    for(const b of CITY3D.allBuildings){
      if(b.x1+4<left||b.y1+4<top||b.x0-3>left+span||b.y0-3>top+span||
         BuildingDamage.ruined(b.id)||replaced?.includes(b.id))continue;
      const model=CB3.buildingAt(b.id),shell=CBAY.shellFor(b.id);
      const roof=RoofPlan.small(b)||model?.rooftop;
      const damaged=BuildingDamage.states.has(b.id);
      const highest=b.floors?.at(-1);
      paint(b.x0,b.y0,b.x1+1,b.y1+1,(x,z)=>{
        if(damaged&&BuildingDamage.roofMissing(b,x,z))return 0;
        if(roof)return roof.shape(x,z);
        if(model&&!FacadeShape.pointInPoly(x,z,model.poly))return 0;
        if(CITY3D.buildingAt(x,z)!==b)return 0;
        return highest?.program==='roof'?highest.y:b.height;
      });
      // 入口雨棚伸出地契。街屋各段会按街具和道路净距裁短。
      if(model?.front){
        const e=model.entranceEdge;
        const f=b.complex?{x:e.mx,z:e.mz,width:e.len,projection:1.75,canopy:2.84}:model.front;
        const x=f.x+e.nx*f.projection/2,z=f.z+e.nz*f.projection/2;
        const rx=(Math.abs(e.nx)*f.projection+Math.abs(e.nz)*f.width)/2;
        const rz=(Math.abs(e.nz)*f.projection+Math.abs(e.nx)*f.width)/2;
        paint(x-rx,z-rz,x+rx,z+rz,f.canopy+.065);
      }
      if(shell?.awnings)for(const a of shell.awnings)
        paint(a.x-a.rx,a.z-a.rz,a.x+a.rx,a.z+a.rz,a.y);
    }
  }
  function bridges(){
    // 沿用铺装三角形的分桶和插值，保留匝道横坡、交叠路面及真实断口。
    RoadSurface.visitDeckTiles(left,top,left+span,top+span,(id,x,z,width)=>{
      paint(x,z,x+width,z+width,(u,v)=>{
        const y=CR3.deckYAt(id,u,v);
        return y!=null&&!RoadCuts.gap(u,v,y)?y:0;
      });
    });
    for(const {b,x0,z0,x1,z1} of RoadSurface.lowerSpans){
      paint(x0,z0,x1,z1,(x,z)=>{
        const s=b.along(x,z);
        if(!b.onSpan(s)||Math.abs(b.across(x,z))>b.half)return 0;
        const y=b.height(s);
        return RoadCuts.gap(x,z,y)?0:y;
      });
    }
  }
  function railways(){
    for(const line of CITY3D.railways){
      if(line.underground)continue;
      for(let i=1;i<line.points.length;i++){
        const a=line.points[i-1],b=line.points[i];
        if(a.s>=line.drawEnd)break;
        if(b.s<(line.portal||0)||Math.max(a.y,b.y)<=0||
           Math.max(a.x,b.x)<left-9||Math.min(a.x,b.x)>left+span+9||
           Math.max(a.z,b.z)<top-9||Math.min(a.z,b.z)>top+span+9)continue;
        const mid=(a.s+b.s)/2,len=b.s-a.s;
        const r=line.stations.some(s=>Math.abs(s.s-mid)<CITY3D.railSection.half)?
          CITY3D.railSection.wall:CITY3D.railSection.bedWidth/2+RailSection.spread(line,mid);
        paint(Math.min(a.x,b.x)-r,Math.min(a.z,b.z)-r,Math.max(a.x,b.x)+r,Math.max(a.z,b.z)+r,(x,z)=>{
          const dx=b.x-a.x,dz=b.z-a.z,u=x-a.x,v=z-a.z;
          const d=(u*dx+v*dz)/len;
          if(d<-.1||d>len+.1||a.s+d>line.drawEnd||Math.abs(v*dx-u*dz)>r*len||
             BAYTRACK.gapAt(line,a.s+d))return 0;
          return a.y+(b.y-a.y)*d/len;
        });
      }
    }
  }
  function update(x,z){
    const valid=left!==undefined&&serial===Tide.damageSerial&&roads===RoadCuts.revision&&
      rail===BAYTRACK.passageRevision&&replaced===Tide.replacedBuildings&&overhangs===W3.overhangs.length;
    if(valid&&Math.abs(x-left-span/2)<3&&Math.abs(z-top-span/2)<3)return;
    // 只复用完全相同的世界网格。遮挡物变化时两个机位同时失效。
    const nextLeft=Math.round(x)-span/2,nextTop=Math.round(z)-span/2;
    if(valid){
      const spare=previous;
      previous={left,top,heights};
      left=nextLeft;top=nextTop;
      heights=spare?.heights??new Array(size*size);
      if(spare&&left===spare.left&&top===spare.top){
        dirty=true;
        return;
      }
    }else{
      previous=null;
      left=nextLeft;top=nextTop;
    }
    serial=Tide.damageSerial;roads=RoadCuts.revision;rail=BAYTRACK.passageRevision;
    replaced=Tide.replacedBuildings;
    overhangs=W3.overhangs.length;
    heights.fill(0);
    buildings();
    bridges();
    railways();
    dirty=true;
  }
  function sheltered(x,y,z){
    const i=Math.floor((x-left)/step),j=Math.floor((z-top)/step);
    return i>=0&&i<size&&j>=0&&j<size&&heights[j*size+i]>Math.max(0,y+.08);
  }
  // 与原始数组相同的高度，不量化。连续平面仅传结束下标和高度。
  function packCover(){
    const {left,top,span,size,heights}=this,runs=[];
    for(let i=0;i<heights.length;){
      const y=heights[i++];
      while(i<heights.length&&heights[i]===y)i++;
      runs.push(i,y);
      if(runs.length>=heights.length/4)return {left,top,span,size,heights};
    }
    return {left,top,span,size,runs};
  }
  function submit(rain,x,z){
    update(x,z);
    if(!dirty)return;
    rain.cover={left,top,span,size,heights:heights.slice(),toJSON:packCover};
    dirty=false;
  }
  return {update,submit,sheltered,reset(){left=undefined;}};
})();
