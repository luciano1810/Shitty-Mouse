extends Node3D
## Near-field fracture, dust, water, heat light and projected surface scars.
## These effects consume events after game damage is booked, never add fees.
var forms
var active: Array = []
var debris: Array = []
var glyphs: Dictionary = {}
var spray_styles: Dictionary = {}
var scuffs: Array = []
var random = RandomNumberGenerator.new()
var level = 2
var ground_y = 0.0
var ground_collision = GPUParticlesCollisionBox3D.new()
var paused = false
var total_shards = 0
var total_sprays = 0
var total_marks = 0
var fragment_meshes: Dictionary = {}
var source_player = Vector3.ZERO
var wetness = 0.0
var pending_shards: Array = []
var flecks: Array = []
var fleck_meshes: Dictionary = {}
var blasts: Array = []
var fires: Dictionary = {}
var fire_lights: Array[OmniLight3D] = []
var cards = MultiMesh.new()
var card_count = 0
var sim_time = 0.0
const FIRE_LIMIT = 24
const BLAST_LIMIT = 8
const FLECK_LIMIT = 168
enum Plume { RING, CORE, FLAME, SOOT, EMBER }
const PAL = {
	"glass":["#93c5cdf1","#c3e4e8aa","#8cc6c3b0","#e6ede6c4"],
	"stone":["#876e5f","#b49176","#d2bc9f","#716562"],
	"wood":["#b3804a","#73412d","#926542","#dcb582"],
	"metal":["#869497","#3c494f","#b2bdc3","#656466"],
	"green":["#457347","#737b35","#53774d","#c7954d"],
	"water":["#a0d7e8a8","#dffaffc9","#a6d4dcb8","#94d2e2cc"]
}

func _ready() -> void:
	random.seed = 1731864
	ground_collision.size = Vector3(27,.24,27)
	add_child(ground_collision)
	for name in ["stone","metal","glass","wood","water","green"]:
		fragment_meshes[name] = forms.wedge(name)
	_prepare_plumes()

func dispose() -> void:
	blasts.clear()
	fires.clear()
	pending_shards.clear()
	flecks.clear()
	for batch in fleck_meshes.values():
		batch.visible_instance_count = 0
	sim_time = 0.0
	card_count = 0
	cards.visible_instance_count = 0
	for light in fire_lights:
		light.visible = false
	for list in [active,debris,scuffs]:
		for record in list:
			record.node.queue_free()
		list.clear()

func suspend(on: bool) -> void:
	if paused == on:
		return
	paused = on
	for bit in debris:
		bit.node.freeze = on
	for fx in active:
		if fx.node is GPUParticles3D:
			fx.node.speed_scale = 0.0 if on else 1.0

func update_world(dt: float, pos: Vector3, quality: int, wet: float) -> void:
	ground_y = pos.y
	level = quality
	wetness = wet
	source_player = pos
	ground_collision.position = pos-Vector3.UP*.118
	if paused:
		return
	_move_flecks(dt)
	sim_time += dt
	for i in range(blasts.size()-1,-1,-1):
		blasts[i].age += dt
		if blasts[i].age >= 3.4:
			blasts.remove_at(i)
	for i in range(debris.size()-1,-1,-1):
		var b = debris[i]
		b.life -= dt
		if b.life <= 0.0 or b.node.position.distance_squared_to(pos) > 26*26 or b.node.position.y < ground_y-1.3:
			b.node.queue_free()
			debris.remove_at(i)
		elif b.life < .45:
			b.visual.scale = b.size*maxf(.01,b.life/.45)
		elif not b.settled and b.node.sleeping:
			b.settled = true
			b.node.collision_layer = 0
			b.node.collision_mask = 0
			b.node.freeze = true
	for i in range(active.size()-1,-1,-1):
		var fx = active[i]
		fx.life -= dt
		if fx.life <= 0:
			fx.node.queue_free()
			active.remove_at(i)
		elif fx.node is OmniLight3D:
			var k = fx.life/fx.duration
			fx.node.light_energy = fx.power*k*k*(.92+.08*sin(k*30.))
	for i in range(scuffs.size()-1,-1,-1):
		var mark = scuffs[i]
		mark.life -= dt
		if mark.life < 0 or mark.node.position.distance_squared_to(pos) > 25*25:
			mark.node.queue_free()
			scuffs.remove_at(i)
		elif mark.life < .65:
			mark.node.modulate.a = mark.life/.65
		elif mark.water:
			mark.node.size = mark.size*(.55+.45*clampf((mark.duration-mark.life)*1.75,0,1))

func _prepare_plumes() -> void:
	var noise = PackedByteArray()
	noise.resize(64*64)
	for i in noise.size():
		noise[i] = random.randi() & 255
	var material = ShaderMaterial.new()
	material.shader = preload("res://shaders/combustion.gdshader")
	material.set_shader_parameter("noise_field",ImageTexture.create_from_image(
		Image.create_from_data(64,64,false,Image.FORMAT_L8,noise)))
	material.render_priority = 6
	var mesh = QuadMesh.new()
	mesh.material = material
	cards.transform_format = MultiMesh.TRANSFORM_3D
	cards.use_custom_data = true
	cards.mesh = mesh
	cards.instance_count = FIRE_LIMIT*10+BLAST_LIMIT*8
	cards.visible_instance_count = 0
	var batch = MultiMeshInstance3D.new()
	batch.multimesh = cards
	batch.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(batch)

func _card(kind: int, pos: Vector3, width: float, height: float, age: float, seed: float, alpha: float) -> void:
	if alpha < .01 or card_count >= cards.instance_count:
		return
	cards.set_instance_transform(card_count,Transform3D(Basis.from_scale(Vector3(width,height,width)),pos))
	cards.set_instance_custom_data(card_count,Color(kind,age,seed,alpha))
	card_count += 1

func _blast_front(b: Dictionary, wind: Vector3) -> void:
	var t: float = b.age
	var s: float = b.size
	var origin: Vector3 = b.pos
	var seed: float = b.seed
	if t < .76:
		var u = t/.76
		var diameter = s*(1.18+10.6*(1.-pow(1.-u,3.)))
		_card(Plume.RING,b.center+Vector3.UP*.085,diameter,1.,u,seed,1.-u*u)
	# The crown rises after the first flash, leaving a slower column of soot.
	for i in [2,3,4,5][level]:
		var a = seed+i*2.399
		var u = (t-.23-.039*i)/3.
		if u <= 0. or u >= 1.:
			continue
		var offset = Vector3(cos(a),0,sin(a))*(.61+.21*i)+Vector3.UP*(1.25+4.8*u)
		var span = s*(1.8+2.92*u)
		_card(Plume.SOOT,origin+offset*s+wind*u*u,span,span*1.12,u,a,.68*sin(PI*u))
	if t < 1.24:
		var u = t/1.24
		var span = s*(1.4+4.36*(1.-exp(-11.*t)))
		_card(Plume.CORE,origin+Vector3.UP*s*(.28+u*2.5),span,span*.94,u,seed,.94*(1.-u*u))
		if t > .09:
			_card(Plume.CORE,origin+Vector3.UP*s*(.42+u*3.3),span*.73,span*1.04,
				u,seed+6.,.77*sin(PI*u))

func _fire_light(index: int, pos: Vector3, extent: float, intensity: float) -> void:
	if index >= fire_lights.size():
		var light = OmniLight3D.new()
		light.light_color = Color("#ff9a39")
		light.shadow_enabled = false
		add_child(light)
		fire_lights.append(light)
	var lamp = fire_lights[index]
	lamp.position = pos+Vector3.UP*extent*.61
	lamp.omni_range = 2.1+extent*2.
	lamp.light_energy = 2.83*extent*intensity
	lamp.visible = true

func sync_fires(rows: Array, breeze: Vector2 = Vector2.ZERO) -> void:
	if not paused:
		_submit_shards()
	if paused or (rows.is_empty() and fires.is_empty() and blasts.is_empty() and card_count==0):
		return
	card_count = 0
	var wind = Vector3(breeze.x,0,breeze.y).limit_length(10.)*.38
	for b in blasts:
		_blast_front(b,wind)
	var lights = 0
	var seen = {}
	for row in rows:
		var id = row[0]
		var pos = Vector3(row[1],row[2],row[3])
		var strength = clampf(row[5],0.,1.)
		var extent = clampf(row[4],.25,2.8)*(.51+.49*strength)
		var distance2 = pos.distance_squared_to(source_player)
		var wreck = id < 0
		if strength < .01 or distance2>(78.*78. if wreck else 26.*26.):
			continue
		var detail = mini(level,2 if wreck else 0 if distance2>17.*17. else 1 if distance2>10.*10. else 3)
		if not fires.has(id):
			fires[id] = sim_time
			# A moving fire is attached to the wreck, never to a floating decal.
			if id >= 0:
				scar(pos+Vector3.UP*.013,Vector3.UP,"fire",extent*1.81)
		seen[id] = true
		var seed = (hash(id)%1024)*.037
		var age = sim_time-float(fires[id])
		var t = age+seed
		var heat = strength*(.89+.065*sin(t*13.)+.045*cos(t*19.))
		var gust = wind*(.3+.22*extent)
		if lights < [1,2,3,5][level] and distance2<13.*13.:
			_fire_light(lights,pos,extent,heat)
			lights += 1
		var smoke_count = [1,2,3,3][detail]
		for i in smoke_count:
			var u = fposmod(t*.46+i/float(smoke_count),1.)
			var span = extent*(1.26+1.23*u)
			var center = pos+Vector3.UP*extent*(.84+2.74*u)+gust*u*u
			center += Vector3(cos(t+i),0,sin(t+i))*extent*.29
			_card(Plume.SOOT,center,span,span*1.29,u,seed+i,.58*strength*sin(PI*u)*minf(1.,age*2.))
		var tongues = [1,2,3,3][detail]
		for i in tongues:
			var a = seed+i*PI
			var offset = Vector3(sin(a),0,cos(a))*(.34*extent if i else 0.)
			var h = extent*(1.19+.73*heat+.19*sin(8.*t+i))*(.69 if i else 1.)
			_card(Plume.FLAME,pos+offset+Vector3.UP*h*.5+gust*.043,
				extent*(.91 if i else 1.37),h,t,seed+i*13.,heat)
		for i in [0,1,2,4][detail]:
			var u = fposmod(t*.86+i*.34,1.)
			var offset = Vector3(sin(t*3.+i)*.48,2.7*u,cos(t*2.+i)*.45)*extent
			_card(Plume.EMBER,pos+offset+gust*u,.036,.1,u,seed,heat*(1.-u))
		if seen.size() >= FIRE_LIMIT:
			break
	for id in fires.keys():
		if not seen.has(id):
			fires.erase(id)
	for i in range(lights,fire_lights.size()):
		fire_lights[i].visible = false
	cards.visible_instance_count = card_count

func _fragment(kind: String, pos: Vector3, vel: Vector3, dimensions: Vector3, life: float, floor_h: float, rank: float) -> void:
	pending_shards.append({"kind":kind,"pos":pos,"vel":vel,"size":dimensions,"life":life,
		"floor":floor_h,"rank":pos.distance_to(source_player)+rank})

# Spread the solver budget across nearby hits. The remainder share one draw
# per material and follow the event's own deck, even above the Jolt island.
func _submit_shards() -> void:
	var budget = [14,22,32,44][level]
	var extra = [24,40,62,84][level]
	if pending_shards.size() > budget:
		pending_shards.sort_custom(func(a,b): return a.rank < b.rank)
	for part in pending_shards:
		if budget>0 and absf(part.floor-ground_y)<.24 and part.pos.distance_squared_to(source_player)<13.*13.:
			_rigid_shard(part.kind,part.pos,part.vel,part.size,part.life)
			budget -= 1
		elif extra>0:
			part.life = minf(part.life,2.8)
			part.rotation = Vector3(random.randf(),random.randf(),random.randf())*PI
			part.spin = Vector3(random.randf_range(-8.,8.),random.randf_range(-8.,8.),random.randf_range(-8.,8.))
			flecks.append(part)
			extra -= 1
		elif budget==0:
			break
		else:
			continue
		total_shards += 1
	pending_shards.clear()
	while flecks.size() > [48,80,124,FLECK_LIMIT][level]:
		flecks.pop_front()
	var counts = {}
	for part in flecks:
		if not fleck_meshes.has(part.kind):
			var node = MultiMeshInstance3D.new()
			var batch = MultiMesh.new()
			batch.transform_format = MultiMesh.TRANSFORM_3D
			batch.mesh = fragment_meshes[part.kind]
			batch.instance_count = FLECK_LIMIT
			batch.visible_instance_count = 0
			node.multimesh = batch
			if PAL.has(part.kind):
				node.material_override = forms.material(PAL[part.kind][0],.39 if part.kind=="metal" else .04)
			node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(node)
			fleck_meshes[part.kind] = batch
		var pool: MultiMesh = fleck_meshes[part.kind]
		var size: Vector3 = part.size*minf(1.,part.life*3.)
		var basis = Basis.from_euler(part.rotation)*Basis.from_scale(size)
		var index = counts.get(part.kind,0)
		pool.set_instance_transform(index,Transform3D(basis,part.pos))
		counts[part.kind] = index+1
	for key in fleck_meshes:
		var count = counts.get(key,0)
		if fleck_meshes[key].visible_instance_count != count:
			fleck_meshes[key].visible_instance_count = count

func _move_flecks(dt: float) -> void:
	for i in range(flecks.size()-1,-1,-1):
		var part = flecks[i]
		part.life -= dt
		if part.life <= 0. or part.pos.distance_squared_to(source_player)>26.*26.:
			flecks.remove_at(i)
			continue
		part.vel.y -= 9.8*dt
		part.pos += part.vel*dt
		part.rotation += part.spin*dt
		var bottom = part.floor+(.25 if part.kind=="wheel" else .046)
		if part.pos.y < bottom and part.vel.y<0.:
			part.pos.y = bottom
			part.vel *= Vector3(.63,-.26,.63)
			part.spin *= .5
			part.life = minf(part.life,.62)

func _rigid_shard(kind: String, pos: Vector3, vel: Vector3, dimensions: Vector3, life: float) -> void:
	var limit = [22,37,58,86][level]
	while debris.size() >= limit:
		var old = debris.pop_front()
		old.node.queue_free()
	var body = RigidBody3D.new()
	body.collision_layer = 8
	body.collision_mask = 1|2|4
	body.mass = clampf(dimensions.x*dimensions.y*dimensions.z*(390 if kind=="wood" else 1120),.009,1.6)
	body.continuous_cd = vel.length_squared() > 16.0
	body.can_sleep = true
	body.linear_damp = .11
	body.angular_damp = .97
	var phys = PhysicsMaterial.new()
	phys.bounce = .41 if kind=="wheel" else .23 if kind in ["metal","glass"] else .128
	phys.friction = .79-.31*wetness
	body.physics_material_override = phys
	var reg = CollisionShape3D.new()
	if kind=="wheel":
		var wheel = CylinderShape3D.new()
		wheel.radius = dimensions.x*.5
		wheel.height = dimensions.y
		reg.shape = wheel
	else:
		var shape = BoxShape3D.new()
		shape.size = dimensions.max(Vector3(.014,.014,.014))
		reg.shape = shape
	reg.shape.margin = .002
	body.add_child(reg)
	var model = MeshInstance3D.new()
	model.mesh = fragment_meshes[kind]
	model.scale = dimensions
	if PAL.has(kind):
		var color = PAL[kind][random.randi_range(0,3)]
		model.material_override = forms.material(color,.61 if kind == "metal" else .03,.18 if kind in ["glass","metal"] else .8)
	model.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED if dimensions.length() > .18 else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	body.add_child(model)
	body.position = pos
	body.rotation = Vector3(random.randf(),random.randf(),random.randf())*PI
	body.linear_velocity = vel
	body.angular_velocity = Vector3(random.randf_range(-1,1),random.randf_range(-1,1),random.randf_range(-1,1))*10.0
	add_child(body)
	debris.append({"node":body,"visual":model,"size":dimensions,"life":life,"settled":false})

# Build the recognizable sections once, in unit coordinates. The body and
# the batched fragments use exactly the same mesh and dimensions.
func _wreck_mesh(kind: String) -> void:
	if fragment_meshes.has(kind):
		return
	var primitive
	var parts: Array
	if kind=="wheel":
		primitive = CylinderMesh.new()
		primitive.radial_segments = 16
		primitive.rings = 1
		primitive.height = 1.
		primitive.top_radius = .5
		primitive.bottom_radius = .5
		parts = [[Vector3.ZERO,Vector3(1,.85,1),"#24212a"],
			[Vector3.ZERO,Vector3(.61,.92,.61),"#bbbec1"],
			[Vector3.ZERO,Vector3(.28,1,.28),"#484b54"]]
	else:
		primitive = BoxMesh.new()
		primitive.size = Vector3.ONE
		if kind=="door":
			parts = [[Vector3(0,0,-.2),Vector3(1,.74,.60),"#bf5a41"],
				[Vector3(0,0,.46),Vector3(1,.42,.08),"#374655"],
				[Vector3(.28,0,-.018),Vector3(.19,1,.058),"#dedad0"]]
			for side in [-1.,1.]:
				parts.append([Vector3(side*.462,0,.29),Vector3(.076,.49,.42),"#41454a"])
		elif kind=="beam":
			parts = [[Vector3.ZERO,Vector3(1,1,.21),"#444754"]]
			for side in [-1.,1.]:
				parts.append([Vector3(0,0,.42*side),Vector3(1,1,.16),"#889598"])
		else:
			var stripe = {"hull":"#9a382e","cabin":"#2a8986","carriage":"#d6a734"}[kind]
			parts = [[Vector3.ZERO,Vector3(1,.74,1),"#cbd4d7"],
				[Vector3(0,0,-.19),Vector3(1,.88,.19),stripe]]
			var windows = 3 if kind=="cabin" else 2 if kind=="carriage" else 0
			for i in windows:
				var x = (i+.5)/windows-.5
				parts.append([Vector3(x,0,.187),Vector3(.59/windows,1,.35),"#304356"])
	var arrays = primitive.get_mesh_arrays()
	var indices = arrays[Mesh.ARRAY_INDEX]
	if indices==null:
		indices = range(arrays[Mesh.ARRAY_VERTEX].size())
	var builder = SurfaceTool.new()
	builder.begin(Mesh.PRIMITIVE_TRIANGLES)
	for piece in parts:
		var tint = Color(piece[2])
		for index in indices:
			builder.set_color(tint)
			builder.set_normal(arrays[Mesh.ARRAY_NORMAL][index])
			builder.add_vertex(piece[0]+arrays[Mesh.ARRAY_VERTEX][index]*piece[1])
	var finish = StandardMaterial3D.new()
	finish.vertex_color_use_as_albedo = true
	finish.vertex_color_is_srgb = true
	finish.metallic = .18
	finish.roughness = .42
	builder.set_material(finish)
	fragment_meshes[kind] = builder.commit()

func _wreck(kind: String, pos: Vector3, floor_h: float, n: int, power: float, axis: Vector3) -> void:
	var scale_factor = clampf(power*.31,.77,1.36)
	var bodywork = {"wreck_car":"door","wreck_train":"carriage","wreck_aircraft":"cabin","wreck_boat":"hull"}[kind]
	var seed = random.randf()*TAU
	for i in mini(n,20):
		var a = seed+i*2.399
		var dir = Vector3(cos(a),0,sin(a))
		var size = Vector3(.36,.031,.27)
		var profile = "metal"
		match i%7:
			0:
				profile = bodywork
				size = Vector3(1.12,.079,.92) if profile=="door" else Vector3(1.65,.12,.94)
			1:
				profile = "beam" if kind=="wreck_boat" else "wheel"
				size = Vector3(1.43,.16,.18) if profile=="beam" else Vector3(.59,.21,.59)
			2,5:
				profile = "glass"
				size = Vector3(.48,.018,.42)
			3:
				profile = "beam"
				size = Vector3(1.22,.11,.09)
			4:
				size = Vector3(.85,.088,.53)
		_wreck_mesh(profile)
		var speed = (dir*random.randf_range(3.7,6.8)+Vector3.UP*random.randf_range(3.4,7.2)+axis*.9)*scale_factor
		_fragment(profile,pos+dir*random.randf_range(.48,1.28),speed,size,random.randf_range(4.3,7.),floor_h,-7.+i*.68)

func _texture(key: String) -> ImageTexture:
	if glyphs.has(key):
		return glyphs[key]
	var size = 128 if key=="crack" else 64
	var pixels = Image.create(size,size,false,Image.FORMAT_RGBA8)
	pixels.fill(Color(1,1,1,0))
	var center = Vector2(size,size)*.5
	if key == "crack":
		for ray in 8:
			var angle = TAU*ray/8.+random.randf_range(-.25,.25)
			var p = center
			for i in 10:
				var next = p+Vector2.from_angle(angle+random.randf_range(-.6,.6))*random.randf_range(3.,6.4)
				var n = int(p.distance_to(next)*2)+1
				for j in n:
					var v = Vector2i(p.lerp(next,j/float(n)))
					pixels.set_pixelv(v,Color(1,1,1,1.-i*.049))
					if i<6:
						pixels.set_pixelv(v+Vector2i.DOWN,Color(1,1,1,.5))
				p = next
				if i==3:
					for j in 11:
						pixels.set_pixelv(Vector2i(p+Vector2.from_angle(angle+1.4)*j),Color(1,1,1,.78))
	else:
		for j in size:
			for i in size:
				var u = (Vector2(i,j)-center)/center.x
				var r = u.length()
				var opacity = 1.-smoothstep(.04,.98,r)
				if key == "splash":
					opacity = (1.-smoothstep(.66,.76,r+.081*sin(u.angle()*8.)+.088*cos(u.y*15.)))*(.67+.31*r)
				if key == "dust":
					opacity *= .76+.24*sin(u.x*11.)*cos(u.y*9.)+.058*random.randf()
				if key == "soot":
					var rim = r+.08*sin(u.angle()*9.)+.045*cos(u.angle()*17.)+.09*random.randf()
					opacity = (1.-smoothstep(.42,1.,rim))*(.73+.27*random.randf())
				pixels.set_pixel(i,j,Color(1,1,1,opacity))
	var tex = ImageTexture.create_from_image(pixels)
	glyphs[key] = tex
	return tex

func _spray_style(fire: bool, water: bool) -> Dictionary:
	var key = "spark" if fire else "water" if water else "dust"
	if spray_styles.has(key):
		return spray_styles[key]
	var colors = Gradient.new()
	colors.offsets = PackedFloat32Array([0.,.32,.78,1.])
	if fire:
		colors.colors = PackedColorArray([Color("#fff2b8"),Color("#ffb742"),Color("#ef5e237c"),Color("#ba382300")])
	elif water:
		colors.colors = PackedColorArray([Color("#ecfeffcf"),Color("#a7e3ffd5"),Color("#9bdbed85"),Color("#b7dce000")])
	else:
		colors.colors = PackedColorArray([Color("#c4b9a746"),Color("#e1d5c668"),Color("#beaf9f2c"),Color("#ac998400")])
	var ramp = GradientTexture1D.new()
	ramp.gradient = colors
	var mesh = QuadMesh.new()
	mesh.size = Vector2(.021,.087) if fire else Vector2(.046,.054) if water else Vector2(.285,.285)
	var m = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.vertex_color_use_as_albedo = true
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.billboard_keep_scale = true
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD if fire else BaseMaterial3D.BLEND_MODE_MIX
	m.albedo_texture = _texture("dust" if key == "dust" else "drop")
	m.disable_receive_shadows = true
	if fire:
		m.emission_enabled = true
		m.emission = Color("#ff962f")
		m.emission_energy_multiplier = 1.62
	mesh.material = m
	spray_styles[key] = {"mesh":mesh,"ramp":ramp}
	return spray_styles[key]

func spray(pos: Vector3, kind: String, count: int, energy: float, axis: Vector3) -> void:
	if active.size() > [13,20,30,40][level]:
		return
	var fire = kind in ["blast","metal","fire"]
	var water = kind == "water"
	var dust = not water and not fire
	var style = _spray_style(fire,water)
	var fx = GPUParticles3D.new()
	fx.amount = clampi(int(count*[.65,1.,1.32,1.84][level]),6,190)
	fx.one_shot = true
	fx.lifetime = (.61 if fire else .96 if water else 1.59)*minf(1.52,energy+.24)
	fx.explosiveness = .89
	fx.randomness = .31
	fx.emitting = false
	fx.fixed_fps = 60
	fx.visibility_aabb = AABB(Vector3(-9,-7,-9),Vector3(18,18,18))
	var process = ParticleProcessMaterial.new()
	process.direction = (axis*.42+Vector3.UP).normalized()
	process.spread = 79 if dust else 66
	process.gravity = Vector3(0,.47 if dust else -9.81,0)
	process.initial_velocity_min = (.27 if dust else 1.2)*energy
	process.initial_velocity_max = (1.46 if dust else 4.37)*energy
	process.damping_min = .78
	process.damping_max = 1.66
	process.scale_min = .42*minf(1.94,energy)
	process.scale_max = 1.85*minf(1.94,energy)
	process.color_ramp = style.ramp
	if not dust:
		process.collision_mode = ParticleProcessMaterial.COLLISION_RIGID
		process.collision_bounce = .26
		process.collision_friction = .41
	fx.process_material = process
	fx.draw_pass_1 = style.mesh
	fx.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	fx.position = pos
	add_child(fx)
	fx.emitting = true
	active.append({"node":fx,"life":fx.lifetime+.2})
	total_sprays += 1

func flash(pos: Vector3, gain: float, duration: float, color: Color) -> void:
	if active.size() >= [18,26,38,50][level]:
		return
	var l = OmniLight3D.new()
	l.position = pos
	l.omni_range = minf(10.5,gain*.34+1.9)
	l.light_color = color
	l.light_energy = gain
	l.omni_attenuation = 1.62
	l.shadow_enabled = false
	add_child(l)
	active.append({"node":l,"life":duration,"duration":duration,"power":gain})

func scar(pos: Vector3, axis: Vector3, material: String, width: float) -> void:
	var mark = Decal.new()
	var wet = material == "water"
	var charred = material == "blast" or material == "fire"
	var crack = material.begins_with("dent_")
	var n = axis
	var o = pos
	if crack:
		var from = source_player+Vector3.UP*.24
		var dir = (pos-from).normalized()
		if dir.length_squared() < .001:
			return
		var query = PhysicsRayQueryParameters3D.create(from,pos+dir*.72,1)
		var hit = get_world_3d().direct_space_state.intersect_ray(query)
		if not hit.is_empty():
			n = hit.normal
			o = hit.position
		elif abs(n.y) > .96:
			n = -Vector3(dir.x,0,dir.z).normalized()
	if n.length_squared() < .01:
		n = Vector3.UP
	mark.texture_albedo = _texture("crack" if crack else "splash" if wet else "soot" if charred else "dust")
	mark.modulate = Color("#34292ad7") if crack else Color("#4a859395") if wet else Color("#23191aee") if charred else Color("#412e27a0")
	mark.size = Vector3(width,.23 if crack else .11,width*(.88 if not wet else .68))
	mark.position = o+n*.004
	var side = (Vector3.FORWARD if abs(n.y)>.92 else Vector3.UP).cross(n).normalized()
	mark.basis = Basis(side,n,side.cross(n)).orthonormalized()
	mark.normal_fade = .82
	mark.upper_fade = .014
	mark.lower_fade = .012
	mark.distance_fade_enabled = true
	mark.distance_fade_begin = 12
	mark.distance_fade_length = 3
	add_child(mark)
	var lifetime = 13.0 if wet else 32.0 if crack else 26.0
	scuffs.append({"node":mark,"life":lifetime,"duration":lifetime,"size":mark.size,"water":wet})
	total_marks += 1
	if scuffs.size() > 38:
		scuffs.pop_front().node.queue_free()

func handle(event: Array) -> void:
	var kind: String = event[0]
	var pos = Vector3(event[1],event[2],event[3])
	var floor_h = float(event[4])
	var power = float(event[6])
	var n = int(event[5])
	var axis = Vector3(event[7],0,event[8]).normalized()
	var distance = pos.distance_to(source_player)
	if distance > 23.:
		return
	if kind.begins_with("dent_"):
		scar(pos,axis,kind,.62 if n>2 else .94)
		return
	if kind in ["wreck_car","wreck_train","wreck_aircraft","wreck_boat"]:
		_wreck(kind,pos,floor_h,n,power,axis)
		return
	if kind == "blast":
		var size_factor = clampf(sqrt(power/2.4),.85,1.68)
		var center = Vector3(pos.x,floor_h+.019,pos.z)
		if blasts.size() >= BLAST_LIMIT:
			blasts.pop_front()
		blasts.append({"pos":pos,"center":center,"age":0.0,"size":size_factor,"seed":random.randf()*TAU})
		flash(pos+Vector3.UP*.82,22.*size_factor,.76*size_factor,Color("#ffbd67"))
		spray(pos,"blast",132,2.64*size_factor,axis)
		spray(pos,"dust",54,2.1*size_factor,axis)
		scar(center,Vector3.UP,kind,4.98*size_factor)
		if distance < 14.:
			for i in [4,6,9,12][level]:
				var dir = Vector3(cos(i*2.399),0,sin(i*2.399))
				var v = dir*random.randf_range(2.1,6.1)+Vector3.UP*random.randf_range(3.,7.)
				var span = random.randf_range(.11,.32)
				_fragment("glass" if i%3==0 else "metal",pos+dir*.29,v*size_factor,
					Vector3(span,.023,span*.55),random.randf_range(3.,5.),floor_h,.6+i*1.3)
		return
	var collapse = kind=="collapse"
	var panel = kind.begins_with("panel_")
	var family = "stone" if collapse else kind.trim_prefix("panel_")
	if kind == "fire":
		spray(pos,"fire",n*2,clampf(power,.6,1.7),axis)
		if power>1.35:
			flash(pos,2.5,.21,Color("#ffab56"))
		return
	if kind == "water":
		spray(pos,"water",n*3,power,axis)
		scar(Vector3(pos.x,floor_h+.014,pos.z),Vector3.UP,"water",1.6)
	elif not panel:
		spray(pos,"metal" if kind=="metal" else "dust",n*2,clampf(power,.6,1.94),axis)
	if family not in PAL:
		return
	var amount = mini(34,n) if collapse or panel else clampi(roundi(n*.42),1,12)
	if not panel and not collapse and level < 2:
		amount = maxi(1,amount/2)
	var seed = random.randf()*TAU
	for i in amount:
		var direction = Vector3(cos(seed+i*2.399),0,sin(seed+i*2.399))
		var origin = pos+direction*.059
		var speed = direction*random.randf_range(.76,2.62)+axis*.84+Vector3.UP*random.randf_range(.64,3.96)
		var span = random.randf_range(.053,.138)
		var size = Vector3(span,span*.61,span*.84)
		var piece = family
		if family=="glass":
			size = Vector3(span*1.45,.014,span*.79)
		elif family=="wood":
			size = Vector3(span*1.91,span*.22,span*.51)
		elif family=="green":
			size = Vector3(span*1.45,.015,span*.76)
		elif family=="water":
			size = Vector3(span*.47,span*.64,span*.58)
		elif family=="metal":
			size = Vector3(span*1.55,span*.32,span*.74)
		if collapse:
			origin += direction*random.randf_range(.12,minf(3.68,power*.39))
			origin.y = floor_h+random.randf_range(.78,maxf(2.,pos.y-floor_h))
			size = Vector3(span*6.6,span*2.6,span*4.1)
			if i%6==0:
				piece = "beam"
				_wreck_mesh(piece)
				size = Vector3(1.72,.16,.21)
			elif i%4==1:
				piece = "glass"
				size = Vector3(span*5.3,.023,span*3.7)
			speed = direction*random.randf_range(1.76,4.71)+Vector3.UP*random.randf_range(-2.2,3.58)
			if i%7 == 0:
				spray(Vector3(origin.x,floor_h+.25,origin.z),"dust",34,1.89,direction)
		elif panel:
			var length = clampf(power*random.randf_range(.25,.62),.15,.95)
			size = Vector3(length,.028 if family=="glass" else .055,random.randf_range(.076,.31))
			origin += direction*.17+Vector3.UP*random.randf_range(-.32,.32)
			speed = speed*1.43+axis*1.32
		else:
			speed *= clampf(power,.46,2.7)
		origin.y = maxf(origin.y,floor_h+.076)
		var rank = (-4.+.88*i) if collapse else (-2.+1.32*i) if panel else i*2.
		_fragment(piece,origin,speed,size,random.randf_range(3.,6.8) if kind!="water" else .83,floor_h,rank)

