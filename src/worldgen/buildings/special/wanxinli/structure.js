// 西楼的四根角柱只承到茶园。钟楼另有支承，车站、绕梯通道和街面不计入楼板。
function wanxinliStructure(b){
  const floors=b.floors.map((_,level)=>{
    const p=FloorPlans.generate(b,level);
    return floorLayout(p,(i,j)=>{
      const x=p.x0+i,z=p.y0+j;
      if(!level)return 1;
      // lanes 在摆放桌椅前生成，保留家具脚下的楼板，排除退台、挑空和井道。
      if(!p.lanes[j*p.w+i])return 0;
      // 站厅口和南门街上方的商业廊由车站与南翼承担，不向下落进不存在的西楼房间。
      if(level===3&&(z>=92||z>=89&&x>=217))return 2;
      if(level===4&&z>=94)return 2;
      if(level===4&&(x>=230||z>=89&&x<227))return 0;
      // 两道临街柱墙自地面直抵三楼，行人廊和车行道分别留在柱墙之间。
      if(level===2&&(x===211||x===213))return 2;
      if(level===4&&z===88&&x>=222&&x<=224)return 2;
      // 跨过站口的东段、检修梯前室和机座是独立承台。楼板孔只通向本楼
      // 有落脚面的区域，三楼跨中街的一段例外，下面是露天街道。
      if((level===3&&x>=219)||(level>=4&&(x>=227||z>=89)))return 2;
      return 1;
    });
  });
  const bays=cornerBays({x0:b.x0,x1:b.x1+1,z0:b.y0,z1:b.y1+1},level=>level<4);
  return {floors,bays};
}
