"""Move several disjoint instance clusters through the same narrow camera."""
from host import check_project

SCRIPT = """\
var Tide = {}, navigator = {};
const unit = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
function shape(x) {
  __bridge(1, 1, 0, new Float32Array([x,0,0, x+1,0,0, x,1,0]),
    new Float32Array([0,0,1, 0,0,1, 0,0,1]), null, null, null, 0, 3, 0, 0);
}
function populate(shift) {
  // 40 at 0, 60 at +100, 80 at -100 and 20 inactive LOD slots.
  const a = new Float32Array(200*16);
  for (let i = 0; i < 180; i++) {
    a.set(unit, i*16);
    a[i*16+12] = (i<40 ? 0 : i<100 ? 100 : -100) + shift;
  }
  __bridge(4, 1, 1, 200, a, null, 3, null);
}
function tideBoot() {
  const m = new Float32Array(40);
  m.fill(1, 0, 4);
  m[8] = .7;
  m[11] = 20;
  __bridge(2, 1, 0, m);
  shape(0);
  populate(0);
  return '{}';
}
let frame = 0;
function tideTick() {
  const i = frame++;
  const x = i<3 || i===7 ? 0 : 100;
  const view = new Float32Array(31);
  view.set([1,0,0,5-x, -1,0,0,5+x]);
  view[24] = x;
  view[28] = 1;
  view[30] = 20;
  const matrix = unit.slice();
  if (i>=5) matrix[12] = 200;
  if (i===10) populate(-100);    // same number of slots, different source
  if (i===13) shape(-100);       // same mesh ID, different local AABB
  if (i>=16) matrix[0] = -1;    // flip the basis, keep the same translation
  const q = new Float32Array([1,1,1, i===4 ? 2 : 3, ...matrix]);
  __bridge(5, q, q.length, view);
  return '{}';
}
"""

DRIVER = """\
extends SceneTree

func _initialize():
    call_deferred("test_bounds")

func test_bounds():
    var game = ClassDB.instantiate(&"TideRuntime")
    root.add_child(game)
    if game.boot("{}", 1360, 850, false, false) != "{}":
        printerr("Boot failed ", game.last_error())
        quit(1)
        return
    var expected = [40,40,40,60,60,80,80,0,80,80,40,40,40,60,60,60,0,0,0]
    for i in expected.size():
        if game.tick(1.0/60.0, "[]") != "{}":
            printerr("Tick failed ", i, game.last_error())
            quit(1)
            return
        var m = game.metrics()
        if m.drawn_instances != expected[i] or m.drawn_instances + m.culled_instances != 200:
            printerr("Incorrect visible count ", i, " expected ", expected[i], " got ", m)
            quit(1)
            return
        await process_frame
    game.shutdown()
    game.free()
    print("[PASS] instance bounds")
    quit()
"""

if __name__ == "__main__":
    with check_project() as (project, run):
        (project / "runtime/scripts.lst").write_text("instances.js\n")
        (project / "instances.js").write_text(SCRIPT)
        (project / "instances.gd").write_text(DRIVER)
        run("instances.gd", [], capture=None, frames=50, size="1360x850",
            timeout=90, markers=["[PASS] instance bounds"])
