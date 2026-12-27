// 从同一条圆角轮廓取样，等高线檐带、灯槽和木色底板在转角连续。离线模型共用这些构件。
const PlanningArchitecture=(()=>{
  const chalk=0xfff6df,edge=0xd2d5cb,ink=0x153643,oak=0xbe7942,bronze=0xde9c58;
  const light=0xffda8e;
  function contours(b,{box,face,sign},coarse=false){
    const w=b.w/2,d=b.d/2,door=b.entrance.x+.5-b.x0-w;
    // In plan each arc is tangent to both straights. Heights are functions of position,
    // so the last section and first section share a cross-section as well.
    const path=[],r=1.19,arc=coarse?4:12,step=coarse?8:32;
    for(let i=0;i<4;i++){
      const ax=i===0||i===3?1:-1,az=i<2?1:-1;
      const x=ax*(w-r),z=az*(d-r);
      for(let j=0;j<arc;j++){
        const a=(i+j/arc)*Math.PI/2,nx=Math.cos(a),nz=Math.sin(a);
        path.push([x+r*nx,z+r*nz,nx,nz]);
      }
      const nx=[0,-1,0,1][i],nz=[1,0,-1,0][i];
      for(let j=0;j<step;j++)path.push([x*(1-Math.abs(nz)*2*j/step)+r*nx,z*(1-Math.abs(nx)*2*j/step)+r*nz,nx,nz]);
    }
    for(let i=1;i<=b.floorCount;i++){
      const top=i===b.floorCount,y=i*b.floorHeight;
      const rings=path.map(([x,z,nx,nz])=>{
        const u=x/w,v=z/d;
        const sweep=.5+.5*Math.sin(u*2.49+v*1.17+i*1.37);
        const lobe=.5+.5*Math.cos(v*2.24-u*1.61+i*1.08);
        const brow=i===1&&nz>0?Math.exp(-(((x-door)/3.65)**2))*nz:0;
        const out=.57+.29*sweep+.46*brow;
        const low=y-.32-(i===1?.13:.64)*sweep-.084*brow;
        const high=y+(top?.57:.24)+(top?.55:.88)*lobe;
        const pt=(a,h)=>[x+nx*a,h,z+nz*a];
        // Fold back over the slab. The inner edge of the top band also forms a parapet.
        const back=-.47;
        return [pt(back,low),pt(out-.088,low),pt(out,low+.092),pt(out,high-.072),pt(out-.064,high),pt(back,high),
          pt(out-.056,low+.026),pt(out-.004,low+.079),pt(out+.006,high-.165),pt(out+.006,high-.122),
          pt(out+.004,low+.163),pt(out+.004,low+.193)];
      });
      for(let n=0;n<rings.length;n++){
        const a=rings[n],c=rings[(n+1)%rings.length];
        const strip=(color,j,k)=>face(color,a[j],a[k],c[k],c[j]);
        strip(oak,0,1);
        strip(bronze,1,2);
        strip(chalk,2,3);
        strip(edge,3,4);
        strip(chalk,4,5);
        if(top)strip(edge,5,0);
        if(!coarse){
          strip(light,6,7);
          strip(top?bronze:edge,8,9);
          strip(0xe4dcc7,10,11);
        }
      }
    }
    if(coarse)return;
    // The two scales of lettering serve the sidewalk below the elevated road and the deck above.
    const plaque=(x,y,z,width,h)=>{
      box(ink,x,y,z,width,.98*h,.18);
      box(bronze,x,y-.49*h,z+.024,width,.044,.18);
      sign(x,y,z+.101,width-.15,h*.84);
    };
    plaque(1.28,8.12,d+.22,7.45,1.12);
    plaque(door,2.605,d+.144,4.46,.462);
    for(const s of [-1,1]){
      box(bronze,door+.984*s,1.19,d+.069,.096,2.38,.138);
      box(light,door+1.047*s,1.976,d+.087,.027,.638,.047);
    }
    // Brushed fins shade the low east / west sun. Gaps in the screen reveal the different levels.
    for(const s of [-1,1])for(let j=0;j<22;j++){
      const z=(d-1.1)*(2*j/21-1),phase=z*.57+s*.81;
      const hi=b.height-.31,lo=3.34+4.28*(.5+.5*Math.cos(phase));
      const depth=.19+.23*(.5+.5*Math.sin(phase));
      box(j%4===0?oak:bronze,s*(w+.12+depth/2),(lo+hi)/2,z,.07,hi-lo,depth,s*1.27);
    }
  }
  function windows(b,put){
    const door=b.entrance.x+.5-b.x0-b.w/2;
    for(let side=0;side<4;side++){
      const len=side%2?b.d:b.w;
      for(let level=0;level<b.floorCount;level++){
        const bays=(left,right)=>{
          const count=Math.ceil((right-left)/1.48),width=(right-left)/count;
          for(let i=0;i<count;i++){
            const u=left+(i+.5)*width;
            put(side,level,u,width-.055,(i+side+level*3)%7);
          }
        };
        const end=len/2-.105;
        if(side===2&&!level){
          bays(-end,door-.988);
          bays(door+.988,end);
        }else bays(-end,end);
      }
    }
  }
  // Standard frame owns floor slabs, cut-outs, doors and demolition. The extra screen is batched
  // with the facade and falls with it. The middle distance uses a lighter copy of the same outline.
  function draw(b,geometry,wall,metal,lamps,detail){
    const {boxC,col3}=geometry;
    const local=p=>[p[0]+b.cx,p[1],p[2]+b.cz];
    const bucket=c=>c===light?lamps:c===chalk||c===edge?wall:metal;
    contours(b.raw,{
      box:(c,x,y,z,w,h,d,a)=>boxC(bucket(c),b.cx+x,y,b.cz+z,w,h,d,c,1,a),
      sign:(x,y,z,w,h)=>{
        (detail.sign.gallery??=[]).push([b.cx+x,y,b.cz+z+.01,w,h]);
        b.signCount++;
      },
      face(c,a,k,r,t){
        const u=k.map((v,i)=>v-a[i]),v=t.map((q,i)=>q-a[i]);
        const x=u[1]*v[2]-u[2]*v[1],y=u[2]*v[0]-u[0]*v[2],z=u[0]*v[1]-u[1]*v[0],l=Math.hypot(x,y,z)||1;
        bucket(c).quad(...local(a),...local(k),...local(r),...local(t),0,0,1,1,...col3(c),x/l,y/l,z/l);
      }
    },!detail);
    if(!detail)return;
    // 与每层南窗内侧的灯槽同高。隔窗展示没有挂载活动楼层的灯组，
    // 沿用沿街灯带的昼夜、进馆、毁坏和距离管理，光照只落到本层。
    const bars=lamps.diffusers??=[];
    for(let i=0;i<b.raw.floorCount;i++)bars.push([b.cx,2.719+i*b.raw.floorHeight,
      b.cz+b.raw.d/2-.216,b.raw.w-1.2,0,1.08,null,null,2.89]);
    bars.push([b.raw.entrance.x+.5,2.62,b.cz+b.raw.d/2+.74,5.64,0,1.35,null,null,2.88]);
    const design=PlanningFit.recipe({box(c,x,y,z,w,h,d,yaw){
      const glass=c===0x72b3ba||c===0x27627a;
      boxC(glass?(c===0x72b3ba?detail.glass.ground:detail.glass):bucket(c),b.cx+x,y,b.cz+z,w,h,d,c,1,yaw);
    }});
    for(const x of [-1,1])for(const z of [-1,1])
      boxC(metal,b.cx+x*(b.raw.w/2-.086),b.raw.height/2,b.cz+z*(b.raw.d/2-.086),.231,b.raw.height,.231,0x183944,1,0);
    wall.opening(b.entranceEdge,b.front.left,1.19,1.84,2.38);
    windows(b.raw,(side,i,u,w,j)=>{
      const e=b.edges[side],along=e.len/2+u*(side<2?1:-1);
      const base=i*b.raw.floorHeight;
      wall.opening(e,along,base+1.566,w+.01,2.992);
      design.windowBay(b.raw.w/2,b.raw.d/2,side,i,u,w,j,base);
    });
  }
  return {contours,windows,draw,light};
})();
if(typeof module!=='undefined')module.exports=PlanningArchitecture;
