const plan=require('./architecture.cjs')
const rooms=require('../../../src/worldgen/buildings/special/hospital/rooms.js')
module.exports=(k,city)=>rooms(k,city,plan)
