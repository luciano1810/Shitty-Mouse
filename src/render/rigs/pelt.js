// 连续外皮。沿用躯干、脸部的截面和颜色，原刚性外壳只用于地形接触。
// 环从 +X 朝 +Y 排列。腹侧四个开口直接接到肢体，所有交界共用顶点和法线。
const HeroPelt=(()=>{
  const N=56, tau=Math.PI*2;
  const sat=v=>Math.min(1,Math.max(0,v));
  const bell=v=>Math.exp(-v*v);
  function smooth(a,b,v){
    const k=sat((v-a)/(b-a));
    return k*k*(3-2*k);
  }
  const mix=(a,b,t)=>a+(b-a)*t;
  const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  const rgb=h=>RIG.colorOf(h).toArray();

  // 花枝鼠资源包含 UV 接缝，起点在腹中线。把两种来源转成相同的环序。
  function rings(g,baked,count,offset){
    const {position:p,color:c}=g.attributes;
    return Array.from({length:count},(_,i)=>{
      const ring=[];
      for(let j=0;j<N;j++){
        const k=baked?i*(N+1)+(j+14)%N:i*N+j;
        ring.push([p.getX(k),p.getY(k)+offset.y,p.getZ(k)+offset.z,c.getX(k),c.getY(k),c.getZ(k)]);
      }
      return ring;
    });
  }
  function sample(rows,z,j){
    let i=1;
    while(i<rows.length-1&&z>rows[i][0][2])i++;
    const a=rows[i-1],b=rows[i];
    const span=b[0][2]-a[0][2],t=sat((z-a[0][2])/span);
    const point=lerp(a[j],b[j],t);
    const prev=rows[Math.max(0,i-2)],next=rows[Math.min(i+1,rows.length-1)];
    for(let k=0;k<3;k++){
      const du=b[j][k]-a[j][k];
      const d0=(b[j][k]-prev[j][k])*span/(b[0][2]-prev[0][2]);
      const d1=(next[j][k]-a[j][k])*span/(next[0][2]-a[0][2]);
      point[k]+=t*(1-t)*((d0-du)*(1-t)-(d1-du)*t);
    }
    return point;
  }
  function build(id,pose,body,head,trunk,face,legs){
    const rat=id==='rat',big=id==='capybara',ham=!big&&!rat;
    const baked=rat&&!!trunk.lods;
    const bones=[],inverse=[],pouches=[];
    function joint(parent,bind){
      const bone=new THREE.Bone();
      parent.add(bone);
      inverse.push(new THREE.Matrix4().makeTranslation(-bind.x,-bind.y,-bind.z));
      return bones.push(bone)-1;
    }
    joint(body,body.position);joint(head,head.position);
    if(ham)for(let i=0;i<2;i++)pouches.push(bones[joint(head,head.position)]);
    const limbs=legs.map(leg=>{
      const {hip,knee}=leg,upper=joint(hip,hip.position);
      const lower=knee?joint(knee,hip.position.clone().add(knee.position)):upper;
      return {...leg,upper,lower};
    });
    // 选角、实机和动作预览复用几何，各自持有独立的骨架和表情。
    const key=rat&&!baked?'archive':id;
    if(!cache.has(key))cache.set(key,shape({rat,big,ham,baked,body,head,trunk,face,legs:limbs,count:bones.length}));
    const {geo,snout}=cache.get(key);
    const mesh=new THREE.SkinnedMesh(geo,RIG.matFur());
    mesh.name=id+':coat';
    mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
    mesh.bind(new THREE.Skeleton(bones,inverse),new THREE.Matrix4());
    pose.add(mesh);
    SURFACE3.coat(mesh,big?.0255:rat?.015:.011,big?15400:12800,big?1.87:rat?1.34:1.02,snout,geo,pack);
    return amount=>pouches.forEach((bone,i)=>bone.position.set((i?1:-1)*.012*amount,-.0045*amount,.0038*amount));
  }
  const cache=new Map();
  function shape({rat,big,ham,baked,body,head,trunk,face,legs,count:boneCount}){
    const back=rings(trunk,baked,rat?35:trunk._rings.rows,body.position);
    const front=rings(face,baked,rat?15:face._rings.rows,head.position);
    const neck=head.position.z;
    const start=neck-(big?.048:rat?.023:.029),end=neck+(big?.071:rat?.057:.028);
    const pitch=big?.015:rat?.009:.0055;
    const depths=[];
    // 保留鼻尖和臀端的小截面，中间加密以便转头、屈膝。
    for(const row of [...back.filter(r=>r[0][2]<start),...front.filter(r=>r[0][2]>=start)]){
      const z=row[0][2],prev=depths.at(-1);
      const n=prev===undefined?1:Math.ceil((z-prev)/pitch);
      for(let j=1;j<n;j++)depths.push(mix(prev,z,j/n));
      depths.push(z);
    }
    const xyz=[],colors=[],indices=[],skin=[];
    function vertex(x,y,z,color,weights){
      xyz.push([x,y,z]);colors.push(color);skin.push(weights);
      return xyz.length-1;
    }
    function quad(a,b,c,d){indices.push(a,b,c,a,c,d);}
    const nearest=z=>depths.reduce((a,v,i)=>Math.abs(v-z)<Math.abs(depths[a]-z)?i:a,0);
    const holes=legs.map(({hip,upper,lower,front,s,a,b})=>{
      const {x,y,z}=hip.position;
      const radius=big?(front?.061:.079):rat?(front?.025:.037):(front?.024:.032);
      const span=radius*(big?1.34:1.26);
      const lo=nearest(z-span),hi=nearest(z+span);
      const out=front?10:11;
      return {x,y,z,s,a,b,radius,upper,lower,front,lo,hi,l:s<0?42-out:44,r:s<0?40:42+out};
    });
    const rows=[];
    const socket=big?[.127,.078,.026,.018]:rat?[.116,.031,.022,.019]:[.090,.021,.016,.014];
    const noseTint=rgb('#302421');
    const shade=rgb(big?'#321f17':ham?'#603321':'#23212b');
    for(let i=0;i<depths.length;i++){
      const z=depths[i],u=z-neck,ring=[];
      for(let j=0;j<N;j++){
        const hole=holes.some(h=>i>h.lo&&i<h.hi&&j>h.l&&j<h.r);
        if(hole){ring.push(-1);continue;}
        const t=smooth(start,end,z),angle=tau*j/N,vertical=Math.sin(angle);
        const f=lerp(sample(back,z,j),sample(front,z,j),t);
        let [x,y,depth]=f,color=f.slice(3);
        const dy=y-head.position.y,side=Math.abs(Math.cos(angle));
        const socketD=((u-socket[0])/socket[2])**2+((dy-socket[1])/socket[3])**2;
        const orbit=Math.exp(-socketD);
        const brow=bell((u-socket[0])/socket[2])*bell((dy-socket[1]-socket[3])/(.62*socket[3]));
        x*=1-.046*orbit+.037*brow;
        color=lerp(color,shade,.84*Math.exp(-socketD*.68));
        if(rat){
          const flank=bell((z+.015)/.086);
          x*=1-.072*flank+.045*bell((z+.129)/.053)*side;
          y+=.010*flank*sat(-vertical)+.008*bell((z+.13)/.079)*sat(vertical);
          // 蓝灰面罩在吻垫前收尖。
          const pad=bell((u-.163)/.023)*bell((dy+.016)/.022);
          x*=1+.062*pad;
        }else if(big){
          const loin=bell((z-.004)/.109);
          x*=1-.05*loin+.044*bell((z+.210)/.077)*side;
          const jaw=bell((u-.124)/.095)*sat(-vertical);
          y-=.014*jaw;
          x*=1+.065*jaw;
          const browLine=bell((u-.091)/.068)*sat(vertical);
          y+=.010*browLine;
          // 后半身宽厚，肩颈向颅骨下方收紧。
          x*=1-.067*bell((u+.050)/.068)*side;
          color=lerp(color,noseTint,.29*smooth(.175,.235,u)*sat(.76+dy*5));
          y+=.013*bell((z+.205)/.100)*sat(vertical)+.011*loin*sat(-vertical);
          // 两个斜向鼻窝直接陷入吻端，鼻翼和鼻梁共用表面。
          if(u>.219){
            const dx=Math.abs(x)-.037,ey=dy-.043;
            const slit=((dx*.82-ey*.57)/.015)**2+((dx*.57+ey*.82)/.0078)**2;
            const pit=Math.exp(-slit)*smooth(.219,.250,u);
            depth-=.006*pit;
            color=lerp(color,shade,.89*pit);
          }
        }else{
          y+=.005*bell((z+.067)/.058)*sat(vertical);
          x*=1-.048*bell((z-.033)/.023)*side+.035*bell((u-.067)/.026)*sat(-vertical);
        }
        const hw=smooth(neck-(big?.085:rat?.067:.046),end,z);
        const weights=[1-hw,hw];
        if(ham){
          const k=hw*bell((u-.044)/.042)*bell((dy+.016)/.032)*sat((Math.abs(x)-.016)/.042);
          weights[1]-=k;weights[x<0?2:3]=k;
        }
        ring.push(vertex(x,y,depth,color,weights));
      }
      rows.push(ring);
      if(i)for(let j=0;j<N;j++){
        const k=(j+1)%N;
        if(!holes.some(h=>i>h.lo&&i<=h.hi&&j>=h.l&&j<h.r))
          quad(rows[i-1][j],rows[i-1][k],ring[k],ring[j]);
      }
    }
    function cap(loop,reverse=false){
      const center=loop.reduce((q,k)=>q.map((v,j)=>v+xyz[k][j]/loop.length),[0,0,0]);
      const m=vertex(...center,colors[loop[0]],skin[loop[0]]);
      for(let j=0;j<loop.length;j++){
        const a=loop[j],b=loop[(j+1)%loop.length];
        indices.push(m,reverse?b:a,reverse?a:b);
      }
    }
    cap(rows[0],true);cap(rows.at(-1));
    const relax=new Set(),border=new Set();
    for(const h of holes){
      const {lo,hi,l,r,x,y,z,a,b,s,front,radius:R,upper,lower}=h;
      const edge=[];
      for(let j=l;j<r;j++)edge.push(rows[lo][j]);
      for(let i=lo;i<hi;i++)edge.push(rows[i][r]);
      for(let j=r;j>l;j--)edge.push(rows[hi][j]);
      for(let i=hi;i>lo;i--)edge.push(rows[i][l]);
      edge.forEach(k=>{relax.add(k);border.add(k);});
      const count=edge.length;
      const fur=rgb(big?'#694932':'#e5dcd2'),ankle=rgb(big?'#392a23':'#d59083');
      let last=edge;
      // 先沿肩胛和后腿的长轴往下收，肘部以后转成较窄的小腿。
      for(const [drop,rx,rz,blend] of [
        [.38,.99,1.24,.24],[.59,.93,1.1,.48],[.76,.82,.95,.73],
        [.91,.68,.80,.93],[1,.61,.73,1],[1.17,.54,.63,1],[1.39,.45,.53,1],
        [1.64,.40,.47,1],[1.86,.38,.44,1],[2,.36,.41,1],[2.04,.28,.33,1]
      ]){
        const next=[];
        for(let j=0;j<count;j++){
          const theta=tau*(j-(r-l)*.5)/count;
          const root=edge[j],below=sat(drop-1);
          const dx=R*rx*Math.sin(theta),dz=-R*rz*Math.cos(theta);
          const wrist=rat?(front?-.003+.017*below:.004-.007*below):0;
          const point=[x+dx-s*R*.09*(1-below),y-Math.min(drop,1)*a-b*below,z+dz+wrist];
          const q=lerp(xyz[root],point,blend);
          // 腋下比肩侧低，内圈从腹底直接收向腕部，避免先向上回折。
          const axilla=smooth(y-.51*a,y-a-b*.22,xyz[root][1]);
          const low=mix(xyz[root][1],y-a-b,Math.pow(drop*.5,1.4));
          q[1]=mix(q[1],low,axilla);
          const color=lerp(lerp(colors[root],fur,smooth(.18,1,blend)),ankle,smooth(1.24,2,drop));
          const w=skin[root].map(v=>v*(1-blend));
          const bend=upper===lower?0:smooth(.77,1.31,drop);
          w[upper]=blend*(1-bend);
          if(upper!==lower)w[lower]=blend*bend;
          const k=vertex(...q,color,w);
          if(drop<1)relax.add(k);
          next.push(k);
        }
        for(let j=0;j<count;j++){
          const k=(j+1)%count;
          quad(last[j],last[k],next[k],next[j]);
        }
        last=next;
      }
      cap(last);
    }
    // 用共享邻边松弛肩髋过渡区，消去矩形开口的角。只在生成网格时计算。
    for(const h of holes){
      for(let i=h.lo-3;i<=h.hi+3;i++)for(let j=h.l-3;j<=h.r+3;j++){
        const k=rows[i]?.[(j+N)%N];
        if(k>=0)relax.add(k);
      }
    }
    const adj=new Map();
    for(const i of relax)adj.set(i,new Set());
    for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
      const a=indices[i+j],b=indices[i+(j+1)%3];
      adj.get(a)?.add(b);adj.get(b)?.add(a);
    }
    // 关节影响跨过开口的第一圈顶点，抬爪时肩部也跟随转动。
    for(let pass=0;pass<4;pass++){
      const prior=skin.slice();
      for(const [i,list] of adj){
        const w=Array(boneCount).fill(0);
        const k=border.has(i)?.64:.43;
        for(const n of list)prior[n].forEach((v,d)=>w[d]+=k*v/list.size);
        prior[i].forEach((v,d)=>w[d]+=(1-k)*v);
        skin[i]=w;
      }
    }
    for(let pass=0;pass<9;pass++){
      const next=xyz.slice();
      for(const [i,list] of adj){
        const avg=[0,0,0];
        for(const k of list)for(let d=0;d<3;d++)avg[d]+=xyz[k][d]/list.size;
        next[i]=lerp(xyz[i],avg,.46);
      }
      for(const i of relax)xyz[i]=next[i];
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz.flat(),3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors.flat(),3));
    geo.setIndex(indices);geo.computeVertexNormals();
    const joints=new Uint16Array(xyz.length*4),weights=new Uint8Array(joints.length);
    for(let i=0;i<skin.length;i++)pack(skin[i],i*4,joints,weights);
    geo.setAttribute('skinIndex',new THREE.BufferAttribute(joints,4));
    geo.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4,true));
    geo.__keep=true;
    return {geo,snout:depths.at(-1)};
  }
  // 将贡献最大的四根骨骼归一化，末项补足量化误差。
  function pack(w,offset,joints,weights){
    const list=[];
    w.forEach((v,k)=>{if(v>0)list.push(k);});
    list.sort((a,b)=>w[b]-w[a]);
    list.length=Math.min(4,list.length);
    const scale=255/list.reduce((n,k)=>n+w[k],0);
    let sum=0;
    list.forEach((k,i)=>{
      const value=i===list.length-1?255-sum:Math.min(255-sum,Math.round(w[k]*scale));
      joints[offset+i]=k;weights[offset+i]=value;sum+=value;
    });
  }
  return {build};
})();
