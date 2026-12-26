// 一份静态网格保存街区内所有非规则断面。小块砖石与钢筋仍由街区实例批绘制。
function rubbleSkin(lod=0){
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
    const limit=lod===2?4:lod?9:30,rate=lod===2?.24:lod?.55:1.16;
    const cols=Math.min(limit,Math.ceil(w*rate)),rows=Math.min(limit,Math.ceil(d*rate));
    let previous;
    for(let j=0;j<=rows;j++){
      const row=[];
      for(let i=0;i<=cols;i++){
        const u=i===cols||!i?i:i+rng()*.58-.29;
        const v=j===rows||!j?j:j+rng()*.58-.29;
        const [x,z]=point(w*.972*(u/cols-.5),d*.973*(v/rows-.5));
        let gap=lod===2?1.17:6;
        if(lod<2)for(const o of site.parts)if(!o.broken&&o.low===base)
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
  const between=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  // 在板面三角形内部切出一条收尖的分岔。入口沿主裂纹，末端落回原有坡面。
  function branch(a,b,c,face,shade,rng){
    const start=between(b,c,.3+.4*rng());
    const u=between(start,b,.16),v=between(start,c,.13);
    const tip=between(start,a,.18+.42*rng());
    const knee=between(between(start,tip,.34+.3*rng()),b,.21);
    const h=between(knee,c,.064),l=between(knee,b,.078);
    knee[1]-=.009;
    triangle(a,b,tip,face,shade);
    triangle(a,tip,c,face,shade);
    triangle(b,u,l,face,shade*.94);
    triangle(b,l,tip,face,shade);
    triangle(v,c,h,face,shade);
    triangle(h,c,tip,face,shade*.92);
    triangle(l,u,start,0x83664a,.87);
    triangle(l,start,knee,0x483b33,.65);
    triangle(start,v,h,0x715947,.88);
    triangle(knee,start,h,0x574638,.64);
    triangle(l,knee,tip,0x63544b,.71);
    triangle(knee,h,tip,0x8c7462,.79);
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
      const depth=Math.min(h,thick*(.72+rand()*.52)),d=h-depth;
      const edgeY=y-depth;
      const crag=pile?(rand()-.5)*.22:(rand()-.5)*.06;
      const mid=.82+rand()*.17;
      return {
        top:rim(u,v,y),
        torn:rim(u*.98+crag,v,edgeY),
        neck:rim(u*mid+crag*1.4,v*mid,edgeY-.15*d),
        foot:beam?rim(u,v,o.low):rim(u*(.89+rand()*.16)+crag,v*(.93+rand()*.11),o.low-.008)
      };
    };
    function edge(a,b){
      if(o.crushed||lod){
        triangle(a.top,a.foot,b.top,stone(),.64+rand()*.28);
        triangle(b.top,a.foot,b.foot,stone(),.31+rand()*.24);
        return;
      }
      // 断面自上而下由浅色断裂缘过渡到烟熏暗部，保留可踏顶面标高。
      triangle(a.top,a.torn,b.top,0xc2b4a0,.72+rand()*.34);
      triangle(b.top,a.torn,b.torn,0x7d7061,.62+rand()*.28);
      triangle(a.torn,a.neck,b.torn,0x3a322c,.66);
      triangle(b.torn,a.neck,b.neck,0x493d35,.54);
      const tone=stone();
      triangle(a.neck,a.foot,b.neck,tone,.36+rand()*.24);
      triangle(b.neck,a.foot,b.foot,tone,.24+rand()*.22);
    }
    if(lod){
      // 投影小于一道槽宽时保留实际顶面、承重断缘与坡度，略去槽内三角面。
      // 最远一档仍按原曲线的两端、中心取样，禁止用整块水平盒代替斜板。
      let prev;
      const end=edges.length-1;
      const step=lod===2?Math.max(1,Math.floor(end/2)):1;
      for(let i=0;;i=Math.min(i+step,end)){
        const e=edges[i],l=cut(e.left,e.v),r=cut(e.right,e.v);
        if(!prev)edge(r,l);
        else{
          triangle(prev.l.top,l.top,r.top,face,.97);
          triangle(prev.l.top,r.top,prev.r.top,face,.9);
          edge(prev.l,l);edge(r,prev.r);
          if(beam){
            triangle(prev.l.foot,r.foot,l.foot,0x60574d,.83);
            triangle(prev.l.foot,prev.r.foot,r.foot,0x60574d,.83);
          }
        }
        if(i===end){edge(l,r);return;}
        prev={l,r};
      }
    }
    // 让断口直接成为两侧面片的公共边。在板端收拢，避免悬空、共面闪烁和端部漏光。
    // 可走的断板增加短折线。大堆瓦砾仍沿已有断面，控制远处碎石开销。
    const rng=CityMath.mulberry32(CityMath.hashStr(o.id+'|split'));
    const steps=o.type==='stoneSlab'?4:1,last=(edges.length-1)*steps;
    const impact=o.fracture;
    let prev;
    for(let i=0;i<=last;i++){
      const k=Math.floor(i/steps),t=(i%steps)/steps,from=edges[k],to=edges[k+1];
      const e=t?{left:CityMath.lerp(from.left,to.left,t),right:CityMath.lerp(from.right,to.right,t),
        v:CityMath.lerp(from.v,to.v,t)}:from;
      const l=cut(e.left,e.v),r=cut(e.right,e.v);
      const hit=impact?Math.max(0,1-Math.abs(e.v-impact.v)/.94):0;
      const path=CityMath.lerp(e.left,e.right,joint+.088*Math.sin(7*joint+12*i/last)+
        (rng()-.5)*(steps>1?.078:.2));
      const seam=hit?CityMath.lerp(path,clamp(impact.u,e.left+.04,e.right-.04),hit):path;
      const m=cut(seam,e.v);
      const taper=Math.sin(Math.PI*i/last);
      const gap=i&&i<last&&(!o.crushed||hit) ? (.005+.015*rng()**3)*taper+hit*.023 : 0;
      const rim=sign=>[m.top[0]+sign*gap*c,m.top[1],m.top[2]-sign*gap*s];
      const left=rim(-1),right=rim(1);
      const valley=[m.top[0],m.top[1]-Math.min(gap*1.48,(m.top[1]-o.low)*.44),m.top[2]];
      if(prev){
        const p=prev;
        if(beam){
          triangle(p.l.foot,r.foot,l.foot,0x60574d,.83);
          triangle(p.l.foot,p.r.foot,r.foot,0x60574d,.83);
        }
        const top=(a,b,d,f,tint,bias)=>{
          triangle(a,b,f,tint,bias);
          triangle(a,f,d,tint,bias);
        };
        const split=steps>1&&i>1&&i<last&&i%4===2;
        if(split&&rng()>.5){
          triangle(p.l.top,l.top,left,face,.98);
          branch(p.l.top,left,p.left,face,.98,rng);
        }else top(p.l.top,l.top,p.left,left,o.crushed?stone():face,.98);
        if(split&&rng()>.31){
          branch(r.top,p.right,right,face,.87,rng);
          triangle(p.right,r.top,p.r.top,face,.87);
        }else top(p.right,right,p.r.top,r.top,o.crushed?stone():face,.87);
        if(gap||p.gap){
          top(p.left,left,p.valley,valley,0x3d302a,.59);
          top(p.valley,valley,p.right,right,0x685246,.78);
        }
        edge(p.l,l);edge(r,p.r);
      }else{
        edge(r,m);edge(m,l);
      }
      prev={l,m,r,left,right,valley,gap};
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
