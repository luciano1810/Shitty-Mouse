// Only the full street loop includes dynamic scenery registration, lane traffic,
// main-camera culling and NPC movement together. This caught a bike hitting itself.
'use strict';
const assert = require('node:assert/strict');
const {open} = require('./replay.cjs');
const {ctx, run, diagnostics} = open(process.cwd());
run('tideBoot()');
ctx.tideTick(.016,JSON.stringify([['start','home']]));
run(`
  assert.ok(CONTACT3.ready && CR3.pavingReady() && CL3.stats().edges>0);
  const rides = new Map();
  const {saddle,roof}=RoadFleet.dimensions.ebike,seat=new THREE.Vector3(),center=new THREE.Vector3();
  function observeDelivery(){
    for (const bike of DeliveryTraffic.ebikes) {
      const {id, x, y, rider, mesh, crashed} = bike;
      if (!rides.has(id)) {
        assert.ok(!SpawnSites.road(x/TILE,y/TILE), 'vehicle pulls out from the curb');
        rides.set(id,{id,x,y,born:G.t,distance:0,road:0,wait:0,longest:0,body:false});
      }
      const obs = rides.get(id);
      if (crashed) continue;
      assert.equal(Passengers.riding(rider),bike);
      mesh.localToWorld(seat.set(0,saddle.hip-Passengers.seatedHip,saddle.z));
      assert.ok(Math.hypot(rider.x/TILE-seat.x,rider.vehicleSeat.y-seat.y,rider.y/TILE-seat.z)<1e-6,
        'rider follows the seat during traffic turns and changes of grade');
      // The rolling shell pivots about its mid-height. A grade only moves that point longitudinally.
      mesh.localToWorld(center.set(0,roof*.5,0));
      const s=Math.sin(bike.heading),c=Math.cos(bike.heading);
      const lateral=(center.x-x/TILE)*c-(center.z-y/TILE)*s;
      const forward=(mesh.position.x-x/TILE)*s+(mesh.position.z-y/TILE)*c;
      assert.ok(mesh.parent && Math.hypot(lateral,forward)<1e-6,'bike tracks its lane while leaning');
      assert.ok(!CITYPARTS.dynamicSolids().some(o=>o.group===mesh),'vehicle also in the prop index');
      if (!obs.body && CONTACT3.blocked(x,y,12,0,.55) && !CONTACT3.vehicleBlocked(x,y,12,.55,bike)) {
        obs.body = true;
      }
      const ds = Math.hypot(obs.x-x,obs.y-y)/TILE;
      obs.wait = ds<.0001 ? obs.wait+1 : 0;
      obs.longest = Math.max(obs.wait,obs.longest);
      obs.x=x; obs.y=y; obs.last=G.t;
      obs.distance += ds;
      if (SpawnSites.road(x/TILE,y/TILE)) obs.road++;
    }
  }
`);
for (let frame=0; frame<1210; frame++) {
  if (!(frame%90)) run('rat.inv=600;rat.gut=60;rat.hunger=90;');
  ctx.tideTick(.033,'[]');
  run('observeDelivery()');
}
const rides = JSON.parse(run('JSON.stringify([...rides.values()])'));
for (const ride of rides) {
  console.log('bike',ride.id,'time',(ride.last-ride.born).toFixed(2),
    'metres',ride.distance.toFixed(2),'frames on road',ride.road,'longest stop',(ride.longest*.033).toFixed(2));
}
assert.deepEqual(diagnostics,[]);
const observed = rides.filter(ride => ride.last - ride.born >= 5);
assert.ok(observed.length,'no sustained natural delivery traffic');
for (const ride of observed) {
  assert.ok(ride.body, 'vehicle is solid for others only');
  assert.ok(ride.road && ride.distance>8, 'failed to enter traffic');
}
