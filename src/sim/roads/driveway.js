function garagePassage({project,ramp,customers}){
  function inDriveway(){
    return !!rat.bayTunnel || (G.inBuilding?.id==='xinwancheng'
      ? G.inBuilding.level===1&&!customers(1,rat.x/TILE,rat.y/TILE)
      : !G.inBuilding&&!G.floor&&!rat.deck&&ramp(rat.x/TILE,rat.y/TILE));
  }
  // Do not let a ground-level pedestrian drop through a covered segment.
  function move(o,x,z,dx,dz){
    if(!o.bayTunnel&&(x<544||x>675||z<142||z>269))return false;
    if(!o.bayTunnel&&!ramp(x,z)&&!ramp(x+dx,z+dz))return false;
    let a=x+dx,b=z+dz;
    const p=project(a,b);
    if(!p){o.bayTunnel=false;return false;}
    if(!o.bayTunnel&&p.y<-.28&&!ramp(x,z)){o.x=x*TILE;o.y=z*TILE;return true;}
    if(p.y>-.001&&!ramp(a,b)){o.bayTunnel=false;return false;}
    if(p.d>2.36){a=p.x+(a-p.x)*2.36/p.d;b=p.z+(b-p.z)*2.36/p.d;}
    o.bayTunnel=true;o.x=a*TILE;o.y=b*TILE;
    return true;
  }
  return {move,inDriveway};
}
