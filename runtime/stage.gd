extends Node3D

var camera = Camera3D.new()
var sunlight = DirectionalLight3D.new()
var sky_material = ShaderMaterial.new()
var env = Environment.new()
var points: Array[OmniLight3D] = []
var spots: Array[SpotLight3D] = []
var lens = ColorRect.new()
var ink_edges = MeshInstance3D.new()
var local_shock = MeshInstance3D.new()
var local_shock_mat = ShaderMaterial.new()
var last_quality = -1
var graphics: Dictionary = {}
var previous_scale = -1.0
var forward_plus = false
var metal_temporal = false
var min_temporal_scale = .5
var max_temporal_scale = 1.
var min_scale = .45
var max_scale = 1.
var has_ray_pipeline = false
var dlss_mode = -1
var rr_denoiser = -1

# Saved rtx values are independent of the fallback AA selection.
func rtx_limit() -> int:
	return 2 if rr_denoiser >= 0 else 1 if dlss_mode >= 0 else 0

func streamline_supports(api: Object, feature: String) -> bool:
	return ClassDB.class_has_integer_constant("Streamline",feature) and api.call(
		"get_capability",ClassDB.class_get_integer_constant("Streamline",feature))

func detect_rtx() -> void:
	if not Engine.has_singleton("Streamline"):
		return
	var api = Engine.get_singleton("Streamline")
	if not api.has_method("get_capability") or not streamline_supports(api,"STREAMLINE_CAPABILITY_DLSS"):
		return
	if not ClassDB.class_has_integer_constant("Viewport","SCALING_3D_MODE_DLSS"):
		return
	dlss_mode = ClassDB.class_get_integer_constant("Viewport","SCALING_3D_MODE_DLSS")
	if not has_ray_pipeline or RenderingServer.get_current_rendering_driver_name() != "vulkan":
		return
	if not streamline_supports(api,"STREAMLINE_CAPABILITY_DLSS_RR"):
		return
	if not ("pathtracing_enabled" in env and "pathtracing_denoiser" in env and "use_pathtracing" in get_viewport()):
		return
	if ClassDB.class_has_integer_constant("RenderingServer","PT_DENOISER_DLSS_RAY_RECONSTRUCTION"):
		rr_denoiser = ClassDB.class_get_integer_constant("RenderingServer","PT_DENOISER_DLSS_RAY_RECONSTRUCTION")


var running = 0.0
var still = false
var elapsed = 0.0
var reduced_motion = false
var effects: CanvasLayer
const Cascade = preload("res://runtime/cascade.gd")
const FRONT_SHADER = preload("res://shaders/front.gdshader")
var cascade
var news_screen
var portraits: Array = []
var sun_shadow_dir := Vector3.ZERO
var sun_anchor := Vector3(1e9, 0.0, 1e9)

func preferred_aa() -> int:
	return 1

func _ready() -> void:
	var device = RenderingServer.get_rendering_device()
	forward_plus = device != null and RenderingServer.get_current_rendering_method() == "forward_plus"
	if forward_plus:
		metal_temporal = device.has_feature(RenderingDevice.SUPPORTS_METALFX_TEMPORAL)
		if metal_temporal:
			min_temporal_scale = maxf(.5, device.limit_get(RenderingDevice.LIMIT_METALFX_TEMPORAL_SCALER_MIN_SCALE) / 1000000.)
			max_temporal_scale = minf(1., device.limit_get(RenderingDevice.LIMIT_METALFX_TEMPORAL_SCALER_MAX_SCALE) / 1000000.)
			metal_temporal = max_temporal_scale >= min_temporal_scale
		if ClassDB.class_has_integer_constant("RenderingDevice","SUPPORTS_RAYTRACING_PIPELINE"):
			has_ray_pipeline = device.has_feature(ClassDB.class_get_integer_constant("RenderingDevice","SUPPORTS_RAYTRACING_PIPELINE"))
		detect_rtx()
		print("[Tide] ",device.get_device_name()," MetalFX temporal=",metal_temporal," Vulkan RT pipeline=",has_ray_pipeline," DLSS=",dlss_mode>=0," PT+RR=",rr_denoiser>=0)
	var world_env = WorldEnvironment.new()
	world_env.environment = env
	add_child(world_env)
	env.background_mode = Environment.BG_SKY
	var sky = Sky.new()
	sky.process_mode = Sky.PROCESS_MODE_INCREMENTAL
	sky.radiance_size = Sky.RADIANCE_SIZE_128
	sky_material.shader = preload("res://shaders/bay.gdshader")
	sky.sky_material = sky_material
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_sky_contribution = 0.0
	env.ambient_light_color = Color("#eef4fa")
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	if ClassDB.class_has_integer_constant("Environment","TONE_MAPPER_AGX"):
		env.tonemap_mode = ClassDB.class_get_integer_constant("Environment","TONE_MAPPER_AGX")
	else:
		env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.08
	env.tonemap_white = 6.2
	env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
	env.fog_sky_affect = 0
	env.fog_sun_scatter = 0.14
	env.glow_intensity = 0.28
	env.glow_hdr_threshold = 1.18
	env.glow_hdr_scale = 1.75
	env.glow_bloom = 0.005
	env.ssao_radius = 0.54
	env.ssao_intensity = 0.92
	env.ssao_power = 1.32
	env.ssao_detail = 0.45
	env.ssao_light_affect = 0.10
	env.ssao_sharpness = 0.90
	env.ssil_radius = 1.34
	env.ssil_intensity = .68
	env.ssil_sharpness = .88
	env.ssr_max_steps = 32
	env.ssr_depth_tolerance = 0.14
	add_child(sunlight)
	sunlight.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY
	sunlight.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sunlight.directional_shadow_max_distance = 45.0
	sunlight.directional_shadow_split_1 = 0.14
	sunlight.directional_shadow_split_2 = 0.32
	sunlight.directional_shadow_split_3 = 0.60
	sunlight.directional_shadow_blend_splits = true
	sunlight.directional_shadow_pancake_size = 60.0
	sunlight.shadow_bias = 0.025
	sunlight.shadow_normal_bias = 0.84
	sunlight.shadow_blur = 1.60
	sunlight.shadow_opacity = 0.9
	add_child(camera)
	camera.current = true
	camera.keep_aspect = Camera3D.KEEP_HEIGHT
	camera.far = 340.0
	camera.near = 0.035
	# Draw the pen line before glass and rain. UI and portrait exports have
	# their own outlines and stay outside this pass.
	ink_edges.visible = false
	camera.add_child(ink_edges)
	if forward_plus:
		ink_edges.mesh = QuadMesh.new()
		ink_edges.mesh.size = Vector2(2.,2.)
		ink_edges.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		ink_edges.extra_cull_margin = 512.
		ink_edges.material_override = ShaderMaterial.new()
		ink_edges.material_override.shader = preload("res://shaders/ink.gdshader")
		ink_edges.material_override.render_priority = -125
	local_shock.visible = false
	local_shock.mesh = QuadMesh.new()
	local_shock.mesh.size = Vector2(2.,2.)
	local_shock.extra_cull_margin = 512.
	local_shock.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	local_shock_mat.shader = FRONT_SHADER
	local_shock_mat.render_priority = -2
	local_shock.material_override = local_shock_mat
	camera.add_child(local_shock)
	lens.mouse_filter = Control.MOUSE_FILTER_IGNORE
	lens.material = ShaderMaterial.new()
	lens.material.shader = preload("res://shaders/lens.gdshader")
	lens.visible = false
	effects = CanvasLayer.new()
	effects.layer = -1
	add_child(effects)
	effects.add_child(lens)
	lens.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

func set_quality(level: int, scale: float) -> void:
	var viewport = get_viewport()
	scale *= graphics.get("scale",100)*.01
	if last_quality != level:
		last_quality = level
		var rtx = clampi(graphics.get("rtx",0),0,rtx_limit())
		var traced = rtx == 2
		if rr_denoiser >= 0 and not traced:
			env.set("pathtracing_enabled",false)
			viewport.set("use_pathtracing",false)
		env.ssao_enabled = forward_plus and not traced and graphics.get("ssao",level >= 2)
		env.ssil_enabled = forward_plus and not traced and graphics.get("ssil",false)
		env.ssr_enabled = forward_plus and not traced and graphics.get("ssr",false)
		env.ssr_max_steps = [12,20,32,56][graphics.get("ssr_quality",level)]
		ink_edges.visible = forward_plus and graphics.get("outline",true)
		env.adjustment_enabled = true
		env.adjustment_saturation = 1.22*graphics.get("color_saturation",1.)
		env.adjustment_contrast = 1.05*graphics.get("contrast",1.)
		env.glow_enabled = graphics.get("bloom",level > 0)
		env.ssao_radius = 0.56 if level > 2 else 0.44
		env.ssao_intensity = 1.02 if level > 2 else 0.86
		if env.ssao_enabled:
			var occlusion = int(graphics.get("ssao_quality",level))
			var grades = [RenderingServer.ENV_SSAO_QUALITY_LOW,RenderingServer.ENV_SSAO_QUALITY_MEDIUM,
				RenderingServer.ENV_SSAO_QUALITY_HIGH,RenderingServer.ENV_SSAO_QUALITY_ULTRA]
			RenderingServer.environment_set_ssao_quality(grades[occlusion],occlusion<3,.5,2,32.,48.)
		var shadow = int(graphics.get("shadow",level))
		var aa = int(graphics.get("aa",preferred_aa() if level >= 2 else level))
		if rtx > 0:
			aa = 5
		if aa == 4 and not metal_temporal:
			aa = preferred_aa()
		if aa >= 3 and not forward_plus:
			aa = 1
		sunlight.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS if shadow < 2 else DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
		sunlight.directional_shadow_blend_splits = shadow >= 2
		sunlight.directional_shadow_max_distance = [23.0,32.0,45.0,64.0][graphics.get("shadow_range",shadow)]
		RenderingServer.directional_shadow_atlas_set_size([1024,2048,4096,4096][shadow],true)
		# Each property immediately reconfigures render buffers. Leave the
		# previous AA method before switching between temporal and MSAA.
		if aa != 2:
			viewport.msaa_3d = Viewport.MSAA_DISABLED
		if aa != 1:
			viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED
		if rtx > 0:
			viewport.set("scaling_3d_mode",dlss_mode)
			if traced:
				env.set("pathtracing_denoiser",rr_denoiser)
				viewport.set("use_pathtracing",true)
				env.set("pathtracing_enabled",true)
		else:
			viewport.scaling_3d_mode = Viewport.SCALING_3D_MODE_METALFX_TEMPORAL if aa == 4 else Viewport.SCALING_3D_MODE_FSR2 if aa == 3 else Viewport.SCALING_3D_MODE_BILINEAR
		if aa == 2:
			viewport.msaa_3d = Viewport.MSAA_4X
		elif aa == 1:
			viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA
		min_scale = min_temporal_scale if aa == 4 else .5 if aa >= 3 else .45
		max_scale = max_temporal_scale if aa == 4 else 1.
		viewport.fsr_sharpness = 1.-graphics.get("sharpness",.78)
		previous_scale = -1.0
	if abs(previous_scale-scale) > 0.001:
		previous_scale = scale
		var pixel_ratio = maxf(1.0, get_window().content_scale_factor)
		var cap = minf(1.0, [1.35,1.70,2.25,2.50][level]/pixel_ratio)
		viewport.scaling_3d_scale = clampf(cap*scale,min_scale,max_scale)

func vector(a: Array, offset: int=0) -> Vector3:
	return Vector3(a[offset],a[offset+1],a[offset+2])

func srgb(a: Array, offset: int=0) -> Color:
	return Color(a[offset],a[offset+1],a[offset+2]).linear_to_srgb()

func point_pool(count: int, spot_count: int) -> void:
	while points.size() < count:
		var lamp = OmniLight3D.new()
		lamp.omni_attenuation = 1.73
		lamp.light_specular = 0.38
		add_child(lamp)
		points.append(lamp)
	while spots.size() < spot_count:
		var cone = SpotLight3D.new()
		cone.spot_attenuation = 1.48
		cone.spot_angle_attenuation = 1.74
		add_child(cone)
		spots.append(cone)
	for i in range(count,points.size()):
		points[i].visible = false
	for i in range(spot_count,spots.size()):
		spots[i].visible = false

func apply_lights(items: Array) -> void:
	var n = 0
	var s = 0
	for a in items:
		if a[11] > 0:
			s += 1
		else:
			n += 1
	point_pool(n,s)
	n = 0
	s = 0
	for item in items:
		var l
		if item[11] > 0:
			l = spots[s]
			s += 1
			l.position = vector(item)
			l.spot_angle = clampf(rad_to_deg(item[11]),1,87)
			l.spot_range = item[7]
			var target = vector(item,8)
			var d = (target-l.position).normalized()
			if d.length_squared() > 0.01:
				l.look_at(target, Vector3.RIGHT if abs(d.y) > .995 else Vector3.UP)
		else:
			l = points[n]
			n += 1
			l.omni_range = maxf(.1,item[7])
			l.position = vector(item)
		l.visible = true
		l.light_color = srgb(item,3)
		l.light_energy = maxf(0.0,item[6]*1.08)

# Live sky values. The visible dome reads them from global uniforms every
# frame. The radiance cubemap (material uniforms) is rebuilt by Godot whenever
# a material uniform changes, so only push them when the sky has moved by more
# than a reflection can show: about a quarter degree of sun, a fraction of a
# percent of colour, or a few seconds of cloud drift.
var sky_now: Dictionary = {}
var sky_baked: Dictionary = {}
func _sky_moved(a: Dictionary, b: Dictionary) -> bool:
	if b.is_empty():
		return true
	for k in ["horizon","zenith"]:
		var d: Vector3 = (a[k]-b[k]).abs()
		if maxf(d.x,maxf(d.y,d.z)) > .0025:
			return true
	if a.sun_dir.dot(b.sun_dir) < .99999:
		return true
	var c: Vector4 = (a.climate-b.climate).abs()
	if maxf(maxf(c.x,c.y),maxf(c.z,c.w)) > .004:
		return true
	return absf(a.phase-b.phase) > 1.5

func update_sky(horizon: Vector3, zenith: Vector3, sun_dir: Vector3, climate: Vector4, phase: float) -> void:
	sky_now = {"horizon":horizon,"zenith":zenith,"sun_dir":sun_dir,"climate":climate,"phase":phase}
	RenderingServer.global_shader_parameter_set("tide_sky_horizon",horizon)
	RenderingServer.global_shader_parameter_set("tide_sky_zenith",zenith)
	RenderingServer.global_shader_parameter_set("tide_sky_sun",sun_dir)
	RenderingServer.global_shader_parameter_set("tide_sky_climate",climate)
	RenderingServer.global_shader_parameter_set("tide_sky_phase",phase)
	if _sky_moved(sky_now,sky_baked):
		sky_baked = sky_now
		for k in sky_now:
			sky_material.set_shader_parameter(k,sky_now[k])

func portrait_mode() -> void:
	still = true
	ink_edges.visible = false
	local_shock.visible = false
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0,0,0,0)
	get_viewport().transparent_bg = true
	get_viewport().msaa_3d = Viewport.MSAA_4X
	get_viewport().screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED
	env.ambient_light_color = Color("#d2e5fb")
	env.ambient_light_energy = .36
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = .73
	env.glow_enabled = false
	env.fog_enabled = false
	env.ssao_enabled = false
	sunlight.shadow_enabled = false
	for pair in [[Vector3(3,3,-4),Color("#ffcf94"),1.46],[Vector3(1,1,4),Color("#d7efff"),.30]]:
		var fill = DirectionalLight3D.new()
		add_child(fill)
		fill.look_at(-pair[0])
		fill.light_color = pair[1]
		fill.light_energy = pair[2]
		portraits.append(fill)

func present_news(info) -> void:
	if info:
		if not news_screen:
			news_screen=preload("res://runtime/news_screen.gd").new()
			add_child(news_screen)
		news_screen.present(info,camera,reduced_motion)
	elif news_screen:
		news_screen.hide()

func present(view: Dictionary, level: int, scale: float, dt: float) -> void:
	var wave = view.get("cascade")
	if cascade:
		cascade.visible = wave != null
	var matrix: Array = view.matrix
	camera.transform = Transform3D(Basis(vector(matrix),vector(matrix,4),vector(matrix,8)).orthonormalized(),vector(matrix,12))
	present_news(view.get("screen"))
	camera.near = maxf(.005,view.near)
	camera.far = view.far
	var live_dir: Vector3 = vector(view.dir).normalized()
	var cam_pos: Vector3 = camera.transform.origin
	var anchor_dx: float = cam_pos.x - sun_anchor.x
	var anchor_dz: float = cam_pos.z - sun_anchor.z
	if sun_shadow_dir.dot(live_dir) < 0.999994 or (anchor_dx * anchor_dx + anchor_dz * anchor_dz) > 9216.0:
		sun_shadow_dir = live_dir
		sun_anchor = Vector3(snappedf(cam_pos.x, 64.0), 0.0, snappedf(cam_pos.z, 64.0))
		sunlight.global_position = sun_anchor
		sunlight.look_at(sun_anchor - sun_shadow_dir, Vector3.UP)
	sunlight.light_energy = maxf(0,view.light)
	sunlight.light_color = srgb(view.direct).lerp(Color("#ffe3b1"),.16*view.day)
	RenderingServer.global_shader_parameter_set("tide_key",live_dir)
	if view.has("portrait"):
		if not still:
			portrait_mode()
		camera.projection = Camera3D.PROJECTION_ORTHOGONAL
		camera.size = view.ortho
		return
	set_quality(level,scale)
	camera.projection = Camera3D.PROJECTION_PERSPECTIVE
	camera.fov = view.fov
	elapsed += dt
	sunlight.shadow_enabled = view.light > .045
	sunlight.light_energy *= 1.39
	var room = float(view.room)
	var day = float(view.day)
	var wet = float(view.wet)
	var flash = float(view.flash)
	RenderingServer.global_shader_parameter_set("tide_climate",Vector4(wet,day,view.cloud,room))
	update_sky(vector(view.horizon),vector(view.top),vector(view.solar),Vector4(day,view.cloud,view.night,flash),elapsed)
	var ambient = srgb(view.ambient).lerp(srgb(view.hemi),.44).lerp(Color("#b4e5f7"),.24*day)
	ambient = ambient.lerp(Color("#ffe8cf"),room*(.16 if view.underground else .27))
	env.ambient_light_color = ambient
	env.ambient_light_energy = (.58 if view.underground else .48+.12*day+.065*room+.062*view.cloud)+flash*.79
	env.tonemap_exposure = (1.075+.075*room+.055*view.dusk)*graphics.get("exposure",1.)
	env.fog_enabled = graphics.get("fog",true) and view.density > 0.0001 and not view.underground
	env.fog_light_color = srgb(view.fog).lerp(Color("#9edbdc"),.19*day)
	env.fog_density = maxf(.0,view.density*(.54-.38*room))
	env.fog_light_energy = .69
	apply_lights(view.lights)
	env.glow_intensity = .34
	var blast_ring = view.get("shock")
	if wave:
		local_shock.visible = false
		if not cascade:
			cascade = Cascade.new()
			add_child(cascade)
		cascade.present(wave,camera,graphics.get("fx",level),reduced_motion,sky_now)
		# The regular ground-level fog obscures whole blocks when seen
		# from above. Retain a haze over the distant skyline.
		var cover = smoothstep(-.15,.49,wave.age)
		env.fog_density *= .21 if wave.opening or wave.ending else .32
		env.glow_intensity = .34 + .16*cover
		env.tonemap_exposure *= 1.-.27*cover
		env.fog_light_color = env.fog_light_color.lerp(Color("#a58270"),cover*.72)
		sunlight.light_energy *= 1.-.43*cover
		sunlight.light_color = sunlight.light_color.lerp(Color("#ffba74"),.6*cover)
		env.ambient_light_energy *= 1.-.27*cover
	elif blast_ring is Array and blast_ring.size() >= 7 and forward_plus and level >= 1:
		local_shock.visible = true
		local_shock_mat.set_shader_parameter("center",Vector3(blast_ring[0],blast_ring[1],blast_ring[2]))
		local_shock_mat.set_shader_parameter("radius",float(blast_ring[3]))
		local_shock_mat.set_shader_parameter("flash",(.08 if reduced_motion else 1.)*float(blast_ring[4]))
		local_shock_mat.set_shader_parameter("scale",float(blast_ring[5]))
		local_shock_mat.set_shader_parameter("strength",(.35 if reduced_motion else 1.)*float(blast_ring[6]))
	else:
		local_shock.visible = false
	running = move_toward(running,float(view.run),dt*5.5)
	lens.visible = graphics.get("lens",level>=2) and not reduced_motion and (running>.01 or view.heat!=null)
	if lens.visible:
		var hot = view.heat
		lens.material.set_shader_parameter("speed",running)
		lens.material.set_shader_parameter("heat",Vector4(hot[0],hot[1],clampf(hot[2]*.09,.065,.37),hot[3]) if hot else Vector4.ZERO)
		lens.material.set_shader_parameter("opacity",1.0)
