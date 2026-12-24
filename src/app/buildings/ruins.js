// 主残骸属于本局地块。外观按街区合批，实际阻挡、视线、刚体与伤害都指向同一件原物。
const Ruins=(()=>{
  const sites=new Map();
  function collapse(b,wave){
    const [x,z]=b.airport?TIDE_SITE.world(b.w/2,b.d/2):[(b.x0+b.x1+1)/2,(b.y0+b.y1+1)/2];
    const grade=CITY3D.walkHeightAt(x,z)??.013;
    const site=ruinStructure(b,x,z,b.airport?TerminalFrame.theta:0,grade);
    sites.set(b.id,site);
    for(const o of site.parts){
      PartIndex.attach(o,o.solidShape);
      CONTACT3.ruins.add(o);
    }
    RubbleView.add(site);
    TideDynamics.invalidate();
    if(!wave){
      TideDynamics.collapse(b);
      WRECK3.collapse(b,site);
    }
  }
  function chip(o,p,severity){
    const dx=p.x-o.x,dz=p.z-o.z,b=o.solidShape;
    o.fracture={u:dx*b.c-dz*b.s,v:dx*b.s+dz*b.c,y:p.y-o.low,severity};
    RubbleView.damage(sites.get(o.site));
  }
  function broken(o){
    const site=sites.get(o.site);
    if(o.type==='stonePier'&&!site.parts.some(q=>q.type==='stonePier'&&!q.broken)){
      const beam=site.parts.find(q=>q.name==='lintel');
      CITYPARTS.remove(beam,true);
    }
    RubbleView.damage(site);
    TideDynamics.invalidate();
  }
  function reset(){
    for(const site of sites.values())for(const part of site.parts)PartIndex.unindex(part);
    sites.clear();
    CONTACT3.ruins.reset();
    RubbleView.reset();
  }
  return {collapse,chip,broken,reset};
})();
