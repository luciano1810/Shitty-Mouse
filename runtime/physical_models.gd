extends RefCounted
## Small movable objects, all built from native meshes. All dimensions in m.
var surfaces = {}
var models = {}
var primitives = {}
var batches = {}
var cargo = {}

func material(tint: String, metal: float=0.0, rough: float=.64) -> StandardMaterial3D:
	var key = tint+"@"+str(metal)+"/"+str(rough)
	if not surfaces.has(key):
		var m = StandardMaterial3D.new()
		var col = Color(tint)
		m.albedo_color = col.lerp(Color("#f4ead6", col.a), 0.08)
		m.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		m.specular_mode = BaseMaterial3D.SPECULAR_TOON
		m.rim_enabled = true
		m.rim = 0.24
		m.rim_tint = 0.42
		m.metallic = metal
		m.roughness = rough
		if m.albedo_color.a < .99:
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			m.cull_mode = BaseMaterial3D.CULL_DISABLED
		surfaces[key] = m
	return surfaces[key]

# One cached ArrayMesh per kind and size. Draw surfaces are grouped by finish,
# so even a barcode or a wheel fork does not allocate another scene node.
func _finish(family: String) -> StandardMaterial3D:
	if surfaces.has(family):
		return surfaces[family]
	var m = StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.vertex_color_is_srgb = true
	m.albedo_color = Color("#fbf6eb")
	m.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	m.specular_mode = BaseMaterial3D.SPECULAR_TOON
	m.rim_enabled = true
	m.rim = 0.22
	m.rim_tint = 0.40
	m.roughness = .58
	match family:
		"metal":
			m.roughness = .31
			m.metallic = .79
		"paint":
			m.roughness = .32
			m.metallic = .16
		"glass":
			m.roughness = .13
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS
			m.cull_mode = BaseMaterial3D.CULL_DISABLED
		"peel", "rind", "kraft", "wood":
			# Local UVs keep the grain fixed while the object rolls or tips.
			var noise = FastNoiseLite.new()
			noise.frequency = .255 if family != "wood" else .079
			noise.fractal_octaves = 3
			var ramp = Gradient.new()
			var low = {"peel":.86,"rind":.76,"kraft":.85,"wood":.63}[family]
			ramp.colors = PackedColorArray([Color(low,low,low),Color.WHITE])
			var texture = NoiseTexture2D.new()
			texture.width = 128
			texture.height = 128
			texture.seamless = true
			texture.color_ramp = ramp
			texture.noise = noise
			m.albedo_texture = texture
			m.uv1_scale = Vector3(.65,5.6,1.) if family == "wood" else Vector3(2.,1.,1.)
			m.roughness = {"peel":.36,"rind":.59,"kraft":.88,"wood":.74}[family]
	surfaces[family] = m
	return m

func prewarm() -> Array:
	# Pre-generate procedural NoiseTexture2D finishes and unit primitive mesh arrays
	# during loading so encountering cardboard/wood/fruit props mid-walk never stalls.
	var mats: Array = []
	for fam in ["matte", "metal", "paint", "glass", "peel", "rind", "kraft", "wood"]:
		mats.append(_finish(fam))
	for shape in ["box", "sphere", "cylinder"]:
		if not primitives.has(shape):
			var mesh
			if shape == "box":
				mesh = BoxMesh.new()
				mesh.size = Vector3.ONE
			elif shape == "sphere":
				mesh = SphereMesh.new()
				mesh.radius = .5
				mesh.height = 1.
				mesh.radial_segments = 24
				mesh.rings = 12
			else:
				mesh = CylinderMesh.new()
				mesh.height = 1.
				mesh.bottom_radius = .5
				mesh.top_radius = .5
				mesh.radial_segments = 24
				mesh.rings = 1
			primitives[shape] = mesh.get_mesh_arrays()
	return mats

func _batch(family: String) -> Dictionary:
	if not batches.has(family):
		batches[family] = {"points":PackedVector3Array(), "normals":PackedVector3Array(),
			"colors":PackedColorArray(), "uv":PackedVector2Array(), "indices":PackedInt32Array()}
	return batches[family]

# Reuse unit meshes and bake component transforms once, in rigid-body space.
func _part(shape: String, pos: Vector3, dims: Vector3, tint: String, family: String, rot:=Vector3.ZERO) -> void:
	if not primitives.has(shape):
		var mesh
		if shape == "box":
			mesh = BoxMesh.new()
			mesh.size = Vector3.ONE
		elif shape == "sphere":
			mesh = SphereMesh.new()
			mesh.radius = .5
			mesh.height = 1.
			mesh.radial_segments = 24
			mesh.rings = 12
		else:
			mesh = CylinderMesh.new()
			mesh.height = 1.
			mesh.bottom_radius = .5
			mesh.top_radius = .5
			mesh.radial_segments = 24
			mesh.rings = 1
		primitives[shape] = mesh.get_mesh_arrays()
	var arrays = primitives[shape]
	var points: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
	var b = _batch(family)
	var base = b.points.size()
	var basis = Basis.from_euler(rot)
	var color = Color(tint)
	for i in points.size():
		b.points.append(pos+basis*(points[i]*dims))
		b.normals.append(basis*(normals[i]/dims).normalized())
		b.colors.append(color)
	b.uv.append_array(arrays[Mesh.ARRAY_TEX_UV])
	if arrays[Mesh.ARRAY_INDEX] == null:
		for j in points.size():
			b.indices.append(base+j)
	else:
		for j in arrays[Mesh.ARRAY_INDEX]:
			b.indices.append(base+j)

# The section follows the outside from bottom to top and may turn back down
# the inside of a vessel. Each row is [height, radius, tint] in object units.
func _lathe(size: Vector3, rows: Array, family: String, segments: int=28) -> void:
	var b = _batch(family)
	var base = b.points.size()
	var step = segments+1
	for i in rows.size():
		var prev = rows[maxi(0,i-1)]
		var next = rows[mini(i+1,rows.size()-1)]
		var dy = (next[0]-prev[0])*size.y
		var dr = (next[1]-prev[1])*size.x
		var tint = Color(rows[i][2])
		for j in step:
			var u = float(j)/segments
			var theta = u*TAU
			var ray = Vector3(cos(theta),0,sin(theta))
			var y = rows[i][0]
			var radius = rows[i][1]
			var color = tint
			var normal = (ray*dy-Vector3.UP*dr).normalized()
			if family == "peel" or family == "rind":
				var fold = cos(theta*5.0+y*.88)
				var depth = .019 if family == "peel" else .008
				radius *= 1.0+depth*fold
				y += radius*depth*fold*y*2.
				var shade = 1.0+.065*fold+.09*cos(theta*2.0+.7)
				color = Color(tint.r*shade,tint.g*(shade+.12*sin(theta*3.)),tint.b*shade)
				normal = (normal+Vector3(-ray.z,0,ray.x)*depth*3.0*sin(theta*5.0)).normalized()
			b.points.append((ray*radius+Vector3.UP*y)*size)
			b.normals.append(normal)
			b.uv.append(Vector2(u,y+.5))
			b.colors.append(color)
			if i == 0 or j == segments:
				continue
			var a = base+(i-1)*step+j
			if prev[1]>0.:
				b.indices.append_array(PackedInt32Array([a,a+1,a+step]))
			if radius>0.:
				b.indices.append_array(PackedInt32Array([a+1,a+step+1,a+step]))

func _fruit(kind: String, size: Vector3) -> void:
	if kind == "apple":
		_lathe(size,[[-.414,0,"#613825"],[-.49,.17,"#992d1f"],[-.451,.263,"#aa3023"],
			[-.321,.369,"#be3526"],[-.12,.461,"#c94029"],[.098,.493,"#cf462b"],
			[.272,.45,"#d6542d"],[.409,.353,"#dc602d"],[.473,.216,"#db7537"],
			[.457,.126,"#aa5326"],[.358,.045,"#773b24"],[.349,0,"#502818"]],"peel",32)
		_part("cylinder",Vector3(.0023,.038,0),Vector3(.004,.019,.004),"#593b23","matte",Vector3(.09,0,-.31))
		_part("sphere",Vector3(.017,.045,.001),Vector3(.028,.003,.014),"#667e34","matte",Vector3(.24,0,.117))
		_part("box",Vector3(.015,.0466,.001),Vector3(.021,.0006,.0007),"#95a648","matte",Vector3(0,0,.117))
	else:
		_lathe(size,[[-.48,0,"#a55418"],[-.492,.09,"#c5681d"],[-.445,.226,"#dc741b"],
			[-.319,.39,"#e97d13"],[-.158,.475,"#f58a1b"],[0,.5,"#fa941a"],
			[.179,.473,"#ff9e21"],[.357,.359,"#ffa026"],[.462,.194,"#ffa227"],
			[.47,.084,"#eb7f14"],[.426,0,"#87491f"]],"rind")
		for i in 5:
			var a = TAU*i/5.
			_part("sphere",Vector3(.004*cos(a),.039,-.004*sin(a)),Vector3(.01,.003,.004),"#777137","matte",Vector3(0,a,.24))

func _drink(kind: String, size: Vector3) -> void:
	var steel = "#bcc5c4"
	if kind == "can":
		_lathe(size,[[-.461,0,"#8d9e9e"],[-.466,.31,steel],[-.5,.391,steel],[-.491,.435,"#909fa1"],
			[-.452,.462,steel],[-.436,.491,steel],[-.421,.5,"#ad3e26"],[-.4,.5,"#bb4430"],
			[-.165,.5,"#c3482e"],[-.156,.501,"#f2bc63"],[-.139,.501,"#ffeacc"],
			[.151,.501,"#fff2d0"],[.164,.5,"#db952d"],[.182,.5,"#c5452a"],[.386,.5,"#bf3d2c"],
			[.422,.494,"#bb422d"],[.45,.453,"#a73623"],[.46,.428,steel],[.47,.424,steel],
			[.478,.451,steel],[.494,.454,"#dce2e0"],[.499,.42,steel],[.478,.401,"#788884"],
			[.47,.368,steel],[.47,0,"#b5c0bb"]],"metal")
		_part("sphere",Vector3(0,.0679,-.014),Vector3(.016,.0015,.019),"#3a4849","metal")
		_part("sphere",Vector3(0,.069,.006),Vector3(.014,.002,.024),"#dee3df","metal")
		_part("sphere",Vector3(0,.0698,.01),Vector3(.009,.001,.011),"#758080","metal")
		_part("cylinder",Vector3(0,.0705,-.001),Vector3(.004,.001,.004),steel,"metal")
		for side in [-1.,1.]:
			_part("sphere",Vector3(0,0,side*.037),Vector3(.028,.028,.003),"#b83620","paint")
			_part("box",Vector3(0,.001,side*.0384),Vector3(.021,.003,.001),"#ffe1b2","paint",Vector3(0,0,.38))
	else:
		_lathe(size,[[-.46,0,"#143c32ef"],[-.47,.242,"#174438ec"],[-.496,.411,"#134030ec"],
			[-.49,.462,"#19503fdc"],[-.465,.493,"#286451d7"],[-.424,.5,"#337d63d1"],
			[.076,.5,"#357464cc"],[.137,.484,"#327260ce"],[.193,.426,"#397f63cf"],
			[.24,.296,"#448b6ed6"],[.275,.226,"#326854d6"],[.311,.211,"#347d60d9"],
			[.398,.204,"#3b7965da"],[.412,.234,"#397364e6"],[.438,.227,"#164332ed"]],"glass")
		_lathe(size,[[-.31,.505,"#b99353"],[-.298,.505,"#f3dfb3"],[-.235,.505,"#f6e7c4"],
			[-.221,.505,"#ad4535"],[-.181,.505,"#b64830"],[-.172,.505,"#f2d392"],
			[.003,.505,"#f1e4bb"],[.017,.505,"#b79763"]],"matte")
		_lathe(size,[[.431,0,"#864015"],[.431,.244,"#a55923"],[.448,.261,"#d58d3a"],
			[.486,.251,"#bd6627"],[.5,.225,"#ecad53"],[.5,0,"#c6762d"]],"metal")
		for j in 18:
			var a = j*TAU/18.
			_part("box",Vector3(.021*cos(a),.118,-.021*sin(a)),Vector3(.002,.01,.002),"#e49646","metal",Vector3(0,a,0))
		for side in [-1.,1.]:
			_part("sphere",Vector3(0,-.019,side*.041),Vector3(.031,.031,.005),"#3b6447","matte")
			_part("sphere",Vector3(0,-.019,side*.043),Vector3(.023,.023,.003),"#d3ac56","matte")

func _parcel(size: Vector3) -> void:
	var d = size.x
	var h = size.y
	var w = size.z
	_part("box",Vector3.ZERO,size-Vector3(.004,.004,.004),"#b78458","kraft")
	for s in [-1.,1.]:
		_part("box",Vector3(0,h*.5-.0014,w*.246*s),Vector3(d-.004,.0026,w*.486),"#c99761","kraft")
		_part("box",Vector3(0,h*.5*s,0),Vector3(d-.003,.001,.066),"#d2a76f","paint")
		_part("box",Vector3(d*.499*s,h*.367,0),Vector3(.0016,h*.266,.066),"#c69d68","paint")
		_part("box",Vector3(0,.027,w*.497*s),Vector3(.167,.087,.0018),"#ede8dc","matte")
		for i in 17:
			var width = .0018+.0011*((i*11)%3)
			_part("box",Vector3(-.061+i*.0074,.019,w*.5*s),Vector3(width,.043,.001),"#413a33","matte")
		_part("box",Vector3(-.023,.055,w*.5*s),Vector3(.08,.008,.001),"#655949","matte")
		for x in [-.134,-.102]:
			_part("box",Vector3(x,-.077,w*.496*s),Vector3(.005,.047,.001),"#614634","kraft")
			for k in [-1.,1.]:
				_part("box",Vector3(x+.005*k,-.06,w*.496*s),Vector3(.005,.017,.001),"#614634","kraft",Vector3(0,0,.67*k))
	_part("box",Vector3(0,h*.5+.0007,0),Vector3(d-.004,.0006,.002),"#825c42","matte")

func _crate(size: Vector3) -> void:
	var d = size.x
	var h = size.y
	var w = size.z
	_part("box",Vector3.ZERO,size*.897,"#704328","wood")
	for s in [-1.,1.]:
		for j in 5:
			_part("box",Vector3(0,s*(h*.5-.013),w*(j-2)*.194),Vector3(d-.006,.025,w*.187),
				"#bf8a54" if j%2 else "#ad7444","wood")
		for k in [-1.,1.]:
			_part("box",Vector3(k*(d-.049)*.5,0,s*(w-.044)*.5),Vector3(.049,h-.048,.044),"#ac7446","wood")
			_part("box",Vector3(0,k*(h*.5-.046),s*(w-.029)*.5),Vector3(d,.046,.029),"#c08e57","wood")
			for t in [-1.,1.]:
				_part("cylinder",Vector3(t*(d*.5-.025),k*(h*.5-.046),s*w*.5),Vector3(.009,.002,.009),"#6a6962","metal",Vector3(PI*.5,0,0))
		var span = Vector2(d-.101,h-.159)
		_part("box",Vector3(0,0,s*(w-.025)*.5),Vector3(span.length(),.046,.024),"#b8824e","wood",Vector3(0,0,s*span.angle()))

func _drum(size: Vector3) -> void:
	# Rolled edges, two raised hoops and a recessed lid.
	var red = "#bf3827"
	var bright = "#df4930"
	var steel = "#7b7370"
	var rim = "#c8b69c"
	_lathe(size,[[-.486,0,steel],[-.486,.451,steel],[-.5,.473,rim],[-.5,.493,steel],
		[-.477,.5,rim],[-.463,.477,red],[-.33,.477,bright],[-.327,.478,"#ffbf48"],
		[-.29,.478,"#ffe0a0"],[-.288,.477,bright],[-.217,.477,red],[-.209,.491,steel],
		[-.196,.5,rim],[-.178,.5,steel],[-.167,.477,red],[.156,.477,bright],
		[.167,.493,steel],[.186,.5,rim],[.203,.496,steel],[.212,.477,red],
		[.288,.477,bright],[.29,.478,"#ffbf48"],[.327,.478,"#ffe0a0"],[.33,.477,bright],
		[.463,.477,red],[.475,.5,steel],[.5,.5,rim],[.5,.462,rim],[.475,.456,steel],
		[.475,.43,red],[.475,0,bright]],"paint",36)
	for side in [-1.,1.]:
		var cap = Vector3(side*.128,size.y*.478,0)
		var d = .049 if side>0 else .031
		_part("cylinder",cap,Vector3(d,.012,d),steel,"metal")
		_part("cylinder",cap+Vector3.UP*.006,Vector3(d*.76,.006,d*.76),rim,"metal")
		_part("box",cap+Vector3.UP*.009,Vector3(d*.48,.003,.004),"#453932","metal")
	# Repeat the warning on four sides so that it remains visible while rolling.
	for i in 4:
		var angle = PI*.5*i
		var face = Vector3(sin(angle),0,cos(angle))
		var diamond = Vector3(0,angle,PI*.25)
		var ink = "#321e19"
		_part("box",face*.193,Vector3(.122,.122,.005),ink,"paint",diamond)
		_part("box",face*.196,Vector3(.108,.108,.002),"#ffcb4f","paint",diamond)
		_part("box",face*.198+Vector3.UP*.013,Vector3(.016,.053,.002),ink,"paint",Vector3(0,angle,0))
		_part("sphere",face*.198-Vector3.UP*.029,Vector3(.019,.019,.004),ink,"paint",Vector3(0,angle,0))

func _basket() -> void:
	_part("box",Vector3(.009,-.054,0),Vector3(.518,.033,.351),"#7d999c","metal")
	for side in [-1.,1.]:
		_part("box",Vector3(0,.23,.182*side),Vector3(.563,.027,.031),"#cb5434","paint")
		_part("box",Vector3(.265*side,.23,0),Vector3(.02,.027,.366),"#cb5434","paint")
		for k in 7:
			_part("box",Vector3(-.248+.082*k,.091,.176*side),Vector3(.014,.29,.012),"#acc3c3","metal")
		for k in 4:
			_part("box",Vector3(.257*side,.091,-.137+.091*k),Vector3(.013,.29,.013),"#acc3c3","metal")
		for y in [.025,.13]:
			_part("box",Vector3(0,y,.176*side),Vector3(.533,.012,.012),"#acc3c3","metal")
			_part("box",Vector3(.257*side,y,0),Vector3(.012,.012,.36),"#acc3c3","metal")
		_part("box",Vector3(.134,-.136,side*.146),Vector3(.027,.2,.026),"#7d999c","metal",Vector3(0,0,-.51))

func _trolley(size: Vector3, shopping: bool) -> void:
	# Flat loading bed and handle follow physics.gd's two separate box shapes.
	var steel = "#aab7bb"
	var ink = "#27333b"
	_part("box",Vector3(0,-.22,0),Vector3(size.x,.054,size.z),"#397882","paint")
	_part("box",Vector3(0,-.195,0),Vector3(size.x-.018,.009,size.z-.019),"#43555c","matte")
	for j in range(-4,5):
		_part("box",Vector3(.009,-.189,j*.039),Vector3(.556,.006,.015),"#26373b","matte")
	for s in [-1.,1.]:
		_part("cylinder",Vector3(-.285,.06,s*.172),Vector3(.023,.546,.023),steel,"metal")
		_part("box",Vector3(0,-.219,s*.202),Vector3(size.x,.025,.009),ink,"matte")
		_part("box",Vector3(-.28,-.171,s*.172),Vector3(.049,.062,.034),"#356673","paint")
		for t in [-1.,1.]:
			var x = t*.244
			_part("cylinder",Vector3(x,-.289,s*.162),Vector3(.105,.041,.105),"#262e32","matte",Vector3(PI*.5,0,0))
			_part("cylinder",Vector3(x,-.289,s*.162),Vector3(.064,.045,.064),"#76838a","metal",Vector3(PI*.5,0,0))
			_part("cylinder",Vector3(x,-.289,s*.162),Vector3(.019,.066,.019),steel,"metal",Vector3(PI*.5,0,0))
			_part("box",Vector3(x-.016,-.25,s*.162),Vector3(.054,.017,.067),steel,"metal")
			for k in [-1.,1.]:
				_part("box",Vector3(x-.008,-.27,s*.162+k*.026),Vector3(.025,.048,.006),steel,"metal",Vector3(0,0,-.37))
		if shopping:
			continue
		_part("box",Vector3(-.241,.138,s*.168),Vector3(.104,.009,.009),steel,"metal")
		_part("box",Vector3(-.241,.226,s*.168),Vector3(.104,.009,.009),steel,"metal")
	if shopping:
		_basket()
		_part("cylinder",Vector3(-.285,.324,0),Vector3(.034,.375,.034),"#cb5434","paint",Vector3(PI*.5,0,0))
		return
	for x in [-.285,-.19]:
		for y in [.138,.182,.226]:
			_part("cylinder",Vector3(x,y,0),Vector3(.009,.344,.009),steel,"metal",Vector3(PI*.5,0,0))
		for j in range(-4,5):
			_part("box",Vector3(x,.182,j*.041),Vector3(.005,.088,.005),steel,"metal")
	_part("box",Vector3(-.238,.139,0),Vector3(.101,.006,.342),"#2b6b71","paint")
	_part("cylinder",Vector3(-.285,.324,0),Vector3(.034,.375,.034),ink,"matte",Vector3(PI*.5,0,0))

func _build(kind: String, size: Vector3) -> ArrayMesh:
	match kind:
		"apple","orange":
			_fruit(kind,size)
		"ball":
			var rows = []
			for i in 21:
				var angle = PI*(i/20.0-.5)
				var stripe = "#f5dd9d" if i in [6,7,12,13] else "#27798e"
				rows.append([.5*sin(angle),.5*cos(angle),stripe])
			_lathe(size,rows,"matte")
			_part("sphere",Vector3(0,.082,0),Vector3(.014,.004,.014),"#304048","matte")
		"can","bottle":
			_drink(kind,size)
		"bucket":
			_lathe(size,[[-.5,0,"#244d5a"],[-.5,.398,"#366777"],[-.466,.421,"#478193"],
				[.394,.483,"#548b97"],[.41,.497,"#326574"],[.428,.499,"#6598a7"],
				[.451,.494,"#416e7a"],[.47,.511,"#a8c9ca"],[.494,.508,"#c2d8d7"],
				[.497,.477,"#9fb6b9"],[.451,.465,"#325866"],[-.422,.388,"#183c43"],
				[-.454,.366,"#14363b"],[-.454,0,"#133237"]],"paint")
			for s in [-1.,1.]:
				_part("cylinder",Vector3(.119*s,.075,0),Vector3(.022,.01,.022),"#d7dbda","metal",Vector3(0,0,PI*.5))
		"cone":
			_part("box",Vector3(0,-size.y*.5+.023,0),Vector3(size.x,.046,size.z),"#36383b","matte")
			_lathe(size,[[-.408,0,"#b54b21"],[-.403,.46,"#c55322"],[-.38,.46,"#e6642c"],
				[-.35,.424,"#cf5521"],[-.01,.289,"#ed7137"],[0,.284,"#eae2d3"],
				[.128,.232,"#fff3d7"],[.138,.228,"#e76929"],[.255,.182,"#eb6e27"],
				[.265,.178,"#fff3d7"],[.376,.134,"#fff9e1"],[.386,.131,"#e8672b"],
				[.484,.094,"#ed7137"],[.5,.086,"#e77837"],[.5,.058,"#954118"],
				[.435,.058,"#622d17"],[.431,0,"#502917"]],"paint")
		"carton":
			_parcel(size)
		"crate":
			_crate(size)
		"drum":
			_drum(size)
		"trolley","shopping":
			_trolley(size,kind == "shopping")
	var mesh = ArrayMesh.new()
	for family in batches:
		var b = batches[family]
		var arrays = []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = b.points
		arrays[Mesh.ARRAY_NORMAL] = b.normals
		arrays[Mesh.ARRAY_TEX_UV] = b.uv
		arrays[Mesh.ARRAY_COLOR] = b.colors
		arrays[Mesh.ARRAY_INDEX] = b.indices
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
		mesh.surface_set_material(mesh.get_surface_count()-1,_finish(family))
	batches.clear()
	return mesh

func construct(parent: Node3D, kind: String, size: Vector3) -> void:
	if kind == "prop":
		return
	var key = kind+str(size)
	if not cargo.has(key):
		cargo[key] = _build(kind,size)
	var node = MeshInstance3D.new()
	node.mesh = cargo[key]
	parent.add_child(node)
	# physics.gd hides this one named child when the bucket spills.
	if kind == "bucket":
		if not models.has("waterline"):
			var disk = CylinderMesh.new()
			disk.height = .002
			disk.top_radius = .111
			disk.bottom_radius = .111
			disk.radial_segments = 28
			models["waterline"] = disk
		var liquid = MeshInstance3D.new()
		liquid.name = "Liquid"
		liquid.mesh = models["waterline"]
		liquid.material_override = material("#79c4cde0",.09,.11)
		liquid.position.y = size.y*.357
		parent.add_child(liquid)

func wedge(kind: String) -> ArrayMesh:
	if models.has(kind):
		return models[kind]
	var mesh = ArrayMesh.new()
	var b = SurfaceTool.new()
	b.begin(Mesh.PRIMITIVE_TRIANGLES)
	var a = [Vector3(-.48,-.5,-.39),Vector3(.38,-.43,-.5),Vector3(.51,-.31,.37),Vector3(-.42,-.48,.44),
		Vector3(-.38,.42,-.5),Vector3(.46,.53,-.35),Vector3(.19,.41,.4),Vector3(-.49,.16,.26)]
	if kind == "glass":
		a[3] = a[2]
		a[7] = a[6]
	for i in [0,1,2,0,2,3,6,5,4,7,6,4,4,5,1,4,1,0,6,7,3,6,3,2,7,4,0,7,0,3,5,6,2,5,2,1]:
		b.add_vertex(a[i])
	b.generate_normals()
	b.commit(mesh)
	models[kind] = mesh
	return mesh

