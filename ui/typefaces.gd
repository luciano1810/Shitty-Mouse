extends RefCounted
## The HUD, indoor TVs and the news screen share the same packaged CJK face.
static var bundled: FontFile = _load_bundled()

static func _load_bundled() -> FontFile:
	if OS.get_name() not in ["Windows", "Linux"]:
		return null
	var root = ProjectSettings.globalize_path("res://") if OS.has_feature("editor") else OS.get_executable_path().get_base_dir()
	var path = root.path_join("engine/NotoSansCJKsc-Regular.otf")
	if not FileAccess.file_exists(path):
		return null
	var face = FontFile.new()
	return face if face.load_dynamic_font(path) == OK else null

static func make(names: Array, weight: int, embolden: float = 0.) -> Font:
	# A Linux package can run without a system font database.
	var face: Font = bundled
	if not face or OS.get_name() != "Linux":
		var system = SystemFont.new()
		system.font_names = PackedStringArray(names)
		system.font_weight = weight
		system.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_AUTO
		system.allow_system_fallback = true
		if bundled:
			system.fallbacks = [bundled]
		face = system
	if embolden == 0.:
		return face
	var variant = FontVariation.new()
	variant.base_font = face
	variant.variation_embolden = embolden
	return variant
