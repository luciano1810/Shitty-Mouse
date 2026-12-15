extends RefCounted
## All activation goes through the same commands as the mouse and keyboard.
## Keep stick movement analog until the simulation applies movement speed.

const MOVE_DEAD = .165
const LOOK_DEAD = .19
const TRIGGER_ON = .52
const TRIGGER_OFF = .34
const REPEAT_DELAY = .34
const REPEAT_RATE = .11
const DIRECTIONS = {
	JOY_BUTTON_DPAD_LEFT:Vector2.LEFT, JOY_BUTTON_DPAD_RIGHT:Vector2.RIGHT,
	JOY_BUTTON_DPAD_UP:Vector2.UP, JOY_BUTTON_DPAD_DOWN:Vector2.DOWN
}
const ZOOM = {JOY_BUTTON_LEFT_SHOULDER:-1, JOY_BUTTON_RIGHT_SHOULDER:1}

var ui
var device = -1
var active = false
var playstation = false
var connected: Array = []
var axes = PackedFloat32Array([0.,0.,0.,0.,0.,0.])
var buttons: Dictionary = {}
var suppressed: Dictionary = {}
var move_blocked = false
var look_blocked = false
var triggers_blocked = false
var right_trigger = false
var left_trigger = false
var sent_motion = false
var charge_held = false
var run_held = false
var focused: Array = []
var video_anchor = Vector2.ZERO
var cursor = Vector2.ZERO
var cursor_valid = false
var pointing = false
var drag: Dictionary = {}
var repeat_dir = Vector2.ZERO
var repeat_time = 0.
var zoom_time = 0.
var last_pulse = ""
var last_lives = -1
var last_charge = -1.
var last_over = 0.
var last_run = false
var last_catch = false
var foreground = true

func _init(screen) -> void:
	ui=screen
	connected=Input.get_connected_joypads()
	Input.joy_connection_changed.connect(connection)
	if not connected.is_empty() and not ui.game.no_pointer:
		_take(connected[0])

func shutdown() -> void:
	if Input.joy_connection_changed.is_connected(connection):
		Input.joy_connection_changed.disconnect(connection)
	_stop_vibration()
	ui=null

func _stop_vibration() -> void:
	if device in connected and not ui.game.no_pointer:
		Input.stop_joy_vibration(device)

func _take(id: int) -> void:
	if device!=id:
		_cancel(false)
		device=id
		var pad_name=Input.get_joy_name(id).to_lower() if id in connected else ""
		playstation="dualsense" in pad_name or "dualshock" in pad_name or "playstation" in pad_name or "ps4" in pad_name or "ps5" in pad_name
	if not active:
		active=true
		ui.touching=false
		ui.queue_redraw()

func connection(id: int,on: bool) -> void:
	connected=Input.get_connected_joypads()
	if on:
		if device<0 and not ui.game.no_pointer and foreground:
			_take(id)
		return
	if id!=device:
		return
	var pause_now=active and ui.modal=="play" and not ui.game.halted
	_cancel(false)
	active=false
	device=-1
	if pause_now:
		ui.game.enqueue(["pause",true])
	ui.queue_redraw()

func mouse_or_keyboard() -> void:
	if not active:
		return
	active=false
	video_anchor=Vector2.ZERO
	pointing=false
	drag={}
	_stop_vibration()
	ui.queue_redraw()

func label(key: String) -> String:
	if not playstation:
		return key
	return {"A":"×","B":"○","X":"□","Y":"△","LB":"L1","RB":"R1",
		"LT":"L2","RT":"R2","Start":"Options","Back":"触摸板"}.get(key,key)

func hint(text: String) -> String:
	if not active:
		return text
	if text.begins_with("左键锁定鼠标") or text.begins_with("左半屏移动"):
		return "左摇杆移动 · 右摇杆视角 · %s 蓄满松开喷射 · %s 地图 · %s 暂停"%[label("A"),label("Y"),label("Start")]
	var s=text.replace("空格 / 左键",label("A")).replace("轻点屏幕挣脱",label("A")+" 挣脱")
	s=s.replace("空格键",label("A")).replace("空格",label("A")).replace("Shift",label("RT"))
	s=s.replace("点按跟随","L3 跟随").replace("点按返回","L3 返回")
	s=s.replace("WASD","左摇杆").replace("W / S","↑ / ↓").replace("Esc",label("Start"))
	if s.begins_with("E "):
		s=label("X")+s.substr(1)
	return s.replace("按 E","按 "+label("X")).replace("按E","按 "+label("X")).replace("E键",label("X")+" 键").replace(" E "," "+label("X")+" ")

func _stick(offset: int,dead: float) -> Vector2:
	var v=Vector2(axes[offset],axes[offset+1])
	var n=v.length()
	if n<=dead:
		return Vector2.ZERO
	var travel=clampf((n-dead)/(.97-dead),0.,1.)
	# Circular dead zones, then a gentle curve for lining up with narrow doors.
	return v/n*travel*(.24+.76*travel*travel if offset==JOY_AXIS_RIGHT_X else .70+.30*travel)

func _held(key: int) -> bool:
	return buttons.has(key) and not suppressed.has(key)

func _dpad() -> Vector2:
	var result=Vector2.ZERO
	for key in DIRECTIONS:
		if _held(key):
			result+=DIRECTIONS[key]
	return result.normalized()

func _cancel(keep_held: bool) -> void:
	if sent_motion or charge_held or run_held:
		ui.game.enqueue(["pad_release"])
	sent_motion=false
	charge_held=false
	run_held=false
	pointing=false
	video_anchor=Vector2.ZERO
	drag={}
	repeat_dir=Vector2.ZERO
	repeat_time=0.
	zoom_time=0.
	if not keep_held:
		axes.fill(0.)
		buttons.clear()
	suppressed=buttons.duplicate()
	move_blocked=_stick(JOY_AXIS_LEFT_X,MOVE_DEAD).length_squared()>.0
	look_blocked=_stick(JOY_AXIS_RIGHT_X,LOOK_DEAD).length_squared()>.0
	triggers_blocked=maxf(axes[JOY_AXIS_TRIGGER_LEFT],axes[JOY_AXIS_TRIGGER_RIGHT])>TRIGGER_OFF
	right_trigger=false
	left_trigger=false
	_stop_vibration()

func focus_changed(on: bool) -> void:
	foreground=on
	if not on:
		_cancel(false)

func modal_changed() -> void:
	# A held movement stick must not scroll the lift selector when it opens.
	_cancel(true)
	focused=[]
	cursor_valid=false
	last_charge=-1.
	last_over=0.
	last_pulse=""
	last_lives=-1
	last_catch=false
	last_run=false

func present(info: Dictionary) -> void:
	if not active or not foreground or ui.modal!="play" or not info.get("hud"):
		return
	var h=info.hud
	var over=h.budget.over if h.budget else 0.
	var loss=last_lives>=0 and h.lives<last_lives
	var caught=h["catch"] is Dictionary
	if device in connected and not ui.game.no_pointer:
		if loss or caught and not last_catch:
			Input.start_joy_vibration(device,.64,.76,.18)
		elif h.pulse!=last_pulse and h.pulse in ["bad","hit","hurt","damage"]:
			Input.start_joy_vibration(device,.36,.41,.09)
		elif over>.52 and last_over<=.52:
			Input.start_joy_vibration(device,.26,.34,.12)
		elif h.charge>=1. and last_charge<1. or h.run and not last_run:
			Input.start_joy_vibration(device,.18,.1,.055)
	last_lives=int(h.lives)
	last_catch=caught
	last_pulse=h.pulse
	last_charge=h.charge
	last_over=over
	last_run=h.run

func axis(id: int,index: int,value: float) -> void:
	if not foreground or index<0 or index>=axes.size():
		return
	var trigger=index in [JOY_AXIS_TRIGGER_LEFT,JOY_AXIS_TRIGGER_RIGHT]
	var v=clampf(value,0. if trigger else -1.,1.)
	if absf(v)>(TRIGGER_ON if trigger else .23):
		if id!=device and active and device>=0:
			return
		_take(id)
	if id!=device:
		return
	axes[index]=v
	if move_blocked and _stick(JOY_AXIS_LEFT_X,MOVE_DEAD)==Vector2.ZERO:
		move_blocked=false
	if look_blocked and _stick(JOY_AXIS_RIGHT_X,LOOK_DEAD)==Vector2.ZERO:
		look_blocked=false
	if not trigger:
		return
	if triggers_blocked:
		triggers_blocked=maxf(axes[JOY_AXIS_TRIGGER_LEFT],axes[JOY_AXIS_TRIGGER_RIGHT])>TRIGGER_OFF
		return
	if index==JOY_AXIS_TRIGGER_LEFT:
		left_trigger=v>(TRIGGER_OFF if left_trigger else TRIGGER_ON)
	else:
		var down=v>(TRIGGER_OFF if right_trigger else TRIGGER_ON)
		if down==right_trigger:
			return
		right_trigger=down
		if not down:
			drag={}
		elif ui.modal in ["title","pause","over"]:
			_activate()

func button(id: int,key: int,on: bool) -> void:
	if not foreground:
		return
	if key==JOY_BUTTON_TOUCHPAD:
		key=JOY_BUTTON_BACK
	if on:
		_take(id)
	if id!=device:
		return
	if not on:
		buttons.erase(key)
		suppressed.erase(key)
		if key==JOY_BUTTON_A:
			drag={}
			if charge_held:
				charge_held=false
				ui.game.enqueue(["key","Space",false,"pad"])
		if key in DIRECTIONS:
			repeat_dir=Vector2.ZERO
		return
	if buttons.has(key):
		return
	buttons[key]=true
	if ui.modal=="play":
		_play_button(key)
	elif ui.modal=="map":
		_map_button(key)
	elif ui.modal=="choose":
		if key in [JOY_BUTTON_A,JOY_BUTTON_X]:
			_tap("KeyE")
		elif key in [JOY_BUTTON_B,JOY_BUTTON_BACK]:
			ui._dispatch(["choose",-1])
		elif key in DIRECTIONS:
			_begin_repeat(DIRECTIONS[key])
		elif key in ZOOM:
			var steps=mini(ui.pick_count,ui.data.city.picker.floors.size()-1)
			for i in steps:
				_tap("KeyW" if ZOOM[key]<0 else "KeyS")
	elif ui.modal in ["title","pause","over"]:
		_menu_button(key)

func _tap(code: String) -> void:
	ui.game.enqueue(["key",code,true,"pad"])
	ui.game.enqueue(["key",code,false,"pad"])

func _play_button(key: int) -> void:
	var deck=ui.data.get("hud",{}).get("flightDeck")
	if deck:
		var flight=deck.get("flight")
		if key==JOY_BUTTON_DPAD_UP or key==JOY_BUTTON_DPAD_DOWN:
			_tap("ArrowUp" if key==JOY_BUTTON_DPAD_UP else "ArrowDown")
			return
		if flight and key in [JOY_BUTTON_DPAD_LEFT,JOY_BUTTON_DPAD_RIGHT,JOY_BUTTON_B]:
			_tap("Enter" if key==JOY_BUTTON_B else "ArrowLeft" if key==JOY_BUTTON_DPAD_LEFT else "ArrowRight")
			return
	match key:
		JOY_BUTTON_A:
			charge_held=true
			ui.game.enqueue(["key","Space",true,"pad"])
		JOY_BUTTON_X:
			_tap("KeyE")
		JOY_BUTTON_START:
			ui._dispatch(["pause",true])
		JOY_BUTTON_BACK,JOY_BUTTON_Y:
			ui._dispatch(["map"])
		JOY_BUTTON_LEFT_SHOULDER,JOY_BUTTON_RIGHT_SHOULDER:
			ui.game.enqueue(["wheel",ZOOM[key]*85.])
			zoom_time=.32
		JOY_BUTTON_RIGHT_STICK:
			ui.game.enqueue(["pad_center"])
		JOY_BUTTON_LEFT_STICK:
			if ui.data.note and ui.data.note[3]:
				ui._dispatch(["follow"])

func _play_step(left: Vector2,right: Vector2,dt: float) -> void:
	if left==Vector2.ZERO and not ui.data.get("hud",{}).get("flightDeck"):
		left=_dpad()
	if left_trigger:
		right*=.33
		left*=.5
	run_held=right_trigger or _held(JOY_BUTTON_B)
	var moving=left!=Vector2.ZERO or right!=Vector2.ZERO or run_held
	if moving or sent_motion:
		ui.game.enqueue(["pad",left.x,left.y,right.x,right.y,dt,run_held])
		sent_motion=moving
	zoom_time-=dt
	if zoom_time<=0.:
		var amount=int(_held(JOY_BUTTON_RIGHT_SHOULDER))-int(_held(JOY_BUTTON_LEFT_SHOULDER))
		if amount:
			ui.game.enqueue(["wheel",amount*45.])
			zoom_time=.11

func _map_button(key: int) -> void:
	match key:
		JOY_BUTTON_A:
			if cursor_valid:
				ui.atlas.choose(cursor)
		JOY_BUTTON_B,JOY_BUTTON_BACK:
			ui._dispatch(["map"])
		JOY_BUTTON_START:
			ui._dispatch(["pause",true])
		JOY_BUTTON_Y:
			if ui.data.city.waypoint:
				ui._dispatch(["waypoint",null])
			else:
				ui._dispatch(["map"])
		JOY_BUTTON_X:
			if ui.atlas.room:
				ui._dispatch(["map_view"])
			else:
				ui._dispatch(["locate"])
			cursor_valid=false
		JOY_BUTTON_RIGHT_STICK,JOY_BUTTON_LEFT_STICK:
			if not ui.atlas.indoor:
				ui._dispatch(["locate"])
			cursor_valid=false
		JOY_BUTTON_LEFT_SHOULDER,JOY_BUTTON_RIGHT_SHOULDER:
			if cursor_valid:
				ui.atlas.magnify(pow(1.35,ZOOM[key]),cursor)

func _map_step(left: Vector2,right: Vector2,dt: float) -> void:
	var atlas=ui.atlas
	if not cursor_valid or not atlas.region.has_area():
		return
	var nudge=_dpad()
	var movement=(left*485.+nudge*142.)*dt
	var limit=atlas.region.grow(-.5)
	var p=cursor+movement
	cursor=p.clamp(limit.position,limit.end)
	if not atlas.indoor:
		var delta=cursor-p-right*525.*dt
		if delta.length_squared()>.0001:
			atlas.pan(delta)
		if not triggers_blocked:
			var zoom=axes[JOY_AXIS_TRIGGER_RIGHT]-axes[JOY_AXIS_TRIGGER_LEFT]
			if absf(zoom)>.14:
				atlas.magnify(exp(zoom*1.76*dt),cursor)
	if movement!=Vector2.ZERO:
		ui.queue_redraw()

func _menu_button(key: int) -> void:
	if key in DIRECTIONS:
		_begin_repeat(DIRECTIONS[key])
		return
	if key in [JOY_BUTTON_B,JOY_BUTTON_BACK]:
		if ui.panel:
			ui._dispatch(["panel",""])
			focused=[]
		elif ui.confirming:
			ui._dispatch(["cancel_clear"])
			focused=["clear"]
		elif ui.modal=="pause":
			ui._dispatch(["pause",false])
		elif ui.modal=="over":
			ui._dispatch(["again",true])
		else:
			focused=["start"]
			pointing=false
			ui.queue_redraw()
		return
	if key==JOY_BUTTON_A:
		_activate()
		return
	if ui.confirming:
		return
	if not ui.panel and ui.modal in ["title","pause","over"] and key==JOY_BUTTON_Y:
		var badges=ui.modal=="title" or (ui.modal=="over" and not ui.data.book.newBadges.is_empty())
		ui._dispatch(["panel","badges" if badges else "journal"])
		focused=[]
		return
	if ui.panel=="badges" and (key in ZOOM or key in [JOY_BUTTON_X,JOY_BUTTON_Y]):
		pointing=false
		var step=int(ZOOM[key]) if key in ZOOM else (-1 if key==JOY_BUTTON_X else 1)
		ui._dispatch(["badge_scroll",step])
		focused=["badge_group",ui.badge_sheets[ui.badge_page].first]
		return
	if ui.panel=="journal" and key in [JOY_BUTTON_X,JOY_BUTTON_Y]:
		ui._dispatch(["book_scroll",-1 if key==JOY_BUTTON_X else 1])
		return
	if key in [JOY_BUTTON_X,JOY_BUTTON_Y] and ui.graphics_open():
		var here=_selection(_choices())
		ui.flush_input()
		pointing=false
		drag={}
		video_anchor=here.rect.get_center() if here and here.action[0]=="edit" else ui.VIDEO_LIST.get_center()
		ui.video_key(KEY_PAGEUP if key==JOY_BUTTON_X else KEY_PAGEDOWN)
		ui.queue_redraw()
		return
	if not ui.panel and ui.modal=="title" and key==JOY_BUTTON_X:
		ui._dispatch(["spawn",not ui.airport_start])
		focused=["spawn",ui.airport_start]
		return
	if key==JOY_BUTTON_START:
		ui._dispatch(_default_action())
		return
	if key in ZOOM:
		pointing=false
		var delta=int(ZOOM[key])
		if ui.panel=="journal":
			ui._dispatch(["book_tab",ui.journal_tab+delta])
			focused=["book_tab",ui.journal_tab]
		elif ui.panel=="manual":
			return
		elif ui.panel=="settings":
			focused=["category",posmod(ui.category+delta,4)]
			ui._dispatch(focused)
		elif ui.modal=="title":
			var heroes=ui.options.heroes
			var idx=0
			for i in heroes.size():
				if heroes[i][0]==ui.data.hero:
					idx=i
					break
			ui._dispatch(["hero",heroes[posmod(idx+delta,heroes.size())][0]])
			focused=["start"]
		elif ui.modal=="pause":
			return
		else:
			focused=["report_tab",posmod(ui.claim_tab+delta,5)]
			ui._dispatch(focused)
	elif ui.modal=="over" and key in [JOY_BUTTON_X,JOY_BUTTON_Y]:
		ui._dispatch(["scroll",-1 if key==JOY_BUTTON_X else 1])

func _default_action() -> Array:
	if ui.panel:
		return ["apply"] if ui.panel=="settings" else ["panel",""]
	if ui.modal=="pause":
		return ["pause",false]
	if ui.modal=="over":
		return ["again",false]
	return ["start"]

func _choices() -> Array:
	var result=[]
	for hit in ui.hit_zones:
		var a=hit.action
		if a[0]=="video_scroll" and not pointing:
			continue
		if not ui.confirming or a[0] in ["clear","cancel_clear"]:
			result.append(hit)
	return result

func _signature(command: Array) -> Array:
	# Toggles change their last argument after dispatch. Keep the same control.
	if command.size()==3 and command.back() is bool:
		return command.slice(0,2)
	return command

func _video_control(hits: Array,origin: Vector2,vertical: float=0.) -> Dictionary:
	var nearest={}
	var cost=INF
	for hit in hits:
		if hit.action[0]!="edit":
			continue
		var offset: Vector2=hit.rect.get_center()-origin
		if vertical!=0. and offset.y*vertical<=5.:
			continue
		var score=absf(offset.y)+.06*absf(offset.x)
		if score<cost:
			nearest=hit
			cost=score
	return nearest

func _selection(hits: Array) -> Dictionary:
	if hits.is_empty():
		return {}
	# Scrolling rebuilds the visible rows on the next draw. Keep the same
	# column and prefer the closest available control over the Apply button.
	if video_anchor!=Vector2.ZERO and ui.graphics_open() and not pointing:
		var nearest=_video_control(hits,video_anchor)
		if nearest:
			focused=_signature(nearest.action)
			video_anchor=Vector2.ZERO
		return nearest
	video_anchor=Vector2.ZERO
	if pointing:
		for hit in hits:
			if hit.rect.has_point(cursor):
				return hit
		return {}
	var initial=_default_action()
	if ui.confirming:
		initial=["cancel_clear"]
	var fallback=hits[0]
	for hit in hits:
		var id=_signature(hit.action)
		if id==focused:
			return hit
		if id==initial:
			fallback=hit
	focused=_signature(fallback.action)
	return fallback

func _activate() -> void:
	var hit=_selection(_choices())
	if hit.is_empty():
		return
	focused=_signature(hit.action)
	if hit.action[0]=="video_scroll":
		drag=hit
		ui.video_drag(ui.ui_origin+cursor*ui.factor,true)
		return
	if not hit.slider.is_empty():
		if pointing:
			drag=hit
			_point_slider()
		else:
			_slide(hit,1)
		return
	ui.flush_input()
	ui._dispatch(hit.action)
	if ui.graphics_open() and hit.action[0]=="edit" and not pointing:
		video_anchor=hit.rect.get_center()
	if hit.action[0]=="panel":
		focused=[]
		pointing=false
	elif hit.action[0]=="clear" and ui.confirming:
		focused=["cancel_clear"]
		pointing=false
	elif hit.action[0]=="hero" and ui.modal=="title":
		focused=["start"]

func _slide(hit: Dictionary,delta: int) -> void:
	var a=hit.action
	var scale=hit.slider
	var current=ui.draft[a[1]]
	var value=snappedf(float(current)+delta*scale[2],scale[2])
	value=clampf(value,scale[0],scale[1])
	if not is_equal_approx(value,current):
		ui._dispatch(a+[value])

func _point_slider() -> void:
	var s=drag.slider
	var rect: Rect2=drag.rect
	var pos=clampf((cursor.x-rect.position.x)/rect.size.x,0.,1.)
	var value=clampf(snappedf(lerpf(s[0],s[1],pos),s[2]),s[0],s[1])
	ui.waiting[str(drag.action)]=drag.action+[value]

func _begin_repeat(direction: Vector2) -> void:
	repeat_dir=direction
	repeat_time=REPEAT_DELAY
	_navigate(direction)

func _navigate(direction: Vector2) -> void:
	if ui.modal=="choose":
		_tap("KeyW" if direction.x+direction.y<0 else "KeyS")
		return
	var hits=_choices()
	var here=_selection(hits)
	pointing=false
	drag={}
	if here.is_empty():
		ui.queue_redraw()
		return
	focused=_signature(here.action)
	if direction.x!=0 and not here.slider.is_empty():
		_slide(here,int(direction.x))
		return
	var best=INF
	var origin: Vector2=here.rect.get_center()
	if direction.y!=0 and here.action[0]=="edit" and ui.graphics_open():
		var nearest=_video_control(hits,origin,direction.y)
		if nearest:
			focused=_signature(nearest.action)
			ui.queue_redraw()
			return
		var prior=ui.video_scroll
		ui.set_video_scroll(prior+direction.y*ui.VIDEO_ROW_HEIGHT)
		if ui.video_scroll!=prior:
			video_anchor=origin
			return
	var side=direction.orthogonal()
	for hit in hits:
		if hit==here:
			continue
		var distance: Vector2=hit.rect.get_center()-origin
		var forward=direction.dot(distance)
		if forward<=5.:
			continue
		var across=absf(side.dot(distance))
		var gap=maxf(0.,across-absf(side.dot(hit.rect.size))*.5)
		# Prefer controls on the same row or column, even when their sizes
		# differ substantially (e.g. between a hero card and a thin slider).
		var cost=forward+.18*across+gap*2.7
		if cost<best:
			best=cost
			focused=_signature(hit.action)
	ui.queue_redraw()

func _menu_step(left: Vector2,right: Vector2,dt: float) -> void:
	if right!=Vector2.ZERO and ui.modal!="choose":
		if not pointing:
			var here=_selection(_choices())
			cursor=here.rect.get_center() if here else Vector2(374,325)
			pointing=true
		cursor=(cursor+right*(217. if left_trigger else 738.)*dt).clamp(Vector2(2,2),ui.PAGE-Vector2(2,2))
		if not drag.is_empty() and drag.action[0]=="video_scroll":
			ui.video_drag(ui.ui_origin+cursor*ui.factor,false)
		elif not drag.is_empty():
			_point_slider()
		ui.queue_redraw()
		return
	var dir=_dpad()
	if dir==Vector2.ZERO and left.length()>(.27 if repeat_dir!=Vector2.ZERO else .49):
		dir=left
	if dir==Vector2.ZERO:
		repeat_dir=Vector2.ZERO
		return
	if absf(dir.x)>absf(dir.y):
		dir=Vector2(signf(dir.x),0.)
	else:
		dir=Vector2(0.,signf(dir.y))
	if dir!=repeat_dir:
		_begin_repeat(dir)
		return
	repeat_time-=dt
	if repeat_time<=0.:
		_navigate(dir)
		repeat_time=REPEAT_RATE

func step(dt: float) -> void:
	if device<0 or not foreground or ui.game.halted or ui.game.loading:
		return
	if not active and not sent_motion:
		return
	var left=Vector2.ZERO if move_blocked else _stick(JOY_AXIS_LEFT_X,MOVE_DEAD)
	var right=Vector2.ZERO if look_blocked else _stick(JOY_AXIS_RIGHT_X,LOOK_DEAD)
	dt=minf(dt,.066)
	match ui.modal:
		"play":
			_play_step(left,right,dt)
		"map":
			_map_step(left,right,dt)
		"title","pause","over","choose":
			_menu_step(left,right,dt)

func _crosshair() -> void:
	ui.draw_circle(cursor,10.,Color("#041720ba"),true,-1,true)
	ui.draw_arc(cursor,7.5,0,TAU,24,ui.GOLD,1.8,true)
	for a in [Vector2.RIGHT,Vector2.DOWN,Vector2.LEFT,Vector2.UP]:
		ui.draw_line(cursor+a*5.,cursor+a*13.,ui.GOLD,1.5,true)
	ui.draw_circle(cursor,1.45,ui.TEXT,true,-1,true)

func overlay() -> void:
	if not active:
		return
	if ui.modal=="map":
		var bounds=ui.atlas.region.grow(-.5)
		if not cursor_valid:
			cursor=ui.atlas.project(ui.atlas.player)
			if not bounds.has_point(cursor):
				cursor=bounds.get_center()
			cursor_valid=true
		cursor=cursor.clamp(bounds.position,bounds.end)
		_crosshair()
	elif ui.modal in ["title","pause","over"]:
		var hit=_selection(_choices())
		if hit:
			ui.box(hit.rect.grow(3.5),ui.CLEAR,4,ui.VERMILION,3)
			if not hit.slider.is_empty() and not pointing:
				for s in [-1,1]:
					var tip=hit.rect.get_center()+Vector2(s*(hit.rect.size.x/2+10),0)
					ui.draw_polyline(PackedVector2Array([tip+Vector2(-s*4,-4),tip,tip+Vector2(-s*4,4)]),ui.GOLD,1.6,true)
		if pointing:
			_crosshair()
