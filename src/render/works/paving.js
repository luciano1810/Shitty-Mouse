function worksPaving(layout,materials,painter){
  const {LOT_Y}=layout;
  const {GROUND_THEMES, asC, getMaterials}=materials;
  const {Buf}=painter;
  var globalGround = {};        // theme -> Buf（普通地段，羽化边）
  var globalGroundUnder = {};   // theme -> Buf（桥下抬高垫层，实心）
  var globalDecal = null;       // 污渍 / 桥下阴影（全局 1 call）
  var globalPool = null;        // 地面光池（全局 1 call）
  var globalAda = null;         // 无障碍车位白色图标贴片（全局 1 call）
  /* ---------- 地面 / 污渍 / 光池：全局合并 ---------- */
  function addGroundQuad(theme, x0, z0, x1, z1, tint, under) {
    var store = under ? globalGroundUnder : globalGround;
    if (!store[theme]) store[theme] = new Buf();
    var buf = store[theme];
    var y = LOT_Y;
    var c = [tint, tint, tint];
    var u0, u1, v0, v1;
    if (under) { u0 = x0 / 8; u1 = x1 / 8; v0 = z0 / 8; v1 = z1 / 8; }
    else { u0 = 0; u1 = 1; v0 = 0; v1 = 1; }
    var a = buf.vtx(x0, y, z0, 0, 1, 0, c, u0, v0);
    var b = buf.vtx(x1, y, z0, 0, 1, 0, c, u1, v0);
    var cc = buf.vtx(x1, y, z1, 0, 1, 0, c, u1, v1);
    var d = buf.vtx(x0, y, z1, 0, 1, 0, c, u0, v1);
    buf.quadIdx(a, d, cc, b);
  }
  function addDecal(cx, cz, w, d, y, color) {
    if (!globalDecal) globalDecal = new Buf();
    var c = asC(color);
    var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    var yy = y;
    var a = globalDecal.vtx(x0, yy, z0, 0, 1, 0, c, 0, 0);
    var b = globalDecal.vtx(x1, yy, z0, 0, 1, 0, c, 1, 0);
    var cc = globalDecal.vtx(x1, yy, z1, 0, 1, 0, c, 1, 1);
    var dd = globalDecal.vtx(x0, yy, z1, 0, 1, 0, c, 0, 1);
    globalDecal.quadIdx(a, b, cc, dd);
  }
  function addPool(cx, cz, r, color, kind, x0, z0, x1, z1) {
    if (!globalPool) globalPool = new Buf();
    var c = asC(color);
    var y = LOT_Y + (kind === 'cool' ? .011 : .010);
    var u0=.5+(x0-cx)/(2*r), u1=.5+(x1-cx)/(2*r);
    var v0=.5+(z0-cz)/(2*r), v1=.5+(z1-cz)/(2*r);
    var a = globalPool.vtx(x0, y, z0, 0, 1, 0, c, u0, v0);
    var b = globalPool.vtx(x1, y, z0, 0, 1, 0, c, u1, v0);
    var cc = globalPool.vtx(x1, y, z1, 0, 1, 0, c, u1, v1);
    var dd = globalPool.vtx(x0, y, z1, 0, 1, 0, c, u0, v1);
    globalPool.quadIdx(a, b, cc, dd);
  }
  function addAdaDecal(cx, cz, size, y) {
    if (!globalAda) globalAda = new Buf();
    var s = size / 2, c = [1, 1, 1];
    var a = globalAda.vtx(cx - s, y, cz + s, 0, 1, 0, c, 0, 0);
    var b = globalAda.vtx(cx + s, y, cz + s, 0, 1, 0, c, 1, 0);
    var cc = globalAda.vtx(cx + s, y, cz - s, 0, 1, 0, c, 1, 1);
    var d = globalAda.vtx(cx - s, y, cz - s, 0, 1, 0, c, 0, 1);
    globalAda.quadIdx(a, b, cc, d);
  }
  function markY(y) {
    // 车位底色、细线、图标有先后层次。站台盲道等已经有实体支撑的标高保持原样。
    return y<.105 ? LOT_Y+.002+Math.max(0,y-.052)*.18 : y;
  }

  function buildGround(root){
    const m=getMaterials();
    function add(buf,material,label,order,shadow=false){
      if(!buf)return;
      const mesh=new THREE.Mesh(buf.geometry(),material);
      mesh.name='cw3:'+label;
      mesh.receiveShadow=shadow;
      mesh.renderOrder=order;
      root.add(mesh);
    }
    for(const th of GROUND_THEMES)add(globalGround[th],m.ground[th],'ground:'+th,1,true);
    for(const th of GROUND_THEMES)add(globalGroundUnder[th],m.groundUnder[th],'ground-under:'+th,0,true);
    add(globalDecal,m.decal,'decals',3);
    add(globalPool,m.pool,'pools',4);
    add(globalAda,m.ada,'ada-icons',5);
    globalGround={}; globalGroundUnder={};
    globalDecal=globalPool=globalAda=null;
  }
  return {addAdaDecal, addDecal, addGroundQuad, addPool, buildGround, markY};
}
