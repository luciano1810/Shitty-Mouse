extends Node3D
## Local Jolt island around the player. The persistent city can be several
## square kilometres. Only colliders close to an awake prop enter the solver.
const Loose = preload("res://runtime/loose_body.gd")
const Forms = preload("res://runtime/physical_models.gd")
const FX = preload("res://runtime/effects.gd")
var dolls = preload("res://runtime/ragdolls.gd").new()
var forms = Forms.new()
var player = AnimatableBody3D.new()
var terrain = StaticBody3D.new()
var structure = StaticBody3D.new()
var fx = FX.new()
var bodies: Dictionary = {}
var cargo_views: Dictionary = {}
var shapes: Dictionary = {}
var phys_mats: Dictionary = {}
var box_pool: Array = []
var cyl_pool: Array = []
var assets_by_shape: Dictionary = {}
var contacts: Array = []
var actor_size = 0.
var scope = ""
var serial = -1
var suspended = false
var last_player = Vector3.ZERO
var solver_ticks = 0
var received_impacts = 0
var broken_count = 0
var slide_x = 0.0
var slide_z = 0.0
var floor_shape: CollisionShape3D
var weather_wet = 0.0
var last_sent = -1
var floor_pos = Vector3.ZERO
var proxy_valid = false

func _ready() -> void:
	add_child(dolls)
	fx.forms = forms
	add_child(fx)
	structure.collision_layer = 1
	structure.collision_mask = 0
	terrain.collision_layer = 1
	terrain.collision_mask = 0
	terrain.physics_material_override = PhysicsMaterial.new()
	terrain.physics_material_override.friction = .69
	add_child(terrain)
	floor_shape = CollisionShape3D.new()
	floor_shape.shape = BoxShape3D.new()
	# 14 m simulation radius + 3 m before recentering + room for a sliding
	# pelvis and outstretched limbs. No edge under a still-active island.
	floor_shape.shape.size = Vector3(44,.30,44)
	terrain.add_child(floor_shape)
	add_child(structure)
	player.collision_layer = 4
	player.collision_mask = 0
	player.sync_to_physics = false
	add_child(player)

func _exit_tree() -> void:
	for node in box_pool:
		node.free()
	for node in cyl_pool:
		node.free()
	box_pool.clear()
	cyl_pool.clear()

func _recycle_shape(node: CollisionShape3D) -> void:
	structure.remove_child(node)
	if node.shape is CylinderShape3D:
		if cyl_pool.size() < 96:
			cyl_pool.append(node)
			return
	elif node.shape is BoxShape3D and box_pool.size() < 384:
		box_pool.append(node)
		return
	node.queue_free()

func _reset_graph() -> void:
	dolls.clear()
	grip = []
	grip_id = -1
	for node in cargo_views.values():
		node.visible = false
		node.queue_free()
	cargo_views.clear()
	for o in bodies.values():
		o.queue_free()
	for shape in shapes.values():
		_recycle_shape(shape)
	contacts.clear()
	bodies.clear()
	shapes.clear()
	assets_by_shape.clear()
	fx.dispose()
	proxy_valid = false
	last_sent = -1

var grip: Array = []
var grip_id := -1
var grip_local := Vector3.ZERO

# 在物理步内追踪嘴前的目标点。阻尼按相对速度计算，物件撞墙时仍由 Jolt 解算。
func _physics_process(dt: float) -> void:
	if suspended:
		return
	solver_ticks += 1
	dolls.step(dt)
	if grip.is_empty():
		return
	var prop: RigidBody3D = bodies.get(int(grip[0]))
	if not prop:
		return
	var delta := Vector3(grip[1],grip[2],grip[3]) - prop.position
	if grip_id != int(grip[0]):
		grip_id = int(grip[0])
		# Keep hold of the original surface point as the item rolls and turns.
		var half := Vector3(grip[6],grip[7],grip[8])*.5
		var toward := prop.basis.inverse() * delta
		if prop.kind in ["ball","apple","orange"]:
			grip_local = toward.normalized()*half.x
		else:
			grip_local = toward.clamp(-half,half)
	var arm := prop.basis*grip_local
	delta -= arm
	if delta.length_squared() > 4.:
		grip.clear()
		return
	var velocity := Vector3(grip[4],0.,grip[5])
	velocity -= prop.angular_velocity.cross(arm)
	var omega := 25. / sqrt(1. + prop.mass)
	var accel := delta * omega * omega + (velocity - prop.linear_velocity) * (1.8 * omega)
	accel.y += 9.8 / (1. + prop.mass * 3.)
	prop.sleeping = false
	prop.apply_impulse(accel.limit_length(215. / (1. + prop.mass)) * dt * prop.mass,arm*.42)
	prop.angular_velocity *= exp(-dt * 7.)

func impact(id: int, other: int, speed: float, point: Vector3) -> void:
	if contacts.size() >= 36 or suspended or not bodies.has(id):
		return
	contacts.append([id,other,speed,point.x,point.y,point.z])
	received_impacts += 1

func _solid_key(a: Array) -> int:
	# Zero-allocation deterministic key for static collider entries [cx,cy,cz,sx,sy,sz,rot,cyl,asset].
	var h: int = int(roundf(float(a[0]) * 50.0)) * 73856093
	h = (h * 31) ^ (int(roundf(float(a[1]) * 50.0)) * 19349663)
	h = (h * 31) ^ (int(roundf(float(a[2]) * 50.0)) * 83492791)
	h = (h * 31) ^ (int(roundf(float(a[3]) * 50.0)) * 265443576)
	h = (h * 31) ^ (int(roundf(float(a[4]) * 50.0)) * 91815541)
	h = (h * 31) ^ (int(roundf(float(a[5]) * 50.0)) * 374761393)
	h = (h * 31) ^ (int(roundf(float(a[6]) * 100.0)) * 668265263)
	h = (h * 31) ^ (int(a[7]) * 1274126177)
	h = (h * 31) ^ int(a[8])
	return h

# Walkable piles have a fixed local triangle grid. Keep its diagonals in sync
# with sandProfile.sample(). Only construct faces on a static cache miss.
func _mound_shape(a: Array, size: Vector3) -> ConcavePolygonShape3D:
	var heights: Array = a[9]
	var cols := int(a[10])
	var rows := int(float(heights.size()) / cols)
	var vertices := PackedVector3Array()
	vertices.resize(heights.size())
	for j in rows:
		for i in cols:
			var k := j * cols + i
			vertices[k] = Vector3(size.x * (float(i)/(cols-1)-.5), heights[k], size.z * (float(j)/(rows-1)-.5))
	var faces := PackedVector3Array()
	for j in range(rows-1):
		for i in range(cols-1):
			var k := j * cols + i
			var p := vertices[k]
			var q := vertices[k+1]
			var r := vertices[k+cols]
			var s := vertices[k+cols+1]
			if maxf(p.y,maxf(q.y,r.y)) > 0.0:
				faces.append(p)
				faces.append(q)
				faces.append(r)
			if maxf(s.y,maxf(q.y,r.y)) > 0.0:
				faces.append(q)
				faces.append(s)
				faces.append(r)
	var mesh := ConcavePolygonShape3D.new()
	mesh.set_faces(faces)
	return mesh

func _scenery(data: Array, player_pos: Vector3) -> void:
	var remain = {}
	var dirty = false
	var far_budget = 16
	for a in data:
		var center = Vector3(a[0],a[1],a[2])
		var size = Vector3(a[3],a[4],a[5]).max(Vector3(.018,.018,.018))
		var key = _solid_key(a)
		if shapes.has(key):
			remain[key] = shapes[key]
			continue
		if remain.has(key) or not center.is_finite() or not size.is_finite():
			continue
		# Always add nearby colliders immediately; pace distant (>7m) additions so
		# entering a 300-collider downtown block never stalls Jolt in one frame.
		if center.distance_squared_to(player_pos) > 49.0:
			if far_budget <= 0:
				continue
			far_budget -= 1
		dirty = true
		var node: CollisionShape3D
		if a[7] == 2:
			node = CollisionShape3D.new()
			node.shape = _mound_shape(a,size)
		elif a[7]:
			if not cyl_pool.is_empty():
				node = cyl_pool.pop_back()
				var cylinder := node.shape as CylinderShape3D
				cylinder.radius = size.x*.5
				cylinder.height = size.y
			else:
				node = CollisionShape3D.new()
				var cylinder = CylinderShape3D.new()
				cylinder.radius = size.x*.5
				cylinder.height = size.y
				cylinder.margin = .003
				node.shape = cylinder
		else:
			if not box_pool.is_empty():
				node = box_pool.pop_back()
				var box := node.shape as BoxShape3D
				box.size = size
			else:
				node = CollisionShape3D.new()
				var box = BoxShape3D.new()
				box.size = size
				box.margin = .003
				node.shape = box
		node.set_meta("asset",int(a[8]))
		node.rotation.y = a[6]
		node.position = center
		structure.add_child(node)
		remain[key] = node
	for k in shapes:
		if not remain.has(k):
			dirty = true
			_recycle_shape(shapes[k])
	shapes = remain
	if not dirty:
		return
	# Indices can change when a tile leaves the local physics island. A Jolt
	# callback may still hold the previous frame's subshape index, so never
	# walk the engine ownership table with an untrusted contact index.
	assets_by_shape.clear()
	for owner_id in structure.get_shape_owners():
		if structure.shape_owner_get_shape_count(owner_id) != 1:
			continue
		var part = structure.shape_owner_get_owner(owner_id)
		if part != null and part.get_meta("asset",0) != 0:
			assets_by_shape[structure.shape_owner_get_shape_index(owner_id,0)] = part

func asset_at(index: int, point: Vector3) -> int:
	var part = assets_by_shape.get(index)
	if not is_instance_valid(part) or part.is_queued_for_deletion():
		return 0
	# A reused index must not charge the wrong piece of furniture.
	var p: Vector3 = part.transform.affine_inverse() * point
	var half: Vector3
	if part.shape is BoxShape3D:
		half = part.shape.size * .5
	else:
		half = Vector3(part.shape.radius,part.shape.height*.5,part.shape.radius)
	if (p.abs()-half).max(Vector3.ZERO).length_squared() > .0225:
		return 0
	return int(part.get_meta("asset",0))

func _avatar(data: Array, y: float) -> Vector3:
	var pos = Vector3(data[0],y,data[1])
	if actor_size != data[3]:
		actor_size = data[3]
		for child in player.get_children():
			child.queue_free()
		for offset in [data[5]*.91,0,-data[6]*.86]:
			var collider = CollisionShape3D.new()
			var ball = SphereShape3D.new()
			ball.radius = minf(data[4]*1.08,actor_size*.51)
			collider.shape = ball
			collider.position = Vector3(offset,ball.radius+.005,0)
			player.add_child(collider)
	# A floor change must never turn a ten-metre reposition into an impact.
	player.collision_layer = 4 if proxy_valid and pos.distance_squared_to(last_player)<.81 else 0
	proxy_valid = true
	player.position = pos
	player.rotation.y = -float(data[2])
	last_player = pos
	return pos

func _add_dynamic(a: Array):
	var body = Loose.new()
	var id = int(a[0])
	var kind: String = a[1]
	body.name = "Cargo_"+str(id)
	body.token = id
	body.kind = kind
	body.owner_world = self
	body.collision_layer = 2
	body.collision_mask = 1|2|4
	body.mass = maxf(.027,a[8])
	body.can_sleep = true
	body.continuous_cd = true
	body.max_contacts_reported = 6
	body.contact_monitor = true
	body.set_meta("tide_id",id)
	var pmat: PhysicsMaterial = phys_mats.get(kind)
	if pmat == null:
		pmat = PhysicsMaterial.new()
		pmat.friction = .16 if kind in ["trolley","shopping"] else .52 if kind == "ball" else .65
		pmat.bounce = .68 if kind=="ball" else .27 if kind in ["can","apple","orange"] else .1
		phys_mats[kind] = pmat
	body.physics_material_override = pmat
	body.angular_damp = 1.06 if kind in ["can","ball","orange","apple","drum"] else 2.38
	body.linear_damp = .24 if kind in ["can","ball","trolley","shopping"] else .38
	var dims = Vector3(a[5],a[6],a[7]).max(Vector3(.027,.027,.027))
	forms.construct(body,kind,dims)
	var collision = CollisionShape3D.new()
	if kind in ["apple","orange","ball"]:
		var s = SphereShape3D.new()
		s.radius = dims.x*.5
		collision.shape = s
	elif kind in ["can","bucket","bottle","drum"]:
		var s = CylinderShape3D.new()
		s.radius = dims.x*.49
		s.height = dims.y
		collision.shape = s
	elif kind == "cone":
		var hull = ConvexPolygonShape3D.new()
		var vertices = PackedVector3Array()
		for i in 8:
			var ray = Vector3(cos(i*PI*.25),0,sin(i*PI*.25))
			vertices.append(ray*dims.x*.53-Vector3.UP*dims.y*.5)
			vertices.append(ray*.028+Vector3.UP*dims.y*.5)
		hull.points = vertices
		collision.shape = hull
	elif kind in ["trolley","shopping"]:
		var s = BoxShape3D.new()
		s.size = Vector3(dims.x,.155,dims.z)
		collision.position.y = -.264
		collision.shape = s
		var handle = CollisionShape3D.new()
		var h = BoxShape3D.new()
		h.size = Vector3(.032,.53,dims.z*.9)
		handle.position = Vector3(-.285,.07,0)
		handle.shape = h
		body.add_child(handle)
		if kind == "shopping":
			var basket = CollisionShape3D.new()
			var basket_shape = BoxShape3D.new()
			basket_shape.size = Vector3(.53,.278,.36)
			basket.shape = basket_shape
			basket.position.y = .087
			body.add_child(basket)
		body.axis_lock_angular_x = true
		body.axis_lock_angular_z = true
	else:
		var s = BoxShape3D.new()
		s.size = dims
		collision.shape = s
	collision.shape.margin = .002
	body.add_child(collision)
	body.position = Vector3(a[2],a[3],a[4])
	body.quaternion = Quaternion(a[9],a[10],a[11],a[12]).normalized()
	if kind == "trolley" and body.basis.y.y < .97:
		body.axis_lock_angular_x = false
		body.axis_lock_angular_z = false
	body.linear_velocity = Vector3(a[13],a[14],a[15])
	body.angular_velocity = Vector3(a[16],a[17],a[18])
	body.prior_velocity = body.linear_velocity
	add_child(body)
	bodies[id] = body
	return body

func clear(next_serial: int) -> void:
	_reset_graph()
	pending_effects.clear()
	pending_pushes.clear()
	serial = next_serial

func suspend(on: bool) -> void:
	if suspended == on:
		return
	suspended = on
	for body in bodies.values():
		body.freeze = on
	dolls.suspend(on)
	fx.suspend(on)

var particle_quality = -1
var pending_effects: Array = []
var pending_pushes: Array = []

# Use the physical model and its last transform even across the floor boundary.
# The preview has no collider. A live body always owns the one visible copy.
func _sync_cargo_views(rows: Array, live: Dictionary) -> void:
	var seen = {}
	for a in rows:
		var id = int(a[0])
		if live.has(id):
			continue
		var node: Node3D = cargo_views.get(id)
		if not node:
			node = Node3D.new()
			forms.construct(node,a[1],Vector3(a[5],a[6],a[7]))
			cargo_views[id] = node
			add_child(node)
		node.position = Vector3(a[2],a[3],a[4])
		node.quaternion = Quaternion(a[8],a[9],a[10],a[11]).normalized()
		if a[12] and node.has_node("Liquid"):
			node.get_node("Liquid").visible = false
		seen[id] = true
	for id in cargo_views.keys():
		if not seen.has(id):
			cargo_views[id].visible = false
			cargo_views[id].queue_free()
			cargo_views.erase(id)

func sync(data: Dictionary, level: int, dt: float) -> void:
	if scope != data.scope or serial != data.serial:
		_reset_graph()
		pending_effects.clear()
		pending_pushes.clear()
		scope = data.scope
		serial = data.serial
	grip = data.get("grip", [])
	if grip.size()<9:
		grip = []
		grip_id = -1
	if bool(data.get("hitStop", false)):
		pending_effects.append_array(data.get("effects", []))
		pending_pushes.append_array(data.get("pushes", []))
		broken_count += data.get("removed", []).size()
		suspend(true)
		return
	suspend(false)
	var pos = _avatar(data.player,data.get("playerY",data.base))
	# The mouse can climb a mound without lifting the street under nearby bodies.
	pos.y = data.base
	if data.get("burrow",false) or data.get("heroDoll",false):
		player.collision_layer = 0
		proxy_valid = false
	# The ground plane shares the player's selected deck / floor, including
	# vertical travel. Furniture and railings are independent collision shapes.
	if floor_pos.distance_squared_to(pos)>9. or abs(floor_pos.y-pos.y)>.027 or floor_pos == Vector3.ZERO:
		terrain.position = pos-Vector3.UP*.15
		floor_pos = pos
	if abs(weather_wet-data.wet)>.035:
		weather_wet = data.wet
		terrain.physics_material_override.friction = .69-.39*weather_wet
	if data.has("solids"):
		_scenery(data.solids, pos)
	dolls.sync(data.get("dolls",[]))
	var keep = {}
	var far_dyn_budget = 6
	for a in data.dynamic:
		var id = int(a[0])
		var body = bodies.get(id)
		if not body:
			var dp = Vector3(a[2], a[3], a[4])
			if dp.distance_squared_to(pos) > 81.0:
				if far_dyn_budget <= 0:
					continue
				far_dyn_budget -= 1
			body = _add_dynamic(a)
		keep[id] = true
		if body.kind == "bucket" and (body.basis.y.y < .47 or a[19]) and body.has_node("Liquid"):
			body.get_node("Liquid").visible = false
		if body.position.y < pos.y-1.9:
			body.linear_velocity = Vector3.ZERO
			body.angular_velocity = Vector3.ZERO
			body.position.y = pos.y+maxf(a[6],.24)
		if body.kind in ["trolley","shopping"] and body.axis_lock_angular_x and body.linear_velocity.length_squared()>.03:
			var lateral = body.basis.z
			body.linear_velocity -= lateral*lateral.dot(body.linear_velocity)*minf(.88,dt*7.75)
		if body.mass < .48 and data.wet>.06:
			var wind_force = Vector3(data.wind[0],0,data.wind[1])
			if wind_force.length_squared() > 36.:
				body.apply_central_force(wind_force*.003)
	if data.has("cargoViews") or not cargo_views.is_empty():
		_sync_cargo_views(data.get("cargoViews",[]),keep)
	for key in bodies.keys():
		if not keep.has(key):
			bodies[key].visible = false
			bodies[key].queue_free()
			bodies.erase(key)
	broken_count += data.removed.size()
	# Combine simultaneous waves before limiting speed. Opposite blasts
	# cancel horizontally and still lift the load off the cart.
	var kicks = {}
	var all_pushes: Array = data.pushes
	if not pending_pushes.is_empty():
		all_pushes = pending_pushes + data.pushes
		pending_pushes.clear()
	for push in all_pushes:
		var id = int(push[0])
		if not bodies.has(id):
			continue
		var velocity = Vector3(push[1],push[2],push[3])
		if not kicks.has(id):
			kicks[id] = [Vector3.ZERO,Vector3.ZERO]
		kicks[id][0] += velocity
		kicks[id][1] += Vector3(velocity.z,.15,-velocity.x).normalized()*push[4]
	for id in kicks:
		var prop = bodies[id]
		var delta_v: Vector3 = kicks[id][0]
		if prop.kind in ["trolley","shopping"] and delta_v.y > 1.75:
			prop.axis_lock_angular_x = false
			prop.axis_lock_angular_z = false
		elif prop.kind in ["trolley","shopping"] and prop.axis_lock_angular_x and delta_v.length_squared()>1.0:
			prop.rotation.y = -atan2(delta_v.z,delta_v.x)
			prop.linear_velocity *= .18
		prop.sleeping = false
		var target: Vector3 = (prop.linear_velocity+delta_v).limit_length(26.5)
		target.y = minf(15.5,target.y)
		prop.apply_central_impulse((target-prop.linear_velocity)*prop.mass)
		prop.angular_velocity = (prop.angular_velocity+kicks[id][1]).limit_length(38.)
	fx.update_world(dt,pos,particle_quality if particle_quality>=0 else level,data.wet)
	if not pending_effects.is_empty():
		for event in pending_effects:
			fx.handle(event)
		pending_effects.clear()
	for event in data.effects:
		fx.handle(event)
	fx.sync_fires(data.get("fires",[]),Vector2(data.wind[0],data.wind[1]))

func feedback() -> Array:
	if suspended or (bodies.is_empty() and contacts.is_empty() and dolls.islands.is_empty()) or last_sent == solver_ticks:
		return []
	last_sent = solver_ticks
	var transforms = []
	for id in bodies:
		var actor = bodies[id]
		var t = actor.transform
		var sleep = actor.sleeping
		if t.is_equal_approx(actor.previous) and sleep==actor.last_sleeping and (sleep or actor.next_sync>solver_ticks):
			continue
		actor.previous = t
		actor.next_sync = solver_ticks+6
		actor.last_sleeping = sleep
		var p = t.origin
		var q = t.basis.get_rotation_quaternion()
		var v = actor.linear_velocity
		var w = actor.angular_velocity
		if p.is_finite() and v.is_finite() and q.is_finite():
			transforms.append([id,p.x,p.y,p.z,q.x,q.y,q.z,q.w,v.x,v.y,v.z,w.x,w.y,w.z,sleep])
	var poses = dolls.feedback()
	if transforms.is_empty() and contacts.is_empty() and poses.is_empty():
		return []
	var events = contacts
	contacts = []
	return ["jolt",transforms,events,scope,poses]

func metrics() -> Dictionary:
	return {"rigid":bodies.size(),"static_parts":shapes.size(),"contacts":received_impacts,"fractures":fx.total_shards,"particles":fx.total_sprays,"decals":fx.total_marks,"fragments":fx.debris.size()}
