// The story owns the interaction and its lifetime. This only poses the same
// meshes that were on the stage, in local metres, including after re-entry.
const ExhibitMotion=(()=>{
  const phase=(t,a,d)=>Math.min(1,Math.max(0,(t-a)/d));
  const ease=t=>t*t*(3-2*t);
  const pi=Math.PI;
  const drop=MeshKit.rest;
  function roll(p,u,x,z,rx,ry,rz,floor=.039,lift=.28){
    const v=ease(u),r=p.rest;
    p.rotation.set(rx*v,ry*v,rz*v);
    p.position.x=r.x+x*u;
    p.position.z=r.z+z*u;
    drop(p,floor);
    p.position.y+=(r.y-p.position.y)*(1-u*u)+4*lift*u*(1-u);
  }
  function fall(j,t){
    for(let i=0;i<7;i++){
      const p=j[i===6?'skull':'spine'+i],u=phase(t,.106*i,.718);
      if(!u)continue;
      // Clear the plinth before crossing its top. No new gameplay bodies.
      const side=(i%2)*2-1;
      roll(p,u,.153*(i-2),1.31+.596*(i%3),1.45+side*.723,side*.577,-.41-.27*(i%4),.04,.318);
      if(u<.57)p.position.y=Math.max(p.position.y,p.rest.y-.02+Math.sin(5.51*u)*.132);
    }
  }
  function escape(j,t){
    j.water.visible=t<.095;
    for(const i of [-1,0,1]){
      const p=j['crab'+i],u=phase(t,.124*(1-i),.83);
      const creep=ease(phase(t,1.14,1.36));
      p.position.set(p.rest.x+i*(u*.24+creep*.91),.924-.919*u*u+1.33*4*u*(1-u),u*(1.77-.47*Math.abs(i))+.29*creep);
      p.rotation.set(.36*Math.sin(u*2*pi),i*(u*.31+creep*.78),.29*Math.sin(u*3*pi));
    }
  }
  function show(mesh,t){
    const j=mesh.joints;
    switch(mesh.userData.exhibit){
      case 'museum':fall(j,t);break;
      case 'archive':
        for(const i of [-1,0,1]){
          const p=j['drawer'+i],u=phase(t,Math.abs(i)*.176,.694);
          p.rotation.x=(pi/2-.032)*u*u-.061*Math.sin(pi*phase(t,.7+Math.abs(i)*.176,.178));
          p.position.y=.035+.061*u*u;
        }
        break;
      case 'concert':
        roll(j.horn,phase(t,.061,.946),.92,1.691,1.48,-.271,.51,.039,.594);
        break;
      case 'crab':escape(j,t);break;
      case 'cryo':
        j.valve.rotation.z=-ease(phase(t,0,.519))*4.47;
        for(const i of [-1,1])j['needle'+i].rotation.z=phase(t,.12,.69)*(1.29-i*.58);
        break;
      case 'hotel':{
        const u=phase(t,0,.865);
        j.stamp.position.set(.75-.442*ease(u),.981+Math.sin(pi*u)*.372+.056*u,.19*ease(u));
        break;
      }
      case 'theatre':{
        const u=phase(t,0,1.475),h=Math.sin(pi*u);
        j.medal.position.y=1.23+h*.734;
        j.medal.rotation.set(h*.895,2*pi*ease(u),-.12*h);
        break;
      }
      case 'hotpot':
        j.table.rotation.x=ease(phase(t,0,.794))*pi/2;
        roll(j.pot,phase(t,0,1.276),-.16,-.72,-1.56,.24,-.06,.029,.726);
        {
          // As the pan tips, the broth leaves the rim and spreads on the rug.
          const u=phase(t,.31,.927),v=ease(u);
          const soup=j.broth;
          soup.position.set(0,.209,0).applyQuaternion(j.pot.quaternion).add(j.pot.position);
          soup.position.lerp(new THREE.Vector3(-.075,.046,-.243),u*u);
          soup.rotation.set(j.pot.rotation.x*(1-v),j.pot.rotation.y,j.pot.rotation.z*(1-v));
          const spread=ease(phase(t,.936,.364));
          soup.scale.set(1-.164*v,1-.48*v,(1-.526*v)*(1-.97*spread));
          soup.visible=spread<.864;
          j.spill.visible=spread>0;
          j.spill.scale.set(spread,1,spread);
        }
        for(const i of [-1,1]){
          roll(j['dish'+i],phase(t,0,1.09+i*.152),i*.71,-.35,.09,2.96,-.03,.019,.703);
          roll(j['sticks'+i],phase(t,0,1.34+i*.131),i*.92,.219,.03,.965,.02,.019,.512);
        }
        break;
    }
  }
  function install(group,mesh,completed){
    if(!mesh?.joints)return;
    group.performer=mesh;
    if(completed){show(mesh,4);return;}
    group.play=t=>{
      show(mesh,t);
      if(t>2.6)group.play=null;
    };
  }
  // A blast can tip a camera and its tripod without creating an obstacle,
  // another mission target or any score. The photographers set them upright.
  function cameras(mesh,centre,now,wave){
    for(const i of [-1,0,1]){
      const p=mesh.joints['tripod'+i];
      if(wave&&wave.born!==p.lastWave&&now>=wave.born&&now-wave.born<=wave.dur){
        const d=Math.hypot(centre.x+p.rest.x-wave.x,centre.z+1.15-wave.z,centre.y+.733-wave.y);
        if(d<=wave.maxR){
          p.lastWave=wave.born;
          p.tipped=wave.born+wave.dur*d/wave.maxR;
        }
      }
      if(p.tipped==null)continue;
      const t=now-p.tipped;
      const u=phase(t,0,.59),v=phase(t,1.943,.847);
      p.rotation.x=-1.537*(u*u-ease(v));
      drop(p,.188);
      if(v>=1)p.tipped=null;
    }
  }
  return {install,cameras};
})();
