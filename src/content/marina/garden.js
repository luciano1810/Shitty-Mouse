function gardenObjects(view,assets,contacts,lamps){
  const {owners,build}=view;
  function attach(p){
    for(const o of p.objs){
      if(o.gardenIndex==null)continue;
      const parts=owners[o.gardenIndex];
      if(!parts)continue;
      const remove=()=>{
        if(parts.string)assets.remove(parts.string);
        assets.remove(parts);
      };
      if(o.broken){remove();continue}
      // 临时房间的碎片会被直接丢弃。外壳的几何区间须用可恢复的破坏记录，
      // 换层后仍保持损伤，重新开始游戏时 assets.reset 会一起还原。
      o.beforeBreak=remove;
      contacts.resetParts(o);
      for(const [x,z,w,d,lo,hi,yaw,disc] of parts.hulls)
        contacts.record(o,p.x0+x,p.y0+z,w,d,p.surfaceY+lo,p.surfaceY+hi,yaw,disc);
      contacts.room(p).object(o);
    }
  }
  return {build,attach,update:()=>view.update(lamps())};
}
