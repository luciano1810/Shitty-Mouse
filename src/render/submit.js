// CPU scene adapter. Model construction, animation and contacts share one
// transform tree. Godot owns all mesh buffers, instances, shaders, lights and
// render passes. No WebGL context or rendered images cross this boundary.
function roadSurface(o,m){
  o.roadSurface??=/^(cityroads:|bay:|cw3:ground)/.test(o.name)||o.parent?.name==='cityroads:base';
  return o.roadSurface||!!m.tideSurface?.plan;
}
function vertexPaint(g,m){return !!(g.attributes.color&&(m.vertexColors||m.isShaderMaterial));}
function feathered(g,m,color){
  return color&&!g.attributes.uv&&g.attributes.color.itemSize===4&&!m.map&&m.transparent;
}

function sceneSubmission(world){
  'use strict';
  const gpu={frame:0,clean:180000,nowCamera:null,coldUploadMs:0};
  const surfaces=surfaceUpload(gpu,world),buffers=sceneBuffers(gpu);
  const {material}=surfaces;
  const {batch,cold,geometry,pose}=buffers;
  const warmPipelines=shaderPipelines(surfaces.texture);
  const prewarm=scenePrewarm(surfaces,buffers);
  const view=new THREE.Frustum(),viewSphere=new THREE.Sphere(),clip=new THREE.Matrix4();
  const frustum=new Float32Array(31),castBox=new THREE.Box3();
  const fall=new THREE.Vector3(),origin=new THREE.Vector3(),skinJobs=[];
  const shadowDistances=[23,32,42,60];
  const plane=new THREE.PlaneGeometry(1,1);
  const tempMatrix=new THREE.Matrix4(),spos=new THREE.Vector3(),sscale=new THREE.Vector3(),srot=new THREE.Quaternion();
  let strips=null;
  let count=0,lights=[],tri=0,nowCamera,coldVerts=0;
  let queue=new Float32Array(20*3000);
  const scratch=new THREE.Matrix4();
  function points(o,m,a,b){
    const g=o.geometry,attr=g.attributes,p=attr.position.array;
    const ct=b-a;if(ct<1)return;
    const data=o._particles??={matrix:new Float32Array(attr.position.count*16),color:new Float32Array(attr.position.count*4)};
    const rot=nowCamera.matrixWorld.elements,c=attr.aColor?.array||attr.color?.array,opacity=attr.aAlpha?.array;
    for(let i=a;i<b;i++){
      let j=(i-a)*16;
      const sz=attr.aSize?.array?.[i]??m.size??.1,mat=data.matrix;
      for(let col=0;col<3;col++)for(let row=0;row<3;row++)mat[j+4*col+row]=rot[4*col+row]*sz;
      mat[j+12]=p[i*3];mat[j+13]=p[i*3+1];mat[j+14]=p[i*3+2];mat[j+15]=1;
      j=(i-a)*4;
      data.color[j]=c?.[i*3]??1;data.color[j+1]=c?.[i*3+1]??1;data.color[j+2]=c?.[i*3+2]??1;data.color[j+3]=opacity?.[i]??1;
    }
    send(o,plane,m,0,0,0,6,o.matrixWorld,ct,data.matrix,data.color,4);
  }
  function send(o,g,m,slot,mode,from,len,world,instCount=0,matrices=null,colors=null,channels=3,castOverride=-1,instances=o){
    if(!m||!m.visible||m.opacity===0||len<(mode?2:3))return;
    const useColor=vertexPaint(g,m);
    // Budget cold distant geometry/texture uploads per frame so entering a dense district
    // or whipping the camera never stalls 30-70ms in one frame; objects within 14m always upload immediately.
    if(gpu.coldUploadMs>=2.4&&nowCamera&&!Tide.strictVerify&&!o.isSkinnedMesh&&!o.isPoints){
      const coldGeo=cold(g,mode,slot,useColor);
      const tex=m.map;
      const coldTex=!!(tex&&tex.image&&(!tex._nativeTex||tex._nativeTex.version!==tex.version));
      if(coldGeo||coldTex){
        const camP=nowCamera.position;
        const c=o._ws?.center;
        const ox=c?c.x:world.elements[12],oz=c?c.z:world.elements[14];
        const r=o._ws?.radius||(o.isInstancedMesh?16:0);
        const dx=ox-camP.x,dz=oz-camP.z;
        if((r<80&&dx*dx+dz*dz>(14+r)*(14+r))||(gpu.coldUploadMs>=4.0&&dx*dx+dz*dz>(22+r)*(22+r)))return;
      }
    }
    const mesh=geometry(g,mode,slot,from,len,useColor);
    const e=batch(instances,g,slot,mesh,instCount,matrices,colors,channels);
    const mat=material(m,useColor,o.renderOrder||0,!!colors,feathered(g,m,useColor),roadSurface(o,m));
    if(o.isSkinnedMesh&&o.skeleton)skinJobs.push(o,e);
    if(count+20>queue.length){const bigger=new Float32Array(queue.length*2);bigger.set(queue);queue=bigger;}
    let castShadow=castOverride>=0?castOverride:(o.castShadow?1:0);
    if(castShadow&&!instCount&&!o._shadowOnly&&nowCamera&&o._ws){
      const ws=o._ws,camP=nowCamera.position;
      const r=ws.radius,cx=ws.center.x,cy=ws.center.y,cz=ws.center.z;
      const span=Math.min(75,Math.max(0,(cy+r+.5)/Math.max(.10,frustum[28])));
      const maxReach=frustum[30]+r+span;
      const dx=cx-camP.x,dy=cy-camP.y,dz=cz-camP.z;
      if(dx*dx+dy*dy+dz*dz>maxReach*maxReach)castShadow=0;
    }
    const we=world.elements;
    if(!Number.isFinite(we[0]+we[1]+we[2]+we[4]+we[5]+we[6]+we[8]+we[9]+we[10]+we[12]+we[13]+we[14]))return;
    queue[count++]=e.id;queue[count++]=mesh;queue[count++]=mat;
    queue[count++]=castShadow|(instCount?2:0)|(o._shadowOnly?4:0);
    queue.set(we,count);count+=16;
    if(!mode){
      const tCount=len/3*(instCount||1);
      tri+=tCount;
      if(Tide.triSample){
        let tag=o.name||'';
        if(!tag&&o.parent)tag=o.parent.name||(o.parent.parent?.name||'');
        if(!tag)tag=instCount?'instMesh':(o._wbox?'cell':'mesh');
        tag+=(castShadow?':S':'')+(instCount?':I':'');
        const rec=Tide.triSample[tag]||(Tide.triSample[tag]=[0,0]);
        rec[0]+=tCount;rec[1]++;
      }
    }
  }
  function visible(o){
    const g=o.geometry;
    if(!g?.attributes?.position)return false;
    if(o.isInstancedMesh)return o.count>0;
    if(o.frustumCulled===false||o.isPoints)return true;
    if(o._wsStatic&&o._wsG===g&&o._wsV===(o._mwVer||0))return sphereVisible(o._ws,o.castShadow);
    if(!g.boundingSphere)g.computeBoundingSphere();
    const bs=g.boundingSphere;
    if(!bs)return true;
    const mv=o._mwVer||0;
    let ws=o._ws;
    if(!ws||o._wsG!==g||o._wsV!==mv||o._wsR!==bs.radius){
      ws=o._ws||(o._ws=new THREE.Sphere());
      ws.copy(bs).applyMatrix4(o.matrixWorld);
      o._wsG=g;o._wsV=mv;o._wsR=bs.radius;
    }
    if(!o.matrixAutoUpdate)o._wsStatic=true;
    return sphereVisible(ws,o.castShadow);
  }
  function frustumSphere(cx,cy,cz,negR){
    const f=frustum;
    if(f[0]*cx+f[1]*cy+f[2]*cz+f[3]<negR)return false;
    if(f[4]*cx+f[5]*cy+f[6]*cz+f[7]<negR)return false;
    if(f[8]*cx+f[9]*cy+f[10]*cz+f[11]<negR)return false;
    if(f[12]*cx+f[13]*cy+f[14]*cz+f[15]<negR)return false;
    if(f[16]*cx+f[17]*cy+f[18]*cz+f[19]<negR)return false;
    if(f[20]*cx+f[21]*cy+f[22]*cz+f[23]<negR)return false;
    return true;
  }
  function frustumBox(b){
    const f=frustum,mn=b.min,mx=b.max;
    const x0=mn.x,y0=mn.y,z0=mn.z,x1=mx.x,y1=mx.y,z1=mx.z;
    for(let i=0;i<24;i+=4){
      const a=f[i],bb=f[i+1],c=f[i+2];
      if(a*(a>0?x1:x0)+bb*(bb>0?y1:y0)+c*(c>0?z1:z0)+f[i+3]<0)return false;
    }
    return true;
  }
  function sphereVisible(ws,cast){
    const center=ws.center,r=ws.radius;
    if(frustumSphere(center.x,center.y,center.z,-r))return true;
    if(!cast)return false;
    // Include a caster outside the view only when its projected shadow
    // can reach the camera frustum within the selected shadow range.
    const cam=nowCamera.position;
    const span=Math.min(75,Math.max(0,(center.y+r+.5)/Math.max(.10,frustum[28])));
    const maxR=frustum[30]+r+span;
    const dx=center.x-cam.x,dy=center.y-cam.y,dz=center.z-cam.z;
    if(dx*dx+dy*dy+dz*dz>maxR*maxR)return false;
    fall.set(frustum[27],frustum[28],frustum[29]).multiplyScalar(-span);
    castBox.min.copy(center);castBox.max.copy(center);
    castBox.expandByPoint(fall.add(center)).expandByScalar(r);
    return castBox.distanceToPoint(cam)<=frustum[30] && frustumBox(castBox);
  }
  function cellBoxCast(wb,camPos,camX,camY,camZ,shR,shR2,invSunY){
    const mn=wb.min,mx=wb.max;
    const dx=camX<mn.x?mn.x-camX:camX>mx.x?camX-mx.x:0;
    const dy=camY<mn.y?mn.y-camY:camY>mx.y?camY-mx.y:0;
    const dz=camZ<mn.z?mn.z-camZ:camZ>mx.z?camZ-mx.z:0;
    const d2=dx*dx+dy*dy+dz*dz;
    if(d2<=shR2)return 2; // box itself within shadow range (no castBox needed if inView)
    const travel=Math.min(75,Math.max(0,(mx.y+.5)*invSunY));
    const maxD=shR+travel;
    if(d2>maxD*maxD)return 0;
    fall.set(frustum[27]*-travel,frustum[28]*-travel,frustum[29]*-travel);
    castBox.copy(wb).translate(fall).union(wb);
    return castBox.distanceToPoint(camPos)<=shR?1:0;
  }
  function cells(o){
    const split=o._tideSplit,g=o.geometry;
    // Range notifications identify exactly which cell changed. Untracked
    // writes (for example an entire street light fade) invalidate all cells.
    const pv=g.attributes.position.version,cv=g.attributes.color.version;
    const dirty=(split.p===pv?0:1)|(split.c===cv?0:2);
    split.p=pv;split.c=cv;
    const m=o.matrixWorld.elements;
    const flat=m[0]===1&&m[5]===1&&m[10]===1&&!m[1]&&!m[2]&&!m[4]&&!m[6]&&!m[8]&&!m[9];
    if(flat)origin.set(m[12],m[13],m[14]);
    const mwVer=o._mwVer||0;
    const isRoad=roadSurface(o,o.material);
    const camPos=nowCamera.position,camX=camPos.x,camY=camPos.y,camZ=camPos.z;
    const shR=frustum[30],shR2=shR*shR,invSunY=1/Math.max(.10,frustum[28]);
    const castOn=o.castShadow;
    const noBudget=!!Tide.strictVerify;
    const groups=split.groups;
    const gLen=groups?groups.length:1;
    for(let gi=0;gi<gLen;gi++){
      let list;
      if(groups){
        const grp=groups[gi];
        if(dirty){
          const gc=grp.cells;
          for(let j=0;j<gc.length;j++)gc[j].dirty|=dirty;
        }
        let gb=grp._wbox;
        if(!gb||grp._wver!==mwVer){
          gb=grp._wbox||(grp._wbox=new THREE.Box3());
          gb.copy(grp.bounds);
          if(flat)gb.translate(origin);else gb.applyMatrix4(o.matrixWorld);
          grp._wver=mwVer;
        }
        if(!frustumBox(gb)){
          if(!castOn)continue;
          const gcState=cellBoxCast(gb,camPos,camX,camY,camZ,shR,shR2,invSunY);
          if(!gcState)continue;
          if(gcState===2){
            const travel=Math.min(75,Math.max(0,(gb.max.y+.5)*invSunY));
            fall.set(frustum[27]*-travel,frustum[28]*-travel,frustum[29]*-travel);
            castBox.copy(gb).translate(fall).union(gb);
          }
          if(!frustumBox(castBox))continue;
        }
        list=grp.cells;
      }else{
        list=split.cells;
      }
      for(let i=0;i<list.length;i++){
        const c=list[i];
        if(!groups&&dirty)c.dirty|=dirty;
        let wb=c._wbox;
        if(!wb||c._wver!==mwVer){
          wb=c._wbox||(c._wbox=new THREE.Box3());
          wb.copy(c.bounds);
          if(flat)wb.translate(origin);else wb.applyMatrix4(o.matrixWorld);
          c._wver=mwVer;
          c._wcx=(wb.min.x+wb.max.x)*.5;
          c._wcz=(wb.min.z+wb.max.z)*.5;
        }
        const inView=frustumBox(wb);
        let casts=false;
        if(castOn){
          const cs=cellBoxCast(wb,camPos,camX,camY,camZ,shR,shR2,invSunY);
          if(inView){
            casts=cs!==0;
          }else if(cs){
            if(cs===2){
              const travel=Math.min(75,Math.max(0,(wb.max.y+.5)*invSunY));
              fall.set(frustum[27]*-travel,frustum[28]*-travel,frustum[29]*-travel);
              castBox.copy(wb).translate(fall).union(wb);
            }
            casts=frustumBox(castBox);
          }
        }
        if(!inView&&!casts)continue;
        if(!c.g&&!noBudget){
          const dx=c._wcx-camX,dz=c._wcz-camZ,d2=dx*dx+dz*dz;
          if((d2>196&&(coldVerts>=8000||gpu.coldUploadMs>=1.6))||(d2>64&&gpu.coldUploadMs>=2.6))continue;
          coldVerts+=c.n;
        }
        c.last=gpu.frame;c.renderOrder=o.renderOrder;c.castShadow=casts;
        c.roadSurface=isRoad;
        send(c,VISIBILITY3.compact(c,g),o.material,0,0,0,c.count,o.matrixWorld,0,null,null,3,casts?1:0);
      }
    }
  }
  function drawMesh(o,g,instances=o){
    const m=o.material;
    if(o.name==='coat:guard-hairs'){
      const quality=nowCamera.isOrthographicCamera?2:Tide.fur??[0,0,1,2][Graphics.level];
      if(!quality)return;
      g.setDrawRange(0,2*Math.floor((quality===2?.50:.19)*g.attributes.position.count));
    }
    const first=g.drawRange.start||0;
    const last=Math.min(g.index?.count??g.attributes.position.count,first+g.drawRange.count);
    const mode=o.isLineSegments?1:o.isLine?2:0;
    if(last>first){
      const n=o.isInstancedMesh?instances.count:0;
      const matrices=instances.instanceMatrix?.array,colors=instances.instanceColor?.array;
      if(o.isPoints)points(o,m,first,last);
      else if(Array.isArray(m)){
        for(let i=0;i<g.groups.length;i++){
          const sub=g.groups[i],from=Math.max(first,sub.start),to=Math.min(last,sub.start+sub.count);
          send(o,g,m[sub.materialIndex],i,mode,from,to-from,o.matrixWorld,n,matrices,colors,3,-1,instances);
        }
      }else send(o,g,m,0,mode,first,last-first,o.matrixWorld,n,matrices,colors,3,-1,instances);
    }
  }
  // Mirror Object3D.updateMatrixWorld while submitting. Hidden subtrees pay
  // nothing per descendant. Remember an ancestor's move for their first
  // visible frame and leave precomputed static city transforms untouched.
  function visit(o,update,force,frameMat){
    if(!o.visible){
      if(force)o.matrixWorldNeedsUpdate=true;
      return;
    }
    if(o._cullSphere&&!o._cb3Building?.collapsing&&!force&&!o.matrixWorldNeedsUpdate){
      const cs=frameMat?viewSphere.copy(o._cullSphere).applyMatrix4(frameMat):o._cullSphere;
      if(!sphereVisible(cs,o._cullCast!==false))return;
    }
    if(force||o.matrixWorldNeedsUpdate||(update&&o.matrixAutoUpdate)){
      if(o.matrixAutoUpdate){
        const p=o.position,q=o.quaternion,sc=o.scale,t=o._trs;
        if(!t){
          o.updateMatrix();
          const nt=o._trs=new Float64Array(10);
          nt[0]=p.x;nt[1]=p.y;nt[2]=p.z;nt[3]=q._x;nt[4]=q._y;nt[5]=q._z;nt[6]=q._w;nt[7]=sc.x;nt[8]=sc.y;nt[9]=sc.z;
        }else if(t[0]!==p.x||t[1]!==p.y||t[2]!==p.z||t[3]!==q._x||t[4]!==q._y||t[5]!==q._z||t[6]!==q._w||t[7]!==sc.x||t[8]!==sc.y||t[9]!==sc.z){
          o.updateMatrix();
          t[0]=p.x;t[1]=p.y;t[2]=p.z;t[3]=q._x;t[4]=q._y;t[5]=q._z;t[6]=q._w;t[7]=sc.x;t[8]=sc.y;t[9]=sc.z;
        }
      }
      if(force||o.matrixWorldNeedsUpdate){
        if(o.parent)o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix);
        else o.matrixWorld.copy(o.matrix);
        o.matrixWorldNeedsUpdate=false;force=true;
        o._mwVer=(o._mwVer||0)+1;
        if(o.isSkinnedMesh)o.bindMatrixInverse.copy(o.bindMode==='detached'?o.bindMatrix:o.matrixWorld).invert();
      }
    }
    if(!frameMat&&o.userData?.localT1)frameMat=o.matrixWorld;
    if(o.lightBars)collectBars(o);
    if(o.isLight){
      if((o.isPointLight||o.isSpotLight)&&o.intensity>.001){
        const p=o.matrixWorld.elements,c=o.color;
        let power=o.intensity;
        const fixture=o.floorFixture;
        if(fixture){
          if(fixture.owner?.broken||fixture.gate&&!world.gateAvailable(fixture.gate))return;
          const sky=DAY3.view,eye=nowCamera.position;
          const daylight=sky.day*(1-.65*sky.cloud);
          const d2=(p[12]-eye.x)**2+(p[14]-eye.z)**2;
          power*=fixture.outdoor?sky.lamps:1-(Tide.rtLighting?.34:.44)*daylight;
          if(fixture.stripLength){
            const {rows,centers}=TIDE_T1.hallLights;
            if(!Tide.rtLighting){
              // A single finite line per row. Small breaks between diffusers
              // are below the penumbra width at floor height.
              if(!strips){
                const half=fixture.stripLength*.5;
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
          power*=(o.userData.nightOnly?DAY3.view.lamps:.52+.48*DAY3.view.lamps)*
            (1-THREE.MathUtils.smoothstep(d2,24**2,36**2));
        }
        if(power<=.001)return;
        let target=o.isSpotLight?o.target.position:null;
        if(o.userData.downBeam){
          target={x:p[12],y:p[13]-1,z:p[14]};
        }
        lightSources.push(o);
        lights.push([p[12],p[13],p[14],c.r,c.g,c.b,power,o.distance||10,
          target?.x??0,target?.y??0,target?.z??0,o.angle||o.userData.downBeam||0]);
      }
    }else if(o.isSprite){
      const m=o.material;
      if(m&&m.visible&&m.opacity>.002){
        spos.setFromMatrixPosition(o.matrixWorld);
        sscale.setFromMatrixScale(o.matrixWorld);
        if(!m.sizeAttenuation)sscale.multiplyScalar(nowCamera.position.distanceTo(spos));
        if(o.frustumCulled===false||frustumSphere(spos.x,spos.y,spos.z,-Math.max(sscale.x,sscale.y,sscale.z)*.9)){
          srot.setFromRotationMatrix(nowCamera.matrixWorld);
          tempMatrix.compose(spos,srot,sscale);
          if(m.rotation)tempMatrix.multiply(scratch.makeRotationZ(m.rotation));
          if(o.center)tempMatrix.multiply(scratch.makeTranslation(.5-o.center.x,.5-o.center.y,0));
          send(o,plane,m,0,0,0,6,tempMatrix);
        }
      }
    }else if(o._tideSplit&&o._tideSplit.source===o.geometry&&!Array.isArray(o.material)&&
             !o.geometry.drawRange.start&&o.geometry.drawRange.count>=o.geometry.index.count){
      cells(o);
    }else if((o.isMesh||o.isLine||o.isPoints)&&visible(o)){
      if(o.geometry.lods&&!o._tideWheels)ModelProjection.draw(o,nowCamera,drawMesh);
      else drawMesh(o,o.geometry);
    }
    const children=o.children;
    for(let i=0;i<children.length;i++){
      const child=children[i];
      visit(child,force||(update&&child.matrixWorldAutoUpdate),force,frameMat);
    }
  }
  // Rank by the nearest point of each segment so long runs do not disappear
  // when the camera is far from the midpoint. Keep adjacent floors separate.
  const bars=[];
  function collectBars(group){
    const eye=nowCamera.position,m=group.matrixWorld.elements;
    for(const b of group.lightBars){
      if(b.disabled||b.station?._ruined||b.part?.broken)continue;
      if(b.frontage&&(b.frontage.ruined||b.frontage.collapsing||b.frontage.indoor||DAY3.view.lamps<.01))continue;
      if(b.legacyFloor!=null&&(b.legacyFloor!==G.floor||G.inBuilding||DAY3.view.indoor<.5))continue;
      const y=m[13]+b.y*m[5]+b.x*m[1]+b.z*m[9],h=y-eye.y;
      if(h<-.5||h>b.drop+.95)continue;
      const x=m[12]+b.x*m[0]+b.z*m[8]+b.y*m[4],z=m[14]+b.x*m[2]+b.z*m[10]+b.y*m[6];
      const dx=b.dx*m[0]+b.dz*m[8],dz=b.dx*m[2]+b.dz*m[10];
      const len2=dx*dx+dz*dz;
      if(len2<.0001)continue;
      const t=Math.max(-.5,Math.min(.5,((eye.x-x)*dx+(eye.z-z)*dz)/len2));
      const d2=(eye.x-x-t*dx)**2+(eye.z-z-t*dz)**2+h*h;
      if(d2>=22*22)continue;
      const len=Math.sqrt(len2);
      bars.push({b,x,y,z,dx,dz,len,score:d2/(1+Math.min(len,6)*.14)});
    }
  }
  function submitBars(){
    const sky=DAY3.view,eye=nowCamera.position,result=[];
    const gain=1-.44*sky.day*(1-.65*sky.cloud);
    bars.sort((a,b)=>a.score-b.score);
    const cap=16,cut=Math.min(22**2,bars[cap]?.score??Infinity);
    for(const {b,x,y,z,dx,dz,len,score} of bars.slice(0,cap)){
      const power=(b.frontage?sky.lamps:gain)*b.power*(1-THREE.MathUtils.smoothstep(score,.58*cut,cut));
      if(power<.001)continue;
      if(!Tide.rtLighting){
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
        lights.push([sx,y,sz,1,.83,.62,power*len/count*.56*fade,Math.max(7,b.drop*1.65),sx,y-1,sz,1.24]);
      }
    }
    return result;
  }
  // Limit only scene lights. Godot manages the independent transient FX pools.
  const lightSources=[],localLimits=[8,12,16,24];
  let retained=new Set();
  function limitLights(focus){
    const budget=localLimits[Graphics.level];
    if(Tide.rtLighting||lights.length<=budget){
      retained.clear();
      return;
    }
    const ranked=lights.map((row,i)=>{
      const source=lightSources[i];
      const d2=(row[0]-focus.x)**2+(row[1]-focus.y)**2+(row[2]-focus.z)**2;
      // Score by distance relative to reach. Keep a margin at the cutoff so
      // camera motion doesn't swap equally useful lights every other frame.
      const reach=Math.min(row[7],15);
      const score=(retained.has(source)?1.24:1)*Math.min(row[6],1.5)/(1+d2/(reach*reach))**2;
      return {row,source,score};
    });
    ranked.sort((a,b)=>b.score-a.score);
    ranked.length=budget;
    retained=new Set(ranked.map(r=>r.source));
    lights=ranked.map(r=>r.row);
  }
  function draw(scene,cam,sun,hemi,ambient){
    strips=null;bars.length=0;lightSources.length=0;
    const ts0=Tide.benchMode?performance.now():0;
    if(Tide.inspectionCamera&&scene===R3.scene)cam=Tide.inspectionCamera;
    gpu.frame++;gpu.nowCamera=nowCamera=cam;count=tri=coldVerts=gpu.coldUploadMs=0;lights=[];skinJobs.length=0;
    if(Tide.strictVerify)Tide.frameFinishes={};
    else Tide.frameFinishes=null;
    Tide.triSample=(Tide.benchMode&&(gpu.frame%45===15))?{}:null;
    cam.updateMatrixWorld();
    view.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    if(scene===R3.scene){
      SpawnView.remember(view,G.t);
      scene.onBeforeRender(R3.renderer,scene,cam);
    }
    const s=DAY3.view,v=cam.matrixWorld.elements;
    for(let i=0;i<6;i++){
      view.planes[i].normal.toArray(frustum,i*4);
      frustum[i*4+3]=view.planes[i].constant;
    }
    frustum[24]=v[12];frustum[25]=v[13];frustum[26]=v[14];
    s.key.toArray(frustum,27);frustum[30]=shadowDistances[Graphics.shadowRange]+2;
    if(scene===R3.scene)world.prepareWater(cam);
    const tv0=Tide.benchMode?performance.now():0;
    visit(scene,true,false,null);
    const barData=submitBars();
    const sewer=scene===R3.scene && world.sewer.active();
    if(scene===R3.scene)limitLights(sewer||Tide.inspectionCamera?cam.position:sun?.target.position||cam.position);
    // A joint may belong to a later sibling. Sample only after the final
    // visible transforms are known, including the first frame after a cut.
    const tp0=Tide.benchMode?performance.now():0;
    for(let i=0;i<skinJobs.length;i+=2)pose(skinJobs[i],skinJobs[i+1]);
    const ts1=Tide.benchMode?performance.now():0;
    if(Tide.benchMode&&Tide.prof){
      Tide.prof.add('s.visit',tp0-tv0);
      Tide.prof.add('s.pose',ts1-tp0);
    }
    __bridge(5,queue,count,frustum);
    if(Tide.benchMode){
      const ts2=performance.now();
      Tide.submitTimings=[ts1-ts0,ts2-ts1,gpu.coldUploadMs];
      if(Tide.triSample)Tide.lastTriSample=Tide.triSample;
    }
    const env={matrix:v,fov:cam.fov,near:cam.near,far:cam.far,light:sun?.intensity??1.8,
      direct:sun?.color?.toArray()||[1,.92,.75],hemi:hemi?.color?.toArray()||[1,.9,.86],
      horizon:DAY3.horizon.toArray(),top:DAY3.zenith.toArray(),dir:s.key.toArray(),solar:s.sun.toArray(),
      ambient:ambient?.color?.toArray()||[1,.87,.73],fog:scene.fog?.color.toArray()||[.6,.8,.92],density:scene.fog?.density||0,
      day:s.day,lamps:s.lamps,room:s.indoor,cloud:s.cloud,wet:s.wet,flash:s.flash,night:s.night,dusk:s.dusk,
      shake:G.shake,lights,underground:s.underground,heat:Tide.heat,run:rat.sprinting?1:0};
    if(sewer){
      // 排水口附近逐步过渡到轨道照明。
      const blend=world.sewer.lightBlend();
      for(const [key,value] of Object.entries({light:0,day:0,room:1,flash:0,wet:0,density:.094})){
        env[key]+=(value-env[key])*blend;
      }
      for(const [key,value] of Object.entries({ambient:[.26,.42,.49],hemi:[.28,.45,.51],fog:[.045,.105,.12]})){
        for(let i=0;i<3;i++)env[key][i]+=(value[i]-env[key][i])*blend;
      }
      env.underground=true;
    }
    const sw=Tide.shockWave;
    if(sw){
      const age=G.t-sw.born;
      if(age>=0 && age<sw.dur){
        const u=age/sw.dur,easeOut=1-Math.pow(1-u,3);
        const rad=.45+sw.maxR*easeOut;
        const flash=.42*Math.exp(-age*14)*Math.min(1.4,sw.power*.28);
        const sc=Math.min(.78,Math.max(.24,sw.maxR*.032));
        const str=(1-u*u)*Math.min(1.15,.42+sw.power*.14);
        env.shock=[sw.x,sw.y,sw.z,rad,flash,sc,str];
      }else if(age>=sw.dur)Tide.shockWave=null;
    }
    if(strips)env.strips=strips;
    if(barData.length)env.bars=barData;
    Tide.lighting=env;
    Tide.view=env;
    Tide.heat=null;
    if(R3.renderer){R3.renderer.info.render.calls=count/20;R3.renderer.info.render.triangles=Math.round(tri);}
  }
  return {draw,warmPipelines,prewarmGpu:prewarm.scene,createPrewarmer:prewarm.room};
}
