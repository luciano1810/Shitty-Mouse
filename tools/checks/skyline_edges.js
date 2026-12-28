// Inspect the mounted geometry before entering the stairs. A walk-through alone
// would already have loaded the missing walls and would miss the regression.
function* checkSkylineEdges({plan:p,built,building},check,view){
  const group=built.group;
  group.updateMatrixWorld(true);
  if(p.skyline==='galaxy'&&p.level===4){
    const shell=SKYLINE3.walls(building.id);
    const tiles=group.getObjectByName('skyline:galaxy:stone');
    const loop=p.design.parts[0].loop;
    // Sample just inside each bay, including the narrow ends of the curve.
    for(const [i,[x,z]] of loop.entries()){
      const [u,v]=loop[(i+1)%loop.length],a=(x+u)/2,b=(z+v)/2,l=Math.hypot(a,b);
      const point=(inset,h)=>[p.site.x+a*(1-inset/l),p.floorY+h,p.site.z+b*(1-inset/l)];
      const ray=new THREE.Raycaster(new THREE.Vector3(...point(.095,.04)),new THREE.Vector3(0,-1,0),0,.09);
      const floor=ray.intersectObject(tiles).find(hit=>Math.abs(hit.point.y-p.floorY)<.0005);
      const rim=ray.intersectObjects(shell,false)[0];
      check(floor&&rim&&floor.point.y-rim.point.y>.005,'tile above window rim',i,floor?.point.y,rim?.point.y);
      if(view&&i===1)yield* view('galaxy_window',point(1.42,.85),point(.19,.035),63);
    }
  }

  const shafts=[p.flight,p.arrivalFlight].filter(Boolean);
  for(const dir of [-1,1]){
    const previews=[];
    for(const s of shafts){
      const name=(dir<0?'ci3:stairs-down':'ci3:stairs-up')+(s.arrivals?':arrivals':'');
      const flight=group.getObjectByName(name);
      const panel=flight?.getObjectByName(dir<0?'ci3:lower-preview':'ci3:landing-preview');
      check(flight?.visible&&panel?.visible,'well present before first step',name);
      if(!panel)continue;
      previews.push(panel);
      const at=(x,y,z)=>{
        const q=LANDING3.world(s,x,z);
        return new THREE.Vector3(q.x,p.floorY+y,q.z);
      };
      const x=s.x-dir*s.mid;
      const eye=at(x,dir<0?.54:1.32,s.front+.32);
      const base=building.floors[p.level+dir].y-p.floorY;
      const top=base+building.floors[p.level+dir].height;
      const hit=(a,b)=>{
        const vector=b.clone().sub(a);
        return new THREE.Raycaster(a,vector.clone().normalize(),0,vector.length()).intersectObject(panel,true).length>0;
      };
      const back=at(x,dir<0?-.96:base+.92,s.back-.06);
      check(hit(eye,back),'sightline from landing blocked at rear',name);
      for(const y of [base+.1,top-.1])for(const side of [-1,1]){
        const z=s.turn+.35;
        check(hit(at(x,y,z),at(s.x+side*(s.half+.1),y,z)),'closed side seam',name,side,y);
      }
      if(view&&p.skyline==='galaxy'&&p.level===3&&dir<0)
        yield* view('galaxy_before_descent',eye.toArray(),back.toArray(),66);
    }
    // Use the second stair if present. Both previews must yield to the real
    // storey and both must return when backing out across the first tread.
    const s=shafts.at(-1),start=LANDING3.world(s,s.x-dir*s.mid,s.front+.016);
    rat.x=start.x*TILE;rat.y=start.z*TILE;rat.path=[];
    const step=speed=>{
      rat.vx=s.frame.s*speed*TILE;rat.vy=-s.frame.c*speed*TILE;
      CITYGAME.moveVertical(.025);
      rat.vx=rat.vy=0;
    };
    step(2);
    check(CITYGAME.stairPlan()?.level===p.level+dir&&previews.every(n=>!n.visible),'real floor replaces previews',dir);
    step(-2);
    check(!CITYGAME.onStairs()&&previews.every(n=>n.visible),'previews restored on retreat',dir);
  }
}
