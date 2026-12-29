function bayWayfinding({unit,root,chunks}){
  // 同一张 2048 图集记录多块静态标牌，几何按 52m 空间块切分，与站房和门架一起判断视锥。
  // Keep a separate sheet for each cell size. A row of maps must not overlap the next row of signs.
  const sheets=new Map();
  function panel(text,sub,p,dx,dz,w,h,bg,ink='#fff7de',house=null,frontOnly=false){
    const artwork=typeof text==='function';
    const cw=house?200:512,ch=artwork&&w<2*h?408:house?56:168,cols=house?10:4;
    let sheet=sheets.get(ch);
    if(!sheet || sheet.count===cols*Math.floor(2048/ch)){
      if(sheet)emit(sheet);
      const cv=inkCanvas(2048,2048);
      sheet={cv,g:cv.getContext('2d'),count:0,bins:new Map()};
      sheets.set(ch,sheet);
    }
    const {g,bins}=sheet;
    const kx=Math.floor(p.x/unit),kz=Math.floor(p.z/unit),bkey=kx+','+kz;
    let sbin=bins.get(bkey);
    if(!sbin){
      sbin={kx,kz,uv:[],pos:[],idx:[]};
      bins.set(bkey,sbin);
    }
    const {uv,pos,idx}=sbin;
    CITYPARTS.mark(sbin,pos.length);
    const n=sheet.count++,x=(n%cols)*cw,y=Math.floor(n/cols)*ch;
    // Fit the artwork inside its atlas cell at the physical panel aspect.
    const aw=house?cw-6:Math.min(cw-6,(ch-6)*w/h),ah=house?ch-6:aw*h/w;
    g.save();g.translate(x,y);
    g.fillStyle=bg;g.fillRect(0,0,cw,ch);
    if(artwork){
      g.translate((cw-aw)/2,(ch-ah)/2);
      text(g,aw,ah);
    }else if(house){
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
    for(const side of artwork||house||frontOnly?[1]:[-1,1]){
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
  function emit(sheet){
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
      chunks.push({mesh,bounds:bx});
    }
  }
  function finishSheet(){
    for(const sheet of sheets.values())emit(sheet);
    sheets.clear();
  }
  return {panel,finishSheet};
}
