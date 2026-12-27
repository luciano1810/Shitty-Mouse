extends RefCounted
## 特色地标共用地块索引、底图和门牌。地图缩放时只改变底图的比例。
const JinghuPlan=preload("res://ui/jinghu_map.gd")
const INK=JinghuPlan.INK
const CREAM=JinghuPlan.CREAM
const GOLD=Color("#FFD176")
const BEACON=Color("#FF795D")

static func _lot(site: Dictionary) -> Rect2:
	var r=site.lot
	return Rect2(r[0],r[1],r[2],r[3])

static func _venue(site: Dictionary,bounds: Rect2,gate: Array,symbol: String) -> Dictionary:
	return {"id":site.id,"name":site.name,"bounds":bounds,"door":Vector2(gate[0],gate[1]),"symbol":symbol}

static func index(city: Dictionary,stadium_bounds: Rect2) -> Dictionary:
	var venues={}
	if city.has("jinghu"):
		var stadium=city.jinghu
		var hall=stadium.music
		venues[stadium.id]=_venue(stadium,stadium_bounds,stadium.south,"football")
		venues[hall.id]=_venue(hall,_lot(hall),hall.north,"music")
	if city.has("policeStation"):
		var station=city.policeStation
		venues[station.id]=_venue(station,_lot(station),station.south,"police")
	if city.has("museum"):
		var museum=city.museum
		venues[museum.id]=_venue(museum,_lot(museum),museum.north,"museum")
	if city.has("tvTower"):
		var tower=city.tvTower
		venues[tower.id]=_venue(tower,_lot(tower),tower.east,"tower")
	if city.has("planningHall"):
		var exhibit=city.planningHall
		venues[exhibit.id]=_venue(exhibit,_lot(exhibit),exhibit.south,"gallery")
	for clinic in city.get("hospital",[]):
		venues[clinic.id]=_venue(clinic,_lot(clinic),clinic.north,"hospital")
	return venues

static func draw(layer) -> void:
	var city=layer.carto
	for clinic in city.get("hospital",[]):
		if city.get("lost",{}).has(clinic.id):
			continue
		var base=layer.line_coords(clinic.base)
		var upper=layer.line_coords(clinic.upper)
		layer.draw_colored_polygon(Transform2D(0.,Vector2(.55,.77))*base,JinghuPlan.SHADOW)
		layer.draw_colored_polygon(base,CREAM)
		layer.draw_colored_polygon(upper,Color("#73A68A") if clinic.west else Color("#186C70"))
		var gate=Vector2(clinic.north[0],clinic.north[1])
		layer.draw_line(gate,gate+Vector2.DOWN*4.0,GOLD,1.48)
		if clinic.west:
			layer.draw_rect(Rect2(699.45,548.9,5.76,5.76),Color("#DAB780"))
			if not city.get("lost",{}).has(city.hospital[0].id):
				layer.draw_rect(Rect2(712.9,550.37,4.2,3.52),JinghuPlan.GLASS)
		else:
			var pad=Vector2(728.83,557.87)
			layer.draw_circle(pad,8.3,INK)
			layer.draw_arc(pad,6.,0.,TAU,56,GOLD,.56,layer.smooth_strokes)
			for dx in [-1.72,1.72]:
				layer.draw_line(pad+Vector2(dx,-3.2),pad+Vector2(dx,3.2),CREAM,1.14)
			layer.draw_line(pad+Vector2(-1.72,0),pad+Vector2(1.72,0),CREAM,1.14)
	if city.has("jinghu"):
		JinghuPlan.new().draw(layer,city.jinghu)
	if city.has("policeStation") and not city.get("lost",{}).has(city.policeStation.id):
		var precinct=city.policeStation
		layer.draw_colored_polygon(layer.line_coords(precinct.upper),INK)
		layer.draw_colored_polygon(layer.line_coords(precinct.base),CREAM)
		layer.draw_colored_polygon(layer.line_coords(precinct.watch),Color("#49819B"))
		var gate=Vector2(precinct.south[0],precinct.south[1])
		layer.draw_line(gate-Vector2(0,2),gate+Vector2(0,1),GOLD,3.25)
		if layer.aerial:
			for row in 2:
				for column in 4:
					layer.draw_rect(Rect2(513.34+column*2,727.34+row*2.23,1.82,2.02),INK)
		else:
			_shield(layer,Vector2(511.5,732.4),.68)
	if city.has("tvTower") and not city.get("lost",{}).has(city.tvTower.id):
		_tower(layer,city.tvTower)
	if city.has("museum") and not city.get("lost",{}).has(city.museum.id):
		_museum(layer,city.museum)

	if city.has("planningHall") and not city.get("lost",{}).has(city.planningHall.id):
		var site=city.planningHall
		var lot=_lot(site)
		var p=lot.get_center()
		var aa: bool=layer.smooth_strokes
		layer.draw_rect(lot,INK)
		if layer.aerial:
			layer.draw_rect(lot.grow(-.36),Color("#93AB72"))
			for x in [-1.,1.]:
				for z in [-1.,1.]:
					layer.draw_circle(p+Vector2(x*3.88,z*2.88),1.6,Color("#52816A"),true,-1,aa)
			layer.draw_line(p+Vector2(-7.5,0),p+Vector2(7.5,0),GOLD,.93,aa)
			layer.draw_line(p+Vector2(0,-5.5),p+Vector2(0,5.5),GOLD,.93,aa)
		else:
			_gallery(layer,p,.7,aa)
		layer.draw_line(Vector2(site.south[0],lot.end.y-.7),Vector2(site.south[0],site.south[1]),GOLD,1.75,aa)

# 四道起伏的白色檐带与南门铜色雨篷。
static func _gallery(canvas,p: Vector2,s: float,aa: bool=true) -> void:
	for i in 4:
		var eave=PackedVector2Array()
		for j in 19:
			var x=(j-9)*.88
			eave.append(p+Vector2(x,(i-1.5)*3.35+.88*sin(x*.38+i*.75))*s)
		canvas.draw_polyline(eave,CREAM if i<3 else GOLD,1.86*s,aa)

static func _museum(layer,site: Dictionary) -> void:
	var base=layer.line_coords(site.base)
	var aa: bool=layer.smooth_strokes
	var gate=Vector2(site.north[0],site.north[1])
	var p=gate+Vector2(.5,8.)
	layer.draw_colored_polygon(Transform2D(0.,Vector2(.65,.85))*base,JinghuPlan.SHADOW)
	layer.draw_colored_polygon(base,INK)
	layer.draw_colored_polygon(Transform2D(0.,Vector2(.976,.92),0.,p*Vector2(.024,.08))*base,CREAM)
	layer.draw_line(gate,gate+Vector2(0,3.25),GOLD,2.44,aa)
	var eye=p+Vector2(-2.3,.38)
	var glass=PackedVector2Array()
	for i in 50:
		glass.append(eye+(Vector2.from_angle(i*TAU/50.)*Vector2(8.54,4.56)).rotated(.08))
	layer.draw_colored_polygon(glass,JinghuPlan.GLASS if layer.aerial else INK)
	if layer.aerial:
		var hub=p+Vector2(-3.65,.44)
		for i in 50:
			layer.draw_line(glass[i],hub+Vector2.from_angle(i*TAU/50.+.58)*Vector2(1.91,1.09),CREAM,.13,aa)
	else:
		_ammonite(layer,eye,.46,aa)

static func _ammonite(canvas,p: Vector2,s: float,aa: bool=true) -> void:
	var coil=PackedVector2Array()
	for i in 81:
		var axis=Vector2.from_angle(i*TAU/40.+.54)
		var r=1.+8.*pow(i/80.,1.54)
		coil.append(p+axis*r*s)
		if i>=48 and i%4==0:
			canvas.draw_line(coil[i],p+axis.rotated(-.19)*(r-2.55)*s,GOLD,s,aa)
	canvas.draw_polyline(coil,GOLD,s*2.03,aa)

static func _tower(layer,site: Dictionary) -> void:
	var base=layer.line_coords(site.base)
	var p=_lot(site).get_center()
	var r: float=site.roofRadius
	var aa: bool=layer.smooth_strokes
	layer.draw_colored_polygon(Transform2D(0.,Vector2(.65,.85))*base,JinghuPlan.SHADOW)
	layer.draw_colored_polygon(base,INK)
	layer.draw_colored_polygon(Transform2D(0.,Vector2.ONE*.93,0.,p*.07)*base,CREAM)
	# 环形观景舱、东门和金属栏杆在两种底图上保持同一位置。
	layer.draw_circle(p,r+1.1,JinghuPlan.GLASS,true,-1,aa)
	layer.draw_circle(p,r+.54,INK,true,-1,aa)
	layer.draw_arc(p,r,0.,TAU,64,GOLD,.39,aa)
	var door=Vector2(site.east[0],site.east[1])
	layer.draw_line(door-Vector2(2.,0),door,GOLD,1.65,aa)
	if not layer.aerial:
		_signal(layer,p,r/10.8,aa)
		return
	# 卫星图保留屋顶原貌。放大后可读出环廊、天线锥座和塔尖灯。
	layer.draw_circle(p,r-.25,Color("#E6D6AF"),true,-1,aa)
	if not aa:
		for i in 24:
			var axis=Vector2.from_angle(i*TAU/24.)
			layer.draw_line(p+axis*4.32,p+axis*(r-.25),Color("#BDAB86"),.16)
	layer.draw_circle(p,4.32,INK,true,-1,aa)
	layer.draw_circle(p,3.85,Color("#97B0AF"),true,-1,aa)
	layer.draw_circle(p-Vector2(.52,.6),3.05,CREAM,true,-1,aa)
	layer.draw_circle(p,1.65,INK,true,-1,aa)
	layer.draw_circle(p,1.,BEACON,true,-1,aa)

# 收腰塔身、两层环窗和发射波。底图和门牌共用轮廓，不依赖字体。
static func _signal(canvas,p: Vector2,s: float,aa: bool=true) -> void:
	var edge=PackedVector2Array([Vector2(4.4,7.7),Vector2(3.4,6.9),Vector2(2.6,5.8),
		Vector2(1.95,4.3),Vector2(1.56,2.8),Vector2(1.4,1.35),Vector2(1.52,.45),
		Vector2(1.98,-.25),Vector2(3.,-1.)])
	var shape=edge.duplicate()
	edge.reverse()
	for v in edge:
		shape.append(Vector2(-v.x,v.y))
	canvas.draw_colored_polygon(Transform2D(0.,Vector2.ONE*s,0.,p)*shape,CREAM)
	canvas.draw_line(p+Vector2(0,-8)*s,p+Vector2(0,-4)*s,CREAM,1.55*s,aa)
	canvas.draw_circle(p+Vector2(0,-8.25)*s,1.42*s,BEACON,true,-1,aa)
	for y in [-4.85,-2.36]:
		canvas.draw_line(p+Vector2(-4.25,y)*s,p+Vector2(4.25,y)*s,GOLD,1.64*s,aa)
	for side in [0.,PI]:
		for radius in [6.3,9.]:
			canvas.draw_arc(p+Vector2(0,-3.4)*s,radius*s,side-.46,side+.46,10,GOLD,1.3*s,aa)

# 标识保持屏幕尺寸，避免依赖系统字体是否收录音符或足球字形。
static func _shield(canvas,p: Vector2,s: float) -> void:
	var crest=PackedVector2Array([Vector2(-8,-7),Vector2(-4,-7.5),Vector2(0,-9),Vector2(4,-7.5),
		Vector2(8,-7),Vector2(7.4,1),Vector2(5,5.7),Vector2(0,9),Vector2(-5,5.7),Vector2(-7.4,1)])
	canvas.draw_colored_polygon(Transform2D(0.,Vector2.ONE*s,0.,p)*crest,GOLD)
	canvas.draw_colored_polygon(Transform2D(0.,Vector2.ONE*s*.84,0.,p)*crest,Color("#185CA1"))
	var star=PackedVector2Array()
	for i in 10:
		star.append(p+Vector2.UP*s*2.1+Vector2.UP.rotated(i*PI/5.)*s*(1.72 if i%2 else 4.1))
	canvas.draw_colored_polygon(star,GOLD)
	for row in [2.,4.3]:
		var wave=PackedVector2Array()
		for j in 5:
			wave.append(p+Vector2((j-2)*(2.4 if row<3. else 1.6),row+.95*(1-j%2))*s)
		canvas.draw_polyline(wave,CREAM,1.04*s,true)

static func badge(ui,p: Vector2,symbol: String) -> void:
	ui.draw_circle(p,13.5,CREAM,true,-1,true)
	ui.draw_circle(p,11.8,INK,true,-1,true)
	if symbol=="hospital":
		ui.draw_line(p-Vector2(7,0),p+Vector2(7,0),BEACON,4.8,true)
		ui.draw_line(p-Vector2(0,7),p+Vector2(0,7),BEACON,4.8,true)
		return
	if symbol=="gallery":
		_gallery(ui,p,1.)
		return
	if symbol=="police":
		_shield(ui,p,1.)
		return
	if symbol=="museum":
		_ammonite(ui,p,1.)
		return
	if symbol=="tower":
		_signal(ui,p,1.)
		return
	if symbol=="music":
		var beam=PackedVector2Array([p+Vector2(-3.2,-5),p+Vector2(5.5,-7),p+Vector2(5.5,-3.6),p+Vector2(-3.2,-1.6)])
		ui.draw_colored_polygon(beam,GOLD)
		for q in [p+Vector2(-3,5),p+Vector2(5,3)]:
			ui.draw_line(q,q+Vector2.UP*9.5,GOLD,1.75,true)
			ui.draw_circle(q-Vector2(1.89,0),2.75,GOLD,true,-1,true)
		return
	ui.draw_circle(p,8.85,CREAM,true,-1,true)
	var centre=PackedVector2Array()
	for i in 5:
		var ray=Vector2.UP.rotated(i*TAU/5.)
		centre.append(p+ray*3.55)
		ui.draw_line(p+ray*3.,p+ray*7.,INK,1.,true)
		var edge=p+ray*6.3
		ui.draw_colored_polygon(PackedVector2Array([edge,p+ray.rotated(-.33)*9.5,p+ray.rotated(.33)*9.5]),INK)
	ui.draw_colored_polygon(centre,INK)
