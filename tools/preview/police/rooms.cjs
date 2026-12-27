const rooms=require('../../../src/worldgen/buildings/special/police/rooms.js')
module.exports=({proposal})=>rooms({...require('./kit.cjs'),...require('./vehicles.cjs')},proposal)
