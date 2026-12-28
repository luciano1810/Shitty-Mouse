// Conservative 20 cm walk grid on the selected floor. A furniture bay is a single obstacle.
// Check the ramp/door side of a suite, never the other side of its partition.
module.exports=function routes(p){
  const step=.2,radius=.30,n=141,origin=70;
  const on=(x,z,loop)=>{
    let hit=false;
    for(let i=0,j=loop.length-1;i<loop.length;j=i++){
      const [a,b]=loop[i],[c,d]=loop[j];
      if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))hit=!hit;
    }
    return hit;
  };
  const index=(x,z)=>Math.round(x/step+origin)+n*Math.round(z/step+origin);
  const coord=i=>[(i%n-origin)*step,(Math.floor(i/n)-origin)*step];
  const point=(o,u,v)=>[o.x+u*o.c-v*o.s,o.z+u*o.s+v*o.c];
  const floor=new Uint8Array(n*n),walk=new Uint8Array(n*n);
  for(let i=0;i<n*n;i++){
    const [x,z]=coord(i);
    floor[i]=p.parts.some(v=>on(x,z,v.loop))?1:0;
  }
  const perimeter=[-2,2,-n*2,n*2,-n-1,-n+1,n-1,n+1];
  for(let i=0;i<floor.length;i++){
    if(!floor[i]||perimeter.some(d=>!floor[i+d]))continue;
    const [x,z]=coord(i);
    walk[i]=!p.items.some(o=>{
      const dx=x-o.x,dz=z-o.z;
      return Math.abs(dx*o.c+dz*o.s)<o.w/2+radius&&Math.abs(dz*o.c-dx*o.s)<o.d/2+radius;
    });
  }
  function nearest([x,z],reach=.52,reachable=walk){
    let id=-1,best=reach*reach;
    const k=Math.ceil(reach/step),start=index(x,z);
    for(let j=-k;j<=k;j++)for(let h=-k;h<=k;h++){
      const i=start+n*j+h;
      if(!walk[i]||!reachable[i])continue;
      const [a,b]=coord(i),d=(a-x)**2+(b-z)**2;
      if(d<=best){id=i;best=d;}
    }
    return id;
  }
  const lifts=p.cores.map(o=>nearest(point(o,-1.52,1.64)));
  const stairs=p.cores.map(o=>nearest(point(o,1.46,1.64)));
  function search(start){
    const prev=new Int32Array(n*n),visited=new Uint8Array(n*n),queue=new Int32Array(n*n);
    let read=0,write=0;
    if(start>=0){visited[start]=1;prev[start]=-1;queue[write++]=start;}
    while(read<write){
      const i=queue[read++];
      for(const off of [-1,1,-n,n,-n-1,-n+1,n-1,n+1]){
        const j=i+off;
        if(visited[j]||!walk[j])continue;
        if(Math.abs(off)>1&&Math.abs(off)!==n){
          const dz=off<0?-n:n;
          if(!walk[i+dz]||!walk[j-dz])continue;
        }
        visited[j]=1;prev[j]=i;queue[write++]=j;
      }
    }
    return {prev,visited};
  }
  const lines=[],misses=[],blocked=[],from=lifts.map(search);
  function add(label,ix,end,how='电梯厅'){
    if(end<0||!from[ix].visited[end]){misses.push(label);return;}
    const path=[];
    let last=0,distance=0;
    for(let i=end;i>=0;i=from[ix].prev[i]){
      const prev=from[ix].prev[i],off=prev-i;
      if(last!==off||prev<0)path.push(coord(i));
      if(prev>=0)distance+=step*(Math.abs(off)===1||Math.abs(off)===n?1:Math.SQRT2);
      last=off;
    }
    if(how!=='正门')path.reverse();
    lines.push({label,how,path,distance:+distance.toFixed(1)});
  }
  if(p.entry.length){
    const front=nearest(point(p.entry[0],0,.82));
    add('电梯厅',0,front,'正门');
    if(lifts.length===2)add('南翼电梯',1,front,'正门');
  }
  const joined=lifts.length===2&&(p.parts.length===1||p.parts.length===3);
  if(joined&&!p.story)add('南翼电梯',0,lifts[1],'北翼电梯');
  for(const door of p.portals){
    const pt=nearest(point(door,0,.72),.65,from[0].visited);
    add('花园入口',0,pt);
  }
  const priority=['seal','cake','glasses','stage','copier','counter','suite','review','studio','work','console','board','bar'];
  const rank=o=>priority.includes(o.type)?priority.indexOf(o.type):priority.length;
  const targets=[...p.zones].sort((a,b)=>rank(a)-rank(b));
  for(const o of targets){
    const room=Number.isFinite(o.door);
    const duplicate=!room&&lines.some(t=>t.label===o.name);
    if(duplicate&&o.type!=='sill')continue;
    const order=lifts.length>1&&o.z>0?[1,0]:lifts.map((_,i)=>i);
    let found=false;
    for(const ix of order){
      const offsets=room?[[o.door,o.d/2+.52]]:
        [[0,o.d/2+.5],[0,-o.d/2-.5],[o.w/2+.5,0],[-o.w/2-.5,0]];
      if(!room){
        for(const sign of [-1,1])for(const t of [-.34,.34])
          offsets.push([t*o.w,sign*(o.d/2+.48)],[sign*(o.w/2+.48),t*o.d]);
      }
      for(const [x,z] of offsets){
        const id=nearest(point(o,x,z),room?.46:.69,from[ix].visited);
        if(id<0)continue;
        const label=o.number?'客房 '+o.number:o.name;
        if(!duplicate)add(label,ix,id,lifts.length===1?'电梯厅':ix?'南翼电梯':'北翼电梯');
        found=true;break;
      }
      if(found)break;
    }
    if(!found){misses.push(o.name);blocked.push(o);}
  }
  if(joined&&p.story)add('南翼电梯',0,lifts[1],'北翼电梯');
  for(const [ix,end] of stairs.entries())add(lifts.length===2?(ix?'南翼楼梯':'北翼楼梯'):'楼梯',ix,end);
  return {lines,misses,lifts,stairs,joined,blocked};
};
