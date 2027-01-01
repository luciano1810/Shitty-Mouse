function marinaPier(assets,lightBar){
  let root;
  const {Kit,branch,PI}=TIDE_KIT;
  const ivory=0xf2efe3,blue=0x12354b,bronze=0xc18f4b,light=0xffeac0;
  const dark='#102f46',paper='#fff7df',gold='#edb450';
  // The first section is the existing southern eave at u=1 (marina_skin).
  // Its folded profile flattens and narrows towards the pier. Suspend it
  // from the portal arch to leave the full boarding route free of columns.
  function canopy(k){
    const m=TIDE_MARINA_FORM,port=TIDE_SITE.ports[0];
    const tip=Math.min(12.5,port.z-port.land-3);
    const at=(i,u)=>{
      const t=(i+9)/30,s=Math.sin(PI*t),v=(i-6)/6;
      const y=3.37+.497*s+.359*(1-Math.cos(2*PI*t));
      const z=.85+1.04*s;
      return [m.axis+(port.x-m.axis)*u+v*(3.172-.56*u),
        y*(1-u)+(3.9-.56*v*v)*u-.32*Math.sin(PI*u),
        port.land+z*(1-u)+(tip-.85*v*v)*u];
    };
    const end=6;
    for(let j=0;j<end;j++){
      const a=j/end,b=(j+1)/end;
      const o=assets.asset('marinaGlass','city');
      k.object(o,()=>{
        for(let i=0;i<12;i++){
          const A=at(i,a),B=at(i,b),C=at(i+1,b),D=at(i+1,a);
          const edge=i<2||i>=10;
          k.panel([A,B,C,D],[0,1,0],edge?.079:.039,edge?ivory:0x90c5cb,edge?'metal':'tint');
          k.beam(B,C,.044,blue,'metal',true);
          if(i%2===0)k.beam(A,B,i===0?.082:.037,i===0?bronze:blue,'metal',true);
          if(i===11)k.beam(C,D,.082,bronze,'metal',true);
          if(i===1||i===10){
            const u=i===1?A:D,v=i===1?B:C;
            k.beam([u[0],u[1]-.061,u[2]],[v[0],v[1]-.061,v[2]],.021,light,'emit',true);
            lightBar(k.root,(u[0]+v[0])/2,(u[1]+v[1])/2-.1,(u[2]+v[2])/2,
              v[0]-u[0],v[2]-u[2],1.24,null,o,4.8);
          }
        }
        if(j===1||j===4)for(const dir of [-1,1]){
          const wall=[m.axis+dir*3.37,5.844,port.land+.47];
          const rib=at(dir===-1?0:12,b);
          k.beam(wall,rib,.026,bronze);
          // Ferrules close the exposed ends of the suspension rod.
          for(const [tip,other] of [[wall,rib],[rib,wall]]){
            const end=tip.map((value,i)=>value+(other[i]-value)*.062);
            k.beam(tip,end,.051,blue);
            k.beam(end,end.map((value,i)=>value+(other[i]-value)*.014),.057,bronze);
          }
          k.ellipse(...rib,.17,.16,.18,blue,'metal');
        }
      });
      const middle=at(6,(a+b)/2);
      assets.bounds(o,middle[0],3.1,middle[2]-.27,6.5,1.58,2.78);
    }
    const sign=assets.asset('marinaDisplay','city');
    const [x,y,z]=at(6,1);
    k.object(sign,()=>{
      for(const dx of [-1.31,1.31])k.cyl(x+dx,y-.23,z-.29,.024,.42,bronze);
      k.box(x,y-.685,z-.29,3.25,.56,.119,blue,'metal');
      k.sign(x,y-.685,z-.352,3.22,.537,'F    登船口   ↑','FERRY    /    BOARDING',PI,dark,paper,gold);
      k.sign(x,y-.685,z-.228,3.22,.537,'↑   帆影汇    R  ·  A','MALL    /    RAIL',0,dark,paper,gold);
    });
    assets.bounds(sign,x,y-.97,z-.29,3.25,.97,.15);
  }
  function build(scene){
    if(root)return root;
    root=branch(scene,'帆影汇 · 南门登船廊');
    const k=new Kit(root,0);
    canopy(k);k.finish();
    return root;
  }

  // Static wayfinding only. A mouse cannot read out a live sailing clock.
  function timetable(group,p){
    const g=branch(group,'帆影汇 · 1F 外海航线',p.x0+46,2.49,p.y0+30.55,PI);
    const k=new Kit(g,0);
    k.box(0,0,0,8,.78,.177,blue,'metal');
    for(const d of [-1,1]){
      k.box(0,d*.365,0,8,.045,.19,bronze,'metal');
      k.box(d*3.12,.434,0,.045,.112,.076,blue,'metal');
    }
    k.sign(0,0,-.094,7.86,.65,'←  登船口    F      帆影汇     R   海湾线     A   机场快线',
      'BOARDING       /       MARINA MALL       /       RAIL TRANSFER',PI,dark,paper,gold);
    const check=k.sign(-3.0,0,.094,1.86,.648,'02   登船口','BOARDING',0,dark,paper,gold);
    const title=k.sign(2.47,0,.094,2.94,.648,'01   帆影  →  '+TIDE_SITE.ports[1].name,
      'F    /    OFFSHORE FERRY',0,dark,paper,gold);
    k.sign(-.51,0,.094,2.84,.648,'南门 ↑ 栈桥','SOUTH EXIT  /  PIER',0,'#0b5757',paper,gold);
    k.finish();
    return {g,check,title};
  }
  return {build,timetable};
}
