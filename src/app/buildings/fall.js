// 新湾城的车道和商业体共用场景根节点，只有商业体跟随冲击波。
const BuildingFall=fallingShells(CB3,CBAY,b=>b.newBay?CITYGAME.groups().newBay.userData.mall:null);
