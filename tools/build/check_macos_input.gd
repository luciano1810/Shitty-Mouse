# Run against the staged project before either kind of macOS export.
extends SceneTree

const Mouse = preload("res://ui/macos_mouse.gd")
var failed := false

func expect(ok: bool, what: String) -> void:
	if not ok:
		failed = true
		push_error("macOS input: " + what)

func _initialize() -> void:
	expect(ClassDB.class_has_method(&"TideRuntime", &"macos_left_edges"), "missing HID bridge")
	var mouse = Mouse.new()
	mouse.capture(true, 0)
	# Both edges can fit within one frame. AppKit may deliver the entire
	# pair after the next hold has already started.
	expect(mouse.sample() and mouse.sent, "tap down")
	expect(mouse.sample() and not mouse.sent, "tap up")
	expect(mouse.sample() and mouse.sent, "next hold")
	for down in [true, false, true]:
		expect(not mouse.accept_event(down, 630), "replayed delayed click")
	expect(mouse.sent and mouse.sample() and not mouse.sent, "release during hold")
	expect(not mouse.accept_event(false, 780), "replayed release")
	# A device that only supplies normal events must still be usable.
	expect(mouse.accept_event(true, 800), "event-only press")
	expect(not mouse.sample(), "event before HID duplicated press")
	expect(mouse.sample() and not mouse.sent, "release after event-first press")
	expect(not mouse.accept_event(false, 830), "late release after event-first press")
	expect(mouse.accept_event(true, 900) and mouse.accept_event(false, 910), "event-only click")
	expect(mouse.sample() and mouse.sent, "press before pause")
	mouse.capture(false, 1020)
	expect(not mouse.sent and not mouse.accept_event(true, 1570), "late press reached menu")
	mouse.capture(true, 1575)
	expect(not mouse.accept_event(false, 1580), "unmatched release after resume")
	expect(mouse.sample() and mouse.sample(), "second tap")
	# A 1.52 s delayed callback used to replay the previous click.
	expect(not mouse.accept_event(true, 3200) and not mouse.accept_event(false, 3210), "replayed very late tap")
	expect(mouse.sample() and mouse.sample(), "tap before losing focus")
	mouse.capture(false, 3300)
	expect(mouse.accept_event(true, 5200), "lost callbacks blocked a later menu click")
	if not failed:
		print("[Tide] macOS mouse bridge and click ordering PASS")
	quit(1 if failed else 0)
