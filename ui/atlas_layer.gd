extends Node2D
## The overview uses smooth strokes. The detail viewport uses MSAA instead
## so the stroke feather doesn't grow with the camera zoom.
var smooth_strokes=true
var aerial=false
const Aerial=preload("res://ui/atlas_aerial.gd")
var carto: Dictionary
const SEA = Color("#8AB8AB")
const LAND = Color("#DED6AE")
const OFFSET = Vector2(128,64)
const SCALE = 1.5
const BayPlan = preload("res://ui/new_bay_map.gd")
const WanxinliPlan = preload("res://ui/wanxinli_map.gd")

func line_coords(data: Array) -> PackedVector2Array:
	var pts=PackedVector2Array()
	for a in data:
		if a[0]==null or a[1]==null:
			continue
		var q=Vector2(a[0],a[1])
		if pts.is_empty() or q.distance_squared_to(pts[pts.size()-1])>.005:
			pts.append(q)
	return pts

func land(rings: Array,col: Color,border: Color) -> void:
	for ring in rings:
		var path=line_coords(ring)
		if path.size()<3:
			continue
		if path[0].distance_to(path[-1])<.01:
			path.remove_at(path.size()-1)
		if Geometry2D.triangulate_polygon(path).size()>0:
			draw_colored_polygon(path,col)
		path.append(path[0])
		draw_polyline(path,border,3. if col==LAND else 2.,smooth_strokes)

func _draw() -> void:
	draw_set_transform(OFFSET*SCALE,0,Vector2.ONE*SCALE)
	if aerial:
		Aerial.draw(self)
		return
	land(carto.coast,LAND,Color("#172F2B"))
	land(carto.lakes,Color("#80B3A3"),Color("#286558"))
	if carto.has("airport"):
		_airport(carto.airport)
	_draw_plots()
	for row in carto.old.size():
		var cells=carto.old[row]
		var start=0
		while start<cells.length():
			var end=start+1
			while end<cells.length() and cells[end]==cells[start]:
				end+=1
			var code=cells[start]
			if code!=".":
				draw_rect(Rect2(start,row,end-start,1.02),Color("#FFFFFF") if code=="=" else Color("#B0AE90"))
			start=end
	for b in carto.buildings:
		if carto.has("jinghu") and b[8]==carto.jinghu.id:
			continue
		var bar = Rect2(b[0],b[1],b[2],b[3])
		draw_rect(bar,Color("#B9B797"))
		if b.size()>10 and b[10]!=null:
			# Along the arcade show the street side, not four identical edges.
			var face=Rect2(bar.position,bar.size)
			if b[10] in ["N","S"]:
				face.size.y=1.45
				if b[10]=="S":
					face.position.y=bar.end.y-1.45
			else:
				face.size.x=1.45
				if b[10]=="E":
					face.position.x=bar.end.x-1.45
			draw_rect(face,Color("#AD8664"))
	# Lay every curb first so white streets join cleanly at intersections.
	var streets=[]
	for road in carto.road:
		var pts=line_coords(road[2])
		if pts.size()<2:
			continue
		var width=5.8 if float(road[0])>=4.75 else 3.3
		draw_polyline(pts,Color("#A29D80"),width+1.65,smooth_strokes)
		streets.append([pts,width])
	# Stroke the B1 driveway with the other streets so no curb crosses the T.
	if carto.has("newBay"):
		var aisle=line_coords(carto.newBay.parking)
		draw_polyline(aisle,Color("#A29D80"),4.95,smooth_strokes)
		_bay_turns(aisle[0],2.475,Color("#A29D80"))
		streets.append([aisle,3.3])
	for street in streets:
		draw_polyline(street[0],Color.WHITE,street[1],smooth_strokes)
	if carto.has("jinghu"):
		_jinghu(carto.jinghu,false)
	if carto.has("wanxinli"):
		_wanxinli(carto.wanxinli)
	if carto.has("newBay"):
		_bay_turns(line_coords(carto.newBay.parking)[0],1.65,Color.WHITE)
	for deck in carto.deck:
		var pts=line_coords(deck[2])
		if pts.size()>=2:
			draw_polyline(pts,Color("#B18956"),4.,smooth_strokes)
	if carto.has("isles"):
		_islands(carto.isles)
	if carto.has("newBay"):
		_new_bay(carto.newBay)
	if carto.has("marina"):
		_marina(carto.marina)
	for trail in carto.get("shorePaths",[]):
		draw_polyline(line_coords(trail[1]),Color("#FFF7DE"),trail[0],smooth_strokes)
	for pier in carto.get("piers",[]):
		var quay=Rect2(pier[0],pier[1],pier[2],pier[3])
		draw_rect(quay,Color("#C7935F"))
		draw_rect(quay,Color("#665D47"),false,.58,smooth_strokes)

# The two kerbs are concentric through each quarter turn. Both street
# fills are drawn after the kerbs, so the through lane has no seam.
func _bay_turns(at: Vector2,half: float,color: Color) -> void:
	for side in [-1.,1.]:
		var face=PackedVector2Array([at,at+Vector2(4.3*side,0)])
		for i in range(13):
			var angle=PI*.5*i/12.
			face.append(at+Vector2(side*(4.3-(4.3-half)*sin(angle)),4.3-(4.3-half)*cos(angle)))
		face.append(at+Vector2(0,4.3))
		draw_colored_polygon(face,color)

func _new_bay(hub: Dictionary) -> void:
	var plan=BayPlan.frame(hub)
	draw_set_transform((OFFSET+plan.origin)*SCALE,0,plan.get_scale()*SCALE)
	BayPlan.new().draw(self,hub.get("ruined",false),not smooth_strokes)
	draw_set_transform(OFFSET*SCALE,0,Vector2.ONE*SCALE)

# 平面图保留桥下路口和地面两翼，航拍图展示完整上盖。
func _jinghu(site: Dictionary, aerial: bool) -> void:
	if carto.get("lost",{}).has(site.id):
		return
	var contour=line_coords(site.outline)
	var field=line_coords(site.pitch)
	if aerial:
		draw_colored_polygon(contour,Color("#EBDDBF"))
		draw_colored_polygon(line_coords(site.bowl),Color("#2F696A"))
	else:
		draw_colored_polygon(line_coords(site.lower),Color("#B7B797"))
		draw_colored_polygon(line_coords(site.east),Color("#A8B299"))
	contour.append(contour[0])
	draw_polyline(contour,Color("#547F75"),0.49,smooth_strokes)
	draw_colored_polygon(field,Color("#5D9769") if aerial else Color("#87AD7A"))
	var top=field[0].lerp(field[1],0.5)
	var bottom=field[2].lerp(field[3],0.5)
	field.append(field[0])
	draw_polyline(field,Color("#F1ECCE"),0.46,smooth_strokes)
	draw_line(top,bottom,Color("#F1ECCE"),0.39,smooth_strokes)
	draw_arc(top.lerp(bottom,0.5),3.75,0,TAU,24,Color("#F1ECCE"),0.4,smooth_strokes)

static func wanxinli_lot(hub: Dictionary) -> Rect2:
	var r=hub.lot
	return Rect2(r[0],r[1],r[2],r[3])

func _wanxinli(hub: Dictionary) -> void:
	WanxinliPlan.new().draw(self,hub,wanxinli_lot(hub),not smooth_strokes)

func _marina(hub: Dictionary) -> void:
	var trim=Color("#274D48")
	var paper=Color("#FFF6DA")
	var teal=Color("#167277")
	var copper=Color("#BC8344")
	for trail in hub.walks:
		draw_polyline(line_coords(trail),paper,3.75,smooth_strokes)
	if hub.get("ruined",false):
		land([hub.base],Color("#74554A"),Color("#503E32"))
		return
	# Stroke all three silhouettes before their fills. The overlapping parts
	# lose the stroke, leaving one exterior edge around roof, mall and pier.
	var base=line_coords(hub.base)
	var transit=line_coords(hub.transit)
	var pier=line_coords(hub.pier)
	for footprint in [base,transit,pier]:
		var edge=footprint.duplicate()
		edge.append(edge[0])
		draw_polyline(edge,trim,2.08,smooth_strokes)
	draw_colored_polygon(pier,Color("#CFA774"))
	for i in range(1,10):
		draw_line(pier[0].lerp(pier[3],i*.1),pier[1].lerp(pier[2],i*.1),Color("#F3CC91"),.4,smooth_strokes)
	draw_colored_polygon(base,Color("#D6CC9E"))
	draw_colored_polygon(line_coords(hub.wing),Color("#9AC7B6"))
	draw_colored_polygon(transit,Color("#A4CACA"))
	for rib in hub.ribs:
		draw_polyline(line_coords(rib),Color("#DBE9D5"),.48,smooth_strokes)
	var garden=line_coords(hub.garden)
	draw_colored_polygon(garden,Color("#72AB83"))
	draw_line(garden[0],garden[-1],Color("#F6F5CB"),.81,smooth_strokes)
	for i in range(1,6):
		draw_line(garden[0].lerp(garden[-1],i/6.),garden[3].lerp(garden[4],i/6.),Color("#B7D6A9"),.46,smooth_strokes)
	var office=line_coords(hub.office)
	draw_colored_polygon(Transform2D(0.,Vector2(.9,1.05))*office,Color("#857A59"))
	draw_colored_polygon(office,Color("#76998D"))
	draw_line(office[0],office[1],Color("#E4E2C0"),.87,smooth_strokes)
	# Keep the covered transfer spine visible under the live R / A / F marks.
	var indoor=line_coords(hub.spine)
	draw_polyline(indoor,paper,3.18,smooth_strokes)
	draw_polyline(indoor,copper if hub.get("open",smooth_strokes) else Color("#BE6555"),1.09,smooth_strokes)
	for gate in hub.gates:
		var at=Vector2(gate[0],gate[1])
		draw_circle(at,2.55,trim,true,-1,smooth_strokes)
		draw_circle(at,1.84,teal if gate[2]=="pier" else paper,true,-1,smooth_strokes)

# Batched into the static map just once. Large blocks stay readable on the
# minimap, while zooming reveals covered market rows and paths through parks.
func _draw_plots() -> void:
	for f in carto.get("plots",[]):
		var r=Rect2(f[0],f[1],f[2],f[3]).grow(-.38)
		var center=r.get_center()
		var across=r.size.x>=r.size.y
		match int(f[4]):
			1:
				draw_rect(r,Color("#E7C799"))
				var count=2 if minf(r.size.x,r.size.y)>7.0 else 1
				var axis=Vector2.RIGHT if across else Vector2.DOWN
				var along=axis*(maxf(r.size.x,r.size.y)*.5-.7)
				for j in count:
					var p=center+axis.orthogonal()*((j-.5)*3.6 if count>1 else 0.)
					draw_line(p-along,p+along,Color("#B67A57"),2.4,smooth_strokes)
					draw_line(p-along,p+along,Color("#F5D397"),.62,smooth_strokes)
			2:
				draw_rect(r,Color("#92BCAC"))
			3:
				draw_rect(r,Color("#A0B788"))
				draw_rect(r.grow(-1.0),Color("#F4E5BA"),false,.49)
				draw_line(Vector2(r.position.x,center.y),Vector2(r.end.x,center.y),Color("#F4E5BA"),.43)
			4:
				draw_rect(r,Color("#B9C58C"))
				if minf(r.size.x,r.size.y)>6:
					var radius=minf(1.85,minf(r.size.x,r.size.y)*.17)
					draw_circle(center-r.size*.21,radius,Color("#9AB07E"),true,-1,smooth_strokes)
					draw_circle(center+r.size*.21,radius,Color("#9AB07E"),true,-1,smooth_strokes)
			5: draw_rect(r,Color("#E8DCBA"))
			6:
				draw_rect(r,Color("#CAC5AB"))
				var bays=mini(7,floori(r.size.x/3.5))
				for j in range(1,bays):
					var p=r.position+Vector2(r.size.x*j/bays,.5)
					draw_line(p,p+Vector2.DOWN*minf(3.5,r.size.y*.52),Color("#EAE2C7"),.52)

func _islands(s: Dictionary) -> void:
	var edge=Color("#425C50")
	var ivory=Color("#FFF6DA")
	var copper=Color("#BA643B")
	var yard=s.yard
	var plot=Rect2(yard[0],yard[1],yard[2]-yard[0],yard[3]-yard[1])
	draw_rect(plot,Color("#C9A273"))
	draw_rect(plot,copper,false,1.5)
	draw_rect(Rect2(plot.position+Vector2(4,2),Vector2(16,13)),Color("#8F8065"))
	for n in 3:
		draw_rect(Rect2(plot.position+Vector2(4+9*n,21),Vector2(6,8)),Color("#E2C38F"))
	var crane=Vector2(yard[6],yard[7])
	draw_line(crane-Vector2(18,-8),crane+Vector2(9,-4),ivory,4.,smooth_strokes)
	draw_line(crane-Vector2(18,-8),crane+Vector2(9,-4),copper,2.3,smooth_strokes)
	draw_circle(crane,3.1,edge,true,-1,smooth_strokes)
	for port in [s.ports[0]]:
		var deck=Rect2(port.x-port.half+.5,port.land,port.half*2.-1.,port.z-port.land)
		draw_rect(deck,Color("#BD9362"))
		draw_rect(deck,edge,false,1.)
		draw_line(Vector2(port.x,port.land),Vector2(port.x,port.z),ivory,3.,smooth_strokes)
	for path in s.plant.paths:
		draw_polyline(line_coords(path),Color("#91977F"),6.5,smooth_strokes)
		draw_polyline(line_coords(path),Color.WHITE,4.2,smooth_strokes)
	var x=s.plant.gate[0]
	var buildings=[Rect2(x+33,86,19,13)]
	for room_data in s.plant.rooms:
		var size=Vector2(room_data[3],room_data[4])
		buildings.append(Rect2(Vector2(room_data[0],room_data[1])-size*.5,size))
	for shape in buildings:
		draw_rect(shape,Color("#81917D"))
		draw_rect(shape,edge,false,1.)
	for t in s.plant.towers:
		var c=Vector2(t[0],t[1])
		draw_circle(c,12.,edge,true,-1,smooth_strokes)
		draw_circle(c,10.7,Color("#ABB2A0"),true,-1,smooth_strokes)
		draw_circle(c,7.8,ivory,true,-1,smooth_strokes)
		draw_circle(c,5.4,Color("#526866"),true,-1,smooth_strokes)
	for d in s.plant.domes:
		var c=Vector2(d[0],d[1])
		draw_circle(c,7.8,edge,true,-1,smooth_strokes)
		draw_circle(c,6.6,Color("#AFB6A8"),true,-1,smooth_strokes)
		draw_circle(c-Vector2(1.4,1.4),4.5,ivory,true,-1,smooth_strokes)
	# A thin strip of sand, three muted contour lines and a plain jetty.
	# No road network, settlement, labels or points of interest on this coast.
	var rim=line_coords(carto.coast[-1])
	var center=Vector2(s.offshore.x-4,s.offshore.z-2)
	var inland=PackedVector2Array()
	for pt in rim.slice(0,-2):
		inland.append(center.lerp(pt,.92))
	if Geometry2D.triangulate_polygon(inland).size()>=3:
		draw_colored_polygon(inland,Color("#BBC594"))
	for step in [1.,.75,.49]:
		var contour=PackedVector2Array()
		for i in 49:
			var a=TAU*i/48.
			var k=step*(1.+.041*cos(3*a)+.055*sin(2*a))
			contour.append(center+Vector2(40*cos(a),43*sin(a))*k)
		draw_colored_polygon(contour,Color("#657F531F"))
		draw_polyline(contour,Color("#7A8C5F"),1.,smooth_strokes)
	var port=s.ports[1]
	draw_rect(Rect2(port.x-port.half,port.land,2.*port.half,port.z-port.land),Color("#AF8D63"))

static func route_color(route: Dictionary) -> Color:
	return {"R":Color("#B73726"),"G":Color("#127A49"),"B":Color("#245799"),"A":Color("#72439A")}.get(route.code,Color.from_string(route.color,Color("#286558")))

# The local terminal frame is also used for world-map picking and navigation.
static func terminal_frame(t: Dictionary) -> Transform2D:
	return Transform2D(Vector2(t.along[0],t.along[1]),Vector2(t.forward[0],t.forward[1]),Vector2(t.origin[0],t.origin[1]))

# Measured from the shared east wall of T1, not a padding box around a map pin.
static func station_rect(t: Dictionary) -> Rect2:
	return Rect2(t.w,t.stationV-t.stationHalf,t.stationOffset*2,t.stationHalf*2)

# Aircraft point towards local -v. The same silhouette follows the live
# heading of each aircraft in the dynamic map layer.
static func jet_outline() -> PackedVector2Array:
	return PackedVector2Array([Vector2(0,-15),Vector2(1.45,-12.4),Vector2(1.68,-2.5),
		Vector2(14.38,5.2),Vector2(14.38,6.64),Vector2(1.62,2.86),Vector2(.97,11.6),
		Vector2(5.29,14.7),Vector2(5.29,15.65),Vector2(0,14.24),Vector2(-5.29,15.65),
		Vector2(-5.29,14.7),Vector2(-.97,11.6),Vector2(-1.62,2.86),Vector2(-14.38,6.64),
		Vector2(-14.38,5.2),Vector2(-1.68,-2.5),Vector2(-1.45,-12.4)])

func _airport(data: Dictionary) -> void:
	var a=Vector2(data.a[0],data.a[1])
	var b=Vector2(data.b[0],data.b[1])
	var along=(b-a).normalized()
	var lateral=Vector2(-along.y,along.x)
	var apron=line_coords(data.apron)
	var parallel=line_coords(data.parallel)
	var t=data.building
	var frame=terminal_frame(t)
	var concrete=Color("#CDC5A1")
	var tarmac=Color("#A6A887")
	var stripe=Color("#FFFBE9")
	var taxi=Color("#F5D084")
	var length=a.distance_to(b)
	var outer=(parallel[0]-a).dot(lateral)
	var inner=(apron[0]-a).dot(lateral)
	var v=(frame.affine_inverse()*apron[0]).y
	# Stands, tower and hangar are all measured from the terminal's front corner.
	draw_set_transform((OFFSET+frame.origin)*SCALE,frame.get_rotation(),Vector2.ONE*SCALE)
	draw_colored_polygon(line_coords(data.apronSurface),concrete)
	draw_rect(Rect2(1,-14.16,t.w-6,14.12),Color("#C5BF99"))
	draw_line(Vector2(8.5,-4.31),Vector2(57,-4.31),stripe,1.24)
	draw_line(Vector2(26.5,-4.31),Vector2(26.5,0),stripe,1.24)
	for f in t.facilities:
		var block=Rect2(f.u-f.w*.5,f.v-f.d*.5,f.w,f.d)
		draw_line(Vector2(f.u,-4.31),Vector2(f.u,block.end.y),stripe,1.24)
		draw_rect(block,Color("#9DA68D"))
		draw_rect(block,Color("#50644F"),false,.72)
	draw_rect(Rect2(-6.66,-1.5,6.66,t.d+1.),Color("#C5BF99"))
	# One building silhouette. Show the platforms and the walk through the
	# shared threshold independently of the colour of the A-line overlay.
	var stop=station_rect(t)
	var boundary=PackedVector2Array([Vector2.ZERO,Vector2(t.w,0),stop.position,
		Vector2(stop.end.x,stop.position.y),stop.end,Vector2(t.w,stop.end.y),
		Vector2(t.w,t.d),Vector2(0,t.d)])
	draw_colored_polygon(boundary,Color("#89947A"))
	draw_rect(stop,Color("#ADA0B6"))
	draw_rect(Rect2(t.w+1,stop.position.y+.76,3.76,stop.size.y-1.52),Color("#DAD0DF"))
	draw_rect(Rect2(stop.end.x-4.76,stop.position.y+.76,3.76,stop.size.y-1.52),Color("#DAD0DF"))
	boundary.append(Vector2.ZERO)
	draw_polyline(boundary,Color("#50644F"),1.1,smooth_strokes)
	draw_rect(Rect2(3,3,t.w-6,3),Color("#A9B295"))
	var door=Vector2(0,t.entranceV)
	draw_line(door-Vector2(7,0),door+Vector2(4,0),stripe,3.2)
	for side in [-1.,1.]:
		draw_line(door+Vector2(4,0),door+Vector2(.8,side*2.3),stripe,1.22,smooth_strokes)
	draw_rect(Rect2(t.w-14,t.stationV-1.55,18.75,3.1),stripe)
	draw_line(Vector2(t.w-13,t.stationV),Vector2(t.w+4.65,t.stationV),Color("#72439A"),.84,smooth_strokes)
	for side in [-1.,1.]:
		draw_line(Vector2(t.w-14,t.stationV),Vector2(t.w-11,t.stationV+side*2.),stripe,1.16,smooth_strokes)
	draw_rect(Rect2(121.67,17.629,24.66,20.742),Color("#90957B"))
	draw_circle(Vector2(113,21),5.44,Color("#717E68"),true,-1,smooth_strokes)
	draw_circle(Vector2(113,21),2.56,stripe,true,-1,smooth_strokes)
	draw_line(Vector2(66.5,60.2),Vector2(145.5,60.2),tarmac,3.18,smooth_strokes)
	for u in [107.,114.,121.,128.]:
		draw_line(Vector2(u,40.57),Vector2(u,57.35),stripe,.62,smooth_strokes)
	for pass_i in 2:
		var ink=tarmac if pass_i==0 else taxi
		var weight=11.04 if pass_i==0 else .93
		draw_line(Vector2(134,48),Vector2(134,v-16),ink,weight,smooth_strokes)
		draw_arc(Vector2(118,v-16),16,0.,PI*.5,18,ink,weight,smooth_strokes)
		for gate in t.gates:
			draw_arc(Vector2(gate[1]+16,v-16),16,PI,PI*.5,18,ink,weight,smooth_strokes)
			if pass_i==1:
				draw_line(Vector2(gate[1],59.43),Vector2(gate[1],v-16),ink,weight,smooth_strokes)
	var cargo=line_coords(t.cargo)
	var service=Color("#347B73")
	draw_polyline(cargo,service,1.35,smooth_strokes)
	var shape=jet_outline()
	for gate in t.gates:
		var u=float(gate[0])
		var axis=float(gate[1])
		if axis not in t.get("missing_bridges",[]):
			draw_polyline(PackedVector2Array([Vector2(u,t.d),Vector2(u,60.5),Vector2(axis,60.5)]),stripe,2.45,smooth_strokes)
			if axis not in t.get("empty_stands",[]):
				var ramp_x=u-t.ramp.offset
				draw_polyline(PackedVector2Array([cargo[1],Vector2(ramp_x,cargo[1].y),
					Vector2(ramp_x,60.5),Vector2(u,60.5)]),service,1.35,smooth_strokes)
		if axis not in t.get("empty_stands",[]):
			draw_colored_polygon(Transform2D(0.,Vector2(axis,69))*shape,stripe)
	# Ground taxiways use the same turn radii and tangent points as the simulation.
	draw_set_transform((OFFSET+a)*SCALE,along.angle(),Vector2.ONE*SCALE)
	for pass_i in 2:
		var ink=tarmac if pass_i==0 else taxi
		var weight=13.06 if pass_i==0 else .96
		draw_line(Vector2(22,outer),Vector2(length-22,outer),ink,weight,smooth_strokes)
		draw_line(Vector2((apron[0]-a).dot(along),inner),Vector2((apron[1]-a).dot(along),inner),ink,weight,smooth_strokes)
		draw_arc(Vector2(22,outer*.5),outer*.5,PI*.5,PI*1.5,30,ink,weight,smooth_strokes)
		draw_arc(Vector2(length-22,outer*.5),outer*.5,-PI*.5,PI*.5,30,ink,weight,smooth_strokes)
		for s in data.links:
			draw_line(Vector2(s,outer+16),Vector2(s,inner-16),ink,weight,smooth_strokes)
			for side in [-1.,1.]:
				draw_arc(Vector2(s+16*side,outer+16),16,-PI*.5,-PI*.5-PI*.5*side,18,ink,weight,smooth_strokes)
				draw_arc(Vector2(s+16*side,inner-16),16,PI*.5,PI*.5+PI*.5*side,18,ink,weight,smooth_strokes)
	draw_line(Vector2.ZERO,Vector2(length,0),Color("#778679"),data.width,smooth_strokes)
	for side in [-1.,1.]:
		var y=side*(data.width*.5-.68)
		draw_line(Vector2(0,y),Vector2(length,y),stripe,.9,smooth_strokes)
	draw_dashed_line(Vector2(17,0),Vector2(length-17,0),stripe,1.5,9.,true,smooth_strokes)
	for i in range(-3,4):
		draw_line(Vector2(4,i*2.5),Vector2(12,i*2.5),stripe,1.46,smooth_strokes)
		draw_line(Vector2(length-4,i*2.5),Vector2(length-12,i*2.5),stripe,1.46,smooth_strokes)
	draw_set_transform(OFFSET*SCALE,0,Vector2.ONE*SCALE)
