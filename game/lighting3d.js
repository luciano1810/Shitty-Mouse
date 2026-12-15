/* 三盏常驻灯，只更换位置和能量。将动态光预算花在角色附近，
   不随整城灯具数量或室内家具数量增加。 */
const LIGHT3=(()=>{
  'use strict';
  const bulbs=[],keepers=[],color=new THREE.Color(),pick=[];
  const beams=[], cars=[];
  const specs={
    // 色温、强度、离地高度、照明范围
    fridge:[0xb4eaff,2.65,1.06,3.6],freezer:[0xcdedff,2,1.1,3.1],
    tv:[0x7cbcff,.87,.94,4.3],lampitem:[0xffb25b,1.48,.52,4.6],
    desk:[0xffc678,.82,1.12,4.7],nightstand:[0xffa34b,.8,.87,4],
    bed:[0xffac72,.52,1.65,5],counter:[0xe1f5ff,.8,1.88,5.4],
    sink:[0xd3f2ff,.93,2.15,5.3],tub:[0xc1e4ff,1.1,2.2,5.6],
    coffee:[0xffcb8a,.98,2.23,6.6],table:[0xffd398,.90,2.12,6.4],
    sofa:[0xffc889,.68,2.04,7],stove:[0xffcd76,.67,1.35,4],
    lamp:[0xffbc6a,1.84,3.9,8.5],sign:[0x65dcd1,.97,1.9,5.3]
  };
  let spot, shafts, cache, sources, anchor, spotOwner=null;
  const mat4=new THREE.Matrix4();
  function init(scene){
    for(let i=0;i<2;i++){
      const l=new THREE.PointLight(0xffc479,0,6,2);
      l.name='tide:practical';scene.add(l);bulbs.push(l);keepers.push(null);
    }
    spot=new THREE.SpotLight(0xffe0ae,0,10,.53,.6,1.3);
    spot.name='tide:beam';scene.add(spot,spot.target);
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
  function objects(list){
    if(cache===list)return;
    cache=list;sources=[];
    for(const o of list){
      const r=specs[o.kind];
      if(!r)continue;
      sources.push({o,x:o.x+(o.w||1)*.5,z:o.y+(o.h||1)*.5,r});
    }
  }
  function add(id,x,y,z,col,power,reach,beam=false){
    const d2=(anchor.x-x)**2+(anchor.z-z)**2;
    if(power<.015||d2>reach*reach*1.75)return;
    const score=power*(keepers.includes(id)?1.23:1)/(4+d2);
    const obj={id,x,y,z,col,power,reach,score};
    pick.push(obj);
    if(beam)beams.push(obj);
  }
  function update(dt,warm,p){
    const v=DAY3.view, fade=dt?1-Math.exp(-12*dt):1;
    anchor=p;
    pick.length=beams.length=cars.length=0;
    const inside=v.indoor>.5;
    const lampK=Math.max(v.lamps,Math.max(0,v.cloud-.76)*1.6);
    warm.intensity=.11+.24*v.night+.16*v.indoor;
    warm.color.setHex(0xffdab1).lerp(color.setHex(0xe9f6ff),v.day);
    warm.distance=3.25;
    const t=DAY3.elapsed;
    if(!BAYRAIL.active() && (inside || (p.x<112&&p.z<108))){
      const list=CITYGAME.current()?.plan?.objs || MAP[G.floor]?.objs || [];
      objects(list);
      for(const s of sources){
        const {o,x,z,r}=s;
        if(Math.abs(p.x-x)>12||Math.abs(p.z-z)>12||o.broken||o.thrown)continue;
        const street=o.kind==='lamp'||o.kind==='sign';
        if(street===inside)continue;
        let power=r[1], ox=0,oz=0;
        if(street){
          const l=P3.lampState(o);
          power*=lampK*(l?.k??1);
          if(l?.off)continue;
          ox=o.kind==='lamp'?.44:0;
        }else if(o.kind==='fridge'||o.kind==='freezer'){
          power*=F3.anim(o)?.state()||0;oz=.48;
        }else if(o.kind==='tv'){
          power*=.75+.21*Math.sin(t*4.15)+.11*Math.sin(t*13.7);
          if((o.w||1)>=(o.h||1))oz=.5;
          else ox=.5;
        }else power*=.52+.48*v.lamps;
        add(o,x+ox,p.y+r[2],z+oz,r[0],power,r[3],o.kind==='lamp');
      }
    }
    if(!inside&&!BAYRAIL.active()){
      if(lampK>.01){
        W3.nearWindows(p.x,p.z,b=>{
          add(b,b.wx+.32*b.nx,b.wy,b.wz+.32*b.nz,b.r<.06?0xbadaff:0xffb269,.84*lampK,4.8);
        });
        CP3.nearLights(p.x,p.z,(b,it)=>{
          if(it?.broken)return;
          const lamp=it?.type==='streetlamp';
          add(b,b.x,b.y,b.z,lamp?0xffbc71:0x86cde4,(lamp?2.1:.76)*lampK,lamp?10.5:5.2,lamp);
        });
        // 公共建筑、沿街店铺向门外投光。
        for(const b of CITY3D.buildings){
          const e=b.entrance;
          if(!e||Math.abs(e.x-p.x)>7||Math.abs(e.y-p.z)>7)continue;
          add(b,e.x+.5,2,e.y+.5,b.style?.signColor||0xffc78a,1.5*lampK,6);
        }
      }
      for(const c of G.cars||[]){
        if(c.crashed||c.exploded)continue;
        const x=c.x/40,z=c.y/40;
        if(Math.abs(x-p.x)>15||Math.abs(z-p.z)>15)continue;
        const a=CONTACT3.carYaw(c);
        if(Math.abs((c.deckY||0)-p.y)<1.12)
          cars.push({id:c,x,z,y:c.deckY||0,a,len:c.length3||Math.max(c.def?.w||0,c.def?.h||0,90)/40});
      }
      CL3.impactCars(p.x,p.y,p.z,15,(c,g)=>{if(!c.effect?.exploded)cars.push({id:c,x:c.x,z:c.z,y:c.y,a:c.yaw,len:g.len*(c.scale||1)});});
    }
    pick.sort((a,b)=>b.score-a.score);
    for(let i=0;i<bulbs.length;i++){
      const l=bulbs[i],b=pick[i];
      if(b&&keepers[i]!==b.id&&l.intensity>.04&&fade<1){l.intensity*=1-fade;continue;}
      keepers[i]=b?.id;
      if(b){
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
    const gain=Math.max(lampK,THREE.MathUtils.smoothstep(v.haze,.16,.65)*.76);
    if(best && gain>.01 && (spotOwner===best.id||spot.intensity<.04||fade===1)){
      const dx=Math.sin(best.a),dz=Math.cos(best.a);
      const nose=best.len*.49;
      spot.position.set(best.x+dx*nose,best.y+.52,best.z+dz*nose);
      spot.target.position.set(best.x+dx*(nose+6),best.y+.05,best.z+dz*(nose+6));
      spotOwner=best.id;
      spot.intensity+=(gain*1.85-spot.intensity)*fade;
    }else spot.intensity*=1-fade;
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
  return {init,update,cars,stats:()=>({bulbs:bulbs.map(b=>b.intensity),shafts:shafts.count,headlight:spot.intensity})};
})();
