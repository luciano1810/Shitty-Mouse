// A static sky-visibility estimate for each address. Only indirect colour is
// baked. Direct sunlight, glass, lamp state and damage remain live.
const StreetExposure=(()=>{
  const sites=new WeakMap(),finished=new WeakSet();
  // Reflectance loss at recessed edges, and the cool component of open shade.
  // Densely sheltered streets have deeper returns than the white coastal ones.
  const finishes={
    oldtown:[.19,.042], 'residential-west':[.17,.048], 'residential-mid':[.16,.054],
    commercial:[.22,.039], downtown:[.14,.068], 'civic-park':[.13,.053],
    industrial:[.20,.035],waterfront:[.17,.068], 'sail-north':[.14,.068],
    'sail-city':[.12,.074],'sail-quay':[.16,.072],'cape-village':[.18,.046],
    'cape-park':[.13,.059],'cape-strand':[.13,.074]
  };
  const directions=[[0,-1],[1,0],[0,1],[-1,0]];
  const samples=[.42,1.45,2.6,4,6,8.5,11.5,15,19,24,30,38,48,61];
  function survey(city,b){
    if(sites.has(b))return sites.get(b);
    const [returnLoss,cool]=finishes[b.district]||[.15,.05];
    const height=Math.max(3,b.height),cx=b.x0+b.w*.5,cz=b.y0+b.d*.5;
    const sides=directions.map(([nx,nz])=>{
      // At both ends and the centre of the wall, integrate three slices of
      // the visible sky. Store the highest obstruction, not the nearest lot.
      const row=new Float32Array(9);
      for(let i=0;i<3;i++){
        const ox=cx+nx*b.w*.5+(nx?0:(i-1)*b.w*.42);
        const oz=cz+nz*b.d*.5+(nz?0:(i-1)*b.d*.42);
        for(const slope of [-.68,0,.68]){
          let lo=0,mid=0,hi=0;
          for(const d of samples){
            const other=city.buildingAt(ox+(nx+nz*slope)*d,oz+(nz+nx*slope)*d);
            if(!other||other===b)continue;
            const h=other.height,run=1.2+d*(slope?1.21:1);
            lo=Math.max(lo,(h-.6)/run);
            mid=Math.max(mid,(h-height*.5)/run);
            hi=Math.max(hi,(h-height)/run);
          }
          const weight=slope?.265:.47;
          row[i]+=weight*lo/Math.sqrt(1+lo*lo);
          row[3+i]+=weight*mid/Math.sqrt(1+mid*mid);
          row[6+i]+=weight*hi/Math.sqrt(1+hi*hi);
        }
      }
      return row;
    });
    const mean=sides.reduce((s,q)=>s+q[1]+q[4],0)/8;
    const site={sides,height,cx,cz,w:b.w,d:b.d,returnLoss,cool,mean};
    sites.set(b,site);
    return site;
  }
  function shade(site,x,y,z,nx,nz){
    const cross=Math.abs(nx)>Math.abs(nz);
    const row=site.sides[cross?(nx>0?1:3):(nz>0?2:0)];
    const u=Math.min(2,Math.max(0,1+(cross?(z-site.cz)/site.d:(x-site.cx)/site.w)/.84*2));
    const v=Math.min(2,Math.max(0,2*y/site.height));
    const a=u>=1?1:0,c=v>=1?1:0,i=a+3*c,k=u-a,t=v-c;
    const blocked=(row[i]*(1-k)+row[i+1]*k)*(1-t)+(row[i+3]*(1-k)+row[i+4]*k)*t;
    return .31*blocked+site.returnLoss*Math.max(0,1-y/3.4);
  }
  function tint(site,loss,c){
    c.r*=1-loss;c.g*=1-loss*.86;c.b*=1-loss*(.8-3*site.cool);
    return c;
  }
  function bucket(site,p,n,rgb,strength=1){
    for(let i=0;i<p.length;i+=3){
      const y=p[i+1],ny=n[i+1];
      if(y<-.25||ny>.65)continue;
      const loss=strength*(ny<-.65?site.returnLoss:shade(site,p[i],y,p[i+2],n[i],n[i+2]));
      rgb[i]*=1-loss;rgb[i+1]*=1-loss*.86;rgb[i+2]*=1-loss*(.8-3*site.cool);
    }
  }
  function landmark(city,b,root){
    const site=survey(city,b);
    if(!root?.isObject3D)return root;
    // Each baked mesh is unique to the site. Do not recolour shared furniture,
    // windows, movable parts, signs or the interiors loaded on demand.
    root.updateMatrixWorld(true);
    root.traverse(o=>{
      const g=o.geometry;
      if(!o.isMesh||!o.userData.buildingShell||o.isInstancedMesh||!o._kitBaked||
         !g?.attributes.color||!g.attributes.normal||finished.has(g)||o.material.transparent||
         o.material.tideSurface?.kind!=='stone')return;
      const p=g.attributes.position.array,n=g.attributes.normal.array,rgb=g.attributes.color;
      if(rgb.itemSize!==3)return;
      const e=o.matrixWorld.elements;
      for(let i=0;i<p.length;i+=3){
        const y=e[1]*p[i]+e[5]*p[i+1]+e[9]*p[i+2]+e[13];
        if(y<0||Math.abs(n[i+1])>.65)continue;
        const x=e[0]*p[i]+e[4]*p[i+1]+e[8]*p[i+2]+e[12];
        const z=e[2]*p[i]+e[6]*p[i+1]+e[10]*p[i+2]+e[14];
        const loss=.72*shade(site,x,y,z,e[0]*n[i]+e[8]*n[i+2],e[2]*n[i]+e[10]*n[i+2]);
        rgb.array[i]*=1-loss;rgb.array[i+1]*=1-loss*.86;rgb.array[i+2]*=1-loss*.64;
      }
      finished.add(g);
    });
    return root;
  }
  // A small camera neighbourhood for off-screen reflections. Refresh on a
  // four-metre grid, never traverse scene nodes or render a second camera.
  let lastCity,cellX,cellZ,stamp,near=[];
  function reflectors(city,x,z,time){
    if(!city?.allBuildings)return [];
    const i=Math.floor(x/4),j=Math.floor(z/4);
    if(lastCity!==city||i!==cellX||j!==cellZ){
      lastCity=city;cellX=i;cellZ=j;
      const cx=4*i+2,cz=4*j+2;
      near=[];
      for(const b of city.allBuildings){
        if(!(b.height>=2&&b.w>0&&b.d>0))continue;
        const dx=Math.max(b.x0-cx,cx-b.x0-b.w,0);
        const dz=Math.max(b.y0-cz,cz-b.y0-b.d,0);
        const r2=dx*dx+dz*dz;
        if(r2<48*48)near.push({b,r2});
      }
      near.sort((a,b)=>a.r2-b.r2);
      stamp=null;
    }
    // Recheck damage even when the player stands still.
    if(stamp===null||Math.abs(stamp-time)>.35){
      stamp=time;
      blocks=[];
      for(const {b} of near){
        if(BuildingDamage.ruined(b.id))continue;
        const floors=Math.max(1,Math.round(b.height/(b.skyline?3.8:3.2)));
        blocks.push([b.x0,b.y0,b.x0+b.w,b.y0+b.d,b.height,b.height/floors,b.skyline?1.65:2.45,b.skyline?1:0]);
        if(blocks.length===10)break;
      }
    }
    return blocks;
  }
  let blocks=[];
  return {survey,shade,tint,bucket,landmark,reflectors};
})();
