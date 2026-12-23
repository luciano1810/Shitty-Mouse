// White Sail Airport. Distances in metres. s follows the runway south-west;
// t increases inland. The apron and stands use the terminal's rigid frame,
// while the runway and taxiways use surveyed chainage. Both are in metres.
const Runway = (() => {
  'use strict';
  const {axis,survey,world,runway:rw}=TIDE_SITE;
  const {PI}=Math,quarter=PI*.5,L=rw.length,H=.03,turn=16;
  const [north,south]=rw.links;
  const offset=survey(...rw.parallel[0]).t,apron=survey(...rw.apron[0]).t;
  const [taxiStart,taxiEnd]=rw.apron.map(p=>survey(...p).s);
  const apronV=TIDE_SITE.local(...rw.apron[0])[1];
  function arc(s,t,r,start,sweep,n=16){
    const pts=[];
    for(let i=0;i<=n;i++){
      const a=start+sweep*i/n;
      pts.push([s+Math.cos(a)*r,t+Math.sin(a)*r]);
    }
    return pts;
  }
  // The L-turns are also the actual tug/aircraft centrelines.
  const eastLoop=arc(L-22,15,15,-quarter,PI,30);
  const westLoop=arc(22,15,15,quarter,PI,30);
  const toApron=arc(south+turn,offset+turn,turn,-quarter,-quarter);
  const atApron=arc(south-turn,apron-turn,turn,0,quarter);
  const offApron=arc(north+turn,apron-turn,turn,quarter,quarter);
  const toThreshold=arc(north-turn,offset+turn,turn,0,-quarter);
  // Service lanes pass under the boarding galleries and behind both tails.
  // The first and last points coincide but there are no zero-length segments.
  const servicePath=[
    ...arc(7.95,52.35,5.9,PI,quarter,12),
    ...arc(60.6,52.35,5.9,-quarter,quarter,12),
    ...arc(60.6,84.6,5.9,0,quarter,12),
    ...arc(7.95,84.6,5.9,quarter,quarter,12),
    [2.05,52.35]
  ];
  const [fieldX,fieldZ]=axis(L*.5,64);

  return {axis, survey, world, rw, L, H, north, south, turn, offset, apron, taxiStart, taxiEnd, apronV, arc, eastLoop, westLoop, toApron, atApron, offApron, toThreshold, servicePath, fieldX, fieldZ};
})();
