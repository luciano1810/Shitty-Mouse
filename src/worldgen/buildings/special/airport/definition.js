function terminalDefinition(region, makeStyle, registerFloors){
  const t=region.terminal;
  const b={id:t.id,name:t.name,kind:'civic',use:'terminal',airport:true,
    district:'sail-quay',floorCount:t.floors,height:t.storey*2+1.8,floorHeight:t.storey,baseY:0,
    x0:t.x0,y0:t.y0,w:t.w,d:t.d,x1:t.x0+t.w-1,y1:t.y0+t.d-1,
    landmark:true,entrance:{x:t.x0-1,y:t.y0+Math.floor(t.entranceV),dir:'W'}};
  b.style=makeStyle(b,b.kind,b.district,1204);
  b.shafts={stairs:[30,7,3,5],elevator:[20,9,3,3]};
  registerFloors(b,'special','terminal');
  b.floors.forEach((f,i)=>{
    f.theme=i?'出发大厅 · 安检 · 候机':'到达大厅 · 行李提取';
    f.tenant=i?'出发  DEPARTURES':'到达  ARRIVALS';
    f.program=i?'lobby':'retail';f.label=(i+1)+'F';f.y=i*t.storey;f.height=t.storey;
  });
  return b;
}
if(typeof module!=='undefined')module.exports=terminalDefinition;
