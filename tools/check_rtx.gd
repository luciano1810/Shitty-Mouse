extends SceneTree

func _initialize() -> void:
	check.call_deferred()

func check() -> void:
	var stage = preload("res://runtime/stage.gd").new()
	root.add_child(stage)
	var box = MeshInstance3D.new()
	box.mesh = BoxMesh.new()
	box.position.z = -3
	stage.add_child(box)
	var limit = stage.rtx_limit()
	if OS.get_cmdline_user_args().has("--require-rtx") and limit != 2:
		push_error("DLSS + path tracing unavailable")
		quit(1)
		return
	for requested in [0,1,2,0]:
		stage.graphics = {"rtx":requested,"aa":2,"ssao":true,"ssr":true,"ssil":true,"scale":67}
		stage.last_quality = -1
		stage.set_quality(3,1.)
		for frame in 8:
			await RenderingServer.frame_post_draw
		var mode = mini(requested,limit)
		var ok = root.msaa_3d == (Viewport.MSAA_DISABLED if mode else Viewport.MSAA_4X)
		ok = ok and int(root.scaling_3d_mode) == (stage.dlss_mode if mode else Viewport.SCALING_3D_MODE_BILINEAR)
		ok = ok and is_equal_approx(root.scaling_3d_scale,.67)
		for effect in ["ssao_enabled","ssr_enabled","ssil_enabled"]:
			ok = ok and stage.env.get(effect) == (mode != 2 and stage.forward_plus)
		ok = ok and stage.traced == (mode == 2)
		if limit == 2:
			ok = ok and stage.env.get("pathtracing_enabled") == (mode == 2)
			if mode == 2:
				var stat = ClassDB.class_get_integer_constant("Viewport","RENDER_INFO_RT_TLAS_INSTANCES")
				ok = ok and root.get_render_info(Viewport.RENDER_INFO_TYPE_VISIBLE,stat) > 0
		print("requested=",requested," effective=",mode," passed=",ok)
		if not ok:
			quit(1)
			return
	quit()
