// 事故车使用道路车辆原模型，列车保留运营时的门扇和玻璃。
const ImpactModels=(()=>{
  function retire(model,train){
    model.visible=false;
    if(train)return;
    model.removeFromParent();
    for(const m of model.children)m.dispose();
  }

  function place(model,p){
    model.position.set(p.x,p.y,p.z);
    model.rotation.set(-p.slope,p.yaw,p.roll,'YXZ');
  }
  // 车道朝向在 Z 轴。保留涂装和车轮，不再由道路跟驰逻辑写回原车坐标。
  function carModel(root,car,mesh){
    const group=new THREE.Group();
    for(const src of [mesh.paintMesh,mesh.trimMesh,mesh.lightMesh,mesh.windshield]){
      if(!src)continue;
      const obj=new THREE.InstancedMesh(src.geometry,src.material,1);
      obj.setMatrixAt(0,new THREE.Matrix4());obj.frustumCulled=false;
      if(src===mesh.paintMesh)obj.setColorAt(0,new THREE.Color(car.colorHex).convertSRGBToLinear());
      if(src===mesh.lightMesh)obj.setColorAt(0,new THREE.Color().setScalar(.1));
      group.add(obj);
    }
    group.add(RoadModels.runningGear(mesh.wheel,car.wheelRoll||0));
    group.scale.setScalar(car.scale);root.add(group);
    group.position.set(car.x,car.y,car.z);group.rotation.y=car.yaw;
    group.name='impact:'+car.type;
    return group;
  }

  // 车头、轮缘、门扇与车顶在侧翻时都可能先接地。只在撞击时读取一次，
  // 以 10 厘米见方的小格保留轴向与斜向支点，后续支撑求解不访问网格。
  function hull(model){
    const cells=new Map();
    const instance=new THREE.Matrix4(),point=new THREE.Vector3();
    const scale=new THREE.Matrix4().makeScale(model.scale.x,model.scale.y,model.scale.z);
    function include(g,m){
      const pos=g.attributes.position;
      for(let i=0;i<pos.count;i++){
        const v=point.fromBufferAttribute(pos,i).applyMatrix4(m);
        const key=Math.floor(v.x*10)+Math.floor(v.y*10)*512+Math.floor(v.z*10)*262144;
        let cell=cells.get(key);
        if(!cell)cells.set(key,cell=[]);
        let q;
        for(let a=0;a<3;a++){
          const axis=a===0?'x':a===1?'y':'z';
          if(!cell[2*a]||v[axis]<cell[2*a][axis])cell[2*a]=q??={x:v.x,y:v.y,z:v.z};
          if(!cell[2*a+1]||v[axis]>cell[2*a+1][axis])cell[2*a+1]=q??={x:v.x,y:v.y,z:v.z};
        }
        // 圆胎滚到斜面时，最低点往往在胎底和侧壁极点之间。
        for(let j=0;j<4;j++){
          const axis=j<2?'x':'z',sign=j&1?1:-1,last=cell[6+j];
          if(!last||v.y-last.y+sign*(v[axis]-last[axis])<0)cell[6+j]=q??={x:v.x,y:v.y,z:v.z};
        }
      }
    }
    function visit(obj,parent){
      if(!obj.visible||obj.userData.effect)return;
      obj.updateMatrix();
      const basis=new THREE.Matrix4().multiplyMatrices(parent,obj.matrix);
      if(obj.isInstancedMesh){
        for(let i=0;i<obj.count;i++){
          obj.getMatrixAt(i,instance);
          include(obj.geometry,instance.premultiply(basis));
        }
      }else if(obj.isMesh)include(obj.geometry,basis);
      for(const child of obj.children)visit(child,basis);
    }
    for(const obj of model.children)visit(obj,scale);
    return [...new Set([...cells.values()].flat())];
  }
  return {place,hull,carModel,retire};
})();

function impactEffects(near){
  const chips=[];
  function scatter(time,p,col,count,force,water=false){
    for(let j=0;j<count;j++){
      const a=2.4*j+time*6,v=(.76+(j%7)*.5)*force;
      chips.push({x:p.x,y:p.y,z:p.z,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:(2.2+j%6)*force,
        size:water?.11:.035+(j%4)*.036,c:col,spin:j*1.71,water,at:time});
    }
    if(chips.length>420)chips.splice(0,chips.length-420);
  }
  function render(time,wrecks,part,smoke,debris){
    for(const w of wrecks){
      if(!w.train||!near(w.p))continue;
      const {x,y,z}=w.p,a=w.yaw,c=Math.cos(a),s=-Math.sin(a),l=w.length,d=w.width;
      // 三维车厢本体已保留在现场，这里仅补充车底焦黑烟迹与散落脱落的转向架/轮轴残件。
      part(smoke,x,y+.04,z,l*.84,.09,d*1.08,'#262321',a);
      for(const k of [-1,1]){
        const bx=x+c*k*l*.31-s*k*d*.58,bz=z+s*k*l*.31+c*k*d*.58;
        part(debris,bx,y+.21,bz,1.18,.28,.54,'#384049',a+.38*k,w.spin*k);
        part(debris,x-c*k*l*.22+s*k*d*.66,y+.12,z-s*k*l*.22-c*k*d*.66,.74,.09,.44,w.color,a-.5*k,.14*k);
      }
    }
    for(let i=chips.length-1;i>=0;i--){
      const a=chips[i],t=time-a.at,r=a.size,life=a.water?1.46:2.4;
      if(t>life){chips.splice(i,1);continue;}
      const y=a.y+a.vy*t-6.3*t*t;
      if(y<-.51)continue;
      part(a.water?smoke:debris,a.x+a.vx*t,y,a.z+a.vz*t,r*1.68,r*.58,r,a.c,a.spin+t*6,t*11);
    }
  }

  function frame(b,blend,cam){
    const p=b.p,h=b.train?5.6:3.05;
    const dirSign=b.train?b.dir:1;
    const eye=new THREE.Vector3(p.x-Math.cos(b.yaw)*dirSign*h*1.48,p.y+h*.95,p.z+Math.sin(b.yaw)*dirSign*h*1.48);
    eye.x+=Math.sin(b.yaw)*b.side*h*1.05;eye.z+=Math.cos(b.yaw)*b.side*h*1.05;
    const to=new THREE.Vector3(p.x,p.y+.45,p.z);
    const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye,to,cam.up));
    cam.position.lerp(eye,blend);cam.quaternion.slerp(q,blend);
  }
  return {render,scatter,frame,reset(){chips.length=0;}};
}
