// Local metres. The centre of the lot is (0,0,0), +Y is up and +Z faces south.
// Send the same vertex buffers to the viewer and to the individual glTF files.
module.exports = function architecture(T, site, live=null) {
  const {cos, sin, PI, hypot, abs, max, min} = Math;
  const tau = PI * 2, batches = {}, colors = new Map();
  const plans=Array.from({length:site.floors},()=>({parts:[],decks:[]}));
  let seed = 73461 + site.floors;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const offset = (p, a, f=1) => p.map((v,i) => v+a[i]*f);
  const mix = (p, q, t) => p.map((v,i) => v+(q[i]-v)*t);
  const sub = (p,q) => p.map((v,i) => v-q[i]);
  const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
  const unit = v => {const l=hypot(...v)||1;return v.map(x=>x/l);};
  const points = (n,fn) => Array.from({length:n},(_,i)=>fn(i,n));
  const at = (loop,y) => loop.map(([x,z])=>[x,typeof y==='function'?y(x,z):y,z]);
  function color(c){
    if (!colors.has(c)) colors.set(c,new T.Color(c).convertSRGBToLinear().toArray());
    return colors.get(c);
  }
  // Convex faces. A separate intensity per pane keeps night scenes deterministic.
  function face(c, vertices, material='stone', light=0, brightness=1){
    if(!T)return;
    if(live?.finish)material=live.finish(c,material);
    const b=batches[material]??={p:[],n:[],rgb:[],light:[],i:[]};
    const owner=live?.owner;
    if(owner!=null){
      const ranges=b.ranges??=[];
      if(ranges.at(-1)?.owner!==owner||ranges.at(-1).end!==b.p.length)ranges.push({owner,start:b.p.length});
      ranges.at(-1).end=b.p.length+vertices.length*3;
    }
    const normal=unit(cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])));
    const start=b.light.length, rgb=color(c);
    for(const p of vertices){
      b.p.push(...p); b.n.push(...normal); b.light.push(light);
      b.rgb.push(...rgb.map(channel=>min(1,channel*brightness)));
    }
    for(let j=1;j<vertices.length-1;j++) b.i.push(start,start+j,start+j+1);
  }
  function sides(c, a, b, material, light){
    if(!T)return;
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      face(c,[a[i],b[i],b[j],a[j]],material,light);
    }
  }
  // Balconies with reverse curves must be triangulated in plan, not as fans.
  function cap(c,loop,mat,lit,upper){
    if(!T)return;
    if(loop.length<=4)return face(c,upper?loop.slice().reverse():loop,mat,lit);
    const points=loop.map(([x,y,z])=>new T.Vector2(x,z));
    for(const [a,b,d] of T.ShapeUtils.triangulateShape(points,[])){
      face(c,[loop[a],loop[upper?d:b],loop[upper?b:d]],mat,lit);
    }
  }
  function loft(c, a, b, material, light=0){
    if(!T)return;
    sides(c,a,b,material,light);
    cap(c,a,material,light,false);
    cap(c,b,material,light,true);
  }
  function rect(w,d,cut=0,x=0,z=0){
    const a=w/2,b=d/2,r=min(a,b,cut);
    const poly=r?[[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]]:
      [[-a,-b],[a,-b],[a,b],[-a,b]];
    return poly.map(([u,v])=>[x+u,z+v]);
  }
  function oval(w,d,n=40,x=0,z=0,rotation=0,power=1){
    const round=v=>Math.sign(v)*Math.pow(abs(v),power);
    return points(n,i=>{
      const a=i*tau/n,u=w*.5*round(cos(a)),v=d*.5*round(sin(a));
      return [x+u*cos(rotation)-v*sin(rotation),z+u*sin(rotation)+v*cos(rotation)];
    });
  }
  function grow(path,delta){
    const centre=[0,1].map(k=>path.reduce((a,p)=>a+p[k]/path.length,0));
    return path.map(p=>offset(p,unit(sub(p,centre)),delta));
  }
  const slab=(c,path,y,h,mat,lit)=>{
    if(!T)return;
    if(live?.shell&&y>1&&y+h<site.roof-.03&&path.length>3){
      const xs=path.map(v=>v[0]),zs=path.map(v=>v[1]);
      if(max(...xs)-min(...xs)>6&&max(...zs)-min(...zs)>4){
        // The room owns the floor and shaft openings. Recess flush rim tops
        // below the tile without moving the sill, soffit or walkable surface.
        const flush=site.levels.some(level=>abs(level.y-(y+h))<.0001);
        const height=flush?h-min(.012,h*.25):h;
        halo(c,path,y+height/2,.33,height,mat,lit);
        return;
      }
    }
    loft(c,at(path,y),at(path,y+h),mat,lit);
  };
  const box=(c,x,y,z,w,h,d,mat,lit)=>{
    live?.solid?.(x,z,w,d,y-h/2,h);
    slab(c,rect(w,d,0,x,z),y-h/2,h,mat,lit);
  };
  const drum=(c,x,y,z,r,h,r2=r,mat,n=32,lit=0)=>{
    if(mat!=='leaf')live?.solid?.(x,z,2*max(r,r2),2*max(r,r2),y,h,true);
    if(T)loft(c,at(oval(r*2,r*2,n,x,z),y),at(oval(r2*2,r2*2,n,x,z),y+h),mat,lit);
  };
  // A rectangular section follows a straight member in any plane.
  function beam(c,a,b,w,d=w,mat='metal',lit=0){
    if(!T)return;
    const v=unit(sub(b,a));
    if(hypot(...v)<.5)return;
    const u=unit(cross(v,abs(v[2])>.98?[1,0,0]:[0,0,1]));
    const t=cross(u,v);
    const end=p=>rect(w,d).map(([x,z])=>offset(offset(p,u,x),t,z));
    loft(c,end(a),end(b),mat,lit);
  }
  function line(c,path,w,d=w,mat='metal',lit=0){
    for(let i=1;i<path.length;i++)beam(c,path[i-1],path[i],w,d,mat,lit);
  }
  // Horizontal ring, optionally tilted. Surface on all four sides, centre open.
  function halo(c,path,y,width,h,mat='metal',lit=0){
    if(!T)return;
    const inner=grow(path,-width);
    const lo=(x,z)=>(typeof y==='function'?y(x,z):y)-h/2,hi=(x,z)=>lo(x,z)+h;
    const a=at(path,lo),b=at(path,hi),u=at(inner,lo),v=at(inner,hi);
    sides(c,a,b,mat,lit); sides(c,v,u,mat,lit);
    sides(c,b,v,mat,lit); sides(c,u,a,mat,lit);
  }
  // Divide by actual edge length. Sloped facades keep every bay on its own surface.
  function windows(a,b,s){
    const {glass,frame=0x274352,pitch=1.65,bar=.07,lit=.46}=s;
    if(!T)return;
    for(let i=0;i<a.length;i++){
      if(s.open?.includes(i))continue;
      const j=(i+1)%a.length,edge=sub(a[j],a[i]),normal=unit([edge[2],0,-edge[0]]);
      const n=max(1,Math.round(hypot(...edge)/pitch));
      for(let k=0;k<n;k++){
        const l=mix(a[i],a[j],k/n),r=mix(a[i],a[j],(k+1)/n);
        const u=mix(b[i],b[j],k/n),v=mix(b[i],b[j],(k+1)/n);
        const on=random()<lit?.4+.6*random():0;
        const tint=Array.isArray(glass)?glass[(i+k)%glass.length]:glass;
        face(tint,[l,u,v,r],live?.shell&&on>.42?(on>.905?'coolPane':'warmPane'):'glass',on,.82+.28*random());
        if(bar)beam(frame,offset(l,normal,.018),offset(u,normal,.018),bar,bar);
      }
    }
  }
  // Sample each slab, sill and soffit on the same changing cross section.
  function storey(f,shape,s){
    const low=site.levels[f].y,high=site.levels[f+1]?.y??site.roof;
    const {sill=.35,lintel=.2,spandrel=0x344753,trim=0xc1c9c5,edge=.12,lip=.1}=s;
    const profile=y=>at(shape(y),y);
    plans[f].parts.push({loop:shape(low),head:shape(high),name:s.part||'main',open:s.open||[]});
    if(!T)return;
    const spans=live?.openings?.(f,plans[f].parts.at(-1));
    if(spans?.length){
      const loop=shape(low),open=new Set(s.open||[]);
      for(const {edge:j,intervals} of spans){
        open.add(j);
        const sample=(y,t)=>{const v=profile(y);return mix(v[j],v[(j+1)%loop.length],t);};
        for(const [u,v] of intervals){
          if(v-u<.0001)continue;
          const pair=y=>[sample(y,u),sample(y,v)];
          const band=(c,a,b)=>face(c,[sample(a,u),sample(b,u),sample(b,v),sample(a,v)],'metal');
          band(spandrel,low,low+sill);
          windows(pair(low+sill),pair(high-lintel),{...s,open:[1]});
          band(spandrel,high-lintel,high);
        }
      }
      // Uncut bays retain exactly the source profiles.
      const band=(c,a,b)=>{
        const A=profile(a),B=profile(b);
        for(let j=0;j<loop.length;j++)if(!open.has(j)){
          const i=(j+1)%loop.length;face(c,[A[j],B[j],B[i],A[i]],'metal');
        }
      };
      if(sill)band(spandrel,low,low+sill);
      windows(profile(low+sill),profile(high-lintel),{...s,open:[...open]});
      if(lintel)band(spandrel,high-lintel,high);
      if(edge)slab(trim,grow(shape(high),lip),high-edge,edge,'metal');
      return;
    }
    if(sill)sides(spandrel,profile(low),profile(low+sill),'metal');
    windows(profile(low+sill),profile(high-lintel),s);
    if(lintel)sides(spandrel,profile(high-lintel),profile(high),'metal');
    if(edge)slab(trim,grow(shape(high),lip),high-edge,edge,'metal');
  }
  function floors(first,end,shape,s){
    for(let i=first;i<end;i++)storey(i,shape,s);
  }
  function wall(x,z,dir){
    const [nx,nz]=({S:[0,1],N:[0,-1],E:[1,0],W:[-1,0]})[dir];
    const pos=(u,y,v=0)=>[x+nz*u+nx*v,y,z-nx*u+nz*v];
    const block=(c,u,y,v,w,h,d,mat,lit)=>box(c,...pos(u,y,v),nx?d:w,h,nx?w:d,mat,lit);
    return {pos,block};
  }
  function faces(w,d,fn,x=0,z=0){
    for(const dir of ['S','N','W','E']){
      const f=wall(x,z,dir),span='SN'.includes(dir)?w:d,depth='SN'.includes(dir)?d:w;
      const [a,,b]=f.pos(0,0,depth/2);
      fn(wall(a,b,dir),span,dir);
    }
  }
  // An actual recessed portal on the street side, with double doors and soffit light.
  function entry(w,d,c,metal,kind=0){
    const dir=site.dir,ns='NS'.includes(dir);
    const {pos,block}=wall(ns?site.door:dir==='E'?w/2:-w/2,ns?dir==='S'?d/2:-d/2:site.door,dir);
    const width=[5.8,7.8,4.8][kind],depth=ns?(site.d-d)/2:(site.w-w)/2;
    if(live){
      block(c,0,3.56,.11,width,1.12,.32);
      // Recessed soffit and folded side returns, all behind the original drip line.
      block(metal,0,3.074,.295,3.28,.115,.106,'metal');
      block(0x263a44,0,3.255,.276,3.02,.197,.039,'metal');
      for(let j=-1;j<=1;j++)block(metal,0,3.255+j*.056,.311,2.96,.022,.046,'metal');
      for(const s of [-1,1]){
        block(metal,s*1.551,1.502,.289,.092,3,.126,'metal');
        block(metal,s*(width+3.2)/4,.138,.296,(width-3.2)/2,.276,.074,'metal');
        block(0x263a44,s*(width/2-.7),2.2,.321,.222,2.64,.118,'metal');
        for(const y of [.916,3.482])block(metal,s*(width/2-.7),y,.39,.174,.071,.106,'metal');
        if(depth>.58)block(metal,s*(width/2-.18),3.825,depth*.5,.109,.134,depth-.04,'metal');
      }
      if(depth>.6){
        block(0x334148,0,3.887,depth-.091,width+.496,.044,.117,'metal');
        for(let j=-3;j<=3;j++)block(metal,j*(width-.6)/7,3.872,(depth+.31)*.5,.038,.046,depth-.31,'metal');
      }
      for(const q of [-1,1])block(c,q*(width+3)*.25,1.5,.11,(width-3)*.5,3,.32);
    }else{
      block(c,0,2.06,.11,width,4.12,.32);
      block(0x102e35,0,1.85,.29,width-.58,3.7,.14,'metal');
    }
    for(const sign of [-1,1]){
      block(metal,sign*(width/2-.16),2.08,.27,.3,4.16,.52,'metal');
      if(!live)block(0x467283,sign*.77,1.51,.39,1.47,3,.08,'glass',.95);
      if(!live)block(metal,sign*.11,1.45,.48,.055,.9,.07,'metal');
      const u=sign*(width/2-.7),tube=0xffdf9b;
      block(tube,u,2.2,.41,.12,2.51,.07,'light',1);
      live?.sconce?.(pos(u,2.2,.45),tube);
      if(live){
        for(const side of [-1,1])block(metal,u+side*.081,2.2,.406,.027,2.56,.082,'metal');
        for(const y of [1.04,3.36])block(metal,u,y,.428,.21,.027,.056,'metal');
      }
      if(kind===1)beam(metal,pos(sign*(width/2-.4),5.49,.03),pos(sign*(width/2-.4),3.91,depth-.07),.06);
    }
    block(metal,0,4.02,depth*.5,width+.6,.26,depth,'metal');
    const strip=0xffce84,span=width-.3,reach=depth*.85;
    block(strip,0,3.86,reach,span,.06,.08,'light',1);
    live?.soffit?.(pos(-span*.5,3.825,reach),pos(span*.5,3.825,reach),strip);
    if(live && depth>.81){
      for(let j=0;j<4;j++){
        const v=.36+(reach-.49)*j/3;
        block(j%2?0x815438:0xa97049,0,3.866,v,span-.23,.044,.076,'metal');
      }
      block(metal,0,3.928,depth+.005,width+.56,.036,.038,'metal');
    }
    block(0x958c79,0,live?-.071:.075,depth*.5,width+.6,.15,depth);
  }
  function tree(x,y,z,h){
    const r=h*(.16+random()*.07);
    drum(0x77604a,x,y,z,.025*h,h*.65,h*.014,'stone',6);
    for(let j=0;j<4;j++){
      const angle=tau*j/3+h,dx=j===3?0:r*.57*cos(angle),dz=j===3?0:r*.57*sin(angle);
      const t=j===3?.82:.56+random()*.13;
      const col=[0x526b48,0x89a361,0x657f55,0x829660,0x416358][Math.floor(random()*5)];
      beam(0x6e5038,[x,y+h*.27,z],[x+dx,y+h*t,z+dz],h*.018);
      const rings=[[-.15,.23],[0,.76],[.115,.58],[.18,.08]].map(([a,b],i)=>
        at(oval(r*2*b,r*1.8*b,6,x+dx,z+dz,.26*i),y+h*(t+a)));
      for(let i=0;i<3;i++)sides(col,rings[i],rings[i+1],'leaf');
      face(col,rings[3].slice().reverse(),'leaf');
    }
  }
  // Continuous fins follow the sampled storeys. The bay count stays constant around a twist.
  function fins(shape,low,high,c,pitch,size,stand=.11,select=()=>true,steps=1){
    const shape0=shape(low);
    for(let i=0;i<shape0.length;i++){
      if(!select(i))continue;
      const j=(i+1)%shape0.length;
      const n=max(1,Math.round(hypot(...sub(shape0[j],shape0[i]))/pitch));
      for(let m=0;m<n;m++){
        const path=points(steps+1,l=>{
          const y=low+(high-low)*l/steps,path=shape(y);
          const [dx,dz]=sub(path[j],path[i]),[x,z]=offset(mix(path[i],path[j],m/n),unit([dz,-dx]),stand);
          return [x,y,z];
        });
        line(c,path,size,size*1.1);
      }
    }
  }
  function garden(x,y,z,w,d,h=1.9){
    box(0x8b8677,x,y+.19,z,w,.38,d);
    box(0x527048,x,y+.42,z,w*.97,.19,d*.93,'leaf');
    const n=max(1,Math.floor(max(w,d)/1.12));
    for(let i=0;i<n;i++){
      const t=(i+.5)/n-.5;
      tree(x+(w>d?w*t:0),y+.4,z+(w>d?0:d*t),h*(.55+random()*.45));
    }
  }
  function band(c,a,b,y0,y1,mat='metal'){
    loft(c,at(a,y0),at(b,y1),mat);
  }
  return {live,batches,plans,fins,garden,random,at,rect,oval,face,sides,loft,slab,box,drum,beam,line,halo,windows,storey,floors,
    faces,wall,entry,tree,band,points,grow,offset,sub,mix,unit,tau};
};
