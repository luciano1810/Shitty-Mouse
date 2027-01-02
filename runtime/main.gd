extends Node3D

const Stage = preload("res://runtime/stage.gd")
const Music = preload("res://runtime/music.gd")
const EFFECT_RATE := 32000.0
const TV_LEVEL := 0.21
const PREFS = "user://settings.json"
var runtime
var stage
var overlay
var interface
var sound_player: AudioStreamPlayer
var music_player: Music
var launch_player: AudioStreamPlayer
var sound_reverb: AudioEffectReverb
var sound_room_blend: float = -1.0
var next_score_sync := 0
var audio_capacity := 0
var tv_player: AudioStreamPlayer
var tv_panner: AudioEffectPanner
var tv_gain: float = 0.0
var tv_pan: float = 0.0
var tv_thread: Thread
var tv_mutex: Mutex = Mutex.new()
var tv_pending_stream: AudioStreamWAV = null
var tv_busy: bool = false
var tv_discard := false
var tv_queued_text: String = ""
var tv_queued_breaking: bool = false
var playback
var snapshot: Dictionary = {}
var commands: Array = []
var inspect_mode = false
var portrait_mode = false
var portrait_index = 0
var portrait_wait = 0
var portrait_busy = false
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
var action_rate := 1.0
var sent_reduced_motion := false

# 只对场景物理应用慢速。输入、菜单、音乐和 JS 的真实时间不重复缩放。
func _set_action_rate(rate: float) -> void:
	if rate != action_rate:
		Engine.time_scale *= rate / action_rate
		action_rate = rate

var loading = true
var script_frame = 0
var deferred_map_dt := 0.0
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
enum LaunchStage {
	IDLE,
	PRESENT,
	WAIT_PREPARE,
	PREP_PSO,
	START_WORLD,
	START_AI,
	WARM_WORLD,
	FADE_OUT,
}
var cold_start = 0
var preparing = false
var pso_warm_stage = 0
var load_progress = 0
var requested_start = false
var launch_stage: int = LaunchStage.IDLE
var launch_kind = ""
var launch_origin = "home"
var launch_progress = 0.0
var launch_target = 0.0
var launch_label = ""
var launch_alpha = 0.0
var launch_frames = 0
var launch_elapsed = 0.0
var reported_warnings: Array = []

func _ready() -> void:
	cold_start = Time.get_ticks_msec()
	process_mode = Node.PROCESS_MODE_ALWAYS
	Input.use_accumulated_input = false
	if DisplayServer.has_feature(DisplayServer.FEATURE_IME):
		DisplayServer.window_set_ime_active(false)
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
	overlay = get_node_or_null("WorldOverlay")
	if overlay:
		overlay.visible = not portrait_mode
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
	if snapshot.has("prefs") and not no_pointer:
		_persist(snapshot.prefs)
	print("[Tide] 运行环境已加载  ",Time.get_ticks_msec()-cold_start," ms")
	if not no_pointer and runtime.has_method(&"set_game_input"):
		runtime.set_game_input(true)
	if not no_pointer or verify_mode or benchmark:
		_setup_sound()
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
	loading = false

func _open_title() -> void:
	splash = null
	interface.set_process_input(true)
	interface.set_process(true)
	interface.queue_redraw()

func _setup_sound() -> void:
	# The title, live effects and TV share headroom even at maximum sliders.
	if AudioServer.get_bus_index("TideOutput") == -1:
		AudioServer.add_bus()
		var output := AudioServer.bus_count - 1
		AudioServer.set_bus_name(output, "TideOutput")
		var limiter := AudioEffectHardLimiter.new()
		limiter.ceiling_db = -1.0
		limiter.release = 0.16
		AudioServer.add_bus_effect(output, limiter)
	var bus_idx = AudioServer.get_bus_index("TideMix")
	if bus_idx == -1:
		AudioServer.add_bus()
		bus_idx = AudioServer.bus_count - 1
		AudioServer.set_bus_name(bus_idx, "TideMix")
		AudioServer.set_bus_send(bus_idx, "TideOutput")
		var eq = AudioEffectEQ6.new()
		eq.set_band_gain_db(0, 0.0)
		eq.set_band_gain_db(1, 1.4)
		eq.set_band_gain_db(2, 0.8)
		eq.set_band_gain_db(3, -0.4)
		eq.set_band_gain_db(4, -2.2)
		eq.set_band_gain_db(5, -1.4)
		AudioServer.add_bus_effect(bus_idx, eq)
		sound_reverb = AudioEffectReverb.new()
		sound_reverb.room_size = 0.24
		sound_reverb.damping = 0.54
		sound_reverb.spread = 0.85
		sound_reverb.hipass = 0.18
		sound_reverb.dry = 0.94
		sound_reverb.wet = 0.06
		AudioServer.add_bus_effect(bus_idx, sound_reverb)
		var comp = AudioEffectCompressor.new()
		comp.threshold = -8.0
		comp.ratio = 2.4
		comp.attack_us = 12000.0
		comp.release_ms = 140.0
		comp.gain = 1.2
		AudioServer.add_bus_effect(bus_idx, comp)
	sound_player = AudioStreamPlayer.new()
	sound_player.bus = &"TideMix"
	var stream = AudioStreamGenerator.new()
	stream.mix_rate_mode = AudioStreamGenerator.MIX_RATE_CUSTOM
	stream.mix_rate = EFFECT_RATE
	# Cover one whole device callback and two 8 ms producer blocks without
	# imposing a large fixed delay on low-latency outputs.
	var period := AudioServer.get_time_since_last_mix() + AudioServer.get_time_to_next_mix()
	stream.buffer_length = clampf(period + .016, .030, .2)
	sound_player.stream = stream
	add_child(sound_player)
	sound_player.play()
	playback = sound_player.get_stream_playback()
	audio_capacity = playback.get_frames_available()
	runtime.start_audio(playback)
	if not no_pointer:
		music_player = Music.new()
		music_player.bus = &"TideOutput"
		add_child(music_player)
		launch_player = AudioStreamPlayer.new()
		launch_player.bus = &"TideMix"
		launch_player.stream = preload("res://runtime/launch.wav")
		add_child(launch_player)
	_setup_tv_audio()

func _stop_sound() -> void:
	if is_instance_valid(runtime) and playback:
		runtime.stop_audio()
	if sound_player:
		sound_player.stop()
		sound_player.stream = null
		playback = null
	if music_player:
		music_player.stop()
	if launch_player:
		launch_player.stop()

func _setup_tv_audio() -> void:
	if no_pointer:
		return
	var tv_bus = AudioServer.get_bus_index("TideTV")
	if tv_bus == -1:
		AudioServer.add_bus()
		tv_bus = AudioServer.bus_count - 1
		AudioServer.set_bus_name(tv_bus, "TideTV")
		AudioServer.set_bus_send(tv_bus, "TideOutput")
		# Real living-room TV speaker tone (rolls off sub-bass & harsh sibilance)
		var eq = AudioEffectEQ6.new()
		eq.set_band_gain_db(0, -10.0)
		eq.set_band_gain_db(1, -5.0)
		eq.set_band_gain_db(2, 1.0)
		eq.set_band_gain_db(3, 1.5)
		eq.set_band_gain_db(4, -2.5)
		eq.set_band_gain_db(5, -7.0)
		AudioServer.add_bus_effect(tv_bus, eq)
		tv_panner = AudioEffectPanner.new()
		tv_panner.pan = 0.0
		AudioServer.add_bus_effect(tv_bus, tv_panner)
	tv_player = AudioStreamPlayer.new()
	tv_player.bus = &"TideTV"
	tv_player.volume_db = -80.0
	add_child(tv_player)

func _tv_synth_worker(text: String) -> void:
	# 跨平台程序化电视新闻音频：三音新闻快讯提示音 + 卡通电台播音嘀咕声（替代 macOS 机械 say）
	var sr := 22050
	var is_breaking := text.contains("快讯") or text.contains("突发") or text.contains("紧急") or text.contains("！")
	var syllables := clampi(int(text.length() * 0.42), 5, 16)
	var chime_dur := 0.42
	var total_dur := chime_dur + 0.12 + float(syllables) * 0.125 + 0.18
	var total_samples := int(total_dur * sr)
	var pcm := PackedByteArray()
	pcm.resize(total_samples * 2)
	var chime_notes := [784.0, 987.77, 1174.66] if is_breaking else [523.25, 659.25, 783.99]
	var seed_val := int(abs(text.hash())) % 10000
	# 1) 三音电台快讯提示音
	for n in 3:
		var t0 := float(n) * 0.12
		var f := float(chime_notes[n])
		var dur := 0.18 if n < 2 else 0.26
		var i0 := int(t0 * sr)
		var i1 := mini(total_samples, int((t0 + dur) * sr))
		for i in range(i0, i1):
			var lt := float(i - i0) / float(sr)
			var env := minf(1.0, lt / 0.008) * exp(-lt * 11.5) * minf(1.0, (dur - lt) / .018)
			var s := (sin(TAU * f * lt) * 0.72 + sin(TAU * f * 2.0 * lt) * 0.19) * env * 0.26
			var prev := pcm.decode_s16(i * 2)
			pcm.encode_s16(i * 2, clampi(prev + int(s * 32767.0), -32768, 32767))
	# 2) 卡通播音员节奏嘀咕声（双共振峰感，随文本哈希起伏）
	var cursor := chime_dur + 0.10
	for k in syllables:
		seed_val = (seed_val * 1103515245 + 12345) & 0x7fffffff
		var base_f := (250.0 if is_breaking else 210.0) + float(seed_val % 145)
		var syl_dur := 0.072 + float((seed_val >> 8) % 35) * 0.001
		var gap := 0.028 + (0.045 if (k % 4 == 3) else 0.0)
		var i0 := int(cursor * sr)
		var i1 := mini(total_samples, int((cursor + syl_dur) * sr))
		var glide := 1.0 + (float((seed_val >> 16) % 21) - 10.0) * 0.012
		var phase := 0.0
		for i in range(i0, i1):
			var lt := float(i - i0) / float(sr)
			var u := lt / maxf(0.001, syl_dur)
			var freq := lerpf(base_f, base_f * glide, u)
			phase += TAU * freq / float(sr)
			var env := sin(PI * u) * (1.0 - 0.18 * u)
			var voice := (sin(phase) * 0.58 + sin(phase * 2.0) * 0.28 + sin(phase * 3.0) * 0.14) * env * 0.28
			var prev := pcm.decode_s16(i * 2)
			pcm.encode_s16(i * 2, clampi(prev + int(voice * 32767.0), -32768, 32767))
		cursor += syl_dur + gap
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sr
	wav.stereo = false
	wav.data = pcm
	tv_mutex.lock()
	tv_pending_stream = wav
	tv_busy = false
	tv_mutex.unlock()

func _process_tv(info: Dictionary, step: float) -> void:
	if not tv_player:
		return
	var playing_mode = info.get("mode", "") == "play"
	var muted = bool(info.get("speech_mute", false))
	if not playing_mode:
		tv_player.stream_paused = true
		if info.get("mode", "") == "title" or info.get("mode", "") == "over":
			tv_player.stop()
			tv_discard = true
			tv_queued_text = ""
			tv_queued_breaking = false
			tv_gain = 0.0
			tv_player.volume_db = -80.0
		return
	tv_player.stream_paused = false
	var tv_info = info.get("tv", null)
	var target_gain := 0.0
	var target_pan := 0.0
	if not muted and tv_info is Dictionary:
		target_gain = clampf(float(tv_info.get("gain", 0.0)), 0.0, 1.0)
		target_pan = clampf(float(tv_info.get("pan", 0.0)), -1.0, 1.0)
		var mix: Dictionary = info.get("music", {})
		if mix.get("chase", 0.0) > 0.0 or mix.get("sneak", 0.0) > .9:
			target_gain *= .66
		var want_text := str(tv_info.get("text", "")).strip_edges()
		var breaking := bool(tv_info.get("breaking", false))
		if not want_text.is_empty():
			tv_queued_text = want_text
			tv_queued_breaking = breaking
	if target_gain <= 0.01:
		if tv_info is Dictionary and tv_info.get("off", false):
			tv_player.stop()
			tv_gain = 0.0
		tv_queued_text = ""
		tv_queued_breaking = false
		tv_discard = true
	# Let an interrupted bulletin fall below the new chime before swapping
	# streams. Discard synthesis that finished after leaving the room or run.
	tv_mutex.lock()
	var busy_now := tv_busy
	var ready_wav := tv_pending_stream
	var replacing := not tv_discard and ready_wav != null and tv_player.playing and tv_gain > .008
	if not replacing:
		tv_pending_stream = null
	tv_mutex.unlock()
	if replacing:
		target_gain = 0.0
	elif ready_wav and not tv_discard:
		tv_thread.wait_to_finish()
		tv_player.stream = ready_wav
		tv_player.play()
	elif not tv_queued_text.is_empty() and not busy_now and (tv_queued_breaking or not tv_player.playing):
		var next_text := tv_queued_text
		tv_queued_text = ""
		tv_queued_breaking = false
		tv_discard = false
		if tv_thread and tv_thread.is_started():
			tv_thread.wait_to_finish()
		tv_mutex.lock()
		tv_busy = true
		tv_mutex.unlock()
		tv_thread = Thread.new()
		tv_thread.start(_tv_synth_worker.bind(next_text))
	var rate := 8.5 if target_gain < tv_gain else 6.5
	tv_gain = lerpf(tv_gain, target_gain, 1.0 - exp(-step * (46.0 if replacing else rate)))
	tv_pan = lerpf(tv_pan, target_pan, 1.0 - exp(-step * 10.0))
	if tv_panner:
		tv_panner.pan = tv_pan
	# Let the room emerge over the first bar. Even at the speaker, news
	# stays behind the score and the player's short action cues.
	var entrance := smoothstep(.4, Music.BAR, float(info.get("time", 0.0)))
	tv_player.volume_linear = 0.0 if muted else tv_gain * TV_LEVEL * entrance

func _fail(message: String) -> void:
	_set_action_rate(1.)
	halted = true
	_stop_sound()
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

var sent_rt_lighting := false

func _send(events: Array,dt: float) -> Dictionary:
	var traced: bool = stage != null and stage.graphics.get("rtx",0)==2 and stage.rtx_limit()==2
	if traced != sent_rt_lighting:
		events.push_front(["rt_lighting",traced])
		sent_rt_lighting = traced
	# Stingers use the same swung beat as the recording. Refresh after stalls
	# and periodically to correct for the simulation's clamped clock.
	var now := Time.get_ticks_msec()
	if music_player and music_player.playing and (now >= next_score_sync or dt >= 0.1):
		var queued := float(audio_capacity - playback.get_frames_available()) / EFFECT_RATE
		events.push_front(["score_clock", music_player.get_playback_position() + queued])
		next_score_sync = now + 300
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

func launch_active() -> bool:
	return launch_stage != LaunchStage.IDLE

func launch_blocking() -> bool:
	return launch_stage != LaunchStage.IDLE and launch_stage != LaunchStage.FADE_OUT

func _prepare_stage_text(pct: int) -> String:
	if pct < 20:
		return "正在生成潮湾市地形与道路网…"
	if pct < 45:
		return "正在构建街区建筑与白帆机场…"
	if pct < 75:
		return "正在布置室内家具与公共设施…"
	return "正在烘焙街区纹理与地图图集…"

func begin_launch(kind: String, origin: String = "home") -> void:
	if launch_stage != LaunchStage.IDLE:
		return
	if launch_player and interface and not interface.options.audio.muted:
		var levels: Dictionary = interface.options.audio
		launch_player.volume_linear = float(levels.master) * float(levels.ui)
		launch_player.play()
	launch_kind = kind
	launch_origin = origin
	launch_stage = LaunchStage.PRESENT
	launch_frames = 0
	launch_elapsed = 0.0
	launch_alpha = 1.0
	if kind == "start" and preparing:
		launch_target = clampf(load_progress * 0.50, 4.0, 50.0)
		launch_progress = launch_target
		launch_label = _prepare_stage_text(load_progress)
	else:
		launch_target = 26.0
		launch_progress = 18.0
		launch_label = "正在准备渲染管线…" if pso_warm_stage < 2 else "正在初始化街区场景与主角…"
	requested_start = true
	if interface:
		interface.cancel_input()
		if interface.pad:
			interface.pad._cancel(true)
		interface.queue_redraw()

func enqueue(event: Array) -> void:
	if launch_blocking() and event[0] in ["start","again","hero","panel","pause"]:
		return
	if preparing and event[0] in ["hero","visual","camera","resize"]:
		for i in range(commands.size()-1,-1,-1):
			var pending = commands[i]
			if pending[0] == event[0] and (event[0] in ["hero","resize"] or pending[1]==event[1]):
				commands.remove_at(i)
				break
	if event[0] == "start":
		if requested_start:
			return
		if not no_pointer:
			begin_launch("start", str(event[1]) if event.size() > 1 else "home")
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

func _advance_launch_ui(dt: float) -> void:
	if launch_stage == LaunchStage.IDLE:
		return
	launch_elapsed += minf(dt, 0.08)
	launch_progress = move_toward(launch_progress, launch_target, dt * 135.0)
	if launch_stage == LaunchStage.FADE_OUT:
		var reduced = stage and stage.reduced_motion
		launch_alpha = 0.0 if reduced else maxf(0.0, launch_alpha - dt / 0.26)
		if launch_alpha <= 0.001:
			launch_stage = LaunchStage.IDLE
			launch_alpha = 0.0
			requested_start = false
	if interface:
		interface.queue_redraw()

func _finish_prepare() -> bool:
	preparing = false
	if not runtime.last_error().is_empty():
		_fail(runtime.last_error())
		return false
	commands.push_front(["init"])
	if not portrait_mode and not inspect_mode and DisplayServer.get_name() != "headless" and pso_warm_stage == 0:
		var extra_mats: Array = []
		if not physics_world:
			physics_world = preload("res://runtime/physics.gd").new()
			add_child(physics_world)
			physics_world.suspend(true)
		extra_mats = physics_world.forms.prewarm()
		extra_mats.append_array(physics_world.fx.prewarm_materials())
		physics_world.fx.prewarm_begin()
		commands.append(["prewarm_pso"])
		stage.prewarm_begin(int(snapshot.get("quality", 2)), float(snapshot.get("scale", 1.0)), extra_mats)
		if interface and interface.atlas and not interface.atlas.ui:
			interface.atlas.build(interface)
		pso_warm_stage = 1
	if overlay and overlay.has_method("get_replaced_building_ids"):
		var replaced: PackedStringArray = overlay.get_replaced_building_ids()
		if not replaced.is_empty():
			var ids: Array = []
			for rid in replaced:
				ids.append(rid)
			commands.append(["replace_buildings", ids])
	if interface:
		interface.queue_redraw()
	return true

func _process(dt: float) -> void:
	dt /= action_rate
	if loading or halted or runtime == null:
		return
	if launch_stage != LaunchStage.IDLE:
		_advance_launch_ui(dt)
	if music_player and not splash:
		music_player.update_mix(dt, snapshot, interface.options.audio, launch_blocking())
	if _rt_loading():
		if launch_stage == LaunchStage.WARM_WORLD:
			launch_label = "正在准备光追场景与降噪管线…"
			launch_target = 96.0
		return
	if not no_pointer:
		Input.flush_buffered_events()
		if interface:
			interface.sync_mouse_capture()
	if interface:
		interface.flush_input()
	# Staged interactive launch: present each status label on screen BEFORE running heavy sync work.
	if launch_stage != LaunchStage.IDLE and launch_stage != LaunchStage.FADE_OUT:
		if launch_stage == LaunchStage.PRESENT:
			launch_frames += 1
			if launch_frames < 2:
				return
			launch_frames = 0
			if preparing:
				launch_stage = LaunchStage.WAIT_PREPARE
			elif pso_warm_stage < 2 and launch_kind == "start":
				launch_stage = LaunchStage.PREP_PSO
				launch_label = "正在准备渲染管线…"
				launch_target = 56.0
				launch_progress = maxf(launch_progress, 48.0)
			else:
				launch_stage = LaunchStage.START_WORLD
				launch_label = "正在初始化街区场景与主角…"
				launch_target = 68.0
				launch_progress = maxf(launch_progress, 58.0)
			return
		if launch_stage == LaunchStage.WAIT_PREPARE:
			var value = runtime.load_progress()
			if value != load_progress:
				load_progress = value
			launch_target = clampf(load_progress * 0.50, 4.0, 50.0)
			launch_label = _prepare_stage_text(load_progress)
			if load_progress < 100:
				return
			if not _finish_prepare():
				return
			launch_stage = LaunchStage.PREP_PSO
			launch_label = "正在准备渲染管线…"
			launch_target = 56.0
			launch_frames = 0
			return
		if launch_stage == LaunchStage.PREP_PSO:
			if launch_frames == 0:
				launch_frames = 1
				return
			if launch_frames == 1:
				if not commands.is_empty():
					var ev = commands
					commands = []
					var info_pre = _send(ev, 0.0)
					if halted:
						return
					snapshot = info_pre
				launch_frames = 2
				return
			if pso_warm_stage == 1:
				stage.prewarm_end()
				if physics_world and physics_world.fx:
					physics_world.fx.prewarm_end()
				pso_warm_stage = 2
			launch_stage = LaunchStage.START_WORLD
			launch_label = "正在初始化街区场景与主角…"
			launch_target = 68.0
			launch_progress = maxf(launch_progress, 60.0)
			launch_frames = 0
			return
		if launch_stage == LaunchStage.START_WORLD:
			if launch_frames == 0:
				launch_frames = 1
				return
			var cmd = ["start_world", launch_origin]
			commands.append(cmd)
			var ev = commands
			commands = []
			var info_w = _send(ev, 0.0)
			if halted:
				return
			snapshot = info_w
			launch_stage = LaunchStage.START_AI
			launch_label = "正在加载 NPC 与交通 AI…"
			launch_target = 82.0
			launch_progress = maxf(launch_progress, 74.0)
			launch_frames = 0
			return
		if launch_stage == LaunchStage.START_AI:
			if launch_frames == 0:
				launch_frames = 1
				return
			var info_ai = _send([["start_ai"]], 0.0)
			if halted:
				return
			snapshot = info_ai
			launch_stage = LaunchStage.WARM_WORLD
			launch_label = "正在同步物理碰撞与光影…"
			launch_target = 92.0
			launch_progress = maxf(launch_progress, 86.0)
			launch_frames = 0
			return
		if launch_stage == LaunchStage.WARM_WORLD:
			if launch_frames == 0:
				launch_frames = 1
				return
			# Fall through to the normal render/physics pipeline with dt=0 so the first
			# 3D scene & Jolt physics frames settle completely behind the loading screen.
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
		if not _finish_prepare():
			return
	if release_check and splash:
		return
	# Both views can draw from the last snapshot. Present the click before the
	# next world tick, without postponing commands or two ticks in a row.
	if interface and interface.map_view_pending:
		interface.map_view_pending = false
		if interface.modal == "map" and commands.is_empty() and deferred_map_dt == 0.0 and not launch_active():
			deferred_map_dt = dt
			return
	dt += deferred_map_dt
	deferred_map_dt = 0.0
	script_frame += 1
	if release_check:
		if script_frame == 2:
			commands.append(["start","airport"])
		elif script_frame == 8 or script_frame == 14:
			commands.append(["map"])
	if diagnostic:
		diagnostic.before_frame()
	if pso_warm_stage == 1 and script_frame > 1:
		stage.prewarm_end()
		if physics_world and physics_world.fx:
			physics_world.fx.prewarm_end()
		if snapshot.get("mode", "title") == "title" and not commands.any(func(c): return c is Array and c.size() > 0 and c[0] == "start"):
			commands.push_front(["prewarm_clear"])
		pso_warm_stage = 2
	if commands.is_empty() and snapshot.mode == "title" and not no_pointer and not snapshot.get("note") and pso_warm_stage != 1:
		return
	if physics_world and snapshot.mode == "play":
		var physical = physics_world.feedback()
		if physical:
			commands.push_front(physical)
	if stage and sent_reduced_motion != stage.reduced_motion:
		sent_reduced_motion = stage.reduced_motion
		commands.push_front(["reduced_motion",sent_reduced_motion])
	var events = commands
	commands = []
	var step = 0.0 if launch_stage == LaunchStage.WARM_WORLD else (1.0/60.0 if inspect_mode or verify_mode or benchmark else dt)
	var info = _send(events,step)
	if halted:
		return
	snapshot = info
	_set_action_rate(clampf(float(info.get("actionRate",1.)),.3,1.))
	var timer = Time.get_ticks_usec()
	if info.has("env"): 
		last_world = info.env
		stage.present(info.env,int(info.quality),info.scale,step,info.mode=="play")
		if sound_reverb:
			var r_target = clampf(float(info.env.get("room", 0.0)), 0.0, 1.0)
			if absf(r_target - sound_room_blend) > 0.02:
				sound_room_blend = r_target if sound_room_blend < 0.0 else lerpf(sound_room_blend, r_target, minf(1.0, step * 4.0))
				sound_reverb.room_size = lerpf(0.22, 0.64, sound_room_blend)
				sound_reverb.damping = lerpf(0.62, 0.42, sound_room_blend)
				sound_reverb.wet = lerpf(0.05, 0.24, sound_room_blend)
	if overlay and not portrait_mode and info.has("city") and info.city is Dictionary and info.city.has("room"):
		var room_id := ""
		var room_data: Variant = info.city.get("room", null)
		if room_data is Dictionary:
			room_id = str(room_data.get("id", ""))
		_sync_overlay_indoor(overlay, room_id)
	environment_ms = (Time.get_ticks_usec()-timer)*.001
	timer = Time.get_ticks_usec()
	if info.has("physics"): 
		if not physics_world:
			physics_world = preload("res://runtime/physics.gd").new()
			add_child(physics_world)
		physics_world.particle_quality = stage.graphics.get("fx",-1)
		physics_world.sync(info.physics,info.quality,step*action_rate)
	elif physics_world:
		var p_serial = int(info.get("physicsSerial", physics_world.serial))
		if p_serial != physics_world.serial:
			physics_world.clear(p_serial)
		physics_world.suspend(true)
	dynamics_ms = (Time.get_ticks_usec()-timer)*.001
	if info.has("prefs") and not no_pointer:
		_persist(info.prefs)
	if info.has("warnings"):
		reported_warnings.append_array(info.warnings)
	_process_tv(info, step)
	timer = Time.get_ticks_usec()
	if interface:
		interface.present(info)
		var tracing = rt_instances>=0 and info.mode=="play" and stage.env.get("pathtracing_enabled")
		# The atlas covers the window. Keep the simulation live and the 2D
		# viewports drawing. Path tracing still needs its instance counters.
		var covered = interface.modal == "map" and interface.is_visible_in_tree() and not tracing and not launch_active()
		if get_viewport().disable_3d != covered:
			get_viewport().disable_3d = covered
		if tracing and not rt_active:
			_begin_rt_load()
		rt_active=tracing
	ui_ms = (Time.get_ticks_usec()-timer)*.001
	if launch_stage == LaunchStage.WARM_WORLD:
		launch_frames += 1
		if launch_frames == 2:
			launch_label = "正在渲染首帧场景…"
			launch_target = 98.0
			launch_progress = maxf(launch_progress, 95.0)
		elif launch_frames >= 4 and not rt_waiting:
			launch_progress = 100.0
			launch_target = 100.0
			launch_stage = LaunchStage.FADE_OUT
	if not no_pointer:
		var capture = info.mode == "play" and info.locked and not info.city.map and not info.city.picker and not launch_active()
		if capture != pointer_was_locked:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if capture else Input.MOUSE_MODE_VISIBLE
			pointer_was_locked = capture
			interface.sync_mouse_capture()
	if info.mode != last_mode:
		if (info.mode != "title" or not preparing) and not launch_active():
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
	if portrait_mode and not portrait_busy:
		portrait_wait += 1
		if portrait_wait >= 4:
			portrait_busy = true
			await RenderingServer.frame_post_draw
			var filename = "res://ui/%s.png" % ["rat","capybara","hamster"][portrait_index]
			var image = get_viewport().get_texture().get_image()
			var err = image.save_png(filename)
			if err != OK:
				_fail("无法保存 "+filename)
				return
			print("[Tide] 角色 ",filename,"  ",image.get_size())
			portrait_index += 1
			portrait_wait = 0
			if portrait_index > 2:
				halted = true
				get_tree().quit()
			else:
				commands.append(["photo",portrait_index])
				portrait_busy = false
	if diagnostic:
		diagnostic.after_frame()
	if release_check and script_frame == 18:
		var p = info.get("hud",{}).get("player",[])
		var ok = info.mode=="play" and p.size()>=2 and p[0]>1000 and p[1]>375 and reported_warnings.is_empty() and interface!=null and physics_world!=null
		if OS.get_name()=="macOS" and not editor_session:
			ok = ok and interface.mac_mouse != null
		if OS.get_cmdline_user_args().has("--check-rtx"):
			var count = _rt_stat(rt_instances)
			var pending = _rt_stat(rt_pending)
			print("[Tide] RTX TLAS instances: ",count," pending: ",pending)
			ok = ok and rt_active and pending==0 and count>0 and int(get_viewport().scaling_3d_mode)==stage.dlss_mode
		print("[Tide] Release ", "PASS" if ok else "FAIL", "  ", p, "  ", reported_warnings)
		get_tree().quit(0 if ok else 1)

func _sync_overlay_indoor(node: Node, indoor_id: String) -> void:
	for child in node.get_children():
		var rid := ""
		if child is BuildingSlot:
			rid = child.replace_building_id.strip_edges()
		elif child.has_meta(&"replace_building_id"):
			rid = str(child.get_meta(&"replace_building_id")).strip_edges()
		if not rid.is_empty() and child is Node3D:
			child.visible = rid != indoor_id
		else:
			_sync_overlay_indoor(child, indoor_id)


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
	if what == NOTIFICATION_APPLICATION_FOCUS_IN and not no_pointer and not loading and not halted:
		if DisplayServer.has_feature(DisplayServer.FEATURE_IME):
			DisplayServer.window_set_ime_active(false)
		if is_instance_valid(runtime) and runtime.has_method(&"set_game_input"):
			runtime.set_game_input(true)
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT and not no_pointer and not loading and not halted:
		if is_instance_valid(runtime) and runtime.has_method(&"set_game_input"):
			runtime.set_game_input(false)
		enqueue(["blur"])
		active_fingers.clear()
		if interface:
			interface.cancel_input()
	if what == NOTIFICATION_WM_CLOSE_REQUEST:
		get_tree().quit()

func _exit_tree() -> void:
	_set_action_rate(1.)
	if not no_pointer and is_instance_valid(runtime) and runtime.has_method(&"set_game_input"):
		runtime.set_game_input(false)
	if tv_player:
		tv_player.stop()
	if tv_thread and tv_thread.is_started():
		tv_thread.wait_to_finish()
	if not no_pointer:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_stop_sound()
	if is_instance_valid(runtime):
		runtime.shutdown()
