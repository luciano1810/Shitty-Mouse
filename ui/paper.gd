extends Control
## All input regions are built from the same logical coordinates as the ink.
## 3D resolution may change during a frame without scaling this canvas.
const INK = Color("#172F2B")
const PAPER = Color("#F7ECCA")
const MINT = Color("#A8D3B6")
const TEXT = Color("#FFF6DA")
const SOFT = Color("#E3D7B7")
const QUIET = Color("#52665B")
const EDGE = Color("#B8B598")
const GOLD = Color("#FFCA46")
const VERMILION = Color("#FF664F")
const HUD = Color("#112F2BEF")
const RED = Color("#B93425")
const SEA = Color("#286558")
const DEEP = Color("#0F322F")
const KRAFT = Color("#D8B879")
const PARCH = Color("#E7D5A9")
const PAGE = Vector2(1600,900)
const CLEAR = Color(0,0,0,0)
const L = HORIZONTAL_ALIGNMENT_LEFT
const R = HORIZONTAL_ALIGNMENT_RIGHT
const C = HORIZONTAL_ALIGNMENT_CENTER
var game
var data: Dictionary = {}
var options: Dictionary = {}
var bundled_font: FontFile
var font_body: Font
var font_strong: Font
var font_heavy: Font
var font_mono: Font
var hit_zones: Array = []
var ui_origin = Vector2.ZERO
var factor = 1.
var pointer = Vector2(-100,-100)
var paper_styles: Dictionary = {}
var pictures: Dictionary = {}
var display_font: Font
var art_cache: Dictionary = {}
var panel = ""
var category = 0
var display_tab = 0
var claim_tab = 0
var claim_offset = 0
var claim_limit = 0
var confirming = false
var picker_start = 0
var atlas
var touching = false
var pad

func pad_active() -> bool:
	return pad!=null and pad.active

func pad_map_key() -> String:
	return pad.label("Y") if pad_active() else "M"

func pad_map_guide(indoor: bool) -> String:
	var action="左摇杆移光标    ·    %s 标记"%pad.label("A")
	if indoor:
		return action+"    ·    %s 全城地图"%pad.label("X")
	var view="%s 本层"%pad.label("X") if atlas.room else "R3 定位"
	return action+"    ·    右摇杆平移    ·    %s/%s 缩放    ·    %s"%[pad.label("LT"),pad.label("RT"),view]

func control_hint(value) -> String:
	return pad.hint(str(value)) if pad_active() else str(value)

func system_type(names: Array,weight: int) -> Font:
	var base = SystemFont.new()
	base.font_names = PackedStringArray(names)
	base.font_weight = weight
	base.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_AUTO
	base.allow_system_fallback = true
	if bundled_font:
		base.fallbacks = [bundled_font]
	if weight >= 700:
		var variety = FontVariation.new()
		variety.base_font = base
		variety.variation_embolden = .38 if weight >= 850 else .16
		return variety
	return base

func make_paper() -> void:
	texture_repeat=CanvasItem.TEXTURE_REPEAT_DISABLED
	if OS.get_name() in ["Windows","Linux"]:
		var root = ProjectSettings.globalize_path("res://") if OS.has_feature("editor") else OS.get_executable_path().get_base_dir()
		var path = root.path_join("engine/NotoSansCJKsc-Regular.otf")
		if FileAccess.file_exists(path):
			var face = FontFile.new()
			if face.load_dynamic_font(path) == OK:
				bundled_font = face
	var local_type = ["Avenir Next", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei", "Arial Unicode MS"]
	font_body = system_type(local_type,500)
	font_strong = system_type(local_type,700)
	font_heavy = system_type(local_type,900)
	font_mono = system_type(["Menlo","PingFang SC","Noto Sans Mono"],700)
	for id in ["rat","capybara","hamster"]:
		pictures[id] = load("res://ui/"+id+".png")
	display_font = system_type(["Impact","Menlo","PingFang SC"],700)

func art(key: String,rect: Rect2,tint: Color=Color.WHITE) -> void:
	if not art_cache.has(key):
		var fname = "res://ui/art/"+key+(".svg" if key.begins_with("end_") or key.begins_with("ic_") else ".png")
		art_cache[key]=load(fname) if ResourceLoader.exists(fname) else load("res://ui/art/end_unknown.svg")
	draw_texture_rect(art_cache[key],rect,false,tint)

func icon(key: String,x: float,y: float,d: float,tint: Color=INK) -> void:
	art("ic_"+key,Rect2(x,y,d,d).grow(d/12.),tint)

func brand(x: float,y: float,tint: Color=INK,s: float=1.) -> void:
	art("brand",Rect2(x-3,y-3,210*s,62*s),tint)

func tilt(at: Vector2,deg: float=0.,pivot: Vector2=Vector2.ZERO) -> Transform2D:
	var rad=deg_to_rad(deg)
	var offset=at+pivot-pivot.rotated(rad)
	draw_set_transform(ui_origin+offset*factor,rad,Vector2.ONE*factor)
	return Transform2D(rad,offset)

func level_marks(x: float,y: float,level: int,step: float=25) -> void:
	for i in 6:
		var corner=Vector2(x+i*step,y)
		var pts=PackedVector2Array([corner+Vector2(4,0),corner+Vector2(step-4,0),corner+Vector2(step-8,21),corner+Vector2(0,21)])
		draw_colored_polygon(pts,RED if i<level else Color("#D2C8AA"))

func plane(offset: Vector2, zoom: float) -> void:
	factor = zoom
	ui_origin = offset
	draw_set_transform(offset,0,Vector2.ONE*zoom)

func desktop(paused: bool=false) -> void:
	draw_set_transform(Vector2.ZERO,0,Vector2.ONE)
	if paused:
		draw_rect(Rect2(Vector2.ZERO,size),Color("#0F322FDD"))
	else:
		var extent=Vector2(1600,1000)*maxf(size.x/1600.,size.y/1000.)
		art("desk",Rect2((size-extent)*.5,extent))
	var zoom=minf(size.x/PAGE.x,size.y/PAGE.y)
	plane((size-PAGE*zoom)*.5,zoom)

func grain(r: Rect2) -> void:
	if not art_cache.has("paper"):
		art_cache.paper=load("res://ui/art/paper.png")
	for y in range(0,ceili(r.size.y),180):
		for x in range(0,ceili(r.size.x),180):
			var at=Vector2(x,y)
			var tile=(r.size-at).min(Vector2(180,180))
			draw_texture_rect_region(art_cache.paper,Rect2(r.position+at,tile),Rect2(Vector2.ZERO,tile*2))

func paper(r: Rect2,tint: Color=PAPER) -> void:
	box(Rect2(r.position+Vector2(6,10),r.size),Color("#091D1A88"),4)
	box(r,tint,3,INK,3)
	grain(r.grow(-3))

func page_board(r: Rect2,split: int=0) -> void:
	tilt(Vector2.ZERO,-1.7,r.get_center())
	box(r.grow(12),KRAFT,5,INK,3)
	tilt(Vector2.ZERO)
	paper(r)
	if split>0:
		var left=Rect2(r.position+Vector2(3,3),Vector2(split-3,r.size.y-6))
		draw_rect(left,PARCH)
		grain(left)
		draw_dashed_line(Vector2(left.end.x,left.position.y),left.end,QUIET,2,9)

func box(rect: Rect2,tint: Color,rad: int=7,edge: Color=CLEAR,thickness: int=1,shadow: bool=false) -> void:
	if rect.size.x <= 0 or rect.size.y <= 0:
		return
	var key = hash([tint,rad,edge,thickness,shadow])
	var style = paper_styles.get(key)
	if style == null:
		style = StyleBoxFlat.new()
		style.bg_color = tint
		style.set_corner_radius_all(rad)
		style.anti_aliasing = rad>1
		if edge.a > 0.0:
			style.border_color = edge
			style.set_border_width_all(thickness)
		if shadow:
			style.shadow_size = 20
			style.shadow_offset = Vector2(0,7)
			style.shadow_color = Color(0,.017,.025,.29)
		if paper_styles.size()<96:
			paper_styles[key] = style
	draw_style_box(style,rect)

func face(weight: int) -> Font:
	return display_font if weight==4 else font_mono if weight==3 else font_heavy if weight==2 else font_strong if weight==1 else font_body

func tw(value,pt: int=14,weight: int=0) -> float:
	return face(weight).get_string_size(str(value),L,-1,pt).x

func ink(value,x: float,y: float,pt: int=14,col: Color=TEXT,weight: int=0,w: float=-1,alignment: int=L) -> void:
	if value == null or str(value).is_empty():
		return
	var f = face(weight)
	var s = str(value)
	if w>0 and tw(s,pt,weight)>w+.05:
		var allowed = maxf(w-tw("…",pt,weight),0.)
		var low = 0
		var high = s.length()
		while low<high:
			var mid = int((low+high+1)/2)
			if tw(s.left(mid),pt,weight)<=allowed:
				low=mid
			else:
				high=mid-1
		s=s.left(low)+"…"
	draw_string(f,Vector2(roundf(x),roundf(y)),s,alignment,w,pt,col)

func center(value,rect: Rect2,pt: int=14,col: Color=TEXT,weight: int=1) -> void:
	ink(value,rect.position.x+2,rect.get_center().y+pt*.355,pt,col,weight,rect.size.x-4,C)

func hr(x: float,y: float,w: float,tint: Color=EDGE) -> void:
	draw_rect(Rect2(x,y,w,1.),tint)

func register(rect: Rect2,command: Array,slider: Array=[]) -> void:
	hit_zones.append({"rect":rect,"action":command,"slider":slider})

func hovered(rect: Rect2) -> bool:
	if pad_active():
		return pad.pointing and rect.has_point(pad.cursor)
	return rect.has_point((pointer-ui_origin)/factor) and Input.mouse_mode!=Input.MOUSE_MODE_CAPTURED

func button(r: Rect2,title: String,cmd: Array,selected: bool=false,pt: int=20,accent: Color=GOLD) -> void:
	var hot=hovered(r)
	box(r,INK if selected else accent if hot else Color("#E7DAB6"),3,INK if hot else CLEAR,2)
	if selected:
		draw_rect(Rect2(r.position.x+7,r.end.y-7,r.size.x-14,4),accent)
	center(title,r,pt,TEXT if selected else INK,1)
	register(r,cmd)

func action(r: Rect2,title: String,cmd: Array,symbol: String="arrow",bg: Color=GOLD) -> void:
	var tint=TEXT if bg==RED else INK
	var shift=Vector2(0,-3) if hovered(r) else Vector2.ZERO
	box(Rect2(r.position+Vector2(4,6),r.size),INK,4)
	var top=Rect2(r.position+shift,r.size)
	box(top,bg.lightened(.15) if hovered(r) else bg,3,INK,3)
	grain(top.grow(-3))
	var pt=32 if top.size.y>70 else 26
	ink(title,top.position.x+26,top.get_center().y+pt*.36,pt,tint,2)
	icon(symbol,top.end.x-57,top.get_center().y-16,32,tint)
	register(r,cmd)

func keycap(r: Rect2,title: String,reverse: bool=false) -> void:
	var c=TEXT if reverse else INK
	box(Rect2(r.position+Vector2(0,3),r.size),c,4)
	box(r,DEEP if reverse else TEXT,4,c,2)
	center(title,r,19,c,1)

func money(n) -> String:
	var t = str(roundi(float(n)))
	var i = t.length()-3
	while i>0:
		t=t.insert(i,",")
		i-=3
	return "¥"+t
