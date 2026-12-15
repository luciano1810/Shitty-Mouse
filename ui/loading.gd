extends Control
## 启动标志。图层来自 tools/ui_art/export_loading.py，以 1600 × 900 为基准。
## 百分比只追随 TideRuntime 已完成的阶段，动画时钟不推进加载。
signal finished

const POSTER = preload("res://ui/art/boot_bay.png")
const SHEET = preload("res://ui/art/boot_parts.png")
const PAGE = Vector2(1600,900)
const GOLD = Color("#ffca46")
var elapsed := 0.0
var progress := 0.0
var target := 0
var can_enter := false
var leaving := false

func _ready() -> void:
	name = "Loading"
	z_index = 10
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS

func _input(event: InputEvent) -> void:
	if not can_enter or leaving or not event.is_pressed() or event.is_echo():
		return
	if (event is InputEventKey and event.keycode in [KEY_ENTER,KEY_KP_ENTER,KEY_SPACE]) or \
		(event is InputEventJoypadButton and event.button_index in [JOY_BUTTON_A,JOY_BUTTON_START]) or \
		(event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT) or event is InputEventScreenTouch:
		get_viewport().set_input_as_handled()
		_leave(true)

func _leave(early: bool) -> void:
	leaving = true
	var tween = create_tween()
	if not early:
		tween.tween_interval(.24)
	tween.tween_property(self,"modulate:a",0.,.18 if early else .42).set_trans(Tween.TRANS_SINE)
	tween.finished.connect(_finish)

func _finish() -> void:
	hide()
	finished.emit()
	queue_free()

func _process(dt: float) -> void:
	elapsed += minf(dt,.08)
	progress = move_toward(progress,target,dt*150.)
	queue_redraw()
	if progress >= 100. and not leaving:
		_leave(false)

func _part(src: Rect2, pos: Vector2) -> void:
	draw_texture_rect_region(SHEET,Rect2(pos,src.size),Rect2(src.position*2.,src.size*2.))

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO,size),Color("#0c2928"))
	var zoom = minf(size.x/PAGE.x,size.y/PAGE.y)
	draw_set_transform((size-PAGE*zoom)*.5,0.,Vector2.ONE*zoom)
	draw_texture_rect(POSTER,Rect2(350,0,900,900),false)
	var leap = .5-.5*cos(elapsed*TAU/3.6)
	_part(Rect2(0,0,360,180),Vector2(620,230)+Vector2(4,-6)*leap)
	_meter()

func _meter() -> void:
	var width = 460.*progress/100.
	if width > 0.:
		var radius = minf(4.,width*.5)
		draw_circle(Vector2(570+radius,644),radius,GOLD,true,-1.,true)
		if width > 8.:
			draw_rect(Rect2(574,640,width-8.,8),GOLD)
			draw_circle(Vector2(570+width-4.,644),4.,GOLD,true,-1.,true)
	var value = str(int(progress))+"%"
	var left = 800.-(value.length()-1)*10.
	for i in value.length():
		var digit = 10 if value[i]=="%" else value.unicode_at(i)-48
		_part(Rect2(4+32*digit,184,32,48),Vector2(left+i*20-16,662))
