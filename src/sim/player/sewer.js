function sewerTravel(layout,transfer){
  const T=TILE;
  const {originX,originZ,pipeEnd,SEWER_Y,nodes,edges,railDoor,ROOM_R,CORR_HW,insideTunnel,inChannel,onEdge}=layout;
  let lastSplashT=0;
  function arrive(node){
    rat.x=(originX+node.x)*T;
    rat.y=(originZ+node.z)*T;
    rat.vx=rat.vy=rat.dashT=rat.slipT=rat.jumpY=rat.jumpVy=0;
    playerSupport();
    G.washT=Math.max(G.washT,18);
    for(const c of G.cats){
      c.vx=c.vy=0;
      if(c.state==='chase'||c.state==='alert'||c.state==='search'){
        c.hunt=false;c.state='patrol';c.path=[];
      }
    }
    for(const owner of G.owners){
      if(owner.state==='chase'||owner.state==='search'){owner.state='patrol';owner.path=[];}
    }
  }
  function atPipe() {
    return rat.x/T-originX<pipeEnd+.44 && Math.abs(rat.y/T-originZ)<.6;
  }

  function footing() {
    const x=rat.x/T-originX, z=rat.y/T-originZ;
    if (x<pipeEnd-.45 && Math.abs(z)<.6) return SEWER_Y;
    const distance=Math.hypot(x,z);
    if (distance<1.06) return SEWER_Y+.11;
    if (distance<2.2) return SEWER_Y+.04;
    for (let i=1;i<nodes.length;i++) {
      const n=nodes[i],d2=(x-n.x)**2+(z-n.z)**2;
      if (d2<7.42**2) return SEWER_Y+(d2 < 1.85**2 ? .095 : .04);
    }
    return SEWER_Y+(inChannel(x,z)?-.045:.08);
  }
  // 短步推进，遇墙时将速度投影到通道切线，避免斜道卡角和冲刺穿墙。
  function move(r,dt) {
    let lx=r.x/T-originX, lz=r.y/T-originZ;
    const steps=Math.max(1,Math.ceil(Math.hypot(r.vx,r.vy)*dt/(T*.32)));
    const dx=r.vx*dt/(T*steps), dz=r.vy*dt/(T*steps);
    for (let i=0;i<steps;i++) {
      if (lx+dx<=railDoor.x && Math.abs(lz+dz)<=railDoor.half-.17 && dx<0 &&
          transfer(lz+dz,railDoor.edge+lx+dx-railDoor.x)){
        return true;
      }
      if (insideTunnel(lx+dx,lz+dz)) { lx+=dx; lz+=dz; continue; }
      let best=0, bx=0, bz=0;
      function slide(ux,uz) {
        const v=dx*ux+dz*uz;
        if (Math.abs(v)>best && insideTunnel(lx+v*ux,lz+v*uz)) {
          best=Math.abs(v); bx=v*ux; bz=v*uz;
        }
      }
      for (const e of edges) if (onEdge(e,lx,lz,CORR_HW+.01)) slide(e.ux,e.uz);
      if (lx<nodes[3].x-6.8) slide(1,0);
      if (!best) {
        const n=nodes.find(n=>n.index && Math.hypot(lx-n.x,lz-n.z)<ROOM_R);
        if (n) {
          const radius=Math.hypot(lx+dx-n.x,lz+dz-n.z);
          const scale=(ROOM_R-.421)/radius;
          const x=n.x+(lx+dx-n.x)*scale, z=n.z+(lz+dz-n.z)*scale;
          if (radius>ROOM_R-.42 && insideTunnel(x,z)) { bx=x-lx; bz=z-lz; }
        } else { slide(1,0); slide(0,1); }
      }
      lx+=bx; lz+=bz;
    }
    r.x=(originX+lx)*T;
    r.y=(originZ+lz)*T;
    const inWater=inChannel(lx,lz);
    if (inWater && Math.hypot(r.vx, r.vy) > 40) {
      G.washT=Math.max(G.washT,12);
      if(G.t-lastSplashT>.55){
        lastSplashT=G.t;
        burst(r.x,r.y,5,'#6ec8bf',60);
      }
    }
    return true;
  }
  return {arrive,atPipe,footing,move,reset(){lastSplashT=0;}};
}
