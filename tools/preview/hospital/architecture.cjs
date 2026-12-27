const plan=require('../../../src/worldgen/buildings/special/hospital/definition.js')
const shell=require('../../../src/render/buildings/special/hospital/architecture.js')
module.exports={...plan,shell:k=>shell(k,plan)}
