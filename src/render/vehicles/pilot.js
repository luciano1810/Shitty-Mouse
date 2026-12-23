const PilotView=(()=>{
  const {Kit,branch,PI}=TIDE_KIT,t=TIDE_SITE.terminal;
  const V=THREE.Vector3,model=new Map(),base=TIDE_JET.floor;
  const ease=CityMath.smooth01;
  const aim=new V(),eye=new V(),seat=new V(),look=new THREE.Quaternion(),cameraMatrix=new THREE.Matrix4();
  function build(parent){
    for(const g of TIDE_T1.gates){
      const hull=branch(parent,g.flight+' / 客机'),k=new Kit(hull,0);
      TIDE_JET.airframe(k,g.id==='01'?0x19787e:0x14435d);
      k.finish();
      const shadow=branch(parent,g.flight+' / 投影'),sh=new Kit(shadow,0);
      sh.ellipse(0,0,0,5.9,.013,32,0x162735,'shadow');
      sh.ellipse(0,.005,2.45,27.9,.012,5.45,0x162735,'shadow');sh.finish();
      hull.visible=shadow.visible=false;
      model.set(g.id,{hull,shadow});
    }
  }
  function place(a,p,floor){
    const m=a.m;
    const k=p.crush||0;
    const y=base+floor*ease(a.d)+p.height+2.029*Math.sin(p.pitch)-2.05*k;
    const bob=Math.sin(31*a.time)*.013*ease(a.v/16)*(1-k);
    m.hull.position.set(p.x,y+bob,p.z);
    m.hull.rotation.set(p.pitch,p.yaw,p.roll,'YXZ');
    m.hull.updateMatrix();
    m.shadow.position.set(p.x,.064,p.z);m.shadow.rotation.y=p.yaw;
    m.shadow.scale.set(1-.018*p.height-.58*k,1,1-.018*p.height);
  }
  function position(a){
    seat.copy(a.local).applyMatrix4(a.m.hull.matrix);
    return seat;
  }
  // Pull out of the window first. Stopped aircraft hold their camera, and
  // all following positions come from the actual moving frame.
  function camera(cam,a,pre,reducedMotion){
    if(!a||a.stage==='panel')return;
    const dt=a.time-a.since;
    // 撞地前 0.8 秒开始横移，接地后换用实际触地时间，镜头沿同一条弧线继续。
    const age=a.touch!=null?a.time-a.touch:a.falling?dt-a.dropout:-2;
    const enter=a.stage==='pull'?ease((dt-.07)/.65):1;
    if(a.stage==='pull'){
      const k=ease((dt-.53)/(pre-.53));
      eye.set(t.x0+a.g.axis-26.04*k,base+2.16+12.54*k,t.y0+58.67-2.88*k);
      aim.set(t.x0+a.g.axis,base+.69,t.y0+56.75+12.25*k);
    }else{
      const p=a.pose,spin=ease(a.d/a.plan.back);
      const air=ease((p.height||0)/11);
      const reveal=ease((age-.78)/3.91);
      const angle=-2.04+1.81*spin-.36*air-.85*ease((age+.8)/2)-.59*reveal;
      const length=29.2+10.6*spin+2.3*air;
      const e=p.yaw+angle,h=base+p.height*.86;
      eye.set(p.x+Math.sin(e)*length,h+14.7+4.9*spin-8.1*air,p.z+Math.cos(e)*length);
      aim.set(p.x-6*spin*Math.sin(p.yaw),h+.56,p.z-6*spin*Math.cos(p.yaw));
      if(a.blast){
        const focus=.5*ease(age/.36);
        const dx=(a.blast.x-p.x)*focus,dz=(a.blast.z-p.z)*focus;
        aim.x+=dx;aim.z+=dz;aim.y+=2.55*ease(age/1.2);
        eye.x+=dx;eye.z+=dz;
        const rise=ease((age+.02)/.55);
        aim.y+=5.6*rise-6.9*reveal;
        eye.y+=23.4*reveal;
        eye.x+=Math.sin(e)*15*rise;eye.z+=Math.cos(e)*15*rise;
        eye.y+=7.5*rise+.7*Math.sin(54*age)*Math.max(0,1-age/.65);
      }else if(!reducedMotion){
        const beat=clamp((a.time-a.beat)/.32,0,1);
        eye.y+=.38*Math.sin(2*PI*beat)*(1-beat);
      }
    }
    look.setFromRotationMatrix(cameraMatrix.lookAt(eye,aim,cam.up));
    cam.position.lerp(eye,enter);cam.quaternion.slerp(look,enter);
  }
  return {build,model,place,position,camera};
})();
