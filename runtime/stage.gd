extends Node3D

var camera = Camera3D.new()
var sunlight = DirectionalLight3D.new()
var sky_material = ShaderMaterial.new()
var env = Environment.new()
var points: Array[OmniLight3D] = []
var spots: Array[SpotLight3D] = []
var lens = ColorRect.new()
var paper_overlay = ColorRect.new()
var ink_edges = MeshInstance3D.new()
var local_shock = MeshInstance3D.new()
var local_shock_mat = ShaderMaterial.new()
var skyline = MeshInstance3D.new()
var distance_fade = ShaderMaterial.new()
var rain = MultiMeshInstance3D.new()
var rain_material = ShaderMaterial.new()
var rain_cover: ImageTexture
var traced := false
# Shared with the settings notebook and runs without a saved display profile.
const LIGHTING_PRESETS = [
	{"ssao":false, "ssil":false, "volumetric":false},
	{"ssao":true,  "ssil":false, "volumetric":false},
	{"ssao":true,  "ssil":true,  "volumetric":true},
	{"ssao":true,  "ssil":true,  "volumetric":true}]
var volume_requested := false
var last_quality = -1
var aerial_sampling := false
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
var blur_history := false
const BLUR_STRENGTH = [0.0, 0.45, 1.0, 1.6]
var still = false
var elapsed = 0.0
var reduced_motion = false
var effects: CanvasLayer
const Cascade = preload("res://runtime/cascade.gd")
const FRONT_SHADER = preload("res://shaders/front.gdshader")
const NewsArt = preload("res://ui/news_art.gd")
var cascade
var news_screen
var tv_feed: SubViewport
var tv_canvas
var tv_last_headline := ""
var tv_last_tag := ""
var tv_last_scene := ""
var tv_last_clock := ""
var tv_last_frame := -1
var tv_bound := false
var portraits: Array = []
var warm_nodes: Array[MeshInstance3D] = []
var sun_shadow_dir := Vector3.ZERO

func prewarm_begin(level: int, scale: float, extra_mats: Array = []) -> void:
	if still or DisplayServer.get_name() == "headless":
		return
	# Configure the exact gameplay render targets, AA, shadows, SSAO, glow and ink pass
	# behind the opaque loading/title UI so Metal compiles PSOs before entering the house.
	set_quality(level, scale)
	camera.projection = Camera3D.PROJECTION_PERSPECTIVE
	camera.fov = 60.0
	camera.near = 0.035
	camera.far = 120.0
	camera.transform = Transform3D.IDENTITY
	var live_dir := Vector3(0.45, 0.78, 0.42).normalized()
	sunlight.global_position = Vector3.ZERO
	sunlight.look_at(-live_dir, Vector3.UP)
	sunlight.light_energy = 1.2
	sunlight.shadow_enabled = true
	RenderingServer.global_shader_parameter_set("tide_key", live_dir)
	RenderingServer.global_shader_parameter_set("tide_climate", Vector4(0.0, 1.0, 0.15, 0.0))
	RenderingServer.global_shader_parameter_set("tide_snow_cover", 0.0)
	RenderingServer.global_shader_parameter_set("tide_rain", Vector4.ZERO)
	# 进入游戏前预热透明雨丝和深度雾的渲染管线。
	rain.visible = true
	skyline.visible = true
	distance_fade.set_shader_parameter("far_plane",camera.far)
	update_sky(Vector3(0.55, 0.68, 0.78), Vector3(0.22, 0.44, 0.68), live_dir, Vector4(1.0, 0.15, 0.0, 0.0), 0.0)
	env.fog_enabled = graphics.get("fog", true)
	env.volumetric_fog_enabled = volume_requested
	point_pool(1, 1)
	if points.size() > 0:
		points[0].position = Vector3(0.0, 0.4, -1.8)
		points[0].omni_range = 6.0
		points[0].light_energy = 1.0
		points[0].visible = true
	if spots.size() > 0:
		spots[0].position = Vector3(0.0, 0.6, -1.2)
		spots[0].spot_range = 8.0
		spots[0].spot_angle = 45.0
		spots[0].light_energy = 1.0
		spots[0].look_at(Vector3(0.0, 0.0, -2.2), Vector3.UP)
		spots[0].visible = true
	if forward_plus:
		local_shock.visible = true
		local_shock_mat.set_shader_parameter("center", Vector3(0.0, 0.0, -2.2))
		local_shock_mat.set_shader_parameter("radius", 1.0)
		local_shock_mat.set_shader_parameter("flash", 0.0)
		local_shock_mat.set_shader_parameter("scale", 1.0)
		local_shock_mat.set_shader_parameter("strength", 0.0)
	lens.visible = true
	paper_overlay.visible = true
	paper_overlay.material.set_shader_parameter("stylize", 0.55)
	lens.material.set_shader_parameter("speed", 0.0)
	lens.material.set_shader_parameter("drift", Vector2.ZERO)
	lens.material.set_shader_parameter("heat", Vector4.ZERO)
	lens.material.set_shader_parameter("climate", Vector4(0.0, 1.0, 0.15, 0.0))
	lens.material.set_shader_parameter("stylize", 0.0)
	lens.material.set_shader_parameter("opacity", 0.0)
	if warm_nodes.is_empty():
		_ensure_tv_feed()
		var std_mats: Array = []
		for unshaded in [false, true]:
			var mat := StandardMaterial3D.new()
			if unshaded:
				mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
				mat.albedo_texture = tv_feed.get_texture()
			else:
				mat.metallic = 0.56
				mat.roughness = 0.33
			std_mats.append(mat)
		std_mats.append_array(extra_mats)
		for idx in std_mats.size():
			var m := MeshInstance3D.new()
			var q := QuadMesh.new()
			q.size = Vector2(0.06, 0.06)
			m.mesh = q
			m.material_override = std_mats[idx]
			if std_mats[idx] is StandardMaterial3D and std_mats[idx].transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
				m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
			m.position = Vector3(((idx % 6) - 2.5) * 0.07, (int(idx / 6) - 1.5) * 0.07, -2.2)
			add_child(m)
			warm_nodes.append(m)

func prewarm_end() -> void:
	env.volumetric_fog_enabled = false
	rain.visible = false
	skyline.visible = false
	lens.visible = false
	paper_overlay.visible = false
	local_shock.visible = false
	for l in points:
		l.visible = false
	for l in spots:
		l.visible = false
	for m in warm_nodes:
		if is_instance_valid(m):
			m.queue_free()
	warm_nodes.clear()
	sun_shadow_dir = Vector3.ZERO

func preferred_aa() -> int:
	return 1

func _paper_hash(x: float, y: float) -> float:
	var kx := fposmod(x * 0.1031, 1.0)
	var ky := fposmod(y * 0.11369, 1.0)
	var kz := fposmod(x * 0.13787, 1.0)
	var d := kx * (ky + 19.17) + ky * (kz + 19.17) + kz * (kx + 19.17)
	kx += d; ky += d; kz += d
	return fposmod((kx + ky) * kz, 1.0)

func _build_paper_grain_texture() -> ImageTexture:
	const N := 128
	var data := PackedByteArray()
	data.resize(N * N)
	var idx := 0
	for y in N:
		var fy := float(y)
		for x in N:
			var fx := float(x)
			var n_fine := _paper_hash(fx, fy) - 0.5
			var n_fiber := (_paper_hash(fx * 0.25, fy) + _paper_hash(fx, fy * 0.25)) * 0.5 - 0.5
			var v := clampf(0.5 + n_fine * 0.68 + n_fiber * 0.32, 0.0, 1.0)
			data[idx] = int(roundf(v * 255.0))
			idx += 1
	var img := Image.create_from_data(N, N, false, Image.FORMAT_R8, data)
	return ImageTexture.create_from_image(img)

func _build_editorial_lut() -> ImageTexture3D:
	# 17x17x17 Style A Editorial Risograph LUT: warm newsprint cream highlights + vintage Tide Bay petrol-teal shadows.
	const N := 17
	var slices: Array[Image] = []
	for bi in N:
		var b := float(bi) / float(N - 1)
		var img := Image.create(N, N, false, Image.FORMAT_RGB8)
		for gi in N:
			var g := float(gi) / float(N - 1)
			for ri in N:
				var r := float(ri) / float(N - 1)
				var lum := r * 0.299 + g * 0.587 + b * 0.114
				# Build the palette once. Preserve the toe for the dark fur and
				# night streets, separate cool shade from ivory sunlit surfaces.
				var shade := 1.0 - smoothstep(.19,.64,lum)
				var sun := smoothstep(.47,.87,lum)
				var mid := smoothstep(.035,.32,lum) * (1.0 - smoothstep(.65,.98,lum))
				var curve := mid * (.115 * (lum-.48) - .012)
				var sea := smoothstep(.02,.34,b-r) * smoothstep(.04,.45,g)
				var leaf := smoothstep(.025,.27,g-maxf(r,b))
				var warm := smoothstep(.02,.38,r-b)
				var sat := 1.0 + mid * (.14 - .085 * warm)
				var nr := lerpf(lum,r,sat) + curve + .012 + .032*sun - .047*shade*mid - .022*sea
				var ng := lerpf(lum,g,sat) + curve + .027*shade + .062*sea + .009*sun
				var nb := lerpf(lum,b,sat) + curve + .053*shade + .057*leaf - .047*sun - .017*sea
				img.set_pixel(ri, gi, Color(clampf(nr,0.,1.),clampf(ng,0.,1.),clampf(nb,0.,1.)))
		slices.append(img)
	var lut := ImageTexture3D.new()
	lut.create(Image.FORMAT_RGB8, N, N, N, false, slices)
	return lut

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
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_sky_contribution = 0.28
	env.ambient_light_color = Color("#eef4fa")
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	if ClassDB.class_has_integer_constant("Environment","TONE_MAPPER_AGX"):
		env.tonemap_mode = ClassDB.class_get_integer_constant("Environment","TONE_MAPPER_AGX")
	else:
		env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.08
	env.tonemap_white = 6.2
	env.fog_mode = Environment.FOG_MODE_DEPTH
	env.fog_depth_curve = 1.35
	env.fog_depth_begin = 34.0
	env.fog_depth_end = 240.0
	env.fog_aerial_perspective = 0.22
	env.fog_sky_affect = 0
	env.fog_sun_scatter = 0.14
	# Near-field single scattering. The existing distance veil owns the skyline.
	env.volumetric_fog_density = .0024
	env.volumetric_fog_albedo = Color("#fff9f0")
	env.volumetric_fog_anisotropy = .46
	env.volumetric_fog_sky_affect = .12
	env.volumetric_fog_ambient_inject = .12
	env.volumetric_fog_gi_inject = 0.
	env.volumetric_fog_temporal_reprojection_enabled = true
	env.volumetric_fog_temporal_reprojection_amount = .78
	env.adjustment_enabled = true
	env.adjustment_color_correction = _build_editorial_lut()
	env.glow_intensity = 0.28
	env.glow_hdr_threshold = 1.38
	env.glow_hdr_scale = 1.75
	env.glow_bloom = 0.005
	RenderingServer.environment_glow_set_use_bicubic_upscale(false)
	env.ssao_power = 2.28
	env.ssao_detail = 1.12
	env.ssao_light_affect = 0.72
	env.ssao_sharpness = 0.78
	env.ssil_radius = 1.34
	env.ssil_intensity = .84
	env.ssil_sharpness = .88
	env.ssr_max_steps = 32
	env.ssr_depth_tolerance = 0.14
	add_child(sunlight)
	sunlight.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY
	sunlight.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sunlight.directional_shadow_max_distance = 45.0
	sunlight.directional_shadow_split_1 = 0.12
	sunlight.directional_shadow_split_2 = 0.28
	sunlight.directional_shadow_split_3 = 0.56
	sunlight.directional_shadow_blend_splits = true
	sunlight.directional_shadow_pancake_size = 50.0
	sunlight.shadow_bias = 0.035
	sunlight.shadow_normal_bias = .48
	sunlight.shadow_blur = 1.30
	sunlight.shadow_opacity = 0.92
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
	skyline.visible = false
	skyline.mesh = local_shock.mesh
	skyline.extra_cull_margin = 512.
	skyline.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	distance_fade.shader = preload("res://shaders/skyline.gdshader")
	skyline.material_override = distance_fade
	camera.add_child(skyline)
	rain.visible = false
	rain.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	rain_material.shader = preload("res://shaders/rain.gdshader")
	rain_material.render_priority = 8
	rain.material_override = rain_material
	# 预热时绑定正式遮雨纹理，首次下雨只更新像素。
	rain_cover = ImageTexture.create_from_image(Image.create(160,160,false,Image.FORMAT_RF))
	RenderingServer.global_shader_parameter_set("tide_rain_cover",rain_cover)
	build_rain(1400)
	rain.multimesh.visible_instance_count = 1
	camera.add_child(rain)
	var paper_tex := _build_paper_grain_texture()
	lens.mouse_filter = Control.MOUSE_FILTER_IGNORE
	lens.material = ShaderMaterial.new()
	lens.material.shader = preload("res://shaders/lens.gdshader")
	lens.material.set_shader_parameter("grain_tex", paper_tex)
	lens.visible = false
	paper_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	paper_overlay.visible = false
	var paper_shader = Shader.new()
	paper_shader.code = """shader_type canvas_item;
render_mode unshaded;
uniform float stylize = 0.55;
uniform sampler2D grain_tex : repeat_enable, filter_nearest;
void fragment(){
	float g = (texelFetch(grain_tex, ivec2(FRAGCOORD.xy) & ivec2(127), 0).r - 0.5) * 0.026 * stylize;
	float vig = smoothstep(0.52, 0.98, length(SCREEN_UV - vec2(0.5, 0.5))) * 0.048 * stylize;
	if (g >= 0.0) {
		COLOR = vec4(1.0, 0.96, 0.85, max(0.0, g - vig));
	} else {
		COLOR = vec4(0.06, 0.10, 0.12, clamp(-g + vig, 0.0, 0.18));
	}
}"""
	paper_overlay.material = ShaderMaterial.new()
	paper_overlay.material.shader = paper_shader
	paper_overlay.material.set_shader_parameter("grain_tex", paper_tex)
	effects = CanvasLayer.new()
	effects.layer = -1
	add_child(effects)
	effects.add_child(lens)
	effects.add_child(paper_overlay)
	lens.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	paper_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

func configure_lighting(level: int) -> void:
	var preset: Dictionary = LIGHTING_PRESETS[level]
	var raster: bool = forward_plus and not traced
	env.ssao_enabled = raster and graphics.get("ssao",preset.ssao)
	env.ssil_enabled = raster and graphics.get("ssil",preset.ssil)
	if env.ssao_enabled:
		var occlusion = clampi(int(graphics.get("ssao_quality",level)),0,3)
		var grades = [RenderingServer.ENV_SSAO_QUALITY_LOW,RenderingServer.ENV_SSAO_QUALITY_LOW,
			RenderingServer.ENV_SSAO_QUALITY_MEDIUM,RenderingServer.ENV_SSAO_QUALITY_HIGH]
		env.ssao_radius = .78 if occlusion == 3 else .68
		env.ssao_intensity = [1.54,1.85,2.44,2.58][occlusion]
		RenderingServer.environment_set_ssao_quality(grades[occlusion],occlusion<3,.5,1 if occlusion<3 else 2,32.,48.)
	if env.ssil_enabled:
		# Diffuse bounce tolerates half resolution even on the highest preset.
		var grade := RenderingServer.ENV_SSIL_QUALITY_MEDIUM if level == 3 else RenderingServer.ENV_SSIL_QUALITY_LOW
		RenderingServer.environment_set_ssil_quality(grade,true,.5,1,18.,30.)
	volume_requested = raster and graphics.get("volumetric",preset.volumetric)
	if volume_requested:
		# Keep the grid stable across dynamic resolution changes and camera motion.
		var ultra := level == 3
		RenderingServer.environment_set_volumetric_fog_volume_size(112 if ultra else 80,64 if ultra else 48)
		env.volumetric_fog_length = 32. if ultra else 24.
	else:
		env.volumetric_fog_enabled = false

func update_volume(view: Dictionary, cinematic: bool) -> void:
	var active: bool = volume_requested and not view.underground and not cinematic and not aerial_sampling
	if env.volumetric_fog_enabled != active:
		env.volumetric_fog_enabled = active
	if not active:
		return
	# Use actual weather even when the separate distance fog switch is off.
	var haze := maxf(float(view.get("mist",0.)),.65 * float(view.get("rain",0.)))
	var density := lerpf(.0022,.00032,view.day) + .008 * haze
	var height_fade := 1. - smoothstep(8.,14.,camera.position.y)
	var target_density := lerpf(density,.0016,view.room) * height_fade
	if not is_equal_approx(env.volumetric_fog_density,target_density):
		env.volumetric_fog_density = target_density
	var scatter := lerpf(1.6,2.4,view.room)
	if not is_equal_approx(sunlight.light_volumetric_fog_energy,scatter):
		sunlight.light_volumetric_fog_energy = scatter

func set_quality(level: int, scale: float, aerial: bool = false) -> void:
	var viewport = get_viewport()
	# The window already has physical pixels. Apply the player's percentage once.
	# Keep the dense aerial view stable even after a slow street scene.
	scale = graphics.get("scale",100)*.01 * (1.0 if aerial else scale)
	if last_quality != level:
		last_quality = level
		aerial_sampling = aerial
		var rtx = clampi(graphics.get("rtx",0),0,rtx_limit())
		traced = rtx == 2
		if rr_denoiser >= 0 and not traced:
			env.set("pathtracing_enabled",false)
			viewport.set("use_pathtracing",false)
		configure_lighting(level)
		env.ssr_enabled = forward_plus and not traced and graphics.get("ssr",false)
		env.ssr_max_steps = [12,20,32,56][graphics.get("ssr_quality",level)]
		ink_edges.visible = forward_plus and graphics.get("outline",true)
		env.adjustment_enabled = true
		env.adjustment_saturation = 1.047*graphics.get("color_saturation",1.)
		env.adjustment_contrast = 1.076*graphics.get("contrast",1.)
		env.glow_enabled = graphics.get("bloom",level > 0)
		var shadow = int(graphics.get("shadow",level))
		var sq := RenderingServer.SHADOW_QUALITY_SOFT_LOW if shadow >= 3 else RenderingServer.SHADOW_QUALITY_SOFT_VERY_LOW
		var sun_filters = [sq,RenderingServer.SHADOW_QUALITY_SOFT_LOW,
			RenderingServer.SHADOW_QUALITY_SOFT_MEDIUM,RenderingServer.SHADOW_QUALITY_SOFT_HIGH]
		RenderingServer.directional_soft_shadow_filter_set_quality(sun_filters[shadow])
		RenderingServer.positional_soft_shadow_filter_set_quality(sq)
		var aa = int(graphics.get("aa",preferred_aa() if level >= 2 else level))
		if rtx > 0:
			aa = 5
		if aa == 4 and not metal_temporal:
			aa = preferred_aa()
		if aa >= 3 and not forward_plus:
			aa = 1
		sunlight.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL if shadow == 0 else DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS if shadow < 3 else DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
		sunlight.directional_shadow_split_1 = 0.28 if shadow < 3 else 0.12
		sunlight.directional_shadow_blend_splits = shadow >= 2
		RenderingServer.directional_shadow_atlas_set_size([1024,1536,4096,4096][shadow],true)
		# Each property immediately reconfigures render buffers. Leave the
		# previous AA method before switching between temporal and MSAA.
		var multisample: bool = aa == 2 or (aerial and aa == 1)
		if not multisample:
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
		if multisample:
			viewport.msaa_3d = Viewport.MSAA_4X
		if aa == 1:
			viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA
		min_scale = min_temporal_scale if aa == 4 else .5 if aa >= 3 else .40
		max_scale = max_temporal_scale if aa == 4 else 1.
		viewport.fsr_sharpness = 1.-graphics.get("sharpness",.78)
		previous_scale = -1.0
	elif aerial_sampling != aerial:
		aerial_sampling = aerial
		# MSAA covers subpixel railings and road markings. Keep FXAA for
		# shader edges and leave explicit off, MSAA and temporal modes alone.
		if viewport.screen_space_aa == Viewport.SCREEN_SPACE_AA_FXAA:
			viewport.msaa_3d = Viewport.MSAA_4X if aerial else Viewport.MSAA_DISABLED
	if abs(previous_scale-scale) > 0.001:
		previous_scale = scale
		viewport.scaling_3d_scale = clampf(scale,min_scale,max_scale)

func vector(a: Array, offset: int=0) -> Vector3:
	return Vector3(a[offset],a[offset+1],a[offset+2])

func srgb(a: Array, offset: int=0) -> Color:
	return Color(a[offset],a[offset+1],a[offset+2]).linear_to_srgb()

func point_pool(count: int, spot_count: int) -> void:
	while points.size() < count:
		var lamp = OmniLight3D.new()
		lamp.light_volumetric_fog_energy = 0.
		lamp.omni_attenuation = 1.73
		lamp.light_specular = 0.38
		add_child(lamp)
		points.append(lamp)
	while spots.size() < spot_count:
		var cone = SpotLight3D.new()
		cone.light_volumetric_fog_energy = 0.
		cone.light_specular = .42
		cone.shadow_bias = .035
		cone.shadow_normal_bias = .75
		cone.shadow_blur = 1.3
		cone.shadow_opacity = .72
		cone.spot_angle_attenuation = 1.74
		add_child(cone)
		spots.append(cone)
	for i in range(count,points.size()):
		points[i].visible = false
	for i in range(spot_count,spots.size()):
		spots[i].visible = false

func apply_lights(items: Array, shadow_count: int, falloff: float) -> void:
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
			# Only the ranked shadow casters can occlude their shafts behind walls.
			if l.shadow_enabled != (s < shadow_count):
				l.shadow_enabled = s < shadow_count
				l.light_volumetric_fog_energy = 1.8 if l.shadow_enabled else 0.
			l.spot_attenuation = falloff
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
		l.light_energy = maxf(0.0,item[6])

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

func build_rain(capacity: int) -> void:
	# 每个实例只写一次随机相位和速度，后续增减可见数量不重建网格。
	var drops := MultiMesh.new()
	drops.transform_format = MultiMesh.TRANSFORM_3D
	drops.use_custom_data = true
	drops.mesh = QuadMesh.new()
	drops.custom_aabb = AABB(Vector3(-24,-24,-24),Vector3(48,48,48))
	drops.instance_count = capacity
	var rng := RandomNumberGenerator.new()
	rng.seed = 4751
	for i in capacity:
		drops.set_instance_transform(i,Transform3D.IDENTITY)
		drops.set_instance_custom_data(i,Color(rng.randf(),rng.randf(),rng.randf(),rng.randf()))
	rain.multimesh = drops

func present_rain(view: Dictionary) -> void:
	var capacity := int(view.get("rainCap",0))
	if capacity > rain.multimesh.instance_count:
		build_rain(capacity)
	var shower = view.get("rainfall")
	rain.visible = shower != null and not view.underground
	if not rain.visible:
		return
	# 遮雨高度按世界坐标缓存，只有采样窗口或遮挡物发生变化时才上传。
	if shower.has("cover"):
		var cover: Dictionary = shower.cover
		var width := int(cover["size"])
		var heights := PackedFloat32Array()
		if cover.has("runs"):
			var runs: Array = cover.runs
			heights.resize(width*width)
			heights.fill(0.0)
			var first := 0
			for i in range(0,runs.size(),2):
				var stop := int(runs[i])
				var height := float(runs[i+1])
				if height != 0.0:
					for j in range(first,stop):
						heights[j] = height
				first = stop
		else:
			heights = PackedFloat32Array(cover.heights)
		var pixels := Image.create_from_data(width,width,false,Image.FORMAT_RF,heights.to_byte_array())
		if rain_cover.get_width() != width:
			rain_cover = ImageTexture.create_from_image(pixels)
			RenderingServer.global_shader_parameter_set("tide_rain_cover",rain_cover)
		else:
			rain_cover.update(pixels)
		RenderingServer.global_shader_parameter_set("tide_rain_area",Vector3(cover.left,cover.top,1.0/cover.span))
	rain.multimesh.visible_instance_count = int(shower.count)
	rain_material.set_shader_parameter("travel",vector(shower.offset))
	rain_material.set_shader_parameter("velocity",vector(shower.velocity))
	rain_material.set_shader_parameter("in_cabin",shower.has("axes"))
	if shower.has("axes"):
		rain_material.set_shader_parameter("cabin_center",vector(shower.center))
		for i in 3:
			var axis: Array = shower.axes[i]
			rain_material.set_shader_parameter(["cabin_x","cabin_y","cabin_z"][i],Vector4(axis[0],axis[1],axis[2],axis[3]))

func portrait_mode() -> void:
	still = true
	rain.visible = false
	skyline.visible = false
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
	env.volumetric_fog_enabled = false
	env.ssil_enabled = false
	env.ssao_enabled = false
	sunlight.shadow_enabled = false
	for pair in [[Vector3(3,3,-4),Color("#ffcf94"),1.46],[Vector3(1,1,4),Color("#d7efff"),.30]]:
		var fill = DirectionalLight3D.new()
		add_child(fill)
		fill.look_at(-pair[0])
		fill.light_color = pair[1]
		fill.light_energy = pair[2]
		portraits.append(fill)

func _ensure_tv_feed() -> void:
	if tv_feed:
		return
	tv_feed = SubViewport.new()
	tv_feed.size = Vector2i(1280, 720)
	tv_feed.disable_3d = true
	tv_feed.gui_disable_input = true
	tv_feed.msaa_2d = Viewport.MSAA_4X
	tv_feed.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(tv_feed)
	tv_canvas = NewsArt.new()
	tv_feed.add_child(tv_canvas)

func present_news(info, broadcast = null, room: float = 0.0) -> void:
	var feed_info = info if info else broadcast
	var indoor := room > 0.05
	if feed_info is Dictionary and feed_info.has("story") and (info != null or indoor or not tv_bound):
		_ensure_tv_feed()
		var story: Dictionary = feed_info.story
		var frames := 1 if reduced_motion else (30 if indoor else (60 if info != null and camera.position.distance_to(Vector3(info.x, info.y, info.z)) < 38. else 12))
		var frame := floori(float(story.get("progress", 0.0)) * frames)
		var headline := str(story.get("headline", ""))
		var tag := str(story.get("tag", ""))
		var scene_id := str(story.get("scene", story.get("kind", "")))
		var clk := str(feed_info.get("clock", ""))
		if not tv_bound or headline != tv_last_headline or tag != tv_last_tag or scene_id != tv_last_scene or clk != tv_last_clock or frame != tv_last_frame:
			tv_last_headline = headline
			tv_last_tag = tag
			tv_last_scene = scene_id
			tv_last_clock = clk
			tv_last_frame = frame
			tv_canvas.story = story
			tv_canvas.clock = clk
			tv_canvas.reduced = reduced_motion
			tv_canvas.queue_redraw()
			tv_feed.render_target_update_mode = SubViewport.UPDATE_ONCE
			if not tv_bound:
				RenderingServer.global_shader_parameter_set("tide_tv_feed", tv_feed.get_texture())
				RenderingServer.global_shader_parameter_set("tide_tv_ready", 1.0)
				tv_bound = true
	if info:
		_ensure_tv_feed()
		if not news_screen:
			news_screen = preload("res://runtime/news_screen.gd").new()
			news_screen.bind_feed(tv_feed, tv_canvas)
			add_child(news_screen)
		news_screen.present(info, camera, reduced_motion)
	elif news_screen:
		news_screen.hide()

# Ignore follow-camera translation and slow turns. Measure angular speed
# in radians per second so the threshold stays consistent across frame rates.
func camera_blur(previous: Transform3D, dt: float) -> Vector2:
	var forward: Vector3 = previous.basis.inverse() * -camera.transform.basis.z
	if dt <= 0. or forward.z > -.94 or previous.origin.distance_squared_to(camera.position) > 4.:
		return Vector2.ZERO
	var turn := Vector2(forward.x,-forward.y)
	var amount := smoothstep(.95,3.8,turn.length()/dt)
	return turn.normalized() * (.006 * amount) if amount > .01 else Vector2.ZERO

# Nearby building extents and storey spacing, in world metres.
var lot_pixels := Image.create(10,2,false,Image.FORMAT_RGBAF)
var lot_texture: ImageTexture
var lot_state: Array = []

func set_lots(data: Array) -> void:
	if lot_state == data:
		return
	lot_state = data
	var count := mini(data.size(),lot_pixels.get_width())
	RenderingServer.global_shader_parameter_set("tide_lot_count",float(count))
	if count == 0:
		return
	for i in count:
		var b: Array = data[i]
		lot_pixels.set_pixel(i,0,Color(b[0],b[1],b[2],b[3]))
		lot_pixels.set_pixel(i,1,Color(b[4],b[5],b[6],b[7]))
	if lot_texture == null:
		lot_texture = ImageTexture.create_from_image(lot_pixels)
		RenderingServer.global_shader_parameter_set("tide_lots",lot_texture)
	else:
		lot_texture.update(lot_pixels)

var bar_pixels := Image.create(16,3,false,Image.FORMAT_RGBAF)
var bar_texture: ImageTexture
var bar_state: Array = []
var bar_colors: Array = []

func set_bars(data: Array, colors: Array) -> void:
	if data == bar_state and colors == bar_colors:
		return
	bar_state = data
	bar_colors = colors
	var count := mini(data.size(),bar_pixels.get_width())
	RenderingServer.global_shader_parameter_set("tide_bar_count",float(count))
	if count == 0:
		return
	for i in count:
		var b = data[i]
		bar_pixels.set_pixel(i,0,Color(b[0],b[1],b[2],b[3]))
		bar_pixels.set_pixel(i,1,Color(b[4],b[5],b[6],b[7]))
		var rgb: Array = colors[i]
		bar_pixels.set_pixel(i,2,Color(rgb[0],rgb[1],rgb[2],1.0))
	if bar_texture == null:
		bar_texture = ImageTexture.create_from_image(bar_pixels)
		RenderingServer.global_shader_parameter_set("tide_bars",bar_texture)
	else:
		bar_texture.update(bar_pixels)

var strip_state: Array = []
var strip_tint: Array = []

func set_strips(data: Array, tint: Array) -> void:
	if data == strip_state and tint == strip_tint:
		return
	strip_state = data
	strip_tint = tint
	if data.is_empty():
		RenderingServer.global_shader_parameter_set("tide_strip_origin",Vector4.ZERO)
		return
	RenderingServer.global_shader_parameter_set("tide_strip_tint",vector(tint))
	RenderingServer.global_shader_parameter_set("tide_strip_origin",Vector4(data[0],data[1],data[2],data[3]))
	RenderingServer.global_shader_parameter_set("tide_strip_rows",Vector4(data[4],data[5],data[6],data[7]))
	RenderingServer.global_shader_parameter_set("tide_strip_bounds",Vector4(data[8],data[9],data[10],data[11]))

func present(view: Dictionary, level: int, scale: float, dt: float, playing: bool = true) -> void:
	set_strips(view.get("strips",[]),view.get("stripTint",[]))
	set_lots(view.get("reflectors",[]) if level >= 1 and not traced else [])
	set_bars(view.get("bars",[]),view.get("barColors",[]))
	var previous: Transform3D = camera.transform
	var wave = view.get("cascade")
	if cascade:
		cascade.visible = wave != null
	var matrix: Array = view.matrix
	camera.transform = Transform3D(Basis(vector(matrix),vector(matrix,4),vector(matrix,8)).orthonormalized(),vector(matrix,12))
	present_news(view.get("screen"), view.get("broadcast"), float(view.get("room", 0.0)))
	camera.near = maxf(.005,view.near)
	camera.far = view.far
	var live_dir: Vector3 = vector(view.dir).normalized()
	# Even small angle steps make long street shadows jump. Skip only unchanged directions.
	if sun_shadow_dir != live_dir:
		sun_shadow_dir = live_dir
		sunlight.global_position = Vector3.ZERO
		var sun_up: Vector3 = Vector3.FORWARD if absf(sun_shadow_dir.y) > 0.996 else Vector3.UP
		sunlight.global_basis = Basis.looking_at(-sun_shadow_dir, sun_up)
	sunlight.light_energy = maxf(0,view.light)
	sunlight.light_color = srgb(view.direct)
	var key_strength := 1.0 if view.has("portrait") else smoothstep(.0,1.2,float(view.light))
	RenderingServer.global_shader_parameter_set("tide_key",sun_shadow_dir * key_strength)
	if view.has("portrait"):
		blur_history = false
		lens.visible = false
		paper_overlay.visible = false
		if not still:
			portrait_mode()
		camera.projection = Camera3D.PROJECTION_ORTHOGONAL
		camera.size = view.ortho
		return
	# Avoid reallocating attachments when the camera oscillates near a roof.
	set_quality(level,scale,camera.position.y > (14.0 if aerial_sampling else 18.0))
	camera.projection = Camera3D.PROJECTION_PERSPECTIVE
	camera.fov = view.fov
	elapsed += dt
	sunlight.shadow_enabled = view.light > .045
	# Resolve thin muntins with the existing atlas. Keep the distant cascades
	# and their coverage for the street visible through the window.
	var first_split := .098 if sunlight.directional_shadow_mode == DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS else .28
	var near_split := lerpf(first_split, minf(first_split, 6.8 / maxf(1., view.shadowDistance)), view.get("homeShadow", 0.0))
	if not is_equal_approx(sunlight.directional_shadow_split_1, near_split):
		sunlight.directional_shadow_split_1 = near_split
	# Broader, lower contrast shadows as the sky covers the directional source.
	var overcast := smoothstep(.24, .97, float(view.cloud))
	sunlight.shadow_blur = lerpf(1.21, 1.84, overcast)
	sunlight.shadow_opacity = lerpf(.986, .80, overcast)
	if not is_equal_approx(sunlight.directional_shadow_max_distance,view.shadowDistance):
		sunlight.directional_shadow_max_distance = view.shadowDistance
	if traced:
		sunlight.light_energy *= .9
	var room = float(view.room)
	var day = float(view.day)
	var wet = float(view.wet)
	var flash = float(view.flash)
	RenderingServer.global_shader_parameter_set("tide_climate",Vector4(wet,day,view.cloud,room))
	RenderingServer.global_shader_parameter_set("tide_snow_cover", float(view.get("snowCover", 0.0)))
	RenderingServer.global_shader_parameter_set("tide_rain",Vector4(view.get("rain",0.0),view.get("pools",wet),view.get("weatherTime",elapsed),view.get("lamps",0.0)))
	present_rain(view)
	update_sky(vector(view.horizon),vector(view.top),vector(view.solar),Vector4(day,view.cloud,view.night,flash),elapsed)
	# Blend in linear light before converting back to Godot's colour property.
	var fill := vector(view.ambient).lerp(vector(view.hemi), .60 - .24*room)
	# Sky-facing surfaces receive blue daylight. Keep the lamp temperature
	# and the ambient floor of underground spaces independent of the sun.
	if not view.underground:
		fill *= Vector3(.925,1.026,1.108).lerp(Vector3(1.08,1.035,1.012),room)
	env.ambient_light_color = Color(fill.x,fill.y,fill.z).linear_to_srgb()
	env.ambient_light_sky_contribution = view.skyMix
	# Preserve the night and interior floor, deepen outdoor contact in sunlight.
	var sunlit: float = day * (1.0 - room) * (1.0 - overcast)
	env.ambient_light_energy = view.ambientEnergy * (1.0 - .285 * sunlit)
	if not view.underground:
		env.ambient_light_energy *= 1.0 - .028*day*room - .042*(1.0-day)
	if traced:
		env.ambient_light_energy *= .88 if view.underground else lerpf(.84,.74,room)
	env.tonemap_exposure = view.exposure*graphics.get("exposure",1.)
	if not view.underground:
		env.tonemap_exposure *= 1.056 + .032*day + .022*sunlit
	var fog_allowed: bool = graphics.get("fog",true) and view.density > 0.0001 and not view.underground
	env.fog_light_color = srgb(view.fog).lerp(Color("#a8cafa"),.44*day)
	var eff_density = maxf(0.0005, view.density * (.58 - .42 * room))
	env.fog_density = maxf(.0,view.density*(.54-.38*room))
	env.fog_depth_begin = clampf((0.18 + .06*sunlit) / eff_density, 6.0, 57.0)
	env.fog_depth_end = clampf(1.55 / eff_density, 48.0, 290.0)
	# 高处远眺让海面渐隐到天空，保留雾天和地下空间原有的能见度。
	var altitude := smoothstep(8., 70., camera.position.y)
	var mist := float(view.get("mist",0.)) if fog_allowed and not wave else 0.
	var weather_range := float(view.get("weatherRange",0.)) if fog_allowed and not wave else 0.
	# Clear streets use the actual sky. A distant wall and its roof
	# retain the same atmospheric depth, including in elevated shots.
	var veil := mist > .001 or weather_range > 0.
	env.fog_enabled = fog_allowed and (veil or wave != null)
	skyline.visible = (not wave.opening and not wave.ending) if wave else (altitude > 0. or veil) and not view.underground
	if skyline.visible:
		var aerial := altitude if not wave and not veil else 0.
		env.fog_depth_end = lerpf(env.fog_depth_end, 1150., aerial)
		# 雨雾也要盖住远处的窗玻璃和灯晕。近处雨丝和水花在雾后绘制。
		distance_fade.render_priority = -3 if wave else (5 if veil else -124)
		distance_fade.set_shader_parameter("far_plane", camera.far)
		distance_fade.set_shader_parameter("cinematic", wave != null)
		distance_fade.set_shader_parameter("aerial", aerial)
		distance_fade.set_shader_parameter("mist", mist)
		distance_fade.set_shader_parameter("weather_range", weather_range)
	env.fog_aerial_perspective = 0.34 * day * (1.0 - room)
	env.fog_light_energy = .69
	update_volume(view,wave != null)
	apply_lights(view.lights,view.shadowCount,view.spotFalloff)
	env.glow_intensity = .39 + .45 * (1. - day)
	var blast_ring = view.get("shock")
	if wave:
		local_shock.visible = false
		if not cascade:
			cascade = Cascade.new()
			add_child(cascade)
		cascade.present(wave,camera,graphics.get("fx",level),reduced_motion)
		# The regular ground-level fog obscures whole blocks when seen
		# from above. Retain a haze over the distant skyline.
		var cover = smoothstep(-.15,.49,wave.age)
		env.fog_density *= .21 if wave.opening or wave.ending else .32
		env.fog_depth_begin = maxf(env.fog_depth_begin, 80.0)
		env.fog_depth_end = maxf(env.fog_depth_end, 420.0)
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
	update_lens(view,level,dt,playing,previous)

func update_lens(view: Dictionary, level: int, dt: float, playing: bool, previous: Transform3D) -> void:
	var lens_enabled = graphics.get("lens",level>=2)
	var blur_level := clampi(int(graphics.get("motion_blur",level if lens_enabled else 0)),0,3)
	var active: bool = playing and not still and not reduced_motion and blur_level > 0 and dt > 0. and dt < .15
	var strength: float = BLUR_STRENGTH[blur_level]
	var drift := camera_blur(previous,dt) * strength if active and blur_history else Vector2.ZERO
	blur_history = active
	running = move_toward(running,float(view.run),dt*5.5) if active else 0.
	var hot = view.heat if lens_enabled and not reduced_motion else null
	var stylize_amount := clampf(float(graphics.get("print_style", 0.55)), 0.0, 1.0)
	var need_lens := not still and (running > .01 or drift != Vector2.ZERO or hot != null)
	lens.visible = need_lens
	paper_overlay.visible = not still and not need_lens and stylize_amount > .01
	if paper_overlay.visible:
		paper_overlay.material.set_shader_parameter("stylize", stylize_amount)
	if lens.visible:
		# World up in camera space tracks the horizon through pitch and roll.
		lens.material.set_shader_parameter("camera_up",camera.transform.basis.transposed() * Vector3.UP)
		lens.material.set_shader_parameter("half_height",tan(deg_to_rad(camera.fov)*.5))
		lens.material.set_shader_parameter("drift",drift)
		lens.material.set_shader_parameter("speed",running*strength)
		lens.material.set_shader_parameter("heat",Vector4(hot[0],hot[1],clampf(hot[2]*.09,.065,.37),hot[3]) if hot else Vector4.ZERO)
		lens.material.set_shader_parameter("climate",Vector4(view.wet,view.day,view.cloud,view.room))
		lens.material.set_shader_parameter("stylize",stylize_amount)
		lens.material.set_shader_parameter("opacity",1.0)
