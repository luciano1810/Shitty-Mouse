// 根据与碰撞共用的屋面布置绘制底座和设备。调用方保留各自的合批材质。
const RoofFixtures=(()=>{
  function furnish(r,bb,box,types){
    for(const item of RoofPlan.furnish(r,bb,types))drawFixture(item,box);
  }
  function drawFixture({part,base,bottom},box){
    const {x,z,kind}=part;
    if(base-bottom>.06)box(x,(base+bottom)/2,z,kind==='hatch'?.66:.42,base-bottom,kind==='hatch'?.72:.36,0x525458);
    const draw=(u,v,h,a,b,c,col)=>box(x+u,base+h,z+v,a,b,c,col);
    if(kind==='hatch'){
      draw(0,0,.034,.68,.068,.74,0x26333b);
      draw(0,0,.078,.58,.032,.64,0xb77528);
      for(const k of [-1,1])draw(k*.22,0,.103,.052,.024,.55,0xffdc72);
      draw(0,.16,.128,.21,.065,.044,0x232e35);
    }else if(kind==='food'){
      draw(0,0,.14,.52,.28,.4,0x975832);
      for(const k of [-1,1])draw(0,k*.20,.27,.56,.09,.05,0xe3aa5a);
      for(let j=-1;j<=1;j++)draw(.145*j,0,.32,.115,.13,.14,j?0xe74727:0xf8cf56);
    }else if(kind==='bell'){
      draw(0,0,.07,.32,.14,.32,0x555a62);
      draw(0,0,.55,.045,1,.045,0x70482e);
      draw(0,0,1.04,.46,.045,.055,0xbd7735);
      for(let j=-1;j<=1;j++)draw(.14*j,0,.84,.055,.28+.065*j,.055,0xf4be52);
      draw(.14,0,.53,.09,.24,.02,0xe54b3a);
    }else{
      draw(0,0,.215,.5,.43,.5,0x536570);
      draw(0,0,.45,.56,.054,.56,0xb3c1be);
      for(let j=-2;j<=2;j++)draw(.10*j,0,.486,.06,.02,.43,0x253942);
    }
  }
  function house(b,red,dock,ns,sign,w,d,box,generated){
    const r=RoofPlan.house(b,red,dock,ns,sign,w,d,generated);
    if(!generated)for(const o of r.items){
      const fan=o.kind==='fan',height=fan?.63:.48;
      box(o.x,o.top-height*.5,o.z,o.w,height,o.d,fan?'#899293':'#acada1');
    }
    furnish(r,{x0:b.x0,x1:b.x1+1,z0:b.y0,z1:b.y1+1},box,dock?['fan','food']:['bell','food']);
    return r;
  }
  return {furnish,house,drawFixture};
})();
