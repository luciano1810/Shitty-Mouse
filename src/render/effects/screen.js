const FINISH3={
  reset(){Tide.heat=null;Tide.shockWave=null;},
  shimmer(x,y,z,r,power=1){
    if(!R3.camera)return;
    const v=new THREE.Vector3(x,y,z).project(R3.camera);
    if(v.z>0 && v.z<1)Tide.heat=[v.x*.5+.5,.5-v.y*.5,r,power];
  },
  shock(x,y,z,maxR=9,power=3.5){
    if(!R3.camera)return;
    const eye=R3.camera.position;
    if(Math.hypot(eye.x-x,eye.z-z)>68)return;
    const now=G.t;
    const cur=Tide.shockWave;
    if(cur && now>=cur.born && now-cur.born<.12 && cur.power>power*1.15)return;
    Tide.shockWave={x,y,z,maxR:Math.max(3.5,maxR),power:Math.max(1,power),born:now,
      dur:Math.min(.64,Math.max(.38,.34+maxR*.015))};
  }
};
