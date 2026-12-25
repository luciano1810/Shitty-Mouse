// Separate the existing jet at real cross-sections. The intact and broken
// versions occupy the same space on the first impact frame. Torn ribs and
// cabin floors are visible when the sections pull away from one another.
const TIDE_BROKEN_JET=(()=>{
  'use strict';
  const {Kit,PI}=TIDE_KIT,{engine,floor}=TIDE_JET;
  const V=THREE.Vector3;
  const designs=[];
  const white=0xa7aaaa,metal=0x6b7478,soot=0x202225;
  function tear(k,z,dir){
    const n=22;
    const edge=(i,r,t)=>{
      const a=2*PI*i/n;
      return [Math.cos(a)*r,.65+Math.sin(a)*r*1.052,z+t*dir];
    };
    k.cyl(0,.65,z-.63*dir,1.654,.16,soot,'metal',PI/2);
    k.box(0,-.09,z+.014*dir,2.95,.138,1.05,0x584e43,'metal');
    for(let s of [-1,1]){
      k.box(1.12*s,.21,z-.11*dir,.58,.67,.52,0x26383d,'matte');
      k.beam([s*1.51,.65,z],[s*.5,1.77,z+dir*.24],.045,metal);
    }
    for(let i=0;i<n;i++){
      const a=edge(i,1.674,0),b=edge(i+1,1.674,0),c=edge(i+.33,1.48+.34*Math.sin(i*4.36),.18+.34*(1+Math.sin(i*5.91)));
      k.beam(a,b,.069,i%4?metal:white);
      k.beam(edge(i,1.393,-.39),edge(i+1,1.393,-.39),.054,metal);
      if(i%3===1)k.beam(edge(i,1.43,-.56),c,.029,0x70432c);
      if(i%4===0)continue;
      const h=(i+.5)*2*PI/n;
      k.panel([a,b,c],[Math.cos(h),Math.sin(h),0],.037,i%2?0x4c5253:0x879092,'metal');
    }
  }
  // Retain a few extreme points of the baked mesh for dynamic ground
  // support. A tumbling engine rests on its cowling even after a half turn.
  function support(mesh){
    const points=[],v=new V();
    const attr=mesh.geometry.attributes.position;
    for(let i=0;i<48;i++){
      const y=(i+.5)/24-1,r=Math.sqrt(1-y*y),x=r*Math.sin(i*2.4),z=r*Math.cos(i*2.4);
      let best=-Infinity,index=0;
      for(let j=0;j<attr.count;j++){
        const d=attr.getX(j)*x+attr.getY(j)*y+attr.getZ(j)*z;
        if(d>best){index=j;best=d;}
      }
      v.fromBufferAttribute(attr,index);
      if(!points.some(p=>p.distanceToSquared(v)<.0025))points.push(v.clone());
    }
    return points;
  }
  function prepare(){
    if(designs.length)return;
    // Pivot, ejection velocity, angular velocity, retained skid momentum,
    // contact dimensions and, where applicable, the fire attachment point.
    function part(id,pivot,velocity,spin,drift,box,flame){
      const group=new THREE.Group(),kit=new Kit(group,0);
      group.name='坠机 / '+id;
      kit.matrix.makeTranslation(-pivot[0],-pivot[1],-pivot[2]);
      designs.push({id,group,kit,pivot:new V(...pivot),velocity:new V(...velocity),spin:new V(...spin),drift,box,flame});
      return kit;
    }
    const core=part('中段',[0,.65,-1.83],[1.67,1.23,-.3],[.34,.24,-.46],1,[3.25,10.82,3.08],[1.07,.44,-.6,2.77]);
    const nose=part('机头',[0,.53,-11.14],[-2.37,1.1,-3.1],[.44,-.39,.69],1.04,[2.65,6.2,2.59],[-1.12,.69,1,1.82]);
    const aft=part('后舱',[0,.65,8.55],[-2.08,3.55,1.62],[.74,-.34,-.55],.78,[3.15,8.27,3.06],[.76,1.07,.31,2.37]);
    const tail=part('尾翼',[0,1.17,16.81],[2.94,5.23,3.89],[-.6,.27,-.94],.42,[2.53,6.37,2.72],null);
    const gear=part('前轮',[0,-floor+.48,-9.51],[4.4,6.45,-6.4],[4.4,-1.62,1.9],.95,null,null);
    const wings={},pods={},axles={};
    for(const s of [-1,1]){
      const left=s<0;
      wings[s]=part(left?'左翼':'右翼',[s*7.47,.08,3.23],[s*(left?4.85:5.33),left?5.4:7.6,left?-2.58:1.81],
        [left?1.53:-1.92,-s*(left?.27:.41),s*.27],left?.75:.45,null,null);
      pods[s]=part(left?'左发动机':'右发动机',[s*engine.x,engine.y,engine.z],
        [s*(left?7.18:6.89),left?7.87:5.34,left?4.33:-5.25],[s*1.9,1.29,-s*4.46],
        left?.57:1.16,[1.67,2.91,1.69],[0,.08,0,left?2.3:2.71]);
      axles[s]=part(left?'左轮':'右轮',[s*2.91,-floor+.53,2.03],
        [s*9.7,5.73+1.2*s,5.02],[3.7,1.21,s*2.16],.72,null,null);
    }
    TIDE_JET.airframe(core,0x165463,false,false,{nose,aft,tail,gear,wings,pods,axles});
    for(const [k,z,dir] of [[nose,-7.66,1],[core,-7.66,-1],[core,4,1],[aft,4,-1],[aft,13.1,1],[tail,13.1,-1]])tear(k,z,dir);
    for(const d of designs){
      d.kit.finish();delete d.kit;
      const wing=d.id==='左翼'||d.id==='右翼',wheel=d.id.includes('轮');
      d.pitch=wheel?1.44:wing?-.06:.025;
      d.roll=wing?Math.sign(d.pivot.x)*.049:wheel?.36:d.id==='尾翼'?-.63:d.spin.z*.68;
      d.support=[];
      for(const m of d.group.children){
        const geo=m.geometry,pos=geo.attributes.position,c=geo.attributes.color;
        if(!pos||!c)continue;
        // Soot clings to the ruptures. Leave recognizable white paint,
        // window rows and the airline's colour on the outer extremities.
        for(let j=0;j<pos.count;j++){
          const x=pos.getX(j)+d.pivot.x,y=pos.getY(j)+d.pivot.y,z=pos.getZ(j)+d.pivot.z;
          const heat=Math.max(0,1-Math.min(Math.abs(z+7.66),Math.abs(z-4),Math.abs(z-13.1))*.49);
          const w=.49+.16*Math.sin(z*1.71+x*.7+y*1.47)+.11*Math.cos(x*3.31-y*3+z*.56);
          const f=Math.max(.064,Math.min(.92,w+.018*Math.abs(x)+.013*z-heat*.38));
          c.setXYZ(j,c.getX(j)*f,c.getY(j)*(f*.96),c.getZ(j)*(f*.91));
        }
        if(pos.count>40&&m.castShadow)d.support.push(...support(m));
      }
    }
  }
  return {prepare,designs};
})();
