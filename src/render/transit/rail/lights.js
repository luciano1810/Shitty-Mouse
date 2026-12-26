// Static fittings are batched by the station builder. Read their actual long
// axis, underside and breakage owner before the batches are split for drawing.
function railLights(){
  const banks=[];
  function stationLights(root,station,entry=null){
    const group=new THREE.Group(),origin=entry?.shaft||station;
    group.name='station:'+(entry||station).id+(entry?':entry-lights':':platform-lights');
    root.add(group);
    const bank={group,x:origin.x,z:origin.z,range:0};
    banks.push(bank);
    const runs=new Map();
    return function lamp(item,floor,power,run){
      if(!item)return;
      const {m,owner,col}=item;
      const axis=m[8]**2+m[10]**2>m[0]**2+m[2]**2?8:0;
      const x=m[12],y=m[13]-Math.abs(m[5])*.5-.045,z=m[14],dx=m[axis],dz=m[axis+2];
      const drop=y-floor+.35,color=parseInt(col.slice(1),16);
      bank.range=Math.max(bank.range,24+Math.hypot(x-bank.x,z-bank.z)+Math.hypot(dx,dz)/2);
      // Combine collinear platform panels only within the same canopy part.
      // A bend, a grade change or a broken-away section must remain a seam.
      const prev=run&&runs.get(run);
      if(prev&&owner===prev.part&&prev.color===color&&prev.power===power&&prev.dx*dx+prev.dz*dz>0&&
        Math.abs(prev.y-y)<.025&&Math.abs(prev.drop-drop)<.045&&
        Math.hypot(prev.x+prev.dx/2-x+dx/2,prev.z+prev.dz/2-z+dz/2)<.08&&
        Math.abs(prev.dx*dz-prev.dz*dx)<.015*Math.hypot(prev.dx,prev.dz)*Math.hypot(dx,dz)){
        const a=prev.x-prev.dx/2,b=prev.z-prev.dz/2;
        prev.dx=x+dx/2-a;prev.dz=z+dz/2-b;
        prev.x=a+prev.dx/2;prev.z=b+prev.dz/2;
        return;
      }
      const bar=LIGHT3.bar(group,x,y,z,dx,dz,power,station,owner,drop);
      bar.color=color;
      if(entry)bar.entry=entry;
      if(run)runs.set(run,bar);
    };
  }
  function updateLights(eye,player){
    for(const b of banks){
      const r2=b.range*b.range;
      b.group.visible=(b.x-eye.x)**2+(b.z-eye.z)**2<r2||(b.x-player.x)**2+(b.z-player.z)**2<r2;
    }
  }
  return {stationLights,updateLights};
}
