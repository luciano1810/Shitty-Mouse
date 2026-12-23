// Use the same city data as the Godot scene. This module only exposes
// the vectors for the desktop pattern and station names in map_type.png.
'use strict'
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const read=(p)=>fs.readFileSync(path.resolve(__dirname,'../..',p),'utf8')
const pieces=['src/core/math','src/worldgen/transit/rail/stations','src/worldgen/buildings/catalog','src/worldgen/buildings/special/marina/form','src/worldgen/geography','src/worldgen/roads/airport','runtime/deeds','runtime/lots','game/cityplan3d']
const city=vm.runInNewContext(pieces.map(p=>read(p+'.js')).join('\n;\n')+'\n;CITY3D',{console})
// Glyph indices are stable even when a route changes station order. Follow
// the renderer's grid, then check it against the currently generated city.
const definition=read('ui/atlas.gd').match(/^const\s+PLATE_NAMES\s*=\s*(\[.*\])\s*$/m)
if (!definition) throw new Error('Cannot find PLATE_NAMES in ui/atlas.gd')
const plates=JSON.parse(definition[1])
if (new Set(plates).size!==plates.length || Math.ceil(plates.length/4)!==6)
  throw new Error('PLATE_NAMES must match the 4 by 6 grid in ui/atlas.gd')
for (const s of city.stations) {
  if (!plates.includes(s.name)) throw new Error('Add station to PLATE_NAMES: '+s.name)
}
function pts(arr,step=2){
 let x=-999,y=-999,v=[]
 for (const p of arr){
   let a=Math.round(p.x??p[0]),b=Math.round(p.z??p.y??p[1])
   if (Number.isFinite(a+b)&&(Math.hypot(a-x,b-y)>step || p===arr.at(-1))){v.push([a,b]);x=a;y=b}
 }
 return v
}
module.exports={
 land:city.landforms.map(l=>pts(l.outline||l.points,4)),
 roads:city.roads.filter(r=>!r.elevated&&r.points?.length>1).map(r=>[r.width>=4.75?1:0,pts(r.points,5)]),
 decks:city.highways.map(r=>pts(r.points,5)),
 rails:city.railways.map(r=>[r.code,r.name]),
 plates,
}
