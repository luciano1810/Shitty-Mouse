extends RefCounted
## 镜湖双馆。屋面在底图上一次绘制，门牌、站口和导航点留给实时图层。
const INK=Color("#214D49")
const CREAM=Color("#FFF6DA")
const BRASS=Color("#CC9047")
const GLASS=Color("#78B3B4")
const SHADOW=Color("#263F3354")
var canvas
var detail: bool

func draw(layer,site: Dictionary) -> void:
	canvas=layer
	detail=not layer.smooth_strokes
	var lost=layer.carto.get("lost",{})
	if not lost.has(site.id):
		_stadium(site)
	if not lost.has(site.music.id):
		_hall(site.music)

func _edge(points: PackedVector2Array,tint: Color,width: float) -> void:
	var path=points.duplicate()
	path.append(points[0])
	canvas.draw_polyline(path,tint,width,not detail)

func _stadium(site: Dictionary) -> void:
	var outline=canvas.line_coords(site.outline)
	var bowl=canvas.line_coords(site.bowl)
	# 街道图只把首层两翼涂实，东厅跨路的屋面透出底下的环湖西路。
	if canvas.aerial:
		canvas.draw_colored_polygon(Transform2D(0.,Vector2(1.4,1.85))*outline,SHADOW)
		canvas.draw_colored_polygon(outline,Color("#EEE3C4"))
		canvas.draw_colored_polygon(bowl,CREAM)
	else:
		canvas.draw_colored_polygon(canvas.line_coords(site.lower),CREAM)
		canvas.draw_colored_polygon(canvas.line_coords(site.east),GLASS)
		canvas.draw_colored_polygon(outline,Color("#FFF4D964"))
	_edge(bowl,Color("#A9BEB1"),1.55)
	var opening=PackedVector2Array()
	var glass_left=PackedVector2Array()
	var glass_right=PackedVector2Array()
	for i in site.ribs.size():
		var row=site.ribs[i]
		var inner=Vector2(row[0][0],row[0][1])
		var outer=Vector2(row[1][0],row[1][1])
		opening.append(inner)
		var end=outer
		if row.size()==3:
			end=Vector2(row[2][0],row[2][1])
			# 东厅天窗沿同一排放射梁逐渐收尖。
			var t=(i*2.-25.)/12.
			if absf(t)<1.:
				var reach=.264*sqrt(1.-t*t)
				glass_left.append(outer.lerp(end,.47-reach))
				glass_right.append(outer.lerp(end,.47+reach))
		if detail:
			var accent=i%4==0
			var shade=BRASS if accent else Color("#BFC4AF")
			canvas.draw_line(inner,outer,shade,.24 if accent else .14)
			if end!=outer:
				canvas.draw_line(outer,end,shade,.24 if accent else .14)
	if not glass_left.is_empty():
		var glass=glass_left.duplicate()
		glass_right.reverse()
		glass.append_array(glass_right)
		canvas.draw_colored_polygon(glass,Color("#548C93"))
		_edge(glass,INK,.44)
		if detail:
			for i in glass_left.size():
				canvas.draw_line(glass_left[i],glass_right[-1-i],GLASS,.32)
	_edge(outline,INK,.74 if detail else 1.1)
	_edge(opening,BRASS,.92)
	canvas.draw_colored_polygon(opening,Color("#195C53"))
	_edge(opening,INK,.5)
	var pitch=canvas.line_coords(site.pitch)
	var centre=(pitch[0]+pitch[2])*.5
	canvas.draw_set_transform((canvas.OFFSET+centre)*canvas.SCALE,(pitch[1]-pitch[0]).angle(),Vector2.ONE*canvas.SCALE)
	_pitch(pitch[1].distance_to(pitch[2])*.5)
	canvas.draw_set_transform(canvas.OFFSET*canvas.SCALE,0,Vector2.ONE*canvas.SCALE)

func _pitch(half_width: float) -> void:
	var turf=Color("#4B9764") if canvas.aerial else Color("#63A674")
	var white=Color("#FFFBE1")
	var field=Rect2(-22,-half_width,44,half_width*2)
	canvas.draw_rect(field,turf)
	for i in range(0,12,2):
		canvas.draw_rect(Rect2(-22.+44.*i/12.,-half_width,44./12.,half_width*2),turf.lightened(.13))
	var pen=.29 if detail else .64
	canvas.draw_rect(field,white,false,pen,not detail)
	canvas.draw_line(Vector2(0,-half_width),Vector2(0,half_width),white,pen,not detail)
	canvas.draw_arc(Vector2.ZERO,3.,0,TAU,32,white,pen,not detail)
	if detail:
		canvas.draw_circle(Vector2.ZERO,.39,white)
	for s in [-1.,1.]:
		# 五人制禁区由两段四分之一圆弧和球门正前方的短直线组成。
		canvas.draw_line(Vector2(16*s,-1.5),Vector2(16*s,1.5),white,pen,not detail)
		for side in [-1.,1.]:
			var angle=atan2(side,-s)
			canvas.draw_arc(Vector2(22*s,side*1.5),6.,angle-PI*.25,angle+PI*.25,16,white,pen,not detail)
		if detail:
			canvas.draw_rect(Rect2(22.61*s-.61,-1.65,1.22,3.3),white,false,.35)
			canvas.draw_circle(Vector2(13*s,0),.29,white)

func _hall(hall: Dictionary) -> void:
	var r=hall.lot
	var lot=Rect2(r[0],r[1],r[2],r[3])
	var centre=lot.get_center()
	_terrace(lot,hall.terrace)
	canvas.draw_rect(Rect2(lot.position+Vector2(.6,.9),lot.size),SHADOW)
	canvas.draw_rect(lot,INK)
	# 三片铜色折帆的高侧窗由北向南斜收。每片的肋线随真实开间展宽或收窄。
	var top=[.54,9.69,22.43,lot.size.x-.54]
	var bottom=[.54,6.98,19.69,lot.size.x-.54]
	var copper=[Color("#C67A42"),Color("#E5A24F"),Color("#BC6939")]
	for i in 3:
		var a=lot.position+Vector2(top[i]+.39,.59)
		var b=lot.position+Vector2(top[i+1]-.39,.59)
		var c=lot.position+Vector2(bottom[i+1]-.39,lot.size.y-.59)
		var d=lot.position+Vector2(bottom[i]+.39,lot.size.y-.59)
		var panel=PackedVector2Array([a,b,c,d])
		canvas.draw_colored_polygon(panel,copper[i])
		canvas.draw_colored_polygon(PackedVector2Array([a,b,c]),copper[i].lightened(.23))
		canvas.draw_line(b,c,Color("#FFDC89"),.65,not detail)
		if detail:
			var n=[6,9,6][i]
			for j in range(1,n):
				var k=float(j)/n
				canvas.draw_line(a.lerp(b,k),d.lerp(c,k),Color("#945B3599"),.14)
			if i<2:
				canvas.draw_line(b+Vector2(.52,0),c+Vector2(.52,0),GLASS,.36)
			_edge(panel,Color("#FFD58D"),.22)
	# 门廊在地铁出站口和临湖平台两侧留出明显的门槛。
	for side in [-1.,1.]:
		var door=centre+Vector2(0,side*lot.size.y*.5)
		var awning=Rect2(door-Vector2(4.,.92),Vector2(8.,1.84))
		canvas.draw_rect(awning,INK)
		canvas.draw_rect(awning.grow(-.39),CREAM)
		canvas.draw_rect(Rect2(centre+Vector2(side*lot.size.x*.5-.52,-1.65),Vector2(1.04,3.3)),CREAM)

func _terrace(lot: Rect2,data: Dictionary) -> void:
	var terrace=Rect2(lot.position.x-1,lot.end.y,lot.size.x+1,9.)
	canvas.draw_rect(terrace,CREAM)
	canvas.draw_rect(terrace,Color("#AB9268"),false,.44)
	var pool=data.pool
	var water=PackedVector2Array()
	for i in 4:
		var dir=Vector2.from_angle((i+.5)*PI*.5).sign()
		var at=Vector2(pool.x,pool.z)+dir*(Vector2(pool.w,pool.d)*.5-Vector2.ONE*pool.r)
		for j in 6:
			water.append(at+Vector2.from_angle((i+j*.2)*PI*.5)*pool.r)
	canvas.draw_colored_polygon(water,GLASS)
	_edge(water,INK,.32)
	for step in data.parts:
		var size=Vector2(step.w,step.d)
		var slab=Rect2(Vector2(step.x,step.z)-size*.5,size)
		canvas.draw_rect(slab.grow(-.07),Color("#B98050") if step.get("bench") else Color("#D5C8A4"))
	if detail:
		canvas.draw_arc(Vector2(lot.get_center().x,terrace.get_center().y+.65),1.42,0,TAU,24,BRASS,.31)
		for i in 2:
			var p=Vector2(pool.x-3.+2*i,pool.z-.98+i)
			canvas.draw_line(p,p+Vector2(3,0),Color("#B4DECC"),.21)
