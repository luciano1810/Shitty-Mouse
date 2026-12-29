(()=>{
  'use strict';
  const T=THREE,$=s=>document.querySelector(s),canvas=$('canvas'),viewport=$('#viewport');
  const render=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
  render.outputEncoding=T.sRGBEncoding;
  render.shadowMap.enabled=true;render.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,1200);
  const sun=new T.DirectionalLight(),sky=new T.HemisphereLight(),back=new T.DirectionalLight();
  scene.add(sun,sun.target,sky,back);
  const sh=sun.shadow;
  sun.castShadow=true;sh.mapSize.set(2048,2048);sh.camera.near=2;sh.camera.far=600;sh.bias=-.00017;sh.normalBias=.022;
  const plane=new T.Mesh(new T.PlaneGeometry(680,680),new T.ShadowMaterial({opacity:.16}));
  plane.rotation.x=-Math.PI/2;plane.position.y=-.018;plane.receiveShadow=true;scene.add(plane);
  const night={value:0},materials=new Map(),cache=new Map(),labels=new Map();
  const V=(...p)=>new T.Vector3(...p),rgb=h=>'#'+h.toString(16).padStart(6,'0');
  function finish(name){
    if(materials.has(name))return materials.get(name);
    const glass=name==='glass',metal=name==='metal';
    const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:glass?.21:metal?.43:.88,metalness:glass?.16:metal?.19:0});
    if(glass||name==='light'){
      m.customProgramCacheKey=()=>name;
      m.onBeforeCompile=q=>{
        q.uniforms.night=night;
        q.vertexShader='attribute float lamps; varying float intensity; varying vec3 local;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocal=position;intensity=lamps;');
        q.fragmentShader='varying float intensity; varying vec3 local; uniform float night;\n'+q.fragmentShader.replace('#include <emissivemap_fragment>',glass?`
          float angle=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
          float u=.39*local.x+.31*local.z;
          float cloud=.55+.19*sin(u+local.y*.72)+.17*cos(.46*u-.37*local.y);
          float sky=clamp(.32+.045*local.y+.17*normal.y,0.,1.);
          float blind=.62+.38*smoothstep(.0,.09,fract(local.y*.78));
          totalEmissiveRadiance+=(1.-night)*vec3(.12,.19,.23)*(cloud*sky+.65*angle);
          totalEmissiveRadiance+=night*blind*intensity*mix(vec3(.26,.53,.61),vec3(1.,.65,.33),smoothstep(.27,.58,intensity));
        `:'totalEmissiveRadiance+=vColor.rgb*(.14+night*2.34)*intensity;');
      };
    }
    materials.set(name,m);return m;
  }
  function group(batches){
    const g=new T.Group();
    for(const [name,b] of Object.entries(batches)){
      const geo=new T.BufferGeometry();
      for(const [key,values,n] of [['position',b.p,3],['normal',b.n,3],['color',b.rgb,3],['lamps',b.light,1]])
        geo.setAttribute(key,new T.Float32BufferAttribute(values,n));
      geo.setIndex(b.i);
      const part=new T.Mesh(geo,finish(name));part.castShadow=part.receiveShadow=true;g.add(part);
    }
    return g;
  }
  function board(s,plaque){
    const key=plaque?s.id+'-plaque':s.id;
    if(labels.has(key))return labels.get(key);
    const c=document.createElement('canvas');c.width=1024;c.height=128;
    const ctx=c.getContext('2d');
    label(ctx,s,c.width,c.height,plaque);
    const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;
    const m=new T.MeshBasicMaterial({map:t});labels.set(key,m);return m;
  }
  const maps=new Map();
  const ready=Promise.all(sites.map(({id})=>{
    const img=new Image();img.src='data:image/png;base64,'+panels[id];maps.set(id,img);
    return img.decode();
  }));
  function model(s){
    if(cache.has(s.id))return cache.get(s.id);
    const {batches,signs}=stationModel(T,s,architecture,platform,entry),g=group(batches);
    for(const {p,angle,w,h,plaque} of signs){
      const sign=new T.Mesh(new T.PlaneGeometry(w*.982,h),board(s,plaque));sign.position.set(...p);sign.rotation.y=angle;g.add(sign);
    }
    const {w,h,p,angle}=s.diagram;
    const map=new T.Texture(maps.get(s.id));map.encoding=T.sRGBEncoding;map.anisotropy=8;map.needsUpdate=true;
    const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    panel.position.set(...p);panel.rotation.y=angle;g.add(panel);
    g.userData.panel=panel;
    cache.set(s.id,g);return g;
  }
  // Context geometry is clipped by distance, never shifted to a different street.
  function surroundings(s){
    const near=(x,z,r)=>Math.hypot(x-s.x,z-s.z)<r;
    const paths=(roads,r)=>roads.flatMap(([width,points])=>{
      const spans=[];let last=null;
      for(let j=1;j<points.length;j++){
        const a=points[j-1],b=points[j];
        const dx=b[0]-a[0],dz=b[1]-a[1];
        const t=Math.min(1,Math.max(0,((s.x-a[0])*dx+(s.z-a[1])*dz)/(dx*dx+dz*dz||1)));
        if(!near(a[0]+t*dx,a[1]+t*dz,r)){last=null;continue}
        if(!last){last=[a];spans.push([width,last])}
        last.push(b);
      }
      return spans;
    });
    const data={...cityData,plots:cityData.plots.filter(([x,z])=>near(x,z,148)),green:cityData.green.filter(([x,z])=>near(x,z,145)),
      streets:paths(cityData.streets,180),decks:paths(cityData.decks,180),rail:paths(cityData.rail,180)};
    const {batches,spans}=neighbourhood(T,architecture(T,{floors:0}),data);
    const g=group(batches);g.position.set(-s.x,0,-s.z);
    const geo=g.children[Object.keys(batches).indexOf('stone')].geometry,indices=geo.index.array.slice();
    g.userData.reveal=(dir,up,right)=>{
      const dest=geo.index.array;
      for(const b of spans){
        const p=V(b.x-s.x,b.h*.5,b.z-s.z),r=Math.hypot(b.w,b.d)/2;
        const hide=p.dot(dir)>0&&Math.abs(p.dot(right))<(s.track?19:7)+r&&p.dot(up)+b.h*.5+r>0;
        if(hide)dest.fill(0,b.start,b.end);else dest.set(indices.subarray(b.start,b.end),b.start);
      }
      geo.index.needsUpdate=true;
    };
    return g;
  }
  const ids=sites.map(s=>s.id);
  let index=Math.max(0,ids.indexOf(location.hash.slice(1)||'old')),mode='model',station=null,town=null;
  let yaw,pitch,zoom,panX,panY,overview=false,scale=1;
  const PI=Math.PI;
  function reset(){
    const s=sites[index],f=s.facing;
    yaw=Math.atan2(f.x,f.z)+(mode==='street'?-.22*s.stairSide:(s.track?1:-1)*s.stairSide*.53);
    pitch=mode==='map'?.68:mode==='street'?.135:s.track?.338:.385;
    if(s.id==='old'&&mode!=='map'){
      yaw=Math.atan2(f.x,f.z)+(mode==='street'?.17:.455);
      pitch=mode==='street'?.073:.238;
    }
    zoom=1;panX=panY=0;
  }
  function draw(tile=false){
    if(!station||overview&&!tile)return;
    const s=sites[index],w=tile?756:viewport.clientWidth,h=tile?450:viewport.clientHeight;
    if(!w||!h)return;
    const dpr=tile?1:Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){
      render.setPixelRatio(dpr);render.setSize(w,h,false);
    }
    const sin=Math.sin,cos=Math.cos;
    const dir=V(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
    const right=V(cos(yaw),0,-sin(yaw)),up=V().crossVectors(dir,right);
    const focus=V(...s.centre);
    const street=mode==='street',map=mode==='map',top=tile?0:53,bottom=tile?0:28;
    if(street){
      const {facing:f,stairSide:k,shaft}=s;
      focus.set(shaft.x-s.x+f.x*2.75-f.z*k*1.55,2.45,shaft.z-s.z+f.z*2.75+f.x*k*1.55);
      if(!s.track){
        const shift=s.id==='cape'?1.92:1.46;
        focus.x-=f.z*k*shift;focus.z+=f.x*k*shift;focus.y=s.id==='old'?2.83:2.46;
      }
      scale=Math.min(w/(s.id==='cape'?13.2:12.6),(h-top-bottom)/7.1);
    }else if(map){
      scale=Math.min(w/(s.track?110:63),(h-top-bottom)/(s.track?76:42));
    }else{
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      for(const m of station.children){
        if(!m.geometry.attributes.lamps)continue;
        const a=m.geometry.attributes.position.array;
        for(let i=0;i<a.length;i+=3){
          const u=a[i]*right.x+a[i+2]*right.z,v=a[i]*up.x+a[i+1]*up.y+a[i+2]*up.z;
          l=Math.min(l,u);r=Math.max(r,u);b=Math.min(b,v);t=Math.max(t,v);
        }
      }
      focus.addScaledVector(right,(l+r)/2-focus.dot(right)).addScaledVector(up,(b+t)/2-focus.dot(up));
      scale=Math.min(w*(tile?.89:.86)/(r-l),(h-top-bottom)*(tile?.82:.85)/(t-b));
    }
    scale*=zoom;
    focus.addScaledVector(right,-panX/scale).addScaledVector(up,(panY+(top-bottom)/2)/scale);
    const dim=night.value;
    sky.color.setHex(dim?0xb3cdef:0xf1f8ff);sky.groundColor.setHex(dim?0x5f7794:0xe4d2bd);sky.intensity=dim?.37:.75;
    sun.color.setHex(dim?0xaac7ff:0xffedce);sun.intensity=dim?.34:1.24;
    back.color.setHex(0xc0d9ee);back.intensity=dim?.18:.39;
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(right,-83).addScaledVector(dir,57);sun.position.y+=126;
    back.position.copy(right).multiplyScalar(90).addScaledVector(dir,-26);back.position.y+=32;
    const radius=map?85:street?15:s.track?33:11;
    Object.assign(sh.camera,{left:-radius,right:radius,top:radius,bottom:-radius});sh.camera.updateProjectionMatrix();
    plane.visible=!map;
    if(town){town.visible=map;if(map)town.userData.reveal(dir,up,right)}
    cam.position.copy(focus).addScaledVector(dir,490);cam.up.copy(up);cam.lookAt(focus);
    Object.assign(cam,{left:-w/(2*scale),right:w/(2*scale),top:h/(2*scale),bottom:-h/(2*scale)});
    cam.updateProjectionMatrix();render.render(scene,cam);
  }
  const buttons=sites.map((s,i)=>{
    if(!i||i===8){
      const h=document.createElement('h2');h.textContent=i?'地下站入口　05':'地面与高架　08';$('aside').append(h);
    }
    const o=document.createElement('option');o.value=i;o.textContent=s.name+'　'+s.title;$('#mobile').append(o);
    const button=document.createElement('button');
    button.innerHTML='<i style="background:'+rgb(s.main)+'"></i><b>'+s.name+'</b><small>'+s.lines.map(l=>l.code).join('·')+'</small>';
    button.onclick=()=>show(i,'model');$('aside').append(button);return button;
  });
  function setModel(i){
    if(station)scene.remove(station);
    if(town&&i!==index){scene.remove(town);town.children.forEach(q=>q.geometry.dispose());town=null}
    index=i;station=model(sites[i]);scene.add(station);
  }
  function show(i,view){
    mode=view;overview=false;
    $('#detail').hidden=false;$('#gallery').hidden=true;$('#save').hidden=false;
    $('#overview').textContent='全部车站';$('#mobile').value=i;
    setModel(i);const s=sites[i];
    if(mode==='map'&&!town){town=surroundings(s);scene.add(town)}
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===mode));
    $('article h2').textContent=s.title;
    $('#meta').textContent=s.name+'　/　'+s.place;
    $('#copy').textContent=s.copy;
    $('#palette').innerHTML=[s.main,s.trim,s.glass].map(c=>'<i style="background:'+rgb(c)+'"></i>').join('')+'<span>'+s.materials+'</span>';
    $('#coords').textContent=mode==='map'?'原址体量 · 隐去前景遮挡　 X '+s.x.toFixed(1)+'　Z '+s.z.toFixed(1):s.lines.map(l=>l.code).join(' / ')+'　'+(s.track?'轨面 '+s.track.y.toFixed(2)+' m　':'街面入口　')+'最高点 '+s.roof.toFixed(1)+' m';
    reset();draw();
  }
  const pictures=new Map();
  function gallery(){
    const prev=index;
    overview=true;mode='model';
    $('#detail').hidden=true;$('#save').hidden=true;$('#overview').textContent='回到单站';
    const g=$('#gallery');g.hidden=false;g.replaceChildren();
    for(const [i,s] of sites.entries()){
      const key=s.id+night.value;
      if(!pictures.has(key)){
        setModel(i);reset();draw(true);pictures.set(key,canvas.toDataURL('image/png'));
      }
      const btn=document.createElement('button'),img=document.createElement('img');
      img.src=pictures.get(key);img.alt=s.name+'三维外观';
      btn.innerHTML='<b>'+s.name+'</b><span>'+s.title+'</span><small>'+s.lines.map(l=>l.code).join(' / ')+'</small>';
      btn.prepend(img);btn.onclick=()=>{show(i,'model');window.scrollTo(0,0)};g.append(btn);
    }
    setModel(prev);reset();
  }
  $('#mobile').onchange=e=>show(Number(e.target.value),'model');
  $('#overview').onclick=()=>overview?show(index,'model'):gallery();
  $('#night').onclick=()=>{
    night.value=1-night.value;document.body.classList.toggle('dark',!!night.value);
    $('#night').textContent=night.value?'日景':'夜景';if(overview)gallery();else draw();
  };
  $('#reset').onclick=()=>{reset();draw()};
  $('#save').onclick=()=>{
    const s=sites[index],a=document.createElement('a');
    const {batches}=stationModel(T,s,architecture,platform,entry);
    const png=Uint8Array.from(atob(panels[s.id]),c=>c.charCodeAt(0));
    a.href=URL.createObjectURL(new Blob([glb(s,batches,null,{...s.diagram,png})],{type:'model/gltf-binary'}));a.download=s.file;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1200);
  };
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>show(index,b.dataset.view));
  const fingers=new Map();
  const gap=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
  const limitZoom=z=>Math.max(.36,Math.min(8,z));
  const dialog=$('dialog');
  $('#diagram').onclick=()=>{
    const s=sites[index];
    $('dialog img').src=maps.get(s.id).src;
    $('dialog b').textContent=s.name+' · 线路图';
    dialog.showModal();
  };
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  let start;
  canvas.onclick=e=>{
    if(!start||Math.hypot(e.clientX-start.x,e.clientY-start.y)>4)return;
    const r=canvas.getBoundingClientRect(),ray=new T.Raycaster();
    ray.setFromCamera({x:(e.clientX-r.left)*2/r.width-1,y:1-(e.clientY-r.top)*2/r.height},cam);
    if(ray.intersectObjects(station.children)[0]?.object===station.userData.panel)$('#diagram').click();
  };
  canvas.onpointerdown=e=>{start={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})};
  canvas.onpointermove=e=>{
    const p=fingers.get(e.pointerId);if(!p)return;
    const dist=fingers.size===2?gap():0;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(dist)zoom=limitZoom(zoom*gap()/dist);
    else if(e.buttons===2||e.shiftKey){panX+=dx;panY+=dy}
    else{yaw-=dx*.008;pitch=Math.max(.022,Math.min(1.53,pitch+dy*.007))}
    draw();
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>fingers.delete(e.pointerId);
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=limitZoom(zoom*Math.exp(-e.deltaY*.001));draw()},{passive:false});
  window.addEventListener('keydown',e=>{
    if(dialog.open||e.target.tagName==='SELECT')return;
    if(e.key==='Escape')overview?show(index,'model'):gallery();
    if(!overview&&['ArrowLeft','ArrowRight'].includes(e.key))show((index+(e.key==='ArrowLeft'?-1:1)+sites.length)%sites.length,mode);
  });
  new ResizeObserver(()=>draw()).observe(viewport);
  ready.then(()=>{if(location.hash==='#all')gallery();else show(index,'model')});
})();
