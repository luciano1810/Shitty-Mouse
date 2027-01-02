/* 五盏常驻灯，只更换位置和能量。将动态光预算花在角色附近，
   不随整城灯具数量或室内家具数量增加。 */
const LIGHT3=(()=>{
  'use strict';
  const bulbs=[],keepers=[],pick=[];
  const cars=[];
  const headlights=[];
  let shafts, anchor, spotOwner=null;
  const mat4=new THREE.Matrix4();
  function init(scene){
    for(let i=0;i<5;i++){
      const l=new THREE.PointLight(0xffc479,0,6,2);
      l.name='tide:practical';scene.add(l);bulbs.push(l);keepers.push(null);
    }
    for(let i=0;i<2;i++){
      const spot=new THREE.SpotLight(0xfff0d9,0,11,.345,.6,1.3);
      spot.name='tide:beam';scene.add(spot,spot.target);headlights.push(spot);
    }
    const geo=new THREE.CylinderGeometry(.065,1,1,20,1,true);
    const mat=new THREE.ShaderMaterial({
      transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.FrontSide,
      uniforms:{gain:{value:0}},
      vertexShader:`
        varying float amount;
        void main(){
          vec4 pt=modelViewMatrix*instanceMatrix*vec4(position,1.);
          vec3 n=normalize(normalMatrix*vec3(normal.x,.48,normal.z));
          amount=pow(max(0.,dot(normalize(-pt.xyz),n)),1.7)*smoothstep(.0,.15,uv.y)*
             smoothstep(.0,.25,1.-uv.y)*(.13+uv.y*uv.y);
          gl_Position=projectionMatrix*pt;
        }`,
      fragmentShader:`
        varying float amount;uniform float gain;
        void main(){gl_FragColor=vec4(1.,.69,.36,amount*gain);}
      `
    });
    shafts=new THREE.InstancedMesh(geo,mat,8);
    shafts.name='tide:lamp-mist';shafts.count=0;shafts.frustumCulled=false;
    shafts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(shafts);
  }
  function add(id,x,y,z,col,power,reach,beam=false,cone=0,target=null){
    const d2=(anchor.x-x)**2+(anchor.z-z)**2+(anchor.y-y)**2;
    if(power<.015||d2>reach*reach*1.75||beam&&anchor.y>y+.35)return;
    const ground=id?.ground??id?.owner?.gy??0;
    const score=power*(keepers.includes(id)?1.23:1)/(4+d2)*(beam?1.45:1);
    power*=1-THREE.MathUtils.smoothstep(d2,.84*reach*reach,1.75*reach*reach);
    pick.push({id,x,y,z,col,power,reach,score,beam,cone,target,ground});
  }
  // Parented lamps use the same transform and visibility as their fixture.
  function fixture(parent,x,y,z,power,range,nightOnly=true,beam=0){
    const l=new THREE.PointLight(0xffe4b9,power,range,2);
    l.position.set(x,y,z);
    Object.assign(l.userData,{nightFixture:true,nightOnly,downBeam:beam});
    parent.add(l);
    return l;
  }
  // Horizontal segment in the owning group's coordinates. Preserve destruction
  // ownership independently of the mesh batches used for rendering.
  function bar(group,x,y,z,dx,dz,power,station,part,drop=4.25){
    const light={x,y,z,dx,dz,power,station,part,drop};
    (group.lightBars??=[]).push(light);
    return light;
  }
  // 按灯头到目标的距离补偿 Godot 聚光灯衰减。道路、码头、厂区与机坪共用。
  const spotFalloff=1.48;
  function downlight(height,level=.40){
    return level*Math.pow(Math.max(.5,height),spotFalloff);
  }
  // A downward outlet on the lower rim, in metres. The same part owns the
  // visible diffuser and its light, including during destruction and reset.
  function lantern(x,y,z,tint,level,angle,aim=null){
    const part=CITYPARTS.current();
    if(!part)return;
    const lamp={x,y,z,tint,level,angle,aim};
    (part.lanterns??=[]).push(lamp);
    return lamp;
  }
  function headlightsGain(v,height=0){
    return height<-1?1:v.headlights;
  }
  function roadLightsOn(c){
    return !c.drop&&!c.effect?.tow&&!c.effect?.exploded&&!c.effect?.crashed&&c.effect?.pressedAt==null;
  }
  const carMatrix=new THREE.Matrix4();
  const carPosition=new THREE.Vector3(),carScale=new THREE.Vector3(),carRotation=new THREE.Quaternion();
  const carAngles=new THREE.Euler(0,0,0,'YXZ');
  const down=new THREE.Vector3(0,-1,0),axis=new THREE.Vector3(),rotation=new THREE.Quaternion();
  const center=new THREE.Vector3(),scale=new THREE.Vector3();
  function update(dt,p,collect){
    const v=DAY3.view, fade=dt?1-Math.exp(-12*dt):1;
    anchor=p;
    pick.length=cars.length=0;
    const inside=v.indoor>.5;
    const lampK=v.street;
    collect(p,add,cars,lampK);
    pick.sort((a,b)=>b.score-a.score);
    // 室内同区家具不扎堆叠灯，把 5 个灯位分散到客厅、厨房、门厅与邻房等不同功能区。
    const chosen=[];
    for(const cand of pick){
      if(chosen.length>=bulbs.length)break;
      const accent=cand.id?.kind==='tv'||cand.id?.kind==='fridge'||cand.id?.kind==='freezer';
      const minGap=inside?(accent?1.4:2.5):2.0;
      if(chosen.some(c=>(c.x-cand.x)**2+(c.y-cand.y)**2+(c.z-cand.z)**2<minGap*minGap))continue;
      chosen.push(cand);
    }
    for(let i=0;i<bulbs.length;i++){
      const l=bulbs[i];
      // Preserve slots when two selected lamps swap rank.
      const b=chosen.find(c=>c.id===keepers[i])||chosen.find(c=>!keepers.includes(c.id));
      if(!b||keepers[i]!==b.id)l.intensity=0;
      keepers[i]=b?.id;
      l.userData.emitter=b?.id;
      if(b){
        l.userData.downBeam=b.beam?1.01:b.cone;
        l.userData.aim=b.target;
        l.userData.streetLamp=b.beam;
        l.userData.linearColor=Array.isArray(b.col);
        if(l.userData.linearColor)l.color.fromArray(b.col);
        else l.color.set(b.col);
        l.position.set(b.x,b.y,b.z);
        l.distance=b.reach;
      }
      l.intensity+=((b?.power||0)-l.intensity)*fade;
    }
    // 只为最近车辆的前照灯投射真光束，其余车辆共用原有的实例化灯池。
    let best=null,dist=Infinity;
    for(const c of cars){
      const dx=p.x-c.x,dz=p.z-c.z,d2=dx*dx+dz*dz+4*(c.y-p.y)**2;
      if(d2>=15*15||headlightsGain(v,c.y)<=.01)continue;
      // 迎面驶来的车优先，降低已驶过的车抢占灯位的概率。
      const ahead=dx*Math.sin(c.a)+dz*Math.cos(c.a);
      const d=d2*(spotOwner===c.id?.75:1)*(ahead<0?1.55:1);
      if(d<dist){dist=d;best=c;}
    }
    const gain=headlightsGain(v,best?.y);
    if(best && gain>.01){
      // The instance matrix includes road grade, suspension, yaw and scale.
      if(best.mesh && best.mesh._tideTrs){
        const trs=best.mesh._tideTrs, o=best.id.lightIndex*9;
        carMatrix.compose(carPosition.set(trs[o],trs[o+1],trs[o+2]),
          carRotation.setFromEuler(carAngles.set(trs[o+4],trs[o+3],trs[o+5])),
          carScale.set(trs[o+6],trs[o+7],trs[o+8]));
      }else if(best.mesh)best.mesh.getMatrixAt(best.id.lightIndex,carMatrix);
      else carMatrix.makeRotationY(best.a).setPosition(best.x,best.y,best.z);
      const {side,y,nose}=best.mount;
      for(let i=0;i<2;i++){
        const spot=headlights[i],offset=(2*i-1)*side;
        spot.position.set(offset,y,nose).applyMatrix4(carMatrix);
        // 左右光轴略微向外，交叠处保留柔和的亮度过渡。
        spot.target.position.set(offset*1.42,.035,nose+5.6).applyMatrix4(carMatrix);
        if(spotOwner!==best.id)spot.intensity=0;
        spot.intensity+=(gain*1.32-spot.intensity)*fade;
      }
      spotOwner=best.id;
    }else{
      for(const spot of headlights)spot.intensity=0;
      spotOwner=null;
    }
    // 只显示已入选灯头的雾锥。锥底落在灯座所在路面，撞歪的旧街灯沿灯杆方向投射。
    const beams=chosen.filter(b=>b.beam);
    const n=Math.min(beams.length,Graphics.level*3);
    shafts.visible=!!n;shafts.count=n;
    if(n){
      shafts.material.uniforms.gain.value=lampK*(.024+.18*v.haze);
      for(let i=0;i<n;i++){
        const b=beams[i];
        axis.set((b.target?.x??b.x)-b.x,b.ground-b.y,(b.target?.z??b.z)-b.z);
        const h=Math.max(.01,axis.length());
        center.set(b.x,b.y,b.z).addScaledVector(axis,.5);
        rotation.setFromUnitVectors(down,axis.normalize());
        mat4.compose(center,rotation,scale.set(h*.49,h,h*.49));
        shafts.setMatrixAt(i,mat4);
      }
      shafts.instanceMatrix.needsUpdate=true;
    }
  }
  return {init,update,cars,fixture,bar,lantern,downlight,spotFalloff,headlightsGain,roadLightsOn,
    stats:()=>({bulbs:bulbs.map(b=>b.intensity),shafts:shafts.count,headlight:headlights[0].intensity*2})};
})();
