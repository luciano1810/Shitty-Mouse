// 裙楼内部沿用城市世界坐标。北翼为开放站厅，雨棚和洞口按现场位置查询。
function marinaAccess(open,opening,railActive,bridgeOpen){
  const m=TIDE_MARINA_FORM,X=m.x0,Z=m.y0;
  const {panelDistance}=MarinaFacade;
  const inside=()=>G.inBuilding?.id===m.id;
  // Street crowds can be in the north lobby while the player is on a
  // train or outside. Their rain cover must be local to each pedestrian.
  const inHall=(x,z)=>m.inWing(x,z)&&open();
  const extent=(x,z)=>x>X-10&&x<X+m.w+10&&z>m.streetZ-6&&z<Z+m.d+13;

  // The north wing has no street tile transition until the player reaches
  // the shops. Use the footprint for sound, light and precipitation there.
  // null leaves all other buildings, stations and streets to their own rules.
  function shelter(x,z){
    if(x<X-7||x>X+m.w+1||z<583||z>Z+m.d+.04||!open())return null;
    if(inside()){
      if(G.inBuilding.level!==3)return true;
      if(m.inGarden(x,z)||m.inside(3,x-X,z-Z))return true;
      return x>=1285.13&&x<=1312.85&&z>=Z&&z<=Z+5.01;
    }
    if(G.inBuilding||G.floor||rat.deck)return null;
    if(m.inWing(x,z))return true;
    if(railActive()){
      const dx=x-m.shaft.x,dz=z-m.shaft.z,f=m.facing;
      const a=dx*f.x+dz*f.z,b=dz*f.x-dx*f.z;
      if(a>=-19.284&&a<=19.48&&Math.abs(b)<=19.31)return true;
    }
    return null;
  }
  function aperture(x,z,level){
    if(level===3&&z<Z&&m.inGarden(x+.5,z+.5,-.63))return true;
    if(x<X-2||x>X+m.w+1||z<Z-2||z>Z+m.d+1)return false;
    const n=z===Z-1,s=z===Z+m.d;
    const offset=Math.abs(x+.5-m.axis);
    if(n&&offset<3.1&&(!level||level===2&&bridgeOpen()))return true;
    if(!level&&s&&offset<2.15)return true;
    if(!level)for(const h of opening)if(panelDistance(h,x+.5,z+.5)<1.03)return true;
    if(level===3){
      // Interior planning uses a one-cell wall around the workspaces for
      // pathfinding. At player scale the oriented glass is the real wall.
      const u=x+.5-X,v=z+.5-Z;
      if(m.inside(3,u,v)&&!m.inside(3,u,v,1.01))return true;
    }
    return false;
  }
  return {inside,inHall,shelter,extent,aperture};
}
