extends Node3D
## The cinematic is driven entirely by the building and challenge clock. These
## pools have no physics bodies, collision callbacks, or extra damage events.

const CROWN = preload("res://shaders/crown.gdshader")
const FRONT = preload("res://shaders/front.gdshader")
const PLUMES = preload("res://shaders/combustion.gdshader")
enum Plume { RING, CORE, FLAME, SOOT, EMBER, DUST }
var crown = MeshInstance3D.new()
var shock = MeshInstance3D.new()
var skyline = MeshInstance3D.new()
var distance_fade = ShaderMaterial.new()
var smoke = ShaderMaterial.new()
var front = ShaderMaterial.new()
var jets: Array[MultiMesh] = []
var streaks: MultiMesh
var glow: Array[OmniLight3D] = []
var used = [0,0]
var count = 0
var lamps = 0
var level = 2
var origin: Vector3
var camera: Camera3D
var field: ImageTexture3D

func _noise() -> PackedByteArray:
	var rng = RandomNumberGenerator.new()
	rng.seed = 142879
	var slices: Array[Image] = []
	var plane = PackedByteArray()
	plane.resize(64*64)
	for z in 64:
		for i in 1024:
			plane.encode_u32(i*4,rng.randi())
		slices.append(Image.create_from_data(64,64,false,Image.FORMAT_R8,plane))
	field = ImageTexture3D.new()
	field.create(Image.FORMAT_R8,64,64,64,false,slices)
	return plane

func _pool(mesh: Mesh, capacity: int, custom: bool) -> MultiMesh:
	var batch = MultiMeshInstance3D.new()
	var pool = MultiMesh.new()
	pool.transform_format = MultiMesh.TRANSFORM_3D
	pool.use_custom_data = custom
	pool.use_colors = not custom
	pool.mesh = mesh
	pool.instance_count = capacity
	pool.visible_instance_count = 0
	batch.multimesh = pool
	batch.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(batch)
	return pool

func _ready() -> void:
	var plane = _noise()
	smoke.shader = CROWN
	smoke.set_shader_parameter("field",field)
	smoke.render_priority = 3
	crown.mesh = BoxMesh.new()
	crown.mesh.size = Vector3(156.,140.,156.)
	crown.material_override = smoke
	crown.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(crown)
	shock.mesh = QuadMesh.new()
	shock.mesh.size = Vector2(2.,2.)
	shock.extra_cull_margin = 512.
	shock.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	front.shader = FRONT
	front.render_priority = -2
	shock.material_override = front
	add_child(shock)
	skyline.mesh = shock.mesh
	skyline.extra_cull_margin = 512.
	skyline.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	distance_fade.shader = preload("res://shaders/skyline.gdshader")
	distance_fade.render_priority = -3
	skyline.material_override = distance_fade
	add_child(skyline)
	var noise = ImageTexture.create_from_image(Image.create_from_data(64,64,false,Image.FORMAT_R8,plane))
	# Draw puffs on the far side before the volume, then those in front.
	for i in 2:
		var m = ShaderMaterial.new()
		m.shader = PLUMES
		m.render_priority = 1+i*4
		m.set_shader_parameter("noise_field",noise)
		var mesh = QuadMesh.new()
		mesh.material = m
		jets.append(_pool(mesh,640,true))
	var metal = StandardMaterial3D.new()
	metal.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	metal.vertex_color_use_as_albedo = true
	var box = BoxMesh.new()
	box.material = metal
	streaks = _pool(box,640,false)
	for i in 5:
		var lamp = OmniLight3D.new()
		lamp.visible = false
		lamp.omni_attenuation = 1.56
		lamp.light_specular = .48
		add_child(lamp)
		glow.append(lamp)

func _card(layer: int, kind: Plume, at: Vector3, w: float, h: float, t: float, seed: float, alpha: float) -> void:
	if alpha < .012 or used[layer] >= jets[layer].instance_count:
		return
	var index = used[layer]
	jets[layer].set_instance_transform(index,Transform3D(Basis.from_scale(Vector3(w,h,w)),at))
	jets[layer].set_instance_custom_data(index,Color(kind,t,seed,minf(alpha,1.)))
	used[layer] += 1

func _light(at: Vector3, size: float, power: float, color: Color) -> void:
	if power<.05:
		return
	for i in lamps:
		if glow[i].position.distance_squared_to(at)<2.25:
			glow[i].light_energy=maxf(glow[i].light_energy,power)
			return
	if lamps>=glow.size():
		return
	var l=glow[lamps]
	lamps+=1
	l.visible=true
	l.position=at
	l.omni_range=size
	l.light_color=color
	l.light_energy=power

func _fly(at: Vector3, v: Vector3, width: float, life: float, hot: bool, seed: float) -> void:
	if count>=streaks.instance_count or at.y<.14 or life>=1.:
		return
	var basis = Basis.looking_at(v,Vector3.UP if absf(v.normalized().y)<.986 else Vector3.RIGHT)
	var shade: Color
	var size: Vector3
	if hot:
		shade=Color(5.4,2.87-2.42*life,.075)
		size=Vector3(width,width,width+v.length()*(.062-.041*life))
	else:
		basis=basis.rotated(Vector3.RIGHT,life*14.+seed)
		shade=Color(.118,.075,.061).lerp(Color(.31,.28,.23),.5+.5*sin(seed))
		size=Vector3(width*1.68,width*.63,width*2.22)
	streaks.set_instance_transform(count,Transform3D(basis*Basis.from_scale(size),at))
	streaks.set_instance_color(count,shade)
	count+=1

func _shower(at: Vector3, radius: float, t: float, seed: float, main: bool) -> void:
	var amount=[34,54,72,92][level] if main else [5,8,11,15][level]
	for j in amount:
		var id=seed*11.37+j*2.39996
		var age=t-.17*fposmod(id*.642,1.)
		if age<=0.:
			continue
		var life=age/(2.38 if main else 1.63)
		if life>=1.:
			break
		var sunken=.5+.5*cos(id*8.217)
		var speed=radius*(1.24+sunken*.81)
		var v=Vector3(cos(id)*speed,radius*(1.16+.84*sin(1.41*id)),sin(id)*speed)
		var gravity=Vector3.DOWN*(21. if main else 14.)
		var p=at+v*age+gravity*age*age
		if p.y<.05:
			continue
		var hot=j%4!=0
		var width=(.047 if hot else .164)*(.54+sunken)*sqrt(radius)
		_fly(p,v+2.*age*gravity,width,life,hot,id)
		if not main or j%4!=1:
			continue
		# A few arcing streamers leave intermittent trails of dark smoke.
		var layer=1 if (p-origin).dot(camera.position-origin)>0 else 0
		for n in 7:
			var past=age-(n+1)*.065
			if past<=0.:
				break
			var size=2.3+n*.54
			var last=at+v*past+gravity*past*past
			_card(layer,Plume.SOOT,last,size,size,.37+.04*n,id,.73*(1.-life))

# Building dust originates at the actual corners and spreads along the street.
# Leave the roofline and the next intact rows visible above the low dust.
func _building(at: Vector3, t: float, seed: float, lot: Array, clearance: float) -> void:
	var span=Vector2(lot[0],lot[1])
	var height: float=lot[2]
	var duration: float=lot[3]
	var layer=1 if (at-origin).dot(camera.position-origin)>0. else 0
	var foot=Vector3(at.x,0.,at.z)
	var width=minf(22.,minf(span.x,span.y))
	var fade=smoothstep(11.,37.,clearance)
	var wind=(foot-origin).normalized()
	var total=2 if level<2 else 4
	for j in total:
		var id=seed*5.832+j*2.76
		var u=(t-.06*j-.13+.08*cos(id))/(duration+1.1)
		if u<=0. or u>=1.:
			continue
		var sx=1. if j%2==0 else -1.
		var sz=-1. if (j>=2) != (int(seed)%2==0) else 1.
		var extent=(.4+.22*u)
		var pos=foot+Vector3(span.x*sx*extent,0.,span.y*sz*extent)+wind*(u*width*.62)
		var w=width*(.31+1.15*sqrt(u))*(1.+.17*sin(id))
		pos.y=w*(.06+.17*u)
		var density=smoothstep(0.,.15,u)*(1.-smoothstep(.35,1.,u))
		_card(layer,Plume.DUST,pos,w*1.36,w*.81,u,id,.78*density*fade)
	if t<1.54 and clearance<245.:
		for j in 3+level*2:
			var id=seed*2.711+j*2.39996
			var age=t-.09*float(j%4)
			if age<0.:
				continue
			var side=Vector3(cos(id),0.,sin(id))
			var start=foot+Vector3(side.x*span.x*.54,height*(.45+.33*sin(id*4.1)),side.z*span.y*.54)
			var velocity=side*(3.3+width*.24)+wind*6.3+Vector3.UP*(4.+4.*sin(id))
			var pos=start+velocity*age-Vector3.UP*age*age*18.
			_fly(pos,velocity-Vector3.UP*age*36.,.14+.21*absf(sin(id)),age/1.54,false,id)
	# Fires at individual windows or in rubble, not a flash over every roof.
	if int(seed)%4!=0 and height<44.:
		return
	var size=minf(width*.49+height*.05,clearance*.12)
	var hot=foot+Vector3(.35*span.x*sin(seed),minf(height*.28,7.),.44*span.y*cos(seed))
	var burn=t/duration
	if burn<.67:
		var k=burn/.67
		var w=size*1.46*(1.-exp(-12.*k))
		_card(layer,Plume.CORE,hot,w,w*1.24,.29+.71*k,seed,.84*(1.-k*k))
		_light(hot,2.35*size,4.2*(1.-k),Color("#ffad55"))
	if t>.36:
		var u=clampf((t-.36)/3.94,0.,1.)
		var a=fade*(1.-smoothstep(.42,1.,u))*smoothstep(0.,.07,u)
		hot.y=size*.55
		_card(layer,Plume.FLAME,hot,size*1.33,size*1.6,t,seed,a)
		var p=hot+Vector3(u*size,(1.+u*1.93)*size,0.)
		_card(layer,Plume.SOOT,p,size*(1.5+u),size*(1.9+u),u,seed,.66*a)

func _blast(hit: Array) -> void:
	var at=Vector3(hit[0],hit[2],hit[1])
	var radius: float=hit[3]
	var t: float=hit[4]
	var seed: float=hit[5]
	var main=radius>=24.
	var clearance=camera.global_position.distance_to(at)
	if camera.is_position_behind(at) or clearance<9.:
		return
	if hit[6] is Array:
		_building(at,t,seed,hit[6],clearance)
		return
	# Do not let a nearby plume grow into the camera as the shot pulls
	# back through the second row of buildings. Keep the stem readable.
	radius=minf(radius,clearance*.196)
	if t<2.56:
		_shower(at,radius,t,seed,main)
	# The centre is rendered with the volume rather than a second core.
	if main:
		return
	var layer=1 if (at-origin).dot(camera.position-origin)>0 else 0
	if t<.74:
		var edge=t/.74
		var d=radius*(.6+3.65*(1.-pow(1.-edge,2.)))
		_card(layer,Plume.RING,Vector3(at.x,.57,at.z),d,1.,edge,seed,.57*(1.-edge*edge))
		_light(at+Vector3.UP,6.8*radius,10.*(1.-edge)*(1.-edge),Color("#ff9b3b"))
	# Soot follows the upward and outward motion of the individual lobes.
	for j in 2+level:
		var age=(t-.31-j*.053)/2.55
		if age<0. or age>1.:
			continue
		var a=seed+j*2.4
		var off=Vector3(cos(a)*.41+.5*age*age,.24+j*.085+age*1.24,sin(a)*.43)
		var w=radius*(1.23+age*.79)
		var p=at+off*radius
		var fade=smoothstep(12.,66.,p.distance_to(camera.position))
		_card(layer,Plume.SOOT,p,w,w*1.17,age,a,.58*fade*smoothstep(0.,.18,age)*(1.-smoothstep(.42,1.,age)))
	for j in 3+level:
		var age=(t-.079*j)/(1.04-.061*j+.17*sin(seed))
		if age<0. or age>1.:
			continue
		var a=seed+j*2.316
		var span=(1.-exp(-9.*age))*(2.57-.24*j)
		var off=Vector3(cos(a),0,sin(a))*(.12*j+.15)*span*.47
		off.y=age*.98+.17*j-.26
		_card(layer,Plume.CORE,at+off*radius,span*radius,span*radius*1.16,.19+.81*age,a,1.-age*age)
	if t>.52:
		var end=clampf((3.6-t)*.53,0.,1.)
		_card(layer,Plume.FLAME,Vector3(at.x,.48*radius,at.z),radius*1.17,radius*1.48,t,seed,end)

func _wall(radius: float) -> void:
	# Floor-level dust just behind the luminous edge also rolls along the
	# water. It never spawns colliders or alters a second district's score.
	if radius<12. or radius>168.:
		return
	var alpha=.43*smoothstep(10.,35.,radius)*(1.-smoothstep(97.,168.,radius))
	for j in 48+level*16:
		var a=j*2.39996
		var r=radius*(.81+.093*cos(a*3.59))
		var p=origin+Vector3(cos(a)*r,1.97+sin(a*1.46),sin(a)*r)
		var w=9.+radius*.125+3.5*sin(a*2.41)
		var layer=1 if (p-origin).dot(camera.position-origin)>0 else 0
		_card(layer,Plume.SOOT,p,w,w*.61,.19+radius*.0031,a,alpha)

func present(data: Dictionary, eye: Camera3D, quality: int, reduced: bool, sky: Dictionary) -> void:
	camera=eye
	skyline.visible=not data.opening and not data.ending
	if skyline.visible:
		skyline.position=camera.position
		distance_fade.set_shader_parameter("far_plane",camera.far)
		distance_fade.set_shader_parameter("horizon",sky.horizon)
		distance_fade.set_shader_parameter("zenith",sky.zenith)
		distance_fade.set_shader_parameter("daylight",sky.climate.x)
	level=clampi(quality,0,3)
	origin=Vector3(data.x,0.,data.z)
	var age: float=data.age
	var radius: float=data.front
	used.fill(0)
	count=0
	lamps=0
	var in_range=origin.distance_to(camera.position)<camera.far+53.
	crown.visible=age>0. and in_range
	shock.visible=age>0. and not data.ending and absf(origin.distance_to(camera.position)-radius)<camera.far*1.37
	if crown.visible:
		crown.position=origin+Vector3.UP*70.
		smoke.set_shader_parameter("age",age)
		smoke.set_shader_parameter("center",origin)
		smoke.set_shader_parameter("samples",float([31,41,54,68][level]))
	if shock.visible:
		shock.position=camera.position
		front.set_shader_parameter("center",origin)
		front.set_shader_parameter("radius",radius)
		front.set_shader_parameter("flash",(.11 if reduced else .53)*exp(-age*8.6))
		_wall(radius)
	if in_range and age>0.:
		_light(origin+Vector3.UP*(9.+minf(age,3.)*5.),138.,(14.*exp(-age*.92)+1.5)*(1.-smoothstep(2.,7.,age)),Color("#ff9422"))
	for hit in data.hits:
		_blast(hit)
	if data.ending:
		for j in 24:
			var a=j*2.39996
			var r=27.+j*.61
			var at=origin+Vector3(cos(a)*r-16.,0.,sin(a)*r+12.)
			var w=3.84+j%6
			_card(1,Plume.FLAME,at+Vector3.UP*.68*w,w*1.47,w*1.83,age,j,.94)
			_card(1,Plume.SOOT,at+Vector3.UP*1.93*w,w*2.,w*2.72,.47+sin(age)*.22,j,.48)
			_light(at+Vector3.UP*1.9,12.,2.6,Color("#ff7830"))
	for i in 2:
		jets[i].visible_instance_count=used[i]
	streaks.visible_instance_count=count
	for i in range(lamps,glow.size()):
		glow[i].visible=false
