@tool
extends Node3D
## Godot 3D 编辑器实时地图预览器。
## 打开 map_preview.tscn 即可在不启动游戏的情况下浏览整座潮湾市 3D 地图，
## 并在右侧检查器查看视角中心坐标与建筑 ID，或直接在 WorldOverlay 里拖放 Blender (.glb) 精模。

@export var preview_enabled: bool = true:
	set(value):
		preview_enabled = value
		if not is_inside_tree() or not Engine.is_editor_hint():
			return
		if preview_enabled:
			_start_preview()
		else:
			_stop_preview()

@export_range(0.0, 23.75, 0.25) var time_of_day: float = 10.5:
	set(value):
		time_of_day = value
		if _ready_to_render:
			_pending_commands.append(["clock", time_of_day])
			_force_redraw = true

@export_enum("clear", "rain") var weather: String = "clear":
	set(value):
		weather = value
		if _ready_to_render:
			_pending_commands.append(["weather", weather])
			_force_redraw = true

@export var show_fog: bool = false:
	set(value):
		show_fog = value
		if is_instance_valid(_env):
			_env.fog_enabled = show_fog

@export var reload_map: bool = false:
	set(value):
		reload_map = false
		if value and is_inside_tree() and Engine.is_editor_hint():
			_stop_preview()
			if preview_enabled:
				_start_preview()

@export_group("当前视角信息（视角中心落地）")
@export var status: String = "未启动"
@export var look_ground_pos: Vector2 = Vector2.ZERO
@export var look_district: String = ""
@export var look_building_id: String = ""
@export var look_building_name: String = ""
@export var create_replace_slot_here: bool = false:
	set(value):
		create_replace_slot_here = false
		if value and is_inside_tree() and Engine.is_editor_hint():
			_create_slot_for_current_building()
@export var save_overlay_to_game: bool = false:
	set(value):
		save_overlay_to_game = false
		if value and is_inside_tree() and Engine.is_editor_hint():
			_save_world_overlay()

var _runtime: Node3D
var _preparing: bool = false
var _ready_to_render: bool = false
var _pending_commands: Array = []
var _last_cam_sig: String = ""
var _last_replaced: PackedStringArray = PackedStringArray()
var _last_hover_box: Array = []
var _force_redraw: bool = false
var _boot_delay: int = 0
var _frame_accum: float = 0.0
var _sky_time: float = 0.0
var _bookmarks_updated: bool = false

var _world_env: WorldEnvironment
var _env: Environment
var _sky_material: ShaderMaterial
var _sunlight: DirectionalLight3D


func _ready() -> void:
	if not Engine.is_editor_hint():
		return
	set_process(true)
	_ensure_editor_lighting()
	if preview_enabled:
		_boot_delay = 2


func _exit_tree() -> void:
	_stop_preview()


func _ensure_editor_lighting() -> void:
	if not is_instance_valid(_world_env):
		_world_env = WorldEnvironment.new()
		_world_env.name = "_PreviewWorldEnv"
		_env = Environment.new()
		_env.background_mode = Environment.BG_SKY
		var sky := Sky.new()
		sky.process_mode = Sky.PROCESS_MODE_INCREMENTAL
		sky.radiance_size = Sky.RADIANCE_SIZE_128
		_sky_material = ShaderMaterial.new()
		_sky_material.shader = preload("res://shaders/bay.gdshader")
		sky.sky_material = _sky_material
		_env.sky = sky
		_env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
		_env.ambient_light_sky_contribution = 0.0
		_env.ambient_light_color = Color("#eef4fa")
		_env.ambient_light_energy = 0.62
		_env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
		if ClassDB.class_has_integer_constant("Environment", "TONE_MAPPER_AGX"):
			_env.tonemap_mode = ClassDB.class_get_integer_constant("Environment", "TONE_MAPPER_AGX")
		else:
			_env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
		_env.tonemap_exposure = 1.08
		_env.tonemap_white = 6.2
		_env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
		_env.fog_enabled = show_fog
		_world_env.environment = _env
		add_child(_world_env)
	if not is_instance_valid(_sunlight):
		_sunlight = DirectionalLight3D.new()
		_sunlight.name = "_PreviewSunlight"
		_sunlight.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY
		_sunlight.shadow_enabled = true
		_sunlight.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
		_sunlight.directional_shadow_max_distance = 120.0
		_sunlight.light_energy = 1.8
		add_child(_sunlight)


func _start_preview() -> void:
	if is_instance_valid(_runtime):
		return
	if not ClassDB.class_exists(&"TideRuntime"):
		status = "TideRuntime 未加载"
		notify_property_list_changed()
		return
	_ensure_editor_lighting()
	_runtime = ClassDB.instantiate(&"TideRuntime")
	_runtime.name = "_EditorTideRuntime"
	add_child(_runtime)
	var raw: String = _runtime.boot("{}", 1280, 720, false, false)
	if raw.is_empty():
		status = "启动失败: " + _runtime.last_error()
		_stop_preview()
		notify_property_list_changed()
		return
	_preparing = true
	_ready_to_render = false
	_bookmarks_updated = false
	_last_cam_sig = ""
	_last_replaced = PackedStringArray()
	_runtime.prepare_world()
	status = "正在生成城市地图 0%..."
	notify_property_list_changed()


func _stop_preview() -> void:
	_preparing = false
	_ready_to_render = false
	_pending_commands.clear()
	_last_cam_sig = ""
	if is_instance_valid(_runtime):
		_runtime.shutdown()
		_runtime.queue_free()
		_runtime = null
	if is_instance_valid(_world_env):
		_world_env.queue_free()
		_world_env = null
		_env = null
	if is_instance_valid(_sunlight):
		_sunlight.queue_free()
		_sunlight = null
	if not preview_enabled:
		status = "预览已关闭"


func _process(delta: float) -> void:
	if not Engine.is_editor_hint():
		return
	if _boot_delay > 0:
		_boot_delay -= 1
		if _boot_delay == 0 and preview_enabled and not is_instance_valid(_runtime):
			_start_preview()
		return
	if not preview_enabled or not is_instance_valid(_runtime):
		return

	if _preparing:
		var pct: int = _runtime.load_progress()
		var next_status := "正在生成城市地图 %d%%..." % pct
		if status != next_status:
			status = next_status
			notify_property_list_changed()
		if pct < 100:
			return
		_preparing = false
		if not _runtime.last_error().is_empty():
			status = "加载失败: " + _runtime.last_error()
			_stop_preview()
			notify_property_list_changed()
			return
		_pending_commands.append(["init", OS.get_cmdline_user_args().has("--full-detail")])
		_pending_commands.append(["start"])
		_pending_commands.append(["clock", time_of_day])
		_pending_commands.append(["weather", weather])
		_ready_to_render = true
		_force_redraw = true
		status = "就绪（右键+WASD漫游，点选场景树里 RegionBookmarks 的书签按 F 跳转）"
		_populate_bookmarks()
		notify_property_list_changed()

	if not _ready_to_render:
		return

	_sync_overlay_replacements()

	var cam := _get_editor_camera()
	var vp_size := _get_editor_viewport_size()
	var cam_changed := false
	if cam != null:
		var t: Transform3D = cam.global_transform
		var q: Quaternion = t.basis.orthonormalized().get_rotation_quaternion()
		var aspect: float = maxf(0.2, vp_size.x / maxf(1.0, vp_size.y))
		var near_v: float = maxf(0.05, cam.near)
		var far_v: float = maxf(1400.0, cam.far)
		var sig := "%.2f,%.2f,%.2f|%.4f,%.4f,%.4f,%.4f|%.1f,%.2f" % [
			t.origin.x, t.origin.y, t.origin.z, q.x, q.y, q.z, q.w, cam.fov, aspect
		]
		if sig != _last_cam_sig:
			_last_cam_sig = sig
			cam_changed = true
			_pending_commands.append([
				"editor_camera",
				[t.origin.x, t.origin.y, t.origin.z, q.x, q.y, q.z, q.w, cam.fov, aspect, near_v, far_v]
			])

	_frame_accum += delta
	if not cam_changed and not _force_redraw and _pending_commands.is_empty():
		if _frame_accum < 0.25:
			return
		# 缓慢刷新几次，让附近建筑的 LOD0 队列自然烘焙完成
		if cam != null:
			var t2: Transform3D = cam.global_transform
			var q2: Quaternion = t2.basis.orthonormalized().get_rotation_quaternion()
			var aspect2: float = maxf(0.2, vp_size.x / maxf(1.0, vp_size.y))
			_pending_commands.append([
				"editor_camera",
				[t2.origin.x, t2.origin.y, t2.origin.z, q2.x, q2.y, q2.z, q2.w, cam.fov, aspect2, maxf(0.05, cam.near), maxf(1400.0, cam.far)]
			])
	_frame_accum = 0.0
	_force_redraw = false

	var cmds := _pending_commands
	_pending_commands = []
	var raw: String = _runtime.tick(minf(delta, 0.033), JSON.stringify(cmds) if not cmds.is_empty() else "[]")
	if raw.is_empty():
		status = "渲染中止: " + _runtime.last_error()
		_stop_preview()
		notify_property_list_changed()
		return
	var parsed: Variant = JSON.parse_string(raw)
	if parsed is Dictionary:
		_apply_snapshot(parsed, delta)


func _sync_overlay_replacements() -> void:
	var overlay := get_node_or_null("WorldOverlay")
	if overlay == null or not overlay.has_method("get_replaced_building_ids"):
		return
	var ids: PackedStringArray = overlay.get_replaced_building_ids()
	if ids != _last_replaced:
		_last_replaced = ids
		var arr: Array = []
		for id in ids:
			arr.append(id)
		_pending_commands.append(["replace_buildings", arr])
		_force_redraw = true


func _apply_snapshot(info: Dictionary, delta: float) -> void:
	if info.has("env") and info.env is Dictionary:
		_apply_lighting(info.env, delta)
	if info.has("editor") and info.editor is Dictionary:
		var ed: Dictionary = info.editor
		var g: Array = ed.get("ground", [0.0, 0.0])
		var next_pos := Vector2(float(g[0]), float(g[1])) if g.size() >= 2 else Vector2.ZERO
		var next_dist := str(ed.get("district", ""))
		var next_bid := str(ed.get("building_id", ""))
		var next_bname := str(ed.get("building_name", ""))
		var box_v: Variant = ed.get("building_box", null)
		_last_hover_box = box_v if box_v is Array else []
		var changed := (
			next_pos.distance_squared_to(look_ground_pos) > 0.25
			or next_dist != look_district
			or next_bid != look_building_id
			or next_bname != look_building_name
		)
		if changed:
			look_ground_pos = next_pos
			look_district = next_dist
			look_building_id = next_bid
			look_building_name = next_bname
			notify_property_list_changed()


func _apply_lighting(view: Dictionary, delta: float) -> void:
	_sky_time += delta
	if not is_instance_valid(_sunlight) or not is_instance_valid(_env):
		return
	var live_dir := _vec3(view.get("dir", [-0.42, 0.71, 0.56])).normalized()
	if live_dir.length_squared() > 0.01:
		var cam := _get_editor_camera()
		var anchor := Vector3(cam.global_position.x, 0.0, cam.global_position.z) if cam != null else Vector3.ZERO
		_sunlight.look_at_from_position(anchor + live_dir * 80.0, anchor, Vector3.UP)
	var direct := _srgb(view.get("direct", [1.0, 0.92, 0.75]))
	var day := float(view.get("day", 1.0))
	var wet := float(view.get("wet", 0.0))
	var cloud := float(view.get("cloud", 0.0))
	var night := float(view.get("night", 0.0))
	var flash := float(view.get("flash", 0.0))
	_sunlight.light_color = direct
	_sunlight.light_energy = maxf(0.0, float(view.get("light", 1.8)))
	_sunlight.shadow_enabled = float(view.get("light", 1.8)) > 0.045

	var horizon := _vec3(view.get("horizon", [0.6, 0.8, 0.92]))
	var zenith := _vec3(view.get("top", [0.2, 0.45, 0.8]))
	var solar := _vec3(view.get("solar", [0.0, 1.0, 0.0]))
	var sky_climate := Vector4(day, cloud, night, flash)
	RenderingServer.global_shader_parameter_set("tide_key", live_dir * smoothstep(.0, 1.2, _sunlight.light_energy))
	RenderingServer.global_shader_parameter_set("tide_climate", Vector4(wet, day, cloud, 0.0))
	RenderingServer.global_shader_parameter_set("tide_sky_horizon", horizon)
	RenderingServer.global_shader_parameter_set("tide_sky_zenith", zenith)
	RenderingServer.global_shader_parameter_set("tide_sky_sun", solar)
	RenderingServer.global_shader_parameter_set("tide_sky_climate", sky_climate)
	RenderingServer.global_shader_parameter_set("tide_sky_phase", _sky_time)
	if is_instance_valid(_sky_material):
		_sky_material.set_shader_parameter("horizon", horizon)
		_sky_material.set_shader_parameter("zenith", zenith)
		_sky_material.set_shader_parameter("sun_dir", solar)
		_sky_material.set_shader_parameter("climate", sky_climate)
		_sky_material.set_shader_parameter("phase", _sky_time)

	var ambient := _srgb(view.get("ambient", [1.0, 0.87, 0.73])).lerp(_srgb(view.get("hemi", [1.0, 0.9, 0.86])), 0.44)
	_env.ambient_light_color = ambient
	_env.ambient_light_energy = view.get("ambientEnergy", .48)
	_env.tonemap_exposure = view.get("exposure", 1.05)
	_env.fog_enabled = show_fog and float(view.get("density", 0.0)) > 0.0001
	_env.fog_light_color = _srgb(view.get("fog", [0.6, 0.8, 0.92])).lerp(Color("#9edbdc"), 0.19 * day)
	_env.fog_density = maxf(0.0, float(view.get("density", 0.0)) * 0.2)


func _populate_bookmarks() -> void:
	if _bookmarks_updated or not is_instance_valid(_runtime):
		return
	var raw: String = _runtime.map_data()
	if raw.is_empty():
		return
	var data: Variant = JSON.parse_string(raw)
	if not data is Dictionary:
		return
	var holder := get_node_or_null("RegionBookmarks")
	if holder == null:
		return
	_bookmarks_updated = true
	if data.has("marina") and data.marina is Dictionary:
		var m: Dictionary = data.marina
		var mx := float(m.get("axis", 1290.0))
		var mz := float(m.get("south", 630.0))
		_move_bookmark(holder, "帆影码头_海港商场", Vector3(mx, 8.0, mz))
	if data.has("airport") and data.airport is Dictionary:
		var a: Dictionary = data.airport
		var b: Dictionary = a.get("building", {})
		if b.has("x") and b.has("z"):
			_move_bookmark(holder, "白帆机场T1", Vector3(float(b.x), 8.0, float(b.z)))
		elif a.has("a") and a.a is Array and a.a.size() >= 2:
			_move_bookmark(holder, "白帆机场T1", Vector3(float(a.a[0]), 8.0, float(a.a[1])))
	if data.has("mapLabels") and data.mapLabels is Array:
		for item in data.mapLabels:
			if item is Array and item.size() >= 3:
				var label := str(item[2])
				if label == "清岬岛":
					_move_bookmark(holder, "清岬岛", Vector3(float(item[0]), 8.0, float(item[1])))
				elif label == "主城":
					_move_bookmark(holder, "市中心", Vector3(float(item[0]), 12.0, float(item[1])))


func _move_bookmark(holder: Node, node_name: String, pos: Vector3) -> void:
	var n := holder.get_node_or_null(node_name)
	if n is Node3D:
		n.position = pos


func _create_slot_for_current_building() -> void:
	if look_building_id.is_empty():
		push_warning("[MapPreview] 当前视角中心没有对准任何原版建筑，请先把 3D 视口中心对准想替换的建筑。")
		return
	var overlay := get_node_or_null("WorldOverlay")
	if overlay == null:
		push_warning("[MapPreview] 场景中找不到 WorldOverlay 节点。")
		return
	var slot := BuildingSlot.new()
	var safe_name := look_building_id.replace("-", "_")
	slot.name = "Slot_" + safe_name
	slot.replace_building_id = look_building_id
	if _last_hover_box.size() >= 5:
		var bx := float(_last_hover_box[0])
		var bz := float(_last_hover_box[1])
		var bw := float(_last_hover_box[2])
		var bd := float(_last_hover_box[3])
		var floors := maxf(1.0, float(_last_hover_box[4]))
		slot.position = Vector3(bx + bw * 0.5, 0.0, bz + bd * 0.5)
		slot.footprint_size = Vector3(bw, floors * 3.2, bd)
		slot.show_guide_box = true
	else:
		slot.position = Vector3(look_ground_pos.x, 0.0, look_ground_pos.y)
	overlay.add_child(slot)
	var edited_root := get_tree().edited_scene_root
	if edited_root != null:
		# 如果 WorldOverlay 是独立场景实例，仍可将节点设为当前编辑场景的子节点或提示直接编辑 world_overlay.tscn
		slot.owner = edited_root
	print("[MapPreview] 已创建替换槽位 ", slot.name, " -> 隐藏原建筑 ", look_building_id, " (", look_building_name, ")，可直接把 Blender .glb 拖到该节点下。摆完后勾选检查器里的 Save Overlay To Game 即可同步到正式游戏。")
	var ei := _get_editor_interface()
	if ei != null and ei.has_method("edit_node"):
		ei.call("edit_node", slot)


func _save_world_overlay() -> void:
	var overlay := get_node_or_null("WorldOverlay")
	if overlay == null:
		push_warning("[MapPreview] 场景中找不到 WorldOverlay 节点。")
		return
	var prev_owners: Dictionary = {}
	_assign_pack_owners(overlay, overlay, prev_owners)
	var packed := PackedScene.new()
	var pack_err := packed.pack(overlay)
	for n in prev_owners:
		if is_instance_valid(n):
			n.owner = prev_owners[n]
	if pack_err != OK:
		push_error("[MapPreview] 打包 world_overlay.tscn 失败: " + str(pack_err))
		return
	var save_err := ResourceSaver.save(packed, "res://world_overlay.tscn")
	if save_err != OK:
		push_error("[MapPreview] 保存 world_overlay.tscn 失败: " + str(save_err))
		return
	status = "已将 WorldOverlay 保存到 world_overlay.tscn（主游戏立即生效）"
	notify_property_list_changed()
	print("[MapPreview] 已保存 res://world_overlay.tscn")


func _assign_pack_owners(node: Node, new_owner: Node, prev_owners: Dictionary) -> void:
	for child in node.get_children():
		if child.name.begins_with("_"):
			continue
		prev_owners[child] = child.owner
		child.owner = new_owner
		# 已经是从外部场景（如 Blender .glb）实例化的节点，不覆盖其内部子节点的 owner
		if child.scene_file_path.is_empty():
			_assign_pack_owners(child, new_owner, prev_owners)


func _get_editor_interface() -> Object:
	if Engine.has_singleton(&"EditorInterface"):
		return Engine.get_singleton(&"EditorInterface")
	return null


func _get_editor_camera() -> Camera3D:
	var ei := _get_editor_interface()
	if ei == null or not ei.has_method("get_editor_viewport_3d"):
		return null
	var vp: SubViewport = ei.call("get_editor_viewport_3d", 0)
	if vp == null:
		return null
	return vp.get_camera_3d()


func _get_editor_viewport_size() -> Vector2:
	var ei := _get_editor_interface()
	if ei == null or not ei.has_method("get_editor_viewport_3d"):
		return Vector2(1280.0, 720.0)
	var vp: SubViewport = ei.call("get_editor_viewport_3d", 0)
	if vp == null:
		return Vector2(1280.0, 720.0)
	return Vector2(vp.size)


func _vec3(a: Variant) -> Vector3:
	if a is Array and a.size() >= 3:
		return Vector3(float(a[0]), float(a[1]), float(a[2]))
	return Vector3.ZERO


func _srgb(a: Variant) -> Color:
	if a is Array and a.size() >= 3:
		return Color(float(a[0]), float(a[1]), float(a[2])).linear_to_srgb()
	return Color.WHITE
