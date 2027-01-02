// The ferry threshold is crossed on foot. There is no boarding action.
const TIDE_ISLES=(()=>{
  'use strict';
  const {plant,ports,offshore,yard,sanctuary}=TIDE_SITE;
  let art;
  function map(){
    return {plant,ports,offshore,route:TIDE_FERRY.route,
      yard:[yard.x0,yard.y0,yard.x1+1,yard.y1+1,yard.pedestrian.x,yard.pedestrian.z,yard.tower.x,yard.tower.z]};
  }
  const locked=()=>TIDE_FERRY.riding()||TIDE_DISTRICT.active()||TIDE_SWARM.active();
  const clear=()=>!locked()&&!G.floor&&!G.inBuilding&&!G.inHole&&!rat.stairway;
  function reset(){TIDE_FERRY.reset();TIDE_DISTRICT.reset();TIDE_SWARM.reset();}
  function build(){
    TIDE_DISTRICT.staffPost();
    art=buildCoast({CONTACT3,TIDE_FERRY,TIDE_CAPSIZE,TIDE_DISTRICT,inView:CL3.inView});
    return art.root;
  }
  function ground(x,z){
    if(!art)return null;
    return art.paving.at(x,z)??(TIDE_DISTRICT.gone()?null:art.campus.at(x,z));
  }
  function peak(x,z,r){
    if(!art)return -Infinity;
    return Math.max(art.paving.peak(x,z,r),TIDE_DISTRICT.gone()?-Infinity:art.campus.peak(x,z,r));
  }
  function draw(eye,panorama){if(art)art.draw(eye,CWATER,panorama);}
  function tick(dt){
    const crossing=TIDE_FERRY.tick(dt);
    const active=TIDE_DISTRICT.active();
    TIDE_DISTRICT.tick(dt);
    // Regular street pursuit ends at the far jetty. The resident cats
    // take over on dry sand, including a passenger who turns back.
    if(clear()&&sanctuary(rat.x/TILE,rat.y/TILE)&&rat.y/TILE>=offshore.land)
      rat.inv=Math.max(rat.inv,.45);
    if(!TIDE_SWARM.active()&&dt>0&&clear()&&rat.y/TILE<offshore.land&&sanctuary(rat.x/TILE,rat.y/TILE)&&
        CITY3D.landAt(rat.x/TILE,rat.y/TILE)?.id==='cat-island')TIDE_SWARM.begin();
    TIDE_SWARM.tick(dt);
    return crossing||active||locked();
  }
  function camera(cam){
    ShipwreckView.camera(cam,TIDE_FERRY.boat(),C3,TIDE_CAPSIZE.accident());
    TIDE_DISTRICT.camera(cam);
    swarmCamera(cam,TIDE_SWARM.current());
  }
  const hud=()=>TIDE_DISTRICT.active()?TIDE_DISTRICT.hud():null;
  return {map,locked,reset,build,draw,tick,camera,hud,ground,peak,prepareCover:(eye,view)=>art?.prepareCover(eye,view)};
})();
