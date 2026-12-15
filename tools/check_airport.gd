# Focused integration check using the native bridge and the actual airport scene.
extends SceneTree

var runtime
var failed := false

func _initialize() -> void:
	run.call_deferred()

func verify(ok: bool, message: String) -> void:
	if not ok:
		failed = true
		push_error(message)

func frame(commands: Array = []) -> Dictionary:
	var raw = runtime.tick(.03, JSON.stringify(commands))
	if raw.is_empty():
		push_error(runtime.last_error())
		quit(1)
		return {}
	var s = JSON.parse_string(raw)
	verify(not s.check.indicators.has("error"), str(s.check.indicators.get("error", "")))
	return s

func run() -> void:
	var ui_script: Script = load("res://ui/game_ui.gd")
	if not ClassDB.class_exists(&"TideRuntime") or not ui_script or not ui_script.can_instantiate():
		push_error("TideRuntime or the game UI failed to load")
		quit(1)
		return
	runtime = ClassDB.instantiate(&"TideRuntime")
	root.add_child(runtime)
	if runtime.boot("{}", 1360, 850, false, true).is_empty():
		push_error(runtime.last_error())
		quit(1)
		return
	var s = frame([["init"], ["start"], ["inspect", "safe"]])
	if s.is_empty():
		return
	verify(s.check.cats >= 2, "Missing house cats")
	for role in ["police", "dog", "drone"]:
		s = frame([["inspect", "patrol", role]])
		if s.is_empty():
			return
		for i in 65:
			if role in s.check.patrol:
				break
			s = frame()
		verify(role in s.check.patrol, "No pursuit at " + role + " post")
	print("City patrol posts ", s.check.indicators.get("posts", {}))
	s = frame([["inspect", "scene", "mall"]])
	verify(s.check.building != "" and s.check.cats == 0, "Mall should have no resident cats")
	verify(s.check.patrol.is_empty(), "Street patrol crossed into mall")
	for floor_id in [0, 15, 27, 28, 29]:
		s = frame([["inspect", "enter", "bld-downtown-001", floor_id]])
		verify(s.check.level == floor_id and s.check.cats == 0, "Office tower resident on floor %d" % (floor_id + 1))
	s = frame([["inspect", "scene", "terminal"]])
	verify(s.check.building == "sail-airport" and s.check.cats == 0 and s.check.staff > 0, "T1 staffing")
	verify(s.check.units == 0, "Ordinary reinforcements in T1")
	verify(s.hud.jet == null, "Engine affects terminal interior")
	s = frame([["inspect", "scene", "runway"]])
	s = frame()
	verify(s.check.cats == 0 and s.check.staff > 0 and s.check.intercept > 0, "Runway staffing and pursuit")
	verify(s.check.units == 0, "Ordinary reinforcements on runway")
	# Gate 01, left intake. Distances are measured along the aircraft centreline.
	s = frame([["inspect", "airport", 13.755, 60.035]])
	verify(s.hud.jet != null and not s.hud.jet.pulling and absf(s.hud.jet.distance - 7.) < .1, "Missing early warning")
	s = frame([["inspect", "airport", 13.755, 69.035]])
	verify(s.hud.jet == null, "Suction behind engine")
	s = frame([["inspect", "airport", 13.755, 65.035]])
	verify(s.hud.jet != null and s.hud.jet.pulling, "Missing intake pull")
	for i in 24:
		if s.mode == "over":
			break
		s = frame()
	verify(s.mode == "over" and s.result.entry.k == "engine", "Intake did not end the round")
	if not failed:
		print("PASS Godot street patrols, airport, HUD state, house, mall and office tower cats")
	quit(1 if failed else 0)
