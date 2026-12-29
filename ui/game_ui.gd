extends "res://ui/tracker.gd"

const Atlas = preload("res://ui/atlas.gd")
const Gamepad = preload("res://ui/gamepad.gd")
const MacMouse = preload("res://ui/macos_mouse.gd")
const BOOT_POSTER = preload("res://ui/art/boot_bay.png")
const BOOT_PARTS = preload("res://ui/art/boot_parts.png")
const CODES = {KEY_W:"KeyW",KEY_A:"KeyA",KEY_S:"KeyS",KEY_D:"KeyD",KEY_E:"KeyE",KEY_M:"KeyM",
	KEY_SPACE:"Space",KEY_SHIFT:"ShiftLeft",KEY_UP:"ArrowUp",KEY_DOWN:"ArrowDown",
	KEY_LEFT:"ArrowLeft",KEY_RIGHT:"ArrowRight",KEY_ESCAPE:"Escape",KEY_ENTER:"Enter",KEY_KP_ENTER:"Enter"}
var drag: Dictionary={}
var gesture = -1
var down_point=Vector2.ZERO
var travel=0.
var pressed: Dictionary={}
var waiting: Dictionary={}
var look_drag=false
var modal=""
var map_view_pending=false
var touch_target={}
var pending_motion: Dictionary={}
var mac_mouse: MacMouse

func setup(host) -> void:
	game=host
	name="TideBay"
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	atlas=Atlas.new()
	process_priority=-10
	pad=Gamepad.new(self)
	if not OS.has_feature("editor") and game.runtime.has_method(&"macos_left_edges"):
		mac_mouse=MacMouse.new()
	make_paper()
	resized.connect(_sync_font_scale)
	_sync_font_scale()

func _sync_font_scale() -> void:
	# Godot's automatic font sampling can't see draw_set_transform() in plane().
	# Let the viewport own the glyph cache so it releases old sizes on resize.
	var zoom=page_scale(PICKER_PAGE if modal=="choose" else PAGE)
	get_viewport().oversampling_override=maxf(1.,pixel_scale(zoom))

func _process(dt: float) -> void:
	if pad:
		pad.step(1./60. if game.verify_mode else dt)

func _notification(what: int) -> void:
	if pad and what in [NOTIFICATION_APPLICATION_FOCUS_IN,NOTIFICATION_APPLICATION_FOCUS_OUT] and not game.no_pointer:
		pad.focus_changed(what==NOTIFICATION_APPLICATION_FOCUS_IN)

func _exit_tree() -> void:
	if pad:
		pad.shutdown()

func preview_option(command: Array) -> void:
	if command[0]=="hero":
		data.hero=command[1]
	elif command[0]=="volume":
		options.audio[command[1]]=command[2]
	elif command[0] in ["visual","camera"]:
		options[command[0]][command[1]]=command[2]
	queue_redraw()

func present(info: Dictionary) -> void:
	var prior=data.get("mode","")
	data=info
	if info.has("settings"):
		options=info.settings
		if video.is_empty():
			restore_display()
	if info.has("city") and info.has("hud"):
		if not atlas.ui:
			atlas.build(self)
		atlas.receive(info.city,info.hud)
	var state=info.mode
	if info.mode=="play" and info.get("city"):
		if info.city.map:
			state="map"
		elif info.city.picker:
			state="choose"
	if modal!=state:
		modal=state
		_sync_font_scale()
		pad.modal_changed()
		drag={}
		gesture=-1
		look_drag=false
		hit_zones.clear()
		touch_target.clear()
		panel=""
		if journal_pending and state=="pause":
			if journal_pending=="badges":
				show_badges(true)
			else:
				show_journal(0)
			journal_quick=true
		else:
			journal_quick=false
		journal_pending=""
		waiting.clear()
		if state!="play":
			pressed.clear()
		if prior!=info.mode:
			claim_tab=0
			claim_offset=0
			claim_limit=0
			confirming=false
			dialog=""
			last_cash=0
			cash_time=-10.
			cash_big=false
	pad.present(info)
	queue_redraw()

func draw_active_dialog() -> void:
	match dialog:
		"quit":
			var in_run=modal=="pause"
			confirm_dialog(
				"退出游戏？" if in_run else "退出鼠害理赔案？",
				"当前尚未结案的进度将不会保存。" if in_run else "本机档案与设置已自动保存。",
				[["取消",["cancel_dialog"],"normal"],["确认退出",["quit"],"danger"]]
			)
		"to_title":
			confirm_dialog(
				"放弃本局并返回标题？",
				"当前尚未结案的进度不会计入历史理赔单。",
				[["继续游戏",["cancel_dialog"],"normal"],["返回标题",["to_title"],"danger"]]
			)
		"unsaved":
			confirm_dialog(
				"保存设置更改？",
				"你修改了部分设置，尚未应用生效。",
				[["继续编辑",["cancel_dialog"],"normal"],["放弃更改",["discard_settings"],"danger"],["应用并退出",["apply"],"primary"]]
			)
		"clear":
			confirm_dialog(
				"清空历史案件？",
				"这会删除本机的所有记录，无法恢复。",
				[["取消",["cancel_clear"],"normal"],["确认清空",["clear"],"danger"]]
			)

func _draw_silhouette_loading(pct: float,status: String,elapsed: float,alpha: float=1.) -> void:
	var a=clampf(alpha,0.,1.)
	if a<=.001:
		return
	var zoom=page_scale()
	var origin=(size-PAGE*zoom)*.5
	var poster_px=Rect2(origin+Vector2(350.,0.)*zoom,Vector2(900.,900.)*zoom)
	var bg=Color("#0c2928",a)
	draw_set_transform(Vector2.ZERO,0.,Vector2.ONE)
	# Fill only outside the opaque boot_bay.png square so fade-out has zero double-blend seam.
	if poster_px.position.y>0.:
		draw_rect(Rect2(0.,0.,size.x,poster_px.position.y),bg)
	if poster_px.end.y<size.y:
		draw_rect(Rect2(0.,poster_px.end.y,size.x,size.y-poster_px.end.y),bg)
	if poster_px.position.x>0.:
		draw_rect(Rect2(0.,poster_px.position.y,poster_px.position.x,poster_px.size.y),bg)
	if poster_px.end.x<size.x:
		draw_rect(Rect2(poster_px.end.x,poster_px.position.y,size.x-poster_px.end.x,poster_px.size.y),bg)
	plane(origin,zoom)
	var white=Color(1.,1.,1.,a)
	draw_texture_rect(BOOT_POSTER,Rect2(350,0,900,900),false,white)
	var reduced=game and game.stage and game.stage.reduced_motion
	var leap=0. if reduced else .5-.5*cos(elapsed*TAU/3.6)
	draw_texture_rect_region(BOOT_PARTS,Rect2(Vector2(620,230)+Vector2(4,-6)*leap,Vector2(360,180)),Rect2(0,0,720,360),white)
	var width=460.*clampf(pct,0.,100.)/100.
	var gold=Color(GOLD,a)
	if width>0.:
		var radius=minf(4.,width*.5)
		draw_circle(Vector2(570.+radius,644.),radius,gold,true,-1.,true)
		if width>8.:
			draw_rect(Rect2(574.,640.,width-8.,8.),gold)
			draw_circle(Vector2(570.+width-4.,644.),4.,gold,true,-1.,true)
	var value=str(int(roundf(clampf(pct,0.,100.))))+"%"
	var left=800.-(value.length()-1)*10.
	for i in value.length():
		var digit=10 if value[i]=="%" else value.unicode_at(i)-48
		draw_texture_rect_region(BOOT_PARTS,Rect2(Vector2(left+i*20.-16.,662.),Vector2(32,48)),Rect2((4+32*digit)*2.,184.*2.,64.,96.),white)
	if not status.is_empty():
		ink(status,350.,758.,22,Color(MINT,a*.92),1,900.,C)

func _draw() -> void:
	if data.is_empty() or game.halted:
		return
	hit_zones.clear()
	var launching=game.has_method("launch_active") and game.launch_active()
	if launching and game.launch_alpha>=.999:
		_draw_silhouette_loading(game.launch_progress,game.launch_label,game.launch_elapsed,1.)
		return
	if game.rt_waiting:
		draw_rect(Rect2(Vector2.ZERO,size),Color("#0c2928"))
		var zoom=page_scale()
		plane((size-PAGE*zoom)*.5,zoom)
		draw_texture_rect(BOOT_POSTER,Rect2(350,0,900,900),false)
		box(Rect2(515,726,570,76),INK,8)
		center("正在准备光追场景…",Rect2(515,726,570,76),30,GOLD)
		return
	if panel=="aftermath" and data.mode=="over":
		var zoom=page_scale()
		plane((size-PAGE*zoom)*.5,zoom)
		button(Rect2(1350,38,205,57),"返回理赔单",["panel",""],false,22)
		pad.overlay()
		return
	if panel in ["journal","badges"]:
		if panel=="badges":
			badge_book()
		else:
			journal()
		pad.overlay()
		return
	match data.mode:
		"title":
			title_screen()
		"play":
			if data.get("hud") and data.get("city"):
				playing()
		"pause":
			pause_screen()
		"over":
			if data.get("result"):
				report_sheet()
	if not dialog.is_empty():
		draw_active_dialog()
	pad.overlay()
	if launching:
		_draw_silhouette_loading(game.launch_progress,game.launch_label,game.launch_elapsed,game.launch_alpha)
	if Time.get_ticks_msec()<game.rt_notice_until:
		draw_set_transform(Vector2.ZERO,0,Vector2.ONE)
		var banner=Rect2((size.x-490)/2,24,490,50)
		box(banner,INK)
		center("光追场景加载超时，已切换至 DLSS",banner,22,GOLD)

func _hit(pixel: Vector2) -> Dictionary:
	var p=(pixel-ui_origin)/factor
	for i in range(hit_zones.size()-1,-1,-1):
		var hit=hit_zones[i]
		if hit.meta.get("pad_only",false):
			continue
		if hit.rect.has_point(p):
			return hit
	return {}

func _dispatch(command: Array) -> void:
	if modal=="title" and game.requested_start:
		return
	if command[0]=="hero" and (modal!="title" or panel):
		return
	match command[0]:
		"start":
			game.enqueue(["start","home"])
		"panel":
			dialog=""
			confirming=false
			if command[1] in ["journal","badges"]:
				if modal=="play":
					journal_pending=command[1]
					game.enqueue(["pause",true])
				elif command[1]=="badges":
					show_badges(modal=="over")
				else:
					show_journal(4 if modal=="title" else 3 if modal=="over" else 0)
			else:
				if panel in ["journal","badges"] and journal_quick and command[1]=="":
					journal_quick=false
					game.enqueue(["pause",false])
				open_notebook(command[1])
		"book_tab":
			show_journal(command[1])
		"badge_group":
			badge_page=command[1]
		"badge_scroll":
			badge_page=clampi(badge_page+int(command[1]),0,badge_sheets.size()-1)
		"badge_task":
			game.enqueue(command)
			show_journal(1)
		"book_scroll":
			journal_page=clampi(journal_page+int(command[1]),0,journal_limit)
		"book_catalog":
			journal_catalog=not journal_catalog
			journal_page=0
		"chain_page":
			show_journal(3)
			for entry in data.book.report.chains:
				if entry.id==command[1]:
					break
				journal_page+=ceili(entry.steps.size()/7.)
		"task_pin":
			if panel=="journal" and journal_tab==2:
				journal_marked=command[1]
				game.enqueue(command)
		"story_pin":
			if panel=="journal" and journal_tab==0:
				game.enqueue(command)
		"apply":
			dialog=""
			confirming=false
			apply_options()
		"close_settings":
			if panel=="settings" and has_unsaved_settings():
				dialog="unsaved"
				confirming=false
				if pad:
					pad.focused=[]
			else:
				dialog=""
				confirming=false
				open_notebook("")
		"discard_settings":
			dialog=""
			confirming=false
			open_notebook("")
		"confirm":
			dialog=str(command[1])
			confirming=(dialog=="clear")
			if pad:
				pad.focused=[]
		"cancel_dialog":
			dialog=""
			confirming=false
			if pad:
				pad.focused=[]
		"to_title":
			dialog=""
			confirming=false
			panel=""
			game.enqueue(["to_title"])
		"quit":
			dialog=""
			confirming=false
			get_tree().quit()
		"category":
			category=command[1]
			reset_video_scroll()
		"display_tab":
			display_tab=command[1]
			reset_video_scroll()
		"edit":
			draft[command[1]]=int(command[2]) if command[1]=="scale" else command[2]
		"stepper":
			var key=str(command[1])
			var delta=int(command[2]) if command.size()>2 else 1
			draft[key]=posmod(int(draft[key])+delta,choice_count(key))
		"preset":
			draft.merge(video_preset(command[1]),true)
			draft.level=command[1]
		"reset_video":
			draft.merge(video_defaults(2),true)
			draft.level=2
			draft.dynamic=true
		"reset_category":
			reset_category()
		"report_tab":
			claim_tab=command[1]
			claim_offset=0
			confirming=false
			dialog=""
		"scroll":
			claim_offset=clampi(claim_offset+int(command[1]),0,claim_limit)
		"clear":
			if confirming or dialog=="clear":
				game.enqueue(["clearScores"])
				claim_offset=0
				confirming=false
				dialog=""
			else:
				confirming=true
				dialog="clear"
				if pad:
					pad.focused=[]
		"cancel_clear":
			confirming=false
			dialog=""
		"move_picker":
			picker_start=clampi(picker_start+command[1],0,maxi(0,data.city.picker.floors.size()-pick_count))
		"legend":
			return
		"map_layer":
			atlas.set_layer(command[1])
		"landmarks":
			atlas.details=not atlas.details
		"bus":
			atlas.bus.action(atlas,command)
		"map_task":
			atlas.zoom=maxf(atlas.zoom,5.)
			atlas.focus=Vector2(command[1],command[2])
		"map_view":
			atlas.indoor=not atlas.indoor
			atlas.overview()
			map_view_pending=true
		"zoom":
			atlas.magnify(command[1],atlas.region.get_center())
		"locate":
			atlas.focus=atlas.player
			atlas.zoom=5.
		_:
			game.enqueue(command)
	queue_redraw()

func _move_slider(pixel: Vector2) -> void:
	var s=drag.slider
	var local=(pixel-ui_origin)/factor
	var v=lerpf(s[0],s[1],clampf((local.x-drag.rect.position.x)/drag.rect.size.x,0.,1.))
	v=clampf(snappedf(v,s[2]),s[0],s[1])
	var action=drag.action+[v]
	# Coalesce repeated drag events in one frame.
	waiting[str(drag.action)]=action
	queue_redraw()

func _stop_mouse_capture() -> void:
	if mac_mouse and mac_mouse.captured:
		mac_mouse.capture(false,Time.get_ticks_msec())
		game.runtime.macos_left_edges(false)

func sync_mouse_capture() -> void:
	if not mac_mouse or game.no_pointer:
		return
	if not (game.pointer_was_locked and modal=="play" and not game.launch_active()
			and pad.foreground and get_window().has_focus() and Input.mouse_mode==Input.MOUSE_MODE_CAPTURED):
		_stop_mouse_capture()
		return
	if not mac_mouse.captured:
		mac_mouse.capture(true,Time.get_ticks_msec())
	var edges: int = game.runtime.macos_left_edges(true)
	for i in edges:
		if mac_mouse.sample():
			pad.mouse_or_keyboard()
			if mac_mouse.sent:
				_down(size*.5,0,-1)
			else:
				_up(size*.5,0,-1)

func flush_input() -> void:
	for change in waiting.values():
		_dispatch(change)
	waiting.clear()
	for event in pending_motion.values():
		game.enqueue(event)
	pending_motion.clear()

func cancel_input() -> void:
	_stop_mouse_capture()
	drag={}
	gesture=-1
	pressed.clear()
	touch_target.clear()
	pending_motion.clear()
	look_drag=false

func _down(pos: Vector2,which: int,idx: int) -> void:
	pointer=pos
	var is_touch=idx>=0
	var locked=Input.mouse_mode==Input.MOUSE_MODE_CAPTURED and not is_touch
	var hit=_hit(pos) if not locked else {}
	# Tap on release so a finger can start swiping on a switch or stepper.
	if is_touch and graphics_open() and VIDEO_LIST.has_point((pos-ui_origin)/factor) and not hit.get("slider",[]):
		touch_target[idx]=true
		drag={"action":["video_swipe"],"slider":[],"tap":hit.get("action",[]),"offset":video_scroll}
		down_point=pos
		travel=0.
		gesture=idx
		return
	if which==0 and hit:
		touch_target[idx]=true
		if hit.slider or hit.action[0] in ["pan","video_scroll"]:
			drag=hit
			down_point=pos
			travel=0.
			gesture=idx
			if hit.slider:
				_move_slider(pos)
			elif hit.action[0]=="video_scroll":
				video_drag(pos,true)
		else:
			flush_input()
			_dispatch(hit.action)
		return
	if modal!="play":
		return
	if is_touch:
		game.active_fingers[idx]=pos
	elif which==2 or which==1:
		look_drag=true
	_pointer("pointerdown",which,pos,Vector2.ZERO,idx)

func _up(pos: Vector2,which: int,idx: int) -> void:
	flush_input()
	if idx==gesture and not drag.is_empty():
		if drag.action[0]=="pan" and travel<6.:
			atlas.choose((pos-ui_origin)/factor)
		elif drag.action[0]=="video_swipe" and graphics_open() and travel<7. and not drag.tap.is_empty():
			_dispatch(drag.tap)
		drag={}
		gesture=-1
	if which==0 and touch_target.has(idx):
		touch_target.erase(idx)
		return
	if idx>=0:
		game.active_fingers.erase(idx)
	elif which==2 or which==1:
		look_drag=false
	if modal=="play":
		_pointer("pointerup",which,pos,Vector2.ZERO,idx)

func _pointer(kind: String,which: int,position_px: Vector2,rel: Vector2,idx: int) -> void:
	var cmd=["pointer",kind,which,position_px.x,position_px.y,rel.x,rel.y]
	if idx>=0:
		cmd.append(idx)
	if kind=="pointermove":
		if pending_motion.has(idx):
			cmd[5]+=pending_motion[idx][5]
			cmd[6]+=pending_motion[idx][6]
		pending_motion[idx]=cmd
	else:
		game.enqueue(cmd)

func _motion(pos: Vector2,relative: Vector2,idx: int) -> void:
	pointer=pos
	if not drag.is_empty() and gesture==idx:
		if drag.slider:
			_move_slider(pos)
		elif drag.action[0]=="video_scroll":
			video_drag(pos,false)
		elif drag.action[0]=="video_swipe":
			travel=maxf(travel,pos.distance_to(down_point)/factor)
			if travel>=7.:
				set_video_scroll(drag.offset+(down_point.y-pos.y)/factor)
		elif drag.action[0]=="pan":
			travel+=relative.length()
			if travel>5.:
				atlas.pan(relative/factor)
		return
	if modal=="play" and (look_drag or Input.mouse_mode==Input.MOUSE_MODE_CAPTURED or game.active_fingers.has(idx)):
		_pointer("pointermove",0,pos,relative,idx)
	elif Input.mouse_mode!=Input.MOUSE_MODE_CAPTURED:
		var hit=_hit(pos)
		mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND if hit else Control.CURSOR_ARROW
		if modal!="play":
			queue_redraw()

func _wheel(delta: float,pos: Vector2) -> void:
	if not dialog.is_empty():
		return
	if panel in ["journal","badges"]:
		_dispatch(["badge_scroll" if panel=="badges" else "book_scroll",int(signf(delta))])
		return
	if panel:
		if drag.is_empty():
			video_wheel(delta,pos)
		return
	if modal=="map":
		atlas.magnify(pow(1.24,-delta),(pos-ui_origin)/factor)
	elif modal=="choose":
		_dispatch(["move_picker",int(signf(delta))])
	elif modal=="over" and not confirming:
		_dispatch(["scroll",int(signf(delta))])
	elif modal=="play":
		game.enqueue(["wheel",delta*100.])

func _key(code: int,on: bool,echo: bool=false) -> void:
	if not dialog.is_empty():
		if on and not echo and code==KEY_ESCAPE:
			_dispatch(["cancel_clear" if dialog=="clear" else "cancel_dialog"])
		return
	# 长按交互键打开选层或选站后，连发只能移动选项，不能确认。
	if echo and (modal!="choose" or code not in [KEY_W,KEY_S,KEY_UP,KEY_DOWN]):
		return
	if on and video_key(code):
		return
	var confirm=code in [KEY_ENTER,KEY_KP_ENTER]
	if panel=="aftermath":
		if on and (confirm or code in [KEY_ESCAPE,KEY_SPACE]):
			_dispatch(["panel",""])
		return
	if panel=="badges":
		if not on:
			return
		if code in [KEY_J,KEY_ESCAPE] or confirm:
			_dispatch(["panel",""])
		elif code in [KEY_LEFT,KEY_UP,KEY_PAGEUP]:
			_dispatch(["badge_scroll",-1])
		elif code in [KEY_RIGHT,KEY_DOWN,KEY_PAGEDOWN]:
			_dispatch(["badge_scroll",1])
		return
	if panel=="journal":
		if not on:
			return
		if code in [KEY_J,KEY_ESCAPE] or confirm:
			_dispatch(["panel",""])
		elif code in [KEY_LEFT,KEY_RIGHT]:
			_dispatch(["book_tab",journal_tab+(-1 if code==KEY_LEFT else 1)])
		elif code in [KEY_UP,KEY_DOWN,KEY_PAGEUP,KEY_PAGEDOWN]:
			_dispatch(["book_scroll",-1 if code in [KEY_UP,KEY_PAGEUP] else 1])
		elif journal_tab==0 and modal=="pause" and code>=KEY_1 and code<=KEY_6:
			var srows: Array = data.book.get("story", [])
			var sidx: int = int(journal_page)*6+int(code)-KEY_1
			if sidx < srows.size() and not bool(srows[sidx].get("done", false)):
				_dispatch(["story_pin", str(srows[sidx].get("id", ""))])
		elif journal_tab==1 and modal=="pause" and not journal_catalog and code in [KEY_R,KEY_H]:
			_dispatch(["task","swap" if code==KEY_R else "hide"])
		elif journal_tab==1 and modal!="title" and code==KEY_TAB:
			_dispatch(["book_catalog"])
		elif journal_tab==2 and modal=="pause" and code>=KEY_1 and code<=KEY_8 and journal_page*8+code-KEY_1<data.book.challenges.size():
			_dispatch(["task_pin",data.book.challenges[journal_page*8+code-KEY_1][0]])
		return
	if not panel and not confirming and code==KEY_J and modal in ["play","pause","title","over"]:
		if on:
			flush_input()
			_dispatch(["panel","journal"])
		return
	if panel:
		if on and code==KEY_ESCAPE:
			_dispatch(["close_settings"] if panel=="settings" else ["panel",""])
		elif on and confirm:
			flush_input()
			_dispatch(["apply"])
		elif on and panel=="settings" and code in [KEY_TAB,KEY_UP,KEY_DOWN]:
			_dispatch(["category",posmod(category+(-1 if code==KEY_UP else 1),4)])
		return
	if confirming:
		if on and code==KEY_ESCAPE:
			_dispatch(["cancel_clear"])
		return
	if modal=="title" and on and code in [KEY_1,KEY_2,KEY_3,KEY_KP_1,KEY_KP_2,KEY_KP_3]:
		var number=(code-KEY_1) if code in [KEY_1,KEY_2,KEY_3] else code-KEY_KP_1
		_dispatch(["hero",options.heroes[number][0]])
		return
	if modal=="title":
		if on and (confirm or code==KEY_SPACE):
			flush_input()
			_dispatch(["start"])
		return
	if modal=="over":
		if not on:
			return
		if confirm:
			_dispatch(["again",false])
		elif code in [KEY_LEFT,KEY_RIGHT]:
			_dispatch(["report_tab",posmod(claim_tab+(1 if code==KEY_RIGHT else -1),5)])
		elif code in [KEY_UP,KEY_DOWN]:
			_dispatch(["scroll",1 if code==KEY_DOWN else -1])
		elif code==KEY_ESCAPE:
			_dispatch(["again",true])
		return
	if modal=="pause":
		if on and (confirm or code==KEY_ESCAPE):
			_dispatch(["pause",false])
		return
	if not CODES.has(code):
		return
	if modal=="choose" and data.city.picker.get("rail") and code in [KEY_UP,KEY_DOWN,KEY_ENTER,KEY_KP_ENTER]:
		code=KEY_W if code==KEY_UP else KEY_S if code==KEY_DOWN else KEY_E
	if on:
		if pressed.has(code) and not echo:
			return
		pressed[code]=true
	else:
		pressed.erase(code)
	game.enqueue(["key",CODES[code],on])

func _input(event: InputEvent) -> void:
	if not game or not pad or game.halted or game.loading or (game.has_method("launch_blocking") and game.launch_blocking()) or (game.no_pointer and not game.verify_mode):
		return
	if event is InputEventJoypadButton:
		pad.button(event.device,event.button_index,event.pressed)
		return
	if event is InputEventJoypadMotion:
		pad.axis(event.device,event.axis,event.axis_value)
		return
	if mac_mouse and event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT and event.device!=InputEvent.DEVICE_ID_EMULATION:
		sync_mouse_capture()
		if not mac_mouse.accept_event(event.pressed,Time.get_ticks_msec()):
			return
	if (event is InputEventKey and event.pressed) or event is InputEventScreenTouch or event is InputEventMouseButton or (event is InputEventMouseMotion and event.relative.length_squared()>1.):
		pad.mouse_or_keyboard()
	if event is InputEventKey:
		if event.pressed and (event.meta_pressed or event.ctrl_pressed or event.alt_pressed):
			return
		var key=event.physical_keycode if event.physical_keycode else event.keycode
		_key(key,event.pressed,event.echo)
	elif event is InputEventMouseMotion:
		if event.device!=InputEvent.DEVICE_ID_EMULATION:
			_motion(event.position,event.relative,-1)
	elif event is InputEventMouseButton:
		if event.device==InputEvent.DEVICE_ID_EMULATION:
			return
		if event.button_index in [MOUSE_BUTTON_WHEEL_DOWN,MOUSE_BUTTON_WHEEL_UP]:
			if event.pressed:
				_wheel((1 if event.button_index==MOUSE_BUTTON_WHEEL_DOWN else -1)*maxf(event.factor,.1),event.position)
			return
		var m=0 if event.button_index==MOUSE_BUTTON_LEFT else 2 if event.button_index==MOUSE_BUTTON_RIGHT else 1
		if event.pressed:
			_down(event.position,m,-1)
		else:
			_up(event.position,m,-1)
	elif event is InputEventScreenTouch:
		touching=true
		if event.pressed:
			_down(event.position,0,event.index)
		else:
			_up(event.position,0,event.index)
	elif event is InputEventScreenDrag:
		_motion(event.position,event.relative,event.index)
	elif event is InputEventMagnifyGesture and modal=="map":
		atlas.magnify(event.factor,(event.position-ui_origin)/factor)
	elif event is InputEventPanGesture:
		if modal=="map":
			atlas.pan(-event.delta*8.)
		else:
			_wheel(event.delta.y*.28,event.position)
