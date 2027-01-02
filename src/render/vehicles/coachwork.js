// 车壳局部 +Z 朝前。车肩、轮眉和门板共用横向曲线，轮拱只切除下半段侧板。
function coachwork(parts){
  const {kind,body,trim,lights,tail,paint,black,steel,L,W,R,axles,belt,lightY,
  cabBack,topFront,truck,van,pickup,taxi,detail,distant}=parts;
  const {addPart,boxG}=RIG;
  const classic=kind==='classic',compact=kind==='compact',sport=kind==='fastback',jeep=kind==='offroad';
  const utility=truck||pickup||jeep;
  const box=(set,c,x,y,z,w,h,d)=>addPart(set,boxG(w,h,d),c,x,y,z);
  const square=utility||van,stream=!square&&!classic&&!compact;
  const arch=R*(square?1.085:1.072),segments=distant?3:detail?28:12;
  const corner=square?.424:.377;
  const edge=t=>Math.max(0,(Math.abs(t)-corner)/(.496-corner));
  // 车宽归一的水平截线。到外灯角时，侧翼已向后退到前轮拱之前。
  // 前后用不同曲率，保险杠的最大前伸量在防撞梁高度，下面收腰再翻出下唇。
  const depth=(x,y,front=true)=>{
    const u=x/.44,shoulder=square?(truck?.086:.093):sport?.174:stream?.142:.118;
    const bend=(front?shoulder:square?.071:.115)*(.49*u*u+.51*u**6);
    const chin=Math.max(0,1-((y-.184)/.083)**2);
    const brow=Math.max(0,y-(front?lightY/W-.052:.365));
    return bend+(front&&stream?2.03:.734)*brow*brow+(square?.013:.026)*chin**2+
      (square?.18:.43)*Math.max(0,.29-y)**2;
  };
  const width=z=>{
    const t=z/L,e=edge(t);
    // 门区保持等宽，局部轮包限在轮轴附近。端部仍按灯腔的边界收圆。
    const axle=Math.max(0,1-((Math.abs(t)-.306)/.113)**2);
    const side=square?.488:.478+.014*axle**2;
    const end=square?.453:sport?.433:.436;
    return W*(side+(end-side)*e*e);
  };
  const start=cabBack+(topFront-cabBack)*.04,end=topFront-(topFront-cabBack)*.04;
  const stations=truck?[.142,.166,.425,.472,.496]:[-.496,-.47,-.427,-.25,0,.25,.425,.465,.496];
  const ticks=stations.map(t=>L*t);
  if(!distant){
    ticks.push(start,end,.45*L,.484*L,.491*L,.494*L);
    if(!truck)ticks.push(-.494*L);
    if(!truck)ticks.push(-.487*L,-.452*L,-.196*L,-.114*L,.114*L,.196*L);
  }
  if(detail)for(let i=truck?6:-19;i<20;i++)ticks.push(L*i/40);
  for(const z of axles){
    if(truck&&z<0)continue;
    for(let j=0;j<=segments;j++)ticks.push(z+Math.cos(j*Math.PI/segments)*arch);
    ticks.push(z-arch-.009*W,z+arch+.009*W);
  }
  ticks.sort((a,b)=>a-b);
  const rows=[];
  for(const z of ticks){
    if(rows.length&&z-rows.at(-1)[0]<.0001)continue;
    const t=z/L,e=edge(t);
    let base=W*(.102+e*.023);
    for(const a of axles){
      const d=Math.abs(z-a);
      if(d<arch+.00001)base=Math.max(base,R+Math.sqrt(Math.max(0,arch*arch-d*d)));
    }
    // 短前舱溜背的高点贴近风挡，尾厢从后排门把手开始上挑。
    const nose=sport?.269:square?.365:classic?.212:.263;
    const f=Math.max(0,(t-nose)/(.496-nose));
    const tailRise=Math.min(1,Math.max(0,(-t-.107)/.312));
    const fall=sport?.085*(.53*f+1.04*f**2-.57*f**3):
      (square?.03:classic?.037:compact?.057:.066)*(.72*f*f+.28*f**4);
    const top=belt+W*(t>0?-fall:(square?.004:sport?.035:.023)*tailRise-(square?.019:.041)*e**3);
    rows.push([z,width(z),(top-base)*.5,0,(top+base)*.5]);
  }
  // 折线从侧板向上走到机盖中脊。轮拱处保留同高的肩线和引擎盖冲压棱。
  const endWidth=width(.496*L)/W;
  const sides=distant?8:detail?40:20,sections=[],ends=[];
  const shell=FORM3.loft('z',rows,sides,.326,(i,x,y)=>{
    const low=Math.max(0,-y),k=.956+.095*y-.27*low;
    return [k*(1-.09*low),k,k*(1+.07*low)];
  });
  if(!distant){
    const {position:p,color:c}=shell.attributes;
    const open=[];
    for(let i=0;i<rows.length;i++){
      const [z,w,r,,cy]=rows[i],top=cy+r,base=cy-r;
      const t=z/L,e=edge(t),front=z>0;
      const rise=Math.min((square?.08:stream?.108:.101)*W,(top-base)*.81)*(1-.59*e**3);
      const seam=top-rise,room=seam-base;
      const haunch=Math.exp(-(((Math.abs(t)-.312)/.123)**2));
      const crown=(square?0:stream?.127:.093)*haunch*(1-e);
      const ridge=(sport?.762:.717)-(sport?.089:.126)*e;
      // 截面拐点跟随轮罩。把肩部夹线、前盖压筋和腰线分开，防止轮口把门板整片向上拉。
      const upper=[[square?.997:.991,seam,.89],[square?.993:.983,top-.84*rise,.94],[square?.985:.974,top-.61*rise,.99],
        [.964,top-(.43-crown*.5)*rise,1],[.914,top-(.28-crown)*rise,1.015],
        [.83,top-(.203-crown)*rise,1],[ridge,top-.157*rise,.954],
        [ridge-.046,top-.114*rise,.99],[.364,top-.033*rise,1.018],
        [.282,top-.046*rise,1],[0,top,1.012]];
      // 最宽处在下门板。越过腰线后只向内收，轮拱高度不参与门板宽度计算。
      const lower=[[.998,base+.93*room,.854],[.998,base+.88*room,.847],
        [.998,base+.83*room,.84],[.999,base+.704*room,.828],
        [1,base+.39*room,.797],[1,base+.276*room,.782],
        [.997,base+.154*room,.777],[.989,base+.066*room,.737],
        [.952,base,.55],[0,base,.42]];
      if(!detail){
        for(const j of [9,7,5,3,1])upper.splice(j,1);
        for(const j of [7,5,3,1,0])lower.splice(j,1);
      }
      const section=upper.concat(upper.slice(0,-1).reverse().map(([x,y,k])=>[-x,y,k]),
        lower.map(([x,y,k])=>[-x,y,k]),lower.slice(0,-1).reverse());
      sections.push(section);
      if(i===rows.length-1||(!truck&&!i)){
        const face=vehicleFascia(parts,i?1:-1,section.map(([x,y])=>[x*w/W,y/W]),(x,y)=>depth(x,y,front));
        ends.push([i,face]);
      }
      for(let j=0;j<sides;j++){
        const [x,y,k]=section[j];
        const reach=square?.072:front&&stream?.105:.082;
        const wrap=Math.max(0,1-(.496-Math.abs(t))/reach);
        const wrapped=z-Math.sign(z)*W*depth(x*endWidth,y/W,front)*wrap;
        const set=n=>{p.setXYZ(n,x*w,y,wrapped);c.setXYZ(n,k,k,k);};
        set(i*sides+j);
        if(!i||i===rows.length-1)set((rows.length+(i?1:0))*sides+j);
      }
    }
    // 保留货车驾驶室后壁，其余端盖由带孔面板取代。
    const idx=shell.index.array,cut=detail?5:3;
    for(let i=0;i<idx.length;i+=3){
      const n=idx[i],row=Math.floor(n/sides),j=n%sides;
      if(row>=rows.length&&(!truck||row!==rows.length))continue;
      if(row+1<rows.length&&j>=cut&&j<sides/2-cut&&rows[row][0]>=start-.001&&rows[row+1][0]<=end+.001)continue;
      open.push(idx[i],idx[i+1],idx[i+2]);
    }
    shell.setIndex(open);
    shell.computeVertexNormals();
    // 非均匀纵向采样会让三角面面积随轮拱变化。相邻截面分别取单位切线，再合成平滑法线。
    const n=shell.attributes.normal;
    const a=new RIG.V3(),b=new RIG.V3(),along=new RIG.V3(),around=new RIG.V3();
    const tangent=(lhs,rhs)=>a.fromBufferAttribute(p,rhs).sub(b.fromBufferAttribute(p,lhs)).normalize();
    for(let i=1;i<rows.length-1;i++)for(let j=0;j<sides;j++){
      const id=i*sides+j;
      along.copy(tangent(id-sides,id)).add(tangent(id,id+sides));
      around.copy(tangent(i*sides+(j+sides-1)%sides,id)).add(tangent(id,i*sides+(j+1)%sides));
      around.cross(along).normalize();
      n.setXYZ(id,around.x,around.y,around.z);
    }
    // 端面与侧板虽然分开剖分，接缝处必须共享切平面和底色。
    for(const [row,face] of ends){
      const fn=face.attributes.normal;
      for(let j=0;j<sides;j++){
        const id=row*sides+j;
        a.fromBufferAttribute(fn,j).add(b.fromBufferAttribute(n,id)).normalize();
        n.setXYZ(id,a.x,a.y,a.z);fn.setXYZ(j,a.x,a.y,a.z);
        c.setXYZ(id,1,1,1);
      }
    }
  }
  addPart(body,shell,paint);
  box(trim,black,0,W*.204,0,W*.666,W*.178,L*(stream?.793:.84));
  if(truck){
    // 独立梯形车架，后桥上方留空，侧面可以看到罐体和托架。
    box(trim,'#394450',0,.462*W,-.165*L,.828*W,.125*W,.642*L);
    box(trim,black,0,.347*W,-.475*L,.886*W,.31*W,.045*L);
    if(!distant)for(const s of [-1,1]){
      box(trim,black,s*.321*W,.348*W,-.492*L,.211*W,.106*W,.022*L);
      for(let i=0;i<3;i++)box(tail,i===0?'#ffc255':'#ef3827',s*(.261+i*.061)*W,.348*W,-.504*L,.052*W,.066*W,.005*L);
      box(trim,steel,s*.255*W,.2*W,-.486*L,.391*W,.055*W,.036*L);
      box(trim,black,s*.387*W,.185*W,-.408*L,.166*W,.23*W,.009*L);
      box(trim,'#687782',s*.381*W,.29*W,.027*L,.164*W,.216*W,.153*L);
      for(const t of [-.021,.076])box(trim,black,s*.464*W,.29*W,t*L,.016*W,.21*W,.012*L);
      box(trim,'#505b62',s*.312*W,.35*W,-.15*L,.075*W,.167*W,.641*L);
      box(trim,steel,s*.443*W,.255*W,.037*L,.044*W,.049*W,.189*L);
      for(const z of [-.045,.112])box(trim,black,s*.424*W,.344*W,z*L,.044*W,.192*W,.026*L);
      box(trim,steel,s*.458*W,.169*W,.205*L,.084*W,.032*W,.101*L);
    }
  }
  if(distant)return width;

  // 内唇、外翻边和回折边构成一片连续轮眉，后桥挡泥罩横跨胎宽。
  for(const z of axles)for(const s of [-1,1]){
    const rear=truck&&z<0;
    if(!detail&&!rear)continue;
    const xyz=[],indices=[];
    const lip=(square?.024:.012)*W;
    const profile=[[arch,null],[arch,-.011*W],[arch+lip*.63,.001*W],[arch+lip*1.8,-.014*W]];
    for(let i=0;i<=segments;i++){
      const a=Math.PI*i/segments;
      for(const [r,offset] of profile){
        const at=z+Math.cos(a)*r;
        const x=offset===null?.333*W:width(at)+(square?.009:.001)*W+offset;
        const k=xyz.length/3;
        xyz.push(s*x,R+Math.sin(a)*r,at);
        if(i&&k%4){
          const face=[k-5,k-4,k,k-5,k,k-1];
          indices.push(...(s<0?face:face.reverse()));
        }
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setIndex(indices);g.computeVertexNormals();
    // 轮井内侧为消光衬板，不让翻边的高光一直延伸到轮胎。
    const lining=new THREE.BufferGeometry(),rim=[];
    lining.setAttribute('position',g.attributes.position);
    const inner=[];
    for(let k=0;k<indices.length;k+=6)(k%18?rim:inner).push(...indices.slice(k,k+6));
    lining.setIndex(inner);lining.computeVertexNormals();
    g.setIndex(rim);g.computeVertexNormals();
    addPart(trim,lining,black);
    addPart(square?trim:body,g,square?black:paint);
  }

  // 从实车侧板的截面反求任意高度处的外表面，车门线、把手、饰条不悬空。
  function outer(z,y){
    if(y==null)return width(z);
    const row=rows.findIndex(r=>r[0]>=z);
    if(row<1)return 0;
    function sample(i){
      const section=sections[i];
      const chain=section.slice(sides*3/4).concat(section.slice(0,sides/4+1));
      for(let j=1;j<chain.length;j++){
        const [x0,y0]=chain[j-1],[x1,y1]=chain[j];
        if(y0<=y&&y<=y1&&y1>y0)return rows[i][1]*(x0+(x1-x0)*(y-y0)/(y1-y0));
      }
      return 0;
    }
    const a=sample(row-1),b=sample(row);
    return a&&b?a+(b-a)*(z-rows[row-1][0])/(rows[row][0]-rows[row-1][0]):0;
  }
  if(stream)for(const side of [-1,1]){
    // 下裙板平行于门槛，端部收进轮罩。
    const pos=[],ix=[];
    for(let i=0;i<=20;i++){
      const t=i/20,z=(t-.5)*.432*L,tip=Math.abs(2*t-1)**5;
      for(const [h,dx] of [[.112,-.019],[.113,.002],[.13,.009],[.143,.001],[.154,-.011]]){
        const y=h*W;
        const k=pos.length/3;
        pos.push(side*(outer(z,y)+W*(dx-.018*tip)),y,z);
        if(i&&k%5){
          const f=[k-6,k-5,k,k-6,k,k-1];
          ix.push(...(side>0?f:f.reverse()));
        }
      }
    }
    const sill=MeshKit.geometry({position:pos,index:ix});sill.computeVertexNormals();
    addPart(sport?trim:body,sill,sport?'#263341':paint);
  }
  if(!truck&&!stream)for(const side of [-1,1]){
    const run=classic?.365:.19;
    const line=[];
    for(let i=-9;i<=9;i++){
      const u=i/9,z=u*L*run,y=classic?belt-.094*W:W*.147;
      line.push(new RIG.V3(side*outer(z,y),y,z));
    }
    addPart(trim,FORM3.tube(line,W*(classic?.006:.007),6),classic?steel:black);
  }
  if(detail&&!truck){
    // 机盖沿两条肩棱收窄，在前唇上方连成完整的钣金分缝。
    const lines=[[],[]],hood=[];
    const p=shell.attributes.position;
    for(let i=0;i<rows.length;i++){
      const z=rows[i][0];
      if(z<parts.paneFront||z>(sport?.491:.484)*L)continue;
      for(const [j,k] of [6,sides/2-6].entries()){
        const v=new RIG.V3().fromBufferAttribute(p,i*sides+k);
        v.y+=.0007*W;
        lines[j].push(v);
      }
      hood.length=0;
      for(let j=6;j<=sides/2-6;j++){
        const v=new RIG.V3().fromBufferAttribute(p,i*sides+j);
        v.y+=.0007*W;hood.push(v);
      }
    }
    for(const line of [...lines,hood])if(line.length>1)addPart(trim,FORM3.tube(line,W*.0012,5),'#343c48');
  }
  return outer;
}
