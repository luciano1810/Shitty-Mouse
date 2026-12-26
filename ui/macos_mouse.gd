extends RefCounted

# Window events can arrive in batches, even after the next press. Count the
# echoes of each kind so a missing callback can't block the opposite edge.
const MENU_GRACE_MS = 1500
var captured := false
var physical := false
var sent := false
var pending_down := 0
var pending_up := 0
var menu_until := 0

func _expire_menu(now: int) -> void:
	if not captured and now >= menu_until:
		pending_down = 0
		pending_up = 0

func capture(active: bool, now: int) -> void:
	_expire_menu(now)
	captured = active
	physical = false
	sent = false
	# Keep in-flight clicks out of the pause menu, but don't let a lost
	# callback swallow a later menu click. Never expire during capture.
	if not active:
		menu_until = now + MENU_GRACE_MS

func sample() -> bool:
	physical = not physical
	if physical == sent:
		return false
	sent = physical
	if sent:
		pending_down += 1
	else:
		pending_up += 1
	return true

func accept_event(down: bool, now: int) -> bool:
	_expire_menu(now)
	if down and pending_down > 0:
		pending_down -= 1
		return false
	if not down and pending_up > 0:
		pending_up -= 1
		return false
	# Keep ordinary Godot events for devices that don't report HID buttons.
	if captured:
		if sent == down:
			return false
		sent = down
	return true
