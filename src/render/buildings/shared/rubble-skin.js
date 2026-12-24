// 一份静态网格保存街区内所有非规则断面。小块砖石与钢筋仍由街区实例批绘制。
function rubbleSkin(){
  const position=[],color=[],ink=new THREE.Color();
  function triangle(a,b,c,tone,shade){
    position.push(...a,...b,...c);
    ink.set(tone);
    if(THREE.ColorManagement.legacyMode)ink.convertSRGBToLinear();
    ink.multiplyScalar(shade);
    for(let i=0;i<3;i++)color.push(ink.r,ink.g,ink.b);
  }
  // 尘土沿原楼的落地范围向外渐薄。断板附近压暗，保留露出地面的水泥与旧地砖。
  function floor(site){
    const {point,w,d,base}=site,rng=CityMath.mulberry32(site.seed+47);
    const cols=Math.min(30,Math.ceil(w*1.16)),rows=Math.min(30,Math.ceil(d*1.16));
    let previous;
    for(let j=0;j<=rows;j++){
      const row=[];
      for(let i=0;i<=cols;i++){
        const u=i===cols||!i?i:i+rng()*.58-.29;
        const v=j===rows||!j?j:j+rng()*.58-.29;
        const [x,z]=point(w*.972*(u/cols-.5),d*.973*(v/rows-.5));
        let gap=6;
        for(const o of site.parts)if(!o.broken&&o.low===base)
          gap=Math.min(gap,ContactMath.distanceSq(o.solidShape,x,z));
        const shade=(.44+Math.min(gap,2)*.3)*(.76+rng()*.39);
        row.push([x,base+.009+rng()*.01,z,shade]);
        if(i&&j){
          const a=previous[i-1],b=row[i-1],c=row[i],d=previous[i];
          for(const corner of [a,b,c,a,c,d]){
            position.push(corner[0],corner[1],corner[2]);
            const s=corner[3];
            color.push(.119*s,.099*s,.088*s);
          }
        }
      }
      previous=row;
    }
  }
  function slab(o,palette){
    const {x,z,edges,solidShape:{c,s}}=o;
    const rand=CityMath.mulberry32(CityMath.hashStr(o.id));
    const pile=o.type==='stonePile',beam=o.type==='stoneLintel';
    const thick=pile?.125+rand()*.192:.162;
    const stone=()=>palette.rock[Math.floor(rand()*palette.rock.length)];
    const face=palette.plates[Math.floor(rand()*palette.plates.length)];
    const joint=rand()*.2+.38;
    const cut=(u,v)=>{
      const y=rubbleHeight(o,v),h=y-o.low;
      const rim=(u,v,Y)=>[x+u*c+v*s,Y,z-u*s+v*c];
      const depth=Math.min(h,thick*(.76+rand()*.45)),d=h-depth;
      const edgeY=y-depth;
      const mid=.85+rand()*.14;
      return {
        top:rim(u,v,y),
        torn:rim(u*.98,v,edgeY),
        neck:rim(u*mid,v*mid,edgeY-.15*d),
        foot:beam?rim(u,v,o.low):rim(u*(.91+rand()*.13),v*(.94+rand()*.09),o.low-.008)
      };
    };
    function edge(a,b){
      if(o.crushed){
        triangle(a.top,a.foot,b.top,stone(),.61+rand()*.31);
        triangle(b.top,a.foot,b.foot,stone(),.45+rand()*.44);
        return;
      }
      triangle(a.top,a.torn,b.top,0xb6a895,.63+rand()*.43);
      triangle(b.top,a.torn,b.torn,0x837869,.72+rand()*.34);
      triangle(a.torn,a.neck,b.torn,0x413932,.72);
      triangle(b.torn,a.neck,b.neck,0x52453c,.61);
      const tone=stone();
      triangle(a.neck,a.foot,b.neck,tone,.42+rand()*.34);
      triangle(b.neck,a.foot,b.foot,tone,.39+rand()*.38);
    }
    let prev;
    for(const e of edges){
      const l=cut(e.left,e.v),r=cut(e.right,e.v);
      const seam=CityMath.lerp(e.left,e.right,joint+(rand()-.5)*.46),m=cut(seam,e.v);
      if(prev){
        // 斜向贯穿裂缝，两边留出一条深色断面。只沿横向偏移，保持踏面标高。
        const p=prev;
        for(const [a,b,d,f,bias] of [[p.l,l,p.m,m,.98],[p.m,m,p.r,r,.87]]){
          if(beam){
            triangle(a.foot,f.foot,b.foot,0x60574d,.83);
            triangle(a.foot,d.foot,f.foot,0x60574d,.83);
          }
          const tint=o.crushed?stone():face;
          triangle(a.top,b.top,f.top,tint,bias);
          triangle(a.top,f.top,d.top,tint,bias);
        }
        if(!o.crushed){
          const width=.009+rand()*.017;
          const lip=q=>[q.top[0]+width*c,q.top[1]+.006,q.top[2]-width*s];
          triangle(p.m.top,m.top,lip(m),0x473830,.83);
          triangle(p.m.top,lip(m),lip(p.m),0x44352e,.8);
        }
        edge(p.l,l);edge(r,p.r);
      }else{
        edge(r,m);edge(m,l);
      }
      prev={l,m,r};
    }
    edge(prev.l,prev.m);edge(prev.m,prev.r);
  }
  function geometry(){
    const g=MeshKit.geometry({position,color});
    g.computeVertexNormals();
    return g;
  }
  return {floor,slab,geometry};
}
