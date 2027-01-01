// Local occlusion in the shipping vertex stream. Distances are millimetres.
// Each row controls the reach across joints, maximum cavity loss and the
// soft change of dye/value from hem or base to crown. No world-space lights.
'use strict';
const assert=require('node:assert/strict');
const T=require('../../vendor/three.min.js');
const profiles={
  atelier:{
    shutter:[53,.36,.045],windowGarden:[75,.46,.16],sedum:[55,.4,.21],
    parkSeat:[96,.42,.07],gardenLight:[62,.29,.05],pantile:[35,.28,.05],
    cornice:[83,.35,.06],sash:[34,.42,.04],flutedPier:[58,.32,.08],
    spout:[42,.38,.04],condenser:[76,.45,.08],basinTap:[26,.36,.03],
    callPanel:[19,.38,.03],plinth:[62,.32,.09],lightTray:[35,.29,.015]
  },
  fancyRat:{hoodedCoat:[21,.26,.06],blueMask:[14,.22,.035]},
  frontage:{
    bayWindow:[84,.45,.06],cedarWindow:[65,.39,.075],shopWindow:[108,.38,.04],
    entryPull:[29,.4,.03],brassRing:[31,.42,.02],intercom:[24,.37,.04],
    greeting:[23,.29,.04],postSlot:[25,.38,.035],roundKnob:[33,.37,.02],caution:[17,.26,.02]
  },
  kerb:{esplanade:[115,.44,.11],standpipe:[84,.49,.13],litterBin:[75,.46,.12],planeTree:[166,.32,.12]},
  living:{
    ashChair:[85,.42,.08],casterChair:[71,.49,.09],ashTop:[53,.37,.04],bayPlace:[21,.39,.04],
    quartz:[41,.3,.035],oakFront:[51,.39,.06],pull:[14,.36,.03],board:[15,.26,.025],
    workScreen:[28,.38,.03],keyDeck:[9,.46,.04],opticalMouse:[13,.32,.06],
    workUnit:[43,.44,.065],porcelainCup:[25,.43,.075],soupBowl:[52,.36,.085],
    records0:[32,.4,.075],records1:[32,.4,.075],records2:[32,.4,.075]
  },
  market:{
    rack:[146,.44,.09],daily:[19,.32,.055],juice:[20,.35,.07],milk:[20,.35,.065],
    sardine:[12,.37,.05],soda:[18,.36,.08],oats:[20,.34,.06],peach:[25,.44,.155],
    berry:[21,.42,.14],checkout:[84,.43,.08],island:[105,.43,.095],till:[31,.4,.055],
    iceBox:[104,.4,.06],chillLabel:[12,.25,.02],frozenPeach:[16,.32,.05],
    frozenPeas:[16,.32,.05],frozenFish:[16,.32,.05],shopDoor:[82,.38,.045],
    welcome:[26,.28,.04],fixture:[54,.33,.025],tile:[7,.24,0],ceramic:[18,.32,.04],
    offer:[12,.24,.02],paneRail:[31,.35,.035],glider:[24,.36,.04]
  },
  // The wheel rotates. No up direction, and no colour stripe on the tread.
  mobility:{roadTyre:[44,.44,0],scooter:[75,.45,.08],insulatedBox:[49,.4,.08],scooterLid:[31,.37,.05]},
  uniform:{workApron:[39,.39,.075],helmet:[24,.37,.06],cap:[22,.38,.05],serviceCap:[27,.39,.06]}
};
const V=T.Vector3;
// Use the same azimuths on both sides of a UV split. A short cosine-weighted
// probe sees adjacent surfaces of the same piece, never a detached neighbour.
const rays=Array.from({length:32},(_,i)=>{
  const a=i*2.399963229728653,r=Math.sqrt((i+.5)/32);
  return [r*Math.cos(a),r*Math.sin(a),Math.sqrt(1-r*r)];
});
function tree(triangles){
  const box=new T.Box3();
  for(const t of triangles)box.expandByPoint(t.a).expandByPoint(t.b).expandByPoint(t.c);
  if(triangles.length<=8)return {box,triangles};
  const d=box.getSize(new V()),axis=d.x>d.y?(d.x>d.z?'x':'z'):(d.y>d.z?'y':'z');
  triangles.sort((a,b)=>a.center[axis]-b.center[axis]);
  const m=triangles.length>>1;
  return {box,left:tree(triangles.slice(0,m)),right:tree(triangles.slice(m))};
}
function contactLight(library,id,level){
  const profile=profiles[library]?.[id];
  assert(profile,'Missing contact profile for '+library+'/'+id);
  const [mm,amount,hem]=profile,reach=mm*.001;
  const {vertices:n}=level,data=Buffer.from(level.data,'base64');
  const points=Array.from({length:n},(_,i)=>new V(...[0,2,4].map(j=>data.readInt16LE(i*20+j)/4096)));
  const triangles=[];
  for(let k=n*20;k<data.length;k+=6){
    const [a,b,c]=[0,2,4].map(j=>points[data.readUInt16LE(k+j)]);
    triangles.push({a,b,c,center:new V().addVectors(a,b).add(c).multiplyScalar(1/3)});
  }
  const root=tree(triangles),ray=new T.Ray(),point=new V();
  const axis=new V(),side=new V(),normal=new V();
  const span=Math.max(.001,root.box.max.y-root.box.min.y);
  function trace(node,limit){
    if(!node.box.containsPoint(ray.origin)&&(!ray.intersectBox(node.box,point)||point.distanceToSquared(ray.origin)>=limit))return limit;
    if(node.left)return trace(node.right,trace(node.left,limit));
    for(const {a,b,c} of node.triangles){
      if(ray.intersectTriangle(a,b,c,false,point)){
        const d=point.distanceToSquared(ray.origin);
        if(d>1e-7&&d<limit)limit=d;
      }
    }
    return limit;
  }
  for(let i=0;i<n;i++){
    const p=points[i],at=i*20;
    normal.set(data.readInt8(at+6),data.readInt8(at+7),data.readInt8(at+8)).normalize();
    if(!normal.lengthSq())continue;
    axis.set(0,1,0);
    if(Math.abs(normal.y)>.94)axis.set(1,0,0);
    axis.cross(normal).normalize();
    side.crossVectors(normal,axis);
    ray.origin.copy(p).addScaledVector(normal,Math.min(.0013,reach*.035));
    let cover=0;
    for(const [x,y,z] of rays){
      ray.direction.copy(normal).multiplyScalar(z).addScaledVector(axis,x).addScaledVector(side,y);
      const falloff=1-Math.sqrt(trace(root,reach*reach))/reach;
      cover+=falloff*falloff;
    }
    const occluded=amount*cover/rays.length;
    const lower=hem*(.5-(p.y-root.box.min.y)/span);
    for(let j=0;j<3;j++){
      const gain=(1-occluded*(1.04-.075*j))*(1-lower*(1.12-.13*j));
      data[at+17+j]=Math.min(255,Math.round(data[at+17+j]*gain));
    }
  }
  level.data=data.toString('base64');
}
module.exports={contactLight,profiles};
