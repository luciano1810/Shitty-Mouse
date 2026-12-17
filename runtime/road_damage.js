// Two aperture vectors per site. Geometry, feet and traffic share the same footprint.
const RoadDamage=(()=>{
  const sites=[],falling=[],holes=new Float32Array(256);
  const stone=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  stone.tideSurface={kind:'asphalt'};
  const slab=new THREE.BoxGeometry(1,1,1);
  const concrete=new THREE.MeshLambertMaterial({color:0x63696f});
  const asphaltTop=new THREE.MeshLambertMaterial({color:0x393d44});
  const rebarSteel=new THREE.MeshLambertMaterial({color:0x2d333a});
  function sync(){
    holes.fill(0);
    let i=0;
    for(const s of sites){
      holes.set([s.x,s.y,s.z,s.r,s.dx,s.dz,s.bridge?s.half:s.front,s.bridge?1:0],i);
      i+=8;
    }
  }
  // Use a world-space lattice so adjacent blasts excavate the same surface.
  // Each cell is drawn once, including where two shock fronts meet.
  const pitch=.115,patches=[],cellKey=(i,j)=>i+65536*j;
  const clamp01=x=>Math.min(1,Math.max(0,x));
  function smooth(x){
    x=clamp01(x);return x*x*(3-2*x);
  }
  function noise(i,j){
    const f=Math.sin(i*34.57+j*17.71)*43758.5453;
    return f-Math.floor(f);
  }
  // Same fractured outline as the road and ocean cutout in surface.txt.
  function distance(s,x,z){
    const u=(x-s.x)/s.r,v=(z-s.z)/s.r;
    return Math.hypot(u,v)+.093*Math.sin(6*u+3*v+s.dx)+.066*Math.sin(11*v-5*u+s.dz)
      +.035*Math.sin(22*u+19*v+s.dx);
  }
  function profile(s,d){
    // A shallow, uneven bed of fines, then the steeper exposed road base.
    const q=d/s.front;
    return s.y-s.depth*s.sink*(1-.18*smooth((q-.26)/.48)-.82*smooth((q-.56)/.43));
  }
  function height(x,z,y){
    if(y==null)return y;
    let h=y;
    for(const s of sites){
      if(s.bridge||Math.abs(y-s.y)>.4||Math.abs(x-s.x)>1.2*s.r||Math.abs(z-s.z)>1.2*s.r)continue;
      const d=distance(s,x,z);
      if(d<s.front)h=Math.min(h,profile(s,d));
    }
    return h;
  }
  function connect(s,t){
    return Math.abs(s.y-t.y)<.4&&Math.hypot(s.x-t.x,s.z-t.z)<1.55*(s.r+t.r)+pitch*3;
  }
  function excavate(group){
    const cells=new Set(),vertices=new Map(),pos=[],colors=[],idx=[],points=[];
    const origin=group[0];
    function point(x,z,lift,tone,red,blue,flight=0){
      const i=points.length;
      pos.push(x-origin.x,0,z-origin.z);
      colors.push(tone*red,tone,tone*blue);
      const fields=[];
      for(const s of group){
        if(Math.abs(x-s.x)>1.45*s.r||Math.abs(z-s.z)>1.45*s.r)continue;
        const d=distance(s,x,z);
        if(d<1.23)fields.push({s,d});
      }
      points.push({fields,lift,flight});
      return i;
    }
    function vertex(i,j){
      const k=cellKey(i,j);
      if(vertices.has(k))return vertices.get(k);
      const x=(i+.44*(noise(i,j)-.5))*pitch,z=(j+.44*(noise(j,i+45)-.5))*pitch;
      let d=1.2;
      for(const s of group)if(Math.abs(x-s.x)<1.4*s.r&&Math.abs(z-s.z)<1.4*s.r)
        d=Math.min(d,distance(s,x,z));
      const grain=noise(i+73,j),edge=smooth((d-.62)/.3);
      const lift=(grain-.5)*(.055+.068*edge)+.018*Math.sin(x*6+z*8);
      const tone=(.018+.053*grain*grain+.017*edge)*(.73+.27*Math.sin(x*9-z*4));
      const n=point(x,z,lift,tone,1.18-edge*.22,.78+edge*.32);
      vertices.set(k,n);return n;
    }
    for(const s of group){
      const r=s.r*1.21+pitch;
      for(let i=Math.floor((s.x-r)/pitch);i<(s.x+r)/pitch;i++)
        for(let j=Math.floor((s.z-r)/pitch);j<(s.z+r)/pitch;j++){
          const k=cellKey(i,j);
          if(cells.has(k)||Math.hypot((i+.5)*pitch-s.x,(j+.5)*pitch-s.z)>r)continue;
          cells.add(k);
          const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i,j+1),d=vertex(i+1,j+1);
          if(noise(i+12,j)>.5)idx.push(a,c,b,b,c,d);
          else idx.push(a,c,d,d,b,a);
        }
      // Torn asphalt plates and smaller loose clasts. Vary thickness and
      // orientation independently of the underlying triangulation.
      for(let i=0;i<86;i++){
        const rand=k=>noise(i+s.dx,k+s.dz),a=i*2.399+s.dx;
        const u=Math.cos(a),v=Math.sin(a),rim=i<35;
        let r=s.r*(.16+rand(1)*.98);
        if(rim){
          r=s.r;
          for(let j=0;j<4;j++)r+=s.r*(.94-distance(s,s.x+u*r,s.z+v*r))*.62;
        }
        const x=s.x+u*r,z=s.z+v*r,w=rim?.12+.22*rand(2):.035+.12*rand(2);
        const h=w*(.28+rand(3)*.37),tone=.018+.086*rand(4),n=points.length;
        const flight=rim?0:rand(5)*.44;
        for(let j=0;j<5;j++){
          const angle=a+j*2*Math.PI/5,l=w*(.5+rand(j+7)*.56);
          const dx=Math.sin(angle)*l,dz=Math.cos(angle)*l;
          point(x+dx,z+dz,h*(.65+rand(18+j)*.7),tone,.96,1.07,flight);
          point(x+dx*.89,z+dz*.89,-.048,tone*.35,1.12,.93,flight);
          const b=n+j*2,c=n+(j+1)%5*2;
          idx.push(b,b+1,c,c,b+1,c+1);
        }
        idx.push(n,n+2,n+4,n,n+4,n+6,n,n+6,n+8);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setIndex(idx);
    const mesh=new THREE.Mesh(g,stone);
    mesh.position.set(origin.x,origin.y,origin.z);mesh.receiveShadow=true;
    mesh.name='破碎路基';R3.scene.add(mesh);
    const patch={group,points,mesh};
    patches.push(patch);deform(patch);
  }
  function deform(patch){
    const g=patch.mesh.geometry,pos=g.attributes.position;
    for(let i=0;i<patch.points.length;i++){
      const {fields,lift,flight}=patch.points[i];
      let y=Infinity,rise=0,hop=0;
      for(const {s,d} of fields){
        const exposure=smooth((s.front-d+.18)/.22);
        if(exposure<=0)continue;
        y=Math.min(y,profile(s,d));
        rise=Math.max(rise,exposure);
        hop=Math.max(hop,exposure*flight*4*s.sink*(1-s.sink));
      }
      // Hide the unbroken perimeter under the original paving.
      pos.setY(i,rise?y-patch.mesh.position.y+lift*rise+hop-.16*(1-rise):-.18);
    }
    pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
    if(patch.group.every(s=>s.age>=.52))patch.points=null;
  }
  function discard(patch){
    patch.mesh.removeFromParent();patch.mesh.geometry.dispose();
    patches.splice(patches.indexOf(patch),1);
  }
  function rebuild(s){
    const group=[s];
    for(const patch of [...patches])if(patch.group.some(t=>connect(s,t))){
      group.push(...patch.group);discard(patch);
    }
    excavate(group);
  }
  function inside(s,x,z){
    const u=x-s.x,v=z-s.z;
    return Math.abs(u*s.dx+v*s.dz)<s.r&&Math.abs(v*s.dx-u*s.dz)<s.half;
  }
  function gap(x,z,y){
    for(const s of sites)if(s.bridge&&Math.abs(y-s.y)<1.9){
      if(inside(s,x,z))return s;
    }
    return null;
  }
  function isProtectedApron(h,x,z){
    if(h?.id!=='fy-dep'||typeof TIDE_SITE==='undefined')return false;
    const t=TIDE_SITE.terminal;
    return Math.abs(x-t.origin[0])<t.d+12&&Math.abs(z-t.origin[1])<t.d+12;
  }
  function clearStubs(s){
    if(!s?.stubs)return;
    for(const m of s.stubs)m.removeFromParent();
    s.stubs.length=0;
  }
  // Ragged concrete box-girder cross-sections and twisted protruding rebar
  // positioned just outside the shader aperture so the cut span looks thick and structural.
  function addBridgeStubs(s){
    if(!R3?.scene)return;
    const yaw=-Math.atan2(s.dz,s.dx),width=Math.max(2.4,(s.half-.35)*2);
    for(const end of [-1,1]){
      const group=new THREE.Group();
      group.name='viaduct:stub';
      const u=end*(s.r+.08);
      group.position.set(s.x+u*s.dx,s.y,s.z+u*s.dz);
      group.rotation.y=yaw;
      const cap=new THREE.Mesh(slab,concrete);
      cap.scale.set(.34,.68,width*.96);
      cap.position.set(end*.09,-.36,0);
      group.add(cap);
      const lip=new THREE.Mesh(slab,asphaltTop);
      lip.scale.set(.26,.09,width*.94);
      lip.position.set(end*.04,-.03,0);
      group.add(lip);
      const ribs=Math.max(3,Math.min(7,Math.round(width/1.55)));
      for(let k=0;k<ribs;k++){
        const zOff=((k+.5)/ribs-.5)*width*.88;
        const jag=.24+.32*noise(s.x+k*5,s.z+end*9);
        const tooth=new THREE.Mesh(slab,concrete);
        tooth.scale.set(jag,.48+.18*noise(k,end),.38+.24*noise(end,k));
        tooth.position.set(-end*jag*.42,-.33,zOff);
        tooth.rotation.z=-end*(.08+.16*noise(k+3,s.x));
        group.add(tooth);
        const bar=new THREE.Mesh(slab,rebarSteel);
        const barLen=.58+.62*noise(k*11,s.z+end);
        bar.scale.set(barLen,.038,.038);
        bar.position.set(-end*(barLen*.48+.05),-.18-.28*noise(k+7,end),zOff+.09*(k%2?1:-1));
        bar.rotation.z=-end*(.18+.36*noise(k+19,s.z));
        bar.rotation.y=(noise(k+23,end)-.5)*.38;
        group.add(bar);
      }
      R3.scene.add(group);
      s.stubs.push(group);
    }
  }
  function pushSite(s){
    sites.push(s);
    if(sites.length>32){
      const removed=sites.shift();
      clearStubs(removed);
      const patch=patches.find(p=>p.group.includes(removed));
      if(patch){
        discard(patch);
        const remaining=patch.group.filter(q=>q!==removed);
        if(remaining.length)excavate(remaining);
      }
    }
  }
  function severDeck({x,y,z,dx,dz,half,r,fromRat=false,highway=null,seaBridge=null,upperSea=false,bridgeAlong=0}){
    if(!R3?.scene||gap(x,z,y))return null;
    const mag=Math.hypot(dx,dz)||1;
    dx/=mag;dz/=mag;
    const s={x,y,z,dx,dz,half,r,bridge:true,elevated:!!highway,highwayId:highway?.id||null,
      born:typeof G!=='undefined'?G.t:0,stubs:[]};
    if(typeof CITYIMPACT!=='undefined'){
      CITYIMPACT.guard(x,y,z,r+.9,fromRat,true);
      for(const side of [-1,1]){
        const edgeOff=side*Math.max(.8,half-.55);
        CITYIMPACT.guard(x-dz*edgeOff,y,z+dx*edgeOff,r+1.05,fromRat,true);
      }
    }
    addBridgeStubs(s);
    const yaw=-Math.atan2(dz,dx),cause=typeof Evidence!=='undefined'?Evidence.active:null;
    for(let i=0;i<9;i++){
      const col=i%3,row=Math.floor(i/3);
      const beam=row===1;
      const mat=beam?rebarSteel:row===0?asphaltTop:concrete;
      const m=new THREE.Mesh(slab,mat);
      const u=(col-1)*s.r*.62,v=(row-1)*s.half*.56;
      const sx=s.r*(beam?.72:.58+.08*(i%2)),sy=beam?.38:.48,sz=s.half*(beam?.32:.62);
      m.scale.set(sx,sy,sz);
      const wx=s.x+u*dx-v*dz,wz=s.z+u*dz+v*dx,wy=y-(beam?.58:.27);
      m.position.set(wx,wy,wz);
      m.rotation.order='YXZ';m.rotation.y=yaw;
      m.name='viaduct:falling';
      R3.scene.add(m);
      const piece={m,t:-.055*(i%4),vy:-.45-.35*(i%3),
        vx:(u*.24+(noise(i,wx)-.5)*1.4)*dx-(v*.22)*dz,
        vz:(u*.24+(noise(i,wz)-.5)*1.4)*dz+(v*.22)*dx,
        spin:(i%2?1:-1)*(.62+.17*i),pitchSpin:(.42+.11*(i%4))*(col-1||.6),
        thick:sy,fromRat,primary:i===4,spanR:s.r,landed:false,settle:0};
      if(typeof Evidence!=='undefined'&&cause)Evidence.attach(piece,cause);
      falling.push(piece);
    }
    if(typeof rat!=='undefined'&&rat.deck&&inside(s,rat.x/TILE,rat.y/TILE)&&Math.abs(rat.deck.y-y)<1.5){
      rat.deck=null;
      if(!G.fall&&y>.45)G.fall={height:y,speed:0};
    }else if(seaBridge&&!upperSea&&!G.floor&&!G.inBuilding&&!rat.deck&&!(typeof BAYRAIL!=='undefined'&&BAYRAIL.active())&&inside(s,rat.x/TILE,rat.y/TILE)){
      const edge=seaBridge.point(bridgeAlong+Math.sign(seaBridge.along(rat.x/TILE,rat.y/TILE)-bridgeAlong||1)*(s.r+.65),seaBridge.across(rat.x/TILE,rat.y/TILE));
      rat.x=edge.x*TILE;rat.y=edge.z*TILE;
    }
    if(seaBridge&&upperSea&&seaBridge.railLine&&bridgeAlong>=(seaBridge.railMin||0)&&bridgeAlong<=(seaBridge.railMax??seaBridge.length)&&typeof BAYTRACK!=='undefined'){
      const rl=CITY3D.railways?.find(l=>l.id===seaBridge.railLine);
      if(rl)BAYTRACK.collapseSpan?.(rl,seaBridge.railStart+seaBridge.railDir*bridgeAlong,Math.min(7.8,s.r+1.2),{fromRat});
    }
    pushSite(s);
    sync();
    const fxAt={x,y:y+.25,z,base:y,scope:'street'};
    WRECK3.scatter(fxAt,'stone',42,1.58);
    WRECK3.scatter(fxAt,'metal',14,1.35);
    WRECK3.plume(fxAt,'dust',2.3,2.75);
    return s;
  }
  function collapsePier(h,pier){
    const saved=[];
    const grid=typeof MAP!=='undefined'?MAP.ground?.grid:null;
    if(grid)for(const f of pier.feet||[]){
      const gx=Math.floor(f.x),gz=Math.floor(f.z),row=grid[gz];
      if(row?.[gx]==='V'){saved.push([row,gx,'V']);row[gx]='c';}
    }
    const fromRat=!!(typeof Evidence!=='undefined'&&Evidence.active);
    const deck=typeof CITYDECK!=='undefined'?CITYDECK.below(pier.x,pier.z,(pier.y||6)+1.6):null;
    const y=deck?.y??pier.y??6;
    const tx=deck?.tx??Math.cos(pier.angle||0),tz=deck?.tz??Math.sin(pier.angle||0);
    const half=(deck?.w??(pier.span||9)*.5)+.55;
    const footAt={x:pier.x,y:Math.min(2.2,y*.45),z:pier.z,base:0,scope:'street'};
    WRECK3.scatter(footAt,'stone',30,1.62);
    WRECK3.plume(footAt,'dust',2.5,2.4);
    window.TideDynamics?.emit('collapse',{x:pier.x,y:Math.min(5.5,y*.75),z:pier.z,base:0,scope:'street'},20,4.2);
    const s=severDeck({x:pier.x,y,z:pier.z,dx:tx,dz:tz,half,r:6.4,fromRat,highway:h});
    if(s&&typeof CITYDAMAGE!=='undefined'){
      CITYDAMAGE.record('viaductSpan',{x:pier.x,y,z:pier.z,base:y,scope:'street'},true,fromRat);
    }
    if(typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking&&typeof rat!=='undefined'&&Math.hypot(pier.x-rat.x/TILE,pier.z-rat.y/TILE)<64){
      CITY_NEWS.breaking((h?.name||'城市高架')+'桥墩损毁，高架桥面坍塌！',
        '高架道路中断，过往车辆请立即绕行',{topic:'broken',where:h?.name||'城市高架'});
    }
    return ()=>{
      for(const [row,gx,ch] of saved)if(row[gx]==='c')row[gx]=ch;
    };
  }
  function blast(p,r,power){
    if(p.scope!=='street'||r<1.6||power<.65||!window.CR3||!R3.scene)return;
    if(typeof BAYTRACK!=='undefined')BAYTRACK.blastAt?.(p,r,power,!!p.fromRat);
    const {x,z,base}=p,b=CITY3D.bridgeAt(x,z),a=b?.along(x,z);
    if(b&&a>b.start&&a<b.end){
      const upper=Math.abs(base-b.roadY(a))<1.35,y=upper?b.roadY(a):b.height(a);
      if(Math.abs(base-y)>1.45||gap(x,z,y))return;
      const pt=b.point(a);
      severDeck({x:pt.x,y,z:pt.z,dx:b.dx,dz:b.dz,half:b.half+.35,r:Math.min(6.2,2+r*.65),
        fromRat:!!p.fromRat,seaBridge:b,upperSea:upper,bridgeAlong:a});
      return;
    }
    const deck=typeof CITYDECK!=='undefined'&&base>=1.4?CITYDECK.below(x,z,base+1.45):null;
    if(deck&&deck.y>=2.2&&Math.abs(base-deck.y)<1.45&&!isProtectedApron(deck.h,x,z)){
      if(gap(x,z,deck.y))return;
      const cx=x+deck.tz*deck.lateral,cz=z-deck.tx*deck.lateral;
      const s=severDeck({x:cx,y:deck.y,z:cz,dx:deck.tx,dz:deck.tz,half:deck.w+.55,
        r:Math.min(6.4,2.2+r*.68),fromRat:!!p.fromRat,highway:deck.h});
      if(s&&typeof CITYDAMAGE!=='undefined'){
        CITYDAMAGE.record('viaductSpan',{x:cx,y:deck.y,z:cz,base:deck.y,scope:'street'},true,!!p.fromRat);
      }
      return;
    }
    if(!CR3.carriageAt(x,z)&&MAP[0].grid[Math.floor(z)]?.[Math.floor(x)]!=='=')return;
    const y=CR3.rawPaving(x,z)??0;
    if(Math.abs(base-y)>1.1)return;
    const radius=Math.min(3.35,Math.max(1.12,r*(.36+.09*power)));
    const s={x,y,z,dx:noise(x,z)*6.28,dz:noise(z,x)*6.28,r:radius,
      depth:Math.min(.91,radius*.29),age:0,front:.2,sink:.04};
    pushSite(s);
    rebuild(s);
    sync();
    WRECK3.scatter(p,'stone',17,1.5);
    WRECK3.plume(p,'dust',2,1.3);
  }
  function landSlab(f){
    const pos=f.m.position,x=pos.x,z=pos.z;
    const sea=CITY3D.isSea?.(x,z);
    if(sea){
      f.sea=true;
      const at={x,y:0,z,base:-.45,scope:'street'};
      WRECK3.scatter(at,'water',20,1.38);
      WRECK3.plume(at,'water',1.25,1.55);
      return;
    }
    const groundY=window.CR3?.rawPaving?.(x,z)??CITY3D.walkHeightAt?.(x,z)??0;
    pos.y=groundY+f.thick*.36+.04;
    f.vy=0;f.vx*=.22;f.vz*=.22;f.settle=4.8;
    const at={x,y:groundY+.28,z,base:groundY,scope:'street',fromRat:f.fromRat};
    WRECK3.scatter(at,'stone',14,1.28);
    WRECK3.plume(at,'dust',1.65,1.72);
    if(f.primary){
      const hit=()=>{
        if(typeof CITYDAMAGE!=='undefined')
          CITYDAMAGE.area(at,Math.min(3.9,f.spanR*.68),f.fromRat,{amount:8,facades:3});
        if(window.CR3?.carriageAt?.(x,z)&&!gap(x,z,groundY)&&sites.length<30){
          const r=Math.min(2.4,Math.max(1.15,f.spanR*.36));
          const crater={x,y:groundY,z,dx:noise(x,z)*6.28,dz:noise(z,x)*6.28,r,
            depth:Math.min(.62,r*.24),age:0,front:.2,sink:.04};
          pushSite(crater);rebuild(crater);sync();
        }
      };
      if(typeof Evidence!=='undefined'&&Evidence.of(f))Evidence.within(f,hit);
      else hit();
      if(typeof rat!=='undefined'&&Math.hypot(x-rat.x/TILE,z-rat.y/TILE)<38){
        G.shake=Math.max(G.shake||0,.82);G.shakeT=.22;
        if(typeof sfx!=='undefined')sfx.crashBreak?.();
      }
    }
  }
  function update(dt){
    let changed=false;
    if(dt>0)for(const s of sites)if(!s.bridge&&s.age<.52){
      s.age=Math.min(.52,s.age+dt);
      // Fast excavation under the expanding fireball, slower settling behind it.
      s.front=1-.8*(1-clamp01(s.age/.34))**3;
      s.sink=.04+.96*smooth(s.age/.52);
      changed=true;
    }
    if(changed){
      for(const patch of patches)if(patch.points)deform(patch);
      sync();
    }
    for(let i=falling.length-1;i>=0;i--){
      const f=falling[i];f.t+=dt;
      if(f.t<=0)continue;
      if(f.landed){
        if(f.sea){
          f.m.position.y-=dt*2.8;
          if(f.m.position.y<-3.5){f.m.removeFromParent();falling.splice(i,1);}
        }else{
          f.settle-=dt;
          if(f.settle<.65)f.m.position.y-=dt*.55;
          if(f.settle<=0){f.m.removeFromParent();falling.splice(i,1);}
        }
        continue;
      }
      f.vy-=12.4*dt;
      f.m.position.x+=f.vx*dt;
      f.m.position.y+=f.vy*dt;
      f.m.position.z+=f.vz*dt;
      f.m.rotation.z+=dt*f.spin;
      f.m.rotation.x+=dt*f.pitchSpin;
      const sea=CITY3D.isSea?.(f.m.position.x,f.m.position.z);
      const groundY=sea?-.12:(window.CR3?.rawPaving?.(f.m.position.x,f.m.position.z)??CITY3D.walkHeightAt?.(f.m.position.x,f.m.position.z)??0);
      if(f.m.position.y<=groundY+f.thick*.36&&f.vy<0){
        f.landed=true;
        landSlab(f);
      }else if(f.m.position.y<-4||f.t>3.6){
        f.m.removeFromParent();falling.splice(i,1);
      }
    }
  }
  function reset(){
    for(const patch of [...patches])discard(patch);
    for(const s of sites)clearStubs(s);
    sites.length=0;
    holes.fill(0);
    for(const f of falling)f.m.removeFromParent();
    falling.length=0;
  }
  return {blast,collapsePier,severDeck,height,gap,update,reset,holes,
    get count(){return sites.length;},
    stats:()=>({count:sites.length,bridgeGaps:sites.filter(s=>s.bridge).length,
      elevatedGaps:sites.filter(s=>s.elevated).length,falling:falling.length})};
})();
