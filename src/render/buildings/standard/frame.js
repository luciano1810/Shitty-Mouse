// Visual sections only. The window and shop painters write their actual
// opening spans before we fill the spaces BETWEEN them, including setbacks.
// Coordinates along each edge start at x0,z0, regardless of winding.
function facadeFrame(b,W,WIN,geometry){
  const {boxC,capPoly,facadeQuad,col3}=geometry;
  const {edgeList,polyBBox}=FacadeShape;
  const {shade}=ColorHex;
  const {base,trim}=b.style;
  const runs=new Map();
  const key=(e,f)=>[e.x0,e.z0,e.x1,e.z1,f].join('/');
  const thickness=b.raw.thin?.135:.24;
  const core=b.raw.core,shafts=core&&{stairs:core.stairs,elevator:core.elevator};
  if(shafts)LANDING3.layout(shafts);
  const coreHoles=shafts?verticalOpenings(shafts,true):[];
  function opening(e,u,y,w,h){
    const id=key(e,Math.floor(y/FLOOR1_Y));
    if(!runs.has(id))runs.set(id,[]);
    runs.get(id).push({l:Math.max(0,u-w/2),r:Math.min(e.len,u+w/2),bottom:y-h/2,top:y+h/2});
  }
  // 窗洞、玻璃和室内衬墙共用同一条立面轴线。门洞只调用 opening。
  const rows=new Map();
  function pane(e,u,cy,w,h,tint,k,lit,pattern=null,office=false){
    opening(e,u,cy,w,h);
    const cx=e.x0+e.dx*u/e.len,cz=e.z0+e.dz*u/e.len,{nx,nz}=e;
    const inset=.112;
    facadeQuad(WIN,cx-nx*inset,cy,cz-nz*inset,nx,nz,w,h,null,tint,k);
    const f=Math.floor(cy/FLOOR1_Y),level=f+(b.raw.streetLevel||0);
    const story=b.raw.floors?.[level];
    if(!story||story.mezzanine||story.program==='roof')return;
    const id=key(e,f);
    if(!rows.has(id))rows.set(id,{edge:e,inset,level,base:f*FLOOR1_Y,panes:[]});
    const row=rows.get(id);
    row.panes.push({cx,cy,cz,nx,nz,w,h,inset,lit,pattern,office,base:row.base});
  }
  function floor(poly,edges,y,roof,above){
    // The gallery void and vertical cores stay open through intermediate slabs.
    // 退台的室外部分仍封顶，上层外墙内的梯井继续贯通。
    const holes=!roof?coreHoles.slice():above?coreHoles.map(([x,z,r,t])=>[
      Math.max(x,above.x0+thickness),Math.max(z,above.z0+thickness),
      Math.min(r,above.x1-thickness),Math.min(t,above.z1-thickness)
    ]).filter(([x,z,r,t])=>r>x&&t>z):[];
    if(b.raw.complex){
      const x=b.w*.5-Math.max(3,Math.floor(b.w*.32)),z=b.d*.5-Math.max(3,Math.floor(b.d*.32));
      if(x>0&&z>0){
        holes.push([b.cx-x,b.cz-z,b.cx+x,b.cz+z]);
      }
    }
    const slab=.19,bb=polyBBox(poly);
    const rect=poly.length===4&&poly.every(([x,z])=>
      (Math.abs(x-bb.x0)<1e-4||Math.abs(x-bb.x1)<1e-4)&&(Math.abs(z-bb.z0)<1e-4||Math.abs(z-bb.z1)<1e-4));
    // 同一套边界生成板面和朝向井内的封边。靠外墙的退台不能在楼外生成悬空的井壁。
    const voids=[];
    for(const [l,t,r,d] of holes){
      const x0=Math.max(l,bb.x0),x1=Math.min(r,bb.x1),z0=Math.max(t,bb.z0),z1=Math.min(d,bb.z1);
      if(x1<=x0||z1<=z0)continue;
      const loop=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
      if(!rect&&!loop.every(([x,z])=>FacadeShape.pointInPoly(x,z,poly)))continue;
      voids.push(loop);
      for(const e of edgeList(loop)){
        if(e.mx===bb.x0||e.mx===bb.x1||e.mz===bb.z0||e.mz===bb.z1)continue;
        facadeQuad(W,e.mx,y-slab/2,e.mz,-e.nx,-e.nz,e.len,slab,null,0xb99c78,.78);
      }
    }
    if(rect){
      const topCol=col3(roof?base:0xc7ac88,roof?.39:.57);
      const botCol=col3(roof?base:0xc7ac88,.71);
      slabPanels3(bb.x0,bb.z0,bb.x1,bb.z1,holes,(l,t,r,bot)=>{
        W.quad(l,y,t,l,y,bot,r,y,bot,r,y,t,0,0,1,1,...topCol,0,1,0);
        W.quad(l,y-slab,t,r,y-slab,t,r,y-slab,bot,l,y-slab,bot,0,0,1,1,...botCol,0,-1,0);
      });
    }else{
      const loops=[poly,...voids];
      const rings=loops.map(loop=>loop.map(([x,z])=>new THREE.Vector2(x,z)));
      const points=loops.flat(),faces=THREE.ShapeUtils.triangulateShape(rings[0],rings.slice(1));
      for(const sign of [-1,1]){
        const color=col3(roof?base:0xc7ac88,sign>0?(roof?.39:.57):.71),start=W.n;
        for(const [x,z] of points)W.vert(x,sign>0?y:y-slab,z,0,sign,0,0,0,...color);
        for(const [a,c,d] of faces)W.idx.push(start+a,start+(sign>0?d:c),start+(sign>0?c:d));
      }
    }
    for(const e of edges){
      facadeQuad(W,e.mx,y-slab/2,e.mz,e.nx,e.nz,e.len,slab,null,trim,.69);
      facadeQuad(W,e.mx+e.nx*.004,y-.021,e.mz+e.nz*.004,e.nx,e.nz,e.len,.03,null,trim,.39);
      // An interior drop beam caps each run of infill and is exposed at breaches.
      const tx=e.dx/e.len,tz=e.dz/e.len,inward=thickness+.084;
      let spans=[[0,e.len]];
      for(const [hl,ht,hr,hb] of coreHoles){
        let dMin=Infinity,dMax=-Infinity,uMin=Infinity,uMax=-Infinity;
        for(const [px,pz] of [[hl,ht],[hr,ht],[hr,hb],[hl,hb]]){
          const dx=px-e.x0,dz=pz-e.z0;
          const d=-dx*e.nx-dz*e.nz,u=dx*tx+dz*tz;
          if(d<dMin)dMin=d;if(d>dMax)dMax=d;
          if(u<uMin)uMin=u;if(u>uMax)uMax=u;
        }
        if(dMax<=inward-.087||dMin>=inward+.087||uMax<=0||uMin>=e.len)continue;
        spans=spans.flatMap(([a,c])=>uMax<=a||uMin>=c?[[a,c]]:
          [[a,Math.min(c,uMin)],[Math.max(a,uMax),c]].filter(([p,q])=>q-p>.02));
      }
      for(const [a,c] of spans){
        const u=(a+c)*.5;
        boxC(W,e.x0+tx*u-e.nx*inward,y-.276,e.z0+tz*u-e.nz*inward,
          c-a,.174,.174,trim,.61,e.rot);
      }
    }
  }
  function wall(e,f){
    const y=f*FLOOR1_Y,top=y+FLOOR1_Y-.19;
    const tx=e.dx/e.len,tz=e.dz/e.len;
    const x=(u,d)=>e.x0+tx*u-e.nx*d,z=(u,d)=>e.z0+tz*u-e.nz*d;
    const rows=runs.get(key(e,f))||[];
    const house=b.cat==='residential';
    const color=house&&!f?ColorHex.mixHex(base,0x467475,.49):shade(base,b.style.facade==='glass'?.82:.91);
    if(house){
      // Rendered stone belt and joint shadow under each overhanging cornice.
      facadeQuad(W,e.mx+e.nx*.017,top-.066,e.mz+e.nz*.017,e.nx,e.nz,e.len,.12,null,0x57483e,.68);
      facadeQuad(W,e.mx+e.nx*.019,top-.154,e.mz+e.nz*.019,e.nx,e.nz,e.len,.044,null,0xf0d9ad,.96);
    }
    // Outer face, inner lining and jambs share the same local opening.
    // No invisible faces between touching panels.
    function panel(l,r,low,high,pier=false){
      const width=r-l,h=high-low,u=(l+r)*.5,cy=(low+high)*.5;
      if(width<.001||h<.001)return;
      // Keep the original pier width and colour. Split the last few cm
      // below the actual slab so the reveal follows setbacks and openings.
      const split=high===top && h>.21 ? top-Math.min(.157,h*.39) : high;
      const gain=pier ? .94 : 1;
      facadeQuad(W,x(u,0),(low+split)*.5,z(u,0),e.nx,e.nz,width,split-low,null,color,gain);
      if(split<high){
        const rgb=col3(color,gain);
        facadeQuad(W,x(u,0),(split+top)*.5,z(u,0),e.nx,e.nz,width,top-split,null,color);
        for(let i=0;i<12;i++)W.col[W.col.length-12+i]=rgb[i%3]*(i<6?1:.63);
      }
      // 只用真实绘制的首层实墙。沿开口两端内缩，斜墙不能用外包框代替。
      if(!f&&width>.35&&h>.45&&(!e.nx||!e.nz)){
        const a=new THREE.Vector3(Math.fround(x(l+.03,0)),low+.03,Math.fround(z(l+.03,0)));
        const c=new THREE.Vector3(Math.fround(x(r-.03,0)),high-.03,Math.fround(z(r-.03,0)));
        (b.streetPanels??=[]).push({box:new THREE.Box3().setFromPoints([a,c]),nx:e.nx,nz:e.nz});
      }
      facadeQuad(W,x(u,thickness),cy,z(u,thickness),-e.nx,-e.nz,width,h,null,0xc2af95,.51);
      if(house&&pier&&width>.82&&l>.1&&r<e.len-.1){
        const margin=.195;
        const Y=(low+high)/2;
        boxC(W,x(u,-.047),Y,z(u,-.047),margin,h,.107,0xf4deb5,.92,e.rot);
        for(const s of [-1,1])facadeQuad(W,x(u+s*margin*.36,-.105),Y,z(u+s*margin*.36,-.105),
          e.nx,e.nz,.019,h,null,0x886d54,.77);
      }
      if(pier&&width>.235){
        const w=Math.min(.28,width-.023);
        boxC(W,x(u,thickness+.043),cy,z(u,thickness+.043),w,h,.103,trim,.68,e.rot);
        if(!house)facadeQuad(W,x(u,-.006),cy,z(u,-.006),e.nx,e.nz,.021,h,null,trim,.45);
      }
    }
    let last=0;
    for(const q of rows.sort((a,c)=>a.l-c.l)){
      const l=Math.max(q.l,last),r=q.r,u=(l+r)*.5;
      if(r<=l)continue;
      const low=Math.max(y,q.bottom),high=Math.min(top,q.top);
      panel(last,l,y,top,true);
      panel(l,r,y,low);
      panel(l,r,high,top);
      for(const s of [-1,1]){
        const at=s<0?l:r;
        // A small rolled lip inside the window cut. The door, sill and
        // pane anchors stay put. Upper floors keep a single shaded return.
        const bevel=f<3 && low>y+.025 && r-l>.3 ? .018 : 0;
        const mid=(low+high)*.5;
        if(bevel){
          const k=Math.SQRT1_2;
          facadeQuad(W,x(at-s*bevel*.5,bevel*.5),mid,z(at-s*bevel*.5,bevel*.5),
            (e.nx-s*tx)*k,(e.nz-s*tz)*k,bevel*Math.SQRT2,high-low,null,trim,.89);
        }
        const depth=(thickness+bevel)*.5;
        facadeQuad(W,x(at-s*bevel,depth),mid,z(at-s*bevel,depth),-s*tx,-s*tz,
          thickness-bevel,high-low,null,trim,.76);
        for(let j=W.n-4;j<W.n;j++){
          const i=j*3;
          const recess=(x(at,0)-W.pos[i])*e.nx+(z(at,0)-W.pos[i+2])*e.nz;
          const light=(recess>depth ? .67 : 1)*(j>=W.n-2 ? .82 : 1);
          W.col[i]*=light;W.col[i+1]*=light;W.col[i+2]*=light;
        }
      }
      if(low>y+.025)boxC(W,x(u,thickness*.34),low-.018,z(u,thickness*.34),
        r-l,.036,thickness*1.36,trim,.86,e.rot);
      boxC(W,x(u,thickness*.5),high+.012,z(u,thickness*.5),r-l,.024,thickness,trim,.57,e.rot);
      last=r;
    }
    panel(last,e.len,y,top,true);
  }
  function build(){
    const tiers=b.raw.complex?[{floor0:0,floor1:b.floorCount,poly:b.poly}]:b.tiers;
    capPoly(W,b.poly,.006,0x947d68,.55);
    for(const [i,tier] of tiers.entries()){
      const above=tiers[i+1]&&polyBBox(tiers[i+1].poly);
      const edges=edgeList(tier.poly);
      for(let f=tier.floor0;f<tier.floor1;f++){
        const top=(f+1)*FLOOR1_Y;
        floor(tier.poly,edges,top,f+1===tier.floor1,above);
        // 规划馆的玻璃、连续竖梃和四根角柱在专属幕墙里，避免叠加标准壁柱和窗台。
        if(b.raw.planningHall)continue;
        for(const e of edges)wall(e,f);
        for(const [x,z] of tier.poly){
          const h=FLOOR1_Y-.19;
          if(!b.raw.complex&&(b.style.facade==='brick'||b.style.facade==='concrete')&&f<4)
            W.fittings.place(AtelierModels.model('flutedPier'),x,top-.19-h/2,z,.38,h,.38);
          else boxC(W,x,top-.19-h/2,z,.255,h,.255,trim,.73);
        }
      }
    }
  }
  return {opening,pane,rows,build};
}
