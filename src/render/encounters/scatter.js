// 原现场已被自身冲击摧毁时，交还碰撞和演员，只让散件在既有特效队列中完成落地。
function encounterScatter(ev,addFX,layer){
  const m=ev.mesh;
  if(!m||!ev.disrupted||!ev.part?.broken||G.t-ev.disruptAt>.28)return;
  const members=({
    indoor_gym_yoga_balls:m.balls,street_drone_show:m.drones,street_manhole_steam:[m.fence],
    street_window_rig:[m.gondola,m.foam],wx_storm_selfie:[m.stick,m.bolt],
    roving_sofa_movers:[m.sofa],indoor_mall_mannequin:m.dummies
  })[ev.id];
  if(!members?.length)return;
  const group=new THREE.Group();
  group.name='奇遇散件 · '+ev.id;
  group.position.copy(m.position);
  group.quaternion.copy(m.quaternion);
  const pieces=members.map((part,i)=>{
    const model=part.clone();
    model.visible=true;
    group.add(model);
    return {model,origin:part.position.clone(),i};
  });
  const scope=layer();
  addFX(group,1.72,(g,u)=>{
    g.visible=layer()===scope;
    if(!g.visible)return;
    const t=u*1.72;
    for(const {model:o,origin:p,i} of pieces){
      const a=Math.min(1,t*(1.14+.075*i)),b=1-(1-a)**2;
      switch(ev.id){
        case 'indoor_gym_yoga_balls':{
          const dz=(1.95+(i%2)*.54)*b;
          o.position.z=p.z+dz;
          o.position.x=p.x+(i-1.5)*.17*b;
          o.rotation.x=dz/.418;
          MeshKit.rest(o,.18*Math.abs(Math.sin(a*2*Math.PI))*(1-a));
          break;
        }
        case 'street_drone_show':
          o.position.x=p.x*(1-b*.4);
          o.position.z=p.z*(1+b*.3);
          o.rotation.set((i%2?1:-1)*a*3.38,1.51*a,.29*a);
          MeshKit.rest(o);
          o.position.y+=Math.max(0,p.y-o.position.y)*(1-a*a);
          break;
        case 'street_window_rig':
          if(!i){
            const fall=Math.min(1,1.84*t);
            o.rotation.z=.242*fall;
            o.position.y=p.y+(.391-p.y)*fall*fall;
          }else{
            o.visible=t>.488;
            o.position.z=p.z+1.012*Math.max(0,b-.35);
          }
          break;
        case 'wx_storm_selfie':
          if(i)o.visible=t<.28&&Math.sin(t*45)>-.354;
          else{o.rotation.z=1.552*b;MeshKit.rest(o);}
          break;
        case 'street_manhole_steam':
          o.rotation.x=1.509*b;MeshKit.rest(o);break;
        case 'indoor_mall_mannequin':
          o.rotation.x=(i%2?1.43:-1.43)*b;MeshKit.rest(o);break;
        case 'roving_sofa_movers':
          o.rotation.z=.109*Math.sin(3*a*Math.PI)*(1-a);
          MeshKit.rest(o,p.y*Math.max(0,1-12*a*a));break;
      }
      // 散件退场前收进地面，避免中途截断仍在飞出的物体。
      if(u>.811)o.position.y-=1.74*((u-.811)/.189)**2;
    }
  });
}
