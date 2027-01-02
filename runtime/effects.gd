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
var real_materials: Dictionary = {}
var shard_phys_mats: Dictionary = {}
var plume_material: ShaderMaterial
var source_player = Vector3.ZERO
var wetness = 0.0
var pending_shards: Array = []
var flecks: Array = []
var fleck_meshes: Dictionary = {}
var blasts: Array = []
var fires: Dictionary = {}
var fire_lights: Array[OmniLight3D] = []
var blast_shadow_light: OmniLight3D
var blast_shadow_life = 0.0
var blast_shadow_duration = 0.42
var blast_shadow_power = 0.0
var cards = MultiMesh.new()
var card_count = 0
var sim_time = 0.0
const FIRE_LIMIT = 24
const BLAST_LIMIT = 8
const FLECK_LIMIT = 320
const RIGID_LIMITS = [52,96,156,232]
const FLECK_LIMITS = [80,140,220,FLECK_LIMIT]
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
	ground_collision.size = Vector3(34,.24,34)
	add_child(ground_collision)
	for name in ["stone","metal","glass","wood","water","green"]:
		fragment_meshes[name] = forms.wedge(name)
	_build_slab_mesh()
	blast_shadow_light = OmniLight3D.new()
	# Short flashes and flickering fire leave trails in reprojected fog.
	blast_shadow_light.light_volumetric_fog_energy = 0.
	blast_shadow_light.visible = false
	blast_shadow_light.shadow_enabled = true
	blast_shadow_light.shadow_bias = .045
	blast_shadow_light.shadow_normal_bias = 1.15
	blast_shadow_light.shadow_blur = 1.35
	blast_shadow_light.omni_attenuation = 1.56
	blast_shadow_light.light_specular = .72
	add_child(blast_shadow_light)
	_prepare_plumes()

func _build_slab_mesh() -> void:
	# Irregular bevelled structural chunk used for real extracted prop sub-parts.
	var box = BoxMesh.new()
	box.size = Vector3.ONE
	var arrays = box.get_mesh_arrays()
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
	var idx = arrays[Mesh.ARRAY_INDEX]
	if idx == null:
		idx = range(verts.size())
	var st = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for k in idx:
		var v: Vector3 = verts[k]
		var warp = Vector3(
			v.x*(.94+.09*sin(v.y*3.1+v.z*2.7)),
			v.y*(.95+.07*cos(v.x*2.9-v.z*2.1)),
			v.z*(.94+.08*sin(v.x*2.3+v.y*3.5))
		)
		var shade = .90+.10*maxf(0.,norms[k].y)+.05*sin(v.x*5.+v.z*7.)
		st.set_color(Color(shade,shade,shade,1.))
		st.set_normal(norms[k])
		st.add_vertex(warp)
	fragment_meshes["real_slab"] = st.commit()

func _real_material(hex: String, family: String) -> StandardMaterial3D:
	var key = hex+"|"+family
	if real_materials.has(key):
		return real_materials[key]
	var m = StandardMaterial3D.new()
	var c = Color.from_string(hex, Color("#8c867e")).lerp(Color("#f4ead6"), 0.08)
	if family == "glass":
		c.a = .76
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.albedo_color = c
	m.vertex_color_use_as_albedo = true
	m.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	m.specular_mode = BaseMaterial3D.SPECULAR_TOON
	m.rim_enabled = true
	m.rim = 0.24
	m.rim_tint = 0.42
	m.metallic = .52 if family == "metal" else .08 if family == "glass" else .02
	m.roughness = .16 if family == "glass" else .34 if family == "metal" else .80
	real_materials[key] = m
	return m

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
	if blast_shadow_light:
		blast_shadow_light.visible = false
		blast_shadow_life = 0.0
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

func _wake_debris(origin: Vector3, radius: float, power: float) -> void:
	var r2 = radius*radius
	for b in debris:
		var node: RigidBody3D = b.node
		var delta = node.position - origin
		var d2 = delta.length_squared()
		if d2 > r2 or d2 < .0001:
			continue
		var dist = sqrt(d2)
		var falloff = (1. - dist/radius)
		var dir = (delta/dist + Vector3.UP*.55).normalized()
		node.freeze = false
		node.sleeping = false
		var kick = dir * clampf(power*3.4*falloff, 1.2, 16.5)
		node.linear_velocity = (node.linear_velocity + kick).limit_length(22.)
		node.angular_velocity = (node.angular_velocity + Vector3(dir.z,.35,-dir.x)*11.*falloff).limit_length(28.)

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
	if blast_shadow_life > 0.0:
		blast_shadow_life -= dt
		if blast_shadow_life <= 0.0:
			blast_shadow_light.visible = false
		else:
			var u = blast_shadow_life / maxf(.05, blast_shadow_duration)
			blast_shadow_light.light_energy = blast_shadow_power * u * u * (.90 + .10*sin(u*38.))
	for i in range(blasts.size()-1,-1,-1):
		blasts[i].age += dt
		if blasts[i].age >= 3.4:
			blasts.remove_at(i)
	for i in range(debris.size()-1,-1,-1):
		var b = debris[i]
		b.life -= dt
		if b.life <= 0.0 or b.node.position.distance_squared_to(pos) > 34*34 or b.node.position.y < ground_y-2.4:
			b.node.queue_free()
			debris.remove_at(i)
		elif b.life < .55:
			b.visual.scale = b.size*maxf(.01,b.life/.55)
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
		if mark.life < 0 or mark.node.position.distance_squared_to(pos) > 30*30:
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
	plume_material = material
	var mesh = QuadMesh.new()
	mesh.material = material
	cards.transform_format = MultiMesh.TRANSFORM_3D
	cards.use_custom_data = true
	cards.mesh = mesh
	cards.instance_count = FIRE_LIMIT*10+BLAST_LIMIT*10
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
		var diameter = s*(1.18+11.8*(1.-pow(1.-u,3.)))
		_card(Plume.RING,b.center+Vector3.UP*.085,diameter,1.,u,seed,1.-u*u)
	# The crown rises after the first flash, leaving a slower column of soot.
	for i in [3,4,5,6][level]:
		var a = seed+i*2.399
		var u = (t-.21-.039*i)/3.1
		if u <= 0. or u >= 1.:
			continue
		var offset = Vector3(cos(a),0,sin(a))*(.61+.21*i)+Vector3.UP*(1.25+4.95*u)
		var span = s*(1.85+3.05*u)
		_card(Plume.SOOT,origin+offset*s+wind*u*u,span,span*1.12,u,a,.72*sin(PI*u))
	if t < 1.28:
		var u = t/1.28
		var span = s*(1.48+4.65*(1.-exp(-11.*t)))
		_card(Plume.CORE,origin+Vector3.UP*s*(.28+u*2.5),span,span*.94,u,seed,.96*(1.-u*u))
		if t > .08:
			_card(Plume.CORE,origin+Vector3.UP*s*(.42+u*3.35),span*.76,span*1.06,
				u,seed+6.,.81*sin(PI*u))

func _fire_light(index: int, pos: Vector3, extent: float, intensity: float) -> void:
	if index >= fire_lights.size():
		var light = OmniLight3D.new()
		light.light_volumetric_fog_energy = 0.
		light.light_color = Color("#ff9a39")
		light.omni_attenuation = 1.73
		light.light_specular = .38
		light.shadow_enabled = false
		add_child(light)
		fire_lights.append(light)
	var lamp = fire_lights[index]
	lamp.position = pos+Vector3.UP*extent*.61
	lamp.omni_range = 2.1+extent*2.
	lamp.light_energy = 1.82*extent*intensity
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
			var duplicate := false
			for i in lights:
				if fire_lights[i].position.distance_squared_to(pos+Vector3.UP*extent*.61)<2.25:
					duplicate = true
					break
			if not duplicate:
				var fade := 1.0-smoothstep(10.0,13.0,sqrt(distance2))
				_fire_light(lights,pos,extent,heat*fade)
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

func _fragment(kind: String, pos: Vector3, vel: Vector3, dimensions: Vector3, life: float, floor_h: float, rank: float, tint_hex: String = "", yaw: float = -99.0, family_hint: String = "") -> void:
	pending_shards.append({"kind":kind,"pos":pos,"vel":vel,"size":dimensions,"life":life,
		"floor":floor_h,"rank":pos.distance_to(source_player)+rank,"hex":tint_hex,"yaw":yaw,"family":family_hint})

var warm_fx_nodes: Array[Node] = []

func prewarm_materials() -> Array:
	var mats: Array = []
	if plume_material:
		mats.append(plume_material)
	mats.append(_real_material("#876e5f", "stone"))
	mats.append(_real_material("#93c5cd", "glass"))
	mats.append(forms.material(PAL["stone"][0], .03, .8))
	mats.append(forms.material(PAL["metal"][0], .61, .18))
	mats.append(forms.material(PAL["glass"][0], .03, .18))
	return mats

func prewarm_begin() -> void:
	if not warm_fx_nodes.is_empty():
		return
	# Pre-generate all procedural decal/particle textures, spray styles, and wreck meshes.
	for tkey in ["crack", "splash", "dust", "soot", "drop"]:
		_texture(tkey)
	for kind in ["wheel", "door", "beam", "hull", "cabin", "carriage"]:
		_wreck_mesh(kind)
	# Warm combustion.gdshader on MultiMesh with use_custom_data=true.
	if cards and cards.instance_count > 0:
		cards.set_instance_transform(0, Transform3D(Basis.from_scale(Vector3(0.08, 0.08, 0.08)), Vector3(0.0, 0.0, -2.2)))
		cards.set_instance_custom_data(0, Color(Plume.FLAME, 0.25, 0.1, 0.5))
		cards.visible_instance_count = 1
	# Warm fleck MultiMesh (opaque + glass).
	for fkind in ["stone", "glass"]:
		if not fleck_meshes.has(fkind):
			var node = MultiMeshInstance3D.new()
			var batch = MultiMesh.new()
			batch.transform_format = MultiMesh.TRANSFORM_3D
			batch.mesh = fragment_meshes[fkind]
			batch.instance_count = FLECK_LIMIT
			batch.visible_instance_count = 0
			node.multimesh = batch
			node.material_override = forms.material(PAL[fkind][0], .04)
			node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(node)
			fleck_meshes[fkind] = batch
		fleck_meshes[fkind].set_instance_transform(0, Transform3D(Basis.from_scale(Vector3(0.05, 0.05, 0.05)), Vector3(0.15 if fkind == "stone" else -0.15, 0.0, -2.2)))
		fleck_meshes[fkind].visible_instance_count = 1
	# Warm omni shadow atlas and omni shadow depth PSOs using blast_shadow_light.
	if blast_shadow_light:
		blast_shadow_light.position = Vector3(0.0, 0.35, -1.7)
		blast_shadow_light.omni_range = 4.5
		blast_shadow_light.light_color = Color("#ffbd67")
		blast_shadow_light.light_energy = 1.0
		blast_shadow_light.visible = true
	# Warm Decal clustered pipeline.
	var mark = Decal.new()
	mark.texture_albedo = _texture("soot")
	mark.size = Vector3(0.2, 0.2, 0.2)
	mark.position = Vector3(0.0, 0.0, -2.2)
	add_child(mark)
	warm_fx_nodes.append(mark)
	# Warm wreck mesh StandardMaterial3D (Burley/GGX vertex-colored sRGB) + double-sided shadow caster.
	var wmesh = MeshInstance3D.new()
	wmesh.mesh = fragment_meshes["door"]
	wmesh.scale = Vector3(0.06, 0.06, 0.06)
	wmesh.position = Vector3(-0.22, 0.08, -2.2)
	wmesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
	add_child(wmesh)
	warm_fx_nodes.append(wmesh)
	# Warm GPUParticles3D compute + draw PSOs (dust non-colliding, spark COLLISION_RIGID, water COLLISION_RIGID).
	for spec in [[false, false], [true, false], [false, true]]:
		var style = _spray_style(spec[0], spec[1])
		var gp = GPUParticles3D.new()
		gp.amount = 2
		gp.one_shot = true
		gp.lifetime = 0.2
		gp.explosiveness = 1.0
		gp.fixed_fps = 60
		gp.visibility_aabb = AABB(Vector3(-1, -1, -1), Vector3(2, 2, 2))
		var pm = ParticleProcessMaterial.new()
		pm.color_ramp = style.ramp
		if spec[0] or spec[1]:
			pm.collision_mode = ParticleProcessMaterial.COLLISION_RIGID
		gp.process_material = pm
		gp.draw_pass_1 = style.mesh
		gp.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		gp.position = Vector3(0.0, -0.05, -2.2)
		add_child(gp)
		gp.emitting = true
		warm_fx_nodes.append(gp)

func prewarm_end() -> void:
	if blast_shadow_light and blast_shadow_life <= 0.0:
		blast_shadow_light.visible = false
	if cards and blasts.is_empty() and fires.is_empty():
		cards.visible_instance_count = 0
	if flecks.is_empty():
		for batch in fleck_meshes.values():
			batch.visible_instance_count = 0
	for n in warm_fx_nodes:
		if is_instance_valid(n):
			n.queue_free()
	warm_fx_nodes.clear()

# Spread the solver budget across nearby 3D hits (including upper-floor panes,
# streetlamp heads and collapsing façades). Distant remainders batch in MultiMesh.
# Pace RigidBody3D instantiation to max 14 per frame so chain explosions never stall Jolt.
func _submit_shards() -> void:
	if not pending_shards.is_empty():
		var budget = [22,38,58,84][level]
		var extra = [40,72,110,156][level]
		const RIGID_PER_FRAME = 14
		if pending_shards.size() > RIGID_PER_FRAME:
			pending_shards.sort_custom(func(a,b): return a.rank < b.rank)
		var spawned_rigid = 0
		var deferred: Array = []
		for part in pending_shards:
			if budget>0 and part.pos.y>=ground_y-.85 and part.pos.distance_squared_to(source_player)<22.5*22.5:
				if spawned_rigid < RIGID_PER_FRAME:
					_rigid_shard(part.kind,part.pos,part.vel,part.size,part.life,part.hex,part.yaw,part.family,part.get("skin",part.kind))
					spawned_rigid += 1
					budget -= 1
					total_shards += 1
				elif deferred.size() < 48:
					deferred.append(part)
					budget -= 1
			elif extra>0 and part.kind != "real_slab":
				part.life = minf(part.life,4.2)
				part.rotation = Vector3(random.randf(),random.randf(),random.randf())*PI
				part.spin = Vector3(random.randf_range(-8.,8.),random.randf_range(-8.,8.),random.randf_range(-8.,8.))
				flecks.append(part)
				extra -= 1
				total_shards += 1
			elif budget==0:
				break
			else:
				continue
		pending_shards = deferred
	while flecks.size() > FLECK_LIMITS[level]:
		flecks.pop_front()
	var counts = {}
	for part in flecks:
		var skin = part.get("skin",part.kind)
		if not fleck_meshes.has(skin):
			var node = MultiMeshInstance3D.new()
			var batch = MultiMesh.new()
			batch.transform_format = MultiMesh.TRANSFORM_3D
			batch.mesh = fragment_meshes[skin]
			batch.instance_count = FLECK_LIMIT
			batch.visible_instance_count = 0
			node.multimesh = batch
			if PAL.has(skin):
				node.material_override = forms.material(PAL[skin][0],.39 if skin=="metal" else .04)
			node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(node)
			fleck_meshes[skin] = batch
		var pool: MultiMesh = fleck_meshes[skin]
		var size: Vector3 = part.size*minf(1.,part.life*3.)
		var basis = Basis.from_euler(part.rotation)*Basis.from_scale(size)
		var index = counts.get(skin,0)
		var center: Vector3 = part.pos
		if part.has("book_floor"):
			# 高负载下的替身沿用模拟轨迹。提交时按木片实际厚度和倾角贴地，避免悬空。
			var contact = maxf(ground_y,minf(part.floor,ground_y+.12))+.046
			var half_h = (absf(basis.x.y)+absf(basis.y.y)+absf(basis.z.y))*.5
			var base_y = float(part.book_floor)+half_h+.001
			center.y = maxf(base_y,center.y+(base_y-contact)*clampf(1.-(center.y-contact)/.21,0.,1.))
		pool.set_instance_transform(index,Transform3D(basis,center))
		counts[skin] = index+1
	for key in fleck_meshes:
		var count = counts.get(key,0)
		if fleck_meshes[key].visible_instance_count != count:
			fleck_meshes[key].visible_instance_count = count

func _move_flecks(dt: float) -> void:
	for i in range(flecks.size()-1,-1,-1):
		var part = flecks[i]
		part.life -= dt
		var range_m = 58. if part.kind=="wheel" else 32.
		if part.life <= 0. or part.pos.distance_squared_to(source_player)>range_m*range_m:
			flecks.remove_at(i)
			continue
		part.vel.y -= 9.8*dt
		part.pos += part.vel*dt
		part.rotation += part.spin*dt
		var bottom = part.floor+part.size.x*.5 if part.kind=="wheel" else maxf(ground_y, minf(part.floor, ground_y+.12))+.046
		if part.pos.y < bottom and part.vel.y<0.:
			part.pos.y = bottom
			part.vel *= Vector3(.63,-.31,.63)
			part.spin *= .55
			part.life = minf(part.life,3.2)

func _rigid_shard(kind: String, pos: Vector3, vel: Vector3, dimensions: Vector3, life: float, tint_hex: String = "", yaw: float = -99.0, family_hint: String = "", skin: String = "") -> void:
	var limit = RIGID_LIMITS[level]
	while debris.size() >= limit:
		var old = debris.pop_front()
		old.node.queue_free()
	var mat_kind = family_hint if not family_hint.is_empty() else kind
	var body = RigidBody3D.new()
	body.collision_layer = 8
	# Collide with terrain/scenery (1), loose cargo (2), player avatar (4) and
	# sibling rigid shards (8) so debris piles up and can be kicked aside.
	body.collision_mask = 1|2|4|8
	body.mass = clampf(dimensions.x*dimensions.y*dimensions.z*(390 if mat_kind=="wood" else 1120),.012,3.4)
	body.continuous_cd = vel.length_squared() > 14.0
	body.can_sleep = true
	body.linear_damp = .12
	body.angular_damp = .92
	var pkey = ("wheel" if kind=="wheel" else ("metal" if mat_kind in ["metal","glass"] else "other")) + "_" + str(roundi(wetness * 10.0))
	var phys: PhysicsMaterial = shard_phys_mats.get(pkey)
	if phys == null:
		phys = PhysicsMaterial.new()
		phys.bounce = .43 if kind=="wheel" else .27 if mat_kind in ["metal","glass"] else .15
		phys.friction = .76-.31*wetness
		shard_phys_mats[pkey] = phys
	body.physics_material_override = phys
	var reg = CollisionShape3D.new()
	if kind=="wheel":
		var wheel = CylinderShape3D.new()
		wheel.radius = dimensions.x*.5
		wheel.height = dimensions.y
		reg.shape = wheel
	else:
		var shape = BoxShape3D.new()
		shape.size = dimensions.max(Vector3(.018,.018,.018))
		reg.shape = shape
	reg.shape.margin = .002
	body.add_child(reg)
	var model = MeshInstance3D.new()
	model.mesh = fragment_meshes.get(kind if skin.is_empty() else skin, fragment_meshes["stone"])
	model.scale = dimensions
	# Retain the original palette draw even for a pre-painted skin: the next
	# random numbers determine the shard's angular velocity and launch pose.
	var custom = skin.begins_with("storage/") or skin.begins_with("cycle/")
	if kind == "real_slab":
		var fallback = PAL.get(mat_kind, PAL["stone"])[random.randi_range(0,3)]
		if not custom:
			model.material_override = _real_material(tint_hex if not tint_hex.is_empty() else fallback, mat_kind)
	elif PAL.has(kind):
		var surface = skin if PAL.has(skin) else kind
		var color = PAL[surface][random.randi_range(0,3)]
		if not tint_hex.is_empty():
			color = tint_hex
		if not custom:
			model.material_override = forms.material(color,.61 if surface == "metal" else .03,.18 if surface in ["glass","metal"] else .8)
	if custom and dimensions.z > dimensions.x:
		model.rotation.y = PI*.5
		model.scale = Vector3(dimensions.z,dimensions.y,dimensions.x)
	model.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED if dimensions.length() > .14 else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	body.add_child(model)
	body.position = pos
	if yaw > -50.0 and kind in ["wheel","door"]:
		# 轮胎的圆柱轴和车门薄面法向均是局部 Y，先对齐车身横轴再交给 Jolt。
		body.basis = Basis(Vector3(sin(yaw),0,cos(yaw)),Vector3(cos(yaw),0,-sin(yaw)),Vector3.UP)
	elif yaw > -50.0:
		body.rotation = Vector3(random.randf_range(-.14,.14), yaw, random.randf_range(-.14,.14))
	else:
		body.rotation = Vector3(random.randf(),random.randf(),random.randf())*PI
	body.linear_velocity = vel
	body.angular_velocity = Vector3(random.randf_range(-1,1),random.randf_range(-1,1),random.randf_range(-1,1))*10.5
	add_child(body)
	debris.append({"node":body,"visual":model,"size":model.scale,"life":life})

# Build the recognizable sections once, in unit coordinates. The body and
# the batched fragments use exactly the same mesh and dimensions.
func _wreck_mesh(kind: String) -> void:
	if fragment_meshes.has(kind):
		return
	var primitive
	var parts: Array
	if kind.begins_with("cycle/") or kind=="spoked":
		var names = kind.split("/")
		fragment_meshes[kind] = forms.cycle_fragment(names[0] if kind=="spoked" else names[1],
			"" if kind=="spoked" else names[2])
		return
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
			parts = [[Vector3(0,0,-.2),Vector3(1,.74,.60),"#8c9ba1"],
				[Vector3(0,0,.46),Vector3(1,.42,.08),"#374655"],
				[Vector3(.28,0,-.018),Vector3(.19,1,.058),"#dedad0"],
				[Vector3(0,0,.101),Vector3(1,.84,.041),"#34444d"],
				[Vector3(0,0,-.38),Vector3(.96,.82,.055),"#48565f"],
				[Vector3(-.12,0,.265),Vector3(.64,.18,.31),"#77acb6"]]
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
			var normal: Vector3 = arrays[Mesh.ARRAY_NORMAL][index]
			var vertex: Vector3 = arrays[Mesh.ARRAY_VERTEX][index]*piece[1]
			if piece.size()>3:
				normal = normal.rotated(Vector3.UP,-piece[3])
				vertex = vertex.rotated(Vector3.UP,-piece[3])
			builder.set_normal(normal)
			builder.add_vertex(piece[0]+vertex)
	var finish = StandardMaterial3D.new()
	finish.vertex_color_use_as_albedo = true
	finish.vertex_color_is_srgb = true
	finish.metallic = .18
	finish.roughness = .42
	builder.set_material(finish)
	fragment_meshes[kind] = builder.commit()

func _wreck(kind: String, pos: Vector3, floor_h: float, n: int, power: float, axis: Vector3, mount: Dictionary) -> void:
	var scale_factor = clampf(power*.34,.82,1.55)
	var bodywork = {"wreck_car":"door","wreck_train":"carriage","wreck_aircraft":"cabin","wreck_boat":"hull"}[kind]
	var seed = random.randf()*TAU
	var car = kind=="wreck_car"
	var yaw = float(mount.yaw) if car else 0.
	var lateral = Vector3(cos(yaw),0,-sin(yaw))
	var forward = Vector3(sin(yaw),0,cos(yaw))
	for i in mini(n,24):
		var a = seed+i*2.399
		var dir = Vector3(cos(a),0,sin(a))
		var size = Vector3(.36,.031,.27)
		var profile = "metal"
		var start = pos+dir*random.randf_range(.48,1.28)
		var angle = -99.
		var side = 1. if i<7 else -1.
		match i%7:
			0:
				if car and mount.open:
					profile = "beam"
					size = Vector3(.65,.064,.062)
				elif car:
					profile = "door"
					angle = yaw
					dir = lateral*side
					size = Vector3(mount.door,.079,mount.height)
					start = pos+dir*float(mount.side)+forward*(float(mount.front)-size.x*.5)
					start.y = floor_h+size.z*.5+.21
				else:
					profile = bodywork
					size = Vector3(1.65,.12,.94)
			1:
				if car:
					profile = "wheel"
					angle = yaw
					var axle = float(mount.axles.front() if i<7 else mount.axles.back())
					var diameter = float(mount.radius)*2.
					size = Vector3(diameter,mount.tire,diameter)
					start = pos+forward*axle+lateral*side*float(mount.track)
					start.y = floor_h+diameter*.5+.017
					dir = (lateral*side+forward*signf(axle)*.48).normalized()
				else:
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
		# 远处沿用批量翻滚的轮胎，避免生成其它散件和额外物理体。
		if car and pos.distance_squared_to(source_player)>30.*30. and profile!="wheel":
			continue
		_wreck_mesh(profile)
		var speed = (dir*random.randf_range(4.2,8.4)+Vector3.UP*random.randf_range(4.0,9.2)+axis*1.1)*scale_factor
		var rank = -10. if profile in ["wheel","door"] else -5.+i*.68
		_fragment(profile,start,speed,size,random.randf_range(16.,24.),floor_h,rank,"",angle)
		# Only swap the visual mesh. The wheel collider, launch and budgets
		# still follow the existing vehicle fragment rules.
		if car and mount.get("spoked",false):
			# Keep the same seven impulses, collision shapes and lifetime draws.
			var section = ["bar","spoked","saddle","fork","frame","chain","pedal"][i%7]
			var skin = "spoked" if section=="spoked" else "cycle/"+str(section)+"/"+str(mount.get("paint","#c54a34"))
			_wreck_mesh(skin)
			pending_shards.back()["skin"] = skin

# Draw a tapered chip and its short tributaries in the receiver plane.
# Each segment blends subpixel coverage rather than snapping to a pixel.
func _split_mark(pixels: Image, a: Vector2, b: Vector2, radius: float) -> void:
	var steps = ceili(a.distance_to(b)*1.6)
	for i in steps:
		var p = a.lerp(b, float(i)/steps)
		for y in range(maxi(0,int(p.y)-2),mini(pixels.get_height(),int(p.y)+3)):
			for x in range(maxi(0,int(p.x)-2),mini(pixels.get_width(),int(p.x)+3)):
				var weight = 1.-smoothstep(maxf(.0,radius-.42),radius+.6,p.distance_to(Vector2(x,y)))
				if weight > pixels.get_pixel(x,y).a:
					pixels.set_pixel(x,y,Color(1,1,1,weight))

func _texture(key: String) -> ImageTexture:
	if glyphs.has(key):
		return glyphs[key]
	var size = 128 if key=="crack" else 64
	var pixels = Image.create(size,size,false,Image.FORMAT_RGBA8)
	pixels.fill(Color(1,1,1,0))
	var center = Vector2(size,size)*.5
	var soot_field: FastNoiseLite
	if key == "dust":
		# A single cached, aperiodic density map replaces the grid of bright lobes.
		soot_field = FastNoiseLite.new()
		soot_field.seed = 21707
		soot_field.frequency = .047
		soot_field.fractal_octaves = 3
		soot_field.fractal_gain = .42
	if key == "crack":
		var roots = [center,center]
		var angles = [-.68,2.81,1.38,-1.74,.21,2.12,-2.45]
		for limb in angles.size():
			var p: Vector2 = roots[limb]
			var angle: float = angles[limb]
			for i in 8:
				angle += random.randf_range(-.31,.31)
				var heading = angle+random.randf_range(-.51,.51)
				var step = random.randf_range(4.1,7.9)*(1. if limb<2 else .47)
				var target = p+Vector2.from_angle(heading)*step
				var radius = (.24+1.31*pow(1.-i/8.,1.8))*(1. if limb<2 else .52)
				_split_mark(pixels,p,target,radius)
				if (limb<2 and (i==1 or i==4)) or (limb==2 and i==3):
					roots.append(target)
				p = target
		for y in range(-7,8):
			for x in range(-8,9):
				var q = Vector2(x,y)
				var r = q.length()+1.04*sin(q.angle()*5.)+.79*cos(q.angle()*3.)
				var alpha = maxf(1.-smoothstep(3.,5.,r),pixels.get_pixel(64+x,64+y).a)
				pixels.set_pixel(64+x,64+y,Color(1,1,1,alpha))
	else:
		for j in size:
			for i in size:
				var u = (Vector2(i,j)-center)/center.x
				var r = u.length()
				var opacity = 1.-smoothstep(.04,.98,r)
				if key == "splash":
					opacity = (1.-smoothstep(.66,.76,r+.081*sin(u.angle()*8.)+.088*cos(u.y*15.)))*(.67+.31*r)
				if key == "dust":
					var field = soot_field.get_noise_2d(i,j)
					var roll = soot_field.get_noise_2d(j+41.,i-72.)
					var d = r + field*.19 + roll*.07
					opacity = (1.-smoothstep(.04,.91,d)) * (1.-smoothstep(.77,.99,r))
					opacity *= clampf(.682+field*.27+roll*.156+.021*random.randf(),.28,.93)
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
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES if key == "dust" else BaseMaterial3D.BILLBOARD_ENABLED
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
	if active.size() > [15,24,36,48][level]:
		return
	var fire = kind in ["blast","metal","fire"]
	# 玻璃剥落沿用亮片池和重力，不喷出灰墙粉尘。
	var water = kind == "water" or kind=="glass"
	var dust = not water and not fire
	var style = _spray_style(fire,water)
	var fx = GPUParticles3D.new()
	fx.amount = clampi(int(count*[.65,1.,1.36,1.92][level]),6,210)
	fx.one_shot = true
	fx.lifetime = (.65 if fire else .96 if water else 1.68)*minf(1.58,energy+.24)
	fx.explosiveness = .89
	fx.randomness = .31
	fx.emitting = false
	fx.fixed_fps = 60
	fx.visibility_aabb = AABB(Vector3(-12,-9,-12),Vector3(24,24,24))
	var process = ParticleProcessMaterial.new()
	process.direction = (axis*.42+Vector3.UP).normalized()
	process.spread = 79 if dust else 66
	process.gravity = Vector3(0,.47 if dust else -9.81,0)
	process.initial_velocity_min = (.27 if dust else 1.35)*energy
	process.initial_velocity_max = (1.58 if dust else 4.95)*energy
	process.damping_min = .78
	process.damping_max = 1.66
	process.scale_min = .42*minf(1.94,energy)
	process.scale_max = 1.92*minf(1.94,energy)
	process.color_ramp = style.ramp
	if dust:
		process.angle_min = -180.
		process.angle_max = 180.
		process.angular_velocity_min = -32.
		process.angular_velocity_max = 32.
	else:
		process.collision_mode = ParticleProcessMaterial.COLLISION_RIGID
		process.collision_bounce = .28
		process.collision_friction = .41
	fx.process_material = process
	fx.draw_pass_1 = style.mesh
	fx.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	fx.position = pos
	add_child(fx)
	fx.emitting = true
	active.append({"node":fx,"life":fx.lifetime+.2})
	total_sprays += 1

func flash(pos: Vector3, gain: float, duration: float, color: Color, cast_shadow: bool = false) -> void:
	if cast_shadow and level >= 1 and blast_shadow_light != null:
		blast_shadow_light.position = pos
		blast_shadow_light.omni_range = minf(19.5, gain*.48 + 3.6)
		blast_shadow_light.light_color = color
		blast_shadow_light.light_energy = gain
		blast_shadow_light.visible = true
		blast_shadow_duration = maxf(.18, duration * .58)
		blast_shadow_life = blast_shadow_duration
		blast_shadow_power = gain
		# The shadowed flash already represents this event.
		return
	if active.size() >= [18,28,42,56][level]:
		return
	var l = OmniLight3D.new()
	l.light_volumetric_fog_energy = 0.
	l.position = pos
	l.omni_range = minf(13.5,gain*.38+2.2)
	l.light_color = color
	l.light_energy = gain
	l.omni_attenuation = 1.56
	l.shadow_enabled = false
	add_child(l)
	active.append({"node":l,"life":duration,"duration":duration,"power":gain})

func scar(pos: Vector3, axis: Vector3, material: String, width: float) -> void:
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
		# A miss or a closer obstacle is not a valid receiver.
		if hit.is_empty() or pos.distance_squared_to(hit.position) > .72*.72:
			return
		n = hit.normal
		o = hit.position
	var mark = Decal.new()
	if n.length_squared() < .01:
		n = Vector3.UP
	mark.texture_albedo = _texture("crack" if crack else "splash" if wet else "soot" if charred else "dust")
	mark.modulate = Color("#34292ad7") if crack else Color("#4a859395") if wet else Color("#23191aee") if charred else Color("#412e27a0")
	mark.size = Vector3(width,.064 if crack else .11,width*(.88 if not wet else .68))
	mark.position = o+n*.004
	var side = (Vector3.FORWARD if abs(n.y)>.92 else Vector3.UP).cross(n).normalized()
	mark.basis = Basis(side,n,side.cross(n)).orthonormalized()
	if crack:
		mark.basis = mark.basis.rotated(n,sin(o.dot(Vector3(3.7,1.3,8.6)))*2.67)
	mark.normal_fade = .82
	mark.upper_fade = .014
	mark.lower_fade = .012
	mark.distance_fade_enabled = true
	mark.distance_fade_begin = 16
	mark.distance_fade_length = 4
	add_child(mark)
	var lifetime = 15.0 if wet else 36.0 if crack else 30.0
	scuffs.append({"node":mark,"life":lifetime,"duration":lifetime,"size":mark.size,"water":wet})
	total_marks += 1
	if scuffs.size() > 54:
		scuffs.pop_front().node.queue_free()

const FIXTURE_STYLES = ["timber","steel","records","bookcase","seat","kiosk","marketShelf","shelf","cinema","drip","canopy","coachwork","exhibit",
	"meeting","appliance","luggage","upholstery","screen","aquarium","cycleTrim","planterWall","brushwood"]

func _fixture_skin(style: String, idx: int, paint: String = "") -> void:
	# 车身的微小残片保留原有刚体和受力，使用常驻金属碎屑。
	if style=="coachwork" and pending_shards.back()["size"].length_squared()<.16:
		pending_shards.back()["skin"] = "metal"
		return
	var variant = (idx+2)%3 if style=="records" else idx%2
	if style=="bookcase":
		# 共享书柜破口，按原生刚体的长轴选择朝向，不能改变物理包络。
		var fragment_size: Vector3 = pending_shards.back()["size"]
		variant = idx%3
		if fragment_size.x < fragment_size.z:
			variant += 3
	if style in ["kiosk","marketShelf","shelf","canopy","appliance","screen","luggage","aquarium","cycleTrim","brushwood","planterWall"]:
		variant = idx%3
	# Wide slabs carry multiple torn seat cushions on the same physics body.
	if style=="cinema":
		var span: Vector3 = pending_shards.back()["size"]
		variant += 2 * (clampi(roundi(span.x/.81),1,3)-1)
	if style=="timber" and idx==2:
		variant = 3
	if style=="scanner":
		variant = 0
	var key = "storage/"+style+str(variant)
	if not paint.is_empty():
		key += "/"+paint
	if not fragment_meshes.has(key):
		fragment_meshes[key] = forms.storage_fragment(style,variant,paint)
	pending_shards.back()["skin"] = key

func handle(event: Array) -> void:
	var kind: String = event[0]
	var pos = Vector3(event[1],event[2],event[3])
	var floor_h = float(event[4])
	var power = float(event[6])
	var n = int(event[5])
	var axis = Vector3(event[7],0,event[8]).normalized()
	var distance = pos.distance_to(source_player)
	if distance > (58. if kind=="wreck_car" else 34.):
		return
	if kind.begins_with("dent_"):
		scar(pos,axis,kind,.62 if n>2 else .94)
		return
	if kind.begins_with("real_") and event.size() > 9 and event[9] is Array:
		var mat_family = kind.trim_prefix("real_")
		var chunks: Array = event[9]
		for idx in chunks.size():
			var c = chunks[idx]
			if not (c is Array) or c.size() < 6:
				continue
			var cpos = Vector3(float(c[0]), maxf(floor_h+.04, float(c[1])), float(c[2]))
			var csize = Vector3(float(c[3]), float(c[4]), float(c[5])).clamp(Vector3(.03,.025,.03), Vector3(2.4,2.4,2.4))
			var hex_str = String(c[6]) if c.size() > 6 else ""
			var part_yaw = float(c[7]) if c.size() > 7 else 0.0
			var radial = cpos - pos
			radial.y = 0.0
			var outward = radial.normalized() if radial.length_squared() > .0004 else Vector3(cos(idx*2.399),0,sin(idx*2.399))
			var launch = (outward*random.randf_range(2.2,5.1) + axis*1.65 + Vector3.UP*random.randf_range(1.9,4.8)) * clampf(.72+power*.38, .75, 2.35)
			_fragment("real_slab", cpos, launch, csize, random.randf_range(18.,28.), floor_h, -6.0+idx*.75, hex_str, part_yaw, mat_family)
			if c.size()>8 and c[8] in FIXTURE_STYLES:
				_fixture_skin(c[8],idx,String(c[9]) if c.size()>9 else "")
		spray(pos,"metal" if mat_family=="metal" else "dust",maxi(8,chunks.size()*4),clampf(power,.7,1.9),axis)
		return
	if kind in ["wreck_car","wreck_train","wreck_aircraft","wreck_boat"]:
		_wreck(kind,pos,floor_h,n,power,axis,event[9] if kind=="wreck_car" else {})
		return
	if kind == "blast":
		var size_factor = clampf(sqrt(power/2.4),.85,1.82)
		var center = Vector3(pos.x,floor_h+.019,pos.z)
		if blasts.size() >= BLAST_LIMIT:
			blasts.pop_front()
		blasts.append({"pos":pos,"center":center,"age":0.0,"size":size_factor,"seed":random.randf()*TAU})
		flash(pos+Vector3.UP*.95,25.*size_factor,.82*size_factor,Color("#ffbd67"),distance < 21.)
		_wake_debris(pos, 4.5 + 3.4*size_factor, power)
		spray(pos,"blast",148,2.82*size_factor,axis)
		spray(pos,"dust",64,2.25*size_factor,axis)
		scar(center,Vector3.UP,kind,5.35*size_factor)
		if distance < 22.:
			for i in [6,9,13,18][level]:
				var dir = Vector3(cos(i*2.399),0,sin(i*2.399))
				var v = dir*random.randf_range(2.8,7.8)+Vector3.UP*random.randf_range(3.6,8.8)
				var span = random.randf_range(.12,.36)
				_fragment("glass" if i%3==0 else "metal",pos+dir*.29,v*size_factor,
					Vector3(span,.026,span*.58),random.randf_range(15.,24.),floor_h,.4+i*1.1)
		return
	var collapse = kind=="collapse"
	var panel = kind.begins_with("panel_")
	var door = event[9] if event.size()>9 and event[9] is Dictionary and event[9].has("entry") else null
	var flake = String(event[9].get("flake","")) if event.size()>9 and event[9] is Dictionary else ""
	var book_chip = event.size()>9 and event[9] is Dictionary and event[9].get("bookChip",false)
	var scorched = event.size()>9 and event[9] is Dictionary and event[9].get("scorched",false)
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
		var mist = kind if not book_chip and kind in ["glass","metal"] else "dust"
		var intensity = clampf(power,.6,1.94) if flake.is_empty() else .28
		spray(pos,mist,n*2 if flake.is_empty() else 3,intensity*.7 if kind=="glass" else intensity,axis)
	if family not in PAL:
		return
	var amount = mini(38,n) if collapse or panel else clampi(roundi(n*.52),2,16)
	if not panel and not collapse and level < 2:
		amount = maxi(1,amount/2)
	var seed = random.randf()*TAU
	for i in amount:
		var direction = Vector3(cos(seed+i*2.399),0,sin(seed+i*2.399))
		var origin = pos+direction*.059
		var speed = direction*random.randf_range(.95,3.15)+axis*1.05+Vector3.UP*random.randf_range(.85,4.45)
		var span = random.randf_range(.058,.152)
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
			origin += direction*random.randf_range(.12,minf(4.2,power*.44))
			origin.y = floor_h+random.randf_range(.78,maxf(2.2,pos.y-floor_h))
			size = Vector3(span*6.8,span*2.7,span*4.2)
			if i%5==0:
				piece = "beam"
				_wreck_mesh(piece)
				size = Vector3(1.85,.17,.22)
			elif i%4==1:
				piece = "glass"
				size = Vector3(span*5.5,.024,span*3.8)
			speed = direction*random.randf_range(2.2,5.6)+Vector3.UP*random.randf_range(-1.8,4.2)
			if i%6 == 0:
				spray(Vector3(origin.x,floor_h+.25,origin.z),"dust",40,2.1,direction)
		elif panel:
			var length = clampf(power*random.randf_range(.28,.68),.16,1.05)
			size = Vector3(length,.028 if family=="glass" else .062,random.randf_range(.085,.34))
			origin += direction*.17+Vector3.UP*random.randf_range(-.36,.36)
			speed = speed*1.58+axis*1.65
		else:
			speed *= clampf(power,.55,2.9)
		origin.y = maxf(origin.y,floor_h+.076)
		var rank = (-4.+.85*i) if collapse else (-3.+1.15*i) if panel else i*1.6
		var life = random.randf_range(14.,24.) if kind!="water" else .88
		_fragment(piece,origin,speed,size,life,floor_h,rank,flake)
		if scorched:
			_fixture_skin("ashChip",i)
		elif book_chip:
			# 保留受击前后的碎屑尺寸、质量和寿命，只替换木质外观。
			_fixture_skin("bookChip",i)
			pending_shards.back()["book_floor"] = event[9].get("bookFloor",floor_h)
		elif door!=null:
			if panel:
				_fixture_skin(door.entry,i,door.paint)
			else:
				pending_shards.back()["skin"]=door.finish
		elif panel and event.size()>9 and event[9]=="scanner":
			_fixture_skin("scanner",i)
