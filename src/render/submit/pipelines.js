// 启动画面期间预生成实际使用的着色器变体，实例、骨骼和静态模型分开。
function shaderPipelines(texture){
  const warmProbes=(function warmAllShaders(){
    const params=new Float32Array(40),holes=new Float32Array(256);
    let id=900000;
    // Pre-compile every unique unified surface.txt shader variant (opaque, coated,
    // discard, alpha, additive, two-sided, unlit, ocean, and aperture cut) at boot.
    const probes=[
      [0,1,0,0],[0,8,0,0],[0,1,0,.5],[0,8,0,.5],
      [1,1,0,0],[1,8,0,0],[1,15,0,0],[1,1,0,.5],[1,8,0,.5],
      [3,1,0,0],[7,1,0,0],
      [4,1,0,0],[4,8,0,0],[4,15,0,0],[4,1,0,.5],[4,8,0,.5],
      [5,1,0,0],[5,8,0,0],[5,15,0,0],[5,1,0,.5],[5,8,0,.5],
      [0,19,0,0],[16,19,0,0],[0,25,0,0],
      [0,0,1,0],[0,0,1,.5],[1,0,1,0],[1,0,1,.5],[3,0,1,0],[4,0,1,0],[4,0,1,.5],[5,0,1,0],[5,0,1,.5],[7,0,1,0],[9,0,1,0],[13,0,1,0],
      [16,1,0,0],[16,8,0,0],[16,1,0,.5],[16,8,0,.5],[16,0,1,0],[16,0,1,.5],[17,1,0,0],[17,8,0,0],[17,0,1,.5],[20,1,0,0],[20,8,0,0],[20,1,0,.5],[20,8,0,.5],[20,0,1,0],[20,0,1,.5],[20,15,0,0]
    ];
    const entries=[];
    for(const [flags,family,unlit,clip] of probes){
      params.fill(0);
      params[0]=.8;params[1]=.8;params[2]=.8;params[3]=flags&1?.5:1;
      params[8]=.75;params[10]=clip;params[11]=family;params[16]=unlit;
      params[17]=1;params[19]=1;
      const mid=id++;
      __bridge(2,mid,flags,params,(flags&16)?holes:null);
      entries.push({mid,flags,family,unlit,clip});
    }
    return entries;
  })();
  let warmGeoReady=false;
  const warmPlanes=new Float32Array(31);
  // Submit a tiny 1-frame draw batch behind the opaque loading/title UI so Metal/Vulkan
  // compiles every MTLRenderPipelineState (static, instanced, skinned, lines, shadow, depth)
  // before the player enters the house.
  return active=>{
    const probes=warmProbes;
    if(!active){
      __bridge(5,new Float32Array(0),0,warmPlanes);
      return;
    }
    texture(SURFACE3.detail());
    const G_VC=900100,G_NOVC=900101,G_SKIN=900102,G_LINE=900103,G_VC_NOUV=900104,G_NOVC_NOUV=900105,G_SKIN_NOUV=900106,G_STRIP=900107,G_ATLAS=900108;
    const idMat=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
    if(!warmGeoReady){
      warmGeoReady=true;
      const triPos=new Float32Array([-.06,-.06,0, .06,-.06,0, 0,.06,0]);
      const triNor=new Float32Array([0,0,1, 0,0,1, 0,0,1]);
      const triCol=new Float32Array([1,1,1, 1,1,1, 1,1,1]);
      const triUv=new Float32Array([0,0, 1,0, .5,1]);
      const joints=new Uint16Array(12);
      const weights=new Uint8Array([255,0,0,0, 255,0,0,0, 255,0,0,0]);
      const linePos=new Float32Array([-.05,0,0, .05,0,0]);
      const lineNor=new Float32Array([0,0,1, 0,0,1]);
      const lineCol=new Float32Array([1,1,1, 1,1,1]);
      __bridge(1,G_VC,0,triPos,triNor,triCol,triUv,null,0,3,0,0,null,null);
      __bridge(1,G_ATLAS,0,triPos,triNor,triCol,triUv,null,0,3,0,0,null,null,new Float32Array([1,0,0,1,1,0,0,1,1,0,0,1]));
      __bridge(1,G_NOVC,0,triPos,triNor,null,triUv,null,0,3,0,0,null,null);
      __bridge(1,G_SKIN,0,triPos,triNor,triCol,triUv,null,0,3,0,0,joints,weights);
      __bridge(1,G_LINE,1,linePos,lineNor,lineCol,null,null,0,2,0,0,null,null);
      __bridge(1,G_VC_NOUV,0,triPos,triNor,triCol,null,null,0,3,0,0,null,null);
      __bridge(1,G_NOVC_NOUV,0,triPos,triNor,null,null,null,0,3,0,0,null,null);
      __bridge(1,G_SKIN_NOUV,0,triPos,triNor,triCol,null,null,0,3,0,0,joints,weights);
      __bridge(1,G_STRIP,2,linePos,lineNor,lineCol,null,null,0,2,0,0,null,null);
    }
    const items=[];
    let instId=900200;
    const pushBatch=(gid,mid,cast)=>{
      const bid=instId++;
      __bridge(4,bid,gid,1,idMat,null,0,null);
      items.push([bid,gid,mid,cast|2]);
    };
    for(const p of probes){
      // Prewarm core gameplay variants, aperture-cut (TIDE_CUT) facade/breach/road variants,
      // no-UV vertex layouts, ocean, depth-disabled overlays, and additive blast/glow variants
      // so explosions, breaches and street streaming never stall Metal/Vulkan.
      if(p.flags&8){
        items.push([instId++,G_NOVC,p.mid,0]);
        items.push([instId++,G_VC,p.mid,0]);
        continue;
      }
      if(p.family===25){
        items.push([instId++,G_ATLAS,p.mid,1]);
        pushBatch(G_ATLAS,p.mid,1);
        continue;
      }
      if(p.family===19){
        items.push([instId++,G_NOVC,p.mid,0]);
        items.push([instId++,G_NOVC_NOUV,p.mid,0]);
        continue;
      }
      if(p.flags&2){
        items.push([instId++,G_VC,p.mid,0]);
        items.push([instId++,G_NOVC,p.mid,0]);
        pushBatch(G_NOVC,p.mid,0);
        continue;
      }
      const isCut=!!(p.flags&16);
      const cast=(p.flags&1)?0:1;
      if(isCut){
        items.push([instId++,G_VC,p.mid,cast]);
        items.push([instId++,G_NOVC,p.mid,cast]);
        items.push([instId++,G_VC_NOUV,p.mid,cast]);
        items.push([instId++,G_NOVC_NOUV,p.mid,cast]);
        if(p.flags===16||p.flags===20){
          pushBatch(G_VC,p.mid,cast);
          pushBatch(G_NOVC,p.mid,cast);
          pushBatch(G_NOVC_NOUV,p.mid,cast);
        }
        continue;
      }
      // Regular Mesh (with/without vertex color and with/without UV) -> compiles depth, shadow & color PSOs.
      items.push([instId++,G_VC,p.mid,cast]);
      items.push([instId++,G_NOVC,p.mid,cast]);
      items.push([instId++,G_VC_NOUV,p.mid,cast]);
      items.push([instId++,G_NOVC_NOUV,p.mid,cast]);
      // MultiMesh instanced variants across VC / NOVC / NOUV.
      pushBatch(G_VC,p.mid,cast);
      pushBatch(G_NOVC,p.mid,cast);
      pushBatch(G_VC_NOUV,p.mid,cast);
      pushBatch(G_NOVC_NOUV,p.mid,cast);
      // Skinned Mesh variants (UV & no-UV) for characters (rat, pedestrians, cats).
      if((p.flags===0||p.flags===4||p.flags===1)&&p.clip===0){
        const sid=instId++;
        __bridge(10,sid,idMat);
        items.push([sid,G_SKIN,p.mid,cast]);
        const sid2=instId++;
        __bridge(10,sid2,idMat);
        items.push([sid2,G_SKIN_NOUV,p.mid,cast]);
      }
    }
    // Line segments & strip variants (rat guard hairs / fur strands / cables).
    const lineProbe=probes.find(p=>p.unlit&&p.flags===1)||probes[0];
    if(lineProbe){
      items.push([instId++,G_LINE,lineProbe.mid,0]);
      items.push([instId++,G_STRIP,lineProbe.mid,0]);
    }
    const q=new Float32Array(items.length*20);
    for(let i=0;i<items.length;i++){
      const o=i*20,it=items[i];
      q[o]=it[0];q[o+1]=it[1];q[o+2]=it[2];q[o+3]=it[3];
      q[o+4]=1;q[o+9]=1;q[o+14]=1;q[o+19]=1;
      // Place directly in front of the warmup camera (at origin looking -Z) inside shadow cascade 0.
      q[o+16]=((i%9)-4)*.05;
      q[o+17]=(Math.floor(i/9)-4)*.04;
      q[o+18]=-2.2;
    }
    __bridge(5,q,q.length,warmPlanes);
  };
}
