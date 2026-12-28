'use strict';
(()=>{
  const T=THREE, $=s=>document.querySelector(s), host=$('main'), canvas=$('canvas');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.outputEncoding=T.sRGBEncoding;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,5200);
  const sun=new T.DirectionalLight(),ambient=new T.HemisphereLight(),fill=new T.DirectionalLight();
  scene.add(sun,ambient,fill,sun.target);
  sun.castShadow=true;
  const shadow=sun.shadow;
  shadow.mapSize.set(4096,4096);shadow.normalBias=.057;shadow.bias=-.00022;
  shadow.camera.near=1;shadow.camera.far=1480;
  fill.position.set(6,3,-4);
  const rad=Math.PI/180;
  const night={value:0};
  // A soft reflected sky above the horizon and lit rooms behind individual glass panes.
  function finish(type){
    const glass=type==='glass',metal=type==='metal';
    const material=new T.MeshStandardMaterial({
      vertexColors:true,side:T.DoubleSide,roughness:glass?.28:metal?.49:.82,metalness:glass?.13:metal?.14:0
    });
    if(glass||type==='light'){
      material.customProgramCacheKey=()=>type;
      material.onBeforeCompile=shader=>{
        shader.uniforms.night=night;
        shader.vertexShader='attribute float lamps; varying float vLamp; varying float altitude; varying vec3 local;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\nvLamp=lamps;altitude=position.y;local=position;');
        shader.fragmentShader='varying float vLamp; varying float altitude; varying vec3 local; uniform float night;\n'+shader.fragmentShader
          .replace('#include <emissivemap_fragment>',glass?`
            float sky=clamp(.04+altitude*.0084+.28*normal.x,.0,1.);
            float edge=fract(altitude/3.2);
            float u=dot(local.xz,vec2(.71,.59))+.36*normal.x;
            float roofline=13.+21.*fract(sin(floor(u*.43)+14.8)*9182.)+4.*sin(u*.83);
            float reflected=smoothstep(roofline-1.6,roofline+1.6,altitude);
            float cloud=.45+.29*sin(.15*altitude+.42*u)+.21*sin(.22*altitude-.15*u);
            float shade=clamp(.65+.42*sin(edge*3.14),.5,1.);
            diffuseColor.rgb*=mix(.69,1.07,reflected)*shade;
            totalEmissiveRadiance+=(1.-night)*vec3(.102,.135,.16)*cloud*sky*reflected;
            float angle = pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
            totalEmissiveRadiance += (1.-.92*night)*(vec3(.13,.22,.28)*sky*.46+angle*vec3(.15,.25,.31));
            float blinds=.57+.43*smoothstep(.0,.18,edge)*(1.-smoothstep(.63,1.,edge));
            float interior=mix(.48,.9,smoothstep(.0,.42,fract(2.65*u)));
            totalEmissiveRadiance += night * (.03*vec3(.25,.44,.68)+interior*blinds*pow(vLamp,1.89)*mix(vec3(1.,.61,.316),vec3(.48,.671,.79),step(.908,vLamp)));
          `:`totalEmissiveRadiance += vColor.rgb * (.14+night*1.95)*vLamp;`);
      };
    }
    return material;
  }
  const surfaces=new Map();
  function meshGroup(batches){
    const group=new T.Group();
    for(const [type,b] of Object.entries(batches)){
      const g=new T.BufferGeometry();
      for(const [key,data,size] of [['position',b.p,3],['normal',b.n,3],['color',b.rgb,3],['lamps',b.light,1]])
        g.setAttribute(key,new T.Float32BufferAttribute(data,size));
      g.setIndex(b.i);
      if(!surfaces.has(type))surfaces.set(type,finish(type));
      const mesh=new T.Mesh(g,surfaces.get(type));
      mesh.receiveShadow=mesh.castShadow=true;
      group.add(mesh);
    }
    return group;
  }
  // The construction pad and contact shadow are viewer aids only and stay out of the model files.
  const contact=document.createElement('canvas');
  contact.width=contact.height=128;
  const paint=contact.getContext('2d'),blur=paint.createRadialGradient(64,64,1,64,64,64);
  blur.addColorStop(0,'rgba(12,25,36,.45)');blur.addColorStop(.58,'rgba(17,28,40,.27)');blur.addColorStop(1,'transparent');
  paint.fillStyle=blur;paint.fillRect(0,0,128,128);
  const smudge=new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),transparent:true,depthWrite:false});
  const ground=new T.Mesh(new T.PlaneGeometry(1800,1800),new T.ShadowMaterial({color:0x20384e,opacity:.14}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.5;ground.receiveShadow=true;
  scene.add(ground);
  const blocks=sites.map((site,i)=>{
    const k=architecture(T,site);
    models[site.key](k,site);street(k,site,layout);
    const block=meshGroup(k.batches);
    const pad=architecture(T,site);
    pad.slab(0xb6b2a5,pad.rect(site.w,site.d,.28),-.49,.28);
    pad.slab(0xe8e2d6,pad.rect(site.w,site.d,.28),-.21,.215);
    const stage=meshGroup(pad.batches);
    const ao=new T.Mesh(new T.PlaneGeometry(site.w*2.1,site.d*2.1),smudge);
    ao.rotation.x=-Math.PI/2;ao.position.y=-.493;
    stage.add(ao);block.add(stage);block.userData.pad=stage;block.userData.id=i;block.userData.plans=k.plans;
    scene.add(block);
    return block;
  });
  const marker=new T.Group(),markerMat=new T.MeshBasicMaterial({color:0xf77632});
  const plotOutline=new T.Mesh(new T.RingGeometry(.94,1,4,1,Math.PI*.25),markerMat);
  plotOutline.rotation.x=-Math.PI/2;
  const doorMarker=new T.Mesh(new T.ConeGeometry(1.04,3.14,6),markerMat);
  doorMarker.rotation.z=Math.PI;
  marker.add(plotOutline,doorMarker);scene.add(marker);
  const tabs=Array.from(document.querySelectorAll('nav button'));
  const selector=sites.map((s,i)=>{
    const button=document.createElement('button');
    button.innerHTML='<strong>'+s.name+'</strong><small>'+s.roof+' m</small>';
    button.title=s.district+' · '+s.street+' · '+s.floors+' 层';
    button.onclick=()=>show(mode==='all'?'one':mode,i);
    $('footer').append(button);
    return button;
  });
  let mode,selected=0,context,zoom,pitch,yaw,px,py,scale,width,height;
  let closeup=false,pivotX,pivotY;
  const phone=()=>host.clientWidth<=680;
  const compass={E:'东',S:'南',W:'西',N:'北'};
  const highlights={
    exchange:[[1,'大堂'],[7,'资管'],[20,'退台'],[38,'机房']],
    dawn:[[1,'接待'],[8,'折窗'],[23,'茶水间'],[28,'观景']],
    galaxy:[[1,'前厅'],[8,'办公'],[17,'环廊'],[27,'屋顶']],
    gate:[[2,'董事会'],[7,'双翼'],[19,'连廊'],[24,'北翼']],
    iron:[[1,'接待'],[2,'路演'],[9,'花园'],[22,'办公']],
    civic:[[1,'受理'],[8,'公服'],[15,'庭院'],[21,'会议']],
    bay:[[1,'大堂'],[2,'婚宴'],[3,'健身'],[8,'客房']],
    marine:[[1,'海图'],[8,'调度'],[17,'海景花园'],[20,'屋顶']],
    moon:[[1,'礼宾'],[4,'水台'],[7,'退台'],[10,'套房']]
  };
  const chosen=[6,7,16,18,1,14,1,7,3];
  let room,roomData,routeLayer,routeData,routeIndex=0,trace=false;
  let labels=false,annotations=[],outline=[];
  function markRooms(data){
    const used=new Set();
    annotations=[];
    for(const m of data.zones){
      const title=m.type==='suite'?'客房 '+m.number:m.name;
      const route=routeData.findIndex(line=>line.label===title);
      if(used.has(title)||route<0||m.type==='sill')continue;
      used.add(title);
      const button=document.createElement('button');
      button.textContent=m.number?m.number+(m.twin?' 双床':' 大床'):title;
      button.title='显示通往'+title+'的动线';
      button.onclick=()=>{
        routeIndex=route;trace=true;$('#target').value=route;drawPath();draw();
      };
      annotations.push({button,route,anchor:new T.Vector3(m.x,1.02,m.z)});
    }
    $('#tags').replaceChildren(...annotations.map(a=>a.button));
  }
  function drawTags(){
    $('#areas').setAttribute('aria-pressed',labels);
    $('#tags').hidden=mode!=='floor'||!labels;
    if($('#tags').hidden)return;
    const seen=[],bounds=$('#inside').getBoundingClientRect(),top=host.getBoundingClientRect().top;
    for(const {button,anchor,route} of [...annotations].sort((a,b)=>Number(b.route===routeIndex)-Number(a.route===routeIndex))){
      const v=anchor.clone().project(camera),x=(1+v.x)*width/2,y=(1-v.y)*height/2;
      button.style.left=x+'px';button.style.top=y+'px';button.hidden=false;
      button.setAttribute('aria-pressed',trace&&route===routeIndex);
      const w=button.offsetWidth/2+2,h=button.offsetHeight/2+2;
      button.hidden=x<w||y<h||x>width-w||y>height-h||x+w>bounds.left&&y+h>bounds.top-top&&y-h<bounds.bottom-top||
        seen.some(a=>Math.abs(a.x-x)<a.w+w&&Math.abs(a.y-y)<a.h+h);
      if(!button.hidden)seen.push({x,y,w,h});
    }
  }
  const dispose=group=>{
    if(!group)return;
    scene.remove(group);
    group.traverse(m=>{if(m.geometry)m.geometry.dispose();});
  };
  const ink=new T.MeshBasicMaterial({color:0xcb532b});
  const rim=new T.MeshBasicMaterial({color:0xfffcdb});
  function drawPath(){
    dispose(routeLayer);routeLayer=null;
    $('#trace').setAttribute('aria-pressed',trace);
    $('#trace').textContent=trace?'隐藏动线':'显示动线';
    if(!trace||mode!=='floor'||!routeData[routeIndex])return;
    routeLayer=new T.Group();
    const path=routeData[routeIndex].path.map(([x,z])=>new T.Vector3(x,.114,z));
    function dot(v,r,mat,dy){
      const m=new T.Mesh(new T.CylinderGeometry(r,r,.017,24),mat);
      m.position.copy(v);m.position.y+=dy;routeLayer.add(m);
    }
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      const m=new T.Mesh(new T.CylinderGeometry(.078,.078,a.distanceTo(b),12),ink);
      m.position.lerpVectors(a,b,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());
      routeLayer.add(m);dot(a,.081,ink,.028);
    }
    for(const v of [path[0],path.at(-1)]){
      dot(v,.273,rim,.081);dot(v,.208,ink,.106);
    }
    dot(path[0],.103,rim,.13);
    scene.add(routeLayer);
  }
  function populate(){
    dispose(room);room=null;dispose(routeLayer);routeLayer=null;
    if(mode!=='floor')return;
    const site=sites[selected],level=chosen[selected];
    const data=layout(site,level,blocks[selected].userData.plans[level]);
    outline=data.parts.flatMap(p=>p.loop).concat(...data.decks);
    roomData=fittings(architecture(T,site),site,data);
    room=meshGroup(roomData);scene.add(room);
    const levels=site.levels,axis=site.key==='gate'||site.key==='moon'?1:0;
    $('#section').replaceChildren(...blocks[selected].userData.plans.map(({parts},index)=>{
      const button=document.createElement('button');
      for(const part of parts){
        const coords=part.loop.map(x=>x[axis]),l=Math.min(...coords),r=Math.max(...coords);
        const band=document.createElement('i');
        band.style.left=(50+3.4*l)+'%';band.style.width=(3.4*(r-l))+'%';
        button.append(band);
      }
      button.title=levels[index].label+' · '+levels[index].tenant;
      button.setAttribute('aria-label',levels[index].label);
      button.setAttribute('aria-pressed',index===level);
      button.onclick=()=>go(index);
      return button;
    }));
    $('#roomKicker').textContent=site.name+'　/　'+levels[level].label+'　·　标高 '+levels[level].y+' m';
    $('#inside h4').textContent=data.name;
    $('#intent').textContent=data.note;
    $('#level').replaceChildren(...levels.map((v,i)=>{
      const title=i===1&&['gate','iron','bay'].includes(site.key)?dataLabel(site.key):
        site.key==='gate'&&i===18?'连廊茶座与客房':site.key==='gate'&&i===19?'连廊阅读室与客房':
        v.tenant.replace(site.name,'').replace(/ · F\d+$/,'').trim().replace(/^(?:F\d+|\d+F) /,'');
      return new Option('F'+(i+1)+'　'+title,i);
    }));
    function dataLabel(key){return {gate:'董事会与餐厅',iron:'投资者路演',bay:'婚宴厅'}[key];}
    $('#level').value=level;
    $('#next').disabled=level>=site.floors-1;
    $('#prev').disabled=level===0;
    $('#shortcuts').replaceChildren(...highlights[site.key].map(([index,text])=>{
      const btn=document.createElement('button');
      btn.textContent='F'+index+' '+text;btn.setAttribute('aria-pressed',index===level+1);
      btn.onclick=()=>go(index-1);
      return btn;
    }));
    routeData=routes(data).lines;routeIndex=0;markRooms(data);
    $('#target').replaceChildren(...routeData.map((v,i)=>new Option(v.how+' → '+v.label+'　'+v.distance+' m',i)));
    $('#target').title='按 0.2 米网格估算的平面通行距离';
    drawPath();
  }
  function go(i){
    if(i<0||i>=sites[selected].floors)return;
    chosen[selected]=i;populate();draw();
  }
  $('#prev').onclick=()=>go(chosen[selected]-1);
  $('#next').onclick=()=>go(chosen[selected]+1);
  $('#level').onchange=e=>{go(+e.target.value);e.target.blur();};
  $('#plan').onclick=()=>{labels=true;$('#top').click();};
  $('#axis').onclick=()=>{labels=false;reset();};
  $('#areas').onclick=()=>{labels=!labels;drawTags();};
  $('#trace').onclick=()=>{trace=!trace;drawPath();draw();};
  $('#target').onchange=e=>{routeIndex=+e.target.value;e.target.blur();trace=true;drawPath();draw();};
  $('#export').onclick=()=>{
    const site=sites[selected],floor=site.levels[chosen[selected]];
    const blob=new Blob([glb(site,roomData,floor)],{type:'model/gltf-binary'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=site.name+'-'+floor.label+'.glb';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
  };
  function info(){
    $('#inside').hidden=mode!=='floor';
    const s=sites[selected],address=s.district+'　/　'+s.street+' · '+compass[s.dir]+'门';
    $('#guide').hidden=mode!=='all';$('#detail').hidden=mode!=='one';
    $('#mapInfo').hidden=$('#north').hidden=mode!=='map';
    $('#crest').hidden=s.key!=='exchange';
    $('#crest').textContent=closeup?'看全楼':'塔冠特写';
    $('#kicker').textContent='NO. '+String(selected+1).padStart(2,'0')+'　/　'+s.district;
    $('h2').textContent=s.name;$('#location').textContent=s.street+'　·　'+compass[s.dir]+'门';
    $('#metrics').innerHTML=[['屋面',s.roof+' m'],['楼层',s.floors+' 层'],['地块',s.w+' × '+s.d+' m']]
      .map(([k,v])=>'<div><span>'+k+'</span><strong>'+v+'</strong></div>').join('');
    $('h3').textContent=s.title;$('#desc').textContent=s.text;
    $('#palette').innerHTML=s.palette.map(([c,h])=>'<span><i style="background:'+h+'"></i>'+c+'</span>').join('');
    $('#mapInfo div').innerHTML='<b>'+s.name+'</b>'+s.roof+' m<p>'+address+'</p><small>地块中心　X '+s.x+'　Z '+s.z+'　 ·　橙色标记为入口</small>';
    $('#hint').textContent=closeup?'':phone()?'拖动旋转 · 双指缩放':mode==='all'?'点击楼身细看　 ·　拖动旋转　 ·　滚轮缩放':
      mode==='floor'?'拖动旋转　 ·　↑ ↓ 切换楼层　 ·　动线为平面估算':mode==='one'?'点击楼层进入室内　 ·　拖动旋转　 ·　滚轮缩放':
      '拖动旋转　 ·　右键平移　 ·　滚轮缩放'+(mode==='map'?'　 ·　邻楼为简化体块':'');
    tabs.forEach(t=>t.setAttribute('aria-pressed',t.dataset.view===mode));
    selector.forEach((t,i)=>t.setAttribute('aria-pressed',mode!=='all'&&i===selected));
    if(mode!=='all')selector[selected].scrollIntoView({block:'nearest',inline:'center'});
  }
  function lights(){
    const dark=night.value===1;
    document.body.classList.toggle('night',dark);
    $('#light span').textContent=dark?'日景':'夜景';
    $('#light path').setAttribute('d',dark?'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z':'M20.7 14.3A9 9 0 0 1 9.7 3.2a9 9 0 1 0 11 11.1Z');
    sun.color.setHex(dark?0xb4d5ff:0xffe4bb);
    ambient.color.setHex(dark?0x759cdb:0xe6f5ff);
    ambient.groundColor.setHex(dark?0x34405d:0xd7c3af);
    
    fill.color.setHex(dark?0x7786de:0xc9e2ff);fill.intensity=dark?.15:.135;
    ground.material.opacity=dark?.32:.095;
    ground.material.color.setHex(dark?0x000816:0x364861);
  }
  function reset(){
    zoom=1;px=py=0;
    yaw=mode==='all'?0:mode==='floor'?-19:mode==='one'?sites[selected].view:({N:155,S:-25,E:64,W:-64})[sites[selected].dir];
    pitch=mode==='all'?9:mode==='floor'?53:mode==='map'?39:closeup?7:sites[selected].key==='marine'?9:15;
    draw();
  }
  function show(next,index=selected,detail=false){
    closeup=detail;
    mode=next;selected=(index+sites.length)%sites.length;
    document.body.dataset.mode=mode;
    if(mode==='map'&&!context){
      const town=neighbourhood(T,architecture(T,{floors:0}),mapData);
      context=meshGroup(town.batches);
      const geo=context.children[Object.keys(town.batches).indexOf('stone')].geometry;
      context.userData={spans:town.spans,geo,full:geo.index.array.slice()};
      scene.add(context);
    }
    if(context)context.visible=mode==='map';
    marker.visible=mode==='map';ground.visible=mode!=='map';
    populate();info();reset();
  }
  let foreground=false;
  $('#foreground').onclick=()=>{
    foreground=!foreground;
    $('#foreground').setAttribute('aria-pressed',foreground);
    $('#foreground').textContent=foreground?'隐藏遮挡建筑':'显示前景建筑';
    draw();
  };
  // Remove entire foreground meshes by index range. Roads, site positions and adjacent blocks stay put.
  function reveal(s,angle,pitch){
    const {spans,geo,full}=context.userData;
    const sn=Math.sin(angle),cs=Math.cos(angle);
    const occludes=({x,z,w,d,h})=>{
      if(foreground)return false;
      const u=(x-s.x)*cs-(z-s.z)*sn,v=(x-s.x)*sn+(z-s.z)*cs;
      const edge=v-(Math.abs(sn)*(w+s.w)+Math.abs(cs)*(d+s.d))/2;
      return v>0&&Math.abs(u)<(Math.abs(cs)*(w+s.w)+Math.abs(sn)*(d+s.d))/2+1.4&&h>edge*Math.tan(pitch);
    };
    const out=geo.index.array;
    out.set(full);
    for(const span of spans)if(occludes(span))out.fill(0,span.start,span.end);
    geo.index.needsUpdate=true;
    return occludes;
  }
  function draw(){
    const all=mode==='all',indoor=mode==='floor',map=mode==='map',single=mode==='one',s=sites[selected];
    const narrow=phone(),columns=all&&(width/height<1.16)?3:9;
    const rows=9/columns,space=columns===9?38.5:43;
    const skyHeight=Math.max(...sites.map(t=>t.top));
    const band=rows===1?0:skyHeight+7;
    const p=pitch*rad,angle=map||indoor?yaw*rad:0;
    const focus=new T.Vector3(map?s.x:0,0,map?s.z:0);
    let shiftX=0,shiftY=0;
    // In a phone close-up, the tower continues past the camera. Fade the lower
    // floors out above the description instead of letting them obscure its text.
    const cut=closeup&&narrow?height-$('#detail').offsetHeight-59:0;
    canvas.style.maskImage=cut?'linear-gradient(#000 '+(cut-33)+'px, transparent '+cut+'px)':'';
    if(all){
      const vertical=(rows-1)*band+skyHeight*Math.cos(p)+36*Math.sin(p);
      scale=Math.min(width/(columns*space+12),Math.max(140,height-112)/vertical);
      focus.y=skyHeight*.5-1;
      shiftY=0;
    }else if(indoor){
      const panel=narrow?$('#inside').offsetHeight+58:0;
      // Fit the projected slab, including terraces and the offset upper floor of a split tower.
      const ca=Math.cos(angle),sa=Math.sin(angle);
      const bounds=values=>{
        const l=Math.min(...values),r=Math.max(...values);
        return [r-l,(r+l)/2];
      };
      const [dw,mx]=bounds(outline.map(([x,z])=>ca*x-sa*z));
      const [depth,mz]=bounds(outline.map(([x,z])=>sa*x+ca*z));
      const dd=depth*Math.sin(p)+3.13*Math.cos(p);
      const rail=$('#section').offsetWidth?96:0;
      const right=narrow?width:width*.95-$('#inside').offsetWidth;
      const useWidth=right-rail;
      scale=Math.min(.922*useWidth/(dw+.36),Math.max(74,height-panel-(narrow?37:76))/(dd+.46));
      focus.set(ca*mx+sa*mz,.78,-sa*mx+ca*mz);
      shiftX=(rail+right-width)/2;shiftY=narrow?-panel/2+4:-5;
    }else if(single){
      const panel=narrow?$('#detail').offsetHeight+66:0;
      scale=Math.min(width*(narrow?.86:.5)/40,Math.max(92,height-panel-86)/(s.top*Math.cos(p)+34*Math.sin(p)));
      focus.y=s.top*.5;
      if(closeup){
        scale=Math.min(width*(narrow?.87:.46)/22,Math.max(94,height-panel-88)/31);
        focus.y=s.top-15.4;
      }
      shiftX=narrow?0:-width*.157;shiftY=narrow?-(panel-10)/2:-8;
    }else{
      scale=Math.min(width/158,height/(s.roof+70));
      focus.y=s.roof*.42;
      plotOutline.scale.set((s.w+1.45)*.7071,(s.d+1.45)*.7071,1);
      plotOutline.position.set(s.x,.19,s.z);
      doorMarker.position.set(s.approach[0],2.12,s.approach[1]);
      const bearing=Math.atan2(Math.sin(angle),Math.cos(angle)*Math.sin(p));
      $('#north svg').style.transform='rotate('+bearing+'rad)';
      $('#north text').setAttribute('transform','rotate('+(-bearing/rad)+' 30 10)');
    }
    pivotX=width/2+shiftX;pivotY=height/2+shiftY;
    scale*=zoom;
    const up=new T.Vector3(-Math.sin(angle)*Math.sin(p),Math.cos(p),-Math.cos(angle)*Math.sin(p));
    const right=new T.Vector3(Math.cos(angle),0,-Math.sin(angle));
    const dir=new T.Vector3(Math.sin(angle)*Math.cos(p),Math.sin(p),Math.cos(angle)*Math.cos(p));
    const behind=map?reveal(s,angle,p):null;
    blocks.forEach((b,i)=>{
      b.visible=!indoor&&(!single||i===selected)&&!(map&&i!==selected&&behind({...sites[i],h:sites[i].top}));
      b.userData.pad.visible=!map;
      b.rotation.y=map?0:-(yaw+(all?sites[i].view:0))*rad;
      const row=(rows-1)/2-Math.floor(i/columns);
      if(map)b.position.set(sites[i].x,0,sites[i].z);
      else if(single)b.position.set(0,0,0);
      else b.position.copy(up).multiplyScalar(row*band).addScaledVector(right,(i%columns-(columns-1)/2)*space);
    });
    ground.visible=!map&&rows===1;ground.position.y=indoor?-.52:-.5;
    const day=!night.value;
    sun.intensity=indoor?(day?.74:.39):(day?.99:.245);
    ambient.intensity=indoor?(day?.59:.51):(day?.54:.26);
    sun.target.position.copy(focus);
    sun.position.copy(focus).add(new T.Vector3(-340,410,184));
    shadow.normalBias=indoor?.023:.057;
    const r=indoor?21:map?Math.max(165,Math.min(680,width/scale*.88)):single?Math.max(58,s.top*.73):210;
    Object.assign(shadow.camera,{left:-r,right:r,top:r,bottom:-r});
    shadow.camera.updateProjectionMatrix();
    focus.addScaledVector(right,(-shiftX-px)/scale).addScaledVector(up,(shiftY+py)/scale);
    camera.position.copy(focus).addScaledVector(dir,2600);camera.up.copy(up);camera.lookAt(focus);
    Object.assign(camera,{left:-width/(2*scale),right:width/(2*scale),top:height/(2*scale),bottom:-height/(2*scale)});
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);drawTags();
  }
  function resize(){
    width=host.clientWidth;height=host.clientHeight;
    renderer.setSize(width,height,false);
    info();draw();
  }
  function magnify(f,x=pivotX,y=pivotY){
    const value=Math.max(mode==='map'?.12:.72,Math.min(mode==='map'?13:6,zoom*f));
    px=(px-x+pivotX)*value/zoom+x-pivotX;
    py=(py-y+pivotY)*value/zoom+y-pivotY;
    zoom=value;
    draw();
  }
  const pointers=new Map();
  let moved=0;
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    moved=pointers.size===1?0:10;
  };
  const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const old=pointers.get(e.pointerId),now=[e.clientX,e.clientY],dx=now[0]-old[0],dy=now[1]-old[1];
    pointers.set(e.pointerId,now);moved+=Math.hypot(dx,dy);
    if(pointers.size===2){
      const other=[...pointers.values()].find(p=>p!==now);
      magnify(distance(other,now)/Math.max(1,distance(other,old)));
    }else if(e.buttons===2||e.shiftKey){px+=dx;py+=dy;draw();}
    else{
      yaw+=dx*.37;pitch=Math.max(0,Math.min(89.95,pitch+dy*.31));
      draw();
    }
  };
  canvas.onpointerup=e=>{
    pointers.delete(e.pointerId);
    if(moved>=5||mode==='floor'||e.button!==0)return;
    const bounds=canvas.getBoundingClientRect();
    const mouse=new T.Vector2((e.clientX-bounds.left)*2/width-1,1-(e.clientY-bounds.top)*2/height);
    const ray=new T.Raycaster();
    ray.setFromCamera(mouse,camera);
    const hit=ray.intersectObjects(blocks.filter(b=>b.visible).flatMap(b=>b.children.filter(m=>m.isMesh)),false)[0];
    if(!hit)return;
    if(mode==='one'){
      const site=sites[selected];
      if(site.key==='exchange'&&hit.point.y>=site.roof){show('one',selected,!closeup);return;}
      chosen[selected]=Math.max(0,Math.min(site.floors-1,site.levels.findLastIndex(f=>f.y<=hit.point.y)));
      show('floor');
    }else show(mode==='map'?'map':'one',hit.object.parent.userData.id);
  };
  canvas.onpointercancel=e=>pointers.delete(e.pointerId);
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    magnify(Math.exp(-Math.max(-180,Math.min(180,e.deltaY))*.0022),e.offsetX,e.offsetY);
  },{passive:false});
  tabs.forEach(t=>t.onclick=()=>show(t.dataset.view));
  $('#crest').onclick=()=>show('one',selected,!closeup);
  $('#into').onclick=()=>show('floor');$('#locate').onclick=()=>show('map');$('#reset').onclick=reset;
  $('#plus').onclick=()=>magnify(1.28);$('#minus').onclick=()=>magnify(1/1.28);
  $('#top').onclick=()=>{yaw=0;pitch=89.95;zoom=1;px=py=0;draw();};
  $('#elevation').onclick=()=>{yaw=0;pitch=mode==='map'?18:mode==='floor'?23:0;zoom=1;px=py=0;draw();};
  $('#light').onclick=()=>{night.value=1-night.value;lights();draw();};
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='SELECT'&&e.key!=='Escape')return;
    const change=i=>show(mode==='all'?'one':mode,i);
    if(e.key==='Escape')show('all');
    else if(mode==='floor'&&e.key==='ArrowUp')go(chosen[selected]+1);
    else if(mode==='floor'&&e.key==='ArrowDown')go(chosen[selected]-1);
    else if(e.key==='ArrowRight')change(selected+1);
    else if(e.key==='ArrowLeft')change(selected-1);
    else if(/^[1-9]$/.test(e.key))change(+e.key-1);
    else if(e.key==='0')reset();
    else return;
    e.preventDefault();
  });
  window.addEventListener('resize',resize);
  width=host.clientWidth;height=host.clientHeight;
  renderer.setSize(width,height,false);
  lights();
  const deepLink=location.hash.match(/^#([a-z]+)-([0-9]+)$/);
  const destination=deepLink?sites.findIndex(s=>s.key===deepLink[1]):-1;
  if(destination>=0){
    chosen[destination]=Math.min(sites[destination].floors-1,Math.max(0,+deepLink[2]-1));
    show('floor',destination);
  }else if(location.hash==='#crown')show('one',0,true);
  else if(location.hash==='#marine')show('one',sites.findIndex(s=>s.key==='marine'));
  else show('all');
})();
