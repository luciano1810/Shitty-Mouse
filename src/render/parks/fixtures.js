function parkFixtures(cityRef,props,cityPart,marketFixtures,plan,kit,paving,batch){
  const {WX, WZ, apronCircle, apronHit, fits, roomFor}=plan;
  const {C, PAL, blob, box, cone, cyl, disc, flatQuad, glowDisc, hash2, mix, quad, shade, tri}=kit;
  const {bxC, cylL, pick, rotBoxL}=paving;
  function marketService(u,v,theta,w,d,reach,stock){
    const owner=CITYPARTS.current();
    if(!owner||owner.anchor)return;
    const c=Math.cos(theta),s=Math.sin(theta);
    const au=u-s*reach,av=v+c*reach;
    if(!fits(au,av,.72,.72,1.25))return;
    const x=WX(u,v),z=WZ(u,v),ax=WX(au,av),az=WZ(au,av);
    if(props.roomFor(ax,az,.33)===false)return;
    const du=(Math.abs(c)*w+Math.abs(s)*d)*.5,dv=(Math.abs(s)*w+Math.abs(c)*d)*.5;
    const cells=[];
    for(let j=Math.floor(v-dv);j<Math.ceil(v+dv);j++)
      for(let i=Math.floor(u-du);i<Math.ceil(u+du);i++)
        cells.push(WZ(i,j)*cityRef.COLS+WX(i,j));
    const ai=Math.floor(az)*cityRef.COLS+Math.floor(ax);
    if(!cells.includes(ai))cells.push(ai);
    Object.assign(owner,{x,z,fw:w,fd:d,rot:Math.atan2(ax-x,az-z),
      kind:'commercial',district:batch.plot.zone,anchor:{x:ax,z:az},cells});
    if(stock)owner.marketStock=stock;
    marketFixtures.push(owner);
    // 预留顾客脚下的位置，后放的餐牌、盆栽和活动人物不得堵住它。
    (batch.plot.blocked??=new Uint8Array(batch.plot.w*batch.plot.h))[(Math.floor(az)-batch.plot.z0)*batch.plot.w+Math.floor(ax)-batch.plot.x0]=1;
  }
  // 同类树冠共用投影分档，位置、颜色和损毁仍按每簇记录。空间分组只做视锥检测。
  const crowns=new Map();
  function crownAt(x,z,base,r,h,col,variant=2){
    if(apronCircle(x,z,r))return;
    const key=variant+3*(Math.floor(x/144)+2048*Math.floor(z/144));
    let bin=crowns.get(key);
    if(!bin)crowns.set(key,bin={variant,items:[]});
    bin.items.push({x,z,base,r,h,col,owner:CITYPARTS.current()});
  }
  function finishCrowns(group){
    const material=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,
      side:THREE.DoubleSide}),'foliage',true);
    const pose=new THREE.Matrix4(),scale=new THREE.Vector3(),color=new THREE.Color();
    const box=new THREE.Box3(),v=new THREE.Vector3();
    for(const {variant,items} of crowns.values()){
      const geo=leafyCrown.lod(variant);
      const mesh=new THREE.InstancedMesh(geo,material,items.length);
      mesh.name='cg:foliage';
      mesh.matrixAutoUpdate=false;
      const block=new THREE.Box3();
      for(let i=0;i<items.length;i++){
        const {x,z,base,r,h,col,owner}=items[i];
        pose.makeRotationY(-TAU*hash2(x*23,z*17)).scale(scale.set(r,h*.5,r)).setPosition(x,base+h*.5,z);
        mesh.setMatrixAt(i,pose);
        mesh.setColorAt(i,color.fromArray(col));
        CITYPARTS.bind(owner,mesh.instanceMatrix,i*16,i*16+16,mesh.instanceColor);
        // 使用原树冠的实际轮廓计算受击范围，不把旋转后的外接矩形也算作树枝。
        box.makeEmpty();
        const p=geo.attributes.position;
        for(let j=0;j<p.count;j++)box.expandByPoint(v.fromBufferAttribute(p,j).applyMatrix4(pose));
        const {min,max}=box;
        if(owner)CITYPARTS.bounds(owner,(min.x+max.x)*.5,min.y,(min.z+max.z)*.5,
          max.x-min.x,max.y-min.y,max.z-min.z);
        block.union(box);
      }
      mesh._cullSphere=block.expandByScalar(1).getBoundingSphere(new THREE.Sphere());
      mesh._streetBounds=block;
      // Keep sunlit crowns in the same connected shadow space as their trunk.
      mesh.castShadow=mesh.receiveShadow=true;
      mesh._cullCast=true;
      group.add(mesh);
    }
    crowns.clear();
  }
  function treeAt(u, v, s, kind) {
    s = s || 1;
    /* 小地块里别长 4 米大树：按短边缩放 */
    s *= Math.min(1, Math.max(0.55, Math.min(batch.plot.L, batch.plot.S) / 9));
    if (apronCircle(WX(u, v), WZ(u, v), 1.9 * s)) return;
    const x=WX(u,v),z=WZ(u,v),trunkH=Math.max(1.74,2.06*s);
    if(!fits(u,v,1.1*s,1.1*s,trunkH+2.14*s))return false;
    const crown=1.38*s;
    for(let j=0;j<8;j++){
      const px=x+crown*Math.cos(j*Math.PI/4),pz=z+crown*Math.sin(j*Math.PI/4);
      if(cityRef.buildingAt?.(px,pz)||STREET_SPACE.clearway(px,pz))return false;
    }
    if(!roomFor(x,z,.55*s,'tree',s))return false;
    if(batch.plot.zone==='cape-park'&&hash2(x,z)>.52)kind=3;
    const wood=shade(C(PAL.trunk),.83+.28*hash2(x*19,z*7)),thick=.116*s;
    const detail=batch.fine(x,z),turn=TAU*hash2(x,z);
    for(let k=0;k<4;k++){
      const a=turn+k*1.611,D=.23+.104*hash2(x+k,z-k);
      const at=(r,t,y)=>[x+s*(r*Math.cos(a)-t*Math.sin(a)),y*s+.018,z+s*(r*Math.sin(a)+t*Math.cos(a))];
      const tip=at(D,0,.019),bark=at(.088,0,.33);
      tri(detail,at(.102,-.067,0),bark,tip,wood);
      tri(detail,bark,at(.102,.067,0),tip,shade(wood,.82));
    }
    cyl(batch.detail.solid,x,z,1.36*thick,thick,.014,.19*s,wood,9);
    cyl(batch.detail.solid,x,z,thick,.58*thick,.18*s,trunkH,shade(wood,1.05),9);
    const cultivar=hash2(Math.floor(x/10),Math.floor(z/10));
    const bloom=kind!==3 && cultivar>.79, gold=kind!==3 && cultivar<.18;
    const col=C(bloom?'#de6061':gold?'#d58a26':batch.plot.shore?'#396f60':batch.plot.grove?PAL.leafC:kind===2?PAL.leafC:kind===1?PAL.leafWarm:PAL.leafA);
    if(kind===3){
      for(let i=0;i<4;i++){
        const r=(1.078-i*.192)*s,y=trunkH*.735+i*.495*s;
        const tip=[x+.063*s,y+1.137*s,z-.07*s],rim=[];
        for(let k=0;k<18;k++){
          const bud=hash2(x+17*i+k,z-k);
          const a=TAU*k/18+i*1.13+turn+.13*bud,spread=r*(k%2?.62+.15*bud:.82+.23*bud);
          rim.push([x+spread*Math.cos(a),y+((k%2?.20:.012)+.23*(bud-.5))*s,z+spread*Math.sin(a)]);
        }
        for(let k=0;k<18;k++){
          const j=(k+1)%18;
          const hue=.69+i*.086+.25*hash2(x+k,z+i);
          tri(batch.detail.mark,tip,rim[j],rim[k],shade(col,hue));
          // Overlapping sprays, folded along the midrib of each bough.
          if(k%2===0){
            const a=Math.atan2(rim[k][2]-z,rim[k][0]-x);
            const bough=(t,h,off)=>[x+r*t*Math.cos(a+off),y+h*s,z+r*t*Math.sin(a+off)];
            const bud=hash2(x+i*13,z+k);
            const apex=bough(.19,.86,.07),fold=bough(.69,.45,.04);
            for(const side of [-1,1]){
              const edge=bough(.53,.34,side*.39);
              const end=bough(.83+.17*bud,.12+.18*bud,side*.18);
              tri(batch.detail.mark,apex,side>0?edge:fold,side>0?fold:edge,shade(col,hue+.13));
              tri(batch.detail.mark,fold,side>0?edge:end,side>0?end:edge,shade(col,hue+.24+.1*side));
            }
          }
          tri(batch.detail.mark,[x,y+.13*s,z],rim[k],rim[j],shade(col,.61));
        }
      }
    }else{
      const a=hash2(x*10,z*10)*TAU,spread=.43+.215*hash2(x+82,z-37);
      for(let i=0;i<3;i++){
        const t=a+TAU*i/3,dx=Math.cos(t)*s,dz=Math.sin(t)*s;
        // 斜枝从干上分出，插到相应冠团内部。高度在角色通行空间以上。
        const y=trunkH+(-.39+i*.124)*s;
        const point=(run,rise,side)=>[x+run*dx-side*dz,y+rise*s,z+run*dz+side*dx];
        const foot=[point(0,0,-.052),point(.05,-.04,0),point(0,0,.052),point(-.05,.04,0)];
        for(let j=0;j<4;j++)tri(batch.detail.solid,foot[j],point(.57,.97,0),foot[(j+1)%4],wood);
        crownAt(x+spread*dx,z+spread*dz,trunkH+(.06+i*.178)*s,
          (.729+i*.042)*s,(1.435-i*.065)*s,shade(col,.875+.083*i));
      }
      crownAt(x,z,trunkH+.596*s,.914*s,1.507*s,bloom?C('#ffb693'):gold?C('#ffd25a'):shade(col,1.121),0);
    }
    return true;
  }
  /* 灌木 / 花丛 */
  function shrubAt(u, v, s, col) {
    s = s || 1;
    s *= Math.min(1, Math.max(0.6, Math.min(batch.plot.L, batch.plot.S) / 8));
    if (apronCircle(WX(u, v), WZ(u, v), 1.0 * s)) return;
    if (!fits(u,v,s*1.13,s*1.13,s*.96)||!roomFor(WX(u,v),WZ(u,v),s*.53,'shrub'))return;
    cityPart(WX(u,v),WZ(u,v),s*.86,s*.86,.03,.74*s,0,true);
    crownAt(WX(u, v), WZ(u, v), -.066*s, .62*s, .99*s, C(col || PAL.hedgeB),1);
    crownAt(WX(u+.3*s,v-.2*s),WZ(u+.3*s,v-.2*s),-.055*s,.44*s,.72*s,C(PAL.hedge));
  }
  const proxy={contactOnly:true};
  // Visual pieces are written to the current object's ranges. Proxy boxes
  // retain the original gameplay footprint without drawing another shell.
  function leaf(B,x,y,z,a,r,lift,color){
    const c=Math.cos(a)*r,s=Math.sin(a)*r;
    const left=[x+.48*c-.29*s,y+.35*lift,z+.48*s+.29*c];
    const right=[x+.48*c+.29*s,y+.35*lift,z+.48*s-.29*c];
    const tip=[x+c,y+lift,z+s],ridge=[x+.46*c,y+.48*lift+r*.094,z+.46*s];
    quad(B,[x,y,z],left,tip,ridge,color);
    quad(B,[x,y,z],ridge,tip,right,shade(color,.73));
  }
  // 宿根花带只绘制叶片和花穗，不在步行面上注册新的障碍。
  function flowerDrift(u,v,count,phase,bloom){
    for(let j=0;j<count;j++){
      const t=j*.43,offset=.13*Math.sin(phase+2*j);
      const x=WX(u+t,v+offset),z=WZ(u+t,v+offset);
      if(apronCircle(x,z,.32))continue;
      const fine=batch.fine(x,z),B=batch.detail.solid;
      const a=phase+j*2.4,h=.21+.09*hash2(x,z);
      const leaves=C(j%3?PAL.leafB:PAL.leafWarm);
      for(let k=0;k<5;k++){
        const angle=a+k*TAU/5;
        leaf(B,x,.025,z,angle,.32,h*(k%2?.57:.89),k%2?C(PAL.hedge):leaves);
        if(k%2)leaf(fine,x,.035,z,angle+.64,.18,h*1.05,leaves);
      }
      for(let k=0;k<2;k++){
        const b=a+k*Math.PI,dx=x+.115*Math.cos(b),dz=z+.115*Math.sin(b),y=h+.024-k*.038;
        tri(B,[x-.024,.034,z],[dx,y,dz],[x+.024,.034,z],C(PAL.leafC));
        const petal=k&&j%2?C('#ffe4b6'):bloom;
        const at=t=>[dx+.091*Math.cos(t),y,dz+.091*Math.sin(t)];
        for(let l=0;l<5;l++)tri(B,[dx,y+.062,dz],at(b-l*TAU/5),at(b-(l+1)*TAU/5),petal);
        disc(fine,dx,dz,.031,y+.063,C(PAL.yellow),5);
      }
    }
  }
  function flowerBox(u0,v0,u1,v1,base,h,du,dv,n){
    const x=WX(u0,v0),z=WZ(u0,v0),w=WX(u1,v1)-x,d=WZ(u1,v1)-z;
    const wood=C(PAL.woodB),rim=C(PAL.woodL),soil=C(PAL.soilC);
    const owner=box(proxy,x,z,x+w,z+d,base,h,wood);
    const B=batch.detail.solid;
    function slab(x0,z0,x1,z1,low,thick,c){
      const q=[[x0,z0],[x0,z1],[x1,z1],[x1,z0]];
      const cap=q.map(([u,v])=>[u,low+thick,v]);
      quad(B,...cap,c);
      for(let i=0;i<4;i++){
        const k=(i+1)%4;
        quad(B,[q[i][0],low,q[i][1]],[q[k][0],low,q[k][1]],cap[k],cap[i],shade(c,i%2?.82:.67));
      }
    }
    if(owner){
      owner.flowerBox=true;
      const y=base+h;
      slab(x+.016,z+.016,x+w-.016,z+d-.016,base,h-.041,wood);
      slab(x+.044,z+.044,x+w-.044,z+d-.044,y-.043,.034,soil);
      // 屋檐下的窄花槽也保留木板底缝。金属抱箍与木口在不同深度，避免侧看时闪烁。
      function planks(a,b,len,dx,dz){
        const boards=Math.max(1,Math.round((h-.072)/.096)),spans=Math.ceil(len/1.26);
        const height=(h-.077)/boards;
        const p=(u,v,depth)=>[a+dx*u+dz*depth,base+v,b+dz*u-dx*depth];
        for(let i=0;i<spans;i++){
          const lo=.061+(len-.072)*i/spans,hi=.011+(len-.072)*(i+1)/spans;
          const [u,,v]=p((lo+hi)*.5,0,0),detail=batch.fine(u,v);
          for(let j=0;j<boards;j++){
            const low=.018+j*height,top=low+height-.006;
            const grain=shade(C(PAL.wood),.85+.28*hash2(u+11*j,v+i*17));
            quad(detail,p(lo,low,.009),p(hi,low,.009),p(hi,top,.009),p(lo,top,.009),grain);
            quad(detail,p(lo,top,.009),p(hi,top,.009),p(hi,top+.004,.016),p(lo,top+.004,.016),shade(grain,1.24));
          }
        }
      }
      planks(x,z,d,0,1);planks(x+w,z+d,d,0,-1);
      planks(x+w,z,w,-1,0);planks(x,z+d,w,1,0);
      for(const side of [0,1]){
        const a=x+side*(w-.054),b=z+side*(d-.054);
        slab(a,z,a+.054,z+d,y-.057,.057,rim);
        slab(x+.054,b,x+w-.054,b+.054,y-.057,.057,rim);
        for(let j=0;j<=Math.ceil(w/1.26);j++){
          const u=x+.036+(w-.072)*j/Math.ceil(w/1.26);
          slab(u-.025,b,u+.025,b+.054,base,h-.058,C(PAL.metalD));
        }
        for(let j=0;j<=Math.ceil(d/1.26);j++){
          const v=z+.036+(d-.072)*j/Math.ceil(d/1.26);
          slab(a,v-.025,a+.054,v+.025,base,h-.058,C(PAL.metalD));
        }
      }
    }
    flowersAt(u0+du,v0+dv,u1-du,v1-dv,n,base+h-.014,!owner);
  }
  function flowersAt(u0, v0, u1, v1, n, base=0,omit=false) {
    const cols = [PAL.pink, PAL.yellow, PAL.red, PAL.purple, PAL.white];
    for (let i = 0; i < n; i++) {
      const u = u0 + batch.random() * (u1 - u0), v = v0 + batch.random() * (v1 - v0);
      const c = C(pick(cols));
      const h = base + 0.16 + batch.random() * 0.16;
      // 细茎和花瓣能被踩过，不再把每朵花登记成一堵小墙。
      const x=WX(u,v),z=WZ(u,v);
      if(omit||apronCircle(x,z,.082))continue;
      tri(batch.detail.solid,[x-.01,base,z],[x+.01,base,z],[x,h,z],C(PAL.leafA));
      const fine=batch.fine(x,z);
      tri(fine,[x,base,z-.009],[x,base,z+.009],[x,h,z],C(PAL.leafC));
      for(let j=0;j<6;j++)leaf(fine,x,base+.01,z,i+j*2.4,.09+.032*(j%3),
        .052+(j%2)*.064,C(j%2?PAL.leafA:PAL.leafB));
      const seed=hash2(17*x,z+4),petals=seed<.23?4:seed>.63?6:5;
      const span=TAU/petals,inner=C(PAL.yellow),scale=.716+.479*hash2(z*3,x-28);
      for(let j=0;j<petals;j++){
        const a=j*span+seed*4.3;
        const petal=(r,t,y)=>[x+r*Math.cos(t),h+y,z+r*Math.sin(t)];
        const r0=.055*scale,height=(.018+.026*seed)*scale;
        const l=petal(r0,a+span*.43,height),r=petal(r0,a-span*.43,height-.004),tip=petal(.082*scale,a,height+.009);
        tri(batch.detail.solid,[x,h,z],l,r,shade(c,.78+.12*seed));
        tri(batch.detail.solid,l,tip,r,c);
        tri(batch.detail.solid,[x,h+.017,z],petal(.021,a,.009),petal(.021,a-span,.009),inner);
      }
    }
  }

  /* 长椅：seat + 靠背 + 4 腿 */
  function benchAt(u, v, theta, opt) {
    opt = opt || {};
    const len = opt.len || 1.85, th = theta || 0, base=opt.base||0;
    if (apronCircle(WX(u, v), WZ(u, v), len * 0.62 + 0.3)) return;
    if (!fits(u,v,len,.56,base+.91,th)||!roomFor(WX(u,v),WZ(u,v),len*.51,'bench'))return;
    const ca = Math.cos(th), sa = Math.sin(th);
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    const wood = C(opt.col || (batch.plot.shore?PAL.woodL:PAL.wood)), leg = C(opt.leg || PAL.metalD);
    for(let i=0;i<4;i++){
      const p=P(0,-.155+i*.108);
      rotBoxL(p[0],p[1],len,.094,base+.422,.045,th,shade(wood,i%2?1.075:.958));
    }
    for(let i=0;i<3;i++){
      const p=P(0,-.203-i*.019);
      rotBoxL(p[0],p[1],len,.043,base+.555+i*.113,.091,th,shade(wood,.948+i*.047));
    }
    for(const side of [-1,1]){
      const x=side*len*.39;
      for(const z of [-.19,.148]){
        const pt=P(x,z);
        rotBoxL(pt[0],pt[1],.068,.069,base,z<0?.876:.439,th,leg);
        const shoe=(a,b)=>{const [q,r]=P(x+a,z+b);return [WX(q,r),base+.016,WZ(q,r)];};
        const a=shoe(-.061,-.053),b=shoe(-.061,.053),c=shoe(.061,.053),d=shoe(.061,-.053);
        quad(batch.detail.solid,a,batch.plot.t?d:b,c,batch.plot.t?b:d,shade(leg,.54));
      }
      const fine=batch.fine(WX(u,v),WZ(u,v));
      const bolts={local:true,faces:fine.faces.bind(fine),v:fine.v.bind(fine)};
      for(const z of [-.135,.087]){
        const [a,b]=P(x,z);
        cyl(bolts,WX(a,b),WZ(a,b),.012,.009,base+.659,.006,C('#ddaa64'),6);
      }
      const pt=P(x,0);
      rotBoxL(pt[0],pt[1],.073,.44,base+.362,.066,th,leg);
      const q=P(x,.122);
      rotBoxL(q[0],q[1],.035,.035,base+.46,.164,th,leg);
      const arm=P(x,-.033);
      rotBoxL(arm[0],arm[1],.06,.35,base+.618,.024,th,leg);
      rotBoxL(arm[0],arm[1],.067,.331,base+.642,.018,th,shade(wood,1.04));
    }
    if(batch.plot.arcade)marketService(u,v,th,len,.52,1.02);
  }

  /* 灯柱：金属杆 + 发光头 + 地面光池；不新增光源 */
  function diffuserAt(x,z,r,y,tint,power,angle){
    const buffer=batch.detail.lantern,offset=buffer.i;
    disc(buffer,x,z,r,y,tint,12);
    if(buffer.i===offset)return;
    const light=LIGHT3.lantern(x,y-.02,z,tint,power,angle);
    if(light)(buffer.outlets??=[]).push({offset,light});
  }
  function lampAt(u, v, h, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), 1.1)) return;
    h = h || 4.2;
    if(!fits(u,v,.46,.46,h+.46)||!roomFor(WX(u,v),WZ(u,v),.24,'lamp'))return;
    const metal = C(PAL.metalD);
    const glow = C(opt.cool ? PAL.glowCool : PAL.glowWarm);
    const x = WX(u, v), z = WZ(u, v);
    // Keep the same pool of light. Seat the shaft in a cast shoe and
    // frame the glowing diffuser with a thin, non-emissive rain cap.
    bxC(u, v, 0.16, 0.16, 0, h, metal);
    const ring=(i,r,y)=>[x+r*Math.cos(i*TAU/8),y,z+r*Math.sin(i*TAU/8)];
    for(let i=0;i<8;i++){
      const shell=(r0,h0,r1,h1,tint)=>quad(batch.detail.solid,ring(i,r0,h0),ring(i,r1,h1),
        ring(i+1,r1,h1),ring(i+1,r0,h0),tint);
      shell(.16,.005,.133,.313,shade(metal,.74));
      shell(.133,.313,.081,.371,C(PAL.metalB));
      shell(.247,h+.383,.244,h+.411,metal);
      tri(batch.detail.solid,ring(i,.244,h+.411),[x,h+.46,z],ring(i+1,.244,h+.411),metal);
    }
    bxC(u, v, 0.34, 0.34, h, 0.1, C(PAL.metalB));
    // The glass wraps the metal collar. Its exposed underside faces down.
    blob(batch.detail.lantern,x,z,h+.02,.24,.44,glow);
    if(!opt.noHalo){
      diffuserAt(x,z,.179,h-.004,glow,.55,1.07);
    }
  }
  /* 园灯（矮柱暖光） */
  function parkLampAt(u, v) {
    if (apronCircle(WX(u, v), WZ(u, v), 0.8)) return;
    if (!fits(u,v,.54,.54,3)||!roomFor(WX(u,v),WZ(u,v),.23,'lamp'))return;
    const metal = C(PAL.metalD);
    bxC(u, v, 0.12, 0.12, 0, 2.45, metal);
    bxC(u, v, 0.36, 0.36, 2.42, 0.1, C(PAL.metalB));
    const x = WX(u, v), z = WZ(u, v);
    // Octagonal milk-glass lantern. The old contact envelope is unchanged.
    const brass=C('#d29550'),shell=batch.detail.solid;
    const ring=(i,r,h)=>[x+Math.cos(i*TAU/8)*r,h,z+Math.sin(i*TAU/8)*r];
    for(let i=0;i<8;i++){
      const side=(dst,r0,h0,r1,h1,c)=>quad(dst,ring(i,r0,h0),ring(i,r1,h1),
        ring(i+1,r1,h1),ring(i+1,r0,h0),c);
      side(shell,.127,.026,.108,.314,metal);
      side(shell,.108,.314,.076,.352,brass);
      side(shell,.182,2.489,.221,2.543,brass);
      side(batch.detail.lantern,.201,2.536,.221,2.84,C(PAL.glowWarm));
      side(shell,.254,2.837,.254,2.875,metal);
      side(shell,.254,2.875,.044,2.977,shade(metal,1.35));
      tri(shell,ring(i,.044,2.977),[x,3,z],ring(i+1,.044,2.977),brass);
      if(i%2===0)quad(shell,ring(i-.074,.211,2.529),ring(i-.074,.231,2.849),
        ring(i+.074,.231,2.849),ring(i+.074,.211,2.529),metal);
    }
    const diffuser=C(PAL.glowWarm);
    diffuserAt(x,z,.188,2.416,diffuser,.66,1.18);
  }

  // 围栏按连续可用区间落地。跨门廊、步道或站口时只去掉相交的那一段，
  // 端柱仍落在各自的地块里，视觉与碰撞使用同一对端点。
  function trimRail(draw,u0,v0,u1,v1,h,width,extra){
    const du=u1-u0,dv=v1-v0,len=Math.hypot(du,dv),a=Math.atan2(dv,du);
    if(fits((u0+u1)/2,(v0+v1)/2,len+width,width,h,a))return false;
    if(h>batch.plot.cap||len<.62)return true;
    const n=Math.ceil(len/.4);
    let from=-1;
    for(let j=0;j<=n;j++){
      const t=(j+.5)/n;
      const ok=j<n&&fits(u0+t*du,v0+t*dv,len/n+width,width,h,a);
      if(ok&&from<0)from=j;
      if(!ok&&from>=0){
        const t0=from/n,t1=j/n;
        if((t1-t0)*len>.58)draw(u0+t0*du,v0+t0*dv,u0+t1*du,v0+t1*dv,...extra,true);
        from=-1;
      }
    }
    return true;
  }
  /* 绿篱段（沿任意方向，顶面起伏） */
  function hedgeSeg(u0, v0, u1, v1, h, th, opt, trimmed) {
    if(!trimmed&&trimRail(hedgeSeg,u0,v0,u1,v1,h+.16,Math.max(.5,th||.62),[h,th,opt]))return;
    opt = opt || {};
    if (apronHit(Math.min(WX(u0, v0), WX(u1, v1)) - 0.5, Math.min(WZ(u0, v0), WZ(u1, v1)) - 0.5,
      Math.max(WX(u0, v0), WX(u1, v1)) + 0.5, Math.max(WZ(u0, v0), WZ(u1, v1)) + 0.5)) return;
    const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv);
    if (len < 0.2) return;
    const th0 = Math.atan2(dv, du);
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const width=th||.62,green=C(opt.col||PAL.hedge);
    rotBoxL(cu,cv,len,width,0,h,th0,green,proxy);
    const n=Math.max(2,Math.round(len/.92));
    for(let i=0;i<=n;i++)bxC(u0+du*i/n,v0+dv*i/n,.5,.5,h,.16,green,proxy);
    // The trimmed crown grows from the darker inner foliage. End caps
    // bevel back into the sides. Use a position seed independent of layout.
    const x=WX(u0,v0),z=WZ(u0,v0),dx=(WX(u1,v1)-x)/len,dz=(WZ(u1,v1)-z)/len;
    const point=(t,r,y)=>[x+dx*t-dz*r,y,z+dz*t+dx*r];
    const seed=hash2(x*17,z*23)*1e5,sections=Math.max(3,Math.ceil(len/.36)),B=batch.detail.solid;
    const contour=[];
    const tone=hash2(x+54,z-62);
    const foliage=mix(green,C(tone>.58?PAL.leafWarm:PAL.leafB),.09+.32*Math.abs(tone-.51));
    foliage.finish=green.finish;
    let prev;
    for(let i=0;i<=sections;i++){
      const end=i===0||i===sections,t=i*len/sections+(i===0?-.143:i===sections?.143:0);
      const r=width*(end?.397:.419+.126*hash2(i,seed));
      const y=h+(end?-.038:.057+.112*hash2(seed,i)+.036*Math.sin(4.65*t+seed));
      contour.push({r,y});
      const row=[point(t,-r*.78,.008),point(t,-r,y*.47),point(t,-r*.96,y-.11),
        point(t,-r*.63,y-.022),point(t,.03*r,y),point(t,r*.69,y-.036),
        point(t,r,y-.143),point(t,r*.95,y*.36),point(t,r*.74,.008)];
      if(prev)for(let k=0;k<8;k++){
        const value=[.43,.76,.96,1.13,1.16,.98,.78,.48][k]*(.86+.26*hash2(seed+i,k));
        quad(B,prev[k],prev[k+1],row[k+1],row[k],shade(foliage,value));
      }
      if(end)for(let k=1;k<8;k++)tri(B,row[0],row[k],row[k+1],shade(green,.76));
      prev=row;
    }
    for(const end of [0,sections]){
      const outward=Math.atan2(dz,dx)+(end?0:Math.PI),cap=contour[end];
      for(let i=0;i<9;i++){
        const v=hash2(seed+end,i+16),a=outward+(v-.5)*1.2;
        const [u,y,w]=point(end?len+.096:-.096,(v-.5)*cap.r*1.38,cap.y*(.21+.084*i));
        leaf(batch.detail.close,u,y,w,a,.113+.035*v,.04+.084*v,shade(foliage,.65+.073*i));
      }
    }
    // Folded sprays break up the long planar clipped sides. Only the nearby
    // foliage batch carries these overlapping clusters, never the damage proxy.
    const shoots=Math.ceil(len*26);
    for(let j=0;j<shoots;j++){
      const a=hash2(j,seed+71),b=hash2(seed+37,j),s=j%2?1:-1;
      const t=len*(j+.05+.9*b)/shoots,seg=t/len*sections,k=Math.floor(seg),f=seg-k;
      const r=contour[k].r*(1-f)+contour[k+1].r*f;
      const top=contour[k].y*(1-f)+contour[k+1].y*f;
      const flank=j%3!==0,drop=flank?.18+(top-.26)*a:.064+.026*a;
      const [u,y,v]=point(t,s*r*(flank?.946:.59*b),top-drop);
      const fine=batch.detail.close,hue=C(b>.85?PAL.leafWarm:b>.47?PAL.leafB:PAL.leafA);
      const azimuth=Math.atan2(dz,dx)+s*1.57;
      const spray=shade(foliage,.61+.51*y/h);
      leaf(fine,u,y,v,azimuth+(a-.5)*.28,.105+.067*a,flank?.035-.091*b:.109+.056*b,spray);
      for(const turn of [-1,1]){
        const angle=azimuth+turn*(.62+.49*b)+(a-.5)*.65;
        leaf(fine,u,y,v,angle,.103+.071*b,flank?.138*a+.059*turn:.095+.079*a,shade(hue,.54+.586*y/h));
      }
    }
  }

  /* 矮栏：立柱 + 双横杆 */
  function fenceSeg(u0, v0, u1, v1, h, opt, trimmed) {
    if(!trimmed&&trimRail(fenceSeg,u0,v0,u1,v1,h||1.05,.12,[h,opt]))return;
    opt = opt || {};
    if (apronHit(Math.min(WX(u0, v0), WX(u1, v1)) - 0.4, Math.min(WZ(u0, v0), WZ(u1, v1)) - 0.4,
      Math.max(WX(u0, v0), WX(u1, v1)) + 0.4, Math.max(WZ(u0, v0), WZ(u1, v1)) + 0.4)) return;
    h = h || 1.05;
    const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv);
    if (len < 0.2) return;
    const th = Math.atan2(dv, du), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    if(batch.plot.f.kind==='playground'){
      const {pad,lathe,solid,point}=kit.model(cu,cv,th);
      const post=kit.finish('#2f656a','metal'),cap=kit.finish('#ffbf51','plastic');
      const timber=kit.finish('#d29760','wood'),light=kit.finish('#efcc93','wood');
      const n=Math.max(1,Math.round(len/1.44)),span=len/n;
      // 实木竖条的净距小于最小角色直径。每个连续区间仅登记一块栏面，门口不跨接。
      solid(0,.081,0,len,h-.132,.07);
      pad(timber,0,.122,0,len,.083,.078,.013,false);
      pad(light,0,h-.087,0,len,.082,.085,.014,false);
      for(let i=0;i<=n;i++){
        const x=i*span-len*.5;
        pad(post,x,h*.5,0,.112,h,.112,.012);
        lathe(cap,x,0,[[h-.035,.076],[h+.002,.076],[h+.046,.048],[h+.054,.021]],8);
        if(i===n)continue;
        const count=Math.max(1,Math.ceil((span-.12)/.206));
        for(let j=0;j<count;j++){
          const a=x+.061+(j+.5)*(span-.122)/count;
          const w=Math.min(.058,(span-.122)/count*.32),B=batch.detail.solid;
          const col=(i+j)%2?timber:light;
          for(const t of [-1,1]){
            const k=t*w;
            quad(B,point(a-k,.16,t*.026),point(a+k,.16,t*.026),
              point(a+k,h-.122,t*.026),point(a-k,h-.122,t*.026),col);
            quad(B,point(a+k,.16,t*.026),point(a+k,.16,-t*.026),
              point(a+k,h-.122,-t*.026),point(a+k,h-.122,t*.026),shade(col,.67));
          }
        }
      }
      return;
    }
    const col = C(opt.col || PAL.woodB);
    rotBoxL(cu, cv, len, 0.055, h * 0.55, 0.055, th, col);
    rotBoxL(cu, cv, len, 0.045, h * 0.88, 0.045, th, shade(col, 1.06));
    const n = Math.max(2, Math.round(len / 1.35));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      bxC(u0 + du * t, v0 + dv * t, 0.09, 0.09, 0, h, shade(col, 0.86));
    }
  }
  /* 铁丝围网：立柱 + 顶/底横杆 + 半透明网片 + 顶部白带 */
  function chainFence(u0, v0, u1, v1, h, trimmed) {
    if(!trimmed&&trimRail(chainFence,u0,v0,u1,v1,h,.12,[h]))return;
    if (apronHit(Math.min(WX(u0, v0), WX(u1, v1)) - 0.4, Math.min(WZ(u0, v0), WZ(u1, v1)) - 0.4,
      Math.max(WX(u0, v0), WX(u1, v1)) + 0.4, Math.max(WZ(u0, v0), WZ(u1, v1)) + 0.4)) return;
    const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv);
    if (len < 0.5) return;
    const th = Math.atan2(dv, du), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const post = C(PAL.metalD);
    rotBoxL(cu, cv, len, 0.07, h - 0.06, 0.07, th, post);
    rotBoxL(cu, cv, len, 0.06, 0.12, 0.06, th, post);
    // 顶杆和底杆之间的金属网同样参与身体、相机与冲撞判定。
    kit.model(cu,cv,th).solid(0,.167,0,len,h-.167,.036,false,false);
    /* 网片：双面半透明深色 */
    const a=[WX(u0,v0),WZ(u0,v0)],b=[WX(u1,v1),WZ(u1,v1)];
    quad(batch.detail.mesh, [a[0], 0.18, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], [b[0], 0.18, b[1]], [0.18, 0.24, 0.28]);
    /* 顶部白带 */
    rotBoxL(cu, cv, len, 0.03, h - 0.12, 0.1, th, C(PAL.white));
    const n = Math.max(2, Math.round(len / 4.2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      bxC(u0 + du * t, v0 + dv * t, 0.11, 0.11, 0, h, post);
      if (i < n) {
        /* 斜撑：每隔一段一个 X，纯视觉 */
        const t2 = (i + 0.5) / n;
        rotBoxL(u0 + du * t2, v0 + dv * t2, 0.035, 0.035, 0.2, h - 0.3, th, C(PAL.metalB));
      }
    }
  }

  /* 圆形遮阳伞（伞面分瓣双色 + 边缘垂布） */
  function umbrellaAt(u, v, r, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), r + 0.35)) return;
    const y = opt.y || 2.15;
    if(!fits(u,v,r*2,r*2,y+.54))return;
    const ca = WX(u, v), cz = WZ(u, v);
    bxC(u, v, 0.08, 0.08, 0, y, C(PAL.metalB));
    const seg = 8, y0 = y - 0.05, yTop = y + 0.38;
    const A = C(opt.a || PAL.red), B = C(opt.b || PAL.white);
    for (let i = 0; i < seg; i++) {
      // Tensioned fabric between ribs, a folded scallop and contrasting welt.
      // The canopy stays inside its old footprint and descent height.
      const cloth=shade(i%2?A:B,1),fine=batch.fine(ca,cz);
      cloth.finish=SURFACE3.codes.cloth;
      const at=(t,radius,h)=>{
        const a=(i+t)*TAU/seg;
        return [ca+Math.cos(a)*radius*r,h,cz+Math.sin(a)*radius*r];
      };
      const apex=[ca,yTop,cz];
      const rim=t=>at(t,1-.043*Math.sin(Math.PI*t),y0-.033*Math.sin(Math.PI*t));
      const hip=t=>at(t,.54,y+.234-.027*Math.sin(Math.PI*t));
      const hem=(t,dy)=>at(t,.99-.043*Math.sin(Math.PI*t),y0-.105-.075*Math.sin(Math.PI*t)+dy);
      for(let j=0;j<3;j++){
        const a=j/3,b=(j+1)/3;
        tri(batch.detail.solid,apex,hip(b),hip(a),shade(cloth,1.08));
        quad(batch.detail.solid,hip(a),hip(b),rim(b),rim(a),cloth);
        quad(batch.detail.solid,rim(a),rim(b),hem(b,.019),hem(a,.019),shade(cloth,.86));
        quad(batch.detail.solid,hem(a,.019),hem(b,.019),hem(b,0),hem(a,0),C('#dba95d'));
      }
      const rib=C(PAL.metalB);
      quad(fine,at(.0,.03,y+.355),at(.026,.03,y+.355),at(.013,.54,y+.207),at(-.013,.54,y+.207),rib);
      quad(fine,at(-.013,.54,y+.207),at(.013,.54,y+.207),at(.01,1,y0-.017),at(-.01,1,y0-.017),rib);
      quad(fine,at(0,.03,y-.245),at(0,.529,y+.207),at(0,.545,y+.194),at(0,.03,y-.27),rib);
    }
    cone(batch.detail.solid, ca, cz, 0.09, yTop - 0.02, 0.16, C(PAL.metalB), 5);
  }

  /* 咖啡圆桌 + 2 椅 */
  function cafeTableAt(u, v, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), 1.2)) return;
    const top = 0.72, r = opt.r || 0.46;
    if(!fits(u,v,2*(r+.59),r*2,.95)||!roomFor(WX(u,v),WZ(u,v),r+.54,'table'))return false;
    cylL(u, v, 0.055, 0, top, C(PAL.metalB), null, 6);
    cylL(u, v, 0.26, 0, 0.04, C(PAL.metalD), null, 8);
    cylL(u, v, r, top, 0.055, C(opt.col || PAL.paveLight), null, 10);
    if (opt.cup !== false) {
      bxC(u + 0.14, v - 0.1, 0.12, 0.12, top + 0.05, 0.1, C(PAL.white));
    }
    const chairN = (opt.oneChair || batch.plot.S < 3.6) ? 1 : 2;
    for (let ci = 0; ci < chairN; ci++) {
      const s = chairN === 1 ? 1 : (ci ? -1 : 1);
      const a = s > 0 ? 0 : Math.PI;
      const cu = u + Math.cos(a) * (r + 0.36), cv = v + Math.sin(a) * (r + 0.36);
      rotBoxL(cu, cv, 0.42, 0.42, 0.42, 0.06, a, C(PAL.woodB));
      rotBoxL(cu + Math.cos(a) * 0.19, cv + Math.sin(a) * 0.19, 0.06, 0.42, 0.48, 0.42, a, C(PAL.wood));
      for (let k = -1; k <= 1; k += 2) {
        rotBoxL(cu + Math.cos(a + Math.PI / 2) * 0.16 * k, cv + Math.sin(a + Math.PI / 2) * 0.16 * k,
          0.05, 0.05, 0, 0.42, a, C(PAL.metalD));
      }
    }
    if(batch.plot.arcade){
      if(opt.shade)umbrellaAt(u,v,1.06,{a:'#73533a',b:'#f5e7cd',y:2.31});
      marketService(u,v,v>batch.plot.S*.5?Math.PI:0,2*(r+.59),r*2,r+.63);
    }
    return true;
  }

  /* 摊位：4 柱 + 台面 + 条纹棚 + 货箱 + 挂灯 */
  function stallAt(u, v, theta, w, d, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.6 + 0.4)) return;
    const ca = Math.cos(theta), sa = Math.sin(theta);
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    const postH = opt.h || 2.2;
    if(!fits(u,v,w+.14,d+.14,postH+.15,theta)||
       !roomFor(WX(u,v),WZ(u,v),Math.max(w,d)*.49,'stall'))return;
    const post = C(PAL.metalD), wood = C(PAL.wood);
    const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) {
      const p = P(cs[i][0] * w / 2, cs[i][1] * d / 2);
      rotBoxL(p[0], p[1], 0.09, 0.09, 0, postH, theta, post);
    }
    /* 台面 + 挡板 */
    const p0 = P(0, 0);
    rotBoxL(p0[0], p0[1], w, d * 0.62, 0, 0.86, theta, wood);
    rotBoxL(p0[0], p0[1], w, d * 0.66, 0.86, 0.06, theta, C(PAL.woodL));
    const close=batch.fine(WX(u,v),WZ(u,v));
    const trim={local:true,faces:close.faces.bind(close),v:close.v.bind(close)};
    const piece=(a,b,width,depth,y,height,color)=>rotBoxL(...P(a,b),width,depth,y,height,theta,color,trim);
    const point=(a,y,b)=>{const [q,r]=P(a,b);return [WX(q,r),y,WZ(q,r)];};
    for(const side of [-1,1]){
      const count=Math.ceil(w/.225);
      for(let j=0;j<count;j++){
        piece(w*((j+.5)/count-.5),side*d*.31,w/count-.009,.032,.077,.758,
          shade(wood,.8+.4*hash2(j+u,v)));
      }
      for(const y of [.052,.778])piece(0,side*(d*.31+.018),w,.034,y,.07,C(PAL.woodL));
      for(const end of [-1,1])piece(end*w/2,side*d/2,.111,.111,.04,.18,C('#b88043'));
    }
    /* 条纹棚 */
    const A = C(opt.a || PAL.red), B = C(opt.b || PAL.white);
    const n = Math.max(3, Math.round(w / 0.45));
    for (let i = 0; i < n; i++) {
      const a0 = -w / 2 + i * w / n, a1 = a0 + w / n;
      const q0 = P(a0, -d / 2), q1 = P(a1, -d / 2), q2 = P(a1, d / 2), q3 = P(a0, d / 2);
      const y = postH + 0.06;
      flatQuad(batch.detail.solid, [WX(q0[0], q0[1]), WZ(q0[0], q0[1])], [WX(q1[0], q1[1]), WZ(q1[0], q1[1])],
        [WX(q2[0], q2[1]), WZ(q2[0], q2[1])], [WX(q3[0], q3[1]), WZ(q3[0], q3[1])], y, i % 2 ? A : B);
      for(const sign of [-1,1]){
        const hem=(j,h)=>point(a0+(a1-a0)*j/6,y-h,sign*d/2);
        const cloth=shade(i%2?A:B,.91);
        for(let j=0;j<6;j++){
          const fall=k=>.15+.097*Math.sin(k*Math.PI/6);
          quad(batch.detail.solid,hem(j,0),hem(j,fall(j)),hem(j+1,fall(j+1)),hem(j+1,0),cloth);
          quad(close,hem(j,fall(j)),hem(j,fall(j)+.014),hem(j+1,fall(j+1)+.014),hem(j+1,fall(j+1)),C('#ebbe75'));
        }
      }
    }
    const crates = opt.crates == null ? 2 : opt.crates;
    for(let i=0;i<crates;i++){
      const a=crates===1?0:w*.56*(i/(crates-1)-.5),b=-d*.045;
      rotBoxL(...P(a,b),.5,.42,.92,.24,theta,wood,proxy);
      const solid=batch.detail.solid;
      rotBoxL(...P(a,b),.5,.42,.92,.18,theta,shade(wood,.73),
        {local:true,faces:solid.faces.bind(solid),v:solid.v.bind(solid)});
      for(const sign of [-1,1]){
        for(const y of [.934,1.029,1.119]){
          piece(a,b+sign*.211,.516,.022,y,.073,C(PAL.woodL));
          piece(a+sign*.246,b,.024,.4,y,.073,shade(wood,1.18));
        }
        for(const t of [-1,1])piece(a+t*.225,b+sign*.224,.039,.025,.921,.284,wood);
      }
      const type=(i+Math.floor(hash2(u,v)*3))%3;
      for(let k=0;k<9;k++){
        const seed=hash2(u+k,v+i),cx=a+(k%3-1)*.142,cz=b+(Math.floor(k/3)-1)*.129;
        const r=.061+seed*.009,y=1.154+(k===4?.068:seed*.019);
        const color=shade(C(['#e74629','#ffab19','#a9c947'][type]),.8+.35*seed);
        const peak=y+r*(type===2?1.42:.94),top=point(cx,peak,cz);
        const ring=(j,t,h)=>point(cx+r*t*Math.cos(j*TAU/6+seed),h,cz+(batch.plot.t?-1:1)*r*t*Math.sin(j*TAU/6+seed));
        const buf=k<3?batch.detail.solid:close;
        for(let j=0;j<6;j++){
          const lo=m=>ring(m,1,y),hi=m=>ring(m,type===2?.48:.73,peak-.018);
          tri(buf,point(cx,1.091,cz),lo(j),lo(j+1),shade(color,.72));
          quad(buf,lo(j),hi(j),hi(j+1),lo(j+1),color);
          tri(buf,top,hi(j+1),hi(j),shade(color,1.1));
        }
        if(seed>.42)quad(close,top,ring(1,.55,peak+.033),ring(0,1.19,peak+.047),ring(-1,.55,peak+.024),C('#488334'));
      }
      piece(a,b+.24,.164,.012,.966,.108,C('#fff0c8'));
      piece(a,b+.248,.109,.006,1.033,.012,C('#a64526'));
      for(let j=-1;j<=1;j++)piece(a+j*.032,b+.248,.019,.006,.986,.029,C('#504234'));
    }
    /* 挂灯 */
    if (opt.light !== false) {
      const p = P(0, -d * 0.1);
      piece(0,-d*.1,.025,.025,postH-.06,.12,post);
      for(const h of [-.26,-.061])piece(0,-d*.1,.213,.213,postH+h,.024,C('#926337'));
      for(const x of [-.09,.09])for(const z of [-.09,.09])piece(x,z-d*.1,.014,.014,postH-.24,.18,post);
      box(batch.detail.glow, WX(p[0], p[1]) - 0.09, WZ(p[0], p[1]) - 0.09,
        WX(p[0], p[1]) + 0.09, WZ(p[0], p[1]) + 0.09, postH - 0.24, 0.18, C(PAL.glowWarm));
      glowDisc(batch.detail.add, WX(p[0], p[1]), WZ(p[0], p[1]), 1.2, 0.12, [0.55, 0.34, 0.12], 8);
    }
    return true;
  }

  /* 串灯：两柱之间下垂的灯串（发光小球 + 细线） */
  function stringLights(u0, v0, u1, v1, y0, sag, n, col) {
    if(!fits((u0+u1)*.5,(v0+v1)*.5,Math.abs(u1-u0)+.16,Math.abs(v1-v0)+.16,y0+.17))return;
    const ax = WX(u0, v0), az = WZ(u0, v0), bx2 = WX(u1, v1), bz = WZ(u1, v1);
    if (apronHit(Math.min(ax, bx2) - 0.2, Math.min(az, bz) - 0.2, Math.max(ax, bx2) + 0.2, Math.max(az, bz) + 0.2)) return;
    const c = C(col || PAL.glowWarm), cable=C(PAL.metalD);
    const len=Math.hypot(bx2-ax,bz-az)||1;
    const dx=(bz-az)*.014/len,dz=(ax-bx2)*.014/len;
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = ax + (bx2 - ax) * t, z = az + (bz - az) * t;
      const y = y0 - Math.sin(t * Math.PI) * (sag || 0.55);
      if (prev) {
        /* 细线：两根交叉薄片 */
        const [px,pz,py]=prev;
        quad(batch.detail.metal,[px-dx,py,pz-dz],[px+dx,py,pz+dz],[x+dx,y,z+dz],[x-dx,y,z-dz],cable);
        quad(batch.detail.metal,[px,py-.014,pz],[px,py+.014,pz],[x,y+.014,z],[x,y-.014,z],cable);
      }
      prev = [x, z, y];
      if (i > 0 && i < n) {
        box(batch.detail.glow, x - 0.07, z - 0.07, x + 0.07, z + 0.07, y - 0.16, 0.16, c);
        if (i % 2 === 0) glowDisc(batch.detail.add, x, z, 0.4, 0.12, [0.5, 0.3, 0.11], 5);
      }
    }
  }
  /* 两柱撑起的院墙灯串 */
  function lightPoles(u0, v0, u1, v1, h, n) {
    if(!fits((u0+u1)*.5,(v0+v1)*.5,Math.abs(u1-u0)+.16,Math.abs(v1-v0)+.16,h+.17))return;
    const ax=WX(u0,v0),az=WZ(u0,v0),bx=WX(u1,v1),bz=WZ(u1,v1);
    if(!roomFor(ax,az,.1)||!roomFor(bx,bz,.1))return;
    roomFor(ax,az,.1,'post');
    roomFor(bx,bz,.1,'post');
    bxC(u0, v0, 0.11, 0.11, 0, h, C(PAL.metalD));
    bxC(u1, v1, 0.11, 0.11, 0, h, C(PAL.metalD));
    stringLights(u0, v0, u1, v1, h, 0.5, n || 8);
  }

  /* 报刊亭 / 小卖亭：实体 + 雨棚 + 暖光橱窗 + 招牌 */
  function kioskAt(u, v, theta, w, d, h, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.6 + 0.7)) return;
    h=Math.max(h,2.42);
    const body=mix(C(opt.col||PAL.hedge),C('#324852'),.4);
    body.finish=SURFACE3.codes.metal;
    const ca = Math.cos(theta), sa = Math.sin(theta);
    if(!fits(u-.16*sa,v+.16*ca,w+.40,d+.72,h+.49,theta)||
       !roomFor(WX(u,v),WZ(u,v),Math.max(w,d)*.52,'kiosk'))return false;
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    const kiosk=CITYPARTS.current();
    if(kiosk)kiosk.panelPaint=body;
    // 沿用整亭的接触和破坏记录。窗洞里的陈列和背面门板只写入所属亭子的绘制批次。
    rotBoxL(u,v,w,d,0,h,theta,body,proxy);
    const decor=b=>({local:true,faces:b.faces.bind(b),v:b.v.bind(b)});
    const solid=decor(batch.detail.solid),lamp=decor(batch.detail.glow);
    const fit=(a,c,width,depth,y,height,color,buf=solid)=>
      rotBoxL(...P(a,c),width,depth,y,height,theta,color,buf);
    const edge=C('#253940'),white=C('#f3e5c6'),brass=C('#d7aa61');
    const face=d/2,depth=Math.min(.33,d*.32),inset=face-depth,lintel=h-.52;
    const {point,pad,wire}=kit.model(u,v,theta),hand=batch.plot.t?-1:1;
    // 地块的长短轴可能互换。只翻转纸面横轴，文字和图案始终正读。
    function print(x,y,z,width,height,hex,angle=0,disc=false){
      const c=Math.cos(angle),s=Math.sin(angle),color=C(hex);
      const at=(a,b)=>point(hand*(x+(a*width*c-b*height*s)*.5),y+(a*width*s+b*height*c)*.5,z);
      if(!disc)return quad(solid,at(-1,-1),at(1,-1),at(1,1),at(-1,1),color);
      const rim=i=>at(Math.cos(i*TAU/10),Math.sin(i*TAU/10));
      for(let i=1;i<9;i++)tri(solid,rim(0),rim(i),rim(i+1),color);
    }
    fit(0,-depth*.5,w,d-depth,0,h,body);
    fit(0,face-depth*.5,w,depth,0,.84,body);
    fit(0,face-depth*.5,w,depth,lintel,h-lintel,body);
    fit(0,0,w+.026,d+.028,.034,.139,edge);
    for(const s of [-1,1]){
      fit(s*w*.433,face-depth*.5,w*.134,depth,.84,lintel-.84,body);
      for(const t of [-1,1])fit(s*(w*.5-.024),t*(face-.02),.066,.069,.142,h-.17,edge);
      fit(s*w*.37,face+.004,.055,.063,.837,lintel-.77,white);
      fit(s*w*.501,0,.019,d*.71,1.06,.851,edge);
      fit(s*(w*.5+.014),0,.014,d*.62,1.121,.726,C('#50737b'));
      fit(s*(w*.5+.031),0,.023,.036,1.111,.748,white);
      fit(s*(w*.5+.026),0,.055,d*.734,1.03,.057,brass);
      fit(s*(w*.5+.032),0,.024,d*.65,1.625,.029,white);
      for(let i=0;i<4;i++)fit(s*(w*.5+.026),0,.009,d*.608,1.684+i*.044,.018,C('#97b2af'));
      fit(s*(w*.5+.009),0,.031,d*.71,.329,.52,edge);
      fit(s*(w*.5+.029),0,.019,d*.67,.352,.472,body);
      for(let j=0;j<5;j++)fit(s*(w*.5+.046),0,.035,d*.457,.47+.046*j,.021,edge);
      // 雨棚两侧铰接撑杆、报架竖框和台面托架
      const x=s*w*.436;
      wire(brass,.015,[[x,lintel-.042,face],[x,h-.223,face+.462],[x,h-.098,face]],7);
      wire(edge,.017,[[x,.577,face],[x,.79,face+.102],[x,.79,face]],6);
      if(opt.magazineRows)
        fit(s*w*.363,face+.122,.03,.034,.856,.12+.4*opt.magazineRows,brass);
      fit(s*w*.312,-face-.012,.036,.032,.165,h-.201,shade(body,.52));
    }
    fit(0,face+.014,w*.87,.048,.748,.054,edge);
    fit(0,face+.016,w*.75,.042,lintel-.036,.064,brass);
    fit(0,face+.009,w*.82,.024,.25,.424,shade(body,.67));
    for(let j=-3;j<=3;j++)fit(w*j*.112,face+.023,w*.091,.021,.263,.399,body);
    /* 屋顶挑檐 */
    rotBoxL(u, v, w + 0.32, d + 0.32, h, 0.12, theta, C(PAL.metalD));
    rotBoxL(u, v, w * 0.9, d * 0.9, h + 0.12, 0.06, theta, shade(body, 0.85));
    /* 屋顶压边 + 通风帽，避免看起来只是一个盒子 */
    rotBoxL(u, v, w + 0.4, d + 0.4, h - 0.03, 0.05, theta, shade(body, 0.7));
    if (w >= 1.2) {
      const vent=P(w*.22,-d*.18);
      rotBoxL(...vent,.26,.26,h+.18,.22,theta,C(PAL.metalB));
      rotBoxL(...vent,.34,.34,h+.4,.05,theta,C(PAL.metalD));
    }
    const rear=-face-.025,door=w*.403;
    const bd=P(0,-face-.02),f=P(0,face+.03),dark=P(.02,face+.05);
    rotBoxL(...bd,w*.34,.04,.02,h*.62,theta,edge,proxy);
    rotBoxL(...dark,w*.74,.05,.62,h*.5,theta,edge,proxy);
    rotBoxL(...f,w*.64,.035,.72,h*.34,theta,white,proxy);
    fit(0,rear,door+.091,.042,.02,1.974,edge);
    fit(0,rear-.024,door,.022,.045,1.906,C(PAL.woodB));
    fit(0,rear-.04,door-.089,.013,.193,.781,C(PAL.wood));
    fit(0,rear-.04,door-.081,.015,1.133,.681,C('#3d606b'));
    fit(0,rear-.05,.027,.019,1.124,.71,brass);
    fit(0,rear-.05,door-.078,.019,1.462,.026,brass);
    fit(door*.326,rear-.06,.036,.042,.817,.185,brass);
    fit(door*.258,rear-.082,.128,.036,.923,.022,white);
    fit(0,rear,door+.161,.12,2.044,.052,white);
    fit(0,inset+.009,w*.73,.028,.84,lintel-.84,edge);
    fit(0,inset+.036,w*.671,.027,lintel-.116,.068,C(opt.cool?PAL.glowCool:PAL.glowWarm),lamp);
    for(let r=0;r<2;r++){
      const y=.87+r*.454,z=inset+depth*.43;
      fit(0,inset+depth*.33,w*.7,depth*.6,y,.042,C(PAL.woodL));
      for(let j=0;j<5;j++){
        // 外架已有三本杂志的层，内架只在两处空隙补刊。
        if(r<(opt.magazineRows||0)&&j%2===0)continue;
        const x=w*(j-2)*.131,t=.285+.029*((j+r)%3);
        fit(x,z,w*.116,.067,y+.042,t,white);
        RetailModels.cover(print,[0,2,1,4,5,3,0,5,2,4][j+r*5],hand*x,y+.042+t/2,z+.035,w*.116,t);
        fit(x,inset+depth*.638,w*.055,.007,y+.009,.024,white);
      }
      for(const s of [-1,1])fit(s*w*.337,inset+depth*.63,.014,.024,y+.04,.071,brass);
      fit(0,inset+depth*.64,w*.7,.022,y+.092,.021,brass);
    }
    // 木柜台上的捆报与黄铜压条
    pad(C(PAL.woodL),0,.826,face+.029,w*.89,.062,.201,.012,false);
    fit(0,face+.133,w*.878,.012,.802,.018,brass);
    if(!opt.magazineRows){
      for(let i=0;i<5;i++)
        fit(-w*.25+.004*(i%2),face+.049,.293,.159,.858+.014*i,.014,i%2?white:C('#c2b397'));
      fit(-w*.25,face+.049,.021,.168,.858,.074,C('#895332'));
    }
    if(opt.magazineRows){
      // 陈列、灯晕和接触盒都随这一座亭子回收。曾经画在亭外的单色杂志改用同一排托架。
      for(let j=0;j<opt.magazineRows;j++){
        const y=.95+j*.4;
        fit(0,face+.075,w*.737,.119,y-.039,.039,C(PAL.woodB));
        fit(0,face+.132,w*.748,.021,y+.017,.022,brass);
        for(let i=-1;i<=1;i++){
          const a=i*w*.28;
          rotBoxL(...P(a,face+.08),.2,.04,y,.26,theta,white,proxy);
          fit(a,face+.081,.192,.036,y,.258,white);
          RetailModels.cover(print,j*3+i+1,hand*a,y+.129,face+.101,.192,.258);
        }
      }
      if(opt.newspapers){
        const x=-w*.32,z=d*.62;
        rotBoxL(...P(x,z),.4,.3,0,.32,theta,white,proxy);
        rotBoxL(...P(x,z),.34,.24,.32,.06,theta,white,proxy);
        for(let j=0;j<6;j++)fit(x,z,.394-(j%2)*.014,.29,j*.053,.052,j%2?white:C('#c9b190'));
        fit(x,z,.338,.24,.318,.059,C('#74817e'));
        fit(x,z,.025,.304,.004,.377,C('#9d5733'));
        fit(x-.068,z,.081,.161,.377,.003,white);
      }
    }
    /* 暖光从窗口落到地面 */
    glowDisc(batch.detail.add, WX(f[0], f[1]), WZ(f[0], f[1]), 1.5, 0.12,
      opt.cool ? [0.12, 0.3, 0.4] : [0.42, 0.27, 0.1], 10);
    /* 条纹雨棚：由亭身向外下斜 */
    const A = C(opt.a || PAL.red), B = C(opt.b || PAL.white);
    const y0=h-.07,y1=h-.20;
    const n=Math.max(5,2*Math.round(w/.49)+1);
    wire(edge,.021,[[-w/2,y1-.018,face+.496],[w/2,y1-.018,face+.496]],8);
    for(let i=0;i<n;i++){
      const left=w*(i/n-.5),right=left+w/n,c=i%2?B:A;
      const top=x=>point(x,y0,face-.02),lip=x=>point(x,y1,face+.52);
      quad(solid,top(left),top(right),lip(right),lip(left),c);
      // 分片缝制的波浪下摆
      const hem=(j,dy)=>point(left+(right-left)*j/6,y1-.097-.074*Math.sin(j*Math.PI/6)+dy,face+.521);
      for(let j=0;j<6;j++){
        const a=left+(right-left)*j/6,b=left+(right-left)*(j+1)/6;
        quad(solid,lip(a),lip(b),hem(j+1,.012),hem(j,.012),shade(c,.94));
        quad(solid,hem(j,.012),hem(j+1,.012),hem(j+1,0),hem(j,0),white);
      }
    }
    for(const s of [-1,1])fit(s*w*.283,face+.293,.039,.042,h-.17,.378,edge);
    const sf=P(0,face+.3);
    rotBoxL(...sf,w*.72,.1,h+.18,.3,theta,edge,proxy);
    pad(edge,0,h+.33,face+.3,w*.72,.3,.106,.021,false);
    fit(0,face+.355,w*.683,.021,h+.206,.248,brass);
    fit(0,face+.369,w*.657,.016,h+.222,.216,body);
    if(opt.press){
      const size=Math.min(.156,w*.112);
      RetailModels.word(print,'NEWS',0,h+.33,face+.38,size,0xffedbc);
      for(const s of [-1,1]){
        fit(s*w*.265,face+.381,w*.08,.01,h+.317,.026,C(PAL.glowWarm),lamp);
        print(s*w*.265,h+.368,face+.383,.034,.034,0xffcb6d,0,true);
      }
    }else{
      fit(0,face+.38,w*.56,.012,h+.244,.17,C(opt.sign||PAL.glowWarm),lamp);
      RetailModels.word(print,opt.cool?'SEA':'TEA',0,h+.33,face+.391,Math.min(.12,w*.082),0x193945);
      for(const side of [-1,1])print(side*w*.216,h+.33,face+.392,.053,.053,0xb6532c,Math.PI/4);
    }
    return true;
  }

  // 菜心留在远景批次，近景补上内卷的嫩叶。每株沿用原有损毁区间。
  function cropAt(u,v,base,size,color){
    const x=WX(u,v),z=WZ(u,v);
    if(apronCircle(x,z,size))return;
    const seed=hash2(x*120,z*140),a=TAU*seed,r=size*(.84+seed*.21);
    const B=batch.detail.solid,fine=batch.fine(x,z),top=[x,base+r*(1.28+seed*.4),z];
    const tone=shade(color,.81+.34*hash2(z*91,x*61)),bud=shade(tone,1.26);
    const at=(i,h,w)=>[x+r*w*Math.cos(i),base+r*h,z+r*w*Math.sin(i)];
    for(let i=0;i<5;i++){
      const dir=a+i*TAU/5,next=dir+TAU/5;
      const p=at(dir,1.03,.62),q=at(next,1.03,.62);
      quad(B,at(dir,.011,.24),p,q,at(next,.011,.24),tone);
      tri(B,p,top,q,bud);
      leaf(B,x,base+.025,z,dir+.38,r*1.27,r*(.61+.117*(i%3)),shade(tone,.73+.1*(i%3)));
      leaf(fine,x,base+.034,z,dir,r*(.75+.096*(i%2)),r*1.24,shade(tone,1.03+.125*(i%3)));
    }
    return CITYPARTS.current();
  }

  /* 抬升种植槽：木边 + 土面 + 菜行 */
  function bedAt(u, v, w, d, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.55)) return;
    const h = opt.h || 0.42;
    if(!fits(u,v,w,d,h+.38,opt.theta))return;
    const wood = C(PAL.woodB), soil = C(PAL.soil);
    rotBoxL(u, v, w, d, 0, h, opt.theta || 0, wood);
    rotBoxL(u, v, w - 0.16, d - 0.16, h, 0.05, opt.theta || 0, soil);
    const rows = opt.rows == null ? 3 : opt.rows;
    const th = opt.theta || 0;
    const ca = Math.cos(th), sa = Math.sin(th);
    for (let r = 0; r < rows; r++) {
      const off = (r - (rows - 1) / 2) * (d / (rows + 0.6));
      const p = [u - sa * off, v + ca * off];
      const crop = C(opt.crop || (r % 2 ? PAL.leafA : PAL.leafB));
      const n = Math.max(2, Math.round(w / 0.42));
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * (w / (n + 0.4));
        const uu = p[0] + ca * a, vv = p[1] + sa * a;
        cropAt(uu,vv,h+.048,.148,crop);
      }
    }
  }

  /* 小棚屋：山墙顶 + 门 + 小窗 */
  function shedAt(u, v, w, d, h, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.6 + 0.4)) return;
    const wood = C(opt.col || PAL.woodB);
    if(!fits(u,v,w+.25,d+.25,h+.56,opt.theta)||!roomFor(WX(u,v),WZ(u,v),Math.max(w,d)/2,'shed'))return;
    rotBoxL(u, v, w, d, 0, h, opt.theta || 0, wood);
    /* 双坡顶：两片斜板用四边面拼 */
    const th = opt.theta || 0, ca = Math.cos(th), sa = Math.sin(th);
    const ridgeH = h + 0.55;
    const up = 0.24;
    const pA = [u - ca * w / 2, v - sa * w / 2];
    const pB = [u + ca * w / 2, v + sa * w / 2];
    const e0 = [pA[0] - sa * d / 2, pA[1] + ca * d / 2];
    const e1 = [pA[0] + sa * d / 2, pA[1] - ca * d / 2];
    const e2 = [pB[0] + sa * d / 2, pB[1] - ca * d / 2];
    const e3 = [pB[0] - sa * d / 2, pB[1] + ca * d / 2];
    const ridgeA = [pA[0], pA[1]], ridgeB = [pB[0], pB[1]];
    const roof = C(opt.roof || PAL.redB);
    quad(batch.detail.solid, [WX(e0[0], e0[1]), h, WZ(e0[0], e0[1])], [WX(e1[0], e1[1]), h, WZ(e1[0], e1[1])],
      [WX(ridgeB[0], ridgeB[1]), ridgeH + up, WZ(ridgeB[0], ridgeB[1])], [WX(ridgeA[0], ridgeA[1]), ridgeH + up, WZ(ridgeA[0], ridgeA[1])], roof);
    quad(batch.detail.solid, [WX(e2[0], e2[1]), h, WZ(e2[0], e2[1])], [WX(e3[0], e3[1]), h, WZ(e3[0], e3[1])],
      [WX(ridgeA[0], ridgeA[1]), ridgeH + up, WZ(ridgeA[0], ridgeA[1])], [WX(ridgeB[0], ridgeB[1]), ridgeH + up, WZ(ridgeB[0], ridgeB[1])], shade(roof, 1.05));
    /* 山墙三角 */
    rotBoxL(u, v, w * 0.98, d * 0.98, h, 0.06, th, C(opt.col || PAL.wood));
    /* 门 */
    const f = [u + sa * (d / 2 + 0.02), v - ca * (d / 2 + 0.02)];
    rotBoxL(f[0], f[1], 0.72, 0.06, 0.02, h * 0.72, th, C(PAL.wood));
    rotBoxL(f[0], f[1], 0.16, 0.02, h * 0.36, 0.1, th, C(PAL.metalB));
    /* 窗 */
    const wx2 = u - sa * (d / 2 + 0.03), wz2 = v + ca * (d / 2 + 0.03);
    rotBoxL(wx2, wz2, 0.6, 0.04, h * 0.36, 0.5, th, C(PAL.paveD));
    rotBoxL(wx2, wz2, 0.5, 0.02, h * 0.4, 0.38, th, C(PAL.glowCool), batch.detail.glow);
  }

  /* 垃圾桶 / 水桶 / 木箱 */
  function binAt(u, v, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), 0.5)) return;
    if (!fits(u,v,.66,.66,1.04)||!roomFor(WX(u,v),WZ(u,v),.35,'bin'))return;
    const c = C(opt.col || PAL.metalB);
    const owner=CITYPARTS.current();
    if(owner?.type==='bin')owner.sourceKind='trash';
    const rim=shade(c,.58);
    const x=WX(u,v),z=WZ(u,v);
    // Keep the existing foot, opening and cover clearances for collection.
    cylL(u,v,.29,0,.07,rim,proxy);
    cylL(u,v,.27,.07,.62,c,proxy);
    cylL(u,v,.28,.69,.14,shade(c,.22),null,12);
    for(const side of [-1,1])bxC(u+side*.25,v,.05,.12,.69,.14,c);
    cylL(u,v,.31,.83,.07,rim,null,16);
    bxC(u,v,.17,.06,.90,.045,c);
    for(const side of [-1,1])bxC(u,v+side*.27,.15,.018,.42,.12,C(PAL.white),proxy);
    const fittings=batch.fittings??=new FixtureInstances();
    fittings.place(KerbModels.model('litterBin'),x,0,z,1.044,.96,1.044,batch.plot.t?Math.PI/2:0,null,owner);
    CITYPARTS.bounds(owner,x,0,z,.62,.945,.62);
  }
  function barrelAt(u, v, opt) {
    opt = opt || {};
    if(!fits(u,v,.76,.76,.84)||!roomFor(WX(u,v),WZ(u,v),.37,'barrel'))return;
    const owner=CITYPARTS.current();
    if(owner?.type==='barrel')owner.type=opt.water?'waterBarrel':'woodTub';
    const c = C(opt.col || PAL.woodB);
    cylL(u, v, 0.34, 0, 0.78, c, null, 8);
    cylL(u, v, 0.37, 0.18, 0.07, C(PAL.metalD), null, 8);
    cylL(u, v, 0.37, 0.58, 0.07, C(PAL.metalD), null, 8);
    cylL(u, v, 0.3, 0.78, 0.04, C(opt.water ? PAL.water : PAL.soilC), null, 8);
  }
  function crateAt(u, v, s, col) {
    if(!fits(u,v,s,s,s*.86)||!roomFor(WX(u,v),WZ(u,v),s*.54,'crate'))return;
    const timber=C(col||PAL.woodL),end=C(PAL.woodB);
    bxC(u,v,s,s,0,s*.8,shade(timber,.67));
    bxC(u,v,s*.86,s*.86,s*.8,s*.05,end);
    const x=WX(u,v),z=WZ(u,v),B=batch.detail.solid;
    for(let j=0;j<4;j++){
      const a=j*Math.PI*.5,dx=Math.cos(a),dz=Math.sin(a);
      const at=(t,y,d)=>[x+s*(dz*t+dx*d),s*y,z+s*(-dx*t+dz*d)];
      const face=(l,r,b,t,d,c)=>quad(B,at(l,b,d),at(r,b,d),at(r,t,d),at(l,t,d),c);
      for(let i=0;i<3;i++)face(-.445,.445,.068+i*.226,.28+i*.226,.503,shade(timber,.91+i*.068));
      for(const u of [-.455,.455])face(u-.044,u+.044,.016,.785,.512,end);
      const w=j*.21-.414;
      quad(B,[x+w*s,.853*s,z-.423*s],[x+w*s,.853*s,z+.423*s],
        [x+(w+.198)*s,.853*s,z+.423*s],[x+(w+.198)*s,.853*s,z-.423*s],shade(timber,.94+.09*(j%2)));
    }
  }

  /* 自行车：两轮 + 车架 + 车把（0.5 格级小件） */
  function bikeAt(u, v, theta) {
    if (apronCircle(WX(u, v), WZ(u, v), 0.9)) return;
    if(!fits(u,v,1.66,.45,1.1,theta)||!roomFor(WX(u,v),WZ(u,v),.76,'bike'))return;
    const ca = Math.cos(theta), sa = Math.sin(theta);
    function P(a) { return [u + ca * a, v + sa * a]; }
    const dark=C(PAL.metalD),steel=C(PAL.metal),rubber=shade(C('#18242c'),.84);
    rubber.finish=SURFACE3.codes.rubber;
    const x=WX(u,v),z=WZ(u,v),dx=batch.plot.t?sa:ca,dz=batch.plot.t?ca:sa;
    const paint=[PAL.red,PAL.yellow,PAL.teal,PAL.blue][Math.floor(hash2(31*x,37*z)*4)];
    const frame=shade(C(paint),1);
    frame.finish=SURFACE3.codes.gloss;
    const bike=CITYPARTS.current();
    if(bike?.type==='bike')bike.framePaint=paint;
    for(const [t,w,d,low,h,turn] of [[0,1.02,.06,.42,.06,0],[-.18,.72,.05,.6,.05,.32],
        [.34,.5,.05,.5,.42,-.08],[.55,.42,.04,.98,.05,Math.PI/2],[-.32,.26,.12,1.02,.07,0],[.6,.26,.2,.78,.2,0]])
      rotBoxL(...P(t),w,d,low,h,theta+turn,frame,proxy);
    const B=batch.detail.solid,fine=batch.detail.close;
    const pt=(a,y,b=0)=>[x+dx*a-dz*b,y,z+dz*a+dx*b];
    function pipe(col,r,a,b,bucket=B,sides=5,caps=false){
      const A=new THREE.Vector3(...pt(...a)),D=new THREE.Vector3(...pt(...b)).sub(A);
      const N=new THREE.Vector3().crossVectors(D,Math.abs(D.y)>.92*D.length()?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).normalize();
      const V=new THREE.Vector3().crossVectors(D,N).normalize();
      let p,q;
      for(let i=0;i<=sides;i++){
        const t=TAU*i/sides,k=A.clone().addScaledVector(N,r*Math.cos(t)).addScaledVector(V,r*Math.sin(t));
        const s=k.toArray(),e=k.add(D).toArray();
        if(i){
          quad(bucket,p,s,e,q,col);
          if(caps){
            tri(bucket,A.toArray(),s,p,col);
            tri(bucket,pt(...b),q,e,col);
          }
        }
        p=s;q=e;
      }
    }
    const crank=[-.07,.318],saddle=[-.262,.859],head=[.378,.778];
    for(const s of [-1,1]){
      const a=.52*s;
      const wheel=(t,r,b)=>pt(a+r*Math.cos(t),.315+r*Math.sin(t),b);
      let last;
      const arcs=40;
      for(let i=0;i<=arcs;i++){
        const t=i*TAU/arcs;
        const rim=[wheel(t,.26,-.014),wheel(t,.288,-.024),wheel(t,.309,-.016),
          wheel(t,.315,0),wheel(t,.309,.016),wheel(t,.288,.024),wheel(t,.26,.014),wheel(t,.26,-.014)];
        if(i)for(let j=0;j<7;j++)quad(j===6?fine:B,last[j],last[j+1],rim[j+1],rim[j],j===6?steel:rubber);
        if(i>2&&i<=18){
          const start=t-TAU/arcs;
          quad(fine,wheel(start,.341,-.039),wheel(t,.341,-.039),wheel(t,.341,.039),wheel(start,.341,.039),dark);
          for(const b of [-.039,.039])quad(fine,wheel(start,.341,b),wheel(t,.341,b),
            wheel(t,.326,b),wheel(start,.326,b),steel);
        }
        if(i){
          // Bright rim lips on both sides of the tyre. The spokes alternate hub flanges.
          for(const side of [-1,1]){
            const start=t-TAU/arcs,b=.019*side;
            const ends=side>0?[start,t]:[t,start];
            quad(fine,wheel(ends[0],.261,b),wheel(ends[0],.274,b),
              wheel(ends[1],.274,b),wheel(ends[1],.261,b),steel);
          }
        }
        if(i&&i%2===0){
          const side=i%4?.019:-.019,angle=t+(i%4?.53:-.53);
          quad(fine,wheel(angle-.09,.035,-side),wheel(angle+.09,.035,-side),
            wheel(t+.009,.264,side),wheel(t-.009,.264,side),steel);
        }
        last=rim;
      }
      pipe(steel,.028,[a,.315,-.056],[a,.315,.056],B,10);
      for(const k of [-1,1]){
        pipe(dark,.041,[a,.315,.026*k],[a,.315,.034*k],fine,12,true);
        pipe(steel,.02,[a,.315,.051*k],[a,.315,.069*k],fine,6,true);
        pipe(steel,.006,[a,.315,.046*k],[a-.283,.494,.038*k],fine,4);
        pipe(steel,.006,[a,.315,.046*k],[a+.267,.516,.038*k],fine,4);
        pipe(steel,.008,[.52,.315,.046*k],[.667,.76,.083*k],fine,4);
        pipe(dark,.007,[.476,.765,.078*k],[.471,.928,.117*k],fine,4);
        pipe(dark,.01,[.472,.928,.117*k],[.472,.928,0],fine,6);
      }
      for(const k of [-1,1]){
        const axle=[a,.315,k*.047];
        if(s===1)pipe(frame,.018,axle,head);
        else{pipe(dark,.012,axle,saddle);pipe(dark,.014,axle,crank);}
      }
      pipe(rubber,.026,[.453,.997,.128*s],[.437,.997,.224*s],B,6,true);
      pipe(steel,.008,[-.718,.709,.064*s],[-.347,.709,.064*s],fine,4);
      pipe(dark,.009,[-.52,.315,.049*s],[-.704,.707,.064*s],fine,4);
      pipe(dark,.008,[.43,.964,.132*s],[.314,.937,.124*s],fine,4);
      pipe(rubber,.006,[.314,.937,.124*s],[.255,.824,.082*s],fine,3);
      pipe(rubber,.006,[.255,.824,.082*s],[.392,.71,.043*s],fine,3);
      pipe(steel,.016,[.371,.992],[.453,.997,.157*s]);
      pipe(steel,.015,[-.07,.318,.063*s],[-.07,.318+.125*s,.063*s],fine);
      pipe(rubber,.024,[-.07,.318+.125*s,.063*s],[-.07,.318+.125*s,.147*s],fine);
      pipe(steel,.014,[-.34,.948,.043*s],[-.17,.948,.018*s],fine);
      for(let j=0;j<5;j++){
        const t=.485+j*.055;
        pipe(dark,.006,[t,.761,s*.079],[t,.927,s*.117],j===0||j===4?B:fine,4);
      }
      pipe(dark,.012,[.472,.928,s*.117],[.721,.928,s*.117]);
      pipe(dark,.009,[.477,.766,s*.08],[.71,.766,s*.08]);
      pipe(dark,.006,[.474,.842,s*.103],[.714,.842,s*.103],fine,4);
      for(let i=0;i<3;i++)pipe(dark,.006,[.711,.766,s*i*.029],[.721,.928,s*i*.039],fine,4);
      pipe(dark,.011,[.721,.928,s*.117],[.721,.928,0]);
    }
    pipe(frame,.027,crank,head);pipe(frame,.023,crank,saddle);pipe(frame,.022,saddle,head);
    pipe(steel,.017,saddle,[-.293,.967]);
    // Wide rear saddle tapering to a narrow nose. The underside rests on both seat rails.
    let previous;
    for(const [a,y,w,h] of [[-.37,.98,.046,.019],[-.338,.983,.084,.036],
        [-.276,.98,.081,.033],[-.211,.974,.043,.025],[-.145,.97,.023,.021]]){
      const ring=[];
      for(let j=0;j<8;j++){
        const t=j*TAU/8;
        ring.push(pt(a,y+h*Math.sin(t),w*Math.cos(t)));
      }
      for(let j=0;j<8;j++){
        const k=(j+1)%8;
        if(previous)quad(B,previous[j],ring[j],ring[k],previous[k],rubber);
        else tri(B,pt(a,y),ring[j],ring[k],rubber);
        if(a===-.145)tri(B,pt(a,y),ring[k],ring[j],rubber);
      }
      previous=ring;
    }
    for(let i=0;i<4;i++)pipe(dark,.008,[-.716+i*.117,.709,-.065],[-.716+i*.117,.709,.065],fine,4);
    pipe(C(PAL.red),.032,[-.733,.686],[-.709,.686],fine,8,true);
    pipe(steel,.035,[.412,.987,.094],[.412,1.035,.094],fine,8,true);
    pipe(dark,.036,[.698,.748],[.735,.748],fine,8,true);
    pipe(C(PAL.glowWarm),.028,[.732,.748],[.746,.748],fine,8,true);
    pipe(steel,.023,[.407,.671],[.369,1.003]);
    pipe(dark,.019,[.371,.759],[.694,.759]);
    pipe(dark,.039,[-.07,.318,-.053],[-.07,.318,.053],fine,12,true);
    const link=(i,r,b)=>[-.07+r*Math.cos(i*TAU/24),.318+r*Math.sin(i*TAU/24),b];
    for(let i=0;i<24;i++){
      quad(fine,pt(...link(i,.064,.051)),pt(...link(i,.084,.051)),
        pt(...link(i+1,.084,.051)),pt(...link(i+1,.064,.051)),steel);
      if(i%4===0)pipe(steel,.009,link(i,.026,.05),link(i,.07,.05),fine,4);
    }
    for(const side of [-1,1]){
      pipe(steel,.029,[-.07,.318,side*.053],[-.07,.318,side*.066],fine,8,true);
      pipe(dark,.013,[-.07,.318,side*.066],[-.07,.318,side*.073],fine,6,true);
    }
    for(const s of [-1,1])pipe(rubber,.006,[-.52,.315+s*.038,.048],[-.07,.318+s*.082,.048],fine,4);
    pipe(dark,.014,[-.138,.31],[-.164,.008,.192]);
    return true;
  }
  /* 竖立圆环（车轮）：沿 dir 的垂直平面内、以 across 为法线 */
  function vRing(cu, cv, dirX, dirZ, r0, r1, y, col) {
    const r=(r0+r1)/2,t=(r0-r1)/2,path=[];
    for(let i=0;i<=16;i++){
      const a=TAU*i/16;
      path.push([r*Math.cos(a),y+r0+r*Math.sin(a),0]);
    }
    kit.model(cu,cv,Math.atan2(dirZ,dirX)).rail(col,t,path,8);
  }
  // 在进入合批绘制器之前保留每个独立物件的身份。
  vRing=CITYPARTS.wrap('park','ring',vRing);
  treeAt=CITYPARTS.wrap('park','tree',treeAt);
  shrubAt=CITYPARTS.wrap('park','shrub',shrubAt);
  flowerDrift=CITYPARTS.wrap('park','flowers',flowerDrift);
  flowersAt=CITYPARTS.wrap('park','flowers',flowersAt);
  flowerBox=CITYPARTS.wrap('park','fixture',flowerBox);
  benchAt=CITYPARTS.wrap('park','bench',benchAt);
  lampAt=CITYPARTS.wrap('park','lamp',lampAt);
  parkLampAt=CITYPARTS.wrap('park','parkLamp',parkLampAt);
  hedgeSeg=CITYPARTS.wrap('park','hedgeSeg',hedgeSeg);
  fenceSeg=CITYPARTS.wrap('park','fenceSeg',fenceSeg);
  chainFence=CITYPARTS.wrap('park','chainFence',chainFence);
  umbrellaAt=CITYPARTS.wrap('park','umbrella',umbrellaAt);
  cafeTableAt=CITYPARTS.wrap('park','cafeTable',cafeTableAt);
  stallAt=CITYPARTS.wrap('park','stall',stallAt);
  stringLights=CITYPARTS.wrap('park','stringLights',stringLights);
  lightPoles=CITYPARTS.wrap('park','lightPoles',lightPoles);
  kioskAt=CITYPARTS.wrap('park','kiosk',kioskAt);
  bedAt=CITYPARTS.wrap('park','bed',bedAt);
  cropAt=CITYPARTS.wrap('park','fixture',cropAt);
  shedAt=CITYPARTS.wrap('park','shed',shedAt);
  binAt=CITYPARTS.wrap('park','bin',binAt);
  barrelAt=CITYPARTS.wrap('park','barrel',barrelAt);
  crateAt=CITYPARTS.wrap('park','crate',crateAt);
  bikeAt=CITYPARTS.wrap('park','bike',bikeAt);
  return {barrelAt, bedAt, flowerBox, finishCrowns, benchAt, bikeAt, binAt, cafeTableAt, chainFence, crateAt, fenceSeg, flowerDrift, flowersAt,
    hedgeSeg, kioskAt, lampAt, lightPoles, marketService, parkLampAt, shedAt, shrubAt, stallAt,
    treeAt, umbrellaAt, vRing, cropAt};
}
