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
  // 同一个上传记录可以跨多个物体、楼层和场景存活。只有最后一个引用消失后
  // 才归还原生资源。回收回调仅排队，帧提交完成后在渲染桥上批量释放。
  const retired=[];
  const records=new FinalizationRegistry(({kind,id})=>retired.push(kind,id));
  const gpu={frame:0,nowCamera:null,coldUploadMs:0,
    track(kind,entry){
      records.register(entry,{kind,id:entry.id});
      return entry;
    }
  };
  const surfaces=surfaceUpload(gpu,world),buffers=sceneBuffers(gpu);
  const {material}=surfaces;
  const {batch,geometry,pose}=buffers;
  const warmPipelines=shaderPipelines(surfaces.texture);
  const prewarm=scenePrewarm(surfaces,buffers);
  const view=new THREE.Frustum(),viewSphere=new THREE.Sphere(),clip=new THREE.Matrix4();
  const frustum=new Float32Array(31),castBox=new THREE.Box3(),sphereBox=new THREE.Box3();
  const fall=new THREE.Vector3(),origin=new THREE.Vector3(),skinJobs=[];
  const illumination=sceneLightSubmission(world);
  const plane=new THREE.PlaneGeometry(1,1);
  const tempMatrix=new THREE.Matrix4(),spos=new THREE.Vector3(),sscale=new THREE.Vector3(),srot=new THREE.Quaternion();
  let count=0,tri=0,nowCamera,enclosed=false;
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
  function send(o,g,m,slot,mode,from,len,world,instCount=0,matrices=null,colors=null,channels=3,castOverride=-1,instances=o,windowPass=0){
    if(!m||!m.visible||m.opacity===0||len<(mode?2:3))return;
    if(!instCount&&m.transparent&&(m.tideSurface?.window||o._facadePane)){
      // 整幢合批按包围盒最近点判断，临界区域仍由像素距离控制，避免侧看时跳变。
      const limit=o._openGround?OPEN_ROOM_FADE.opaque:m.tideSurface?.window?.opaque??WINDOW_FADE.opaque;
      windowPass=o._wbox?.distanceToPoint(nowCamera.position)>=limit?2:o._openGround?3:o._facadePane?1:0;
    }
    const useColor=vertexPaint(g,m);
    // A visible mesh is part of this frame even on a cold camera cut. Only
    // prewarming may defer uploads, never the visible draw list.
    const mesh=geometry(g,mode,slot,from,len,useColor);
    const e=batch(instances,g,slot,mesh,instCount,matrices,colors,channels);
    const mat=material(m,useColor,o.renderOrder||0,!!colors,feathered(g,m,useColor),roadSurface(o,m),windowPass);
    if(o.isSkinnedMesh&&o.skeleton)skinJobs.push(o,e);
    if(count+20>queue.length){const bigger=new Float32Array(queue.length*2);bigger.set(queue);queue=bigger;}
    let castShadow=castOverride>=0?castOverride:(o._boxFlags!==undefined?o._boxFlags&1:o.castShadow?1:0);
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
    queue[count++]=castShadow|(instCount?2:0)|(o._shadowOnly||o._boxFlags===5?4:0);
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
    if(o._tideBox||o._kitBaked){
      const mv=o._mwVer||0;
      if(!o._wbox||o._wbG!==g||o._wbV!==mv){
        if(!g.boundingBox)g.computeBoundingBox();
        o._wbox??=new THREE.Box3();
        o._wbox.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
        o._wbG=g;o._wbV=mv;
      }
      const eye=nowCamera.position,r=frustum[30];
      let cast=o.castShadow;
      // Test against the nearest point in the whole block. Keep the coarse
      // silhouette independent of the fine pass, and add hysteresis on approach.
      if(o._detailWidth){
        const depth=nowCamera.isOrthographicCamera?1:Math.max(1,o._wbox.distanceToPoint(eye));
        const projected=innerHeight*.5*nowCamera.projectionMatrix.elements[5]*o._detailWidth/depth;
        o._detailVisible=projected>=(o._detailVisible ? .82 : 1);
        if(!o._detailVisible)return false;
      }
      if(o._fineHardware){
        // 紧固件的可见性取最近端投影。远处不再为细小螺栓发起级联阴影绘制。
        const depth=nowCamera.isOrthographicCamera?1:Math.max(1,o._wbox.distanceToPoint(eye));
        const pixels=innerHeight*.5*nowCamera.projectionMatrix.elements[5]*.115/depth;
        cast=cast&&pixels*o._fineHardware>.115*4;
      }
      o._boxFlags=boxFlags(o._wbox,cast,eye,r,r*r,1/Math.max(.1,frustum[28]));
      if(o._boxFlags===2&&o._plotBounds&&!g.attributes.position.version&&o.matrixWorld.equals(identity)){
        for(const box of o._plotBounds)
          if(frustumBox(box)&&!VISIBILITY3.streetCovered(box,nowCamera))return true;
        return false;
      }
      return o._shadowOnly?!!(o._boxFlags&1):!!o._boxFlags;
    }
    if(o._wsStatic&&!o.isSkinnedMesh&&o._wsG===g&&o._wsV===(o._mwVer||0))return meshVisible(o,o._ws);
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
    if(o.isSkinnedMesh&&g.lods){
      // 保守使用整个动画范围。即便人被楼板挡住，仍单独判断影子是否可见。
      ws.getBoundingBox(o._wbox??=new THREE.Box3());
      const r=frustum[30];
      let cast=o.castShadow;
      if(cast&&o._tidePoseSrc?.cabinSeated&&!nowCamera.isOrthographicCamera){
        // 远排的人体保留受光和接触暗部。镜头靠近或放大后再投射关节阴影。
        const f=innerHeight*.5*nowCamera.projectionMatrix.elements[5];
        const reach=Math.max(3.8,f*.078/(o._rowShadow===false?11:10));
        cast=o._rowShadow=ws.center.distanceToSquared(nowCamera.position)<=reach*reach;
      }else o._rowShadow=undefined;
      o._boxFlags=boxFlags(o._wbox,cast,nowCamera.position,r,r*r,1/Math.max(.1,frustum[28]));
      return !!o._boxFlags;
    }
    if(!o.matrixAutoUpdate)o._wsStatic=true;
    return meshVisible(o,ws);
  }
  const identity=new THREE.Matrix4();
  function meshVisible(o,ws){
    if(!sphereVisible(ws,o.castShadow))return false;
    // 独立招牌等静态网格也可被街墙遮住。保留投影、偏移贴花及不测深度的叠层。
    const m=o.material;
    return !o._wsStatic||o.castShadow||o.isSkinnedMesh||!m||Array.isArray(m)||m.depthTest===false||m.polygonOffset||
      !VISIBILITY3.streetCovered(ws.getBoundingBox(sphereBox),nowCamera);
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
    // 分块、整组和实例原本走球体快速路径。只在封闭空间内将它们也交给
    // 开口测试，和普通网格一样保留能从窗口投进来的阴影。
    if(enclosed){
      const d=frustum[30];
      return !!boxFlags(ws.getBoundingBox(sphereBox),cast,nowCamera.position,d,d*d,1/Math.max(.1,frustum[28]));
    }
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
    return inRange(castBox,cam,frustum[30]) && frustumBox(castBox);
  }
  // A swept shadow box only needs a range comparison. Skip the square
  // root, and reject before touching the remaining axes where possible.
  function inRange(box,eye,r){
    const a=box.min,b=box.max;
    const dx=Math.max(0,a.x-eye.x,eye.x-b.x);
    if(dx>r)return false;
    const dz=Math.max(0,a.z-eye.z,eye.z-b.z);
    if(dz>r)return false;
    const dy=Math.max(0,a.y-eye.y,eye.y-b.y);
    return dx*dx+dy*dy+dz*dz<=r*r;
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
    return inRange(castBox,camPos,shR)?1:0;
  }
  // 2 可见，1 可投影，4 只投影。遮挡测试不改变材质、碰撞或源网格。
  function boxFlags(box,cast,cam,range,range2,invSunY){
    const seen=frustumBox(box)&&!VISIBILITY3.covered(box,nowCamera);
    if(!cast)return seen?2:0;
    const state=cellBoxCast(box,cam,cam.x,cam.y,cam.z,range,range2,invSunY);
    if(seen)return state?3:2;
    if(!state)return 0;
    if(state===2){
      const travel=Math.min(75,Math.max(0,(box.max.y+.5)*invSunY));
      fall.set(frustum[27]*-travel,frustum[28]*-travel,frustum[29]*-travel);
      castBox.copy(box).translate(fall).union(box);
    }
    return frustumBox(castBox)&&!VISIBILITY3.covered(castBox,nowCamera)?5:0;
  }
  function cells(o){
    const split=o._tideSplit,g=o.geometry;
    // Range notifications identify exactly which cell changed. Untracked
    // writes (for example an entire street light fade) invalidate all cells.
    const pv=g.attributes.position.version,cv=g.attributes.color.version,uv=g.attributes.uv.version;
    const dirty=(split.p===pv?0:1)|(split.c===cv?0:2)|(split.u===uv?0:4);
    split.p=pv;split.c=cv;split.u=uv;
    const m=o.matrixWorld.elements;
    const flat=m[0]===1&&m[5]===1&&m[10]===1&&!m[1]&&!m[2]&&!m[4]&&!m[6]&&!m[8]&&!m[9];
    if(flat)origin.set(m[12],m[13],m[14]);
    const mwVer=o._mwVer||0;
    const isRoad=roadSurface(o,o.material);
    const camPos=nowCamera.position;
    const shR=frustum[30],shR2=shR*shR,invSunY=1/Math.max(.10,frustum[28]);
    const castOn=o.castShadow;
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
        if(!boxFlags(gb,castOn,camPos,shR,shR2,invSunY))continue;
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
        }
        const flags=boxFlags(wb,castOn,camPos,shR,shR2,invSunY);
        if(!flags)continue;
        c._boxFlags=flags;
        const casts=!!(flags&1);
        c.last=gpu.frame;c.renderOrder=o.renderOrder;c.castShadow=casts;
        c.roadSurface=isRoad;c._facadePane=o._facadePane;c._openGround=o._openGround;
        send(c,VISIBILITY3.compact(c,g),o.material,0,0,0,c.count,o.matrixWorld,0,null,null,3,casts?1:0);
      }
    }
  }
  function drawMesh(o,g,instances=o,windowPass=0){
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
      }else send(o,g,m,0,mode,first,last-first,o.matrixWorld,n,matrices,colors,3,-1,instances,windowPass);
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
    if(o._cullSphere&&!o._moving&&!o._cb3Building?.collapsing&&!force&&!o.matrixWorldNeedsUpdate){
      const cs=frameMat?viewSphere.copy(o._cullSphere).applyMatrix4(frameMat):o._cullSphere;
      if(!sphereVisible(cs,o._cullCast!==false))return;
      if(o._streetBounds&&!frameMat&&VISIBILITY3.streetCovered(o._streetBounds,nowCamera))return;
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
    if(o.lightBars)illumination.collectBars(o);
    if(o.isLight){
      illumination.collect(o);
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
             (!o._tideSplit.staticPlots||!o.geometry.attributes.position.version)&&
             !o.geometry.drawRange.start&&o.geometry.drawRange.count>=(o.geometry.index?.count??o.geometry.attributes.position.count)){
      cells(o);
    }else if((o.isMesh||o.isLine||o.isPoints)&&visible(o)){
      if(o.isInstancedMesh&&o.material?.transparent&&o.material.tideSurface?.window)
        ModelProjection.windows(o,nowCamera,drawMesh,enclosed?sphereVisible:null);
      else if(o.geometry.lods&&!o._tideWheels)ModelProjection.draw(o,nowCamera,drawMesh,sphereVisible,enclosed?null:frustumSphere);
      else if(enclosed&&o.isInstancedMesh&&o.count>1&&!o._tideWheels&&!o._tideTrs&&!o.geometry.lods)
        ModelProjection.visibleInstances(o,drawMesh,sphereVisible);
      else drawMesh(o,o.geometry);
    }
    const children=o.children;
    for(let i=0;i<children.length;i++){
      const child=children[i];
      if(!child.visible&&!force)continue;
      visit(child,force||(update&&child.matrixWorldAutoUpdate),force,frameMat);
    }
  }
  function draw(scene,cam,sun,hemi,ambient){
    const ts0=Tide.benchMode?performance.now():0;
    if(Tide.inspectionCamera&&scene===R3.scene)cam=Tide.inspectionCamera;
    illumination.begin(cam);
    gpu.frame++;gpu.nowCamera=nowCamera=cam;count=tri=gpu.coldUploadMs=0;skinJobs.length=0;
    if(Tide.strictVerify)Tide.frameFinishes={};
    else Tide.frameFinishes=null;
    Tide.triSample=(Tide.benchMode&&(gpu.frame%45===15))?{}:null;
    cam.updateMatrixWorld();
    view.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    let weatherRange=0;
    if(scene===R3.scene){
      SpawnView.remember(view,G.t);
      // 仅收紧绘制视锥的远面。雾幕在此之前已经完全遮住远景，
      // 跨越边界的整块几何和近处可见的投影仍按原来的规则提交。
      weatherRange=WX3.visibility(cam);
      if(weatherRange){
        const far=view.planes[4];
        far.constant=weatherRange-far.normal.dot(cam.position);
      }
      scene.onBeforeRender(R3.renderer,scene,cam,view);
    }
    enclosed=scene===R3.scene&&VISIBILITY3.enclosed(cam);
    const s=DAY3.view,v=cam.matrixWorld.elements;
    for(let i=0;i<6;i++){
      view.planes[i].normal.toArray(frustum,i*4);
      frustum[i*4+3]=view.planes[i].constant;
    }
    frustum[24]=v[12];frustum[25]=v[13];frustum[26]=v[14];
    s.key.toArray(frustum,27);frustum[30]=Graphics.shadowDistance+4;
    if(scene===R3.scene)world.prepareWater(cam);
    const tv0=Tide.benchMode?performance.now():0;
    visit(scene,true,false,null);
    const sewer=scene===R3.scene && world.sewer.active();
    const focus=sewer||Tide.inspectionCamera?cam.position:sun?.target.position||cam.position;
    const lighting=illumination.finish(focus,scene===R3.scene);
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
    if(retired.length){
      __bridge(15,new Uint32Array(retired));
      retired.length=0;
    }
    if(Tide.benchMode){
      const ts2=performance.now();
      Tide.submitTimings=[ts1-ts0,ts2-ts1,gpu.coldUploadMs];
      if(Tide.triSample)Tide.lastTriSample=Tide.triSample;
    }
    // Keep the full outdoor reach. Concentrate only the first cascade on the
    // house while the lens is indoors, with a transition across the threshold.
    const homeShadow=scene===R3.scene&&!G.inBuilding&&!sewer?
      THREE.MathUtils.smoothstep(Math.min(v[12]-HX(0),HX(25)-v[12],v[14]-HY(0),HY(15.5)-v[14],2.7-v[13],v[13]+.9),0,1):0;
    const env={matrix:v,fov:cam.fov,near:cam.near,far:cam.far,homeShadow,light:sun?.intensity??1.8,
      reflectors:!sewer&&scene===R3.scene&&!s.underground?StreetExposure.reflectors(CITY3D,v[12],v[14],G.t):[],
      direct:sun?.color?.toArray()||[1,.92,.75],hemi:hemi?.color?.toArray()||[1,.9,.86],
      horizon:DAY3.horizon.toArray(),top:DAY3.zenith.toArray(),dir:s.key.toArray(),solar:s.sun.toArray(),
      ambient:ambient?.color?.toArray()||[1,.87,.73],fog:scene.fog?.color.toArray()||[.6,.8,.92],density:scene.fog?.density||0,
      day:s.day,lamps:s.lamps,room:s.indoor,cloud:s.cloud,wet:s.wet,flash:s.flash,night:s.night,dusk:s.dusk,
      rain:s.rain,pools:s.runoff,weatherTime:G.t,
      ambientEnergy:.16+.22*((hemi?.intensity??1)+(ambient?.intensity??.38)),
      skyMix:s.underground?0:(.10+.15*s.day)*(1-.8*s.indoor),
      exposure:ambient?.userData.exposure??1.05,shadowDistance:Graphics.shadowDistance,
      shake:G.shake,...lighting,underground:s.underground,heat:Tide.heat,run:rat.sprinting?1:0};
    if(sewer){
      // 排水口附近逐步过渡到轨道照明。
      const blend=world.sewer.lightBlend();
      for(const [key,value] of Object.entries({light:0,day:0,room:1,flash:0,wet:0,rain:0,pools:0,density:.094})){
        env[key]+=(value-env[key])*blend;
      }
      for(const [key,value] of Object.entries({ambient:[.26,.42,.49],hemi:[.28,.45,.51],fog:[.045,.105,.12]})){
        for(let i=0;i<3;i++)env[key][i]+=(value[i]-env[key][i])*blend;
      }
      env.underground=true;
    }
    if(weatherRange)env.weatherRange=weatherRange;
    if(scene===R3.scene)WX3.submit(env);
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
    Tide.lighting=env;
    Tide.view=env;
    Tide.heat=null;
    if(R3.renderer){R3.renderer.info.render.calls=count/20;R3.renderer.info.render.triangles=Math.round(tri);}
  }
  // Diagnostics read the actual outgoing list on demand. A warm buffer or
  // a shadow-only draw is not evidence that an object appeared in this frame.
  function submittedBatches(){
    const ids=new Set();
    for(let i=0;i<count;i+=20)if(!(queue[i+3]&4))ids.add(queue[i]);
    return ids;
  }
  return {draw,submittedBatches,warmPipelines,prewarmGpu:prewarm.scene,createPrewarmer:prewarm.room};
}
