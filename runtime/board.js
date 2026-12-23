// The physical sign uses the same building and station references as the atlas.
// The Godot stage paints the news feed directly into the wall-mounted display.
const TideBoard=(()=>{
  const id='bld-downtown-038';
  let location;
  function site(){
    if(location)return location;
    const b=CITY3D.getBuilding(id);
    const stop=CITY3D.stations.find(s=>s.id==='central');
    if(!b||!stop)return null;
    // The north side of Central has an open-air market. Clear its striped
    // canopies, and lead the player out from under the station's own roof.
    location={id,x:b.x0+b.w*.5+1,y:(b.baseY||0)+8.45,z:b.y0+b.d+.56,
      watchX:b.x0+b.w*.5-2,watchZ:stop.entrance.y-3.5,name:'潮湾新闻大屏'};
    return location;
  }
  function near(){
    const room=G.inBuilding;
    if(room&&!(room.building.newBay&&room.level===room.building.streetLevel))return null;
    if(!G3.started||G.over||G.floor||G.inPipe||G.fall||rat.bayTunnel||BAYRAIL.active())return null;
    const b=site();
    if(!b||Math.abs(b.x-rat.x/TILE)>110||Math.abs(b.z-rat.y/TILE)>110||CITYBREACH.ruined(id))return null;
    return b;
  }
  // At the top of the player's normal look gesture, tip the line of sight
  // up towards the screen. The spring arm, yaw, input and collisions stay put.
  function aim(eye,look,pitch){
    if(Capture.active())return;
    // Clear the north lintel before framing the opposite building. A deliberate
    // downward look or a turn away immediately releases the automatic framing.
    const plaza=clamp((204-eye.z)/2,0,1)*clamp((eye.z-193)/4,0,1)*
      clamp((6-Math.abs(eye.x-624.5))/2,0,1)*clamp((.58-pitch)/.14,0,1);
    if(pitch>=.36&&!plaza)return;
    const b=near();
    if(!b||eye.z-b.z<1.2)return;
    const dx=b.x-eye.x,dz=b.z-eye.z,d=Math.hypot(dx,dz);
    const fx=look.x-eye.x,fz=look.z-eye.z,length=Math.hypot(fx,fz);
    if(!length||d>43)return;
    const facing=clamp(((fx*dx+fz*dz)/(length*d)-.72)/.24,0,1);
    const k=Math.max(plaza*.81,clamp((.36-pitch)/.16,0,1))*facing*clamp((43-d)/12,0,1)*clamp((eye.z-b.z-1.2)/3,0,1);
    if(pitch<.36&&k>0.25&&typeof TideStory!=='undefined')TideStory.onAction('watchBoard',b.x*TILE,b.z*TILE,0,{camera:true});
    look.y+=(eye.y+(b.y-eye.y)*length/d-look.y)*k*k*(3-2*k);
  }
  function frame(){
    const b=near();
    return b?{x:b.x,y:b.y,z:b.z,story:TideChannel.now(),clock:DAY3.clock()}:null;
  }
  return {frame,site,aim};
})();
