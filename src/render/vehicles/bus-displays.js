// 每个近景车位只分配一次车门和线路屏。车身、玻璃与动件的原点和压溃量相同。
function busFittings(S,model){
  const glass=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.24,
    roughness:.19,metalness:.28,depthWrite:false});
  const doorGlass=new THREE.BoxGeometry(.009,1.18,.119);
  const pane=new THREE.MeshStandardMaterial({color:0x76a3ae,transparent:true,opacity:.31,
    roughness:.22,metalness:.17,depthWrite:false});
  const screen=new THREE.PlaneGeometry(1,1);
  const slots=[];
  let used=0;
  function build(){
    const group=new THREE.Group();
    group.name='bus:cabin';
    S.group.add(group);
    group.add(new THREE.Mesh(model.glass,glass));
    const leaves=new THREE.InstancedMesh(model.leaf,RoadModels.vehicleFinish(),8);
    const windows=new THREE.InstancedMesh(doorGlass,pane,8);
    leaves.frustumCulled=windows.frustumCulled=false;
    group.add(leaves,windows);
    const cv=inkCanvas(640,112),g=cv.getContext('2d');
    const map=new THREE.CanvasTexture(cv);
    map.encoding=THREE.sRGBEncoding;
    S.textures.push(map);
    const mat=new THREE.MeshBasicMaterial({map,toneMapped:false});
    function led(x,y,z,yaw,w){
      const mesh=new THREE.Mesh(screen,mat);
      mesh.scale.set(w,w*.175,1);
      mesh.position.set(x,y,z);mesh.rotation.y=yaw;
      group.add(mesh);
    }
    led(0,1.505,2.527,0,.849);
    led(0,1.49,-2.542,Math.PI,.799);
    led(-.556,1.469,1.178,-Math.PI/2,.982);
    led(0,1.491,2.329,Math.PI,.832);
    return {group,map,g,windows,leaves,angle:-1,text:''};
  }
  function display(slot,b){
    const line=b.run.line;
    const next=b.call?b.call.next:b.next;
    const name=line.closed?'本局停运':!b.inService?'暂停服务':b.request?'临时停车，请扶稳':
      !b.call&&busDwelling(b)?'临时停车，注意下车':'下一站  '+busNextName(next);
    if(slot.text===line.id+name)return;
    slot.text=line.id+name;
    const g=slot.g;
    g.fillStyle='#101f23';g.fillRect(0,0,640,112);
    g.fillStyle='#'+line.color.toString(16).padStart(6,'0');
    g.fillRect(5,6,139,100);
    g.fillStyle='#fff5d6';g.font='bold 82px "PingFang SC", sans-serif';
    g.textAlign='center';g.textBaseline='middle';g.fillText(line.id,74,55,128);
    g.fillStyle='#ffce66';g.font='bold 53px "PingFang SC", sans-serif';g.fillText(name,389,55,471);
    slot.map.needsUpdate=true;
  }
  const matrix=new THREE.Matrix4();
  function fold(slot,b){
    const mask=Number(AssetDamage.broken(b.doors[0]))+2*Number(AssetDamage.broken(b.doors[1]));
    if(b.door===slot.angle&&mask===slot.mask)return;
    slot.angle=b.door;slot.mask=mask;
    const a=b.door*BusCabin.foldAngle,w=BusCabin.doorWidth*.25;
    let i=0;
    for(const o of b.doors)if(!AssetDamage.broken(o))for(const side of [-1,1])for(let j=0;j<2;j++){
      const x=BusCabin.doorX-w*.5*Math.sin(a),v=o.z+side*(2*w-w*(j+.5)*Math.cos(a));
      matrix.makeRotationY(a*side*(1-2*j));
      slot.leaves.setMatrixAt(i,matrix.setPosition(x,0,v));
      slot.windows.setMatrixAt(i++,matrix.setPosition(x,.916,v));
    }
    slot.leaves.count=slot.windows.count=i;
    slot.leaves.instanceMatrix.needsUpdate=slot.windows.instanceMatrix.needsUpdate=true;
  }
  function add(car,x,y,z,yaw,slope,roll,sy){
    const slot=slots[used]??=build();used++;
    const root=slot.group;
    root.visible=true;
    root.position.set(x,y,z);root.rotation.set(-slope,yaw,roll,'YXZ');
    root.scale.set(car.scale,sy,car.scale);
    fold(slot,car.bus);display(slot,car.bus);
  }
  function finish(){
    for(let i=used;i<slots.length;i++)slots[i].group.visible=false;
    used=0;
  }
  return {add,finish};
}
