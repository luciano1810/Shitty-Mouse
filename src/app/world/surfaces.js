// 路面未铺设前，城市使用桥梁测绘高度。完成后改用与画面一致的实际铺面。
CITY3D.bindSurfaces({streets:CR3,works:CW3,parks:CG3});

// 坐标相同的地面、桥面和地下车道彼此独立。地面查询不推断玩家的所在层。
let stationPaving;
function stationGround(x,z){
  stationPaving??=StationEntry.apronSampler(CITY3D);
  return stationPaving(x,z);
}
function streetGround(px,py,tunnel=false){
  const x=px/TILE,z=py/TILE;
  if(CITY3D.worksite.contains(x,z,2.1)){
    const y=SITE3.ground(px,py);
    if(y!=null)return y;
  }
  const road=newBayRoads.ground(x,z,tunnel);
  const apron=tunnel?null:stationGround(x,z);
  if(road!=null)return apron==null?road:Math.max(road,apron);
  const y=CITY3D.walkHeightAt(x,z);
  if(apron!=null)return Math.max(apron,y??0);
  const tread=TIDE_ISLES.ground(x,z);
  if(tread!=null)return Math.max(y??tread,tread);
  if(y!=null)return y;
  return RoadDesign.terrainY(x,z);
}
function playerGround(){
  if(G.inBuilding)return 0;
  if(rat.ride?.cabin)return rat.ride.y;
  if(TIDE_FERRY.riding())return TIDE_FERRY.height();
  if(rat.deck)return rat.deck.y;
  if(BAYRAIL.active())return BAYRAIL.height();
  return streetGround(rat.x,rat.y,rat.bayTunnel);
}

// 主角和跟拍共用脚下的世界标高。阁楼、站台和甲板不能叠加下方街面的铺装。
// 跳跃单独处理，镜头可以平滑跟随腾空的部分。
function playerSceneGround(x=rat.x/TILE,z=rat.y/TILE){
  if(TideSewer.active())return TideSewer.height();
  if(TIDE_RUNAWAY.active())return TIDE_RUNAWAY.state().y;
  if(G.fall)return G.fall.height;
  if(rat.stairway)return rat.stairway.y;
  if(G.inBuilding||G.floor){
    const y=WorldManager.layerHeight();
    return CITYGAME.onStairs()?y:y+CONTACT3.footing(x,z,G.floor);
  }
  if(rat.deck||BAYRAIL.active()||TIDE_FERRY.riding()||rat.ride?.cabin||SITE3.elevated())return playerGround();
  const y=streetGround(x*TILE,z*TILE,rat.bayTunnel);
  const lift=CONTACT3.footing(x,z,0);
  return lift?Math.max(y,lift):y;
}
