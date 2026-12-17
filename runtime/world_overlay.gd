@tool
extends Node3D
## 自定义 3D 叠加层（同时挂载在 map_preview.tscn 与 main.tscn）。
## 直接把 Blender 导出的 .glb 模型、灯光或 BuildingSlot 放到本节点下即可。
## 坐标与原游戏城市严格 1:1 对齐（1 米 = 1 格）。

signal replacements_changed(ids: PackedStringArray)

var _cached_ids: PackedStringArray = PackedStringArray()


func _ready() -> void:
	if Engine.is_editor_hint():
		set_process(true)


func _process(_delta: float) -> void:
	if not Engine.is_editor_hint():
		return
	var current := get_replaced_building_ids()
	if current != _cached_ids:
		_cached_ids = current
		replacements_changed.emit(current)


func get_replaced_building_ids() -> PackedStringArray:
	var seen: Dictionary = {}
	var out := PackedStringArray()
	_collect_ids(self, seen, out)
	out.sort()
	return out


func _collect_ids(node: Node, seen: Dictionary, out: PackedStringArray) -> void:
	for child in node.get_children():
		var rid := ""
		if child is BuildingSlot:
			rid = child.replace_building_id.strip_edges()
		elif child.has_meta(&"replace_building_id"):
			rid = str(child.get_meta(&"replace_building_id")).strip_edges()
		if not rid.is_empty() and not seen.has(rid):
			seen[rid] = true
			out.append(rid)
		_collect_ids(child, seen, out)
