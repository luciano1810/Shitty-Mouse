// Geometry is authored in two metre frames. Rail x follows mileage, z crosses the
// tracks. At street level x points toward the stairs, z toward the public entrance.
module.exports=function stationModel(T,s,architecture,platform,entry,live=null){
  const layers=[],signs=[],f=s.facing,k=s.stairSide;
  let diagram;
  function street([x,y,z]){
    return [s.shaft.x-s.x+f.x*z-f.z*x*k,y,s.shaft.z-s.z+f.z*z+f.x*x*k];
  }
  function track([x,y,z]){
    const {half,samples}=s.track;
    const q=(x+half)*2,i=Math.max(0,Math.min(samples.length-2,Math.floor(q)));
    const [u,v,dx,dz,h]=samples[i].map((a,j)=>a+(samples[i+1][j]-a)*(q-i));
    const len=Math.hypot(dx,dz);
    return [u-dz*z/len,h+y,v+dx*z/len];
  }
  function layer(project,make){
    const kit=architecture(T,{floors:0},live);
    const {face,box,line,points}=kit;
    const series=(a,b,n,fn)=>points(n+1,i=>fn(a+(b-a)*i/n,i));
    // A segmented roof has real edges and soffits. Shared internal faces are omitted.
    function skin(c,point,n,m,t=.14,under=0xd3cbbc,mat='metal'){
      const grid=series(0,1,n,u=>series(0,1,m,v=>point(u,v)));
      const low=p=>[p[0],p[1]-t,p[2]];
      const seal=(a,b)=>face(c,[a,b,low(b),low(a)],mat);
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        const a=grid[i][j],b=grid[i][j+1],d=grid[i+1][j],e=grid[i+1][j+1];
        face(c,[a,b,e],mat);face(c,[a,e,d],mat);
        face(under,[low(a),low(e),low(b)]);face(under,[low(a),low(d),low(e)]);
        if(!i)seal(b,a);if(i===n-1)seal(d,e);
        if(!j)seal(a,d);if(j===m-1)seal(e,b);
      }
    }
    function rim(c,x,y,z,r,thick,depth,inner=0x384b52){
      const pts=series(0,2*Math.PI,36,a=>[x+r*Math.sin(a),y+r*Math.cos(a),z]);
      line(c,pts,thick,depth);
      if(inner)face(inner,pts.slice(0,-1).reverse(),'glass',.38);
    }
    function arch(c,x,y,z,rx,ry,w,d){
      line(c,series(0,Math.PI,16,a=>[x-rx*Math.cos(a),y+ry*Math.sin(a),z]),w,d);
    }
    function sign(x,y,z,w,h,dir=1){
      if(live&&!live.platform)live.box(z,x,.09,w,y-h/2,y+h/2);
      box(0x152e37,x,y,z,w,h,.09,'metal');
      s.lines.forEach(({color},i)=>box(color,x-w/2+w*(i+.5)/s.lines.length,y-h*.44,z+.049*dir,w/s.lines.length,.09*h,.012,'light',.8));
      const p=project([x,y+.04*h,z+.058*dir]),q=project([x,y+.04*h,z+dir]);
      signs.push({owner:live?.owner,p,angle:Math.atan2(q[0]-p[0],q[2]-p[2]),w,h:h*.83});
    }
    make({...kit,skin,series,rim,arch,sign,luwan:entry.luwan},s);
    if(project===street){
      live?.use('map');
      const old=s.id==='old',cape=s.id==='cape';
      const x=old||cape?5.5:4.79,y=old||cape?1.668:1.57,z=old?1.81:2.012;
      const w=old?1.81:1.9,h=.8*w;
      box(0x193439,x,y,(z+1.54)/2,w+.14,h+.14,z-1.54,'metal');
      box(old||s.id==='bay'?0xb7955f:0x97a399,x,y,z+.01,w+.075,h+.075,.026,'metal');
      box(0x172e31,x,y,z+.027,w+.036,h+.036,.019,'metal');
      box(0xffedd1,x,y+h/2+.058,z+.039,w+.09,.018,.076,'light',.75);
      live?.box((z+1.54)/2,x,z-1.54,w+.14,y-h/2-.07,y+h/2+.07);
      diagram={owner:live?.owner,p:project([x,y,z+.04]),angle:Math.atan2(f.x,f.z),w,h};
    }
    for(const data of Object.values(kit.batches)){
      const {p,n,i}=data;
      for(let a=0;a<p.length;a+=3){
        const q=project([p[a],p[a+1],p[a+2]]);
        p[a]=q[0];p[a+1]=q[1];p[a+2]=q[2];
      }
      // Recompute normals after bending. Street frames can be mirrored.
      for(let a=0;a<i.length;a+=3){
        if(project===street&&k===1)[i[a+1],i[a+2]]=[i[a+2],i[a+1]];
        const j=i[a]*3,u=i[a+1]*3,v=i[a+2]*3;
        const A=p[u]-p[j],B=p[u+1]-p[j+1],C=p[u+2]-p[j+2];
        const D=p[v]-p[j],E=p[v+1]-p[j+1],F=p[v+2]-p[j+2];
        const X=B*F-C*E,Y=C*D-A*F,Z=A*E-B*D,L=Math.hypot(X,Y,Z)||1;
        for(const t of [j,u,v]){n[t]=X/L;n[t+1]=Y/L;n[t+2]=Z/L}
      }
    }
    layers.push(kit.batches);
  }
  // In game, the platform and the street entrance have different damage owners.
  // Emit only the requested layer. Keep its vertex ranges intact for breakage.
  if(live){
    if(live.platform)layer(track,platform);else layer(street,entry);
    return {batches:layers[0],signs,diagram};
  }
  if(s.track)layer(track,platform);
  layer(street,entry);
  const batches={};
  for(const part of layers)for(const [key,q] of Object.entries(part)){
    const b=batches[key]??={p:[],n:[],i:[],rgb:[],light:[]};
    const offset=b.p.length/3;
    for(const key of ['p','n','rgb','light'])for(const value of q[key])b[key].push(value);
    for(const index of q.i)b.i.push(index+offset);
  }
  return {batches,signs,diagram};
};
