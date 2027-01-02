extends "res://ui/paper.gd"

const VIDEO_FILE="user://display.cfg"
const CATEGORIES=["画质设置","游戏时间","镜头设置","声音设置"]
const CHOICES={"mode":["无边框全屏","独占全屏","窗口"],"limit":["30 FPS","45 FPS","60 FPS","90 FPS","120 FPS","不限"],
	"motion_blur":["关闭","低","中","高"],"rtx":["关闭","DLSS","DLSS + 路径追踪"],
	"aa":["关闭","FXAA","MSAA 4×","FSR 2.2 时域","MetalFX 时域"],"shadow":["低","中","高","极高"],"fx":["低","中","高","极高"],
	"shadow_range":["近","中","远","极远"],"ssr_quality":["低","中","高","极高"],"ssao_quality":["低","中","高","极高"],"fur":["低","中","高"]}
const VIDEO_RANGES={"exposure":[.75,1.25,.05],"sharpness":[0.,1.,.02],"print_style":[0.,1.,.05],"color_saturation":[.7,1.3,.05],"contrast":[.8,1.2,.05]}
# Single controls occupy the full line. Switches share a line in pairs.
const GRAPHICS_ROWS=[
	["rtx","DLSS 与硬件光追"],["aa","抗锯齿与超分辨率"],["shadow","阴影质量"],["fx","粒子效果"],
	["ssao","环境光遮蔽","bloom","辉光"],["ssr","屏幕空间反射","ssil","间接光照  /  SSIL"],
	["shadow_range","阴影距离"],["ssr_quality","屏幕空间反射质量"],["ssao_quality","环境光遮蔽质量"],["fur","毛发细节"],
	["volumetric","体积光"],["fog","距离雾","lens","热浪扭曲"],["motion_blur","动态模糊"],["outline","轮廓描边"],["print_style","印刷质感"],["sharpness","FSR 2.2 锐度"],["exposure","曝光"],
	["color_saturation","饱和度"],["contrast","对比度"]]
const VIDEO_LIST=Rect2(590,389,728,325)
const VIDEO_TRACK=Rect2(1327,389,48,325)
const VIDEO_ROW_HEIGHT=65.
const LIMITS=[30,45,60,90,120,0]
const SIZES=[Vector2i(1280,720),Vector2i(1360,850),Vector2i(1920,1080),Vector2i(2560,1440),Vector2i(3840,2160)]
const CAMERA_ROWS=[["sens","灵敏度",.4,2.,.05],["dist","跟随距离",1.4,3.6,.05],["pitch","俯角",.20,1.18,.01],["fov","视野角",46.,66.,1.]]
const AUDIO_ROWS=[["master","总音量"],["music","音乐"],["sfx","动作与碰撞"],["amb","环境声"],["ui","界面声"]]
var video: Dictionary={}
var draft: Dictionary={}
var before: Dictionary={}
var video_scroll=0.
var video_grab=0.

func video_preset(level: int) -> Dictionary:
	var preset: Dictionary = game.stage.LIGHTING_PRESETS[level].duplicate()
	preset.aa = game.stage.preferred_aa() if level >= 2 else level
	preset.shadow=level
	preset.fx=level
	preset.bloom=level>0
	preset.ssr=false
	preset.rtx=0
	preset.shadow_range=level
	preset.ssr_quality=level
	preset.ssao_quality=level
	preset.fur=[0,0,1,2][level]
	preset.lens=level>=2
	preset.motion_blur=level if level>=2 else 0
	preset.fog=true
	preset.outline=game.stage.forward_plus and level >= 1
	return preset

func choice_count(k: String) -> int:
	if k == "res":
		return SIZES.size()
	if k == "rtx":
		return game.stage.rtx_limit()+1
	if k == "aa":
		return 5 if game.stage.metal_temporal else 4 if game.stage.forward_plus else 3
	return CHOICES[k].size()

func video_defaults(level: int) -> Dictionary:
	return video_preset(level).merged({"mode":2,"res":1,"limit":4,"sync":OS.get_name()!="macOS","scale":100,
		"exposure":1.,"sharpness":.78,"print_style":.55,"color_saturation":1.,"contrast":1.})

func upgrade_lighting(level: int) -> void:
	# Old presets saved every switch. Only convert exact preset matches.
	var old=video_preset(level)
	old.erase("volumetric")
	old.ssao=level>=2
	old.ssil=false
	if old.keys().all(func(k):return video[k]==old[k]):
		video.merge(game.stage.LIGHTING_PRESETS[level],true)
	else:
		video.volumetric=false

func save_display() -> void:
	var cfg=ConfigFile.new()
	for key in ["cartoon_v2","perf_v3","perf_v4"]:
		cfg.set_value("meta",key,true)
	for k in video:
		cfg.set_value("screen",k,video[k])
	if cfg.save(VIDEO_FILE)!=OK:
		push_warning("画面设置无法保存")

func restore_display() -> void:
	video=video_defaults(int(options.visual.level))
	var cfg=ConfigFile.new()
	if game.no_pointer:
		return
	if cfg.load(VIDEO_FILE)!=OK:
		apply_display(false)
		return
	var migrated=bool(cfg.get_value("meta","cartoon_v2",false))
	var perf_migrated=bool(cfg.get_value("meta","perf_v3",false))
	var latency_migrated=bool(cfg.get_value("meta","perf_v4",false))
	var allowed=video.keys() if migrated else ["mode","res","limit","sync","rtx"]
	for k in allowed:
		var v=cfg.get_value("screen",k,video[k])
		if typeof(v)==typeof(video[k]):
			if v is int:
				var hi=100 if k=="scale" else choice_count(k)-1
				v=clampi(v,50 if k=="scale" else 0,hi)
			elif VIDEO_RANGES.has(k):
				var limits=VIDEO_RANGES[k]
				if not is_finite(v):
					continue
				v=clampf(snappedf(v,limits[2]),limits[0],limits[1])
			video[k]=v
	if not cfg.has_section_key("screen","motion_blur") and not video.lens:
		video.motion_blur=0
	if not perf_migrated and int(options.visual.level) >= 2 and (video.aa == 2 or video.aa == 4) and video.rtx == 0:
		video.aa = game.stage.preferred_aa()
	if not latency_migrated:
		if OS.get_name() == "macOS":
			video.sync = false
		if int(options.visual.level) == 0:
			video.outline = false
	var has_volume=cfg.has_section_key("screen","volumetric")
	if migrated and not has_volume:
		upgrade_lighting(int(options.visual.level))
	if not migrated or not perf_migrated or not latency_migrated or not has_volume:
		save_display()
	apply_display(true)

func apply_display(window_changed: bool) -> void:
	game.stage.graphics=video.duplicate()
	game.stage.last_quality=-1
	game.enqueue(["detail",video.fur,video.fx,video.shadow,video.shadow_range,LIMITS[video.limit],video.fog])
	if game.no_pointer:
		return
	Engine.max_fps=LIMITS[video.limit]
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED if video.sync else DisplayServer.VSYNC_DISABLED)
	if window_changed:
		var win=get_window()
		win.mode=[Window.MODE_FULLSCREEN,Window.MODE_EXCLUSIVE_FULLSCREEN,Window.MODE_WINDOWED][video.mode]
		if video.mode==2:
			var usable=DisplayServer.screen_get_usable_rect(win.current_screen)
			win.size=SIZES[video.res].min(usable.size-Vector2i(28,62))
			win.position=usable.position+(usable.size-win.size)/2
		elif video.mode==1:
			win.size=SIZES[video.res]

func open_notebook(kind: String) -> void:
	panel=kind
	category=0
	display_tab=0
	reset_video_scroll()
	if kind=="settings":
		draft=video.duplicate()
		draft.merge(options.visual,true)
		draft.merge(options.camera,true)
		draft.merge(options.audio,true)
		draft.clock=options.visual.start if data.mode=="title" else options.clock
		before=draft.duplicate()

func has_unsaved_settings() -> bool:
	if panel!="settings" or draft.is_empty():
		return false
	for k in draft:
		var a=before.get(k)
		var b=draft[k]
		if a is float or b is float:
			if not is_equal_approx(float(a),float(b)):
				return true
		elif a!=b:
			return true
	return false

func reset_category() -> void:
	match category:
		0:
			draft.merge(video_defaults(2),true)
			draft.level=2
			draft.dynamic=true
		1:
			draft.clock=9.
			draft.cycle=12
		2:
			draft.sens=1.
			draft.dist=2.45
			draft.pitch=.42
			draft.fov=55.
			draft.invertY=false
			draft.autoCenter=false
		3:
			draft.master=.9
			draft.music=.5
			draft.sfx=.8
			draft.amb=.6
			draft.ui=.7
			draft.muted=false

func graphics_tier() -> int:
	for i in 4:
		var preset=video_preset(i)
		if draft.get("level",-1)==i and preset.keys().all(func(k):return draft.get(k)==preset[k]):
			return i
	return -1

func settings_first_focus() -> Array:
	match category:
		0:
			if display_tab==0:
				var tier=graphics_tier()
				return ["preset",tier if tier>=0 else 2]
			return ["stepper","mode"]
		1:
			return ["edit","clock"]
		2:
			return ["edit","sens"]
		3:
			return ["edit","muted"] if draft.get("muted",false) else ["edit","master"]
	return ["apply"]

func video_row_entries() -> Array:
	var rows=[]
	var plus=game.stage.forward_plus and draft.rtx!=2
	for i in GRAPHICS_ROWS.size():
		var row=GRAPHICS_ROWS[i]
		var k=row[0]
		var items=[]
		if k in ["outline","volumetric"]:
			if (game.stage.forward_plus if k=="outline" else plus):
				items.append(["edit",k])
		elif row.size()==4:
			if plus or k not in ["ssao","ssr"]:
				items.append(["edit",k])
			if plus or row[2]!="ssil":
				items.append(["edit",row[2]])
		elif VIDEO_RANGES.has(k):
			var dis=k=="sharpness" and (draft.aa!=3 or draft.rtx>0)
			if not dis:
				items.append(["edit",k])
		else:
			var locked=(k=="rtx" and game.stage.rtx_limit()==0) or (k=="aa" and draft.rtx>0) \
				or (k in ["ssr_quality","ssao_quality"] and (draft.rtx==2 or not plus)) \
				or (k=="ssr_quality" and not draft.ssr) or (k=="ssao_quality" and not draft.ssao)
			if not locked:
				items.append(["stepper",k])
		if not items.is_empty():
			rows.append({"row":i,"items":items})
	return rows

func scroll_video_to_row(row_idx: int) -> void:
	var top=row_idx*VIDEO_ROW_HEIGHT
	var bottom=(row_idx+1)*VIDEO_ROW_HEIGHT
	var pad_top=0. if row_idx==0 else VIDEO_ROW_HEIGHT*.6
	var pad_bottom=0. if row_idx>=GRAPHICS_ROWS.size()-1 else VIDEO_ROW_HEIGHT*.6
	if top<video_scroll+pad_top:
		set_video_scroll(top-pad_top)
	elif bottom>video_scroll+VIDEO_LIST.size.y-pad_bottom:
		set_video_scroll(bottom-VIDEO_LIST.size.y+pad_bottom)

func apply_options() -> void:
	if panel=="settings":
		for k in draft:
			if before.get(k)==draft[k]:
				continue
			if video.has(k):
				video[k]=draft[k]
			elif k=="clock":
				game.enqueue(["visual","start",draft.clock] if data.mode=="title" else ["clock",draft.clock])
			elif options.camera.has(k):
				game.enqueue(["camera",k,draft[k]])
			elif options.audio.has(k):
				game.enqueue(["volume",k,draft[k]])
			elif options.visual.has(k):
				game.enqueue(["visual",k,draft[k]])
		if video.keys().any(func(k):return video[k]!=before[k]):
			apply_display(video.mode!=before.mode or video.res!=before.res)
			if not game.no_pointer:
				save_display()
	panel=""

func notebook() -> void:
	if panel=="manual":
		manual()
		return
	page_board(Rect2(150,75,1300,756),361)
	art("rings",Rect2(120,110,110,680))
	art("clip",Rect2(1168,43,74,120))
	brand(233,136)
	# Equal top and bottom margins between the logo and bottom edge of the sheet.
	var first=(192+831-(3*94+75))*.5
	for i in 4:
		var y=first+94*i
		var r=Rect2(211,y,302,75)
		var active=category==i
		if active or hovered(r):
			draw_colored_polygon(PackedVector2Array([Vector2(211,y),Vector2(513,y),Vector2(532,y+37.5),Vector2(513,y+75),Vector2(211,y+75)]),INK if active else GOLD)
		icon(["screen","clock","cam","sound"][i],238,y+21,33,GOLD if active else INK)
		ink(CATEGORIES[i],291,y+47,27,TEXT if active else INK,2)
		register(r,["category",i],[],{"skip_pad":true})
	if pad_active():
		keycap(Rect2(246,762,38,28),pad.label("LB"),false,15)
		keycap(Rect2(290,762,38,28),pad.label("RB"),false,15)
		ink("切换分类",340,783,19,QUIET,1)
	ink(CATEGORIES[category],590,173,49,INK,2)
	if has_unsaved_settings():
		var tx=590.+tw(CATEGORIES[category],49,2)+18.
		var badge=Rect2(tx,142,84,30)
		box(badge,RED,3)
		center("未保存",badge,17,TEXT,2)
	ink("0%d / 04"%(category+1),1200,169,22,QUIET,3,166,R)
	draw_rect(Rect2(590,195,776,3),INK)
	match category:
		0: video_panel()
		1: day_panel()
		2:
			var values=["%.2f×"%draft.sens,"%.2f 格"%draft.dist,"%d°"%roundi(rad_to_deg(draft.pitch)),"%d°"%draft.fov]
			for i in CAMERA_ROWS.size():
				var a=CAMERA_ROWS[i]
				adjust(a[0],a[1],315+i*76,values[i],a.slice(2))
			hr(590,581,776)
			switch_row("invertY","反转 Y 轴",635,590,344,false,0)
			switch_row("autoCenter","自动回正",635,1013,353,false,1)
		3:
			for i in AUDIO_ROWS.size():
				var a=AUDIO_ROWS[i]
				adjust(a[0],a[1],309+i*67,"%d%%"%roundi(draft[a[0]]*100),[0.,1.,.01],draft.muted)
			hr(590,617,776)
			switch_row("muted","全部静音",669)
	draw_rect(Rect2(590,725,776,2),INK)
	var back=Rect2(590,745,244,58)
	var back_foc=focused(["close_settings"])
	if back_foc:
		var top=Rect2(back.position+Vector2(0.,-2.),back.size)
		box(Rect2(back.position+Vector2(3.,4.),back.size),INK,4)
		box(top,CARD_FOCUS,4,INK,2)
		keycap(Rect2(604,755,62,36),pad.label("B") if pad_active() else "Esc")
		ink("返回开局" if data.mode=="title" else "返回暂停",678,782,22,INK,2)
	else:
		keycap(Rect2(590,757,67,36),pad.label("B") if pad_active() else "Esc")
		ink("返回开局" if data.mode=="title" else "返回暂停",675,784,22,RED if hovered(back) else INK,1)
	register(back,["close_settings"],[],{"zone":"settings_footer","col":0})
	var reset_label=(pad.label("X")+"  恢复默认") if pad_active() else "恢复默认"
	button(Rect2(893,748,214,56),reset_label,["reset_category"],false,21,GOLD,{"zone":"settings_footer","col":1})
	action(Rect2(1141,744,224,61),"应用" if category==0 else "完成",["apply"],"check",GOLD,{"zone":"settings_footer","col":2})
	if pad_active():
		var left_hint=pad.settings_context_hints()
		var right_hint=[[pad.label("LB")+"/"+pad.label("RB"),"分类"]]
		if category==0:
			right_hint.append([pad.label("LT")+"/"+pad.label("RT"),"子页签"])
		right_hint.append([pad.label("X"),"恢复默认"])
		right_hint.append([pad.label("Start"),"应用"])
		right_hint.append([pad.label("B"),"返回"])
		footer_hints(left_hint,right_hint,846.)

func switch_row(k: String,title: String,y: float,x: float=590,w: float=776,disabled: bool=false,col: int=0) -> void:
	var r=Rect2(x,y-28,w,56)
	var tile_r=Rect2(x-8.,y-28.,w+12.,56.)
	var on=draft[k]
	var foc=not disabled and focused(["edit",k,not on])
	paper_row_bg(tile_r,foc)
	var tx=x+16. if foc else x
	ink(title,tx,y+8,24,QUIET if disabled else SEA if hovered(r) else INK,2 if foc else 1)
	var pos=x+w-86
	if disabled:
		icon("lock",pos,y-11,22,QUIET)
		ink("不可用",pos+27,y+6,18,QUIET,1)
		return
	box(Rect2(pos,y-20,86,40),SEA if on else Color("#D7CCAB"),20,INK,2)
	draw_circle(Vector2(pos+(65 if on else 21),y),16,INK,true,-1,true)
	draw_circle(Vector2(pos+(65 if on else 21),y),14,GOLD if on else TEXT,true,-1,true)
	center("开" if on else "关",Rect2(pos+(9 if on else 45),y-20,32,40),18,TEXT if on else INK)
	register(r,["edit",k,not on],[],{"kind":"switch","col":col,"zone":"settings_body"})

func _slider_pad_step(k: String,limits: Array) -> float:
	match k:
		"master","music","sfx","amb","ui": return .05
		"clock": return .5
		"pitch": return .02
		"dist": return .10
		"sharpness": return .04
		_: return float(limits[2])

func adjust(k: String,title: String,y: float,value: String,limits: Array,disabled: bool=false,right: float=1366) -> void:
	var col=QUIET if disabled else INK
	var row_r=Rect2(582.,y-28.,right-578.,56.)
	var foc=not disabled and focused(["edit",k])
	paper_row_bg(row_r,foc)
	var tx=606. if foc else 590.
	ink(title,tx,y+8,24,col,2 if foc else 1)
	ink(value,right-174,y+8,24,col,3,174,R)
	var r=Rect2(825,y-28,right-1014,56)
	var filled=r.size.x*clampf(inverse_lerp(limits[0],limits[1],draft[k]),0,1)
	box(Rect2(825,y-5,r.size.x,10),Color("#C6B999"),3)
	box(Rect2(825,y-5,filled,10),EDGE if disabled else SEA,3)
	if foc:
		for s in [-1,1]:
			var ax=806. if s<0 else r.end.x+12.
			draw_colored_polygon(PackedVector2Array([
				Vector2(ax+s*4.5,y),
				Vector2(ax-s*3.5,y-5.5),
				Vector2(ax-s*3.5,y+5.5)
			]),INK)
	var pos=Vector2(825+filled,y)
	var outer=19. if foc else 17.
	draw_circle(pos,outer,col,true,-1,true)
	draw_circle(pos,outer-3.,SOFT if disabled else TEXT if (hovered(r) or foc) else GOLD,true,-1,true)
	draw_circle(pos,4.5 if foc else 4.,col,true,-1,true)
	if not disabled:
		register(r,["edit",k],limits,{"kind":"slider","pad_step":_slider_pad_step(k,limits),"fine_step":float(limits[2]),"zone":"settings_body","row_rect":row_r})

func stepper(k: String,title: String,y: float,lock_text: String="",right: float=1366) -> void:
	var n=choice_count(k)
	var index=int(draft[k])
	var value="%d × %d"%[SIZES[index].x,SIZES[index].y] if k=="res" else CHOICES[k][index]
	var locked=not lock_text.is_empty()
	var row_r=Rect2(582.,y-28.,right-578.,56.)
	var foc=not locked and focused(["stepper",k])
	paper_row_bg(row_r,foc)
	var tx=606. if foc else 590.
	ink(title,tx,y+8,24,QUIET if locked else INK,2 if foc else 1)
	var r=Rect2(right-374,y-23,370,46)
	box(r,TEXT if foc else Color("#E9DDBC"),3,INK if foc else CLEAR,2)
	center(lock_text if locked else value,r,23,QUIET if locked else INK,2 if foc else 1)
	if locked:
		icon("lock",right-39,y-12,24,QUIET)
		return
	register(row_r,["stepper",k],[],{"kind":"stepper","key":k,"pad_only":true,"zone":"settings_body"})
	for direction in [-1,1]:
		var x=r.position.x+2 if direction<0 else r.end.x-54
		var area=Rect2(x,y-23,52,46)
		box(area,SEA if (hovered(area) or foc) else INK,3)
		icon("back" if direction<0 else "arrow",x+14,y-12,24,TEXT)
		register(area,["edit",k,posmod(index+direction,n)],[],{"skip_pad":true})

func graphics_open() -> bool:
	return panel=="settings" and category==0 and display_tab==0

func video_limit() -> float:
	return maxf(0.,GRAPHICS_ROWS.size()*VIDEO_ROW_HEIGHT-VIDEO_LIST.size.y)

func reset_video_scroll() -> void:
	video_scroll=0.
	video_grab=0.

func set_video_scroll(offset: float) -> void:
	var next=clampf(offset,0.,video_limit())
	if is_equal_approx(next,video_scroll):
		return
	video_scroll=next
	# The next click can arrive before _draw has rebuilt this list.
	for i in range(hit_zones.size()-1,-1,-1):
		if hit_zones[i].action[0] in ["edit","stepper"] and VIDEO_LIST.intersects(hit_zones[i].rect):
			hit_zones.remove_at(i)
	queue_redraw()

func video_wheel(delta: float,pos: Vector2) -> bool:
	if not graphics_open() or not Rect2(560,204,836,521).has_point((pos-ui_origin)/factor):
		return false
	set_video_scroll(video_scroll+delta*VIDEO_ROW_HEIGHT)
	return true

func video_key(code: int) -> bool:
	if not graphics_open():
		return false
	match code:
		KEY_HOME: set_video_scroll(0.)
		KEY_END: set_video_scroll(video_limit())
		KEY_PAGEUP: set_video_scroll(video_scroll-VIDEO_LIST.size.y+VIDEO_ROW_HEIGHT)
		KEY_PAGEDOWN: set_video_scroll(video_scroll+VIDEO_LIST.size.y-VIDEO_ROW_HEIGHT)
		_: return false
	return true

func video_thumb() -> Rect2:
	var h=VIDEO_TRACK.size.y*VIDEO_LIST.size.y/(video_limit()+VIDEO_LIST.size.y)
	var top=VIDEO_TRACK.position.y+(VIDEO_TRACK.size.y-h)*video_scroll/maxf(1.,video_limit())
	return Rect2(VIDEO_TRACK.get_center().x-10,top,20,h)

func video_drag(pos: Vector2,begin: bool) -> void:
	if not graphics_open():
		return
	var y=((pos-ui_origin)/factor).y
	var thumb=video_thumb()
	if begin:
		video_grab=y-thumb.position.y if y>=thumb.position.y and y<=thumb.end.y else thumb.size.y*.5
	var travel=VIDEO_TRACK.size.y-thumb.size.y
	set_video_scroll(video_limit()*(y-video_grab-VIDEO_TRACK.position.y)/maxf(1.,travel))

func graphics_row(row: Array,y: float) -> void:
	var k=row[0]
	var plus=game.stage.forward_plus and draft.rtx!=2
	var right=VIDEO_LIST.end.x
	if k in ["outline","volumetric"]:
		var available=game.stage.forward_plus if k=="outline" else plus
		switch_row(k,row[1],y,590,VIDEO_LIST.size.x,not available,0)
	elif row.size()==4:
		switch_row(k,row[1],y,590,335,not plus and k in ["ssao","ssr"],0)
		switch_row(row[2],row[3],y,967,351,not plus and row[2]=="ssil",1)
	elif VIDEO_RANGES.has(k):
		var disabled=k=="sharpness" and (draft.aa!=3 or draft.rtx>0)
		var value="需选 FSR 2.2" if disabled else "%d%%"%roundi(draft[k]*100.)
		adjust(k,row[1],y,value,VIDEO_RANGES[k],disabled,right)
	else:
		var hint=""
		if k=="rtx" and game.stage.rtx_limit()==0:
			hint="DLSS 不可用"
		elif k=="aa" and draft.rtx>0:
			hint="由 DLSS 接管"
		elif k in ["ssr_quality","ssao_quality"] and draft.rtx==2:
			hint="由路径追踪接管"
		elif k in ["ssr_quality","ssao_quality"] and not plus:
			hint="当前渲染器不可用"
		elif k=="ssr_quality" and not draft.ssr:
			hint="需开启屏幕空间反射"
		elif k=="ssao_quality" and not draft.ssao:
			hint="需开启环境光遮蔽"
		stepper(k,row[1],y,hint,right)

func graphics_list() -> void:
	var start=hit_zones.size()
	var first=floori(video_scroll/VIDEO_ROW_HEIGHT)
	var last=ceili((video_scroll+VIDEO_LIST.size.y)/VIDEO_ROW_HEIGHT)
	for i in range(first,mini(last,GRAPHICS_ROWS.size())):
		graphics_row(GRAPHICS_ROWS[i],VIDEO_LIST.position.y+(i+.5)*VIDEO_ROW_HEIGHT-video_scroll)
	# This notebook draws onto a single canvas. Mask only the two row edges
	# before drawing the fixed presets and footer, and clip input separately.
	for y in [VIDEO_LIST.position.y-VIDEO_ROW_HEIGHT,VIDEO_LIST.end.y]:
		var mask=Rect2(VIDEO_LIST.position.x-16,y,VIDEO_LIST.size.x+28,VIDEO_ROW_HEIGHT)
		draw_rect(mask,PAPER)
		grain(mask)
	var clip_box=Rect2(VIDEO_LIST.position.x-12,VIDEO_LIST.position.y,VIDEO_LIST.size.x+20,VIDEO_LIST.size.y)
	for i in range(hit_zones.size()-1,start-1,-1):
		var rect=clip_box.intersection(hit_zones[i].rect)
		if rect.size.y<36.:
			hit_zones.remove_at(i)
		else:
			hit_zones[i].rect=rect
	var thumb=video_thumb()
	var mid=thumb.get_center()
	box(Rect2(mid.x-5,VIDEO_TRACK.position.y,10,VIDEO_TRACK.size.y),Color("#D0C3A0"),5)
	box(thumb,INK if hovered(VIDEO_TRACK) else SEA,9)
	for y in [-6,0,6]:
		hr(mid.x-5,mid.y+y,10,TEXT)
	register(VIDEO_TRACK,["video_scroll"],[],{"skip_pad":true})

func video_panel() -> void:
	for i in 2:
		var r=Rect2(590+i*394,219,382,56)
		var lbl=(pad.label("LT" if i==0 else "RT")+"  "+["图形质量","显示与帧率"][i]) if pad_active() else ["图形质量","显示与帧率"][i]
		button(r,lbl,["display_tab",i],display_tab==i,23,GOLD,{"zone":"display_tab","col":i})
	if display_tab==0:
		graphics_list()
		var tier=graphics_tier()
		ink("画质预设",590,337,24,INK,1)
		if tier<0:
			ink("自定义",705,337,19,RED,1)
		for i in 4:
			button(Rect2(794+i*145,300,137,56),CHOICES.shadow[i],["preset",i],tier==i,23,GOLD,{"zone":"preset","col":i})
		hr(590,378,776)
	else:
		stepper("mode","窗口模式",326)
		stepper("res","分辨率",395,"跟随桌面" if draft.mode==0 else "")
		stepper("limit","帧率上限",464)
		switch_row("sync","垂直同步",533)
		hr(590,569,776)
		switch_row("dynamic","动态分辨率",609)
		adjust("scale","渲染比例上限" if draft.dynamic else "渲染比例",678,"%d%%"%draft.scale,[50,100,5])

func day_panel() -> void:
	var hour=draft.clock
	var night=hour<6 or hour>=18
	var sky=Color("#E19E59") if (hour>=5 and hour<8) or (hour>=16 and hour<19) else Color("#25414C") if night else Color("#76A79A")
	var t=(fposmod(hour+6,24) if night else hour-6)/12.
	var sun=Vector2(630+696*t,386-77*sin(t*PI))
	var frame=Rect2(590,262,776,188)
	draw_rect(frame,sky)
	for i in 50:
		var f=i/50.
		draw_line(Vector2(630+696*f,386-77*sin(f*PI)),Vector2(636+696*f,386-77*sin((f+.009)*PI)),TEXT,1.5,true)
	draw_circle(sun,29,TEXT if night else GOLD,true,-1,true)
	if night:
		draw_circle(sun+Vector2(12,-9),23,sky,true,-1,true)
	for i in 32:
		var h=24+(i*73+i*i*11)%74
		draw_rect(Rect2(590+i*24,450-h,23,h),Color(DEEP,.6))
	for i in 31:
		var h=16+(i*41+i*i*3)%46
		draw_rect(Rect2(590+i*25,450-h,24,h),INK)
		if night and i%2 and h>25:
			draw_rect(Rect2(598+25*i,461-h,6,7),GOLD)
	grain(frame)
	draw_rect(frame,INK,false,2)
	var clock_text="%02d:%02d"%[int(hour),int(hour*60)%60]
	box(Rect2(606,278,196,62),INK,3)
	ink(clock_text,624,319,29,TEXT,3)
	ink("深夜" if hour<5 else "清晨" if hour<8 else "上午" if hour<12 else "下午" if hour<17 else "傍晚" if hour<19 else "夜间",736,318,21,GOLD,1)
	adjust("clock","开局时刻" if data.mode=="title" else "本局时刻",503,clock_text,[0.,23.75,.25])
	hr(590,555,776)
	ink("昼夜周期",590,616,24,INK,1)
	for i in 5:
		var n=[3,6,12,24,0][i]
		button(Rect2(770+120*i,580,112,56),"%d 分钟"%n if n else "固定",["edit","cycle",n],draft.cycle==n,22,GOLD,{"zone":"cycle","col":i})
	ink("现实 %d 分钟，潮湾过一天。"%draft.cycle if draft.cycle else "时刻固定在 "+clock_text+"。",770,682,22,QUIET,1)

func open_spread() -> void:
	page_board(Rect2(131,76,1336,735))
	draw_rect(Rect2(795,79,15,728),Color("#DCCA9F"))
	art("rings",Rect2(756,114,110,680))
	art("clip",Rect2(1173,47,74,120))

func manual() -> void:
	open_spread()
	icon("book",202,141,53)
	ink("操作手册",278,187,51,INK,2)
	brand(896,138,INK,.93)
	var left=[["W A S D","移动，走过车门上下车"],["空格","跳跃，空中再按砸屎反弹"],["Shift","起跑冲撞，按住奔跑"],["鼠标 滚轮","转视角，滚轮拉近或拉远镜头"],["M","打开或收起地图"]]
	var right=[["左键","拉屎、蓄满喷射、空投助跳"],["左键 空格","被抓时还有料就能按键挣脱"],["E","交互 / 按住拖拽，松开甩出"],["W S","选择楼层，按 E 确认"],["Esc","暂停或返回"]]
	if pad_active():
		left=[["左摇杆","轻推慢走，走过车门上下车"],[pad.label("A"),"跳跃，空中再按砸屎反弹"],[pad.label("LT")+" "+pad.label("B"),"冲刺与奔跑"],["右摇杆","转视角，按下回正"],[pad.label("Back"),"打开或收起地图"]]
		right[0][0]=pad.label("RT")
		right[1][0]=pad.label("RT")+" "+pad.label("A")
		right[2][0]=pad.label("X")
		right[3]=["方向键","选择楼层，按 "+pad.label("A")+" 确认"]
		right[4]=[pad.label("Start"),"暂停或继续"]
	for i in 2:
		var x=202 if i==0 else 895
		icon("map" if i==0 else "bolt",x,264,31,SEA)
		ink("移动与视角" if i==0 else "动作与交互",x+47,292,29,SEA,2)
		draw_rect(Rect2(x,315,512,3),INK)
		for j in 5:
			var row=[left,right][i][j]
			var y=375+75*j
			var offset=x
			for key in row[0].split(" "):
				var width=maxf(38,tw(key,19,1)+23)
				keycap(Rect2(offset,y-28,width,40),key)
				offset+=width+7
			ink(row[1],x+204,y+3,23,INK,1,316)
			draw_dashed_line(Vector2(x,y+27),Vector2(x+512,y+27),EDGE,1.5,6)
	keycap(Rect2(202,729,48,39),pad.label("Y") if pad_active() else "J")
	ink("任务档案",406,757,23,INK,1)
	if not pad_active():
		keycap(Rect2(548,729,48,39),"Q")
		ink("翻滚 / 放下",610,757,22,INK,1)
	ink("存量低于 10% 只能挣脱",895,739,18,SEA,1)
	ink("蓄满再憋会自动喷射",895,767,18,SEA,1)
	action(Rect2(1155,715,252,63),"返回",["panel",""],"back")
