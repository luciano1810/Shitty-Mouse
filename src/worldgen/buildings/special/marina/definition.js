function marinaDefinition(region, makeStyle, registerFloors){
  // The station, mall, workspaces and pier share one north/south axis.
  // Append after the legacy lots so saved addresses and layouts are stable.
  const m=region.marina;
  const centre={id:m.id,name:m.name,kind:'mall',use:'mall',marina:true,district:'sail-quay',
    x0:m.x0,y0:m.y0,w:m.w,d:m.d,x1:m.x0+m.w-1,y1:m.y0+m.d-1,
    floorCount:m.floors,floorHeight:m.storey,height:m.floors*m.storey,baseY:0,
    landmark:true,entrance:{x:Math.floor(m.axis),y:m.y0-1,dir:'N'}};
  centre.style={...makeStyle(centre,centre.kind,centre.district,709),roof:'setback',facade:'glass'};
  centre.shafts={stairs:[28,8,3,5],elevator:[22,10,3,3]};
  registerFloors(centre,'special','marina');
  const uses=['retail','retail','restaurant','office','office'];
  const levels=['轨道大堂 · 客运码头','潮集百货 · 中庭','换乘站厅 · 海景餐厅','航务办公 · 空中花园','湾区航运 · 会议中心'];
  centre.floors.forEach((f,i)=>{
    f.theme=f.tenant=levels[i];f.program=uses[i];f.label=(i+1)+'F';
    f.shops=undefined;
    if(i>=3)f.work={type:i===3?'desks':'meeting',sector:'finance',program:f.program,
      theme:f.theme,tenant:f.tenant};
  });
  return centre;
}
if(typeof module!=='undefined')module.exports=marinaDefinition;
