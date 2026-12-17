@tool
class_name BuildingSlot
extends Node3D
## 放置 Blender (.glb) 精模或自定义 3D 物体的槽位节点。
## 填入 replace_building_id（例如 "bld-downtown-001"）后，
## 在地图预览和正式游戏中都会自动隐藏对应原版程序化建筑外观。

signal replace_id_changed

@export var replace_building_id: String = "":
	set(value):
		var trimmed := value.strip_edges()
		if replace_building_id == trimmed:
			return
		replace_building_id = trimmed
		replace_id_changed.emit()

@export var footprint_size: Vector3 = Vector3.ZERO:
	set(value):
		footprint_size = value
		_update_guide()

@export var show_guide_box: bool = false:
	set(value):
		show_guide_box = value
		_update_guide()

var _guide: MeshInstance3D


func _ready() -> void:
	_update_guide()


func _update_guide() -> void:
	if not Engine.is_editor_hint() or not show_guide_box or footprint_size.length_squared() < 0.01:
		if is_instance_valid(_guide):
			_guide.queue_free()
			_guide = null
		return
	if not is_instance_valid(_guide):
		_guide = MeshInstance3D.new()
		_guide.name = "_GuideBox"
		_guide.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var mat := StandardMaterial3D.new()
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color = Color(0.25, 0.85, 0.95, 0.22)
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_guide.material_override = mat
		add_child(_guide)
	var box := BoxMesh.new()
	box.size = Vector3(maxf(0.5, footprint_size.x), maxf(0.5, footprint_size.y), maxf(0.5, footprint_size.z))
	_guide.mesh = box
	_guide.position = Vector3(0.0, box.size.y * 0.5, 0.0)
