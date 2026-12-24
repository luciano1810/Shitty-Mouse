# Run with --script res://tools/checks/check_loading.gd -- --release-check.
# Use the same no-save path as the release smoke test, with actual GPU rendering.
extends SceneTree

const OUT = "res://verification/loading/"
var host
var snapshots = {}
var last = 0.

func _initialize() -> void:
	if not OS.get_cmdline_user_args().has("--release-check") or DisplayServer.get_name()=="headless":
		push_error("Use --release-check with a rendering device")
		quit(1)
		return
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(OUT))
	_run.call_deferred()

func _capture(key: String) -> void:
	var frame = root.get_texture().get_image()
	if frame.save_png(OUT+key+".png") != OK:
		push_error("Could not save "+key)
		quit(1)
		return
	snapshots[key] = true
	print("[Boot] ",key," ",frame.get_size()," ",last,"%")

func _run() -> void:
	host = load("res://main.tscn").instantiate()
	root.add_child(host)
	while is_instance_valid(host.splash):
		await RenderingServer.frame_post_draw
		if not is_instance_valid(host.splash):
			break
		var shown: float = host.splash.progress
		if shown < last or shown > host.load_progress or (host.interface and host.interface.is_processing_input()):
			push_error("Invalid progress or interactive menu behind poster")
			quit(1)
			return
		last = shown
		if not snapshots.has("first"):
			_capture("first")
		if shown>=50 and shown<100 and not snapshots.has("loading"):
			_capture("loading")
		if shown==100 and not snapshots.has("ready"):
			_capture("ready")
	if last!=100 or not snapshots.has("loading") or not host.interface.is_processing_input() or host.requested_start:
		push_error("Startup did not hand control to character selection")
		quit(1)
		return
	_capture("title")
	# Separately cover early entry at 16:9 without loading the world twice.
	host.set_process(false)
	root.size = Vector2i(1280,720)
	var poster = load("res://ui/loading.gd").new()
	host.ui_layer.add_child(poster)
	poster.target = 35
	poster.can_enter = true
	await create_timer(.32).timeout
	await RenderingServer.frame_post_draw
	_capture("wide")
	var key = InputEventKey.new()
	key.keycode = KEY_ENTER
	key.pressed = true
	root.push_input(key)
	await create_timer(.45).timeout
	if is_instance_valid(poster) or host.requested_start:
		push_error("Early entry did not dismiss only the poster")
		quit(1)
		return
	print("[Boot] PASS")
	quit(0)
