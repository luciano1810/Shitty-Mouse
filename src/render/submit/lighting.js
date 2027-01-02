// One submission path for the physical fixtures, analytic diffusers and RT samples.
// Colour is linear from here to the native bridge. Never mutate a model's material.
function sceneLightSubmission(world){
  const targetPoint=new THREE.Vector3();
  const colour=new THREE.Color(),white=new THREE.Color(0xffffff),tints=new Map();
  let nowCamera,lights,strips,stripTint;
  function tint(hex){
    if(!tints.has(hex)){
      colour.setHex(hex);
      if(THREE.ColorManagement.legacyMode)colour.convertSRGBToLinear();
      tints.set(hex,colour.lerp(white,.23).toArray());
    }
    return tints.get(hex);
  }
  function begin(cam){
    nowCamera=cam;
    strips=null;
    bars.length=lightSources.length=0;
    lights=[];
  }
  function collect(o){
    if((o.isPointLight||o.isSpotLight)&&o.intensity>.001){
      const p=o.matrixWorld.elements,c=colour.copy(o.color);
      if(THREE.ColorManagement.legacyMode&&!o.userData.linearColor)c.convertSRGBToLinear();
      let power=o.intensity;
      const fixture=o.floorFixture;
      if(fixture){
        if(fixture.owner?.broken||fixture.owner?._hidden||fixture.gate&&!world.gateAvailable(fixture.gate))return;
        const sky=DAY3.view,eye=nowCamera.position;
        const d2=(p[12]-eye.x)**2+(p[14]-eye.z)**2;
        power*=fixture.outdoor?sky.street:sky.interior;
        c.lerp(white,.23);
        if(fixture.stripLength){
          const {rows,centers}=TIDE_T1.hallLights;
          if(!Tide.rtLighting){
            // A single finite line per row. Small breaks between diffusers
            // are below the penumbra width at floor height.
            if(!strips){
              const half=fixture.stripLength*.5;
              stripTint=c.toArray();
              strips=[p[12]-fixture.x+centers[0]-half,p[13],p[14]-fixture.z,power,
                ...rows,centers.at(-1)-centers[0]+2*half,fixture.height,TIDE_T1.hall];
            }
            return;
          }
          // Ray tracing uses three quadrature samples along the diffuser.
          // Fade the outer pair into the centre beyond the near field.
          power*=1-THREE.MathUtils.smoothstep(d2,22**2,31**2);
          if(power<=.001)return;
          const side=(1-THREE.MathUtils.smoothstep(d2,10**2,18**2))/3;
          for(const sign of [-1,0,1]){
            const weight=sign?side:1-2*side;
            if(weight<=0)continue;
            const x=p[12]+sign*fixture.stripLength/3;
            lightSources.push(o);
            lights.push([x,p[13],p[14],c.r,c.g,c.b,power*weight,o.distance,x,p[13]-1,p[14],fixture.downBeam]);
          }
          return;
        }
        power*=1-THREE.MathUtils.smoothstep(d2,(o.distance+14)**2,(o.distance+22)**2);
      }else if(o.userData.nightFixture){
        const eye=nowCamera.position;
        const d2=(p[12]-eye.x)**2+(p[13]-eye.y)**2+(p[14]-eye.z)**2;
        power*=(o.userData.circuit?.gain??(o.userData.nightOnly?DAY3.view.street:DAY3.view.interior))*
          (1-THREE.MathUtils.smoothstep(d2,24**2,36**2));
      }
      if(power<=.001)return;
      let target=o.isSpotLight?o.target.position:null;
      if(o.target?.parent)target=o.target.getWorldPosition(targetPoint);
      if(o.userData.downBeam){
        target=o.userData.aim||{x:p[12]-p[4],y:p[13]-p[5],z:p[14]-p[6]};
      }
      lightSources.push(o);
      lights.push([p[12],p[13],p[14],c.r,c.g,c.b,power,o.distance||10,
        target?.x??0,target?.y??0,target?.z??0,o.angle||o.userData.downBeam||0]);
    }
  }
  // Rank by the nearest point of each segment so long runs do not disappear
  // when the camera is far from the midpoint. Keep adjacent floors separate.
  const bars=[];
  function collectBars(group){
    const eye=nowCamera.position,m=group.matrixWorld.elements;
    for(const b of group.lightBars){
      if(b.disabled||b.station?._ruined||b.entry?._entryRuined||b.part?.broken||b.part?._hidden)continue;
      if(b.frontage&&(b.frontage.ruined||b.frontage.collapsing||b.frontage.indoor||DAY3.view.lamps<.01))continue;
      if(b.legacyFloor!=null&&(b.legacyFloor!==G.floor||G.inBuilding))continue;
      const y=m[13]+b.y*m[5]+b.x*m[1]+b.z*m[9],h=y-eye.y;
      let windowFade=1;
      if(b.windowPane){
        if(!DAY3.view.lamps)continue;
        const p=b.windowPane;
        // The pane's bounding slab is a cheap rejection before the
        // oriented rectangle and the finite strip are both evaluated.
        const reach=WINDOW_FADE.opaque+Math.abs(p.inset||0)+p.w*.5;
        if(Math.abs(eye.x-p.cx)>reach||Math.abs(eye.z-p.cz)>reach||
          Math.abs(eye.y-p.cy)>WINDOW_FADE.opaque+p.h*.5)continue;
        const depth=(eye.x-p.cx)*p.nx+(eye.z-p.cz)*p.nz+(p.inset||0);
        const side=Math.max(0,Math.abs((eye.x-p.cx)*p.nz-(eye.z-p.cz)*p.nx)-p.w*.5);
        const rise=Math.max(0,Math.abs(eye.y-p.cy)-p.h*.5);
        windowFade=1-THREE.MathUtils.smoothstep(Math.hypot(depth,side,rise),WINDOW_FADE.clear,WINDOW_FADE.opaque);
        if(!windowFade)continue;
      }else if(h<-.5||h>b.drop+.95)continue;
      const x=m[12]+b.x*m[0]+b.z*m[8]+b.y*m[4],z=m[14]+b.x*m[2]+b.z*m[10]+b.y*m[6];
      const dx=b.dx*m[0]+b.dz*m[8],dz=b.dx*m[2]+b.dz*m[10];
      const len2=dx*dx+dz*dz;
      if(len2<.0001)continue;
      const t=Math.max(-.5,Math.min(.5,((eye.x-x)*dx+(eye.z-z)*dz)/len2));
      const d2=(eye.x-x-t*dx)**2+(eye.z-z-t*dz)**2+h*h;
      if(d2>=22*22)continue;
      const len=Math.sqrt(len2);
      bars.push({b,x,y,z,dx,dz,len,d2,windowFade,score:d2/((1+Math.min(len,6)*.14)*windowFade)});
    }
  }
  function submitBars(barColors){
    const sky=DAY3.view,eye=nowCamera.position,result=[];
    bars.sort((a,b)=>a.score-b.score);
    // 最多四段近窗照明，共用原有的十六段光源预算。
    const cap=16;
    let available=4;
    const selected=[];
    for(const row of bars){
      if(row.b.windowPane||row.b.streetRoom){
        if(!available)continue;
        available--;
      }
      selected.push(row);
      if(selected.length>cap)break;
    }
    const cut=selected[cap]?.score;
    for(const {b,x,y,z,dx,dz,len,d2,score,windowFade} of selected.slice(0,cap)){
      const fade=1-THREE.MathUtils.smoothstep(d2,16**2,22**2);
      const budgetFade=cut?1-THREE.MathUtils.smoothstep(score,.68*cut,cut):1;
      const power=(b.circuit?.gain??(b.frontage||b.windowPane?sky.lamps:sky.interior))*b.power*fade*budgetFade*windowFade;
      if(power<.001)continue;
      const rgb=tint(b.color??0xffdfb0);
      if(!Tide.rtLighting){
        barColors.push(rgb);
        result.push([x,y,z,power,dx/len,dz/len,len*.5,b.drop]);
        continue;
      }
      // Equal-length samples conserve flux per metre. Cull distant sections
      // individually on the long mall and platform runs.
      const count=Math.ceil(len/2);
      for(let i=0;i<count;i++){
        const t=(i+.5)/count-.5,sx=x+t*dx,sz=z+t*dz;
        const fade=1-THREE.MathUtils.smoothstep((sx-eye.x)**2+(sz-eye.z)**2,12**2,20**2);
        if(!fade)continue;
        lightSources.push(b);
        lights.push([sx,y,sz,...rgb,power*len/count*.56*fade,Math.max(7,b.drop*1.65),sx,y-1,sz,1.24]);
      }
    }
    return result;
  }
  // Limit only scene lights. Godot manages the independent transient FX pools.
  const lightSources=[],localLimits=[8,12,16,24];
  let retained=new Set();
  function limitLights(focus){
    if(Tide.rtLighting){retained.clear();return 0;}
    const budget=localLimits[Graphics.level];
    const shadowBudget=[0,0,1,2][Graphics.limits.shadow??Graphics.level];
    const ranked=lights.map((row,i)=>{
      const data=lightSources[i].userData,source=data?.emitter??lightSources[i];
      const d2=(row[0]-focus.x)**2+(row[1]-focus.y)**2+(row[2]-focus.z)**2;
      const reach=Math.min(row[7],15);
      const score=(retained.has(source)?1.24:1)*Math.min(row[6],1.5)/(1+d2/(reach*reach))**2;
      const shadow=row[11]>0&&row[6]>.08&&d2<(row[7]+3)**2&&(data?.streetLamp||data?.castPoolShadow);
      return {row,source,score,shadow};
    });
    ranked.sort((a,b)=>b.score-a.score);
    ranked.length=Math.min(ranked.length,budget);
    retained=new Set(ranked.map(r=>r.source));
    // Keep shadow casters in the first spot slots so the native pool can reuse its atlas.
    const casters=ranked.filter(r=>r.shadow).slice(0,shadowBudget);
    lights=casters.concat(ranked.filter(r=>!casters.includes(r))).map(r=>r.row);
    return casters.length;
  }
  function finish(focus,gameplay){
    const barColors=[],data=submitBars(barColors);
    const shadowCount=gameplay?limitLights(focus):0;
    const env={lights,shadowCount,spotFalloff:LIGHT3.spotFalloff};
    if(data.length){env.bars=data;env.barColors=barColors;}
    if(strips){env.strips=strips;env.stripTint=stripTint;}
    return env;
  }
  return {begin,collect,collectBars,finish};
}
