extends "res://ui/paper.gd"

const VIDEO_FILE="user://display.cfg"
const CATEGORIES=["画质设置","游戏时间","镜头设置","声音设置"]
const PRESETS=[
	{"aa":0,"shadow":0,"fx":0,"ssao":false,"bloom":false,"ssr":false,"ssil":false},
	{"aa":1,"shadow":1,"fx":1,"ssao":false,"bloom":true,"ssr":false,"ssil":false},
	{"aa":1,"shadow":2,"fx":2,"ssao":true,"bloom":true,"ssr":false,"ssil":false},
	{"aa":1,"shadow":3,"fx":3,"ssao":true,"bloom":true,"ssr":false,"ssil":false}]
const CHOICES={"mode":["无边框全屏","独占全屏","窗口"],"limit":["30 FPS","45 FPS","60 FPS","90 FPS","120 FPS","不限"],
	"rtx":["关闭","DLSS","DLSS + 路径追踪"],
	"aa":["关闭","FXAA","MSAA 4×","FSR 2.2 时域","MetalFX 时域"],"shadow":["低","中","高","极高"],"fx":["低","中","高","极高"],
	"shadow_range":["近","中","远","极远"],"ssr_quality":["低","中","高","极高"],"ssao_quality":["低","中","高","极高"],"fur":["低","中","高"]}
const VIDEO_RANGES={"exposure":[.75,1.25,.05],"sharpness":[0.,1.,.02],"color_saturation":[.7,1.3,.05],"contrast":[.8,1.2,.05]}
# Single controls occupy the full line. Switches share a line in pairs.
const GRAPHICS_ROWS=[
	["rtx","DLSS 与硬件光追"],["aa","抗锯齿与超分辨率"],["shadow","阴影质量"],["fx","粒子效果"],
	["ssao","环境光遮蔽","bloom","辉光"],["ssr","屏幕空间反射","ssil","间接光照  /  SSIL"],
	["shadow_range","阴影距离"],["ssr_quality","屏幕空间反射质量"],["ssao_quality","环境光遮蔽质量"],["fur","毛发细节"],
	["fog","距离雾","lens","镜头特效"],["outline","轮廓描边"],["sharpness","FSR 2.2 锐度"],["exposure","曝光"],
	["color_saturation","饱和度"],["contrast","对比度"]]
const VIDEO_LIST=Rect2(590,389,728,325)
const VIDEO_TRACK=Rect2(1327,389,48,325)
const VIDEO_ROW_HEIGHT=65.
const LIMITS=[30,45,60,90,120,0]
const SIZES=[Vector2i(1280,720),Vector2i(1360,850),Vector2i(1920,1080),Vector2i(2560,1440),Vector2i(3840,2160)]
const CAMERA_ROWS=[["sens","灵敏度",.4,2.,.05],["dist","跟随距离",2.2,4.6,.05],["pitch","俯角",.20,1.08,.01],["fov","视野角",46.,66.,1.]]
const AUDIO_ROWS=[["master","总音量"],["music","音乐"],["sfx","动作与碰撞"],["amb","环境声"],["ui","界面声"]]
var video: Dictionary={}
var draft: Dictionary={}
var before: Dictionary={}
var video_scroll=0.
var video_grab=0.

func video_preset(level: int) -> Dictionary:
	var preset = PRESETS[level].duplicate()
	preset.rtx=0
	preset.shadow_range=level
	preset.ssr_quality=level
	preset.ssao_quality=level
	preset.fur=[0,0,1,2][level]
	preset.lens=level>=2
	preset.fog=true
	preset.outline=game.stage.forward_plus
	if level >= 2:
		preset.aa = game.stage.preferred_aa()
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
	return video_preset(level).merged({"mode":2,"res":1,"limit":4,"sync":true,"scale":100,
		"exposure":1.,"sharpness":.78,"color_saturation":1.,"contrast":1.})

func restore_display() -> void:
	video=video_defaults(int(options.visual.level))
	var cfg=ConfigFile.new()
	if game.no_pointer:
		return
	if cfg.load(VIDEO_FILE)!=OK:
		apply_display(false)
		return
	var migrated=bool(cfg.get_value("meta","cartoon_v2",false))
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
	if not migrated:
		var fresh=ConfigFile.new()
		fresh.set_value("meta","cartoon_v2",true)
		for k in video:
			fresh.set_value("screen",k,video[k])
		fresh.save(VIDEO_FILE)
	apply_display(true)

func apply_display(window_changed: bool) -> void:
	game.stage.graphics=video.duplicate()
	game.stage.last_quality=-1
	game.enqueue(["detail",video.fur,video.fx,video.shadow,video.shadow_range,LIMITS[video.limit]])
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
				var cfg=ConfigFile.new()
				cfg.set_value("meta","cartoon_v2",true)
				for k in video:
					cfg.set_value("screen",k,video[k])
				if cfg.save(VIDEO_FILE)!=OK:
					push_warning("画面设置无法保存")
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
		register(r,["category",i])
	ink(CATEGORIES[category],590,173,49,INK,2)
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
			switch_row("invertY","反转 Y 轴",635,590,344)
			switch_row("autoCenter","自动回正",635,1013,353)
		3:
			for i in AUDIO_ROWS.size():
				var a=AUDIO_ROWS[i]
				adjust(a[0],a[1],309+i*67,"%d%%"%roundi(draft[a[0]]*100),[0.,1.,.01],draft.muted)
			hr(590,617,776)
			switch_row("muted","全部静音",669)
	draw_rect(Rect2(590,725,776,2),INK)
	var back=Rect2(590,745,240,60)
	keycap(Rect2(590,757,67,36),pad.label("B") if pad_active() else "Esc")
	ink("返回开局" if data.mode=="title" else "返回暂停",675,784,22,RED if hovered(back) else INK,1)
	register(back,["panel",""])
	if category==0:
		button(Rect2(901,748,199,56),"恢复默认",["reset_video"],false,22)
	action(Rect2(1141,744,224,61),"应用" if category==0 else "完成",["apply"],"check")

func switch_row(k: String,title: String,y: float,x: float=590,w: float=776,disabled: bool=false) -> void:
	var r=Rect2(x,y-30,w,60)
	ink(title,x,y+8,24,QUIET if disabled else SEA if hovered(r) else INK,1)
	var pos=x+w-86
	if disabled:
		icon("lock",pos,y-11,22,QUIET)
		ink("不可用",pos+27,y+6,18,QUIET,1)
		return
	var on=draft[k]
	box(Rect2(pos,y-20,86,40),SEA if on else Color("#D7CCAB"),20,INK,2)
	draw_circle(Vector2(pos+(65 if on else 21),y),16,INK,true,-1,true)
	draw_circle(Vector2(pos+(65 if on else 21),y),14,GOLD if on else TEXT,true,-1,true)
	center("开" if on else "关",Rect2(pos+(9 if on else 45),y-20,32,40),18,TEXT if on else INK)
	register(r,["edit",k,not on])

func adjust(k: String,title: String,y: float,value: String,limits: Array,disabled: bool=false,right: float=1366) -> void:
	var col=QUIET if disabled else INK
	ink(title,590,y+8,24,col,1)
	ink(value,right-174,y+8,24,col,3,174,R)
	var r=Rect2(825,y-28,right-1014,56)
	var filled=r.size.x*clampf(inverse_lerp(limits[0],limits[1],draft[k]),0,1)
	box(Rect2(825,y-5,r.size.x,10),Color("#C6B999"),3)
	box(Rect2(825,y-5,filled,10),EDGE if disabled else SEA,3)
	var pos=Vector2(825+filled,y)
	draw_circle(pos,17,col,true,-1,true)
	draw_circle(pos,14,SOFT if disabled else TEXT if hovered(r) else GOLD,true,-1,true)
	draw_circle(pos,4,col,true,-1,true)
	if not disabled:
		register(r,["edit",k],limits)

func stepper(k: String,title: String,y: float,lock_text: String="",right: float=1366) -> void:
	var n=choice_count(k)
	var index=int(draft[k])
	var value="%d × %d"%[SIZES[index].x,SIZES[index].y] if k=="res" else CHOICES[k][index]
	var locked=not lock_text.is_empty()
	ink(title,590,y+8,24,QUIET if locked else INK,1)
	var r=Rect2(right-374,y-25,374,50)
	box(r,Color("#E9DDBC"),3)
	center(lock_text if locked else value,r,23,QUIET if locked else INK)
	if locked:
		icon("lock",right-39,y-12,24,QUIET)
		return
	for direction in [-1,1]:
		var x=r.position.x+2 if direction<0 else right-54
		var area=Rect2(x,y-25,52,50)
		box(area,SEA if hovered(area) else INK,3)
		icon("back" if direction<0 else "arrow",x+14,y-12,24,TEXT)
		register(area,["edit",k,posmod(index+direction,n)])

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
		if hit_zones[i].action[0]=="edit" and VIDEO_LIST.intersects(hit_zones[i].rect):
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
	if k=="outline":
		switch_row(k,row[1],y,590,VIDEO_LIST.size.x,not game.stage.forward_plus)
	elif row.size()==4:
		switch_row(k,row[1],y,590,335,not plus and k in ["ssao","ssr"])
		switch_row(row[2],row[3],y,967,351,not plus and row[2]=="ssil")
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
		var mask=Rect2(VIDEO_LIST.position.x-6,y,VIDEO_LIST.size.x+12,VIDEO_ROW_HEIGHT)
		draw_rect(mask,PAPER)
		grain(mask)
	for i in range(hit_zones.size()-1,start-1,-1):
		var rect=VIDEO_LIST.intersection(hit_zones[i].rect)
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
	register(VIDEO_TRACK,["video_scroll"])
	var guide="%s / %s 翻页"%[pad.label("X"),pad.label("Y")] if pad_active() else "滚轮  ·  PgUp / PgDn 翻页"
	ink(guide,809,169,19,QUIET,1,328,R)

func video_panel() -> void:
	for i in 2:
		button(Rect2(590+i*394,219,382,56),["图形质量","显示与帧率"][i],["display_tab",i],display_tab==i,23)
	if display_tab==0:
		graphics_list()
		var tier=-1
		for i in 4:
			var preset=video_preset(i)
			if draft.level==i and preset.keys().all(func(k):return draft[k]==preset[k]):
				tier=i
		ink("画质预设",590,337,24,INK,1)
		if tier<0:
			ink("自定义",705,337,19,RED,1)
		for i in 4:
			button(Rect2(794+i*145,300,137,56),CHOICES.shadow[i],["preset",i],tier==i,23)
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
		button(Rect2(770+120*i,580,112,56),"%d 分钟"%n if n else "固定",["edit","cycle",n],draft.cycle==n,22)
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
	var left=[["W A S D","移动，走过车门上下车"],["Shift","起跑冲撞，按住奔跑"],["鼠标","移动或右键拖动转视角"],["滚轮","拉近或拉远镜头"],["M","打开或收起地图"]]
	var right=[["空格","轻按拉屎，蓄满松手向前喷射"],["空格","被抓时还有料就能按键挣脱"],["E","翻找、开门、呼梯"],["W S","选择楼层，按 E 确认"],["Esc","暂停或返回"]]
	if pad_active():
		left=[["左摇杆","轻推慢走，走过车门上下车"],[pad.label("RT")+" "+pad.label("B"),"冲撞与奔跑"],["右摇杆","转视角，按下回正"],[pad.label("LB")+" "+pad.label("RB"),"镜头缩放与菜单换页"],[pad.label("Y"),"打开或收起地图"]]
		right[0][0]=pad.label("A")
		right[1][0]=pad.label("A")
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
	ink("暂停时打开任务档案" if pad_active() else "任务档案",406,757,23,INK,1)
	ink("存量低于 10% 只能挣脱",895,739,18,SEA,1)
	ink("蓄满再憋会自动喷射",895,767,18,SEA,1)
	action(Rect2(1155,715,252,63),"返回",["panel",""],"back")
