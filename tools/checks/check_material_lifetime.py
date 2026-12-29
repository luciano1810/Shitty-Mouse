"""Exercise hidden main and shadow overrides after their JS material retires."""
from host import check_project

# Match the resource IDs and commands in Scene::retire. Force the renderer
# to inspect an old override by updating its mesh after hiding the instance.
SCRIPT = """\
var Tide = {}, navigator = {};
const matrix = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
function shape(id) {
  __bridge(1, id, 0, new Float32Array([0,0,0, 1,0,0, 0,1,0]),
    new Float32Array([0,0,1, 0,0,1, 0,0,1]), null, null, null, 0, 3, 0, 0);
}
function create(id) {
  shape(id);
  const m = new Float32Array(40);
  m.fill(1, 0, 4);
  m[8] = 0.7;
  m[11] = 20;
  __bridge(2, id, 0, m);
}
function scene(...extra) {
  const q = new Float32Array([1,1,1,0, ...matrix, ...extra]);
  const view = new Float32Array(31);
  view[28] = 1;
  view[30] = 85;
  __bridge(5, q, q.length, view);
}
function drop(...ids) { __bridge(15, new Uint32Array(ids)); }
function tideBoot() {
  create(1);
  return '{}';
}
let frame = 0;
function tideTick() {
  const id = 2 + Math.floor(frame / 10) * 3;
  switch (frame++ % 10) {
    case 0: create(id); scene(id,id,id,1, ...matrix); break;
    case 1: scene(); drop(2,id); break;
    case 2: scene(); shape(id); break;
    case 3: scene(); drop(1,id); break;
    // Reuse the same slot with a different mesh and material.
    case 4: create(id+1); scene(id,id+1,id+1,1, ...matrix); break;
    case 5: scene(); drop(2,id+1, 1,id+1, 4,id); break;
    case 6: {
      // More than 96 instances activates the split shadow MultiMesh.
      create(id+2);
      const instances = new Float32Array(100 * 16);
      for (let i = 0; i < 100; i++) instances.set(matrix, 16 * i);
      __bridge(4, id+2, id+2, 100, instances, null, 3, null);
      scene(id+2,id+2,id+2,3, ...matrix);
      break;
    }
    case 7: scene(); drop(2,id+2); break;
    case 8: scene(); shape(id+2); break;
    case 9: scene(); drop(4,id+2, 1,id+2); break;
  }
  return '{}';
}
"""

DRIVER = """\
extends SceneTree

func _initialize():
    call_deferred("test_lifetime")

func test_lifetime():
    var game = ClassDB.instantiate(&"TideRuntime")
    root.add_child(game)
    if game.boot("{}", 1360, 850, false, false) != "{}":
        printerr("Boot failed ", game.last_error())
        quit(1)
        return
    for i in 40:
        if game.tick(1.0 / 60.0, "[]") != "{}":
            printerr("Tick failed ", i, game.last_error())
            quit(1)
            return
        await process_frame
        var m = game.metrics()
        if i % 10 == 6 and (m.instances != 2 or m.batches != 1 or m.submitted != 2):
            printerr("Missing batch ", i, m)
            quit(1)
            return
        if i % 10 == 9 and (m.materials != 1 or m.meshes != 1 or m.instances != 1 or m.batches != 0):
            printerr("Retained scene resources ", i, m)
            quit(1)
            return
    game.shutdown()
    game.free()
    print("[PASS] material lifetime")
    quit()
"""

if __name__ == "__main__":
    with check_project() as (project, run):
        (project / "runtime/scripts.lst").write_text("lifetime.js\n")
        (project / "lifetime.js").write_text(SCRIPT)
        (project / "lifetime.gd").write_text(DRIVER)
        run("lifetime.gd", [], capture=None, frames=80, size="1360x850",
            timeout=90, markers=["[PASS] material lifetime"])
