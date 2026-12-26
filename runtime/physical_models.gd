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
		elif shape == "sphere" or shape=="bud":
			mesh = SphereMesh.new()
			mesh.radius = .5
			mesh.height = 1.
			mesh.radial_segments = 6 if shape=="bud" else 24
			mesh.rings = 2 if shape=="bud" else 12
		else:
			mesh = CylinderMesh.new()
			mesh.height = 1.
			mesh.bottom_radius = .5
			mesh.top_radius = .5
			mesh.radial_segments = 8 if shape=="tube" else 24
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

# 沿木纹断裂的板材 / 弯折的薄钢板。归一化网格在刚体之间共享。
func _torn_panel(family: String, tint: String, cut: String) -> void:
	var b = _batch(family)
	var contour = [.24,.39,.19,.46,.32,.5,.25,.38,.12] if family=="wood" else [.31,.37,.43,.49,.42,.34,.09,.16,.22]
	var last = contour.size()-1
	var strips = []
	for i in contour.size():
		var z = float(i)/last-.5
		var fold = .12 if family=="paint" and i>5 else 0.
		strips.append([Vector3(-.5,-.49,z),Vector3(contour[i],-.49+fold,z),
			Vector3(contour[i],-.37+fold,z),Vector3(-.5,-.37,z)])
	for i in last:
		var a = strips[i]
		var c = strips[i+1]
		for j in 4:
			var k = (j+1)%4
			_panel_face(b,[a[j],a[k],c[k],c[j]],cut if j==1 else tint)
	_panel_face(b,[strips[0][3],strips[0][2],strips[0][1],strips[0][0]],cut)
	_panel_face(b,strips[last],cut)

func _panel_face(b: Dictionary, quad: Array, tint: String) -> void:
	var base = b.points.size()
	var normal = (quad[1]-quad[0]).cross(quad[3]-quad[0]).normalized()
	for p in quad:
		b.points.append(p)
		b.normals.append(normal)
		b.colors.append(Color(tint))
		b.uv.append(Vector2(p.x+.5,p.z+p.y))
	b.indices.append_array(PackedInt32Array([base,base+2,base+1,base,base+3,base+2]))

# Detached upholstered seat shells and scanner rollers share the prop finishes.
func _fixture_frame(scanner: bool, variant: int) -> void:
	var finish = "paint" if scanner else "matte"
	var colour = "#95acb9" if scanner else ("#1e5561" if variant==0 else "#25415a")
	var edge = "#edb040" if scanner else "#7bb1a3"
	var metal = "#404e59"
	_part("box",Vector3(0,-.341,0),Vector3(.984,.109,.109),metal,"paint")
	for s in [-1.,1.]:
		_part("box",Vector3(.331*s,-.414,0),Vector3(.071,.171,.451),metal,"paint")
	if scanner:
		for s in [-1.,1.]:
			_part("box",Vector3(0,-.151,.428*s),Vector3(.97,.51,.092),colour,finish)
			_part("box",Vector3(0,.119,.428*s),Vector3(.97,.04,.075),edge,finish)
		for j in 6:
			_part("cylinder",Vector3(-.39+j*.154,-.016,0),Vector3(.14,.804,.14),metal if j%2 else colour,finish,Vector3(PI*.5,0,0))
		return
	# Seat piping, a ripped gap between two shells and the folded hinge.
	for i in 2:
		var x = -.243 if i==0 else .243
		var back = i==variant
		var roll = -.113 if back else .068
		_part("box",Vector3(x,-.232,0),Vector3(.424,.134,.776),colour,finish,Vector3(0,0,roll))
		_part("box",Vector3(x,-.233,-.39),Vector3(.39,.042,.022),edge,finish,Vector3(0,0,roll))
		var pitch = .26 if back else -.81
		var hinge = Vector3(x,-.22,.325)
		var pivot = Basis(Vector3.RIGHT,pitch)
		_part("box",hinge+pivot*Vector3(0,.33,0),Vector3(.415,.634,.112),colour,finish,Vector3(pitch,0,0))
		_part("box",hinge+pivot*Vector3(0,.657,0),Vector3(.372,.054,.108),edge,finish,Vector3(pitch,0,0))
		for s in [-1.,1.]:
			_part("box",hinge+Vector3(s*.165,.034,0),Vector3(.042,.19,.159),metal,"paint",Vector3(pitch,0,0))

func _kiosk_panel(variant: int, paint: String) -> void:
	var ink = "#263c42"
	var brass = "#cf994e"
	var enamel = paint if not paint.is_empty() else "#416c60"
	_torn_panel("paint",enamel,"#e2b57e")
	for side in [-1.,1.]:
		_part("box",Vector3(.426*side,.043,-.395),Vector3(.093,.902,.122),ink,"paint")
		_part("box",Vector3(0,.384*side+.03,-.388),Vector3(.796,.091,.111),brass,"metal")
	if variant==0:
		# The narrow sash is open between the stile and the snapped crossbar.
		_part("box",Vector3(.056,.026,-.383),Vector3(.043,.735,.068),brass,"metal")
		_part("box",Vector3(-.191,.043,-.389),Vector3(.427,.041,.065),brass,"metal",Vector3(0,0,.106))
		_part("box",Vector3(-.424,-.042,-.298),Vector3(.047,.184,.095),brass,"metal")
	elif variant==1:
		for j in 4:
			var x = (j-1.5)*.19
			_part("box",Vector3(x,.014,-.375),Vector3(.171,.701,.078),enamel,"paint")
			_part("box",Vector3(x,.201,-.321),Vector3(.112,.063,.036),"#82a190","paint")
	else:
		for j in 4:
			var x = (j-1.5)*.192
			var cover = ["#ab3c32","#c49645","#36737a","#325674"][j]
			_part("box",Vector3(x,-.136,-.223),Vector3(.183,.46,.091),cover,"matte")
			_part("box",Vector3(x,.029,-.171),Vector3(.139,.055,.018),"#f3e8c3","matte")
		_part("box",Vector3(0,-.198,-.128),Vector3(.87,.03,.041),brass,"metal")

func _shelf_panel(market: bool, variant: int) -> void:
	var frame = "#1c5d5d" if market else "#384550"
	var header = "#539b8e" if market else "#4a5c68"
	var trim = "#e4aa2d" if market else "#d9a53a"
	var back = "#cfd3c2" if market else "#485560"
	var hole = "#2f4342" if market else "#2a333b"
	var tray = "#c4c8ba" if market else "#b88a56"
	var tray_fam = "paint" if market else "wood"
	var tag = "#f2ebd6"
	if variant == 0:
		_part("box",Vector3(0,-.34,0),Vector3(.96,.09,.82),tray,tray_fam)
		_part("box",Vector3(0,-.35,.42),Vector3(.96,.13,.08),trim,"paint")
		for j in 3:
			_part("box",Vector3((j-1)*.28,-.35,.465),Vector3(.14,.055,.012),tag,"matte")
		_part("box",Vector3(-.45,-.06,0),Vector3(.08,.68,.84),frame,"paint")
		_part("box",Vector3(0,.02,-.41),Vector3(.94,.76,.07),back,"paint")
		for r in 3:
			for c in 4:
				_part("box",Vector3(-.30+c*.20,-.16+r*.19,-.368),Vector3(.032,.032,.012),hole,"matte")
		_part("box",Vector3(-.24,-.11,.02),Vector3(.16,.36,.24),"#cc3b2b" if market else "#c44536","matte",Vector3(0,.08,-.14))
		_part("box",Vector3(-.24,-.11,.142),Vector3(.11,.20,.014),"#e6b332" if market else "#f2ebd6","matte",Vector3(0,.08,-.14))
		_part("box",Vector3(-.02,-.13,.04),Vector3(.15,.32,.22),"#347ea8" if market else "#467da6","matte",Vector3(.08,-.1,.09))
		_part("box",Vector3(-.02,-.05,.152),Vector3(.11,.11,.014),"#edf2f2","matte",Vector3(.08,-.1,.09))
		_part("cylinder",Vector3(.19,-.15,.08),Vector3(.13,.28,.13),"#cf7583" if market else "#d9a53a","paint",Vector3(.16,0,-.12))
		_part("cylinder",Vector3(.35,-.17,-.04),Vector3(.13,.24,.13),"#4a8265" if market else "#5b9468","paint",Vector3(-.1,0,.18))
	elif variant == 1:
		_part("box",Vector3(.04,0,-.34),Vector3(.88,.92,.08),back,"paint")
		_part("box",Vector3(-.43,0,-.18),Vector3(.11,.96,.38),frame,"paint")
		_part("box",Vector3(-.43,-.44,.06),Vector3(.12,.09,.78),trim,"paint")
		for r in 4:
			_part("box",Vector3(-.43,-.30+r*.20,.02),Vector3(.03,.09,.02),hole,"matte")
			for c in 4:
				_part("box",Vector3(-.22+c*.19,-.28+r*.19,-.292),Vector3(.032,.032,.014),hole,"matte")
		for s in [-1.,1.]:
			var y = -.18 if s < 0 else .24
			var roll = .06 if s < 0 else -.09
			_part("box",Vector3(.02,y,.02),Vector3(.84,.08,.66),tray,tray_fam,Vector3(0,0,roll))
			_part("box",Vector3(.02,y-.01,.36),Vector3(.84,.12,.07),trim,"paint",Vector3(0,0,roll))
			_part("box",Vector3(-.16,y-.01,.40),Vector3(.15,.05,.012),tag,"matte",Vector3(0,0,roll))
			_part("box",Vector3(.20,y-.01,.40),Vector3(.15,.05,.012),tag,"matte",Vector3(0,0,roll))
	else:
		_part("box",Vector3(0,.34,0),Vector3(.96,.22,.76),frame,"paint")
		_part("box",Vector3(0,.36,.39),Vector3(.76,.15,.04),header,"paint")
		_part("box",Vector3(0,.22,.39),Vector3(.96,.07,.06),trim,"paint")
		_part("box",Vector3(-.44,-.08,0),Vector3(.10,.78,.74),frame,"paint")
		_part("box",Vector3(.06,-.08,-.32),Vector3(.82,.64,.07),back,"paint")
		for r in 3:
			for c in 3:
				_part("box",Vector3(-.16+c*.21,-.24+r*.18,-.278),Vector3(.032,.032,.014),hole,"matte")
		_part("box",Vector3(.04,-.36,-.02),Vector3(.86,.08,.68),tray,tray_fam,Vector3(0,0,.05))
		_part("box",Vector3(.04,-.37,.33),Vector3(.86,.11,.06),trim,"paint",Vector3(0,0,.05))
		_part("box",Vector3(-.14,-.16,.06),Vector3(.17,.30,.22),"#e0892b" if market else "#c44536","matte",Vector3(.14,0,.22))
		_part("cylinder",Vector3(.12,-.14,.04),Vector3(.14,.32,.14),"#4895b8" if market else "#467da6","paint",Vector3(-.18,.05,-.24))
		_part("box",Vector3(.32,-.18,.08),Vector3(.15,.26,.20),"#e6b332" if market else "#e8dfc8","matte",Vector3(.06,-.12,.15))

# 折叠摊架、断面和撕裂篷布仍以原物理片的单位包围盒制作。
func _stall_piece(kind: String, variant: int) -> void:
	var tint = {"night_stall":"#cd3931","produce_stall":"#257252","fish_stand":"#236095",
		"alley_clutter":"#52789c","cargo_bay":"#c6955b","cbd_corner":"#187269","plaza_node":"#e8612b"}.get(kind,"#416c60")
	var frame = "#34474b"
	if variant == 0 and kind != "cargo_bay":
		var cloth = _batch("matte")
		for j in 5:
			var x = j*.19-.475
			var a = .366-.13*(j%2)
			var b = .366-.13*((j+1)%2)
			var c = "#efd9a2" if j%2 else tint
			var face = [Vector3(x,-.37,-.35),Vector3(x+.19,-.37,-.35),Vector3(x+.19,b,.36),Vector3(x,a,.36)]
			_panel_face(cloth,face,c)
			face.reverse()
			_panel_face(cloth,face,c)
		_part("cylinder",Vector3(0,-.37,-.35),Vector3(.086,.991,.086),frame,"metal",Vector3(0,0,PI/2))
		_part("box",Vector3(-.424,.01,-.361),Vector3(.079,.836,.077),frame,"metal",Vector3(.22,0,.09))
	elif kind == "cargo_bay" or variant == 1 and kind in ["produce_stall","fish_stand","cbd_corner"]:
		_torn_panel("wood","#9b603a","#e4b37d")
		for side in [-1.,1.]:
			_part("box",Vector3(.396*side,-.063,-.38),Vector3(.097,.739,.113),"#73462c","wood")
		for j in 3:
			_part("box",Vector3(0,-.269+j*.218,-.304),Vector3(.932,.179,.063),tint if j==1 else "#ae733e","wood")
		_part("box",Vector3(-.181,-.047,-.267),Vector3(.247,.112,.018),"#efdaaa","matte")
	else:
		_torn_panel("paint",tint,"#dee0ca")
		for side in [-1.,1.]:
			_part("box",Vector3(-.373,-.07,.37*side),Vector3(.086,.706,.091),frame,"metal",Vector3(.03,0,-.19))
		_part("box",Vector3(-.319,.214,0),Vector3(.071,.069,.84),frame,"metal")
		if kind=="alley_clutter":
			for j in 6:
				_part("box",Vector3(-.31,-.286+j*.083,0),Vector3(.064,.042,.72),"#98a5a6","metal")

func _joint_rod(a: Vector3,b: Vector3,w: float,color: String) -> void:
	var d=b-a
	_part("tube",(a+b)*.5,Vector3(w,d.length()+w*.31,w),color,"paint",Quaternion(Vector3.UP,d.normalized()).get_euler())

# The event counter and its prop share a collider. Keep the chapter's object
# type for interaction and scoring, but select the visible piece by exhibit.
func _exhibit_piece(key: String, variant: int) -> void:
	var brass="#da9c37"
	var iron="#334351"
	var paper="#f2e2bb"
	var rim="#a6b4b6"
	match key:
		"woodBase","velvet":
			if key=="velvet":
				_part("sphere",Vector3.ZERO,Vector3(.92,.42,.878),"#ac2535","matte")
				_part("sphere",Vector3(0,-.015,0),Vector3(.946,.066,.903),brass,"metal")
			else:
				_part("box",Vector3(0,.012,0),Vector3(.93,.223,.937),"#7a452d","wood")
				_part("box",Vector3(-.294,-.191,0),Vector3(.163,.281,.82),"#492619","wood")
				_part("box",Vector3(0,.057,.461),Vector3(.93,.044,.028),brass,"metal")
		"seal":
			# The stamped seal stays fixed across the torn drawer face.
			_part("box",Vector3(0,0,-.04),Vector3(.85,.76,.59),iron,"metal")
			_part("box",Vector3(0,0,.27),Vector3(.91,.82,.082),"#80939c","metal")
			_part("box",Vector3(0,.15,.32),Vector3(.391,.121,.024),paper,"matte")
			_part("box",Vector3(0,-.17,.365),Vector3(.372,.051,.09),iron,"metal")
			_part("box",Vector3(0,-.011,.334),Vector3(.814,.167,.022),"#b62b42","matte",Vector3(0,0,.11))
			_part("cylinder",Vector3(0,0,.356),Vector3(.28,.043,.28),"#991c38","paint",Vector3(PI*.5,0,0))
			_part("cylinder",Vector3(0,0,.38),Vector3(.124,.03,.124),brass,"metal",Vector3(PI*.5,0,0))
		"skull":
			_part("sphere",Vector3(-.191,.053,0),Vector3(.542,.663,.649),paper,"matte")
			_part("sphere",Vector3(.185,.019,0),Vector3(.584,.344,.464),paper,"matte")
			for s in [-1.,1.]:
				_part("sphere",Vector3(-.159,.113,s*.295),Vector3(.224,.26,.056),"#4a392b","matte")
				_part("tube",Vector3(.057,-.231,s*.167),Vector3(.087,.724,.087),paper,"matte",Vector3(0,0,1.315))
				for j in 4:
					_part("tube",Vector3(.128+j*.076,-.132,s*.143),Vector3(.031,.148,.033),"#fceabc","matte")
		"valves":
			for j in 3:
				var x=(j-1)*.216
				_part("cylinder",Vector3(x,0,0),Vector3(.119,.658,.119),brass,"metal")
				_part("cylinder",Vector3(x,.381,0),Vector3(.152,.074,.152),paper,"matte")
			for h in [-.131,.131]:
				_part("tube",Vector3(0,h,0),Vector3(.09,.743,.09),"#9b6538","metal",Vector3(0,0,PI*.5))
		"stamp":
			_part("cylinder",Vector3(0,-.178,0),Vector3(.72,.22,.72),brass,"metal")
			_part("cylinder",Vector3(0,-.289,0),Vector3(.63,.06,.63),"#b83a32","paint")
			_part("cylinder",Vector3(0,.05,0),Vector3(.246,.29,.246),"#825022","metal")
			_part("sphere",Vector3(0,.254,0),Vector3(.542,.323,.542),brass,"metal")
		"dish":
			_part("cylinder",Vector3(0,-.101,0),Vector3(.704,.176,.704),paper,"matte")
			_part("cylinder",Vector3(0,-.021,0),Vector3(.812,.112,.812),"#fff0d0","paint")
			_part("cylinder",Vector3(0,.039,0),Vector3(.627,.048,.627),"#b64d25","paint")
			for j in 6:
				_part("bud",Vector3(.141*cos(j),.09,.18*sin(j)),Vector3(.14,.127,.135),"#739531" if j%2 else "#e7b456","matte")
		"lens":
			_part("cylinder",Vector3.ZERO,Vector3(.658,.648,.658),iron,"metal")
			_part("cylinder",Vector3(0,.314,0),Vector3(.694,.079,.694),brass,"metal")
			_part("sphere",Vector3(0,.322,0),Vector3(.59,.21,.59),"#476578","paint")
		"crabL","crabC","crabR":
			var shell={"crabL":"#d44621","crabC":"#d83620","crabR":"#df4e25"}[key]
			_part("sphere",Vector3(0,-.072,0),Vector3(.53,.311,.611),shell,"paint")
			for s in [-1.,1.]:
				for i in 4:
					var z=.115-i*.119
					var knee=Vector3(s*(.369-.031*absf(i-1.5)),-.021,z*1.22)
					_joint_rod(Vector3(.112*s,-.092,z*.76),knee,.062,"#ed6b34")
					_part("bud",knee,Vector3.ONE*.09,"#f78a49","paint")
					_joint_rod(knee,Vector3(.481*s,-.403,z*1.71),.047,"#d14621")
				var claw=Vector3(.314*s,.167,.316)
				_joint_rod(Vector3(.154*s,-.109,.124),Vector3(s*.359,-.051,.212),.088,"#ef6a2b")
				_joint_rod(Vector3(s*.359,-.051,.212),claw,.076,"#c43421")
				_part("sphere",claw,Vector3(.206,.246,.199),"#ec5d22","paint")
				for j in [-1.,1.]:
					_joint_rod(claw+Vector3(j*.061,0,0),claw+Vector3(j*.034,.195,.095),.056,"#ff995c")
				_joint_rod(Vector3(.091*s,-.018,.146),Vector3(.091*s,.082,.236),.042,shell)
				_part("bud",Vector3(.091*s,.082,.236),Vector3(.077,.106,.09),iron,"matte")
		"museum":
			_part("cylinder",Vector3.ZERO,Vector3(.24,.786,.24),paper,"matte",Vector3(0,0,PI*.5))
			for s in [-1.,1.]:
				_part("sphere",Vector3(s*.34,.064,0),Vector3(.283,.478,.446),paper,"matte")
				_part("sphere",Vector3(s*.355,-.085,.124),Vector3(.231,.36,.403),"#d6bd90","matte")
			if variant:
				_part("cylinder",Vector3(0,.164,0),Vector3(.155,.546,.155),paper,"matte",Vector3(-.38,0,0))
		"concert":
			# 台阶口沿和内壁，铜管和胶片盘分别建模。
			var diameter=.382 if variant else .478
			for i in 6:
				var radius=.212+diameter*pow(i/5.,2.)
				_part("cylinder",Vector3(-.36+i*.134,0,0),Vector3(radius,.145,radius),brass,"metal",Vector3(0,0,PI*.5))
			_part("cylinder",Vector3(.391,0,0),Vector3(diameter+.124,.019,diameter+.124),"#58371e","matte",Vector3(0,0,PI*.5))
			_part("cylinder",Vector3(.406,0,0),Vector3(.267,.017,.267),"#281e17","matte",Vector3(0,0,PI*.5))
		"projector":
			var size=.824 if variant else .938
			_part("cylinder",Vector3.ZERO,Vector3(size*.77,.387,size*.77),"#232e37","matte",Vector3(0,0,PI*.5))
			for s in [-1.,1.]:
				var at=Vector3(.206*s,0,0)
				_part("cylinder",at,Vector3(size,.037,size),rim,"metal",Vector3(0,0,PI*.5))
				_part("cylinder",at,Vector3(.178,.152,.178),iron,"metal",Vector3(0,0,PI*.5))
				for j in 6:
					var a=j*TAU/6
					var p=at+Vector3(s*.022,cos(a)*.262,sin(a)*.262)
					_part("cylinder",p,Vector3(.171,.009,.171),iron,"matte",Vector3(0,0,PI*.5))
		"valve":
			_part("cylinder",Vector3.ZERO,Vector3(.228,.651,.228),iron,"metal")
			_part("cylinder",Vector3(0,.167,0),Vector3(.312,.174,.312),rim,"metal")
			for i in 12:
				var a=i*TAU/12
				var p=Vector3(cos(a)*.398,.233,sin(a)*.398)
				_joint_rod(p,Vector3(cos(a+TAU/12)*.398,.233,sin(a+TAU/12)*.398),.084,"#b82131")
				if i%3==0:_joint_rod(Vector3(0,.233,0),p,.052,"#ce2634")
		"icebox":
			_part("box",Vector3.ZERO,Vector3(.81,.874,.876),"#7799ac","metal")
			for h in [-.324,.324]:
				_part("box",Vector3(0,h,0),Vector3(.842,.083,.911),iron,"metal")
			_part("box",Vector3(0,.112,.443),Vector3(.366,.207,.018),paper,"matte")
			for j in 5:
				_part("box",Vector3(j*.05-.11,.124,.461),Vector3(.023,.133,.025),iron,"matte")
		"cryo","starbank","fishGlass":
			var color="#31759a" if key=="fishGlass" else iron
			for side in [-1.,1.]:
				_part("box",Vector3(side*.421,0,0),Vector3(.098,.911,.846),color,"metal")
			_part("box",Vector3(0,-.39,0),Vector3(.806,.081,.92),rim,"metal")
			if key=="fishGlass":
				_part("box",Vector3(.0,-.08,-.385),Vector3(.804,.711,.058),"#65bbced6","glass")
				_part("box",Vector3(-.179,-.129,.037),Vector3(.355,.439,.033),"#91dce5ad","glass",Vector3(.62,-.25,-.33))
			else:
				_part("box",Vector3(0,.05,-.12),Vector3(.84,.768,.498),color,"paint")
				for i in 6:
					_part("box",Vector3(0,-.179+i*.079,-.381),Vector3(.624,.047,.041),rim,"metal",Vector3(.33,0,0))
				_part("cylinder",Vector3(0,.05,.142),Vector3(.608,.101,.608),rim,"metal",Vector3(PI*.5,0,0))
				_part("cylinder",Vector3(0,.05,.218),Vector3(.503,.067,.503),paper,"matte",Vector3(PI*.5,0,0))
				_part("box",Vector3(.051,.139,.26),Vector3(.032,.28,.021),"#bf3427","paint",Vector3(0,0,-.59))
		"theatre":
			_part("cylinder",Vector3.ZERO,Vector3(.733,.132,.733),brass,"metal")
			for s in [-1.,1.]:
				_part("box",Vector3(s*.164,0,-.298),Vector3(.146,.058,.36),"#aa2131","matte",Vector3(0,-s*.33,0))
				_part("cylinder",Vector3(0,s*.072,0),Vector3(.569,.021,.569),"#f8ca5e","paint")
				_part("sphere",Vector3(0,s*.084,.046),Vector3(.257,.037,.227),brass,"metal")
				for j in [-1.,1.]:
					_part("sphere",Vector3(.124*j,s*.086,-.067),Vector3(.119,.035,.101),brass,"metal")
		"gate":
			_part("box",Vector3(0,-.309,0),Vector3(.884,.21,.822),brass,"metal")
			_part("box",Vector3(0,-.416,0),Vector3(.805,.025,.772),"#8e2320","paint")
			_part("box",Vector3(0,-.159,0),Vector3(.698,.118,.661),"#f3be55","metal")
			_part("cylinder",Vector3.ZERO,Vector3(.279,.287,.279),brass,"metal")
			_part("sphere",Vector3(0,.194,0),Vector3(.558,.463,.538),"#ebad33","metal")
		"art":
			_part("box",Vector3.ZERO,Vector3(.843,.065,.88),paper,"matte")
			for s in [-1.,1.]:
				_part("box",Vector3(.437*s,.014,0),Vector3(.089,.147,.921),brass,"metal")
				_part("box",Vector3(0,.014,.429*s),Vector3(.807,.147,.075),"#bf883c","wood")
				_part("box",Vector3(.372*s,.043,0),Vector3(.044,.045,.817),iron,"paint")
		"hotpot":
			var color=rim
			_part("cylinder",Vector3(0,-.104,0),Vector3(.888,.442,.886),color,"metal")
			_part("cylinder",Vector3(0,.122,0),Vector3(.794,.026,.794),"#a62c1b","paint")
			_part("box",Vector3(0,.136,0),Vector3(.044,.053,.816),color,"metal")
			_part("cylinder",Vector3(0,-.342,0),Vector3(.605,.064,.605),iron,"metal")
			for j in 5:
				_part("sphere",Vector3(.177*cos(j*1.84),.148,(j-2)*.111),Vector3(.13,.061,.115),paper if j%2 else "#779d43","matte")
			for s in [-1.,1.]:
				_part("box",Vector3(.446*s,.0,0),Vector3(.101,.078,.33),color,"metal")
		_:
			_part("box",Vector3(0,-.231,0),Vector3(.94,.259,.92),iron if key=="archive" else "#794831","paint")
			for j in 4:
				_part("box",Vector3(0,-.04+.044*j,0),Vector3(.726,.041,.816),paper if j%2 else "#cbb487","matte",Vector3(0,.08*j-.093,0))
			_part("box",Vector3(0,.121,0),Vector3(.722,.021,.168),"#b92935","paint")
			_part("cylinder",Vector3(0,.166,0),Vector3(.24,.077,.24),brass,"metal")

# Fixed recipes, scaled once by the corresponding Jolt fragment. Paint is a
# shared furniture swatch, not a separate StandardMaterial per broken item.
func _room_piece(style: String, variant: int, paint: String) -> void:
	var ink = "#253439"
	var steel = "#93aaab"
	var body = "#587477" if paint.is_empty() else paint
	match style:
		"meeting":
			_torn_panel("wood",body,"#e0b271")
			_part("box",Vector3(-.052,.098,0),Vector3(.843,.232,.912),body,"wood")
			_part("box",Vector3(-.26,-.202,0),Vector3(.167,.52,.91),"#64442e","wood")
			_part("box",Vector3(-.26,-.427,0),Vector3(.241,.073,.962),ink,"metal")
			_part("box",Vector3(.004,.194,.461),Vector3(.722,.026,.016),"#e0b271","wood")
			if variant:
				_part("box",Vector3(-.173,.263,-.13),Vector3(.412,.119,.351),"#3c595c","matte",Vector3(0,-.087,0))
				_part("box",Vector3(-.173,.328,-.13),Vector3(.362,.025,.298),"#f2e2c3","matte",Vector3(0,-.087,0))
			else:
				_part("box",Vector3(.022,.256,.15),Vector3(.552,.091,.103),ink,"metal")
				_part("box",Vector3(.015,.308,.158),Vector3(.472,.028,.071),steel,"metal")
		"luggage":
			# Broken shell, wheel bogie and extending handle are different shapes.
			if variant==1:
				_torn_panel("paint",body,steel)
				for s in [-1.,1.]:
					_part("box",Vector3(s*.244,-.08,0),Vector3(.081,.678,.086),steel,"metal")
					_part("box",Vector3(s*.244,-.196,0),Vector3(.106,.39,.112),ink,"matte")
				_part("box",Vector3(0,.282,0),Vector3(.576,.098,.142),ink,"matte",Vector3(0,-.02,.022))
				_part("box",Vector3(.184,.134,.064),Vector3(.244,.263,.043),"#f6d596","matte",Vector3(0,0,.44))
				_part("box",Vector3(.206,.141,.096),Vector3(.174,.049,.023),"#64382a","matte",Vector3(0,0,.44))
				return
			if variant==2:
				_part("box",Vector3(-.076,.058,-.127),Vector3(.784,.293,.538),body,"paint",Vector3(.052,0,-.074))
				_part("box",Vector3(-.223,-.059,-.105),Vector3(.113,.483,.433),ink,"matte")
				_part("cylinder",Vector3(-.236,-.241,-.03),Vector3(.407,.287,.407),ink,"matte",Vector3(0,0,PI/2))
				_part("cylinder",Vector3(-.236,-.241,-.03),Vector3(.206,.307,.206),steel,"metal",Vector3(0,0,PI/2))
				return
			_torn_panel("paint",body,steel)
			_part("box",Vector3(-.056,-.259,0),Vector3(.756,.27,.876),body,"paint")
			for s in [-1.,1.]:
				_part("box",Vector3(s*.276,-.221,0),Vector3(.055,.395,.942),ink,"matte")
				_part("box",Vector3(s*.276,-.007,.16),Vector3(.092,.037,.121),"#c7a457","metal")

			for i in 4:
				_part("box",Vector3(i*.112-.169,-.279,.444),Vector3(.029,.213,.024),body,"paint")
			_part("box",Vector3(.04,-.113,-.012),Vector3(.284,.095,.114),"#392928","matte")
		"appliance","screen","aquarium":
			var glass = style!="appliance"
			var hull = ("#1c5661" if style=="aquarium" else ink) if glass else body
			if variant==1:
				_torn_panel("paint",hull,steel)
				_part("box",Vector3(-.455,-.045,.031),Vector3(.076,.776,.878),hull,"paint")
				_part("box",Vector3(-.411,.342,-.042),Vector3(.118,.053,.697),steel,"metal")
				for j in 4:
					_part("box",Vector3(-.065,j*.088-.245,-.304),Vector3(.743,.049,.064),steel,"metal",Vector3(0,.06*j,.06*j))
				return
			if variant==2:
				_part("box",Vector3(.019,-.276,.001),Vector3(.866,.194,.814),ink,"matte")
				_part("box",Vector3(.046,-.171,.029),Vector3(.793,.046,.685),"#3d6761","matte")
				for i in 3:
					_part("cylinder",Vector3(.118*i,-.072,.153),Vector3(.074,.202,.082),"#c4883a","metal")
					_part("box",Vector3(-.251+i*.19,-.091,-.131),Vector3(.146,.137,.117),ink,"matte")
				_part("box",Vector3(-.23,-.02,.045),Vector3(.073,.046,.271),steel,"metal")
				_part("box",Vector3(-.256,.01,.224),Vector3(.293,.142,.118),hull,"paint",Vector3(0,-.12,.09))
				return
			_part("box",Vector3(-.059,-.031,-.192),Vector3(.866,.86,.491),hull,"paint")
			_part("box",Vector3(-.069,.012,.096),Vector3(.749,.757,.108),ink,"matte")
			if glass:
				_part("box",Vector3(-.086,.041,.174),Vector3(.673,.703,.051),"#729f9e","glass",Vector3(.052,.048,.015))
				_part("box",Vector3(-.191,.007,.221),Vector3(.029,.553,.017),"#bdd9c6","matte",Vector3(0,0,.581))
			else:
				_part("box",Vector3(-.067,.023,.182),Vector3(.725,.694,.097),body,"paint")
				for i in 4:
					_part("box",Vector3(-.074,i*.092-.136,.239),Vector3(.518,.026,.038),ink,"metal")
			for s in [-1.,1.]:
				_part("box",Vector3(s*.421,0,.071),Vector3(.071,.828,.544),steel,"metal")
			if variant:
				_part("box",Vector3(0,.303,.302),Vector3(.55,.052,.104),"#dfab58","metal")
			else:
				_part("box",Vector3(-.082,-.359,.187),Vector3(.762,.078,.485),hull,"paint")
		"upholstery":
			_part("box",Vector3(0,-.074,-.12),Vector3(.823,.686,.679),body,"matte")
			for s in [-1.,1.]:
				_part("box",Vector3(s*.371,-.063,-.023),Vector3(.073,.818,.794),body,"matte")
				_part("box",Vector3(s*.364,.011,.379),Vector3(.023,.643,.024),"#ddc8aa","matte")
			if variant:
				_part("box",Vector3(.021,.304,-.096),Vector3(.728,.152,.528),"#e8dec3","matte",Vector3(.074,0,.13))
			else:
				_part("box",Vector3(0,-.438,-.029),Vector3(.97,.107,.777),"#624334","wood")

# 共用原车解体后的七个刚体。局部 Y 是断件厚度，车轮按车轴旋转，其余沿各自杆件方向。
func _cycle_link(a: Vector2,b: Vector2,diameter: float,thickness: float,tint: String,family: String="metal") -> void:
	var mid = (a+b)*.5
	_part("tube",Vector3(mid.x,0,mid.y),Vector3(diameter,a.distance_to(b)+.006,thickness),tint,family,
		Vector3(PI*.5,PI*.5-(b-a).angle(),0))

func cycle_fragment(section: String,paint: String) -> ArrayMesh:
	var grip = "#222e36"
	var steel = "#a9babf"
	match section:
		"spoked":
			_lathe(Vector3.ONE,[[-.15,.418,"#343944"],[-.194,.456,"#353842"],[-.115,.49,"#242935"],
				[0.,.5,"#181d24"],[.115,.49,"#242935"],[.194,.456,"#323844"],[.15,.418,"#343944"]],"matte",28)
			_lathe(Vector3.ONE,[[-.145,.399,steel],[-.16,.425,"#edf5fa"],[.16,.425,steel],[.145,.399,steel],[-.145,.399,"#50697c"]],"metal",28)
			_part("cylinder",Vector3.ZERO,Vector3(.118,.74,.118),"#627684","metal")
			_part("tube",Vector3.ZERO,Vector3(.042,1.,.042),steel,"metal")
			for i in 16:
				var angle = TAU*i/16.
				_cycle_link(Vector2.from_angle(angle+(.5 if i%2 else -.5))*.048,Vector2.from_angle(angle)*.408,.011,.042,steel)
				if i%8==0:
					var dir = Vector2.from_angle(angle)
					_cycle_link(dir*.26,dir*.348,.039,.107,"#ffa430","paint")
		"frame":
			var a = Vector2(-.452,-.313)
			var b = Vector2(.245,-.313)
			var c = Vector2(.431,.32)
			var d = Vector2(-.195,.353)
			for edge in [[a,b],[b,c],[c,d],[d,a],[b,d]]:
				_cycle_link(edge[0],edge[1],.074,.63,paint,"paint")
			_cycle_link(Vector2(-.215,.446),Vector2(-.178,.256),.082,.77,steel)
			_part("cylinder",Vector3(b.x,0,b.y),Vector3(.166,.98,.203),grip,"metal")
			_part("cylinder",Vector3(b.x,0,b.y),Vector3(.091,1.,.113),steel,"metal")
		"bar":
			_cycle_link(Vector2(-.28,-.059),Vector2(.28,-.059),.466,.48,steel)
			_cycle_link(Vector2(0,.469),Vector2(0,-.404),.081,.968,grip)
			for s in [-1.,1.]:
				_cycle_link(Vector2(.263*s,-.059),Vector2(.485*s,.056),.815,.993,grip,"matte")
				_cycle_link(Vector2(.261*s,-.025),Vector2(.399*s,.387),.166,.24,steel)
				_cycle_link(Vector2(.227*s,-.059),Vector2(.27*s,-.059),.689,.842,paint,"paint")
		"fork":
			_cycle_link(Vector2(-.49,0),Vector2(-.073,0),.385,.518,steel)
			_cycle_link(Vector2(-.07,-.441),Vector2(-.07,.441),.096,.98,grip)
			for s in [-1.,1.]:
				_cycle_link(Vector2(-.073,.321*s),Vector2(.474,.319*s),.277,.593,paint,"paint")
				_part("tube",Vector3(.456,0,.319*s),Vector3(.083,.819,.33),steel,"metal")
		"saddle":
			_part("sphere",Vector3(-.192,.045,0),Vector3(.61,.902,.932),grip,"matte")
			_part("sphere",Vector3(.134,.118,0),Vector3(.73,.686,.442),"#34414b","matte")
			_part("tube",Vector3(-.066,-.274,0),Vector3(.141,.45,.132),steel,"metal")
			_part("box",Vector3(-.429,-.18,0),Vector3(.072,.25,.503),"#db4831","paint")
		"pedal":
			_cycle_link(Vector2(-.404,-.096),Vector2(.404,.096),.115,.87,steel)
			for s in [-1.,1.]:
				for dx in [-.088,.088]:
					_part("box",Vector3(s*.353+dx,0,s*.173),Vector3(.059,.996,.47),grip,"matte")
				for dz in [-.203,.203]:
					_part("box",Vector3(s*.353,0,s*.17+dz),Vector3(.213,.857,.054),"#f0b03c","paint")
		"chain":
			for s in [-1.,1.]:
				var r = .222 if s>0 else .119
				var p = Vector2(.262*s,0)
				for j in 14:
					var a = TAU*j/14.
					_cycle_link(p+Vector2.from_angle(a)*r,p+Vector2.from_angle(a+TAU/14.)*r,.046,.842,grip)
					if j%2==0:_cycle_link(p,p+Vector2.from_angle(a)*r,.032,.544,steel)
				_part("tube",Vector3(p.x,0,0),Vector3(.118,.989,.119),steel,"metal")
				_cycle_link(Vector2(-.265,.119*s),Vector2(.263,.22*s),.044,.941,grip)
	return _bake()

# 随原静态表面一起抽出的部件。沿用材质、原点和形状，不另建碰撞体。
func _garden_piece(style: String,variant: int,paint: String) -> void:
	if style=="cycleTrim":
		var trim = paint if not paint.is_empty() else "#427788"
		var alloy = "#607483"
		if variant==0:
			# 车篮，网丝跨接上下框。
			for i in 6:
				var t = i*.188-.47
				for s in [-1.,1.]:
					_part("tube",Vector3(t,0,s*.444),Vector3(.031,.98,.036),alloy,"metal")
					_part("tube",Vector3(s*.476,0,t),Vector3(.03,.98,.032),alloy,"metal")
			for i in 3:
				for s in [-1.,1.]:
					_part("box",Vector3(0,i*.458-.46,s*.449),Vector3(.978,.059,.045),alloy,"metal")
					_part("box",Vector3(s*.474,i*.458-.46,0),Vector3(.052,.059,.934),alloy,"metal")
			_part("box",Vector3(0,-.426,0),Vector3(.928,.047,.871),trim,"paint")
		elif variant==1:
			for s in [-1.,1.]:
				_cycle_link(Vector2(-.45,s*.31),Vector2(.45,s*.36),.071,.367,alloy)
			for i in 5:
				_cycle_link(Vector2(i*.204-.41,-.364),Vector2(i*.204-.41,.364),.049,.369,trim,"paint")
			_part("box",Vector3(-.437,0,0),Vector3(.107,.955,.792),alloy,"metal")
			_part("box",Vector3(-.477,.13,0),Vector3(.043,.57,.571),"#ff4734","paint")
		else:
			for j in 6:
				var t = j/5.-.5
				_part("box",Vector3(t*.814,.329-2.59*t*t,0),Vector3(.192,.137,.872),trim,"paint",Vector3(0,0,-t*1.54))
			_part("tube",Vector3(0,0,0),Vector3(.085,.87,.053),alloy,"metal")
		return
	if style=="planterWall":
		_torn_panel("wood","#70482c","#d4ad7c")
		for s in [-1.,1.]:
			_part("box",Vector3(-.078,-.306,s*.414),Vector3(.803,.153,.105),"#a97750","wood")
		_part("box",Vector3(-.423,-.228,0),Vector3(.095,.31,.916),"#45555a","metal")
		_part("bud",Vector3(-.081,-.209,0),Vector3(.776,.314,.812),"#5e4534","matte")
		for j in 3:
			var x = -.227+.205*j
			_part("tube",Vector3(x,.121,0),Vector3(.017,.476,.034),"#395739","matte")
			_part("bud",Vector3(x+.042,.151,.044),Vector3(.11,.317,.124),"#74a044","matte",Vector3(0,0,-.435))
			_part("bud",Vector3(x,.373,0),Vector3(.183,.202,.215),["#fe889a","#ffbf44","#e1c2e4"][(j+variant)%3],"matte")
		return
	_part("tube",Vector3(-.035,-.102,.018),Vector3(.118,.802,.141),"#684733","wood",Vector3(.16,0,-.165))
	for j in 5:
		var a = j*2.4+variant*1.32
		var branch=Vector3(.168*cos(a),-.177+.129*j,.153*sin(a))
		_part("tube",branch,Vector3(.048,.521,.048),"#74563a","wood",Vector3(.91*cos(a),0,-.94*sin(a)))
		for k in 4:
			var az = a+k*1.694
			var p=branch+Vector3(.181*cos(az),.086*sin(az),.164*sin(az))
			_part("bud",p,Vector3(.287,.169,.244),["#426a40","#5c8148","#385d3d","#73914f"][(k+variant)%4],"matte",Vector3(a,az,-.145*j))

# 开放书架的残件沿用整柜的书脊、木口和侧板。以原有刚体为单位，
# 切下的层板、局部书列和铜护角仅构成一件可复用的显示网格。
func _reading_piece(variant: int, paint: String) -> void:
	var rotate = variant >= 3
	var layout = variant % 3
	var timber = paint if not paint.is_empty() else "#865337"
	var gold = "#d6a359"
	var swatches = ["#344c59","#8f3c32","#24615b","#b98a46","#703c50","#264651","#b55d39"]
	_torn_panel("wood",timber,"#c58c58")
	# 背板断面随左右木料错落，避免整片平板挡住散落的书。
	for i in 4:
		var x = -.386+i*.19
		var h = [.83,.52,.392,.241][i] if layout!=1 else [.316,.542,.683,.213][i]
		_part("box",Vector3(x,-.405+h*.5,-.451),Vector3(.187,h,.077),timber,"wood")
		_part("box",Vector3(x,h-.398,-.452),Vector3(.186,.022,.084),"#be8451","wood")
	_part("box",Vector3(-.098,-.403,.455),Vector3(.754,.083,.075),"#b87949","wood")
	_part("box",Vector3(-.406,-.396,.498),Vector3(.097,.064,.012),gold,"paint")
	if layout==1:
		# 半截竖板、松动的书架销及斜靠的叠书。
		_part("box",Vector3(-.445,.044,-.01),Vector3(.067,.852,.869),timber,"wood")
		_part("box",Vector3(-.435,.339,.431),Vector3(.077,.194,.029),gold,"paint")
		for j in 3:
			var col = swatches[j+3]
			var z = -.031+j*.058
			var w = .551-j*.062
			var y = -.292+j*.129
			_part("box",Vector3(-.111,y,z),Vector3(w-.039,.085,.553),"#eed6ae","matte")
			for s in [-1,1]:
				_part("box",Vector3(-.111,y+s*.052,z),Vector3(w,.022,.612),col,"matte")
			_part("box",Vector3(-.111,y,z+.295),Vector3(w,.111,.031),col,"matte")
			_part("box",Vector3(-.111,y,z+.314),Vector3(w*.48,.016,.009),gold,"matte")
	else:
		for j in (6 if layout==2 else 4):
			var x = -.393+j*.114
			var h = [.698,.539,.663,.488,.45,.397][j]
			var z = -.078+(j%3)*.053
			var spine = swatches[(j+layout)%swatches.size()]
			_part("box",Vector3(x,-.37+h*.5,z),Vector3(.082,h-.019,.497),"#e4cd9f","matte")
			for s in [-1,1]:
				_part("box",Vector3(x+s*.044,-.37+h*.5,z),Vector3(.014,h,.541),spine,"matte")
			_part("box",Vector3(x,-.37+h*.5,z+.266),Vector3(.098,h,.033),spine,"matte")
			for f in [.126,.682,.795]:
				_part("box",Vector3(x,-.37+h*f,z+.285),Vector3(.071,.017,.008),gold,"matte")
		if layout==0:
			_part("box",Vector3(.082,-.161,.027),Vector3(.031,.433,.424),"#4c646a","paint",Vector3(0,0,-.173))
	# 宽度和进深在提交时由原刚体缩放。侧摆的窄柜切换木纹和书脊方向。
	if rotate:
		for b in batches.values():
			for i in b.points.size():
				var p: Vector3 = b.points[i]
				var n: Vector3 = b.normals[i]
				b.points[i] = Vector3(p.z,p.y,-p.x)
				b.normals[i] = Vector3(n.z,n.y,-n.x)

func _wood_chip(variant: int, scorched: bool) -> void:
	# 一端劈裂的木条，厚度随断面减薄。轮廓留在原有碎片碰撞盒内。
	var wood = _batch("wood")
	var edge = [.19,.48,.24,.47,.22,.41,.13] if variant else [.39,.12,.34,.48,.21,.49,.18]
	var prev = []
	for i in edge.size():
		var u = float(i)/(edge.size()-1)
		var z = u-.5
		var left = -.47+.066*(i%3)
		var right = edge[i]
		var ring = [Vector3(left,-.49,z),Vector3(right,-.34,z),
			Vector3(right,.17+u*.18,z),Vector3(left,.48,z)]
		if i==0:
			_panel_face(wood,[ring[3],ring[2],ring[1],ring[0]],"#795346" if scorched else "#c08d5d")
		else:
			for j in 4:
				var k = (j+1)%4
				var tint = "#deb382" if j==1 else ("#885337" if (i+variant)%3==0 else "#a46944")
				if scorched:
					tint = "#a97656" if j==1 else ("#2f2526" if (i+variant)%3==0 else "#563e34")
				_panel_face(wood,[prev[j],prev[k],ring[k],ring[j]],tint)
		prev = ring
	_panel_face(wood,prev,"#342725" if scorched else "#70402d")

func storage_fragment(style: String, variant: int, paint: String = "") -> ArrayMesh:
	if style=="bookChip" or style=="ashChip":
		_wood_chip(variant,style=="ashChip")
		return _bake()
	if style=="bookcase":
		_reading_piece(variant,paint)
		return _bake()
	if style in ["brushwood","planterWall","cycleTrim"]:
		_garden_piece(style,variant,paint)
		return _bake()
	if style in ["meeting","luggage","appliance","screen","aquarium","upholstery"]:
		_room_piece(style,variant,paint)
		return _bake()
	if style.begins_with("door"):
		var timber = style=="doorWood"
		var finish = "wood" if timber else "paint"
		var cut = "#cf9762" if timber else "#b2bab9"
		_torn_panel(finish,paint,cut)
		if style=="doorRoll":
			for j in 3:
				var z = -.33+j*.33
				_part("box",Vector3(-.18,0,z),Vector3(.62,.72,.284),paint,finish)
				_part("box",Vector3(-.18,.385,z+.119),Vector3(.62,.11,.044),cut,"metal")
		else:
			_part("box",Vector3(-.21,-.08,0),Vector3(.56,.65,.956),paint,finish)
			for side in [-1.,1.]:
				_part("box",Vector3(-.16,.311,side*.389),Vector3(.68,.27,.176),paint,finish)
			if variant:
				_part("box",Vector3(-.417,.31,0),Vector3(.12,.27,.746),paint,finish)
			else:
				_part("box",Vector3(-.225,.284,0),Vector3(.141,.109,.308),"#b08a4e" if timber else cut,"metal")
				_part("box",Vector3(-.29,.404,.07),Vector3(.232,.133,.078),"#7d673f" if timber else "#5a6463","metal")
		return _bake()
	if style=="exhibit":
		_exhibit_piece(paint,variant)
		return _bake()
	if style=="coachwork":
		# 断开的车头和后桥共用原碎片的局部坐标、尺寸和刚体。
		var body = paint if not paint.is_empty() else "#56768a"
		var dark = "#212931"
		var steel = "#6c818a"
		var rear = variant == 1
		var lamp = "#bb3d2e" if rear else "#e4daba"
		_part("box",Vector3(0,-.15,.013),Vector3(.87,.173,.68),dark,"matte")
		_part("box",Vector3(.01,-.02,.36),Vector3(.86,.275,.124),body,"paint",Vector3(.09,0,.04))
		_part("box",Vector3(-.008,-.154,.439),Vector3(.956,.073,.071),steel,"metal",Vector3(.0,.04,-.076))
		_part("box",Vector3(0,.013,.433),Vector3(.476,.153,.038),dark,"matte")
		for rib in 4:
			_part("box",Vector3(0,-.045+rib*.037,.455),Vector3(.438,.011,.016),steel,"metal")
		for side in [-1.,1.]:
			var x = side*.405
			_part("cylinder",Vector3(x,-.259,-.032),Vector3(.472,.152,.472),"#171c22","matte",Vector3(0,.09,PI*.5))
			_part("cylinder",Vector3(side*.482,-.259,-.038),Vector3(.246,.019,.246),steel,"metal",Vector3(0,.09,PI*.5))
			_part("cylinder",Vector3(side*.493,-.259,-.039),Vector3(.131,.012,.131),dark,"metal",Vector3(0,.09,PI*.5))
			_part("box",Vector3(x,.049,.003),Vector3(.137,.143,.683),body,"paint",Vector3(.078,.023*side,.031))
			_part("box",Vector3(side*.335,.056,.43),Vector3(.143,.073,.042),lamp,"paint")
			_part("box",Vector3(side*.299,-.175,-.368),Vector3(.075,.121,.21),steel,"metal",Vector3(.27,side*.148,.08))
			_part("box",Vector3(side*.381,.25,-.251),Vector3(.052,.42,.055),body,"paint",Vector3(-.54,-.05,side*.166))
		_part("box",Vector3(.156,.262,-.261),Vector3(.347,.32,.022),"#4d727d","glass",Vector3(-.54,.04,.05))
		if rear:
			_part("box",Vector3(.0,.156,.07),Vector3(.734,.057,.539),body,"paint",Vector3(.19,.04,.088))
			_part("box",Vector3(0,.38,-.326),Vector3(.809,.053,.212),body,"paint",Vector3(-.16,0,-.091))
		else:
			_part("box",Vector3(.11,.122,.06),Vector3(.393,.144,.348),steel,"metal")
			_part("box",Vector3(-.174,.206,.064),Vector3(.334,.051,.596),body,"paint",Vector3(.285,.024,.4))
			for i in 4:
				_part("box",Vector3(.016+i*.068,.205,.06),Vector3(.026,.034,.272),dark,"matte")
		return _bake()
	if style=="canopy":
		_stall_piece(paint,variant)
		return _bake()
	if style=="cinema":
		# Preserve the original bounds of the support rail while dividing the
		# upholstered sections into seats, separated by a pair of armrests.
		var width = 1.0 / (1 + (variant >> 1))
		_part("box",Vector3(0,-.409,0),Vector3(.99,.092,.734),"#38293b","paint")
		for i in 1 + (variant >> 1):
			var x = (i + .5)*width - .5
			var torn = (i + variant)%2 == 0
			_part("box",Vector3(x,-.204,.034),Vector3(width*.83,.287,.82),"#b23a48","matte")
			_part("box",Vector3(x,-.209,.442),Vector3(width*.778,.035,.048),"#752935","matte")
			_part("box",Vector3(x-.436*width,-.085,0),Vector3(width*.11,.63,.61),"#3e343e","paint")
			_part("box",Vector3(x-.436*width,.23,.02),Vector3(width*.127,.085,.735),"#62444a","paint")
			if torn:
				_part("box",Vector3(x,-.05,-.151),Vector3(width*.67,.068,.238),"#edc791","matte",Vector3(-.1,0,.052))
				_part("box",Vector3(x,-.101,.052),Vector3(width*.648,.16,.33),"#922e3d","matte",Vector3(.29,.08,.014))
			else:
				_part("box",Vector3(x,.017,-.382),Vector3(width*.845,.924,.186),"#892a3b","matte",Vector3(-.05,0,.033))
				_part("box",Vector3(x,.32,-.254),Vector3(width*.758,.171,.163),"#ca4c52","matte")
		return _bake()
	if style=="drip":
		_part("cylinder",Vector3(-.073,0,0),Vector3(.074,.975,.074),"#92aaac","metal")
		_part("cylinder",Vector3(-.073,.04,0),Vector3(.105,.114,.105),"#336f76","paint")
		if variant:
			_part("cylinder",Vector3(-.046,-.411,0),Vector3(.864,.099,.876),"#4a6266","metal")
		else:
			_part("box",Vector3(0,.386,0),Vector3(.91,.079,.106),"#7f9498","metal")
			_part("box",Vector3(.258,.103,.005),Vector3(.29,.516,.217),"#b0dde0","paint")
			_part("box",Vector3(.256,.13,.119),Vector3(.218,.195,.02),"#eeedd8","matte")
			_part("cylinder",Vector3(.26,-.23,0),Vector3(.045,.154,.049),"#6cadb9","paint")
			# Hook, drip chamber and folded tube travel with the same bag.
			_part("cylinder",Vector3(.258,.375,0),Vector3(.021,.084,.021),"#708787","metal")
			var tube = [Vector2(.26,-.292),Vector2(.241,-.37),Vector2(.164,-.413),Vector2(.059,-.38),Vector2(-.059,-.179)]
			for j in range(1,tube.size()):
				var a: Vector2 = tube[j-1]
				var b: Vector2 = tube[j]
				_part("cylinder",Vector3((a.x+b.x)*.5,(a.y+b.y)*.5,0),Vector3(.025,a.distance_to(b)+.012,.025),"#93c4be","paint",Vector3(0,0,atan2(a.x-b.x,b.y-a.y)))
		return _bake()
	if style=="marketShelf" or style=="shelf":
		_shelf_panel(style=="marketShelf",variant)
		return _bake()
	if style=="kiosk":
		_kiosk_panel(variant,paint)
		return _bake()
	if style=="seat" or style=="scanner":
		_fixture_frame(style=="scanner",variant)
		return _bake()
	var steel = style=="steel" or style=="records"
	var family = "paint" if steel else "wood"
	var face = ("#657f91" if steel else "#a96c3c") if paint.is_empty() else paint
	var edge = "#abbac2" if steel else "#e0ab68"
	var inner = "#384f60" if steel else "#6b402c"
	_torn_panel(family,face,edge)
	# 断裂侧板始终贴着底板，折边与铰链跟随同一个物理碎片。
	_part("box",Vector3(-.469,-.021,0),Vector3(.062,.934,.99),inner,family)
	_part("box",Vector3(-.43,.448,0),Vector3(.134,.07,.99),edge,family)
	if variant==3:
		# A split upper door made of two stiles, cross rails and a recessed field.
		for s in [-1.,1.]:
			_part("box",Vector3(s*.321,-.018,-.424),Vector3(.091,.95,.101),face,family)
			_part("box",Vector3(0,s*.391,-.432),Vector3(.606,.133,.088),edge,family)
		_part("box",Vector3(0,0,-.457),Vector3(.561,.697,.039),inner,family)
		_part("box",Vector3(.281,-.055,-.325),Vector3(.035,.26,.121),"#ac844a","paint")
	elif variant==0:
		_part("box",Vector3(-.077,.012,.423),Vector3(.846,.955,.068),face,family)
		_part("box",Vector3(-.077,.415,.46),Vector3(.85,.075,.033),edge,family)
		_part("box",Vector3(-.08,.14,.481),Vector3(.271,.079,.037),"#263844",family)
		_part("box",Vector3(-.08,.183,.495),Vector3(.284,.04,.01),edge,family)
		_part("box",Vector3(-.18,-.209,-.464),Vector3(.55,.501,.048),inner,family)
		if steel:
			for j in 3:
				_part("box",Vector3(-.076,-.097-j*.085,.462),Vector3(.43,.032,.014),"#263744",family)
		else:
			for s in [-1,1]:
				_part("box",Vector3(-.078+.37*s,.007,.465),Vector3(.041,.84,.025),inner,family)
	elif variant==1:
		_part("box",Vector3(-.43,.018,-.43),Vector3(.14,.86,.09),face,family)
		for z in [-.31,.29]:
			_part("box",Vector3(-.425,-.13,z),Vector3(.032,.43,.16),edge,family)
			_part("box",Vector3(-.37,-.297,z),Vector3(.14,.053,.08),"#39434a",family)
		_part("box",Vector3(.01,-.315,.44),Vector3(.98,.127,.081),inner,family,Vector3(0,-.06,.081))
	else:
		_part("box",Vector3(-.14,.023,-.465),Vector3(.679,.916,.061),face,family)
		for j in 4:
			var x = -.35+j*.142
			var h = [.81,.68,.85,.73][j]
			var spine = ["#b34b39","#365965","#c49a52","#427b70"][j]
			_part("box",Vector3(x,h*.5-.372,-.023),Vector3(.13,h,.672),spine,family)
			_part("box",Vector3(x,h-.531,.321),Vector3(.087,.132,.017),"#f3dbac",family)
			_part("box",Vector3(x,h-.504,.332),Vector3(.061,.021,.006),inner,family)
	return _bake()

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
	return _bake()

func _bake() -> ArrayMesh:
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

