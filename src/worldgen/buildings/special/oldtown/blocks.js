// 由原始地块和户型键确定边界。沿用屋顶物品、破坏记录中的 old-X-Z 门牌。
const LOT_PLAN = [
  ['house',        'residence', 'park',       'residence'],
  ['mall',         'park',      'residence',  'square'],
  ['residence',    'residence', 'lot',        'park'],
  ['park',         'square',    'residence',  'lot'],
  ['residence',    'residence', 'park',       'supermarket']
];

const OldTownBuildings=(()=>{
  const buildings=[];
  const lots=LOT_PLAN.map((row,j)=>row.map((kind,i)=>{
    if(!['house','residence','mall','supermarket'].includes(kind))return null;
    const [left,right]=CITY.blocksX[i],[top,bottom]=CITY.blocksY[j];
    const key=i+','+j,home=kind==='house',shop=kind==='mall'||kind==='supermarket';
    const x0=home?HOUSE.dx:left+1,z0=home?HOUSE.dy:top+1;
    const id='old-'+x0+'-'+z0;
    const layout=RESIDENCE_DESIGNS[key];
    if(kind==='residence'&&!layout)throw new Error('建筑 '+id+' 缺少户型 '+key);
    // x1、z1 是外墙的外沿，与屋顶和遮挡采样一致。画格时扣掉最后一格。
    const x1=home?x0+HOUSE.iw+1:shop?right:x0+layout.size[0]+2;
    const z1=home?z0+HOUSE.ih+1:shop?bottom-(kind==='mall'?0:2):z0+layout.size[1]+2;
    if(x1>right+1||z1>bottom+1)throw new Error('建筑 '+id+' 超出地块 '+key);
    const floors=[{level:0,y:0}];
    if(home)floors.push({level:1,y:FLOOR1_Y});
    if(kind==='mall')floors.push({level:1,y:2.15,mezzanine:true});
    const b=CITY3D.catalog.register({id,kind,key,layout,shop,legacy:true,x0,z0,x1,z1,floors,
      lot:{bi:i,bj:j,x0:left,y0:top,x1:right,y1:bottom}},'special',kind);
    buildings.push(b);
    return b;
  }));
  const generators=CITY3D.catalog.generators(buildings,null,{
    house:(grid,b,level)=>level?buildHouseAttic(grid):buildHouseGround(grid),
    residence:makeResidence,mall:makeMall,supermarket:makeSupermarket
  });
  function stamp(grid,b,level=0){
    const {x0,x1,y0,y1}=b.lot;
    if(b.kind!=='house')carve(grid,x0,y0,x1-x0+1,y1-y0+1,b.kind==='mall'?'a':'c');
    const start=CITY_OBJS.length;
    generators.get(b.id)(grid,b,level);
    if(b.shop){
      const items=CITY_OBJS.slice(start);
      const market=b.kind==='supermarket';
      alignShopfront(grid,items,x0,x1,market?y1-2:y1,market?y1-1:y1);
    }
  }
  return {buildings,home:lots[0][0],at:(i,j)=>lots[j][i],stamp};
})();
