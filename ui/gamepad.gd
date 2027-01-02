extends RefCounted
## All activation goes through the same commands as the mouse and keyboard.
## Keep stick movement analog until the simulation applies movement speed.

const MOVE_DEAD = .165
const LOOK_DEAD = .19
const TRIGGER_ON = .20
const TRIGGER_OFF = .12
const REPEAT_DELAY = .30
const REPEAT_RATE = .11
const REPEAT_FAST = .045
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
var switch_col = 0
var cursor = Vector2.ZERO
var cursor_valid = false
var pointing = false
var drag: Dictionary = {}
var repeat_dir = Vector2.ZERO
var repeat_time = 0.
var repeat_hold = 0.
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
	if text.begins_with("空格跳跃") or text.begins_with("左半屏移动"):
		return "左摇杆移动 · %s 跳跃 · %s 拉屎/蓄满喷射 · %s 冲刺 · %s 任务 · %s 地图"%[label("A"),label("RT"),label("LT"),label("Y"),label("Back")]
	var s=text.replace("空格 / 左键",label("A")+" / "+label("RT")).replace("轻点屏幕挣脱",label("RT")+" 挣脱")
	s=s.replace("左键",label("RT")).replace("空格键",label("A")).replace("空格",label("A")).replace("Shift",label("LT"))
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
	drag={}
	repeat_dir=Vector2.ZERO
	repeat_time=0.
	repeat_hold=0.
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

func _can_switch_display_tab(target_tab: int) -> bool:
	if ui.panel!="settings" or ui.category!=0 or not ui.dialog.is_empty():
		return false
	if ui.display_tab==target_tab:
		return false
	# Keep LT free for fine slider tuning if focused on a slider with finer steps.
	if target_tab==0:
		var here=_selection(_choices())
		if here and here.meta.get("kind")=="slider" and float(here.meta.get("fine_step",0.))<float(here.meta.get("pad_step",0.)):
			return false
	return true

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
		var down=v>(TRIGGER_OFF if left_trigger else TRIGGER_ON)
		if down==left_trigger:
			return
		left_trigger=down
		if down and _can_switch_display_tab(0):
			ui._dispatch(["display_tab",0])
			focused=ui.settings_first_focus()
			ui.queue_redraw()
	else:
		var down=v>(TRIGGER_OFF if right_trigger else TRIGGER_ON)
		if down==right_trigger:
			return
		right_trigger=down
		if not down:
			drag={}
			if charge_held:
				charge_held=false
				ui.game.enqueue(["pad_poop",false])
		elif ui.modal=="play" and ui.panel.is_empty() and ui.dialog.is_empty():
			charge_held=true
			ui.game.enqueue(["pad_poop",true])
		elif _can_switch_display_tab(1):
			ui._dispatch(["display_tab",1])
			focused=ui.settings_first_focus()
			ui.queue_redraw()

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
		if key==JOY_BUTTON_X and ui.modal=="play":
			ui.game.enqueue(["key","KeyE",false,"pad"])
		if key==JOY_BUTTON_A:
			drag={}
			if ui.modal=="play":
				ui.game.enqueue(["key","Space",false,"pad"])
		if key in DIRECTIONS:
			repeat_dir=Vector2.ZERO
			repeat_hold=0.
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
			ui.game.enqueue(["key","Space",true,"pad"])
		JOY_BUTTON_X:
			ui.game.enqueue(["key","KeyE",true,"pad"])
		JOY_BUTTON_START:
			ui._dispatch(["pause",true])
		JOY_BUTTON_Y:
			ui.flush_input()
			ui._dispatch(["panel","journal"])
		JOY_BUTTON_BACK:
			ui._dispatch(["map"])
		JOY_BUTTON_LEFT_SHOULDER,JOY_BUTTON_RIGHT_SHOULDER:
			ui.game.enqueue(["wheel",ZOOM[key]*85.])
			zoom_time=.32
		JOY_BUTTON_RIGHT_STICK:
			ui.game.enqueue(["pad_center"])
		JOY_BUTTON_LEFT_STICK:
			var story=ui.data.get("hud",{}).get("news")
			if story is Array and story.size()>=6 and bool(story[5]):
				ui._dispatch(["follow"])

func _play_step(left: Vector2,right: Vector2,dt: float) -> void:
	if left==Vector2.ZERO and not ui.data.get("hud",{}).get("flightDeck"):
		left=_dpad()
	run_held=left_trigger or _held(JOY_BUTTON_B)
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

func _map_bounds() -> Rect2:
	var region=ui.atlas.region
	if not ui.atlas.indoor:
		if ui.atlas.map_layer==2:
			region=region.merge(ui.atlas.bus.box)
		region=region.expand(Vector2(region.position.x,region.position.y-80))
	return region.grow(-.5)

func _map_button(key: int) -> void:
	match key:
		JOY_BUTTON_A:
			if cursor_valid:
				var hit=ui._hit(cursor*ui.factor+ui.ui_origin)
				if hit and hit.action[0]!="pan":
					ui._dispatch(hit.action)
				else:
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
	var limit=_map_bounds()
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
		if not ui.dialog.is_empty():
			var prev=ui.dialog
			ui._dispatch(["cancel_clear" if prev=="clear" else "cancel_dialog"])
			if prev=="clear":
				focused=["clear"]
			elif prev=="quit" and ui.modal=="title":
				focused=["confirm","quit"]
			elif prev=="to_title":
				focused=["confirm","to_title"]
			elif prev=="quit" and ui.modal=="pause":
				focused=["confirm","quit"]
		elif ui.panel=="settings":
			ui._dispatch(["close_settings"])
			if ui.dialog.is_empty():
				focused=[]
		elif ui.panel:
			ui._dispatch(["panel",""])
			focused=[]
		elif ui.modal=="pause":
			ui._dispatch(["pause",false])
		elif ui.modal=="over":
			ui._dispatch(["again",true])
		else:
			ui._dispatch(["confirm","quit"])
		return
	if key==JOY_BUTTON_A:
		_activate()
		return
	if not ui.dialog.is_empty():
		return
	if ui.panel=="settings":
		if key==JOY_BUTTON_X:
			ui._dispatch(["reset_category"])
			if ui.category==0 and ui.display_tab==0:
				_sync_graphics_focus()
			return
		if key==JOY_BUTTON_START:
			ui.flush_input()
			ui._dispatch(["apply"])
			focused=[]
			return
		if key in ZOOM:
			var delta=int(ZOOM[key])
			ui._dispatch(["category",posmod(ui.category+delta,4)])
			focused=ui.settings_first_focus()
			ui.queue_redraw()
			return
		return
	if not ui.panel and ui.modal in ["title","pause","over"] and key==JOY_BUTTON_Y:
		var badges=ui.modal=="title" or (ui.modal=="over" and not ui.data.book.newBadges.is_empty())
		ui._dispatch(["panel","badges" if badges else "journal"])
		focused=[]
		return
	if ui.panel=="badges" and (key in ZOOM or key in [JOY_BUTTON_X,JOY_BUTTON_Y]):
		var step=int(ZOOM[key]) if key in ZOOM else (-1 if key==JOY_BUTTON_X else 1)
		ui._dispatch(["badge_scroll",step])
		focused=["badge_group",ui.badge_sheets[ui.badge_page].first]
		return
	if ui.panel=="journal" and key==JOY_BUTTON_Y:
		ui._dispatch(["panel",""])
		focused=[]
		return
	if ui.panel=="journal" and key==JOY_BUTTON_X:
		ui._dispatch(["book_scroll",1])
		return
	if key==JOY_BUTTON_START:
		ui._dispatch(_default_action())
		return
	if key in ZOOM:
		var delta=int(ZOOM[key])
		if ui.panel=="journal":
			ui._dispatch(["book_tab",ui.journal_tab+delta])
			focused=["book_tab",ui.journal_tab]
		elif ui.panel=="manual":
			return
		elif ui.modal=="title":
			var heroes=ui.options.heroes
			var idx=0
			for i in heroes.size():
				if heroes[i][0]==ui.data.hero:
					idx=i
					break
			ui._dispatch(["hero",heroes[posmod(idx+delta,heroes.size())][0]])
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

func _default_focus() -> Array:
	if not ui.dialog.is_empty():
		if ui.dialog=="unsaved":
			return ["apply"]
		if ui.dialog=="clear":
			return ["cancel_clear"]
		return ["cancel_dialog"]
	if ui.panel=="settings":
		return ui.settings_first_focus()
	if ui.panel=="journal":
		return ["book_tab",ui.journal_tab]
	if ui.panel=="badges":
		return ["badge_group",ui.badge_sheets[ui.badge_page].first] if not ui.badge_sheets.is_empty() else ["panel",""]
	return _default_action()

func is_focused(command: Array) -> bool:
	if not active or pointing or command.is_empty():
		return false
	var target=focused if not focused.is_empty() else _default_focus()
	return _signature(command)==target

func settings_context_hints() -> Array:
	var target=focused if not focused.is_empty() else _default_focus()
	if target.is_empty():
		return [[label("A"),"确认"]]
	if target[0]=="stepper":
		return [["←/→","切换选项"],[label("A"),"下一项"]]
	var here=_selection(_choices())
	var kind=here.meta.get("kind","") if here else ""
	if kind=="slider":
		var fine=float(here.meta.get("fine_step",0.))<float(here.meta.get("pad_step",0.))
		if fine:
			return [["←/→","调节（按住加速）"],[label("LT")+"+←/→","微调"]]
		return [["←/→","调节（按住加速）"]]
	if kind=="switch":
		return [[label("A"),"切换开 / 关"]]
	return [[label("A"),"确认"]]

func _choices() -> Array:
	var result=[]
	for hit in ui.hit_zones:
		if hit.meta.get("skip_pad",false):
			continue
		if not ui.dialog.is_empty():
			if hit.meta.get("zone","")=="dialog":
				result.append(hit)
			continue
		result.append(hit)
	return result

func _signature(command: Array) -> Array:
	# Toggles change their trailing boolean argument after dispatch.
	if command.size()==3 and command.back() is bool:
		return command.slice(0,2)
	return command

func _selection(hits: Array) -> Dictionary:
	if hits.is_empty():
		return {}
	var initial=_default_focus()
	var fallback=hits[0]
	for hit in hits:
		var id=_signature(hit.action)
		if not focused.is_empty() and id==focused:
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
	if hit.meta.get("kind","")=="stepper":
		ui._dispatch(["stepper",hit.meta.key,1])
		return
	if not hit.slider.is_empty():
		_slide(hit,1)
		return
	ui.flush_input()
	ui._dispatch(hit.action)
	if hit.action[0] in ["panel","confirm","cancel_dialog","cancel_clear","discard_settings","apply"]:
		focused=[]
	elif hit.action[0]=="display_tab":
		focused=ui.settings_first_focus()
	elif hit.action[0]=="clear" and ui.dialog=="clear":
		focused=["cancel_clear"]

func _slide(hit: Dictionary,delta: int) -> void:
	var a=hit.action
	var scale=hit.slider
	var current=float(ui.draft[a[1]])
	var fine=float(hit.meta.get("fine_step",scale[2]))
	var step_size=fine if left_trigger else float(hit.meta.get("pad_step",scale[2]))
	if not left_trigger and repeat_hold>.85:
		step_size*=2.
	var value=snappedf(current+delta*step_size,fine)
	value=clampf(value,scale[0],scale[1])
	if not is_equal_approx(value,current):
		ui._dispatch(a+[value])

func _begin_repeat(direction: Vector2) -> void:
	repeat_dir=direction
	repeat_time=REPEAT_DELAY
	repeat_hold=0.
	_navigate(direction)

func _settings_rows() -> Array:
	var rows=[]
	if ui.category==0:
		rows.append({"kind":"bar","items":[["display_tab",0],["display_tab",1]]})
		if ui.display_tab==0:
			rows.append({"kind":"bar","items":[["preset",0],["preset",1],["preset",2],["preset",3]]})
			for entry in ui.video_row_entries():
				rows.append({"kind":"video","row":entry.row,"items":entry.items})
		else:
			rows.append({"kind":"single","items":[["stepper","mode"]]})
			if ui.draft.mode!=0:
				rows.append({"kind":"single","items":[["stepper","res"]]})
			rows.append({"kind":"single","items":[["stepper","limit"]]})
			rows.append({"kind":"single","items":[["edit","sync"]]})
			rows.append({"kind":"single","items":[["edit","dynamic"]]})
			rows.append({"kind":"single","items":[["edit","scale"]]})
	elif ui.category==1:
		rows.append({"kind":"single","items":[["edit","clock"]]})
		rows.append({"kind":"bar","items":[["edit","cycle",3],["edit","cycle",6],["edit","cycle",12],["edit","cycle",24],["edit","cycle",0]]})
	elif ui.category==2:
		for r in ui.CAMERA_ROWS:
			rows.append({"kind":"single","items":[["edit",r[0]]]})
		rows.append({"kind":"pair","items":[["edit","invertY"],["edit","autoCenter"]]})
	elif ui.category==3:
		if not ui.draft.muted:
			for r in ui.AUDIO_ROWS:
				rows.append({"kind":"single","items":[["edit",r[0]]]})
		rows.append({"kind":"single","items":[["edit","muted"]]})
	rows.append({"kind":"bar","items":[["close_settings"],["reset_category"],["apply"]]})
	return rows

func _sync_graphics_focus() -> void:
	if not ui.graphics_open():
		return
	var entries=ui.video_row_entries()
	if entries.is_empty():
		return
	var mid_row=(ui.video_scroll+ui.VIDEO_LIST.size.y*.5)/ui.VIDEO_ROW_HEIGHT-.5
	var best=entries[0]
	var dist=INF
	for e in entries:
		var d=absf(float(e.row)-mid_row)
		if d<dist:
			dist=d
			best=e
	focused=best.items[mini(switch_col,best.items.size()-1)]

func _navigate_settings(direction: Vector2,here: Dictionary) -> void:
	var rows=_settings_rows()
	var target=focused if not focused.is_empty() else _default_focus()
	var row_idx=-1
	var col_idx=0
	for r in rows.size():
		var items: Array=rows[r].items
		for c in items.size():
			if _signature(items[c])==target:
				row_idx=r
				col_idx=c
				break
		if row_idx>=0:
			break
	if row_idx<0:
		focused=ui.settings_first_focus()
		ui.queue_redraw()
		return
	var cur_row=rows[row_idx]
	if direction.x!=0:
		if here and here.meta.get("kind","")=="slider":
			_slide(here,int(direction.x))
			return
		if here and here.meta.get("kind","")=="stepper":
			ui._dispatch(["stepper",here.meta.key,int(direction.x)])
			return
		if cur_row.items.size()>1:
			var next_col=clampi(col_idx+int(direction.x),0,cur_row.items.size()-1)
			if cur_row.kind in ["video","pair"]:
				switch_col=next_col
			focused=_signature(cur_row.items[next_col])
			ui.queue_redraw()
		return
	var next_row_idx=clampi(row_idx+int(direction.y),0,rows.size()-1)
	if next_row_idx==row_idx:
		return
	var next_row=rows[next_row_idx]
	if next_row.kind=="video":
		ui.scroll_video_to_row(int(next_row.row))
	var next_col=0
	if next_row.kind in ["video","pair"]:
		next_col=mini(switch_col,next_row.items.size()-1)
	elif next_row.kind=="bar":
		if cur_row.kind=="bar" and next_row.items.size()>1:
			next_col=clampi(roundi(float(col_idx)*(next_row.items.size()-1)/maxf(1.,float(cur_row.items.size()-1))),0,next_row.items.size()-1)
		elif next_row.items[0][0]=="preset":
			var tier=ui.graphics_tier()
			next_col=tier if tier>=0 else 2
		elif next_row.items[0][0]=="display_tab":
			next_col=ui.display_tab
		elif next_row.items[0][0]=="close_settings":
			next_col=2
		elif next_row.items[0][0]=="edit" and next_row.items[0][1]=="cycle":
			next_col=[3,6,12,24,0].find(int(ui.draft.cycle))
			if next_col<0:
				next_col=2
	focused=_signature(next_row.items[next_col])
	ui.queue_redraw()

func _navigate(direction: Vector2) -> void:
	if ui.modal=="choose":
		_tap("KeyW" if direction.x+direction.y<0 else "KeyS")
		return
	var hits=_choices()
	var here=_selection(hits)
	pointing=false
	drag={}
	if not ui.dialog.is_empty():
		if direction.x!=0 and hits.size()>1:
			var idx=hits.find(here)
			if idx<0:
				idx=0
			focused=_signature(hits[posmod(idx+int(direction.x),hits.size())].action)
			ui.queue_redraw()
		return
	if ui.panel=="settings":
		_navigate_settings(direction,here)
		return
	if here.is_empty():
		ui.queue_redraw()
		return
	focused=_signature(here.action)
	if direction.x!=0 and not here.slider.is_empty():
		_slide(here,int(direction.x))
		return
	var best=INF
	var origin: Vector2=here.rect.get_center()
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
		var cost=forward+.18*across+gap*2.7
		if cost<best:
			best=cost
			focused=_signature(hit.action)
	ui.queue_redraw()

func _menu_step(left: Vector2,right: Vector2,dt: float) -> void:
	if ui.graphics_open() and ui.dialog.is_empty() and absf(right.y)>.12:
		var prior=ui.video_scroll
		ui.set_video_scroll(prior+right.y*440.*dt)
		if ui.video_scroll!=prior:
			# Keep focus inside the visible scroll window if the user scrolled past it.
			var entries=ui.video_row_entries()
			var target=focused if not focused.is_empty() else _default_focus()
			for e in entries:
				var match_row=false
				for item in e.items:
					if _signature(item)==target:
						match_row=true
						break
				if match_row:
					var y_top=e.row*ui.VIDEO_ROW_HEIGHT
					var y_bot=(e.row+1)*ui.VIDEO_ROW_HEIGHT
					if y_bot<ui.video_scroll+24. or y_top>ui.video_scroll+ui.VIDEO_LIST.size.y-24.:
						_sync_graphics_focus()
					break
	var dir=_dpad()
	if dir==Vector2.ZERO and left.length()>(.27 if repeat_dir!=Vector2.ZERO else .49):
		dir=left
	if dir==Vector2.ZERO:
		repeat_dir=Vector2.ZERO
		repeat_hold=0.
		return
	if absf(dir.x)>absf(dir.y):
		dir=Vector2(signf(dir.x),0.)
	else:
		dir=Vector2(0.,signf(dir.y))
	if dir!=repeat_dir:
		_begin_repeat(dir)
		return
	repeat_hold+=dt
	repeat_time-=dt
	if repeat_time<=0.:
		_navigate(dir)
		var rate=lerpf(REPEAT_RATE,REPEAT_FAST,clampf((repeat_hold-.3)/.6,0.,1.))
		repeat_time=rate

func step(dt: float) -> void:
	if device<0 or not foreground or ui.game.halted or ui.game.loading or (ui.game.has_method("launch_blocking") and ui.game.launch_blocking()):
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
		var bounds=_map_bounds()
		if not cursor_valid:
			cursor=ui.atlas.project(ui.atlas.player)
			if not bounds.has_point(cursor):
				cursor=bounds.get_center()
			cursor_valid=true
		cursor=cursor.clamp(bounds.position,bounds.end)
		_crosshair()
