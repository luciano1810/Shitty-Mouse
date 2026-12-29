// 模型与预热共用一个 GPU 缓存。场地和运营数据按实际绘制帧读取。
const SceneSubmit=sceneSubmission({
  get roads(){return RoadDamage;},
  roadTouches:box=>RoadDamage.count>0&&RoadRubble.touches(box),
  get ferry(){return TIDE_FERRY;},
  get sewer(){return TideSewer;},
  gateAvailable:id=>TIDE_STRUCTURE.available(id),
  prepareWater:camera=>CWATER?.prepare(camera)
});
