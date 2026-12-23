extends RefCounted
## New Bay City, north up. Keep the contour in local plan units so both map
## viewports and the entrance picker can use the same curves.
const SIZE = Vector2(608,396)
const NORTH = Vector2(315,6)
const SOUTH = Vector2(331,389)
const MALL_LABEL = Vector2(168,265)
const STATION_LABEL = Vector2(188,95)
const PORCELAIN = Color("#fff6e0")
const BRONZE = Color("#936a42")
const GARDEN = Color("#a8bf84")
var canvas: Node2D
var detail: bool

static func frame(hub: Dictionary) -> Transform2D:
	var scale=Vector2.ONE*float(hub.width)/SIZE.x
	return Transform2D(0.,scale,0.,Vector2(hub.center[0],hub.center[1])-SIZE*scale*.5)

# Start point followed by groups of two controls and a cubic endpoint.
static func curve(coords: Array,steps: int=12) -> PackedVector2Array:
	var start=Vector2(coords[0],coords[1])
	var result=PackedVector2Array([start])
	for i in range(2,coords.size(),6):
		var a=Vector2(coords[i],coords[i+1])
		var b=Vector2(coords[i+2],coords[i+3])
		var end=Vector2(coords[i+4],coords[i+5])
		for j in range(1,steps+1):
			result.append(start.bezier_interpolate(a,b,end,float(j)/steps))
		start=end
	return result

static func terrace() -> PackedVector2Array:
	return curve([12,168, 12,81,74,22,153,40, 248,63,327,65,418,28,
		483,2,531,59,567,119, 620,199,590,277,551,308,
		490,355,416,347,350,338, 255,328,144,408,62,306,
		25,260,9,212,12,168])

static func grounds() -> PackedVector2Array:
	return curve([21,212, 4,117,49,36,128,30, 217,27,290,80,428,17,
		508,7,589,119,593,212, 602,337,577,384,486,379,
		367,357,246,392,98,376, 34,370,19,336,21,212])

func stroke(path: PackedVector2Array,color: Color,width: float) -> void:
	canvas.draw_polyline(path,color,width)

func shape(loop: PackedVector2Array,color: Color,outline: Color,width: float) -> void:
	# The closing vertex is needed for the stroke only.
	var fill=loop.slice(0,-1)
	canvas.draw_colored_polygon(fill,color)
	stroke(loop,outline,width)

func draw(target: Node2D,ruined: bool,close_up: bool) -> void:
	canvas=target
	detail=close_up
	var deck=terrace()
	if ruined:
		shape(deck,Color("#74554a"),Color("#503e32"),4.)
		return
	shape(grounds(),Color("#acbc80"),Color("#ede2bf"),3.)
	shape(Transform2D(0.,Vector2(1,7))*deck,Color("#9a9065"),BRONZE,1.6)
	shape(deck,Color("#f8ebcf"),Color("#aa9271"),1.8)
	if detail:
		for factor in [.948,.972]:
			var inner=Transform2D(0.,Vector2.ONE*factor,0.,SIZE*.5*(1.-factor))
			stroke(inner*deck,Color("#e1ceac"),1.)
	_gardens()
	_entrance(NORTH,1)
	_entrance(SOUTH,-1)
	_roof()

func _entrance(center: Vector2,side: int) -> void:
	var across=Vector2.RIGHT
	var inward=Vector2.DOWN*side
	var door=center+inward*53
	canvas.draw_colored_polygon(PackedVector2Array([center-across*48,center+across*48,
		door+across*26,door-across*26]),Color("#f4e9cb"))
	if detail:
		for i in range(1,7):
			var p=center+inward*7*i
			var span=across*(48.-i*2.95)
			canvas.draw_line(p-span,p+span,Color("#dfcea8"),1.)
		for d in [-1,1]:
			for i in range(4):
				canvas.draw_circle(center+inward*21+across*d*(47+12*i),4.6,Color("#7d9652"))
	var sill=Rect2(door-Vector2(25,3),Vector2(50,6))
	canvas.draw_rect(sill,Color("#f0be52"))
	canvas.draw_rect(sill,BRONZE,false,1.4)

func _tree(p: Vector2,r: float) -> void:
	if detail:
		canvas.draw_circle(p+Vector2(2,3),r*1.1,Color("#5a602d55"))
	canvas.draw_circle(p,r,Color("#567a43"))
	if detail:
		canvas.draw_circle(p-Vector2(.16,.2)*r,r*.81,Color("#94b752"))
		canvas.draw_circle(p-Vector2(.37,.42)*r,r*.45,Color("#c2d976"))

func _gardens() -> void:
	var rows=[
		curve([110,48, 14,69,-12,198,38,263, 82,324,112,401,266,344],24),
		curve([350,338, 532,392,639,258,576,144, 537,62,493,-17,354,47],25)]
	for row in rows:
		stroke(row,Color("#78934d"),14.)
		if detail:
			for i in row.size():
				_tree(row[i],8.+1.8*sin(float(i)*4.5))
	for x in [149,205]:
		var pot=Vector2(x,25)
		var ends=PackedVector2Array([pot-Vector2(9,4),pot+Vector2(9,4)])
		for p in ends:
			canvas.draw_circle(p,14,PORCELAIN)
		stroke(ends,PORCELAIN,28.)
		stroke(ends,Color("#6b984b"),19.)
		_tree(pot-Vector2(2,5),13.)
	for p in [Vector2(30,291),Vector2(52,332),Vector2(84,351),Vector2(514,350),Vector2(563,329)]:
		_tree(p,14.)

func _roof() -> void:
	var rim=curve([77,105, 82,41,171,66,253,64, 357,62,425,47,479,113,
		568,219,562,324,444,321, 323,315,194,357,118,279,
		85,245,69,164,77,105])
	shape(Transform2D(0.,Vector2(0,4))*rim,BRONZE,BRONZE,3.)
	shape(rim,GARDEN,PORCELAIN,13.)
	# Both sides share the same parameterization. The glass ribs and the
	# longitudinal mullions meet at the same positions on these splines.
	var left=curve([179,66, 272,72,352,110,255,162, 146,220,228,263,302,318],32)
	var right=curve([332,66, 397,118,421,157,351,196, 252,252,367,296,444,318],32)
	var glazing=left.duplicate()
	for i in range(right.size()-1,-1,-1):
		glazing.append(right[i])
	glazing.append(left[0])
	shape(glazing,Color("#b9dce1"),PORCELAIN,8.)
	if detail:
		for i in range(4,64,4):
			var a=left[i]
			var b=right[i]
			canvas.draw_line(a,b,Color("#72999e"),1.6)
			canvas.draw_line(a+Vector2.DOWN,b+Vector2.DOWN,Color("#f6f5db"),.9)
		for i in range(1,6):
			var rail=PackedVector2Array()
			for j in left.size():
				rail.append(left[j].lerp(right[j],i/6.))
			stroke(rail,Color("#729198"),1.4)
		stroke(glazing,Color("#739295"),1.7)
	for edge in [left,right]:
		stroke(edge,PORCELAIN,6.)
	_panels(Transform2D.IDENTITY)
	_panels(Transform2D(PI,Vector2(608,390)))

func _panels(placement: Transform2D) -> void:
	var rows=[]
	for i in range(4):
		var s=float(i)/3.
		var top=Vector2(119+s*126,140-34*s+18*s*s)
		var bottom=Vector2(116+s*69,202-18*s+7*s*s)
		var a=top+Vector2(19,17)
		var b=bottom+Vector2(4+18*s,-38)
		var line=PackedVector2Array()
		for j in range(21):
			line.append(placement*top.bezier_interpolate(a,b,bottom,j/20.))
		rows.append(line)
	# The middle bank projects beyond its neighbours at both ends.
	for i in 3:
		var first=[2,0,3][i]
		var last=[18,20,17][i]
		var panel=rows[i].slice(first,last+1)
		for j in range(last,first-1,-1):
			panel.append(rows[i+1][j])
		panel.append(panel[0])
		shape(panel,Color("#336577"),Color("#244b56"),1.5)
		if detail:
			for j in range(4,20,4):
				canvas.draw_line(rows[i][j],rows[i+1][j],Color("#b6cdbe"),1.15)
	if detail:
		for i in [1,2]:
			stroke(rows[i].slice(2,19),Color("#e0e2bb"),1.4)
