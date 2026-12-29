// 立面按整栋选型。窗框比例、开间和墙外构件使用同一个方案。
function facadeProfiles(){
  const spacing=plotSpacing();
  const profiles={
    fins:   {pitch:2.38,frame:'tall'},
    ribbon: {pitch:4.12,frame:'band'},
    lintels:{pitch:3.32,frame:'street'},
    shades: {pitch:3.04,frame:'shop'},
    piers:  {pitch:3.68,frame:'tall'},
    loft:   {pitch:4.46,frame:'strip'}
  };
  return function select(b,gable=false){
    const dock=b.kind==='warehouse',home=b.kind==='house'||b.kind==='apartment';
    const options=gable?['shades','fins','piers','ribbon']:
      dock?['loft','piers','lintels','ribbon','fins']:
      home?['lintels','fins','shades','piers']:['fins','ribbon','shades','piers','lintels'];
    const seed=CityMath.hashStr(b.id+'/facade')^b.style.seed;
    const design=spacing.choose({x0:b.x0,z0:b.y0,w:b.w,d:b.d},options,seed);
    const accents=dock?[0x815747,0x345564,0x977345,0x49635e]:
      home?[0xa65038,0x477969,0x467287,0x975535]:[0x246574,0xad553f,0x3d8183,0x485877];
    return {design,...profiles[design],accent:accents[(seed>>>12)%accents.length],
      stone:seed&32?0xd9cfb9:0xc7d0ca};
  };
}

function streetBayCount(profile,span,cross,glass=false){
  const pitch=profile?.pitch??(cross?3.16:glass?2.61:2.92);
  return Math.max(cross?1:2,Math.round(span/pitch));
}

// 只在楼板外沿和窗间墙上加体量，首层门厅、屋顶通道和碰撞边界沿用地契。
// 街屋直接写入楼壳实例，普通楼的三档模型用同一组世界坐标。
function facadeRelief(b,profile,box,model=null){
  const {design,accent,stone}=profile;
  const {w,d,height:h,floorCount}=b,storey=h/floorCount;
  const cx=b.x0+w/2,cz=b.y0+d/2,ns=b.dir==='N'||b.dir==='S';
  const edge=model?0:.05;
  for(const cross of [false,true]){
    const alongX=cross?!ns:ns;
    const span=(alongX?w:d)-2*edge,depth=(alongX?d:w)-2*edge;
    const run=span-((model||cross) ? .36 : 0);
    const n=model?FacadeLayout.windowBays(model,span):streetBayCount(profile,run,cross);
    const step=run/n;
    for(const side of [-1,1]){
      const front=!cross&&side===(b.dir==='N'||b.dir==='W'?-1:1);
      function ledge(u,y,width,height,out,color){
        // 门牌上缘约 3 米，双层门厅的挑檐更高。
        if(front){
          const cut=Math.max(3.03,model?model.front.canopy+.08:0)-(y-height*.5);
          if(cut>=height)return;
          if(cut>0){height-=cut;y+=cut*.5;}
        }
        const v=side*(depth*.5+out*.5-.045);
        if(alongX)box(cx+u,y,cz+v,width,height,out,color);
        else box(cx+v,y,cz+u,out,height,width,color);
      }
      // 屋面已有独立的压顶和排水边。所有外墙构件在檐下收口，窗间距沿用实际窗洞。
      const eave=h-.08,start=storey-.10;
      const pier=(u,width,out,c)=>{
        if(floorCount>1)ledge(u,(start+eave)/2,width,eave-start,out,c);
      };
      if(design==='ribbon'){
        // 带窗的水平遮阳板在转角闭合，正背面包住侧面的端头。
        const out=.46;
        const length=cross?span-.09:span+2*(out-.045);
        for(let j=1;j<=floorCount;j++)
          ledge(0,storey*j-.116,length,.174,out,stone);
      }else if(design==='fins'){
        // 每道遮阳翼都落在两扇高窗之间，顶端埋入横梁。
        for(let i=1;i<n;i++)pier((i-n/2)*step,.145,.48,accent);
        ledge(0,h-.105,span-.06,.19,.49,stone);
      }else if(design==='shades'){
        // 成组的薄挑檐覆盖完整窗洞，层间不再任意错开半扇窗。
        const groups=Math.ceil(n/2);
        for(let j=Math.min(2,floorCount);j<=floorCount;j++){
          for(let i=0;i<groups;i++){
            const count=Math.min(2,n-i*2),u=(2*i+(count-n)/2)*step;
            ledge(u,j*storey-.255,step*count-.19,.115,.69,stone);
          }
        }
      }else if(design==='piers'){
        // 端部与中间窗间墙等距分缝，不把某一组窗圈进单独的彩框。
        const width=model&&model.style.window==='ribbon'?.08:Math.min(.38,step*.14);
        for(let i=0;i<=n;i++){
          const u=CityMath.clamp((i-n/2)*step,(width-span)*.5,(span-width)*.5);
          pier(u,width,.24,stone);
        }
        for(let j=1;j<=floorCount;j++)
          ledge(0,j*storey-.104,span,.136,.27,accent);
      }else if(design==='lintels'){
        // 短石楣逐窗承接墙体，顶层保持整条水平檐线。
        ledge(0,h-.104,span,.16,.21,stone);
        for(let j=1;j<floorCount;j++){
          const head=model?(j+1)*storey-.26:j*storey+(storey-.174)*.787+.23;
          for(let i=0;i<n;i++)
            ledge((i-(n-1)/2)*step,head,step*.824,.126,.285,stone);
        }
      }else if(design==='loft'){
        // 厂房高侧窗用连续窗台和上方遮雨板，窗下保留可用的实墙。
        ledge(0,h-.16,span-.075,.135,.41,accent);
        for(let j=1;j<floorCount;j++){
          const sill=j*storey+(model?(model.front.dock?1.85:.58):(storey-.174)*.56);
          ledge(0,sill-.118,run-.08,.18,.25,stone);
        }
      }
    }
  }
}
