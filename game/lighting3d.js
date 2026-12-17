/* 五盏常驻灯，只更换位置和能量。将动态光预算花在角色附近，
   不随整城灯具数量或室内家具数量增加。 */
const LIGHT3=(()=>{
  'use strict';
  const bulbs=[],keepers=[],color=new THREE.Color(),pick=[];
  const beams=[], cars=[];
  const specs={
    // 色温、强度、离地高度、照明范围
    fridge:[0xb4eaff,2.65,1.06,3.6],freezer:[0xcdedff,2,1.1,3.1],
    tv:[0x7cbcff,.85,.94,4.4],lampitem:[0xffb662,1.55,.58,5.4],
    floorLamp:[0xffbe6e,1.45,1.62,6.2],
    desk:[0xffc87e,.92,1.18,5.2],nightstand:[0xffa852,.92,.92,4.6],
    bed:[0xffb478,.68,1.85,5.8],counter:[0xfff0d8,1.08,2.15,6.4],
    kitchen:[0xfff2dc,1.05,2.22,6.6],bar:[0xffbe74,1.02,1.88,6.0],
    sink:[0xdcf4ff,.96,2.18,5.6],tub:[0xcce9ff,1.12,2.24,5.8],
    coffee:[0xffd092,1.08,2.30,7.4],table:[0xffd69c,1.02,2.24,7.0],
    mealTable:[0xffd292,.88,2.20,6.4],booth:[0xffc680,.82,2.05,5.8],
    sofa:[0xffcc8e,.84,2.28,7.6],stove:[0xffce78,.82,1.55,4.8],
    vending:[0xb8ecff,.95,1.35,4.8],display:[0xffe6ba,.82,1.65,5.2],
    register:[0xffe2a8,.86,1.85,5.4],
    lamp:[0xffbc6a,1.84,3.9,8.5],sign:[0x65dcd1,.97,1.9,5.3]
  };
  const headlights=[];
  let shafts, cache, sources, anchor, spotOwner=null;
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
    const d2=(anchor.x-x)**2+(anchor.z-z)**2+(anchor.y-y)**2;
    if(power<.015||d2>reach*reach*1.75)return;
    const score=power*(keepers.includes(id)?1.23:1)/(4+d2)*(beam?1.65:1);
    const obj={id,x,y,z,col,power,reach,score,beam};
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
  function carLength(c){
    return c.length3||Math.max(c.def?.w||0,c.def?.h||0,90)/40;
  }
  function lampOffset(c){
    return (c.width3||Math.min(c.def?.w||40,c.def?.h||40)/40)*.34;
  }
  function update(dt,warm,p){
    const v=DAY3.view, fade=dt?1-Math.exp(-12*dt):1;
    const rt=!!Tide.rtLighting;
    anchor=BAYRAIL.active()?{x:p.x,y:BAYRAIL.height(),z:p.z}:p;
    pick.length=beams.length=cars.length=0;
    const inside=v.indoor>.5;
    const lampK=Math.max(v.lamps,Math.max(0,v.cloud-.76)*1.6);
    warm.intensity=(.11+.24*v.night+.16*v.indoor-.19*v.indoor*v.night)*(rt?.18:1);
    warm.color.setHex(0xffdab1).lerp(color.setHex(0xe9f6ff),v.day);
    // Keep the player readable without painting a moving disc above them.
    warm.userData.downBeam=1.36;
    warm.distance=3.25;
    const t=DAY3.elapsed;
    if(!BAYRAIL.active() && (inside || (p.x<112&&p.z<108))){
      const list=CITYGAME.current()?.plan?.objs || MAP[G.floor]?.objs || [];
      objects(list);
      const maxSpan = inside ? 15 : 12;
      for(const s of sources){
        const {o,x,z,r}=s;
        if(Math.abs(p.x-x)>maxSpan||Math.abs(p.z-z)>maxSpan||o.broken||o.thrown)continue;
        if(o.gardenRole)continue;
        const street=o.kind==='lamp'||o.kind==='sign';
        if(street===inside)continue;
        let power=r[1], ox=0,oz=0;
        if(street){
          const l=P3.lampState(o);
          power*=lampK*(l?.k??1);
          if(l?.off)continue;
          if(o.kind==='lamp'){
            add(o,l?.headX??x+.44,l?.headY??p.y+r[2],l?.headZ??z,r[0],power*1.65,10,true);
            continue;
          }
        }else if(o.kind==='fridge'||o.kind==='freezer'){
          power*=F3.anim(o)?.state()||0;oz=.48;
        }else if(o.kind==='tv'){
          power*=.75+.21*Math.sin(t*4.15)+.11*Math.sin(t*13.7);
          if((o.w||1)>=(o.h||1))oz=.5;
          else ox=.5;
        }else power*=.66+.44*v.lamps;
        const practical=['fridge','freezer','tv','lampitem','floorLamp','vending','stove'].includes(o.kind);
        if(!street)power*=practical?1+.38*v.night:(rt?.24:.55);
        add(o,x+ox,p.y+r[2],z+oz,r[0],power,rt&&!street?Math.min(4,r[3]):r[3]);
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
          // Use the RGB of the visible bulb. A billboard must reach the pavement.
          const tint=color.fromArray(b.c).getHex(),height=b.y-p.y;
          const sign=it?.type==='billboard';
          const power=lamp?Math.min(5.5,2.85+.85*Math.max(0,height-3.5)):sign?1.16:.76;
          add(b,b.x,b.y,b.z,tint,power*lampK,lamp?12:sign?8.5:5.2,lamp);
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
          cars.push({id:c,x,z,y:c.deckY||0,a,len:carLength(c)});
      }
      CL3.impactCars(p.x,p.y,p.z,15,(c,g)=>{if(!c.effect?.exploded)cars.push({id:c,x:c.x,z:c.z,y:c.y,a:c.yaw,len:g.len*(c.scale||1)});});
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
      if(b&&keepers[i]!==b.id&&l.intensity>.04&&fade<1){l.intensity*=1-fade;continue;}
      keepers[i]=b?.id;
      if(b){
        l.userData.downBeam=b.beam?1.09:b.id?.owner?.type==='billboard'?1.03:inside&&b.y>p.y+1.7?1.22:0;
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
    if(best && gain>.01 && (spotOwner===best.id||headlights[0].intensity<.02||fade===1)){
      const dx=Math.sin(best.a),dz=Math.cos(best.a),nose=best.len*.49;
      spotOwner=best.id;
      for(let i=0;i<2;i++){
        const spot=headlights[i],offset=(2*i-1)*lampOffset(best.id);
        spot.position.set(best.x+dx*nose-dz*offset,best.y+.52,best.z+dz*nose+dx*offset);
        spot.target.position.set(spot.position.x+dx*6,best.y+.05,spot.position.z+dz*6);
        spot.intensity+=(gain*.925-spot.intensity)*fade;
      }
    }else for(const spot of headlights)spot.intensity*=1-fade;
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
  return {init,update,cars,fixture,bar,carLength,lampOffset,headlightsGain,stats:()=>({bulbs:bulbs.map(b=>b.intensity),shafts:shafts.count,headlight:headlights[0].intensity*2})};
})();
