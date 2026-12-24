function waveCamera(cam,show,shock,opening,westCut){
  const ease=CityMath.smooth01;
  if(!show)return;
  const {x,z,age,u}=show;
  // Stay in a single take from intact roofs through the flash, the
  // neighbouring blocks and the rolling crown. Allow for the user's FOV.
  const lens=.52/Math.tan(cam.fov*Math.PI/360);
  const kick=shock>0?Math.max(0,1-(G.t-shock)*2.9):0;
  if(show.ending){
    const a=-.21-.12*u,dist=(178+6*u)*lens;
    cam.position.set(x-19+Math.sin(a)*dist,61+4*u,z+Math.cos(a)*dist);
    cam.lookAt(x-19,49,z);
  }else if(show.opening){
    const pull=ease((age-.88)/3.72),arc=ease(age/opening);
    const a=.39-.58*arc,dist=(87+64*pull+8*arc)*lens;
    const target=x-6-13*pull;
    cam.position.set(target+Math.sin(a)*dist,34+4*arc,z+Math.cos(a)*dist);
    cam.lookAt(target,16+29*pull+3*arc,z);
  }else{
    if(age<westCut){
      // Look down the row of towers with the smaller shops in front.
      cam.position.set(x-28+44*u,78-26*u,z-(162-22*u)*lens);
      cam.lookAt(x,33-7*u,z);
    }else{
      // Now low enough to see windows, awnings and separate roof ridges.
      cam.position.set(x-54+32*u,38-13*u,z+(91-17*u)*lens);
      cam.lookAt(x,13-6*u,z);
    }
  }
  const shake=kick*(age<1.31?1.38:.5);
  cam.position.x+=shake*Math.sin(age*49);
  cam.position.y+=shake*Math.sin(age*41);
  cam.updateMatrixWorld(true);
}

function swarmCamera(cam,scene){
  const ease=CityMath.smooth01;
  if(!scene)return;
  const {t,x,z,y}=scene;
  const pan=ease(t/3.3),lunge=ease((t-3.1)/.63);
  const a=pan*.82,r=6-pan*1.52-lunge*2.25,shake=lunge*(1-ease((t-3.63)/.45));
  const old=cam.position.clone(),q=cam.quaternion.clone();
  cam.position.set(x+Math.sin(a)*r+shake*Math.sin(45*t)*.04,y+2.88+pan*1.38-lunge*2.75,z+Math.cos(a)*r);
  cam.lookAt(x,y+.29,z-2*(1-ease(t/2)));
  const blend=ease(t/.82);
  cam.position.lerp(old,1-blend);cam.quaternion.slerp(q,1-blend);
  cam.updateMatrixWorld(true);
}
