// Folded sprays, small flower heads and a low closed mass. Bake by colour
// in the host's existing batch so removal and cutaways follow the planter.
function plantedBorder(T,emit,x,y,z,width,depth,height){
  let seed=(Math.round(x*293)^Math.round(z*1777)^Math.round(y*311))>>>0;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const groups=new Map();
  function tri(c,a,b,d){
    if(!groups.has(c))groups.set(c,[]);
    groups.get(c).push(...a,...b,...d);
  }
  const greens=['#165650','#26725c','#468251','#71a553','#a2ba58','#bad778'];
  const n=Math.max(2,Math.round(width/.51)),stride=width/n;
  for(let i=0;i<n;i++){
    const u=(i+.5+(.22*rand()-.11))*stride-width/2,v=(rand()-.5)*depth*.29;
    const h=height*(.56+.58*rand()),phase=rand()*6.28;
    const reach=Math.min(depth*.42,stride*.68),tint=rand()>.59?1:0;
    const at=(angle,rise,r,side=0)=>[u+r*Math.cos(angle)-side*Math.sin(angle),rise,v+r*Math.sin(angle)+side*Math.cos(angle)];
    const rim=[],mid=[];
    for(let j=0;j<7;j++){
      const a=phase+j*Math.PI*2/7;
      rim.push(at(a,-.035,reach*(.81+.24*rand())));
      mid.push(at(a,h*(.28+.32*rand()),reach*(.55+.32*rand())));
    }
    const top=at(phase,h*.78,reach*.19);
    for(let j=0;j<7;j++){
      const l=(j+1)%7;
      tri(greens[tint],rim[j],mid[j],rim[l]);
      tri(greens[1+tint],mid[j],mid[l],rim[l]);
      tri(greens[2+tint],mid[j],top,mid[l]);
    }
    for(let j=0;j<21;j++){
      const a=j*2.4+phase,f=j/21;
      const r=reach*(1.22-.86*f+.34*rand()),tipY=h*(.22+.83*f+.26*rand());
      const start=at(a,h*f*.61,.035),tip=at(a,tipY,r);
      const ridge=at(a,tipY*.75+h*.13,r*.64),w=reach*(.14+.15*rand());
      const c=Math.floor(f*2+rand()*.99)+1+tint;
      for(const s of [-1,1]){
        const edge=at(a,tipY*.64+h*.077,r*.57,s*w);
        const b=s===1?edge:ridge,d=s===1?ridge:edge;
        tri(greens[c],start,b,d);
        tri(greens[c+(s===1?1:0)],d,b,tip);
      }
    }
    if(rand()<.52){
      const petal=rand()<.48?'#ffd897':'#f38a66';
      for(let m=0;m<3;m++){
        const a=phase+2.39*m,head=at(a,h*(.89+.25*rand()),reach*.5);
        const [hx,hy,hz]=head;
        const out=(j,k,l)=>[hx+Math.cos(j*1.257+a)*k,hy+l,hz+Math.sin(j*1.257+a)*k];
        for(let j=0;j<5;j++){
          tri(petal,out(j,.028,-.032),out(j+1,.028,-.032),out(j+.5,.077,.012));
          tri('#ffc24c',head,out(j+1,.028,-.032),out(j,.028,-.032));
        }
        tri(greens[2],out(0,.015,-.04),out(2,.015,-.04),at(a,h*.37,.09));
      }
    }
  }
  for(const [c,verts] of groups){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setIndex(Array.from({length:verts.length/3},(_,i)=>i));
    g.computeVertexNormals();
    emit(c,g,x,y,z);
  }
}
