// 只为近处站台保留双面屏。远处的箱体、支架由街具实例批次绘制。
function busStationBoards(S){
  const slots=[],surface=new THREE.PlaneGeometry(1.03,.565);
  let tick=-1,lastX=Infinity,lastZ=Infinity;
  function build(){
    const cv=inkCanvas(640,352),map=new THREE.CanvasTexture(cv);
    map.encoding=THREE.sRGBEncoding;
    S.textures.push(map);
    const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
    const group=new THREE.Group();
    group.name='bus:arrivals';
    for(const sign of [1,-1]){
      const face=new THREE.Mesh(surface,material);
      face.position.z=sign*.07;
      if(sign<0)face.rotation.y=Math.PI;
      group.add(face);
    }
    S.group.add(group);
    return {group,map,g:cv.getContext('2d'),key:''};
  }
  function write(slot,st){
    const pages=Math.ceil(st.calls.length/3),page=Math.floor(S.simTime/5)%pages;
    const calls=st.calls.slice(page*3,page*3+3);
    const times=calls.map(call=>busTimeText(call,busArrivals(call,S.buses.available,S.wf)));
    const key=st.id+page+times.join('|');
    if(slot.key===key)return;
    slot.key=key;
    slot.group.position.set(st.x,st.y+1.607,st.z);
    slot.group.rotation.y=st.yaw;
    const g=slot.g;
    g.fillStyle='#10232a';g.fillRect(0,0,640,352);
    g.fillStyle='#205650';g.fillRect(0,0,640,83);
    function label(str,x,y,size,w,color,align='left'){
      g.font='bold '+size+'px "PingFang SC", sans-serif';
      g.fillStyle=color;g.textBaseline='middle';g.textAlign=align;
      g.fillText(str,x,y,w);
    }
    label(st.name,18,39,49,366,'#fff5d6');
    label('下一班'+(pages>1?'  '+(page+1)+'/'+pages:''),619,40,33,200,'#bef2de','right');
    calls.forEach((call,i)=>{
      const line=call.run.line,y=126+i*84;
      if(i){g.fillStyle='#375055';g.fillRect(17,y-42,606,2);}
      g.fillStyle='#'+line.color.toString(16).padStart(6,'0');g.fillRect(15,y-30,94,60);
      label(line.id,62,y,44,88,'#fff9ee','center');
      label('→ '+busNextName(call.next),124,y,36,275,'#f4f1df');
      label(times[i],622,y,40,207,line.closed?'#fc897d':'#ffe07a','right');
    });
    if(calls.length<3)label(st.id+'   潮湾公交',18,319,27,400,'#84b4ae');
    slot.map.needsUpdate=true;
  }
  return function update(force,eye=S.playerRef){
    if(!eye)return;
    const {x,z}=eye;
    const now=Math.floor(S.simTime*4);
    // A jump between streets must replace the set of visible screens even
    // when the next timetable refresh is still a fraction of a second away.
    if(!force&&tick===now&&CityMath.dist2(x,z,lastX,lastZ)<4&&
       !slots.some(slot=>slot.group.visible&&slot.stop.broken))return;
    tick=now;lastX=x;lastZ=z;
    let n=0;
    for(const st of S.sites.busStops){
      if(st.broken||CityMath.dist2(x,z,st.x,st.z)>24*24)continue;
      const slot=slots[n]??=build();
      slot.stop=st;slot.group.visible=true;
      write(slot,st);n++;
    }
    for(;n<slots.length;n++)slots[n].group.visible=false;
  };
}
