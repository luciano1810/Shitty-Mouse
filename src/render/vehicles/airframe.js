// Original 76-seat regional jet. The static and taxiing versions share
// profile curves, livery, door lines, landing gear and wing attachment points.
// All dimensions are metres. +z points aft. Walking floor is y = 0.
const TIDE_JET=(()=>{
  const {PI,frame:localFrame}=TIDE_KIT;
  const teal=0x19787e,blue=0x14435d,aqua=0x42ccb4,white=0xe4ebeb,trim=0x9badb7,
    rubber=0x20252d,cold=0x7492a0,light=0xffefc4;
  const floor=4.8-TIDE_T1.drop;
  // The apron and moving aircraft share the actual intake lip, in metres.
  const engine={x:4.745,y:-1.349,z:-.495,lip:-1.47},parked=[];
  function ring(k,spans,a,b,tint,n=12,material='gloss',aspect=1.052){
    const coord=[],index=[],normals=[];
    // Ribbon boundaries share the profile tangent, even where adjacent
    // livery bands use different angular subdivisions. Keep intake winding.
    const normal=new THREE.Vector3();
    for(const [i,[z,r,c]] of spans.entries()){
      const prev=spans[Math.max(0,i-1)],next=spans[Math.min(spans.length-1,i+1)];
      const dz=next[0]-prev[0],dr=next[1]-prev[1],dc=next[2]-prev[2];
      for(let j=0;j<=n;j++){
        const t=a+(b-a)*j/n,x=Math.cos(t),y=Math.sin(t);
        coord.push(r*x,c+r*aspect*y,z);
        normal.set(aspect*x*dz,y*dz,-aspect*dr-y*dc).normalize();
        normals.push(normal.x,normal.y,normal.z);
      }
    }
    for(let i=1;i<spans.length;i++)for(let j=0;j<n;j++){
      const l=(i-1)*(n+1)+j,h=l+n+1;
      index.push(l,l+1,h,h,l+1,h+1);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(coord,3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    geo.setIndex(index);
    k.piece(geo,new THREE.Matrix4(),tint,material);
  }
  // Each bay spans exactly one seat pitch. Interior and exterior reveals
  // converge at the same pane and use the same curved panel perimeter.
  const windows=new Map(),liner=1.652,ivory=0xe9e7d9;
  const pane=[1.642,.103,.142],centre=.3785;
  const blind=[1.618,.104,.145],blindOutside=0x91a9b0;
  const sillX=pane[0]*Math.cos(centre+pane[1])-.03;
  const sillY=.65+pane[0]*1.052*Math.sin(centre-pane[1])-.04;
  function belowSill(eye,g){
    const t=TIDE_SITE.terminal,x=Math.abs(eye.x-t.x0-g.axis),z=eye.z-t.y0,y=eye.y-floor;
    if(z<=63||z>=82||x>=1.1||y<=.03||y>=2.1)return false;
    // The upper, outboard corner of a conservative pod envelope also
    // encloses every wheel and axle. At the closest possible glass, even
    // this ray must pass beneath the opening. Keep the wing and pylon.
    const radius=.9,reach=engine.x+radius,high=engine.y+radius;
    return y+(high-y)*(sillX-x)/(reach-x)<sillY;
  }
  function windowBay(k,side,z,inside=false){
    const key=inside?side*2:side;
    if(!windows.has(key)){
      const pieces=[];
      const layer=(profiles,c,finish,cap=false)=>{
        const p=[],idx=[],n=16;
        for(const [i,[r,h,w]] of profiles.entries()){
          for(let j=0;j<n;j++){
            const a=PI/4+2*PI*j/n,u=Math.cos(a),v=Math.sin(a);
            const round=x=>Math.sign(x)*Math.pow(Math.abs(x),.695);
            // Match all four subdivisions of the blank panel at each end.
            const edge=x=>Math.round(2*x/Math.max(Math.abs(u),Math.abs(v)))*.5;
            const shape=w===.5?edge:round,t=centre+h*shape(v);
            p.push(side*r*Math.cos(t),.65+r*1.052*Math.sin(t),w*shape(u));
            const l=i*n+j,m=i*n+(j+1)%n;
            if(i)idx.push(l-n,m-n,l,l,m-n,m);
          }
        }
        if(cap){
          const r=profiles[0][0];
          const i=p.length/3;
          p.push(side*r*Math.cos(centre),.65+r*1.052*Math.sin(centre),0);
          for(let j=0;j<n;j++)idx.push(i,j,(j+1)%n);
        }
        // Mirroring X reverses winding. The liner faces the aisle, the
        // painted aircraft skin faces the apron. Both use single-sided paint.
        if(inside?side<0:side>0)idx.reverse();
        const geo=new THREE.BufferGeometry();
        geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
        geo.setIndex(idx);geo.computeVertexNormals();
        pieces.push({geo,c,finish});
        return geo;
      };
      if(inside){
        layer([[liner,.1495,.5],[1.645,.136,.193],[1.613,.122,.178]],ivory,'matte');
        layer([[1.613,.122,.178],[1.606,.108,.151]],0xb9c8c9,'gloss');
        // 不透明遮光板卡进窗套凹槽。正面沿机身曲率起伏，拉手位于下缘。
        layer([[1.606,.108,.151],blind],0x647982,'rubber');
        const lip=[1.613,.098,.135];
        layer([blind,lip],0xc6c7ba,'plastic');
        const face=layer([lip],0xebe6d5,'matte',true);
        const colors=[],pos=face.attributes.position;
        for(let j=0;j<pos.count;j++){
          const light=j===pos.count-1?1:.88+.065*Math.cos((j+2)*PI/8);
          colors.push(light,light,light);
        }
        face.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      }else{
        layer([[1.69,.1495,.5],[1.69,.132,.191],[1.679,.123,.179]],white,'gloss');
        layer([[1.679,.123,.179],[1.631,.111,.153],pane],trim,'metal');
        // 机坪和廊桥一侧，玻璃后仍有同一块关闭的遮光板。
        layer([pane,blind],0x3e535e,'rubber');
        layer([blind],blindOutside,'matte',true);
        layer([pane],0x74a7b7,'tint',true);
      }
      windows.set(key,pieces);
    }
    for(const {geo,c,finish} of windows.get(key)){
      k.piece(geo,new THREE.Matrix4().makeTranslation(0,0,z),c,finish);
    }
    if(inside){
      const t=centre-.069,roll=side*Math.atan(Math.tan(t)/1.052);
      const handle=(r,w,h,d,c)=>k.piece(FORM3.bevel(w,h,d,.004),
        localFrame(side*r*Math.cos(t),.65+r*1.052*Math.sin(t),z,0,0,roll),c,'plastic');
      handle(1.606,.012,.03,.112,0xa19e91);
      handle(1.597,.016,.017,.098,0xeeeade);
    }
  }
  function cabinLining(k,side){
    // Descending +Z stations turn the existing fuselage ribbons inward.
    // The upper and lower bands meet the ceiling and floor behind the bins
    // and kickboards. Leave the port boarding door clear from 59.66 to 61.34.
    const arc=(profile,a,b,n)=>ring(k,profile,side>0?a:PI-b,side>0?b:PI-a,ivory,n,'matte');
    const wall=(...z)=>z.map(v=>[v,liner,.65]);
    const crown=PI-2.156,contour=[[83.57,1.57,.696],...wall(82,63,side<0?61.34:59)];
    arc(contour,-.457,.229,6);
    arc(contour,.528,crown,4);
    arc([...contour.slice(0,3),...wall(59)],crown,1.229,3);
    arc(contour.slice(0,2),.229,.528,4);
    arc(contour.slice(2),.229,.528,4);
    if(side<0)arc(wall(59.66,59),-.457,crown,14);
    // Close the ledge behind the existing sill, following the taper aft.
    const ledge=[[1.49,61.59],[1.49,83.55],[1.566,83.55],[1.632,82],[1.632,61.59]];
    if(side<0)ledge.reverse();
    k.panel(ledge.map(([x,z])=>[x*side,.953,z]),[0,1,0],.036,ivory,'matte');
    for(let j=0;j<19;j++)windowBay(k,side,63.5+j,true);
  }
  function nacelle(k,color,simple){
    const n=simple?20:36;
    const shell=(profile,c,material)=>ring(k,profile.map(([z,r])=>[z,r,0]),0,2*PI,c,n,material,1);
    shell([[-1.258,.897],[-.98,.91],[-.31,.886],[.57,.809],[1.11,.694],[1.21,.672]],color,'gloss');
    shell([[-1.182,.744],[-1.362,.739],[-1.449,.763],[engine.lip,.814],[-1.423,.867],
      [-1.357,.89],[-1.258,.897]],pale,'metal');
    shell([[-1.06,.741],[-1.182,.744]],0x414a51,'metal');
    shell([[1.21,.672],[1.31,.664],[1.657,.546],[1.665,.505],[1.327,.509]],oldGrey,'metal');
    k.cyl(0,0,1.308,.518,.062,rubber,'metal',PI/2);
    k.cyl(0,0,1.58,.264,.518,0x353d43,'metal',PI/2,0,.31);
    k.cyl(0,0,-1.061,.75,.035,0x151b21,'metal',PI/2);
    if(!simple){
      // Bolted inner lip, dark acoustic lining and inspection bands on the pod.
      shell([[-1.12,.738],[-1.27,.736]],0x223038,'metal');
      shell([[-1.255,.899],[-1.228,.901]],0x455867,'metal');
      shell([[-1.216,.902],[-1.167,.905]],0xc68838,'gloss');
      shell([[-.317,.889],[-.292,.887]],0x304354,'metal');
      for(let i=0;i<24;i++){
        const a=i*2*PI/24;
        k.cyl(.813*Math.cos(a),.813*Math.sin(a),-1.469,.012,.008,0x53616b,'metal',PI/2);
      }
    }
    if(!simple)for(let i=0;i<19;i++){
      const a=2*PI*i/19;
      const blade=[[.122,.09,-1.18],[.34,.135,-1.17],[.724,.356,-1.098],
        [.729,.512,-1.145],[.355,.367,-1.213],[.122,.347,-1.227]]
        .map(([r,t,z])=>[r*Math.cos(a+t),r*Math.sin(a+t),z]);
      k.panel(blade,[0,0,1],.013,i%2?0x465863:0x586773,'metal');
      k.beam(blade[0],blade[1],.008,0xa2afb3);
      k.beam(blade[1],blade[2],.008,0xa2afb3);
    }
    if(!simple)shell([[-1.422,.012],[-1.387,.067],[-1.367,.084]],0xffc451,'gloss');
    shell([[-1.415,.011],[-1.37,.075],[-1.278,.131],[-1.165,.162],[-1.062,.17]],cold,'metal');
  }
  function sweptWing(k,side){
    // The leading edge, curved upper skin and trailing edge share a single
    // profile that gets thinner and rises towards the navigation light.
    const spans=[[1.12,-.55,-1.14,5.372,.348],[5.31,-.426,.413,4.734,.268],
      [9.7,.074,2.72,5.418,.173],[13.9,.687,5.108,6.406,.107],[14.385,.89,5.84,6.547,.073]];
    const cross=[[0,0],[.021,.364],[.138,.592],[.358,.64],[.691,.368],[.985,.061],
      [1,-.02],[.74,-.177],[.26,-.333],[.041,-.242]];
    const p=[],indices=[],n=cross.length;
    for(let i=0;i<spans.length;i++){
      const [x,y,lo,hi,h]=spans[i];
      for(let j=0;j<n;j++){
        const [u,v]=cross[j];
        p.push(side*x,y+v*h,lo+u*(hi-lo));
        const a=i*n+j,b=i*n+(j+1)%n;
        if(i)indices.push(a-n,b-n,a,a,b-n,b);
      }
      if(i===spans.length-1)for(let j=2;j<n;j++)indices.push(i*n,i*n+j-1,i*n+j);
      if(i){
        const point=(at,j)=>p.slice(3*(at*n+j),3*(at*n+j+1));
        k.beam(point(i-1,0),point(i,0),h*.187,pale);
        k.beam(point(i-1,4),point(i,4),.011,oldGrey);
        if(i<spans.length-1)k.beam(point(i,4),point(i,5),.011,oldGrey);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    k.piece(geo,new THREE.Matrix4(),0xb9c5ca,'metal');
  }
  // 滑行、停机与断裂的轮组都以同一轮轴为基准。横截面保留胎肩、侧壁和轮圈凹槽。
  const gearStock=new Map();
  function landingWheel(kit,x,z,r,width){
    let stock=gearStock.get(r);
    if(!stock){
      const spin=rows=>new THREE.LatheGeometry(rows.map(([u,v])=>new THREE.Vector2(r*u,width*v)),20);
      const tire=spin([[.45,-.475],[.74,-.50],[.88,-.46],[.961,-.37],[1,-.239],[1,.239],
        [.961,.37],[.88,.46],[.74,.50],[.45,.475]]);
      const rim=spin([[.01,-.54],[.179,-.54],[.219,-.476],[.354,-.439],[.39,-.512],[.47,-.512],
        [.47,.512],[.39,.512],[.354,.439],[.219,.476],[.179,.54],[.01,.54]]);
      const disc=spin([[.202,-.484],[.338,-.463],[.338,.463],[.202,.484]]);
      stock={tire,rim,disc};gearStock.set(r,stock);
    }
    const at=()=>localFrame(x,-floor+r,z,0,0,PI/2);
    kit.piece(stock.tire,at(),rubber,'rubber');
    kit.piece(stock.rim,at(),0xced5d1,'metal');
    kit.piece(stock.disc,at(),0x435361,'metal');
  }
  function airframe(k,color=teal,open=false,simple=false,parts=null){
    const gear=parts?.gear||k;
    // The wreck uses these same profiles and window positions. Separate
    // batches pivot about each section's own centre once the joints fail.
    const noseKit=parts?.nose||k,aft=parts?.aft||k,tail=parts?.tail||k;
    if(open){
      const {origin,yaw}=TIDE_SITE.terminal;
      const frame=new THREE.Matrix4().makeRotationY(-yaw).setPosition(origin[0],0,origin[1]);
      parked.push({owner:k.owner,matrix:frame.multiply(k.matrix)});
    }
    function hull(rings,section=k){
      ring(section,rings,-.415,PI+.415,white,25);
      ring(section,rings,PI+.415,PI+.505,aqua,3);
      ring(section,rings,PI+.505,2*PI-.415,color,14);
    }
    const nose=[[-14.7,.009,.13],[-14.5,.46,.13],[-13.91,.823,.176],[-13.21,1.129,.31],
      [-12.36,1.409,.53],[-11.65,1.533,.591],[-10.65,1.658,.63],[-9.34,1.69,.65]];
    if(open){
      // Continuous glazing at the front, with the same lower hull as the taxiing model.
      hull(nose.slice(0,4));
      const arc=nose.slice(3,7);
      ring(k,arc,-.415,.31,white,6);
      ring(k,arc,PI-.31,PI+.415,white,6);
      ring(k,arc,.31,PI-.31,0x88adae,18,'glass');
      ring(k,arc,PI+.415,PI+.505,aqua,3);
      ring(k,arc,PI+.505,2*PI-.415,color,14);
      hull(nose.slice(6));
    }else{
      hull(nose,noseKit);
      // On the closed model the flat cabin panes sit inside the curved shell.
      // Follow the skin from the brow to the side windows instead.
      function glazing(left,right,lo,hi,tint){
        const cut=z=>{
          const i=nose.findIndex(v=>v[0]>=z),a=nose[i-1],b=nose[i];
          const f=(z-a[0])/(b[0]-a[0]);
          return [z,a[1]+(b[1]-a[1])*f+.035,a[2]+(b[2]-a[2])*f];
        };
        const rows=[cut(left),...nose.filter(v=>v[0]>left&&v[0]<right).map(v=>cut(v[0])),cut(right)];
        for(const side of [-1,1]){
          const a=side>0?lo:PI-hi,b=side>0?hi:PI-lo;
          ring(noseKit,rows,a,b,tint,Math.ceil((b-a)*9));
        }
      }
      glazing(-13.45,-12.57,.877,1.54,0x213944);
      glazing(-13.02,-12.14,.663,.855,0x2c5465);
      glazing(-12.48,-11.62,.412,.643,0x1a3746);
      glazing(-11.57,-10.79,.339,.611,0x21455a);
    }
    const entry=[[-9.34,1.69,.65],[-7.66,1.69,.65]];
    if(!open)hull(entry,noseKit);
    else{
      ring(k,entry,-.415,2.156,white,18);
      ring(k,entry,3.534,3.646,aqua,2);
      ring(k,entry,3.646,2*PI-.415,color,14);
    }
    const body=[[-7.66,1.69,.65],[13.1,1.69,.65]];
    if(parts?.aft){
      const splice=[4,1.69,.65];
      hull([body[0],splice]);hull([splice,body[1]],aft);
    }else if(!open)hull(body);
    else{
      ring(k,body,.528,PI-.528,white,18);
      ring(k,body,PI-.229,PI+.415,white,5);
      ring(k,body,-.415,.229,white,5);
      ring(k,body,PI+.415,PI+.505,aqua,3);
      ring(k,body,PI+.505,2*PI-.415,color,14);
    }
    hull([[13.1,1.69,.65],[14.44,1.636,.692],[16.3,1.33,.891],
      [18.1,.914,1.163],[19.93,.397,1.493],[20.61,.104,1.556]],tail);
    for(const side of [-1,1]){
      // Panes visible from inside the parked aircraft.
      if(open)k.panel([[.048*side,1.21,-13.056],[.815*side,1.11,-12.731],[.856*side,1.523,-11.919],
        [.055*side,1.799,-12.167]],[0,.45,-.89],.087,0x85b8cb,'glass');
      if(open)k.panel([[.829*side,1.108,-12.714],[1.39*side,1.091,-11.604],[1.42*side,1.353,-10.78],
        [1.13*side,1.653,-10.87],[.879*side,1.578,-11.901]],[side,0,-.4],.052,blue,'glass');
      const c=side*1.676;
      if(open)for(const [a,b] of [[-7.66,-6],[13,13.1]])
        ring(k,[[a,1.69,.65],[b,1.69,.65]],side>0?.229:PI-.528,side>0?.528:PI-.229,white,4);
      for(let j=0;j<19;j++){
        const z=j-5.5;
        if(open){
          windowBay(k,side,z);
        }else{
          const bay=z>4?aft:k;
          bay.ellipse(c*.947,1.283,z,.108,.454,.316,trim,'metal',0,0,side*.369);
          bay.ellipse(c*.962,1.283,z,.095,.357,.226,blindOutside,'pane',0,0,side*.369);
        }
      }
      // Emergency outlines, door hinges and polished leading edges.
      for(const z of side<0&&open?[13.5]:[-8.5,13.5]){
        const door=z<0?noseKit:tail;
        for(const f of [-1,1])door.box(c,.731,z+f*.52,.038,1.69,.028,trim);
        door.box(c,.821,z,.057,.066,.245,0xbe7032);
      }
      // Swept wing spar with a genuinely tapered, upswept winglet.
      const wing=parts?.wings?.[side]||k;
      sweptWing(wing,side);
      wing.panel([[13.9*side,.69,5.11],[14.53*side,2.173,5.891],[14.634*side,2.16,6.529],
        [14.392*side,.89,6.54]],[side,0,0],.091,color);
      wing.ellipse(side*14.38,.906,6.052,.131,.131,.213,side===-1?0xf34333:0x54f7b1,'emit');
      tail.panel([[.11*side,3.09,14.31],[5.312*side,3.406,17.99],[5.37*side,3.445,19.332],
        [.054*side,3.12,17.411]],[0,1,0],.163,white);
      for(let j=0;j<3;j++){
        const x=4.682+j*2.525;
        wing.ellipse(x*side,-.373+j*.245,4.7+j*.585,.311,.234,1.85,cold,'metal');
      }
      const e=engine.x*side;
      wing.box(e,-.72,.37,.389,1.02,1.576,trim,'metal',0,-.29);
      const pod=parts?.pods?.[side]||wing;
      pod.at(e,engine.y,engine.z,0,()=>nacelle(pod,color,simple));
      const x=side*2.91;
      const axle=parts?.axles?.[side]||gear;
      axle.cyl(x,-1.676,2.029,.095,2.322,trim);
      axle.cyl(x,-1.754,2.029,.147,1.139,oldGrey);
      axle.cyl(x,-floor+.449,2.029,.119,.681,oldGrey,'metal',0,PI/2);
      axle.beam([x,-2.598,2.038],[x,-2.367,2.292],.039,pale);
      axle.beam([x,-2.367,2.292],[x,-2.122,2.038],.039,pale);
      axle.beam([x,-2.454,2.029],[side*1.409,-.67,1.167],.073,trim);
      for(const v of [-1,1])landingWheel(axle,x+v*.229,2.029,.449,.319);
      landingWheel(gear,.163*side,-9.572,.304,.191);
      if(!simple&&!parts?.nose)k.sign(1.7*side,.549,-3.84,5.662,.615,'潮湾航空   TIDE AIR','',
        side*PI/2,'#edf3f1','#116065',null);
    }
    gear.cyl(0,-2,-9.572,.103,1.988,trim);
    gear.cyl(0,-floor+.304,-9.572,.075,.43,pale,'metal',0,PI/2);
    gear.beam([0,-2.702,-9.572],[0,-1.054,-8.462],.057,pale);
    tail.panel([[0,1.975,11.935],[0,7.119,16.143],[0,7.092,18.591],[0,1.739,18.86]],
      [1,0,0],.279,color);
    for(const side of [-1,1]){
      tail.panel([[.151*side,3.418,14.509],[.151*side,6.517,16.79],[.151*side,4.161,16.384],
        [.151*side,3.56,17.912]],[side,0,0],.034,white);
      tail.beam([.167*side,3.193,14.124],[.167*side,3.193,18.14],.053,aqua);
    }
    k.ellipse(0,2.428,-.244,.163,.173,.199,0xff5241,'emit');
  }
  const oldGrey=0x6a7e89,pale=0xc1cbd2;
  // Coordinate system shared by scene geometry and the collision layer.
  function baggageRamp(k,g){
    const r=TIDE_T1.ramp,x=g.x-r.offset,a=r.toe,b=r.top;
    const low=TIDE_T1.deck(a,x),high=-TIDE_T1.drop,left=x-r.half,right=x+r.half;
    const run=b-a,angle=Math.atan2(high-low,run),length=Math.hypot(high-low,run);
    // The belt and its contact surface are the very same incline.
    k.at(x,(low+high)/2,(a+b)/2,0,()=>{
      k.box(0,-.09,0,2*r.half,.18,length,trim,'metal');
      k.box(0,-.013,0,1.91,.026,length,rubber,'rubber');
      for(let i=0;i<36;i++)k.box(0,.002,(i-17.5)*length/36,1.82,.004,.029,cold,'metal');
      for(const s of [-1,1]){
        k.box(s*.885,.004,0,.067,.006,length,0xf3b851);
        k.box(s*r.half,.128,0,.111,.286,length,blue,'metal');
      }
    },-angle);
    for(const side of [-1,1]){
      const u=x+side*r.half;
      for(let i=0;i<=6;i++){
        const v=a+run*i/6,y=TIDE_T1.deck(v,x);
        k.box(u,y+.53,v,.089,1.06,.09,trim,'metal');
        if(i>0)k.box(u,(y+low)/2,v,.108,y-low,.139,blue,'metal');
      }
      for(const h of [.57,1.04])k.beam([u,low+h,a],[u,high+h,b],.045,white);
      k.box(u,low+1.31,a,.114,2.62,.12,blue,'metal');
    }
    TIDE_FITTINGS.signBoard(k,'行李   ↑   '+g.id+' 号机位',g.flight+'   /   BAGGAGE',x,low+2.47,a,2.94,.63);
    const edge=g.x-1.26,end=61.6;
    k.box((left+edge)/2,high-.09,60.5,edge-left,.18,end-b,cold,'metal');
    for(const [u,v,w,d] of [[left,60.5,.1,end-b],[(left+edge)/2,end,edge-left,.1],[(right+edge)/2,b,edge-right,.1]]){
      k.box(u,high+.52,v,w,1.04,d,blue,'metal');
      k.box(u,high+1.04,v,w,.062,d,white);
    }
    for(const z of [59.25,61.75])k.box(g.x-1.277,high+1.31,z,.128,2.62,.7,trim,'metal');
  }
  function bridge(k,g){
    baggageRamp(k,g);
    const x=g.x,top=TIDE_T1.landing,z0=42,z1=top-1.6,dy=TIDE_T1.drop;
    const run=z1-z0,len=Math.hypot(run,dy),z=(z0+z1)*.5,pitch=Math.atan2(dy,run);
    const posts=0x406373;
    k.at(x,-dy/2,z,0,()=>{
      k.box(0,-.108,0,2.722,.216,len+.036,0x536670,'metal');
      k.box(0,.004,0,2.397,.009,len,0x415b65,'cloth');
      k.box(0,2.703,0,2.819,.18,len+.166,white,'metal');
      k.box(0,2.582,0,.313,.064,len,posts,'metal');
      for(let i=0;i<8;i++){
        const v=len*((i+.5)/8-.5);
        k.box(0,2.543,v,.213,.025,len/8-.079,0xffedc0,'emit');
        if(i%2===1){
          // Flush sliding joints where the telescoping sleeves overlap.
          const joint=v-len/16;
          k.box(0,.012,joint,2.399,.007,.199,cold,'metal');
          for(const s of [-1,1])k.box(0,.017,joint+s*.061,2.393,.006,.029,rubber,'rubber');
          k.box(0,2.552,joint,2.624,.133,.136,white,'metal');
        }
      }
      for(const s of [-1,1]){
        k.box(1.287*s,1.36,0,.036,2.54,len,0x8bd0d3,'glass');
        k.box(1.279*s,.24,0,.111,.48,len,0xbcccd1,'metal');
        k.box(1.218*s,.09,0,.028,.158,len,posts,'metal');
        k.box(1.214*s,.386,0,.026,.061,len,teal,'metal');
        k.box(1.229*s,.489,0,.095,.027,len,pale,'metal');
        k.cyl(1.201*s,1.016,0,.036,len,pale,'metal',PI/2);
        k.box(1.091*s,.011,0,.054,.005,len,0xe2b851);
        k.box(1.157*s,.011,0,.037,.005,len,0x243a43);
        const n=8;
        for(let i=0;i<=n;i++){
          const v=-len*.5+i*len/n;
          k.box(1.31*s,1.31,v,.117,2.615,.113,posts,'metal');
          k.box(1.23*s,1.007,v,.126,.053,.059,posts,'metal');
          k.box(1.218*s,.283,v,.016,.23,.026,cold,'metal');
          if(i%2===1){
            k.box(1.214*s,1.339,v,.142,2.558,.128,white,'metal');
            k.box(1.196*s,.235,v,.055,.068,.174,light,'emit');
          }
          if(i<n){
            const d=i%2===1?1:-1;
            k.beam([1.327*s,1.414-d*1.142,v],[1.327*s,1.414+d*1.142,v+len/n],.053,posts,'metal',true);
          }
        }
      }
    },pitch);
    k.at(x,-dy,top,0,()=>{
      k.box(1.439,-.121,0,5.578,.246,3.226,0x526570,'metal');
      k.box(1.432,.005,0,5.222,.009,3.05,0x415b65,'cloth');
      k.box(1.435,2.687,0,5.635,.221,3.211,white,'metal');
      for(const s of [-1,1]){
        const start=s>0?-1.273:1.285;
        k.box((start+4.281)/2,1.295,s*1.51,4.281-start,2.579,.083,0x89baca,'glass');
        k.box((start+4.281)/2,.249,s*1.51,4.281-start,.498,.123,trim,'metal');
        k.box((start+4.281)/2,1.032,s*1.434,4.281-start,.054,.071,cold,'metal');
        k.box((start+4.281)/2,.386,s*1.443,4.281-start,.061,.025,teal,'metal');
        k.box(1.476,2.552,s*.566,4.465,.039,.124,light,'emit');
        k.box(2.061,.012,s*1.094,2.421,.005,.055,0xe2b851);
        k.box(.08,.013,s*.145,.486,.006,.083,0xf4d58b,'stone',s*.621);
        k.box(s*1.077,1.523,1.447,.043,2.088,.062,posts,'metal');
        for(let i=0;i<5;i++)k.box(3.708+i*.141,1.206,s*(1.488-i*.198),
          .125,2.409,.215,oldGrey,'cloth');
      }
      k.box(0,1.227,1.391,2.243,.769,.076,posts,'metal');
      k.sign(0,1.227,1.345,2.196,.728,'←   '+g.flight+'    '+g.to,'BOARDING    /    '+g.id,PI);
      k.box(4.437,2.31,0,.886,.32,2.46,oldGrey);
      k.box(4.278,-.043,0,.79,.089,1.65,trim,'metal');
      for(const s of [-1,1]){
        k.cyl(.058,-1.375,.79*s,.163,2.579,cold);
        for(const f of [-1,1])k.cyl(.054+f*.243,-floor+.377,.79*s,.377,.313,rubber,'rubber',0,PI/2);
      }
    });
    const pier=TIDE_T1.pier;
    k.cyl(x,(pier.top+pier.base)*.5,pier.z,.201,pier.top-pier.base,trim);
    k.box(x,-4.543,pier.z,2.24,.434,1.22,oldGrey);
  }
  // One two-digit plaque template per row shared between aircraft. Bake the
  // tiny strokes as faces rather than creating a canvas and mesh per light.
  const rowDigits=new Map();
  function rowMark(k,n,x,z,side){
    if(!rowDigits.has(n)){
      const pos=[],index=[],masks=[63,6,91,79,102,109,125,7,127,111];
      const strokes=[[0,1],[.5,.5],[.5,-.5],[0,-1],[-.5,-.5],[-.5,.5],[0,0]];
      for(let i=0;i<2;i++){
        const mask=masks[i?n%10:Math.floor(n/10)];
        for(let j=0;j<7;j++)if(mask&(1<<j)){
          const [u,v]=strokes[j],cx=(i-.5)*.043+u*.028,cy=v*.026;
          const a=u?.0031:.014,b=u?.012:.0031,l=pos.length/3;
          pos.push(cx-a,cy-b,0,cx+a,cy-b,0,cx+a,cy+b,0,cx-a,cy+b,0);
          index.push(l,l+1,l+2,l,l+2,l+3);
        }
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(index);
      g.computeVertexNormals();rowDigits.set(n,g);
    }
    k.box(x,1.813,z,.039,.106,.173,blue,'metal');
    k.piece(rowDigits.get(n),localFrame(x-side*.022,1.813,z,-side*PI/2),0xffffdc,'emit');
  }
  // 客舱的遮光板全部关闭。保留登机口和驾驶舱门，机体受损时停用整段遮挡。
  const sightByGate=new Map();
  function cabinSight(g,opening){
    const t=TIDE_SITE.terminal,x=t.x0+g.axis;
    let room=sightByGate.get(g.id);
    if(!room){
      const z=t.y0;
      const box=(a,b,c,d,e,f)=>new THREE.Box3(
        new THREE.Vector3(x+a,floor+b,z+c),new THREE.Vector3(x+d,floor+e,z+f));
      const ports=[];
      // 左舷的廊桥仍能透视，按真实弧面分段，保留顶部收窄的部分。
      const start=-.457,end=PI-2.156;
      for(let i=0;i<5;i++){
        const a=start+(end-start)*i/5,b=start+(end-start)*(i+1)/5;
        const left=-liner*Math.cos(Math.max(a,Math.min(0,b)))-.04;
        const right=-liner*Math.min(Math.cos(a),Math.cos(b))+.04;
        ports.push(box(left,.65+liner*1.052*Math.sin(a)-.04,59.64,
          right,.65+liner*1.052*Math.sin(b)+.04,61.36));
      }
      room={
        inside:box(-1.335,.065,62.04,1.335,1.54,82.91),
        // 抬高镜头时只接受过道中心，避开向内收拢的顶棚和尾锥。
        upper:box(-.73,1.54,62.04,.73,2.11,82.91),
        bounds:box(-1.82,-.22,58.42,1.82,2.55,83.95),
        ports,closedCount:ports.length,door:box(-.52,-.02,58.91,.52,2.02,59.09)
      };
      sightByGate.set(g.id,room);
    }
    // 驾驶舱门沿 -X 平移。只留下门扇退开后的空隙。
    if(opening>0){
      room.door.min.x=x+Math.max(-.52,.495-1.04*opening);
      room.ports[room.closedCount]=room.door;
    }else room.ports.length=room.closedCount;
    return room;
  }
  function cabin(k,p,g,record){
    const x=g.axis,base=-TIDE_T1.drop;
    aircraftCabinWalls(p,g,record);
    if(p.slabs)p.slabs.push(slabBox3(p.x0+x-1.6,p.y0+58.5,p.x0+x+1.6,p.y0+83.8,p.floorY+base+2.214,p.floorY+base+2.35));
    k.at(x,base,0,0,()=>{
      k.box(0,-.06,71.15,3.189,.122,25.427,0x20384b,'cloth');
      k.box(0,.008,72.6,.823,.012,21.78,0x2f4e61,'cloth');
      k.box(0,.008,60.38,3.139,.012,2.59,0x66818a,'stone');
      k.box(0,.014,61.697,3.06,.012,.056,cold,'metal');
      // A moulded liner has transverse joints at the bin pitch, not masonry courses.
      k.box(0,2.282,71.145,2.009,.136,25.247,0xf6f3e7,'matte');
      for(let j=0;j<=10;j++)k.box(0,2.213,62.392+j*2,1.37,.003,.012,0xbfc7c6,'rubber');
      const bin=FORM3.bevel(.648,.321,1.983,.046);
      for(const side of [-1,1]){
        cabinLining(k,side);
        k.box(side*.472,.011,72.5,.013,.007,22.1,0xeca95f,'emit');
        k.box(side*.404,.017,72.5,.011,.004,21.69,0x4a6b79,'cloth');
        for(const dx of [.805,1.336])k.box(side*dx,.014,72.5,.043,.027,19.575,cold,'metal');
        k.box(side*1.471,.493,72.555,.116,.968,21.922,ivory);
        k.box(side*1.402,.132,72.555,.056,.228,21.922,oldGrey,'metal');
        // 入口 59–62 米是廊桥到过道的横向通行区。行李架和服务条仅覆盖座位排。
        k.box(side*.943,1.945,72.7,.544,.291,20.644,trim,'metal',0,0,-.246*side);
        k.box(side*.568,2.089,71.431,.136,.069,24.162,0xffe6b6,'emit');
        k.section('sill','z',side*.888,1.782,72.645,.399,.073,20.45,0x9caeb2,'metal');
        for(let r=0;r<10;r++){
          k.at(side*.961,1.965,63.401+r*2,0,()=>{
            k.piece(bin,new THREE.Matrix4(),0xdfe5df,'gloss');
            k.box(-side*.324,-.073,0,.016,.07,.269,0x657c89,'metal');
            k.box(-side*.335,-.057,0,.026,.029,.205,pale,'metal');
            k.box(-side*.323,.032,0,.008,.018,1.83,0x388b90,'gloss');
            k.box(-side*.325,-.078,.098,.009,.011,.028,0x68c7a7,'matte');
          },0,-.246*side);
        }
        for(let i=0;i<19;i++){
          const z=63.5+i;
          k.box(side*1.46,.979,z,.159,.039,.388,0xd6e0e1,'gloss');
          k.box(side*.885,1.743,z,.285,.026,.39,0xc6cfca,'gloss');
          k.box(side*.885,1.726,z,.121,.018,.143,i%4?white:light,'emit');
          // Paired overhead air nozzles and a recessed service plate.
          for(const offset of [-.099,.099]){
            k.cyl(side*.885,1.724,z+offset,.036,.018,oldGrey,'metal');
            k.cyl(side*.885,1.713,z+offset,.023,.009,0x284459,'matte');
          }
          rowMark(k,i+1,side*.686,z,side);
        }
      }
      for(const side of [-1,1]){
        k.box(side*.501,1.011,59.126,.057,2.021,.073,0xe1e3dc,'gloss');
        k.box(side*.967,1.204,59.05,.849,.043,.028,teal,'metal');
        k.box(side*.884,.827,83.515,.097,1.57,.031,teal,'metal');
      }
      // Taper the rear bulkhead into the shoulder and tuck it above the
      // ceiling, keeping the WC plate and its original contact plane.
      const aft=[];
      for(const side of [1,-1])for(let i=0;i<=18;i++){
        const t=-.457+1.686*(side>0?i:18-i)/18;
        aft.push([side*1.584*Math.cos(t),.696+1.584*1.052*Math.sin(t),83.588]);
      }
      k.panel(aft,[0,0,1],.118,oldGrey,'stone');
      k.sign(0,1.642,83.505,.828,.26,'洗手间  WC','',PI);
      k.sign(0,1.865,61.947,1.022,.266,'← 出口   EXIT','',0,'#18584a','#f7fff6',null);
      k.sign(0,1.866,61.936,1.022,.266,'欢迎登机','WELCOME',PI,'#145a62','#fffffb',null);
    });
  }
  return {airframe,cabin,cabinSight,bridge,floor,engine,parked,belowSill};
})();
