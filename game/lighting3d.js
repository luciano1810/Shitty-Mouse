/* 五盏常驻灯，只更换位置和能量。将动态光预算花在角色附近，
   不随整城灯具数量或室内家具数量增加。 */
const LIGHT3=(()=>{
  'use strict';
  const bulbs=[],keepers=[],color=new THREE.Color(),pick=[];
  const beams=[], cars=[];
  const headlights=[];
  let shafts, anchor, spotOwner=null;
  const mat4=new THREE.Matrix4();
  function init(scene){
    for(let i=0;i<5;i++){
      const l=new THREE.PointLight(0xffc479,0,6,2);
      l.name='tide:practical';scene.add(l);bulbs.push(l);keepers.push(null);
    }
    for(let i=0;i<2;i++){
      const spot=new THREE.SpotLight(0xffe0ae,0,10,.48,.6,1.3);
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
  function add(id,x,y,z,col,power,reach,beam=false,cone=0){
    const d2=(anchor.x-x)**2+(anchor.z-z)**2+(anchor.y-y)**2;
    if(power<.015||d2>reach*reach*1.75)return;
    const score=power*(keepers.includes(id)?1.23:1)/(4+d2)*(beam?1.65:1);
    const obj={id,x,y,z,col,power,reach,score,beam,cone};
    pick.push(obj);
    if(beam)beams.push(obj);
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
  function headlightsGain(v){
    return Math.max(v.lamps,Math.max(0,v.cloud-.76)*1.6,THREE.MathUtils.smoothstep(v.haze,.16,.65)*.76);
  }
  const carMatrix=new THREE.Matrix4();
  function update(dt,p){
    const v=DAY3.view, fade=dt?1-Math.exp(-12*dt):1;
    const rt=!!Tide.rtLighting;
    anchor=BAYRAIL.active()?{x:p.x,y:BAYRAIL.height(),z:p.z}:p;
    pick.length=beams.length=cars.length=0;
    const inside=v.indoor>.5;
    const lampK=Math.max(v.lamps,Math.max(0,v.cloud-.76)*1.6);
    const t=DAY3.elapsed;
    if(!BAYRAIL.active() && (inside || (p.x<112&&p.z<108))){
      const plan=CITYGAME.current()?.plan;
      const sources=plan?.objs||MAP[G.floor]?.objs||[];
      const base=plan?.floorY??(G.floor===1?FLOOR1_Y:0);
      for(const o of sources){
        if(o.broken||o.thrown||o.gardenRole)continue;
        if(!inside){
          if(o.kind==='lamp'){
            const l=P3.lampState(o);
            if(l&&!l.off)add(o,l.headX,l.headY,l.headZ,0xffbc6a,3.04*lampK*l.k,10,true);
          }else if(o.kind==='sign'){
            add(o,o.x+(o.w||1)/2,2.18,o.y+(o.h||1)/2,0x65dcd1,.97*lampK,5.3);
          }
          continue;
        }
        const a=F3.emitter(o);
        if(!a)continue;
        let power=a.power;
        if(o.kind==='fridge')power*=F3.anim(o)?.state()||0;
        else if(o.kind==='tv')power*=.75+.21*Math.sin(t*4.15)+.11*Math.sin(t*13.7);
        else power*=.66+.44*v.lamps;
        add(o,a.x,base+a.y,a.z,a.col,power,rt?Math.min(4,a.reach):a.reach,false,a.beam);
      }
    }
    if(!inside&&!BAYRAIL.active()){
      if(lampK>.01){
        W3.nearWindows(p.x,p.z,b=>{
          add(b,b.wx+.035*b.nx,b.wy,b.wz+.035*b.nz,b.r<.06?0xbadaff:0xffb269,.84*lampK,4.8);
        });
        CP3.nearLights(p.x,p.z,(b,it)=>{
          if(it?.broken)return;
          const lamp=it?.type==='streetlamp';
          // Use the RGB of the visible bulb. A billboard must reach the pavement.
          const tint=color.fromArray(b.c).getHex(),height=b.y-p.y;
          const sign=it?.type==='billboard';
          const power=lamp?Math.min(5.5,2.85+.85*Math.max(0,height-3.5)):sign?1.16:.76;
          add(b,b.x,b.y,b.z,tint,power*lampK,lamp?12:sign?8.5:5.2,lamp);
        });
      }
      for(const c of G.cars||[]){
        if(c.crashed||c.exploded||c.launched)continue;
        const x=c.x/40,z=c.y/40;
        if(Math.abs(x-p.x)>15||Math.abs(z-p.z)>15)continue;
        const a=CONTACT3.carYaw(c);
        const mount=A3.carMount(c);
        if(mount&&Math.abs((c.deckY||0)-p.y)<1.12)
          cars.push({id:c,x,z,y:c.deckY||0,a,mount});
      }
      CL3.impactCars(p.x,p.y,p.z,15,(c,g)=>{
        if(!c.effect?.exploded&&!c.effect?.tow&&g.mount&&c.lightIndex>=0&&c.lightIndex<g.lightMesh.count)
          cars.push({id:c,x:c.x,z:c.z,y:c.y,a:c.yaw,mount:g.mount,mesh:g.lightMesh});
      });
    }
    if(BAYRAIL.active())BAYRAIL.nearLights(add);
    pick.sort((a,b)=>b.score-a.score);
    // 室内同区家具不扎堆叠灯，把 5 个灯位分散到客厅、厨房、门厅与邻房等不同功能区。
    const chosen=[];
    for(const cand of pick){
      if(chosen.length>=bulbs.length)break;
      const accent=cand.id?.kind==='tv'||cand.id?.kind==='fridge'||cand.id?.kind==='freezer';
      const minGap=inside?(accent?1.4:2.5):2.0;
      if(chosen.some(c=>(c.x-cand.x)**2+(c.z-cand.z)**2<minGap*minGap))continue;
      chosen.push(cand);
    }
    for(let i=0;i<bulbs.length;i++){
      const l=bulbs[i];
      // Preserve slots when two selected lamps swap rank.
      const b=chosen.find(c=>c.id===keepers[i])||chosen.find(c=>!keepers.includes(c.id));
      if(!b||keepers[i]!==b.id)l.intensity=0;
      keepers[i]=b?.id;
      if(b){
        l.userData.downBeam=b.beam?1.09:b.id?.owner?.type==='billboard'?1.03:b.cone;
        l.color.set(b.col);
        l.position.set(b.x,b.y,b.z);
        l.distance=b.reach;
      }
      l.intensity+=((b?.power||0)-l.intensity)*fade;
    }
    // 只为最近车辆的前照灯投射真光束，其余车辆共用原有的实例化灯池。
    let best=null, dist=15*15;
    for(const c of cars){
      const d=((c.x-p.x)**2+(c.z-p.z)**2)*(spotOwner===c.id?.75:1);
      if(d<dist){dist=d;best=c;}
    }
    const gain=headlightsGain(v);
    if(best && gain>.01){
      // The instance matrix includes road grade, suspension, yaw and scale.
      if(best.mesh && best.mesh._tideTrs){
        const trs=best.mesh._tideTrs, o=best.id.lightIndex*9;
        const _p=best._hlP||(best._hlP=new THREE.Vector3());
        const _s=best._hlS||(best._hlS=new THREE.Vector3());
        const _q=best._hlQ||(best._hlQ=new THREE.Quaternion());
        const _e=best._hlE||(best._hlE=new THREE.Euler(0,0,0,'YXZ'));
        carMatrix.compose(_p.set(trs[o],trs[o+1],trs[o+2]),_q.setFromEuler(_e.set(trs[o+4],trs[o+3],trs[o+5],'YXZ')),_s.set(trs[o+6],trs[o+7],trs[o+8]));
      }else if(best.mesh)best.mesh.getMatrixAt(best.id.lightIndex,carMatrix);
      else carMatrix.makeRotationY(best.a).setPosition(best.x,best.y,best.z);
      const {side,y,nose}=best.mount;
      for(let i=0;i<2;i++){
        const spot=headlights[i],offset=(2*i-1)*side;
        spot.position.set(offset,y,nose).applyMatrix4(carMatrix);
        spot.target.position.set(offset,.05,nose+6).applyMatrix4(carMatrix);
        if(spotOwner!==best.id)spot.intensity=0;
        spot.intensity+=(gain*.925-spot.intensity)*fade;
      }
      spotOwner=best.id;
    }else{
      for(const spot of headlights)spot.intensity=0;
      spotOwner=null;
    }
    const n=DAY3.level>0?Math.min(beams.length,DAY3.level*3,8):0;
    shafts.visible=!!n;shafts.count=n;
    if(n){
      shafts.material.uniforms.gain.value=lampK*(.045+.16*v.haze);
      for(let i=0;i<n;i++){
        const b=beams[i],h=Math.max(.01,b.y-p.y);
        mat4.makeScale(h*.43,h,h*.43).setPosition(b.x,p.y+h*.5,b.z);
        shafts.setMatrixAt(i,mat4);
      }
      shafts.instanceMatrix.needsUpdate=true;
    }
  }
  return {init,update,cars,fixture,bar,headlightsGain,stats:()=>({bulbs:bulbs.map(b=>b.intensity),shafts:shafts.count,headlight:headlights[0].intensity*2})};
})();
