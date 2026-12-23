// 一栋楼只登记一次。用途和商户可以变化，生产方式、设计键和门牌不随 LOD 变化。
class BuildingCatalog {
  constructor(){
    this.byId=new Map();
  }
  register(building,production,design){
    const {id}=building;
    if(!id)throw new Error('建筑缺少 ID '+building.name);
    if(this.byId.has(id))throw new Error('重复建筑 '+id);
    if(production==='special'){
      if(!design)throw new Error('建筑 '+id+' 缺少专属设计');
      building.design=design;
    }else if(production!=='standard'||design){
      throw new Error('建筑 '+id+' 的生产方式无效 '+production);
    }
    building.production=production;
    this.byId.set(id,building);
    return building;
  }
  // 在装配时一次性检查实际使用的入口。不能把缺失的专属设计退回通用模板。
  generators(buildings,standard,special){
    const entries=new Map();
    for(const b of buildings){
      if(this.byId.get(b.id)!==b)throw new Error('未登记建筑 '+b.id);
      const generate=b.production==='special'?special[b.design]:standard;
      if(typeof generate!=='function')throw new Error('建筑 '+b.id+' 缺少生成器 '+(b.design||b.production));
      if(entries.has(b.id))throw new Error('重复生成建筑 '+b.id);
      entries.set(b.id,generate);
    }
    return entries;
  }
}
if(typeof module!=='undefined')module.exports=BuildingCatalog;
