extends Node3D

const Stage = preload("res://runtime/stage.gd")
const PREFS = "user://settings.json"
var runtime
var stage
var interface
var sound_player: AudioStreamPlayer
var playback
var snapshot: Dictionary = {}
var commands: Array = []
var inspect_mode = false
var portrait_mode = false
var verify_mode = false
var release_check = false
var rt_waiting = false
var rt_active = false
var rt_ready_frames = 0
var rt_started = 0
var rt_notice_until = 0
var rt_instances = -1
var rt_pending = -1
var benchmark = false
var no_pointer = false
var editor_session = false
var halted = false
var loading = true
var script_frame = 0
var diagnostic
var splash
var input_size = Vector2(1360,850)
var last_mode = ""
var ui_layer: CanvasLayer
var last_prefs = ""
var active_fingers: Dictionary = {}
var render_ms = 0.0
var dynamics_ms = 0.0
var ui_ms = 0.0
var environment_ms = 0.0
var pointer_was_locked = false
var last_world: Dictionary = {}
var physics_world
var cold_start = 0
var preparing = false
var load_progress = 0
var requested_start = false
var reported_warnings: Array = []

func _ready() -> void:
	cold_start = Time.get_ticks_msec()
	process_mode = Node.PROCESS_MODE_ALWAYS
	var args = OS.get_cmdline_user_args()
	editor_session = OS.has_feature("editor")
	inspect_mode = args.has("--boot-inspect") and editor_session
	portrait_mode = args.has("--portraits") and editor_session
	verify_mode = args.has("--verify") and editor_session
	benchmark = args.has("--benchmark") and editor_session
	release_check = args.has("--release-check")
	no_pointer = inspect_mode or portrait_mode or verify_mode or benchmark or release_check
	get_window().title = "鼠害理赔案    Shitty Mouse"
	if not portrait_mode:
		get_window().min_size = Vector2i(640,480)
	if not no_pointer and DisplayServer.get_name() != "headless":
		get_window().content_scale_factor = maxf(1., DisplayServer.screen_get_scale())
		var usable = DisplayServer.screen_get_usable_rect()
		var wanted = Vector2i(Vector2(1360,850) * get_window().content_scale_factor)
		get_window().size = wanted.min(usable.size-Vector2i(44,78))
		get_window().position = usable.position + (usable.size-get_window().size)/2
	Engine.max_fps = 120
	ui_layer = CanvasLayer.new()
	ui_layer.layer = 5
	add_child(ui_layer)
	if not no_pointer or release_check:
		splash = load("res://ui/loading.gd").new()
		ui_layer.add_child(splash)
		splash.finished.connect(_open_title)
	stage = Stage.new()
	add_child(stage)
	if stage.rtx_limit()==2:
		rt_instances = ClassDB.class_get_integer_constant("Viewport","RENDER_INFO_RT_TLAS_INSTANCES")
		rt_pending = ClassDB.class_get_integer_constant("Viewport","RENDER_INFO_RT_PENDING_SURFACES")
	if release_check and args.has("--check-rtx"):
		if stage.rtx_limit() < 2:
			push_error("DLSS + path tracing unavailable")
			get_tree().quit(1)
			return
		stage.graphics={"rtx":2,"scale":67}
	get_viewport().size_changed.connect(_resized)
	_resized()
	await get_tree().process_frame
	await get_tree().process_frame
	_boot()

func _resized() -> void:
	input_size = get_viewport().get_visible_rect().size
	if runtime and not halted:
		commands.append(["resize",int(input_size.x),int(input_size.y)])

func _boot() -> void:
	if not ClassDB.class_exists(&"TideRuntime"):
		_fail("TideRuntime 加载失败。请确认平台与游戏包匹配，解压完整目录后启动。")
		return
	runtime = ClassDB.instantiate(&"TideRuntime")
	add_child(runtime)
	var prefs = "{}"
	if not no_pointer and FileAccess.file_exists(PREFS):
		var loaded = FileAccess.get_file_as_string(PREFS)
		if JSON.parse_string(loaded) is Dictionary:
			prefs = loaded
	var raw = runtime.boot(prefs,int(input_size.x),int(input_size.y),DisplayServer.is_touchscreen_available(),verify_mode or inspect_mode or benchmark)
	if raw.is_empty():
		_fail(runtime.last_error())
		return
	snapshot = JSON.parse_string(raw)
	print("[Tide] 运行环境已加载  ",Time.get_ticks_msec()-cold_start," ms")
	if not no_pointer or verify_mode or benchmark:
		_setup_sound()
	loading = false
	if portrait_mode:
		commands.append(["photo",0])
	elif inspect_mode:
		commands.append(["init"])
		commands.append(["start"])
	else:
		var scene_script = load("res://ui/game_ui.gd")
		if scene_script == null or not scene_script.can_instantiate():
			_fail("无法加载界面")
			return
		interface = scene_script.new()
		ui_layer.add_child(interface)
		interface.setup(self)
		interface.present(snapshot)
		if splash:
			# The menu is already drawn behind the poster. One input may
			# reveal it, but must never also start a round or change heroes.
			interface.set_process_input(false)
			interface.set_process(false)
			splash.can_enter = true
		preparing = true
		runtime.prepare_world()
		if verify_mode or benchmark:
			diagnostic = load("res://runtime/verify.gd").new()
			add_child(diagnostic)
			diagnostic.setup(self,benchmark)

func _open_title() -> void:
	splash = null
	interface.set_process_input(true)
	interface.set_process(true)
	interface.queue_redraw()

func _setup_sound() -> void:
	sound_player = AudioStreamPlayer.new()
	var stream = AudioStreamGenerator.new()
	stream.mix_rate = 32000.0
	stream.buffer_length = .105
	sound_player.stream = stream
	add_child(sound_player)
	sound_player.play()
	playback = sound_player.get_stream_playback()

func _fail(message: String) -> void:
	halted = true
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	print("[Tide] STOP  ",message)
	if splash:
		splash.hide()
		splash.queue_free()
		splash = null
	if interface:
		interface.hide()
	var failure = Label.new()
	ui_layer.add_child(failure)
	failure.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	failure.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	failure.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	failure.modulate = Color("#ffca46")
	failure.add_theme_font_size_override("font_size",20)
	failure.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	failure.text = message
	if no_pointer:
		get_tree().quit(2)

func _send(events: Array,dt: float) -> Dictionary:
	var start = Time.get_ticks_usec()
	var raw = runtime.tick(dt,JSON.stringify(events) if not events.is_empty() else "[]")
	render_ms = float(Time.get_ticks_usec()-start)/1000.0
	if raw.is_empty():
		_fail(runtime.last_error())
		return {}
	var data = JSON.parse_string(raw)
	if not data is Dictionary:
		_fail("游戏状态解析失败")
		return {}
	return data

func enqueue(event: Array) -> void:
	if preparing and event[0] in ["hero","visual","camera","resize"]:
		for i in range(commands.size()-1,-1,-1):
			var pending = commands[i]
			if pending[0] == event[0] and (event[0] in ["hero","resize"] or pending[1]==event[1]):
				commands.remove_at(i)
				break
	if event[0] == "start":
		if requested_start:
			return
		requested_start = true
	if preparing and interface:
		interface.preview_option(event)
	if preparing and requested_start and event[0] != "start" and not commands.is_empty() and commands.back()[0] == "start":
		commands.insert(commands.size()-1,event)
	else:
		commands.append(event)

func _rt_stat(stat: int) -> int:
	return get_viewport().get_render_info(Viewport.RENDER_INFO_TYPE_VISIBLE,stat)

# Render the submitted world without advancing the simulation while hit groups
# are missing. Allow six complete frames for ray reconstruction to settle.
func _rt_loading() -> bool:
	if not rt_active:
		return false
	var count = _rt_stat(rt_instances)
	if not rt_waiting and count>0:
		return false
	if not rt_waiting:
		_begin_rt_load()
	var pending = _rt_stat(rt_pending)
	rt_ready_frames = rt_ready_frames+1 if count>0 and pending==0 else 0
	if rt_ready_frames<6:
		if Time.get_ticks_msec()-rt_started<15000 or rt_ready_frames>0:
			return true
		push_warning("Path tracing stalled (%d instances, %d pending). Using DLSS."%[count,pending])
		stage.graphics.rtx=1
		stage.last_quality=-1
		interface.video.rtx=1
		rt_active=false
		rt_notice_until=Time.get_ticks_msec()+5000
	else:
		print("[Tide] RTX ready: ",count," instances, ",Time.get_ticks_msec()-rt_started," ms")
	rt_waiting=false
	interface.queue_redraw()
	return false

func _begin_rt_load() -> void:
	rt_started=Time.get_ticks_msec()
	rt_ready_frames=0
	rt_waiting=true
	interface.queue_redraw()

func _process(dt: float) -> void:
	if loading or halted or runtime == null:
		return
	if _rt_loading():
		return
	if interface:
		interface.flush_input()
	if preparing:
		var value = runtime.load_progress()
		if value != load_progress:
			load_progress = value
			if splash:
				splash.target = value
			if interface and requested_start:
				interface.queue_redraw()
		if value < 100:
			return
		preparing = false
		if not runtime.last_error().is_empty():
			_fail(runtime.last_error())
			return
		commands.push_front(["init"])
		if interface:
			interface.queue_redraw()
	if release_check and splash:
		return
	script_frame += 1
	if release_check:
		if script_frame == 2:
			commands.append(["start","airport"])
		elif script_frame == 8 or script_frame == 14:
			commands.append(["map"])
	if diagnostic:
		diagnostic.before_frame()
	if commands.is_empty() and snapshot.mode == "title" and not no_pointer and not snapshot.get("note"):
		if playback:
			runtime.mix_audio(playback)
		return
	if physics_world and snapshot.mode == "play":
		var physical = physics_world.feedback()
		if physical:
			commands.push_front(physical)
	var events = commands
	commands = []
	var step = 1.0/60.0 if inspect_mode or verify_mode or benchmark else dt
	var info = _send(events,step)
	if halted:
		return
	snapshot = info
	var timer = Time.get_ticks_usec()
	if info.has("env"): 
		last_world = info.env
		stage.present(info.env,int(info.quality),info.scale,step)
	environment_ms = (Time.get_ticks_usec()-timer)*.001
	timer = Time.get_ticks_usec()
	if info.has("physics"): 
		if not physics_world:
			physics_world = preload("res://runtime/physics.gd").new()
			add_child(physics_world)
		physics_world.particle_quality = stage.graphics.get("fx",-1)
		physics_world.sync(info.physics,info.quality,step)
	elif physics_world:
		physics_world.suspend(true)
	dynamics_ms = (Time.get_ticks_usec()-timer)*.001
	if info.has("prefs") and not no_pointer:
		_persist(info.prefs)
	if info.has("warnings"):
		reported_warnings.append_array(info.warnings)
	if playback:
		runtime.mix_audio(playback)
	timer = Time.get_ticks_usec()
	if interface:
		interface.present(info)
		var tracing = rt_instances>=0 and info.mode=="play" and stage.env.get("pathtracing_enabled")
		if tracing and not rt_active:
			_begin_rt_load()
		rt_active=tracing
	ui_ms = (Time.get_ticks_usec()-timer)*.001
	if not no_pointer:
		var capture = info.mode == "play" and info.locked and not info.city.map and not info.city.picker
		if capture != pointer_was_locked:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if capture else Input.MOUSE_MODE_VISIBLE
			pointer_was_locked = capture
	if info.mode != last_mode:
		if info.mode != "title" or not preparing:
			requested_start = false
		last_mode = info.mode
		print("[Tide] ",last_mode,"  ",Time.get_ticks_msec()-cold_start," ms  ",runtime.metrics())
	if inspect_mode and script_frame == 4:
		if DisplayServer.get_name() != "headless":
			await RenderingServer.frame_post_draw
			get_viewport().get_texture().get_image().save_png("res://verification/initial.png")
		print("[Tide] ",JSON.stringify(info.get("hud")),"  ",JSON.stringify(runtime.metrics()))
		print("[Tide] 城市地图数据  ",runtime.map_data().length())
		get_tree().quit(0)
	if portrait_mode and script_frame % 6 == 4:
		var index = int(script_frame/6)
		await RenderingServer.frame_post_draw
		var filename = "res://ui/%s.png" % ["rat","capybara","hamster"][index]
		var image = get_viewport().get_texture().get_image()
		var err = image.save_png(filename)
		if err != OK:
			_fail("无法保存 "+filename)
			return
		print("[Tide] 角色 ",filename,"  ",image.get_size())
		if index >= 2:
			halted = true
			get_tree().quit()
		else:
			commands.append(["photo",index+1])
	if diagnostic:
		diagnostic.after_frame()
	if release_check and script_frame == 18:
		var p = info.get("hud",{}).get("player",[])
		var ok = info.mode=="play" and p.size()>=2 and p[0]>1000 and p[1]>375 and reported_warnings.is_empty() and interface!=null and physics_world!=null
		if OS.get_cmdline_user_args().has("--check-rtx"):
			var count = _rt_stat(rt_instances)
			var pending = _rt_stat(rt_pending)
			print("[Tide] RTX TLAS instances: ",count," pending: ",pending)
			ok = ok and rt_active and pending==0 and count>0 and int(get_viewport().scaling_3d_mode)==stage.dlss_mode
		print("[Tide] Release ", "PASS" if ok else "FAIL", "  ", p, "  ", reported_warnings)
		get_tree().quit(0 if ok else 1)

func _persist(state: Dictionary) -> void:
	var content = JSON.stringify(state)
	if last_prefs == content:
		return
	var file = FileAccess.open(PREFS+".tmp",FileAccess.WRITE)
	if not file:
		push_warning("无法创建本机设置")
		return
	file.store_string(content)
	file.close()
	if DirAccess.rename_absolute(ProjectSettings.globalize_path(PREFS+".tmp"),ProjectSettings.globalize_path(PREFS)) == OK:
		last_prefs = content

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT and not no_pointer and not loading and not halted:
		enqueue(["blur"])
		active_fingers.clear()
		if interface:
			interface.cancel_input()
	if what == NOTIFICATION_WM_CLOSE_REQUEST:
		get_tree().quit()

func _exit_tree() -> void:
	if not no_pointer:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if sound_player:
		sound_player.stop()
		sound_player.stream=null
		playback=null
	if is_instance_valid(runtime):
		runtime.shutdown()
