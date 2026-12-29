function interiorAtrium({Batch,finishBatch},CONTACT3){
  const {FLOOR_H}=FloorPlans;
  function storeSigns(p,group,owned){
    const canvas=inkCanvas(1024,512),g=canvas.getContext('2d');
    if(!g)return;
    const pos=[],uv=[],idx=[];
    function plaque(title,sub,x,z,y,dx,dz,w,h,bg,fg){
      const index=pos.length/12,u=(index%2)*512,v=(index>>1)*256;
      // 保持图集分格不变，按店招实际宽高取样，长店名只缩字号。
      const pw=Math.min(506,250*w/h),ph=pw*h/w;
      g.save();g.translate(u+256,v+128);g.fillStyle=bg;g.fillRect(-256,-128,512,256);
      g.fillStyle=fg;
      for(const sign of [-1,1])g.fillRect(sign*.367*pw-.079*pw,-.315*ph,.158*pw,.02*ph);
      g.textAlign='center';g.textBaseline='middle';
      function line(text,weight,scale,offset,width){
        const font=size=>weight+' '+Math.floor(size)+'px "PingFang SC","Microsoft YaHei",sans-serif';
        g.font=font(scale*ph);
        const tw=g.measureText(text).width;
        if(tw>pw*width)g.font=font(scale*ph*pw*width/tw);
        g.fillText(text,0,offset*ph);
      }
      line(p.label+'   •   0'+(index+1),500,.15,-.306,.5);
      line(title,'bold',.373,.006,.91);
      line(sub,500,.169,.34,.92);
      g.restore();
      const n=pos.length/3;
      for(const b of [-1,1])for(const a of [-1,1]){
        pos.push(x+a*dz*w*.5,y+b*h*.5,z-a*dx*w*.5);
        uv.push((u+256+a*pw/2)/1024,1-(v+128-b*ph/2)/512);
      }
      idx.push(n,n+1,n+2,n+1,n+3,n+2);
    }
    const palette=[['#21423f','#ffe8b0'],['#7c322d','#ffe4b7'],['#192e47','#f2d596']];
    p.atrium.stores.forEach((s,i)=>{
      const {x,y,ix,iy,name}=s;
      plaque(name,p.tenant,p.x0+x+.5+.64*ix,p.y0+y+.5+.64*iy,2.22,ix,iy,
        Math.min(s.span*2+.15,2.74),.87,...palette[i]);
    });
    const tex=new THREE.CanvasTexture(canvas);
    tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;
    const mat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
    const geo=MeshKit.geometry({position:pos,uv,index:idx,sphere:false});
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name='ci3:store-directory';group.add(mesh);
    owned.texs.push(tex);owned.geos.push(geo);owned.mats.push(mat);
  }

  // 弧形水柱与池面共用同一组落点。水面使用顶点色，整池只需要一个动态网格。
  function mallFountain(p,X,Z,bottom,group,batch,owned){
    const {w,h}=p.atrium, width=w>=4?w-2:w;
    const brass=0xd3a867,porcelain=0xe8d5b4,water=0x4c9b99;
    const fw=width-.33,fd=h-.33,r=Math.min(fw,fd)*.223;
    batch.box(0x755344,width,.244,h,X,bottom+.125,Z,'gloss');
    for(const k of [-1,1]){
      for(const [t,sz,y,inset,c,mat] of [[.16,.13,.282,.063,porcelain,'gloss'],[.016,.113,.201,.05,brass,'metal'],[.019,.065,.14,.028,0xffda8e,'emit']]){
        // 金边比石材外挑几毫米，灯槽留在石沿下方。
        batch.box(c,width-2*inset+sz,t,sz,X,bottom+y,Z+k*(h/2-inset),mat);
        batch.box(c,sz,t,h-2*inset-sz,X+k*(width/2-inset),bottom+y,Z,mat);
      }
    }
    const cyl=new THREE.CylinderGeometry(1,1,1,48);
    const bowl=(y,rad,height,c,mat)=>batch.add(cyl,c,mat,X,bottom+y,Z,0,0,0,rad,height,rad);
    bowl(.337,r,.115,0x927651,'metal');
    bowl(.409,r*1.07,.043,porcelain,'gloss');
    bowl(.436,r*.918,.032,water,'emit');
    bowl(.604,r*.38,.35,brass,'metal');
    bowl(.769,r*.675,.08,porcelain,'gloss');
    bowl(.827,r*.693,.037,brass,'metal');
    bowl(.852,r*.609,.024,0x71c4bd,'emit');
    bowl(.91,r*.125,.15,brass,'metal');
    cyl.dispose();

    const falls=[], path=new THREE.QuadraticBezierCurve3();
    const ripple=new THREE.TorusGeometry(1,.045,4,24);
    const base=bottom+.269;
    for(let i=0;i<8;i++){
      const phi=(i+.5)*Math.PI/4,dx=Math.cos(phi),dz=Math.sin(phi);
      const x=dx*fw*.388,z=dz*fd*.388;
      const t=i%2?.39:.28;
      path.v0.set(dx*r*t,.855,dz*r*t);
      path.v1.set(x*.44,i%2?1.84:2.13,z*.44);
      path.v2.set(x,.27,z);
      const stream=new THREE.TubeGeometry(path,16,.0115,5,false);
      batch.add(stream,0xace5e0,'emit',X,bottom,Z);
      stream.dispose();
      const reach=Math.min(.165,r*.23);
      for (const f of [1,.59]) {
        const size=reach*f;
        batch.add(ripple,f===1?0x7dccca:0xb3eeeb,'emit',X+x,base+.014,Z+z,Math.PI/2,0,0,size,size,size);
      }
      falls.push({x,z});
    }
    ripple.dispose();
    const pool=new THREE.PlaneGeometry(width-.22,h-.22,30,30);
    pool.rotateX(-Math.PI*.5);
    const v=pool.attributes.position;
    const color=new THREE.BufferAttribute(new Float32Array(v.count*3),3);
    pool.setAttribute('color',color);
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    const surface=new THREE.Mesh(pool,mat);
    surface.position.set(X,base,Z);
    surface.name='ci3:pool';
    group.add(surface);owned.geos.push(pool);owned.mats.push(mat);
    if(batch.collider)batch.collider.group=surface;
    const dist=[],edge=[];
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),z=v.getZ(i);
      dist.push(Math.min(...falls.map(f=>Math.hypot(x-f.x,z-f.z))));
      edge.push(Math.max(0,Math.min(1,Math.min(fw/2-Math.abs(x),fd/2-Math.abs(z))*2.8)));
    }
    let last=-1;
    group.userData.ripples=function(time){
      if(!surface.visible || time-last<1/24)return;
      last=time;
      for(let i=0;i<v.count;i++){
        const a=Math.sin(dist[i]*18-time*4.15);
        const b=Math.sin(v.getX(i)*7.64-v.getZ(i)*8.4+time*2.32);
        const c=.52+.44*edge[i]+a*.092+b*.045;
        const high=Math.max(0,a+b-1.47)*.18+Math.max(0,.24-dist[i])*.66;
        v.setY(i,(a+b)*.005);
        color.setXYZ(i,.038*c+high,.306*c+high,.325*c+high);
      }
      color.needsUpdate=v.needsUpdate=true;
    };
    group.userData.ripples(0);
  }

  // 远层只画可以从中庭看见的楼板、店面和栏杆；物品与碰撞只存在于玩家所在层。
  function* buildAtrium(p,group,front,owned){
    const a=p.atrium,X=p.x0+p.w/2,Z=p.y0+p.h/2;
    const brass=0xd2aa61,stone=0xd1b996,pine=0x234440,glow=0xffd78b;
    const shades=[0x214746,0x843426,0x29364e];
    const Y=l=>(l-p.level)*FLOOR_H;
    // 挑空和远层店面与本层分批绘制，楼梯过渡时用真实目标层替换对应的简模。
    const gallery=new THREE.Group();
    gallery.name='ci3:atrium';
    group.add(gallery);
    const backdrops=[],slabs=[];
    group.userData.gallery={group:gallery,levels:backdrops,slabs:slabs};
    let batch=new Batch();
    function emitSlab(dst,l){
      const y=Y(l);
      // 地表也有铺装，首层的浅色瓷砖要与实际站立时的地板在同一高度。
      const holes=l && l<a.levels?verticalOpenings(p,true):[];
      const pad=(x,z,w,d)=>slabPanels3(x-w/2,z-d/2,x+w/2,z+d/2,holes,(left,t,r,b)=>{
        const cx=(left+r)/2,cz=(t+b)/2;
        dst.box(stone,r-left,.2,b-t,cx,y-.096,cz);
        if(l===p.level+1)p.slabs.push(slabBox3(left,t,r,b,p.floorY+y-.196,p.floorY+y+.004));
      });
      if(!l)pad(X,Z,p.w,p.h);
      else for(const i of [-1,1]){
        pad(X,Z+i*(p.h-a.y)*.5,p.w,a.y);
        pad(X+i*(p.w-a.x)*.5,Z,a.x,a.h);
      }
    }
    // 本层天花板直接并入本层主体网格，爬梯隐藏目标层简模时不会透视消失。
    emitSlab(front,p.level+1);
    function backdrop(l){
      const y=Y(l);
      if(l!==p.level+1){
        const sb=new Batch();
        emitSlab(sb,l);
        const sm=finishBatch(sb,'ci3:gallery-slab-f'+l,owned);
        slabs[l]=sm;
        gallery.add(sm);
      }
      if(l>=a.levels)return;
      const bg=new Batch();
      // 回廊远层与当前楼层共享材质和世界坐标铺装。每块只提交顶面。
      bg.floorMat=front.floorMat;
      bg.b.floor={pos:[],nor:[],uv:[],col:[]};
      const holes=l && l<a.levels?verticalOpenings(p,true):[];
      const pad=(x,z,w,d)=>slabPanels3(x-w/2,z-d/2,x+w/2,z+d/2,holes,(left,t,r,b)=>{
        const cx=(left+r)/2,cz=(t+b)/2;
        bg.plane(0xd1c0ad,r-left,b-t,cx,y+(l?.012:.016),cz,-Math.PI/2,0,'floor');
      });
      if(!l)pad(X,Z,p.w,p.h);
      else for(const i of [-1,1]){
        pad(X,Z+i*(p.h-a.y)*.5,p.w,a.y);
        pad(X+i*(p.w-a.x)*.5,Z,a.x,a.h);
      }
      // 远层也按贴井外墙的墙皮收口，只向楼内伸入 10 毫米，给轿厢留出净空。
      for(const side of [-1,1]){
        bg.box(0xaa9075,p.w,3.12,.056,X,y+1.55,Z+side*(p.h/2+.018),'emit');
        bg.box(0xae977f,.056,3.12,p.h,X+side*(p.w/2+.018),y+1.55,Z,'emit');
      }
      a.stores.forEach(({x,ix,iy,span,y:sy},index)=>{
        const len=2*span+.91;
        const panel=(u,v,h,w,t,d,c)=>bg.box(c,ix?d:w,t,ix?w:d,
          p.x0+x+.5+u*iy+v*ix,y+h,p.y0+sy+.5-u*ix+v*iy,'emit');
        const ink=shades[(index+l)%shades.length];
        panel(0,.22,1.4,len,2.75,.39,ink);
        panel(0,.46,2.2,len*.39,.093,.032,0xffedc8);
        panel(0,.47,1.81,len,.048,.096,glow);
        for(let k=-span;k<=span;k++){
          panel(k,.45,.96,.92,1.55,.16,(k+index+l)%2?0xf3c18c:0xe19d68);
          panel(k,.556,.415,.84,.38,.11,0x71513e);
          panel(k-.18,.571,.76,.233,.39,.067,ink);
          panel(k+.12,.563,.87,.239,.51,.085,0xb65738);
          panel(k+.25,.568,.714,.20,.23,.092,0xefd899);
        }
      });
      const g=finishBatch(bg,'ci3:gallery-f'+l,owned);
      backdrops[l]=g;
      gallery.add(g);
    }

    function ring(y,t,depth,inset,c,mat){
      const w=a.w+2*inset,d=a.h+2*inset;
      for(const dir of [-1,1]){
        batch.box(c,w+depth,t,depth,X,y,Z+dir*d/2,mat);
        batch.box(c,depth,t,d-depth,X+dir*w/2,y,Z,mat);
      }
    }
    const deck=(l,ceil)=>{
      const y=Y(l);
      if(l!==p.level)backdrop(l);
      ring(y-.072,.215,.105,0,0x674733);
      ring(y-.165,.036,.113,0,glow,'emit');
      if(l>0 && !ceil){
        ring(y+.48,.84,.052,0,0x90bfb8,'glass');
        ring(y+.945,.054,.083,0,brass,'metal');
        for(let i=0;i<=a.w;i++)for(const k of [-1,1])
          batch.box(brass,.042,.96,.042,X-a.w/2+i,y+.47,Z+k*a.h/2,'metal');
        for(let i=1;i<a.h;i++)for(const k of [-1,1])
          batch.box(brass,.042,.96,.042,X+k*a.w/2,y+.47,Z-a.h/2+i,'metal');
      }
      if(!ceil){
        ring(y+.031,.018,.066,.4,brass,'metal');
        ring(y+.036,.017,.028,.5,0x79452b);
      }
    };
    for(let j=0;j<=a.levels;j++){
      const y=Y(j);
      deck(j,j===a.levels);
      yield;
      if(j===a.levels)continue;
      // 连续的回廊檐边、暗槽与圆柱。
      ring(y+2.914,.12,.23,.43,0xe1c8a2);
      ring(y+2.84,.025,.092,.43,0xffedc7,'emit');
      for(const i of [-1,1])for(const k of [-1,1]){
        batch.cyl(brass,.094,3.18,X+i*(a.w/2-.13),y+1.52,Z+k*(a.h/2-.13),'metal');
      }
    }
    const top=Y(a.levels);
    batch.box(0x78949e,a.w,.075,a.h,X,top+.21,Z,'emit');
    for(let i=0;i<=a.w;i++)
      batch.box(pine,.16,.11,a.h,X-a.w/2+i,top+.093,Z,'metal');
    for(let i=0;i<=a.h;i++)
      batch.box(pine,a.w,.18,.10,X,top+.093,Z-a.h/2+i,'metal');

    // 水景池与高低错落的环形吊灯都位于正中央，在底层和顶层仍是同一套高度。
    if(!AssetDamage.destroyed(p.buildingId+':pool')){
      const basin=p.objs.find(o=>o.fixture && o.kind==='fountain');
      if(basin){
        basin.fragments=[];
        batch.collider=basin;
        CONTACT3.resetParts(basin);
      }
      mallFountain(p,X,Z,Y(0),gallery,batch,owned);
      if(basin){
        batch.collider=null;
        CONTACT3.room(p).object(basin);
      }
    }
    yield;
    const rad=Math.min(a.w,a.h)*.315;
    for(let j=0;j<a.levels+1;j++){
      const y=top-1.45-j*2.14,ang=j*1.27;
      const cx=X+Math.cos(ang)*rad*.36,cz=Z+Math.sin(ang)*rad*.36,r=rad*(.52+.2*Math.cos(j));
      for(let i=0;i<32;i++){
        const t=i*Math.PI/16,x=cx+r*Math.cos(t),z=cz+r*Math.sin(t);
        batch.box(i%8?0xffdc90:brass,.201*r,.06,.058,x,y,z,i%8?'emit':'metal',-t-Math.PI/2);
        if(i%16===0)batch.cyl(brass,.009,top-y,x,(top+y)/2,z,'metal');
      }
    }
    gallery.add(finishBatch(batch,'ci3:atrium-trim',owned));
    yield;
    batch=front;
    p.atrium.stores.forEach(({x,y,ix,iy,span},i)=>{
      const sx=p.x0+x+.5,sz=p.y0+y+.5,len=2*span+.91;
      function bar(u,v,h,w,t,d,c,m){
        batch.box(c,ix?d:w,t,ix?w:d,sx+u*iy+v*ix,h,sz-u*ix+v*iy,m);
      }
      bar(0,.37,2.27,len,1.02,.47,shades[i]);
      bar(0,.55,1.78,len,.046,.175,glow,'emit');
      bar(0,.55,2.78,len,.08,.175,brass,'metal');
      for(const k of [-1,1]){
        bar(k*(len/2-.1),.45,1.36,.13,2.72,.22,brass,'metal');
        bar(k*(len/2-.1),.57,1.36,.044,2.68,.036,glow,'emit');
      }
    });
    storeSigns(p,group,owned);
  }
  return {buildAtrium,mallFountain};
}
