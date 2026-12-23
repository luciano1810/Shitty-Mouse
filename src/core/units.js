// 世界以米为单位，模拟坐标以像素计。旧城区和阁楼保留原来的边线与层高。
const TILE = 40;
const U3 = 1 / TILE;
const FLOOR1_Y = 3.2;
const WORLD_W = 99, WORLD_H = 94;
const w3x = px => px * U3;
const w3z = py => py * U3;
const w3px = x => x / U3;
if(typeof module!=='undefined')module.exports={TILE,FLOOR1_Y,WORLD_W,WORLD_H};
