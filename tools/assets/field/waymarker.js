// 只用现存的老城导向牌与仍由外墙持有的藤架，退出建筑后按实际留空带选位。
// views waymarker-oldtown=30
{
  routes.waymarker=()=>{
    if(G.inBuilding)CITYGAME.leaveBuilding();
    switchFloor(0);
    const mask=MAP.ground.grid;
    const poles=OldFixtures.signs();
    const local=(a,u,h,d)=>[a.x+u*a.nz+d*a.nx,h,a.z-u*a.nx+d*a.nz];
    function free(a,u,d){
      for(let i=1;i<=9;i++){
        const [x,,z]=local(a,u*i/9,0,d*i/9);
        const tile=mask[Math.floor(z)]?.[Math.floor(x)];
        if(!tile||['#','V','X','~','w2'].includes(tile))return false;
      }
      return true;
    }
    function stand(a){
      const [x,,z]=local(a,1.22,0,.91);
      CITYGAME.goto(x-.5,z-.5);
      Object.assign(rat,{x:x*TILE,y:z*TILE,jumpY:0,inv:80,vx:0,vy:0});
    }
    const matrix=new THREE.Matrix4(),vines=[];
    R3.scene.traverse(m=>{
      if(!m.isInstancedMesh||!m.name.startsWith('oldtown:trellis:'))return;
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,matrix);
        const e=matrix.elements;
        if(Math.hypot(e[8],e[10])<.8)continue;
        vines.push({x:e[12],z:e[14],nx:e[8],nz:e[10],variant:m.name});
      }
    });
    let pair=null;
    for(const s of poles){
      if(STREET_SPACE.clearway(s.x,s.z))continue;
      const a={x:s.x,z:s.z,nx:Math.sin(s.yaw),nz:Math.cos(s.yaw)};
      if(!free(a,.21,1.63)||!free(a,.13,-1.52))continue;
      for(const b of vines){
        const dx=a.x-b.x,dz=a.z-b.z;
        if(!free(b,-.31,2.23)||dx*b.nx+dz*b.nz<0)continue;
        const cost=Math.abs(Math.hypot(dx,dz)-2.47)+
          1.25*(1-a.nx*b.nx-a.nz*b.nz)+(free(a,-.6,3.06)?0:7);
        if(!pair||cost<pair.cost)pair={a,b,cost};
      }
    }
    if(!pair){
      const s=poles.find(o=>!STREET_SPACE.clearway(o.x,o.z));
      const b=vines.find(o=>free(o,.1,1.85))||vines[0];
      if(!s||!b)throw Error('Missing old town waymarker or trellis');
      pair={a:{x:s.x,z:s.z,nx:Math.sin(s.yaw),nz:Math.cos(s.yaw)},b};
    }
    const {a,b}=pair;
    stand(a);
    const front=()=>look(local(a,.21,1.88,1.63),local(a,0,2.18,0),43);
    front();
    drive=()=>{
      Tide.fieldShot='';
      if(frames<9){
        front();
        if(frames===6)Tide.fieldShot=label+'-front';
      }else if(frames<16){
        look(local(a,.13,2.07,-1.52),local(a,0,2.19,0),44);
        if(frames===13)Tide.fieldShot=label+'-back';
      }else if(frames<24){
        if(frames===16)stand(b);
        look(local(b,-.31,1.02,2.23),local(b,0,1.11,.06),59);
        if(frames===21)Tide.fieldShot=label+'-leaves';
      }else{
        if(frames===24)stand(a);
        look(local(a,-.6,.38,3.06),local(a,0,1.42,0),56);
      }
    };
    report=()=>{
      const plates=R3.scene.getObjectByName('p3:wayplates'),arrows=R3.scene.getObjectByName('p3:wayarrows');
      note('locations',{marker:a,trellis:b,poles:poles.length,plates:plates?.count,arrows:arrows?.count});
      check(plates?.count===poles.length&&arrows?.count===poles.length*6,'missing waymarker faces');
      check(!poles.some(s=>STREET_SPACE.clearway(s.x,s.z)),'waymarker on a protected path');
    };
  };
}
