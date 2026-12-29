// The deed remains the source of location, district, address, tenants and entrance bearing.
// Two 30 m additions start directly below the original service stack.
const SkylinePlan=(()=>{
  const cache=new WeakMap();
  const key=id=>SkylineDraft.parcels[id];
  function register(b,registerFloors){
    b.skyline=key(b.id);b.liveInterior=true;b.landmark=true;
    const start=b.skyline==='exchange'?27:b.skyline==='bay'?22:-1;
    if(start>=0){
      b.floorCount+=10;
      b.height=+(b.height+30).toFixed(3);
    }
    registerFloors(b,'special','skyline');
    let base=0;
    for(const rec of b.floors){
      rec.y=+base.toFixed(3);
      rec.height=start>=0&&rec.level>=start&&rec.level<start+10?3:b.floorHeight;
      base+=rec.height;rec.liftStop=true;
      rec.hours=rec.program==='office'?[480,1200]:[0,1440];
    }
  }
  function contains(loop,x,z){
    let ok=false;
    for(let i=0,j=loop.length-1;i<loop.length;j=i++){
      const a=loop[i],b=loop[j];
      if((a[1]>z)!==(b[1]>z)&&x<a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]))ok=!ok;
    }
    return ok;
  }
  function place(b,landforms,street){
    const x=b.x0+b.w/2,z=b.y0+b.d/2,dir=b.entrance.dir;
    const nx=(dir==='E')-(dir==='W'),nz=(dir==='S')-(dir==='N');
    const door=nx?b.entrance.y+.5-z:b.entrance.x+.5-x;
    const site={street,key:b.skyline,id:b.id,name:b.name,x,z,dir,door,w:b.w,d:b.d,floors:b.floorCount,levels:b.floors,
      roof:b.height,step:b.floorHeight,coast:b.skyline==='marine'?landforms.find(t=>t.id==='sail').points.filter((_,i)=>i%5===0):undefined};
    const frames=b.floors.map(()=>[]);
    const kit=SkylineDraft.model(null,site,{solid(u,v,w,d,y,h,round=false){
      if(y+h<.12||Math.min(w,d)<.035)return;
      for(const [level,rec] of b.floors.entries()){
        if(y>rec.y+2.5||y+h<rec.y+.125)continue;
        frames[level].push({type:'frame',x:x+u,z:z+v,w,d,low:Math.max(0,y-rec.y),
          h:Math.min(rec.height,y+h-rec.y),yaw:0,round});
      }
    }});
    SkylineDraft.facades[site.key](kit,site);
    SkylineDraft.street(kit,site,SkylineDraft.layout);
    const data={site,plans:kit.plans,layouts:[],panels:[],frames};
    cache.set(b,data);
    const ground=layout(b,0),entry=ground.entry[0];
    b.footprint=ground.parts[0].loop.map(([u,v])=>({x:x+u,z:z+v}));
    b.skyEntry={cx:x+entry.x,cz:z+entry.z,nx,nz};
    b.groundCells=[];
    const m=ground.cores[0];
    function shaft(u,w,d){
      const horizontal=Math.abs(m.c)>.5;
      const width=horizontal?w:d,depth=horizontal?d:w;
      return [b.w/2+m.x+u*m.c-width/2,b.d/2+m.z+u*m.s-depth/2,width,depth];
    }
    b.shafts={elevator:shaft(-1.52,1.92,2.12),stairs:shaft(.96,3.04,2.12)};
  }
  function layout(b,level){
    const data=cache.get(b);
    return data.layouts[level]??=SkylineDraft.layout(data.site,level,data.plans[level]);
  }
  // Split the wall at the actual pedestrian gates, bridge connections and private balcony doors.
  // Each interval uses edge parameters so the top follows a rotated or inclined next floor.
  function openings(p,part){
    const spans=[];
    for(let j=0;j<part.loop.length;j++){
      const [x,z]=part.loop[j],[a,c]=part.loop[(j+1)%part.loop.length];
      const dx=a-x,dz=c-z,length=Math.hypot(dx,dz);
      let intervals=[[0,1]];
      function cut(u,v,half){
        if(Math.abs((u-x)*dz-(v-z)*dx)>.014*length)return;
        const t=((u-x)*dx+(v-z)*dz)/(length*length);
        if(t<0||t>1)return;
        const l=t-half/length,r=t+half/length;
        intervals=intervals.flatMap(([i,k])=>[[i,Math.min(l,k)],[Math.max(i,r),k]]).filter(([i,k])=>k-i>1e-6);
      }
      if(part.open.includes(j))cut((x+a)/2,(z+c)/2,part.name==='bridge'?length:5.5);
      for(const door of p.entry)cut(door.x,door.z,1.5);
      for(const door of p.portals)if(door.j===j)cut(door.x,door.z,door.w/2);
      if(Math.abs(dz)<.01)for(const m of p.items)if(m.balcony&&Math.abs(z-m.z+m.c*m.d/2)<1.12){
        const centre=m.x+m.c*(m.w/2-.765);
        cut(Math.max(Math.min(x,a)+.53,Math.min(Math.max(x,a)-.53,centre)),z,.521);
      }
      if(intervals.length!==1||intervals[0][0]||intervals[0][1]!==1)spans.push({edge:j,intervals});
    }
    return spans;
  }
  function panels(b,level){
    const data=cache.get(b);
    if(data.panels[level])return data.panels[level];
    const p=layout(b,level),out=[],{x:X,z:Z}=data.site;
    for(const part of p.parts){
      const spans=openings(p,part);
      for(let j=0;j<part.loop.length;j++){
        const [a,c]=part.loop[j],[u,v]=part.loop[(j+1)%part.loop.length];
        const dx=u-a,dz=v-c,len=Math.hypot(dx,dz);
        if(len<.0001)continue;
        const nx=dz/len,nz=-dx/len;
        const [ax,az]=part.head[j],[bx,bz]=part.head[(j+1)%part.head.length];
        const {y:base,height}=b.floors[level];
        for(const [l,r] of spans.find(t=>t.edge===j)?.intervals||[[0,1]]){
          const count=Math.ceil(len*(r-l)/.96);
          for(let i=0;i<count;i++){
            const t=l+(i+.5)*(r-l)/count,cx=X+a+dx*t,cz=Z+c+dz*t;
            // 保留原损伤格号。实际开口和碎边沿墙段切线，随上沿旋转、收分。
            const x=Math.floor(cx-(Math.abs(dx)<=Math.abs(dz)?.32*Math.sign(dz):0));
            const z=Math.floor(cz+(Math.abs(dx)>Math.abs(dz)?.32*Math.sign(dx):0));
            const half=len*(r-l)/count/2;
            out.push({id:b.id,lv:level,x,z,nx,nz,cx,cz,base,half,dx:dx/len,dz:dz/len,
              leanX:(X+ax+(bx-ax)*t-cx)/height,leanZ:(Z+az+(bz-az)*t-cz)/height,
              glassTop:height-.24,w:half*2+.004,yaw:-Math.atan2(dz,dx)});
          }
        }
      }
    }
    return data.panels[level]=out;
  }
  function nearest(b,level,x,z){
    let best,d=Infinity;
    for(const o of panels(b,level)){
      const t=(x-o.cx)**2+(z-o.cz)**2;
      if(t<d){d=t;best=o;}
    }
    return {...best};
  }
  function breach(b,level,x,z){
    // 同一碰撞格可能有多个短弧段。命中整格时每段都要切开。
    const all=panels(b,level);
    const q=all.find(t=>t.x===x&&t.z===z)||nearest(b,level,x+.5,z+.5);
    return {...q,facets:all.filter(t=>t.x===q.x&&t.z===q.z)};
  }
  function footprint(b,x,z){
    const {site,plans}=cache.get(b);
    return contains(plans[0].parts[0].loop,x-site.x,z-site.z);
  }
  // Retain the exact desk and seat heights while raising threshold inlays above the pavement.
  function finishY(p,y){
    return y+p.surfaceY*Math.min(1,Math.max(0,(.116-y)/.076));
  }
  // Sample the completed parcel registry, including infill assigned after the centre itself.
  function chart(buildings,roads){
    for(const b of buildings){
      if(!b.skyline)continue;
      const site=cache.get(b)?.site;
      if(!site)continue;
      site.neighbours=[];
      for(const n of buildings){
        const dx=n.x0+n.w/2-site.x,dz=n.y0+n.d/2-site.z;
        if(Math.abs(dx)+n.w/2<=141&&Math.abs(dz)+n.d/2<=141)
          site.neighbours.push([dx,dz,n.w,n.d,n.height,n===b?2:n.skyline?1:0]);
      }
    }
    const port=buildings.find(b=>b.skyline==='marine');
    const site=cache.get(port)?.site;
    if(!site)return;
    const coast=site.coast,xs=coast.map(p=>p[0]),zs=coast.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    const inside=(x,z)=>x>=x0&&x<=x1&&z>=z0&&z<=z1&&contains(coast,x,z);
    const plots=[],streets=[];
    for(const b of buildings){
      const x=b.x0+b.w/2,z=b.y0+b.d/2;
      if(inside(x,z))plots.push([x,z,b.w,b.d,b.height,b===port]);
    }
    for(const road of roads){
      let prev=null;
      for(const {x,z} of road.points){
        if(!inside(x,z)){prev=null;continue;}
        if(prev){
          if(Math.hypot(x-prev[0],z-prev[1])<4)continue;
          streets.push([...prev,x,z,road.width||4]);
        }
        prev=[x,z];
      }
    }
    site.chart={plots,streets};
  }
  return {register,key,place,contains,chart,finishY,openings,panels,nearest,breach,layout,footprint,get:b=>cache.get(b)};
})();
if(typeof module!=='undefined')module.exports=SkylinePlan;
