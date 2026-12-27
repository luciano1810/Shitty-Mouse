function bayWayfinding({unit,root,chunks,mode}){
  // 同一张 2048 图集记录多块静态标牌，几何按 52m 空间块切分并纳入 chunks 视距裁剪，
  // 确保任何车站牌或高架路牌都严格先于其依附的站房/门架结构隐藏，绝不悬空飘在天上。
  let sheet=null;
  function panel(text,sub,p,dx,dz,w,h,bg,ink='#fff7de',house=null,frontOnly=false){
    const cw=house?200:512,ch=house?56:168,cols=house?10:4;
    if(!sheet || sheet.count===cols*Math.floor(2048/ch)){
      finishSheet();
      const cv=inkCanvas(2048,2048);
      sheet={cv,g:cv.getContext('2d'),count:0,bins:new Map()};
    }
    const {g,bins}=sheet;
    const kx=Math.floor(p.x/unit),kz=Math.floor(p.z/unit),bkey=kx+','+kz;
    let sbin=bins.get(bkey);
    if(!sbin){
      sbin={kx,kz,uv:[],pos:[],idx:[],range:118};
      bins.set(bkey,sbin);
    }
    const pRange=mode.group==='bridge'?275:mode.group?220:118;
    if(pRange>sbin.range)sbin.range=pRange;
    const {uv,pos,idx}=sbin;
    CITYPARTS.mark(sbin,pos.length);
    const n=sheet.count++,x=(n%cols)*cw,y=Math.floor(n/cols)*ch;
    // Fit the artwork inside its atlas cell at the physical panel aspect.
    const aw=house?cw-6:Math.min(cw-6,(ch-6)*w/h),ah=house?ch-6:aw*h/w;
    g.save();g.translate(x,y);
    g.fillStyle=bg;g.fillRect(0,0,cw,ch);
    if(house){
      g.lineWidth=2;g.strokeStyle=ink;g.strokeRect(5,5,cw-10,ch-10);
      g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';
      g.font='bold 31px "PingFang SC","Microsoft YaHei",sans-serif';
      g.fillText(text,cw/2,ch/2,cw-22);
    }else{
      g.lineWidth=Math.max(1,ah*.021);g.strokeStyle=ink;
      const pad=ah*.04;
      g.strokeRect((cw-aw)/2+pad,(ch-ah)/2+pad,aw-2*pad,ah-2*pad);
      g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';
      const line=(s,at,size)=>{
        const units=Array.from(s).reduce((n,c)=>n+(c.charCodeAt(0)<128?.62:1),0);
        const px=Math.floor(Math.min(ah*size,(aw-4*pad)/Math.max(1,units)));
        g.font='bold '+px+'px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText(s,cw/2,ch/2+ah*at);
      };
      line(text,sub?-.135:0,sub?.42:.58);
      if(sub)line(sub,.235,.206);
    }
    g.restore();
    const len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;
    for(const side of house||frontOnly?[1]:[-1,1]){
      const start=pos.length/3;
      for(const j of [-1,1])for(const k of [-1,1]){
        pos.push(p.x+side*(dx*.038+dz*w*.5*k),p.y+j*h*.5,p.z+side*(dz*.038-dx*w*.5*k));
        uv.push((x+cw/2+k*aw/2)/2048,1-(y+ch/2-j*ah/2)/2048);
      }
      idx.push(start,start+1,start+2,start+1,start+3,start+2);
      if(house){
        house.plate={offset:start*3,vertices:pos.slice(-12)};
        (sbin.plates||=[]).push(house.plate);
      }
    }
  }
  function finishSheet(){
    if(!sheet)return;
    const tex=new THREE.CanvasTexture(sheet.cv);
    tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;tex._releaseCanvas=true;
    const mat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
    for(const sbin of sheet.bins.values()){
      if(!sbin.idx.length)continue;
      const geo=MeshKit.geometry({position:sbin.pos,uv:sbin.uv,index:sbin.idx,box:true,sphere:false});
      CITYPARTS.finish(sbin,geo.attributes.position);
      for(const plate of sbin.plates||[])plate.attr=geo.attributes.position;
      const mesh=new THREE.Mesh(geo,mat);
      mesh.name='bay:wayfinding:'+sbin.kx+','+sbin.kz;
      mesh.matrixAutoUpdate=false;mesh.updateMatrix();
      root.add(mesh);
      const bx=geo.boundingBox.clone().expandByScalar(.08);
      chunks.push({mesh,x:(sbin.kx+.5)*unit,z:(sbin.kz+.5)*unit,bounds:bx,sweepBounds:bx,range:sbin.range});
    }
    sheet=null;
  }
  return {panel,finishSheet};
}
