extends RefCounted
const Layer = preload("res://ui/atlas_layer.gd")
# Shared with the R4 map SVG. Each entry occupies one 180 × 52 cell at 2×.
const MAP_TYPE=preload("res://ui/art/map_type.png")
const PLATE_NAMES=["海角站","西关站","海湾中央站","东埠港站","白帆西站","白帆站","帆影码头站","青岬站","骑楼站","榕荫里站","南港站","鹭湾站","新城北站","镜湖站","东湾站","望潮街站","白帆机场站","主城","白帆岛","清岬岛","T I D E   B A Y"]
const MAP_UNIT=.734
const STATION_DETAIL=2.7
const PARCHMENT = Color("#172F2B")
const BASE = Color("#143832")
const TRIM = Color("#172F2B")
const MINT = Color("#A8D3B6")
const GOLD = Color("#FFCA46")
const RED = Color("#FF765C")
const WHITE = Color("#FFF6DA")
const FAINT = Color("#E8E0BE")
const FERRY = Color("#00696C")
var ferry_path=PackedVector2Array()
var ui
var atlas: Dictionary = {}
var modes=preload("res://ui/atlas_modes.gd").new()
var bus=preload("res://ui/atlas_bus.gd").new()
var map_layer=0
var details=false
var map_view: SubViewport
var aerial_view: SubViewport
var detail_view: SubViewport
var streets: Array=[]
var room
var room_spans: Array=[]
var mini_plan
var ruins: Dictionary = {}
var damaged: Array = []
var lines: Dictionary = {}
var line_codes: Dictionary = {}
var focus = Vector2(360,270)
var region = Rect2()
var ratio = 1.
var zoom = 1.
var indoor = false
var visible = false
var hotspots: Array=[]
var room_origin = Vector2.ZERO
var room_links: Array=[]
var floor_player = Vector2.ZERO
var terminal_frame = Transform2D.IDENTITY
var traffic: Array = []
var station_door=true
var bay_station_hit=Rect2()
var west_station_hit=Rect2()
var station_exit_hits: Array=[]
var venue_hits: Array=[]
var stadium_bowl=PackedVector2Array()
var stadium_bounds=Rect2()
var wanxinli_hit=Rect2()
var bay_footprint=PackedVector2Array()
var bay_grounds=PackedVector2Array()
var bay_frame=Transform2D.IDENTITY
var jet_shape = Layer.jet_outline()
var player: Vector2:
	get:
		if not indoor and room and room.get("airport",false):
			return terminal_frame*(floor_player-Vector2(room.x,room.z))
		return floor_player
var aim = 0.
var tracking = false
var tracks: Array=[]
var print_scale=0.
var lettering: Dictionary={}
const TYPE_SHEETS={
	"stations":MAP_TYPE,
	"heading":preload("res://ui/art/map_heading.png"),
	"close":preload("res://ui/art/map_close.png")
}
var building_bins: Dictionary = {}

func build(screen) -> void:
	ui=screen
	atlas=JSON.parse_string(ui.game.runtime.map_data())
	if atlas.has("newBay"):
		bay_frame=Layer.BayPlan.frame(atlas.newBay)
		bay_footprint=bay_frame*Layer.BayPlan.terrace()
		bay_grounds=bay_frame*Layer.BayPlan.grounds()
	if atlas.has("airport"):
		terminal_frame=Layer.terminal_frame(atlas.airport.building)
	map_view=_base_view(Vector2i((Vector2(atlas.cols,atlas.rows)+Layer.OFFSET)*Layer.SCALE))
	# Bake both overviews during city preparation, outside the tab click.
	aerial_view=_base_view(map_view.size,true)
	var layer=map_view.get_child(0)
	_index_streets(layer)
	bus.build(ui,atlas.bus,layer)
	if atlas.has("isles"):
		ferry_path=layer.line_coords(atlas.isles.route)
	for line in atlas.lines:
		lines[line.id]=Layer.route_color(line)
		line_codes[line.id]=line.code
		var rail=layer.line_coords(line.path)
		if rail.size()>=2:
			modes.index(line,rail)
			var split=clampi(roundi(line.tunnel*(rail.size()-1)),0,rail.size()-1)
			if split>0:
				tracks.append([line.id,rail.slice(0,split+1),true])
			if split<rail.size()-1:
				tracks.append([line.id,rail.slice(split),false])
	if atlas.has("jinghu"):
		stadium_bowl=layer.line_coords(atlas.jinghu.bowl)
		stadium_bounds=Rect2(stadium_bowl[0],Vector2.ZERO)
		for point in stadium_bowl:
			stadium_bounds=stadium_bounds.expand(point)
	atlas.venues=Layer.Venues.index(atlas,stadium_bounds)
	for stop in atlas.stations:
		for site in stop[6]:
			site[3]=layer.line_coords(site[3])
			var bounds=Rect2(Vector2(site[0],site[1]),Vector2.ZERO)
			for vertex in site[3]:
				bounds=bounds.expand(vertex)
			site.append(bounds)
	for gate in atlas.get("stationExits",[]):
		var curve=_passage_curve(layer.line_coords([gate.hub]+gate.path))
		gate.path=_outside_station(curve)
	for b in atlas.buildings:
		if b[8]=="" or b[6]==null or b[7]==null:
			continue
		for j in range(floori(b[1]/32.),floori((b[1]+b[3])/32.)+1):
			for i in range(floori(b[0]/32.),floori((b[0]+b[2])/32.)+1):
				var bin_key = i+64*j
				if not building_bins.has(bin_key):
					building_bins[bin_key]=[]
				building_bins[bin_key].append(b)

func overview() -> void:
	zoom=1.
	focus=(Vector2(atlas.cols,atlas.rows)-Layer.OFFSET)*.5

func set_layer(index: int) -> void:
	if (index==2)!=(map_layer==2):
		ui.game.enqueue(["bus_overlay",index==2])
	map_layer=index
	if index==2 and zoom==1.:
		overview()
	ui.queue_redraw()

func receive(city: Dictionary,hud: Dictionary) -> void:
	if city.has("bus"):
		bus.live=city.bus
	hotspots=city.get("hotspots",[])
	floor_player=Vector2(hud.player[0],hud.player[1])
	traffic=hud.get("aircraft",[])
	station_door=city.get("stationDoor",true)
	# Aircraft and bridges can be lost independently. Refresh the baked map on change.
	var empty_stands=city.get("emptyStands",[])
	var missing_bridges=city.get("missingBridges",[])
	if atlas.has("airport") and (empty_stands!=atlas.airport.building.get("empty_stands",[]) or
			missing_bridges!=atlas.airport.building.get("missing_bridges",[])):
		atlas.airport.building.empty_stands=empty_stands
		atlas.airport.building.missing_bridges=missing_bridges
		_refresh_base()
	aim=hud.player[2]
	if city.has("room"):
		room=city.room
		_index_room_grid()
	if city.has("miniPlan"):
		mini_plan=null
		if city.miniPlan:
			var layer=map_view.get_child(0)
			var bounds=Rect2()
			var shapes=[]
			for shape in city.miniPlan.shapes:
				var path=layer.line_coords(shape[1])
				if path.size()<3:
					continue
				if shapes.is_empty():
					bounds.position=path[0]
				for p in path:
					bounds=bounds.expand(p)
				shapes.append([shape[0],path])
			if bounds.has_area():
				mini_plan={"label":city.miniPlan.label,"bounds":bounds,"shapes":shapes}
	if city.has("ruins"):
		damaged=city.get("damaged",[])
		var lost={}
		for id in city.ruins:
			lost[id]=true
		if lost!=ruins:
			var changed=false
			for id in atlas.venues:
				if lost.has(id)!=ruins.has(id):
					changed=true
					break
			ruins=lost
			atlas.lost=ruins
			# Custom venue silhouettes are also baked into the street plan.
			_refresh_base(not changed)
	if atlas.has("newBay") and atlas.newBay.get("ruined",false)!=ruins.has(atlas.newBay.id):
		atlas.newBay.ruined=ruins.has(atlas.newBay.id)
		_refresh_base()
	if atlas.has("wanxinli") and atlas.wanxinli.get("ruined",false)!=ruins.has(atlas.wanxinli.id):
		atlas.wanxinli.ruined=ruins.has(atlas.wanxinli.id)
		_refresh_base()
	if atlas.has("marina") and (atlas.marina.get("ruined",false)!=ruins.has(atlas.marina.id) or
			atlas.marina.get("open",true)!=city.get("marinaDoor",true) or
			city.map and atlas.marina.get("service","")!=city.marinaLines):
		if city.map:
			atlas.marina.service=city.marinaLines
			atlas.marina.names=city.marinaNames
		atlas.marina.ruined=ruins.has(atlas.marina.id)
		atlas.marina.open=city.get("marinaDoor",true)
		_refresh_base()
	if city.map and not visible:
		indoor=(room!=null or hud.get("sewer")!=null) and hotspots.is_empty()
		overview()
		if city.get("busStop"):
			indoor=false
			set_layer(2)
			bus.selected=-1
			bus.action(self,["bus","stop",city.busStop])
		elif map_layer==2 and bus.platform:
			bus.action(self,["bus","stop",bus.platform])
	if not room and not hud.get("sewer"):
		indoor=false
	visible=city.map

func plane_rect(rect: Rect2, at: Vector2, mult: float) -> void:
	region=rect
	focus=at
	ratio=mult

func project(p: Vector2) -> Vector2:
	return region.get_center()+(p-focus)*ratio

func world(p: Vector2) -> Vector2:
	return (p-region.get_center())/ratio+focus

func pan(delta: Vector2) -> void:
	if indoor:
		return
	focus=(focus-delta/ratio).clamp(-Layer.OFFSET,Vector2(atlas.cols,atlas.rows))
	ui.queue_redraw()

func magnify(factor: float,pixel: Vector2) -> void:
	if indoor:
		return
	var start=world(pixel)
	var target=clampf(zoom*factor,1.,20.)
	focus=(start+(focus-start)*zoom/target).clamp(-Layer.OFFSET,Vector2(atlas.cols,atlas.rows))
	zoom=target
	if zoom==1.:
		focus=(Vector2(atlas.cols,atlas.rows)-Layer.OFFSET)*.5
	ui.queue_redraw()

func _map_pin(pin: Dictionary,plan: bool) -> Vector2:
	var point=Vector2(pin.x,pin.y)
	if not plan and atlas.has("airport") and pin.building==atlas.airport.building.id:
		var t=atlas.airport.building
		return terminal_frame*(point-Vector2(t.x0,t.y0))
	return point

func _terminal_at(dest: Vector2) -> bool:
	if not atlas.has("airport"):
		return false
	var t=atlas.airport.building
	if ruins.has(t.id):
		return false
	var local=terminal_frame.affine_inverse()*dest
	if Rect2(0,0,t.w,t.d).has_point(local):
		return true
	for gate in t.gates:
		if gate[1] not in t.get("missing_bridges",[]) and Rect2(gate[0]-1.25,t.d,2.5,60.5-t.d).has_point(local):
			return true
		if gate[1] not in t.get("empty_stands",[]) and Geometry2D.is_point_in_polygon(local-Vector2(gate[1],69),jet_shape):
			return true
	return false

func choose(pixel: Vector2) -> void:
	if ui.data.hud.get("sewer"):
		return
	if not region.has_point(pixel):
		return
	var pin=ui.data.city.waypoint
	if pin and (not indoor or (room and pin.building==room.id and pin.level==room.level)):
		var anchor=project(_map_pin(pin,indoor))
		if anchor.distance_to(pixel)<18 or (anchor-Vector2(0,32)).distance_to(pixel)<20:
			ui.game.enqueue(["waypoint",null])
			return
	if not indoor and map_layer==2 and bus.choose(self,pixel):
		return
	var dest=world(pixel)
	var label="自定地点"
	if not indoor:
		if not Rect2(-Layer.OFFSET,Vector2(atlas.cols,atlas.rows)+Layer.OFFSET).has_point(dest):
			return
		var closest=13./ratio
		var selected
		for stop in atlas.stations if map_layer==1 else []:
			# The platforms and the interchange link lead to one street entrance.
			var main=Vector2(stop[0],stop[1])
			var bay=stop[2]=="海湾中央站" and atlas.has("newBay")
			var west=atlas.has("wanxinli") and stop[2]==atlas.wanxinli.station
			if (bay and bay_station_hit.has_point(pixel)) or (west and west_station_hit.has_point(pixel)):
				selected=stop
				break
			if not bay and ratio>=STATION_DETAIL and dest.distance_to(Vector2(stop[4],stop[5]))<7./ratio:
				selected=stop
				break
			for site in stop[6]:
				var point=Vector2(site[0],site[1])
				if point!=main:
					point=Geometry2D.get_closest_point_to_segment(dest,main,point)
				var d=dest.distance_to(point)
				if not bay and ratio>=STATION_DETAIL and Geometry2D.is_point_in_polygon(dest,site[3]):
					d=0.
				if d<closest:
					selected=stop
					closest=d
		if map_layer==1 and atlas.has("airport") and Layer.station_rect(atlas.airport.building).has_point(terminal_frame.affine_inverse()*dest):
			# Outdoors the station's independently accessible lift is the target.
			# Inside departures the platform door itself is the walkable destination.
			for stop in atlas.stations:
				if stop[3].has("airport") and stop[3].size()==1:
					selected=stop
					break
		var point_of_interest=_marina_target(dest)
		if map_layer==1 and ratio>=STATION_DETAIL:
			var link_radius=_passage_link_radius()+1.
			for gate in atlas.get("stationExits",[]):
				var entry=Vector2(gate.x,gate.z)
				var link=project(gate.path[0])
				var on_link=region.grow(-link_radius).has_point(link) and pixel.distance_to(link)<link_radius
				if dest.distance_to(entry)<13./ratio or on_link:
					point_of_interest=[entry,gate.name]
					break
			for hit in station_exit_hits:
				if hit[0].has_point(pixel):
					point_of_interest=[hit[1],hit[2]]
					break
		if not selected and point_of_interest.is_empty():
			point_of_interest=_new_bay_target(dest)
		if not selected and point_of_interest.is_empty():
			point_of_interest=_wanxinli_target(dest)
		if not selected and point_of_interest.is_empty():
			for hit in venue_hits:
				if hit[0].has_point(pixel) and not ruins.has(hit[1].id):
					point_of_interest=[hit[1].door,hit[1].name]
					break
		# 门前的导航点位于建筑地块之外。车站及公交站台仍优先响应。
		if not selected and point_of_interest.is_empty():
			for venue in atlas.venues.values():
				if not ruins.has(venue.id) and dest.distance_to(venue.door)<minf(1.25,7./ratio):
					point_of_interest=[venue.door,venue.name]
					break
		if not selected and point_of_interest.is_empty() and atlas.has("jinghu"):
			var stadium=atlas.jinghu
			var east=Vector2(stadium.busGate[0],stadium.busGate[1])
			var team=Vector2(stadium.teamGate[0],stadium.teamGate[1])
			if not ruins.has(stadium.id):
				if dest.distance_to(team)<2.3:
					point_of_interest=[team,stadium.name+" · 球员入口"]
				elif dest.distance_to(east)<3.:
					point_of_interest=[east,stadium.name+" · 公交东门"]
				elif stadium_bounds.has_point(dest) and Geometry2D.is_point_in_polygon(dest,stadium_bowl):
					point_of_interest=[Vector2(stadium.south[0],stadium.south[1]),stadium.name]
		if point_of_interest.is_empty():
			point_of_interest=_island_target(dest)
		var screen=atlas.get("screen")
		if screen and not ruins.has(screen.id) and pixel.distance_to(project(Vector2(screen.x,screen.z)))<11:
			dest=Vector2(screen.watchX,screen.watchZ)
			label=screen.name
		elif point_of_interest:
			dest=point_of_interest[0]
			label=point_of_interest[1]
		elif _terminal_at(dest):
			var t=atlas.airport.building
			dest=Vector2(t.entrance[0],t.entrance[1])
			label=t.name
		elif selected:
			dest=Vector2(selected[4],selected[5])
			label=selected[2]
		else:
			for court in atlas.get("marketGates",[]):
				if Rect2(court[0],court[1],court[2],court[3]).has_point(dest):
					dest=Vector2(court[4],court[5])
					label="骑楼街市 · "+court[6]
					break
			for b in building_bins.get(floori(dest.x/32.)+64*floori(dest.y/32.),[]):
				if not ruins.has(b[8]) and Rect2(b[0],b[1],b[2],b[3]).has_point(dest):
					dest=Vector2(b[6],b[7])
					label=b[5]
					break
	else:
		for part in room.get("damage",[]):
			if part[4] and plan_box(part).has_point(pixel):
				return
		label=room.name+" · "+room.displayFloor
		for area in room.areas:
			if area[4] and plan_box(area).has_point(pixel):
				label=area[4]+" · "+room.displayFloor
		for flight in room.get("galleryFlights",[]):
			var landing=Vector2(flight.landing[0],flight.landing[1])
			if dest.distance_to(landing)<1. or Geometry2D.is_point_in_polygon(dest,map_view.get_child(0).line_coords(flight.path)):
				dest=landing
				label=flight.label
				break
		if room.id==atlas.get("jinghu",{}).get("id") and room.get("sideExit"):
			var gate=room.sideExit
			var centre=Vector2(room.x+gate[0]+.5,room.z+gate[1]+gate[3]*.5)
			if dest.distance_to(centre)<1.8:
				dest=centre
				label="公交东门 · 12 路"
		if room.get("marina"):
			var point_of_interest=_marina_floor_target(dest,pixel,label)
			if point_of_interest.is_empty():
				return
			dest=point_of_interest[0]
			label=point_of_interest[1]
		if room.get("airport",false) and room.level==1:
			var t=atlas.airport.building
			var exit_point=Vector2(room.x+t.w-.5,room.z+t.stationV)
			if dest.distance_to(exit_point)<maxf(3.,13./ratio):
				dest=exit_point
				label="A 线 · 白帆机场站" if station_door else "机场站入口暂停使用"
	ui.game.enqueue(["waypoint",dest.x,dest.y,label,room.id if indoor else null,room.level if indoor else null])

func _gate_label(gate: Dictionary) -> String:
	return {"pier":"F 登船口","terrace":"观景露台"}.get(gate.role,"入口")

func _gate_inward(gate: Dictionary) -> Vector2:
	return {"N":Vector2.DOWN,"S":Vector2.UP,"W":Vector2.RIGHT,"E":Vector2.LEFT}[gate.side]

func _marina_floor_target(pos: Vector2,pixel: Vector2,label: String) -> Array:
	for item in room_links:
		if item[0].has_point(pixel):
			return [item[1],item[2]]
	var hub=atlas.marina
	var local=pos-Vector2(room.x,room.z)
	if not Geometry2D.is_point_in_polygon(local,map_view.get_child(0).line_coords(room.marina.hull)):
		return []
	if room.marina.wing and pos.y<hub.seam and not hub.get("open",true):
		return []
	for item in room.marina.northFurniture:
		if not item.has("dest"):
			continue
		var target=Vector2(item.dest[0],item.dest[1])
		if (absf(pos.x-item.x)<=item.w*.5+.4 and absf(pos.y-item.z)<=item.d*.5+.35) or (
				item.tag!="console" and pos.distance_to(target)<.48):
			return [target,item.label]
	if room.marina.garden and (pos.y<hub.seam or
			pos.y<hub.seam+1. and pos.x>=hub.gardenGate[0] and pos.x<=hub.gardenGate[1]):
		# The glass wall, planters and information board share this footprint.
		# Use the nearest clear point on the public viewing aisle.
		var best=INF
		var destination=[]
		for stop in hub.gardenStops:
			var point=Vector2(stop[0],stop[1])
			var d=point.distance_squared_to(pos)
			if d<best:
				destination=[point,stop[2]]
				best=d
		return destination
	if room.marina.wing and pos.y<hub.seam:
		# The shaft and stairs are a single transfer point. Aim for the
		# public landing rather than a point inside the lift well.
		var lift=Vector2(hub.liftFront[0],hub.liftFront[1])
		if room.level==0 and pos.distance_to(Vector2(hub.streetX,hub.north))<3.:
			return [Vector2(hub.streetX,hub.north+.9),"环岛路北门"]
		if pos.distance_to(Vector2(hub.shaft.x,hub.shaft.z))<8.9:
			return [lift,"站厅电梯"]
		# The central aisle is open on both floors, including in front of
		# seating banks and when the station shops replace the street doors.
		return [Vector2(hub.axis,clampf(pos.y,619.5,hub.seam-.5)),"北翼站厅"]
	for gate in room.marina.gates:
		var center=Vector2(gate.x,gate.z)
		if center.distance_to(local)<maxf(1.8,gate.width*.55):
			return [Vector2(room.x,room.z)+center+_gate_inward(gate)*.5,_gate_label(gate)]
	for spot in room.marina.services:
		if absf(spot.x-pos.x)<=spot.w*.5 and absf(spot.z-pos.y)<=1.2:
			return [Vector2(spot.x,spot.z+spot.front),spot.label]
	return [pos,label]

func _new_bay_target(pos: Vector2) -> Array:
	if not atlas.has("newBay"):
		return []
	var hub=atlas.newBay
	var north=Vector2(hub.north[0],hub.north[1])
	var south=Vector2(hub.south[0],hub.south[1])
	if ruins.has(hub.id) or pos.distance_to(south)>60.:
		return []
	# The atlas building is inset from the actual doors to clear the curbs.
	# Accept either the drawn entry or its real position, then route to the latter.
	var n=minf(pos.distance_to(north),pos.distance_to(bay_frame*Layer.BayPlan.NORTH))
	var s=minf(pos.distance_to(south),pos.distance_to(bay_frame*Layer.BayPlan.SOUTH))
	if (minf(n,s)<3. or Geometry2D.is_point_in_polygon(pos,bay_footprint)
			or Geometry2D.is_point_in_polygon(pos,bay_grounds)):
		var gate=north if n<s else south
		return [gate,hub.name+(" · 南门" if gate==south else " · 北门")]
	return []

func _wanxinli_target(pos: Vector2) -> Array:
	if not atlas.has("wanxinli") or ruins.has(atlas.wanxinli.id):
		return []
	var hub=atlas.wanxinli
	var door=Vector2(hub.north[0],hub.north[1])
	# The tower, station lift and road under the elevated tea garden stay
	# outside the shop's street-level hit box.
	if (Layer.wanxinli_lot(hub).has_point(pos) or wanxinli_hit.has_point(project(pos))
			or pos.distance_to(door)<clampf(7./ratio,1.,1.8)):
		return [door,hub.name]
	return []

func _marina_target(pos: Vector2) -> Array:
	if not atlas.has("marina"):
		return []
	var hub=atlas.marina
	if absf(pos.x-hub.axis)>45. or pos.y<hub.north-30. or pos.y>hub.south+18.:
		return []
	var layer=map_view.get_child(0)
	if pos.y>hub.south+.8 and Geometry2D.is_point_in_polygon(pos,layer.line_coords(hub.pier)):
		var dock=atlas.isles.ports[0]
		return [Vector2(dock.x,dock.z-1.7),"帆影码头 · F"]
	if ruins.has(hub.id):
		return []
	var street=Vector2(hub.streetX,hub.north)
	var pier=Vector2(hub.axis,hub.south)
	if Geometry2D.is_point_in_polygon(pos,layer.line_coords(hub.garden)):
		return [street+Vector2.UP*.5,hub.name+" · 由北门乘电梯至 4F 列车花园"]
	if Geometry2D.is_point_in_polygon(pos,layer.line_coords(hub.transit)):
		return [street+Vector2.UP*.5,"帆影码头站 · "+hub.service]
	if pos.distance_to(street)<2.6 or pos.distance_to(pier)<2.6 or Geometry2D.is_point_in_polygon(pos,layer.line_coords(hub.base)):
		if pos.y>hub.south-4. or pos.y>=hub.seam and player.distance_to(pier)<player.distance_to(street):
			return [pier+Vector2.DOWN*.5,hub.name+" · 码头南门"]
		return [street+Vector2.UP*.5,hub.name+" · 环岛路北门"]
	return []

func _island_target(pos: Vector2) -> Array:
	for light in atlas.get("lights",[]):
		var point=Vector2(light[0],light[1])
		if pos.distance_to(point)<maxf(2.6,9./ratio):
			return [point+Vector2(0,light[4]),light[2]]
	for pier in atlas.get("piers",[]):
		var deck=Rect2(pier[0],pier[1],pier[2],pier[3])
		if deck.grow(2./ratio).has_point(pos):
			return [deck.get_center(),pier[4]]
	if not atlas.has("isles"):
		return []
	var s=atlas.isles
	var snap=14./ratio
	for port in s.ports:
		var stop=Vector2(port.x,port.z-1.7)
		if stop.distance_to(pos)<snap or Rect2(port.x-port.half,port.land,port.half*2.,port.z-port.land).has_point(pos):
			return [Vector2(s.ports[0].x,s.ports[0].z-1.7),"帆影码头 · F"]
	var y=s.yard
	var gate=Vector2(y[4],y[5])
	if Rect2(y[0],y[1],y[2]-y[0],y[3]-y[1]).grow(3.).has_point(pos) or pos.distance_to(gate)<snap:
		return [gate,"南港二期工地"]
	if ui.data.city.challenge.phase!="done":
		for spot in s.plant.rooms:
			var dest=Vector2(spot[0],spot[1])
			var size=Vector2(spot[3],spot[4])
			if ratio>=1.45 and Rect2(dest-size*.5,size).grow(2.).has_point(pos):
				return [dest,"核电站 · "+spot[2]]
		if pos.distance_to(Vector2(s.plant.gate[0]+10,111))<58 and ratio<1.45:
			var target=ui.data.city.challenge.target
			return [Vector2(target[0],target[1]),target[2]]
	# The unmarked coast can be explored on the chart. The waypoint takes
	# land-bound players to the public boarding point, never onto the sea.
	if Geometry2D.is_point_in_polygon(pos,map_view.get_child(0).line_coords(atlas.coast[-1])):
		var dock=s.ports[0]
		return [Vector2(dock.x,dock.z-1.7),"帆影码头 · F"]
	return []

func _marker(at: Vector2,angle: float,rad: float) -> void:
	var nose=Vector2.from_angle(angle)
	var side=nose.orthogonal()
	ui.draw_circle(at,rad+6.,WHITE,true,-1,true)
	ui.draw_circle(at,rad+4.,BASE,true,-1,true)
	ui.draw_colored_polygon(PackedVector2Array([at+nose*rad,at+side*.63*rad-nose*.65*rad,at-nose*rad*.32,at-side*.63*rad-nose*.65*rad]),GOLD)

# Size lettering once per window size. Align to the physical pixel grid so
# the cream keyline doesn't blur as the player pans between stations.
func prepare_type() -> void:
	var px: float=ui.pixel_scale()
	if is_equal_approx(print_scale,px):
		return
	print_scale=px
	for key in TYPE_SHEETS:
		var image: Image=TYPE_SHEETS[key].get_image()
		image.clear_mipmaps()
		var grid=Vector2(4,6) if key=="stations" else Vector2.ONE
		var dims=Vector2(image.get_size())/grid*.5*px
		if key=="stations":
			dims*=MAP_UNIT
		var output=dims.round()*grid
		image.resize(int(output.x),int(output.y),Image.INTERPOLATE_LANCZOS)
		lettering[key]=ImageTexture.create_from_image(image)

func print_at(key: String,point: Vector2,index: int=-1) -> void:
	var texture: Texture2D=lettering[key]
	var step=Vector2(texture.get_size())
	var offset=Vector2.ZERO
	if index>=0:
		step/=Vector2(4,6)
		offset=step*Vector2(index%4,int(index/4))
		point-=step*.5/print_scale
	var base=ui.ui_origin/ui.factor
	var pos=((base+point)*print_scale).round()/print_scale-base
	ui.draw_texture_rect_region(texture,Rect2(pos,step/print_scale),Rect2(offset,step))

func _tag(label: String,pt: Vector2,color: Color,font_size: int,occupied: Array,halo: Color=WHITE,symbol: String="") -> void:
	if label.is_empty():
		return
	var inset=28. if symbol else 0.
	var w=ui.tw(label,font_size,1)+12.+inset
	var height=maxf(font_size+7,inset)
	var r=Rect2(pt.x-w*.5,pt.y-height*.5+.5,w,height)
	if not region.encloses(r.grow(1)):
		return
	for other in occupied:
		if other.intersects(r.grow(2)):
			return
	var glyph=PLATE_NAMES.find(label)
	if glyph>=0:
		print_at("stations",pt,glyph)
		occupied.append(r)
		return
	if symbol:
		Layer.Venues.badge(ui,Vector2(r.position.x+14,pt.y),symbol)
	var baseline=Vector2(r.position.x+inset,r.get_center().y+font_size*.36)
	ui.draw_string_outline(ui.font_strong,baseline,label,HORIZONTAL_ALIGNMENT_CENTER,w-inset,font_size,5,halo)
	ui.draw_string(ui.font_strong,baseline,label,HORIZONTAL_ALIGNMENT_CENTER,w-inset,font_size,color)
	occupied.append(r)

func _waypoint(mini: bool,mini_radius: float=10.) -> void:
	var target=ui.data.city.waypoint
	var crop=region.grow(-10)
	var on_plan=room!=null and (indoor or mini)
	if target and (not on_plan or (target.building==room.id and target.level==room.level)):
		var destination=project(_map_pin(target,on_plan))
		if not crop.has_point(destination):
			var diff=destination-region.get_center()
			destination=region.get_center()+diff/maxf(absf(diff.x)/crop.size.x,absf(diff.y)/crop.size.y)*.495
		if mini:
			ui.draw_circle(destination,8.,WHITE,true,-1,true)
			ui.draw_circle(destination,6.,ui.RED,true,-1,true)
		else:
			destination=destination.clamp(region.position+Vector2(19,53),region.end-Vector2(19,19))
			ui.draw_arc(destination,15.,0,TAU,40,WHITE,6,true)
			ui.draw_arc(destination,15.,0,TAU,40,ui.RED,3,true)
			ui.icon("pin",destination.x-18,destination.y-51,36,ui.RED)
	if map_layer==0 and mini and not on_plan and ui.data.hud.has("storyMarker") and ui.data.hud.storyMarker is Dictionary:
		var sm=ui.data.hud.storyMarker
		if sm.has("x") and sm.has("z"):
			var sp=project(Vector2(float(sm.x),float(sm.z)))
			if not crop.has_point(sp):
				var sdiff=sp-region.get_center()
				sp=region.get_center()+sdiff/maxf(absf(sdiff.x)/crop.size.x,absf(sdiff.y)/crop.size.y)*.49
			var dia=PackedVector2Array([sp+Vector2(0,-7.5),sp+Vector2(7.5,0),sp+Vector2(0,7.5),sp+Vector2(-7.5,0)])
			var dia_in=PackedVector2Array([sp+Vector2(0,-5.),sp+Vector2(5.,0),sp+Vector2(0,5.),sp+Vector2(-5.,0)])
			ui.draw_colored_polygon(dia,PARCHMENT)
			ui.draw_colored_polygon(dia_in,GOLD)
	var here=project(floor_player if on_plan else player)
	if region.grow(-4).has_point(here):
		var heading=aim
		if not on_plan and room and room.get("airport",false):
			heading+=terminal_frame.get_rotation()
		_marker(here,heading,mini_radius if mini else 15.)

func _base_view(size: Vector2i,aerial: bool=false) -> SubViewport:
	var view=SubViewport.new()
	view.size=size
	view.disable_3d=true
	view.transparent_bg=true
	view.render_target_update_mode=SubViewport.UPDATE_ONCE
	view.handle_input_locally=false
	ui.add_child(view)
	var layer=Layer.new()
	layer.carto=atlas
	layer.aerial=aerial
	view.add_child(layer)
	return view

func _refresh_base(aerial_only: bool=false) -> void:
	for view in [map_view,aerial_view,detail_view]:
		if not view:
			continue
		for layer in view.get_children():
			if aerial_only and not layer.aerial:
				continue
			layer.queue_redraw()
			if view.canvas_cull_mask & layer.visibility_layer:
				view.render_target_update_mode=SubViewport.UPDATE_ONCE

func _draw_base(mini: bool) -> void:
	var px: float=ui.pixel_scale() if mini else print_scale
	if ratio*px>Layer.SCALE:
		# The HUD spans only 63 texels in the overview. Cache an extra quarter
		# of its extent on each side so movement usually just pans the crop.
		var extent=region.size*px
		var margin=(extent*.25).ceil() if mini else Vector2.ZERO
		var crop=Rect2(margin,extent if mini else extent.ceil())
		var pixels=Vector2i(extent.ceil()+margin*2.)
		if not detail_view:
			detail_view=_base_view(pixels)
			if RenderingServer.get_rendering_device():
				detail_view.msaa_2d=Viewport.MSAA_4X
			detail_view.get_child(0).smooth_strokes=false
			# Keep both sets of drawing commands but share the large MSAA target.
			var aerial=Layer.new()
			aerial.carto=atlas
			aerial.aerial=true
			aerial.smooth_strokes=false
			aerial.visibility_layer=2
			detail_view.add_child(aerial)
		var mask=2 if map_layer==3 else 1
		var scale_px=crop.size/region.size*ratio
		var corner=(world(region.position)+Layer.OFFSET)*scale_px
		var camera=Transform2D(0.,scale_px/Layer.SCALE,0.,margin-corner)
		if mini and detail_view.size==pixels:
			var cached=detail_view.canvas_transform
			var sample=Rect2(corner+cached.origin,crop.size)
			if cached.x==camera.x and cached.y==camera.y and Rect2(Vector2.ZERO,pixels).encloses(sample):
				camera=cached
				crop=sample
		if detail_view.size!=pixels or detail_view.canvas_transform!=camera or detail_view.canvas_cull_mask!=mask:
			detail_view.canvas_cull_mask=mask
			detail_view.size=pixels
			detail_view.canvas_transform=camera
			detail_view.render_target_update_mode=SubViewport.UPDATE_ONCE
		ui.draw_texture_rect_region(detail_view.get_texture(),region,crop)
		return
	var src=Rect2((world(region.position)+Layer.OFFSET)*Layer.SCALE,region.size/ratio*Layer.SCALE)
	var clipped=src.intersection(Rect2(Vector2.ZERO,map_view.size))
	if clipped.has_area():
		var dst=Rect2(region.position+(clipped.position-src.position)*ratio/Layer.SCALE,clipped.size*ratio/Layer.SCALE)
		var view=aerial_view if map_layer==3 else map_view
		ui.draw_texture_rect_region(view.get_texture(),dst,clipped)

# Local seeded shuffle keeps names stable across visits without touching game RNG.
func _index_streets(layer: Layer) -> void:
	var rng=RandomNumberGenerator.new()
	rng.seed=0x71DE
	var names=[]
	for first in "清晴长望金银紫春秋碧玉白东南西北明安宁锦平新云松竹青红翠香文瑞丰景永广和海":
		for last in "潮浦湾沙汀泉桥石溪洲帆港岚涛亭园林榕柳梅桂桐棠荷莲竹松山岭峰湖江河川水阳月星光华兴平宁庆福":
			if first!=last:
				names.append(first+last)
	var pool=names.duplicate()
	var approaches: Array=atlas.get("wanxinli",{}).get("approaches",[])
	for road in atlas.deck+atlas.road:
		var points=layer.line_coords(road[2])
		if points.size()<2:
			continue
		var bounds=Rect2(points[0],Vector2.ZERO)
		for point in points:
			bounds=bounds.expand(point)
		if names.is_empty():
			names=pool.duplicate()
		var pick=rng.randi_range(0,names.size()-1)
		var stem=names[pick]
		names[pick]=names.back()
		names.pop_back()
		var suffix="高架" if road[1] in ["highway","expressway","ramp"] else ("路" if road[0]>=4.75 else "街")
		# Keep the same draw from the pool for every road, including signed approaches.
		var label: String=road[3] if road.size()>3 and road[3] in approaches else stem+suffix
		streets.append([bounds.grow(.1),points,label,road[0]>=4.75])

const STREET_FONT_SIZE=24

func _street_labels(taken: Array) -> void:
	var visible_area=Rect2(world(region.position),region.size/ratio)
	var corners=PackedVector2Array([visible_area.position,Vector2(visible_area.end.x,visible_area.position.y),
		visible_area.end,Vector2(visible_area.position.x,visible_area.end.y)])
	for street in streets:
		if not visible_area.intersects(street[0]) or ratio*(4. if street[3] else 3.3)<STREET_FONT_SIZE+5.:
			continue
		for path in Geometry2D.intersect_polyline_with_polygon(street[1],corners):
			if _street_name(path,street[2],taken):
				break

func _street_name(path: PackedVector2Array,label: String,taken: Array) -> bool:
	var curve=Curve2D.new()
	for point in path:
		curve.add_point(project(point))
	var length=curve.get_baked_length()
	var width=ui.tw(label,STREET_FONT_SIZE,1)+14.
	if length<width+20.:
		return false
	for fraction in [.5,.3,.7,.15,.85]:
		var d=length*fraction
		if minf(d,length-d)<width*.5+8.:
			continue
		var start=curve.sample_baked(d-width*.5)
		var end=curve.sample_baked(d+width*.5)
		if start.distance_to(end)<width-1.:
			continue
		var center=(start+end)*.5
		var angle=wrapf((end-start).angle(),-PI*.5,PI*.5)
		var size=Vector2(width,STREET_FONT_SIZE+9.)
		var box=Transform2D(angle,center)*Rect2(-size*.5,size)
		if not region.encloses(box) or taken.any(func(other): return other.intersects(box.grow(4))):
			continue
		ui.tilt(center,rad_to_deg(angle))
		var baseline=Vector2(-width*.5,STREET_FONT_SIZE*.36)
		ui.draw_string_outline(ui.font_strong,baseline,label,HORIZONTAL_ALIGNMENT_CENTER,width,STREET_FONT_SIZE,4,Color.WHITE)
		ui.draw_string(ui.font_strong,baseline,label,HORIZONTAL_ALIGNMENT_CENTER,width,STREET_FONT_SIZE,BASE)
		ui.tilt(Vector2.ZERO)
		taken.append(box)
		return true
	return false

# Live overlays stay separate from the cached street texture.
func _heat_areas() -> void:
	for hot in hotspots:
		var level=int(hot[3])
		if level<2:
			continue
		var wash=Color("#E21A22",.23+.04*(level-2))
		for span in atlas.pursuitAreas.get(hot[5],[]):
			var a=project(Vector2(span[0],span[1]))
			var b=project(Vector2(span[2],span[3]))
			var clipped=region.intersection(Rect2(a,b-a))
			if clipped.has_area():
				ui.draw_rect(clipped,wash)

func _inside_hotspot(id: String, pos: Vector2) -> bool:
	if not atlas.pursuitAreas.has(id):
		return true
	var tile=world(pos)
	for span in atlas.pursuitAreas[id]:
		if tile.y>=span[1] and tile.y<span[3] and tile.x>=span[0] and tile.x<span[2]:
			return true
	return false

func _reserve_task(taken: Array) -> void:
	var spot=modes.task_spot(ui.data.hud)
	if not spot.is_empty():
		var anchor=project(Vector2(spot[0],spot[1]))
		taken.append(Rect2(anchor-Vector2(19,19),Vector2(38,38)))
		var width=ui.tw(spot[2],16,1)+12.
		taken.append(Rect2(anchor-Vector2(width*.5,38),Vector2(width,24)))

func _heat_markers(taken: Array) -> void:
	var badges=[]
	var here=project(player)
	var bounds=region.grow(-19.)
	_reserve_task(taken)
	for hot in hotspots:
		var point=project(Vector2(hot[0],hot[1]))
		if not bounds.has_point(point):
			continue
		var lv=int(hot[3])
		var tint=[MINT,GOLD,Color("#FFAB38"),Color("#FF803D"),RED,Color("#F1473B")][lv-1]
		var pos=point
		for offset in [Vector2.ZERO,Vector2.DOWN,Vector2.UP,Vector2.RIGHT,Vector2.LEFT]:
			var candidate=point+offset*43.
			if not bounds.has_point(candidate) or candidate.distance_to(here)<40.:
				continue
			var free=true
			for occupied in taken:
				if occupied.grow(17.).has_point(candidate):
					free=false
			if free and (offset==Vector2.ZERO or _inside_hotspot(hot[5],candidate)):
				pos=candidate
				break
		if pos!=point:
			ui.draw_line(point,pos,BASE,2.,true)
		taken.append(Rect2(pos-Vector2(18,18),Vector2(36,36)))
		badges.append([pos,hot,tint])
	for badge in badges:
		var pos: Vector2=badge[0]
		var hot=badge[1]
		var tint: Color=badge[2]
		ui.draw_circle(pos,17.,WHITE,true,-1,true)
		ui.draw_circle(pos,15.,BASE,true,-1,true)
		ui.draw_circle(pos,12.,tint,true,-1,true)
		if hot[4]:
			ui.draw_arc(pos,18.,0,TAU,36,ui.RED,2.,true)
		ui.center(str(int(hot[3])) if hot[3]>1 else "!",Rect2(pos-Vector2(13,13),Vector2(26,26)),17,BASE,2)
		for offset in [Vector2.DOWN,Vector2.UP]:
			var before=taken.size()
			_tag(hot[2],pos+offset*33.,BASE,16,taken)
			if taken.size()>before:
				break

func _city(mini: bool) -> void:
	if not mini:
		bay_station_hit=Rect2()
		west_station_hit=Rect2()
		station_exit_hits.clear()
		venue_hits.clear()
		wanxinli_hit=Rect2()
	var landmarks=map_layer==3 and details
	water_grid(region,Color("#275B65") if map_layer==3 else Layer.SEA,mini or map_layer==3)
	_draw_base(mini)
	if landmarks and not mini:
		_heat_areas()
	var taken=[]
	var a=world(region.position)
	var b=world(region.end)
	var done={}
	var places=[]
	if (landmarks or not ruins.is_empty()) and (not mini or ratio>1.0):
		for j in range(floori(a.y/32.),floori(b.y/32.)+1):
			for i in range(floori(a.x/32.),floori(b.x/32.)+1):
				for lot in building_bins.get(i+64*j,[]):
					var id=lot[8]
					if done.has(id):
						continue
					done[id]=true
					var at=project(Vector2(lot[0],lot[1]))
					var rect=Rect2(at,Vector2(lot[2],lot[3])*ratio)
					if not region.intersects(rect):
						continue
					if ruins.has(id):
						var part=region.intersection(rect)
						ui.draw_rect(part,Color("#553c39"))
						ui.draw_line(part.position,part.end,RED,1.2,true)
						continue
					var point=project(Vector2(lot[6],lot[7]))
					if landmarks and ratio>=2.7 and region.grow(-3).has_point(point):
						ui.draw_circle(point,1.25 if mini else 2.15,MINT,true,-1,true)
					if landmarks and not mini and (ratio>5 or (ratio>1.5 and lot[4]>=2)) and not atlas.venues.has(id):
						places.append([lot[5],rect.get_center(),lot[4]])
	if atlas.has("airport"):
		_airport_overlay(places,mini)
	for section in damaged:
		var points=PackedVector2Array()
		for corner in section:
			points.append(project(Vector2(corner[0],corner[1])))
		var clipped=Geometry2D.intersect_polygons(points,PackedVector2Array([region.position,
			Vector2(region.end.x,region.position.y),region.end,Vector2(region.position.x,region.end.y)]))
		for polygon in clipped:
			ui.draw_colored_polygon(polygon,Color("#993D27AE"))
	# 给底图上的塔徽留出位置。公交层沿用站名，不叠加第二组同名门牌。
	if not mini and ratio>=1.13 and atlas.has("tvTower") and not ruins.has(atlas.tvTower.id):
		var centre=project(atlas.venues[atlas.tvTower.id].bounds.get_center())
		var r=atlas.tvTower.roofRadius*ratio
		taken.append(Rect2(centre-Vector2.ONE*r,Vector2.ONE*r*2.))
	if not mini and map_layer==0:
		_reserve_task(taken)
	match map_layer:
		0: modes.trip(self,taken,mini)
		1: rail_overlay(taken,mini)
		2: bus.draw(self,taken,mini)
	if not mini and ratio>=1.13 and (map_layer in [0,1] or landmarks):
		_venue_overlay(taken)
	if not landmarks:
		_waypoint(mini)
		return
	var screen=atlas.get("screen")
	if screen and not ruins.has(screen.id):
		var at=project(Vector2(screen.x,screen.z))
		if region.grow(-12).has_point(at) and (mini or ratio>=1.2):
			var r=6. if mini else 10.
			ui.draw_rect(Rect2(at-Vector2(r+2,r*.7+2),Vector2(2*r+4,1.4*r+4)),WHITE)
			ui.draw_rect(Rect2(at-Vector2(r,r*.7),Vector2(2*r,1.4*r)),BASE)
			ui.draw_colored_polygon(PackedVector2Array([at+Vector2(-.31,-.43)*r,at+Vector2(.52,0)*r,at+Vector2(-.31,.43)*r]),GOLD)
			if not mini:
				_tag(screen.name,at+Vector2(0,-22),TRIM,16,taken)
	if not ferry_path.is_empty():
		_island_overlay(taken,mini)
	if atlas.has("newBay") and not mini:
		_new_bay_overlay(taken)
	if atlas.has("wanxinli") and not mini:
		_wanxinli_overlay(taken)
	if atlas.has("jinghu") and ratio>=4.8 and not ruins.has(atlas.jinghu.id):
		var squad=atlas.jinghu.teamGate
		var team=project(Vector2(squad[0],squad[1]))
		if region.grow(-7).has_point(team):
			ui.draw_circle(team,5.,TRIM,true,-1,true)
			ui.draw_circle(team,3.1,Color("d4994a"),true,-1,true)
			if not mini:
				_tag("球员入口",team+Vector2(-33,13),TRIM,15,taken)
		var gate=atlas.jinghu.busGate
		var east=project(Vector2(gate[0],gate[1]))
		if region.grow(-7).has_point(east):
			ui.draw_circle(east,5.,TRIM,true,-1,true)
			ui.draw_circle(east,3.1,MINT,true,-1,true)
			if not mini:
				_tag("公交东门",east+Vector2(-42,0),TRIM,15,taken)
	if atlas.has("marina") and not mini:
		_marina_overlay(taken)
	for light in atlas.get("lights",[]):
		var mark=project(Vector2(light[0],light[1]))
		if not region.grow(-10).has_point(mark):
			continue
		var r=3.5 if mini else 6.
		ui.draw_circle(mark,r+1.5,WHITE,true,-1,true)
		ui.draw_circle(mark,r,BASE,true,-1,true)
		ui.draw_colored_polygon(PackedVector2Array([mark+Vector2.UP*r,mark+Vector2.RIGHT*r,
			mark+Vector2.DOWN*r,mark+Vector2.LEFT*r]),Color.from_string(light[3],GOLD))
		if not mini and ratio>=.85:
			_tag(light[2],mark+Vector2(0,-21),TRIM,16,taken)
	if not mini:
		if ratio<1.5:
			for label in atlas.mapLabels:
				_tag(label[2],project(Vector2(label[0],label[1])),ui.SEA,24,taken)
		_heat_markers(taken)
		if ratio>=1.35:
			for pier in atlas.get("piers",[]):
				var mooring=project(Vector2(pier[0]+pier[2]*.5,pier[1]+pier[3]*.5))
				_tag(pier[4],mooring+Vector2(0,19),TRIM,15,taken)
		if ratio<1.5:
			_tag("T I D E   B A Y",project(Vector2(atlas.bayLabel[0],atlas.bayLabel[1])),BASE,16,taken)
		elif ratio<5:
			for zone in atlas.districts:
				if zone[0]!=null and zone[1]!=null:
					if zone[3]!="sanctuary":
						_tag(zone[2],project(Vector2(zone[0],zone[1])),ui.SEA,23,taken)
		if ratio>3.5:
			for court in atlas.get("marketGates",[]):
				if court[2]*court[3]<140:
					continue
				var p=project(Vector2(court[0]+court[2]*.5,court[1]+court[3]*.5))
				if region.has_point(p):
					_tag(court[6],p,TRIM,15,taken)
		for landmark in places:
			_tag(landmark[0],landmark[1],TRIM if landmark[2]>1 else ui.QUIET,17,taken)
		if ratio>=5.:
			if ui.data.city.waypoint:
				var pin=project(_map_pin(ui.data.city.waypoint,false)).clamp(region.position+Vector2(19,53),region.end-Vector2(19,19))
				taken.append(Rect2(pin-Vector2(19,53),Vector2(38,72)))
			_street_labels(taken)
	_waypoint(mini)

func _venue_overlay(taken: Array) -> void:
	var size=20 if ratio>=5. else 18
	# 优先在屋檐外排字，避开玩家、导航针和交通标识。
	var occupied=taken.duplicate()
	occupied.append(Rect2(project(player)-Vector2(21,21),Vector2(42,42)))
	occupied.append(Rect2(region.end.x-90,region.position.y+12,76,233))
	if ui.data.city.waypoint:
		var pin=project(_map_pin(ui.data.city.waypoint,false))
		occupied.append(Rect2(pin-Vector2(19,53),Vector2(38,72)))
	for venue in atlas.venues.values():
		var bounds: Rect2=venue.bounds
		var centre=project(bounds.get_center())
		var dy=bounds.size.y*ratio*.5+21.
		if ruins.has(venue.id) or not region.grow(dy).has_point(centre):
			continue
		# 蓝线从球场东北角经过，在街区尺度上将整块门牌收在边线以西。
		if map_layer==1 and venue.symbol=="football":
			var corner=project(Vector2(atlas.jinghu.pitch[1][0],atlas.jinghu.pitch[1][1]))
			centre.x=minf(centre.x,corner.x-ui.tw(venue.name,size,1)*.5-27.)
		var above=dy+(ratio if venue.symbol=="music" else 0.)
		var below=dy+(9.*ratio if venue.symbol=="music" else 0.)
		var offsets=[-above,below] if venue.symbol=="tower" else [-above,below,0.]
		for offset in offsets:
			var count=occupied.size()
			_tag(venue.name,centre+Vector2(0,offset),TRIM,size,occupied,WHITE,venue.symbol)
			if occupied.size()>count:
				taken.append(occupied[-1])
				venue_hits.append([occupied[-1],venue])
				break

func _new_bay_overlay(taken: Array) -> void:
	var hub=atlas.newBay
	var north=project(bay_frame*Layer.BayPlan.NORTH)
	var south=project(bay_frame*Layer.BayPlan.SOUTH)
	if ratio<1.13 or not region.grow(ratio*60).has_point(south):
		return
	if not ruins.has(hub.id):
		var title=project(bay_frame*Layer.BayPlan.MALL_LABEL)
		_tag(hub.name,title,Color.WHITE,24 if ratio>=5. else 18,taken,TRIM)
		if ratio>=4.8:
			for gate in [[north,"北门"],[south,"南门"]]:
				var p: Vector2=gate[0]
				if not region.grow(-7).has_point(p):
					continue
				ui.draw_circle(p,6.,TRIM,true,-1,true)
				ui.draw_circle(p,3.6,GOLD,true,-1,true)
				_tag(gate[1],p+Vector2(-29,0),TRIM,15,taken)
	var end=hub.parking[-1]
	var park=project(Vector2(end[0],end[1]))
	if ratio>=2.7 and region.grow(-14).has_point(park):
		ui.draw_circle(park,12.,WHITE,true,-1,true)
		ui.draw_circle(park,10.,FERRY,true,-1,true)
		ui.center("P",Rect2(park-Vector2(10,10),Vector2(20,20)),16,WHITE,2)
		taken.append(Rect2(park-Vector2(12,12),Vector2(24,24)))
		if ratio>=4.:
			for offset in [Vector2(54,0),Vector2(0,28)]:
				var count=taken.size()
				_tag("B1 车库",park+offset,FERRY,15,taken)
				if taken.size()>count:
					break

func _wanxinli_overlay(taken: Array) -> void:
	var hub=atlas.wanxinli
	if ratio<1.13 or ruins.has(hub.id):
		return
	var lot=Layer.wanxinli_lot(hub)
	var centre=project(lot.get_center())
	if not region.grow(12.*ratio).has_point(centre):
		return
	var gate=project(Vector2(hub.north[0],hub.north[1]))
	if ratio>=STATION_DETAIL and region.grow(-7).has_point(gate):
		ui.draw_circle(gate,5.5,TRIM,true,-1,true)
		ui.draw_circle(gate,3.2,GOLD,true,-1,true)
		taken.append(Rect2(gate-Vector2(6,6),Vector2(12,12)))
	# At neighbourhood scale keep the title on the west side of the road.
	# Give the player and the two independent entrance markers priority.
	var size=20 if ratio>=5. else 16
	var half=ui.tw(hub.name,size,1)*.5+6.
	for offset in [maxf(0.,half-lot.size.x*ratio*.5),half+22.]:
		var count=taken.size()
		_tag(hub.name,centre-Vector2(offset,0),WHITE,size,taken,TRIM)
		if taken.size()>count:
			wanxinli_hit=taken[-1]
			break

func _marina_overlay(taken: Array) -> void:
	var hub=atlas.marina
	var centre=project(Vector2(hub.axis,(hub.seam+hub.south)*.5))
	if not region.grow(ratio*60).has_point(centre):
		return
	if not ruins.has(hub.id):
		if ratio>=1.13:
			_tag(hub.name if ratio<2.2 else hub.name+" · 商场与写字楼",centre,TRIM,18,taken)
		if ratio>=1.7:
			_tag(hub.service if hub.get("open",true) else "站厅关闭",project(Vector2(hub.axis-1.,hub.seam-6)),FERRY,16,taken)
			_tag("1F 候船厅",project(Vector2(hub.axis+19,hub.south-5)),FERRY,16,taken)
		if ratio>=3.4:
			var garden=hub.gardenStops[-1]
			_tag("4F 观车台",project(Vector2(garden[0],garden[1]))+Vector2(15,-2),FERRY,15,taken)
			_tag("环岛路北门",project(Vector2(hub.streetX,hub.north))+Vector2(54,-13),TRIM,15,taken)
			_tag("登船南门",project(Vector2(hub.axis,hub.south))+Vector2(-49,3),TRIM,15,taken)

func _island_overlay(taken: Array,mini: bool) -> void:
	var s=atlas.isles
	var quest=ui.data.city.challenge
	var base=Transform2D(0.,Vector2.ONE*ratio,0.,project(Vector2.ZERO))
	var crop=region.grow(-4)
	var bounds=PackedVector2Array([crop.position,Vector2(crop.end.x,crop.position.y),crop.end,Vector2(crop.position.x,crop.end.y)])
	var w=2.1 if mini else 3.4
	for line in Geometry2D.intersect_polyline_with_polygon(base*ferry_path,bounds):
		if line.size()>1:
			ui.draw_polyline(line,Color(WHITE,.64),w+1.85,true)
			dotted(line,FERRY,w,2.9)
	for port in [s.ports[0]]:
		var at=project(Vector2(port.x,port.z-1.7))
		if not region.grow(-11).has_point(at):
			continue
		var rad=5. if mini else 10.
		ui.draw_circle(at,rad+1.3,WHITE,true,-1,true)
		ui.draw_circle(at,rad,FERRY,true,-1,true)
		if not mini:
			ui.center("F",Rect2(at-Vector2(10,10),Vector2(20,20)),15,WHITE,3)
			taken.append(Rect2(at-Vector2(12,12),Vector2(24,24)))
			if ratio>=1.13:
				_tag("外海客轮",at+Vector2(61,0),FERRY,17,taken)
	if quest.legacy:
		var old=region.intersection(Rect2(project(Vector2.ZERO),Vector2(99,94)*ratio))
		if old.has_area():
			ui.draw_rect(old,Color("#783B3777"))
	if quest.gone:
		var plant_ruins=region.intersection(Rect2(project(Vector2(s.plant.gate[0]-28,79)),Vector2(73,63)*ratio))
		if plant_ruins.has_area():
			ui.draw_rect(plant_ruins,Color("#71372e99"))
	if not mini and ratio>=1.45 and not quest.gone:
		for room_data in s.plant.rooms:
			var pt=project(Vector2(room_data[0],room_data[1]))
			_tag(room_data[2],pt,TRIM,16,taken)
	if mini:
		return
	var work=s.yard
	var crane=project(Vector2((work[0]+work[2])*.5,work[1]))
	if region.has_point(crane):
		_tag("南港二期工地",Vector2(maxf(crane.x,region.position.x+70.),crane.y-23),TRIM,18,taken)
	var plant=project(Vector2(s.plant.gate[0]+10,69))
	_tag("白帆核电站",plant-Vector2(0,19),TRIM,20,taken)
	for area in quest.districts:
		var at=project(Vector2(area[0],area[1]))
		_tag(area[2]+" ×",at,Color("#8D301B"),16,taken)

func _airport_overlay(places: Array,mini: bool) -> void:
	var t=atlas.airport.building
	var at=project(terminal_frame*Vector2(t.w*.5,t.d*.5))
	if ruins.has(t.id):
		var footprint=PackedVector2Array()
		for corner in [Vector2.ZERO,Vector2(t.w,0),Vector2(t.w,t.d),Vector2(0,t.d)]:
			footprint.append(project(terminal_frame*corner))
		var crop=PackedVector2Array([region.position,Vector2(region.end.x,region.position.y),region.end,Vector2(region.position.x,region.end.y)])
		for clipped in Geometry2D.intersect_polygons(footprint,crop):
			if clipped.size()>=3:
				ui.draw_colored_polygon(clipped,Color("#553C39"))
	elif map_layer==3 and details or map_layer==1:
		var entry=project(Vector2(t.entrance[0],t.entrance[1]))
		if ratio>=2.7 and region.grow(-3).has_point(entry):
			ui.draw_circle(entry,1.25 if mini else 2.15,MINT,true,-1,true)
		var gate=project(terminal_frame*Vector2(t.w,t.stationV))
		if not station_door and ratio>=1.5 and region.grow(-6).has_point(gate):
			ui.draw_circle(gate,5.5,Color("#B73726"),true,-1,true)
			ui.draw_line(gate-Vector2(3.55,0),gate+Vector2(3.55,0),WHITE,1.8,true)
		if not mini and ratio>1.5:
			places.append([t.name,at,2])
			if ratio>3.5:
				places.append(["T1 主入口",project(terminal_frame*Vector2(9,t.entranceV)),2])
			if ratio>6.:
				places.append(["行李通道",project(terminal_frame*Vector2(t.cargo[0][0],t.d-3)),2])
				for f in t.facilities:
					places.append([f.name,project(terminal_frame*Vector2(f.u,f.v)),2])
			if ratio>3.3:
				places.append(["2F 出发厅" if station_door else "站台口关闭",project(terminal_frame*Vector2(t.w-14,t.stationV+5)),2])
			if ratio>3.5:
				places.append(["塔台",project(terminal_frame*Vector2(113,21)),1])
				places.append(["机务中心",project(terminal_frame*Vector2(134,28)),1])
	if map_layer!=3:
		return
	for aircraft in traffic:
		var pos=project(Vector2(aircraft[0],aircraft[1]))
		var size=clampf(ratio,.42,1.18)
		if not region.grow(-16.*size).has_point(pos):
			continue
		var shape=Transform2D(-float(aircraft[2]),pos).scaled_local(Vector2.ONE*size)*jet_shape
		var wrecked=aircraft.size()>4 and aircraft[4]
		ui.draw_colored_polygon(shape,RED if wrecked else TRIM if aircraft[3]<.1 else BASE)
		shape.append(shape[0])
		ui.draw_polyline(shape,WHITE,1.05,true)

func plan_box(obj) -> Rect2:
	if not obj or obj[0]==null or obj[1]==null:
		return Rect2()
	var r=Rect2(room_origin+Vector2(obj[0],obj[1])*ratio,Vector2(obj[2],obj[3])*ratio)
	return r.intersection(region)

func _room_outline(hull: Array,shade: Color) -> void:
	var path=map_view.get_child(0).line_coords(hull)
	var outline=Transform2D(0.,Vector2.ONE*ratio,0.,room_origin)*path
	ui.draw_colored_polygon(outline,shade)
	outline.append(outline[0])
	ui.draw_polyline(outline,TRIM,1.7,true)

func _marina_link(label: String,pixel: Vector2,dest: Vector2,taken: Array,color: Color=FERRY) -> void:
	var n=taken.size()
	_tag(label,pixel,color,16,taken)
	if taken.size()>n:
		room_links.append([taken.back(),dest,label])

func _marina_furniture(mini: bool) -> void:
	# The station and garden use continuous coordinates. Only their physical
	# furniture goes here. A single metre-grid tile would hide the cafe chairs.
	var timber=Color("#A78058")
	var leaf=Color("#40795E")
	var table=Color("#C7814D")
	for item in room.marina.northFurniture:
		var p=project(Vector2(item.x,item.z))
		var size=Vector2(maxf(.8,item.w*ratio),maxf(.8,item.d*ratio))
		var r=Rect2(p-size*.5,size)
		var radius=maxf(1.3,minf(size.x,size.y)*.5)
		if mini and item.tag in ["glass","chair","sign","displayCase"]:
			continue
		match item.tag:
			"planter","tree":
				ui.draw_circle(p,radius,timber,true,-1,true)
				ui.draw_circle(p,radius*.83,leaf,true,-1,true)
				if not mini and radius>=4:
					ui.draw_circle(p+Vector2(-.19,-.19)*radius,radius*.53,Color("#83AD67"),true,-1,true)
					ui.draw_circle(p+Vector2(.27,.21)*radius,radius*.23,Color("#AED092"),true,-1,true)
			"bench":
				var along=Vector2.RIGHT if size.x>size.y else Vector2.DOWN
				var length=maxf(size.x,size.y)
				ui.draw_rect(r,timber)
				if not mini:
					for n in [-1,0,1]:
						var center=p+along*(n*length/3.)
						var span=along*length*.135
						ui.draw_line(center-span,center+span,Color("#568E83"),radius*1.4,true)
			"cafeTable":
				ui.draw_circle(p,radius,table,true,-1,true)
				if not mini:
					ui.draw_circle(p,radius*.67,WHITE,true,-1,true)
					ui.draw_circle(p,radius*.29,timber,true,-1,true)
			"chair":
				ui.draw_rect(r,Color("#467970"))
			"console","rail":
				ui.draw_rect(r,Color("#764A9A") if item.code=="A" else Color("#B24532"))
				ui.draw_line(r.position+Vector2.DOWN,r.position+Vector2(size.x,1),WHITE,1.,true)
			"glass":
				ui.draw_rect(r,Color("#62958D"))
			"boutique","shelf":
				ui.draw_rect(r,timber)
				if not mini:
					var step=size.x/4. if size.x>size.y else size.y/4.
					for n in range(1,4):
						var off=Vector2(step*n,0) if size.x>size.y else Vector2(0,step*n)
						var across=Vector2(0,size.y) if size.x>size.y else Vector2(size.x,0)
						ui.draw_line(r.position+off,r.position+off+across,WHITE,.9,true)
			"cafeKiosk","shop","service","press","gifts","cafe":
				var food=item.tag in ["cafe","press"]
				ui.draw_rect(r,table if food else FERRY)
				if not mini and minf(size.x,size.y)>3.4:
					ui.draw_rect(r.grow(-1.35),Color("#F0C991") if food else Color("#64A496"),false,1.)
			"displayCase","sign":
				ui.draw_rect(r,Color("#B69261"))

func _marina_furniture_labels(taken: Array) -> void:
	for item in room.marina.northFurniture:
		if not item.has("dest") or item.tag=="bench":
			continue
		var p=project(Vector2(item.x,item.z))
		var dest=Vector2(item.dest[0],item.dest[1])
		var color=TRIM
		var offset=Vector2.ZERO
		var margin=ui.tw(item.label,16,1)*.5+9.
		match item.tag:
			"console","rail":
				color=Color("#66398B") if item.code=="A" else Color("#9F3425")
				offset=Vector2(margin+maxf(24.,item.w*ratio*.5+11.),-7.) if item.tag=="console" else Vector2(margin+15.,item.row*maxf(9.,26.-ratio))
			"boutique":
				offset=Vector2.DOWN*maxf(14.,1.33*ratio)
			"gifts":
				offset=Vector2(-15.,maxf(17.,1.85*ratio))
			"cafeKiosk":
				offset=Vector2(-margin-item.w*ratio*.5,-1.85*ratio if item.z>atlas.marina.seam-9. else 0.)
			"service","cafe":
				offset=Vector2((-1. if item.tag=="service" else 1.)*(margin+item.w*ratio*.5),3.9*ratio)
			"press":
				offset=Vector2(margin+item.w*ratio*.5,-2.4*ratio)
			_:
				offset=Vector2(margin+item.w*ratio*.5,0)
		var count=taken.size()
		_marina_link(item.label,p+offset,dest,taken,color)
		if taken.size()>count and item.tag in ["console","rail","service","cafe","press"]:
			var dir=Vector2.RIGHT if offset.x>0 else Vector2.LEFT
			ui.draw_line(p+dir*(item.w*ratio*.5),p+offset-dir*margin,color,1.25,true)

func _marina_hall(taken: Array,mini: bool) -> void:
	var hub=atlas.marina
	var to_screen=Transform2D(0.,Vector2.ONE*ratio,0.,project(Vector2.ZERO))
	var wing=to_screen*map_view.get_child(0).line_coords(hub.wing)
	ui.draw_colored_polygon(wing,Color("#EDECD2"))
	# The south side is a shared wall with a six-metre opening.
	wing.append(wing[0])
	ui.draw_polyline(wing,TRIM,1.7,true)
	var join=project(Vector2(hub.axis,hub.seam))
	var lift=Vector2(hub.liftFront[0],hub.liftFront[1])
	ui.draw_line(project(lift),join,WHITE,ratio*5.92,true)
	ui.draw_line(join+Vector2.LEFT*ratio*3.,join+Vector2.RIGHT*ratio*3.,WHITE,3.,true)
	_marina_furniture(mini)
	for footprint in [hub.stairs,hub.lift]:
		var edge=to_screen*map_view.get_child(0).line_coords(footprint)
		ui.draw_colored_polygon(edge,GOLD)
		edge.append(edge[0])
		ui.draw_polyline(edge,TRIM,1.5,true)
	var points=PackedVector2Array([project(lift),project(Vector2(hub.axis,hub.seam+(.5 if room.level==0 else 1.)))])
	points.append(project(Vector2(hub.axis,hub.south-.5 if room.level==0 else hub.seam+15)))
	ui.draw_polyline(points,GOLD,clampf(ratio*.31,1.,4.),true)
	if room.level==0:
		var gate=Vector2(hub.streetX,hub.north)
		var span=Vector2.RIGHT*ratio*2.65
		ui.draw_line(project(gate)-span+Vector2.DOWN,project(gate)+span+Vector2.DOWN,FERRY,3.,true)
		ui.draw_line(project(gate),project(Vector2(hub.axis,619.5)),GOLD,clampf(ratio*.28,1.,4.),true)
		if not mini:
			_marina_link("环岛路北门",project(gate)+Vector2(20,19),gate+Vector2.DOWN*.9,taken)
	if not mini:
		_marina_link("站厅电梯",project(Vector2(hub.shaft.x,hub.shaft.z))+Vector2(-44,9),lift,taken,TRIM)
		var heading=Vector2(hub.axis-3.9,621.13) if room.level==0 else Vector2(hub.axis+3.45,617.65)
		_marina_link(hub.names,project(heading),lift,taken)
		_marina_link("北翼站厅",project(Vector2(hub.axis,632.65)),Vector2(hub.axis,632.65),taken,TRIM)
		_marina_furniture_labels(taken)

func _marina_garden(taken: Array,mini: bool) -> void:
	var hub=atlas.marina
	var to_screen=Transform2D(0.,Vector2.ONE*ratio,0.,project(Vector2.ZERO))
	var layer=map_view.get_child(0)
	var glass=to_screen*layer.line_coords(hub.garden)
	ui.draw_colored_polygon(glass,Color("#C3E2CA"))
	for i in range(1,6):
		ui.draw_line(glass[0].lerp(glass[-1],i/6.),glass[3].lerp(glass[4],i/6.),Color("#A2C6B7"),1.,true)
	glass.append(glass[0])
	ui.draw_polyline(glass,TRIM,1.65,true)
	var left=project(Vector2(hub.gardenGate[0],hub.seam))
	var right=project(Vector2(hub.gardenGate[1],hub.seam))
	ui.draw_line(left,right,MINT,3.5,true)
	for at in [left,right]:
		ui.draw_circle(at,1.8 if mini else 3.2,FERRY,true,-1,true)
	_marina_furniture(mini)
	for item in room.marina.terrace:
		var at=project(Vector2(item[0],item[1]))
		var radius=ratio*minf(item[3],item[4])*.48
		match item[2]:
			"tree","cafe":
				var canopy=Color("#487E64") if item[2]=="tree" else Color("#C97749")
				ui.draw_circle(at,radius,canopy,true,-1,true)
				if not mini:
					ui.draw_circle(at,radius*.33,Color("#AFCA8A") if item[2]=="tree" else WHITE,true,-1,true)
			"border","curve","bar","seat":
				var size=Vector2(item[3],item[4])*ratio*.92
				var tint=Color("#6F9F76") if item[2] in ["border","curve"] else Color("#AB8157")
				ui.draw_rect(Rect2(at-size*.5,size),tint)
			"scope","light":
				if not mini:
					ui.draw_circle(at,radius*.68,FERRY if item[2]=="scope" else GOLD,true,-1,true)
	# Without a pin the gold guide starts at the office lift. A tap replaces
	# it with a route from the player's actual cell to the selected stop.
	var pin=ui.data.city.waypoint
	var active=pin and pin.building==room.id and pin.level==room.level and pin.get("path")
	var route: PackedVector2Array
	if active:
		route=to_screen*layer.line_coords(pin.path)
	else:
		var lift=room.lift
		var front=Vector2(room.x+lift[0]+lift[2]*.5,room.z+lift[1]+lift[3]+.5)
		route=PackedVector2Array([project(front),project(Vector2(front.x,hub.gardenGuide[0][1]))])
		route.append_array(to_screen*layer.line_coords(hub.gardenGuide))
		route.append_array(to_screen*layer.line_coords(hub.gardenStops))
	if route.size()>1:
		var width=clampf(ratio*.34,1.25,4.25)
		ui.draw_polyline(route,WHITE,width+1.8,true)
		ui.draw_polyline(route,FERRY if active else Color("#C58232"),width,true)
	for stop in hub.gardenStops:
		var dest=Vector2(stop[0],stop[1])
		var at=project(dest)
		var radius=2. if mini else 5.
		ui.draw_circle(at,radius+1.,WHITE,true,-1,true)
		ui.draw_circle(at,radius,FERRY,true,-1,true)
		if not mini:
			var title="列车花园温室" if stop[2]=="列车花园" else stop[2]
			var margin=ui.tw(title,16,1)*.5+10.
			var west=glass[0].lerp(glass[-2],inverse_lerp(glass[0].y,glass[-2].y,at.y))
			var count=taken.size()
			_marina_link(title,west+Vector2.LEFT*margin,dest,taken)
			if taken.size()>count:
				ui.draw_line(west,at+Vector2.LEFT*(radius+1),FERRY,1.1,true)
	if not mini:
		_marina_furniture_labels(taken)

func _marina_gates(taken: Array,mini: bool) -> void:
	if room.marina.wing:
		_marina_hall(taken,mini)
	elif room.marina.garden:
		_marina_garden(taken,mini)
	for gate in room.marina.gates:
		var face=_gate_inward(gate)
		var p=room_origin+Vector2(gate.x,gate.z)*ratio
		var span=face.orthogonal()*(gate.width*.5*ratio)
		var w=clampf(ratio*.48,1.4,6.)
		ui.draw_line(p-span+face*w*.5,p+span+face*w*.5,FERRY,w,true)
		if not mini and gate.role!="terrace":
			_marina_link(_gate_label(gate),p+face*20.,world(p)+face*.5,taken)
	for spot in room.marina.services:
		var at=project(Vector2(spot.x,spot.z))
		var dest=Vector2(spot.x,spot.z+spot.front)
		var seat=spot.kind=="wait"
		var tint=Color("#739B8A") if seat else FERRY
		var width=ratio*spot.w
		ui.draw_rect(Rect2(at-Vector2(width,ratio)*.42,Vector2(width,ratio)*.84),tint)
		if mini or seat:
			continue
		var offset=Vector2(0,-18)
		if room.level==2:
			var row=roundi(spot.x-room.x-42.5)
			offset=Vector2(85-row*ratio,2+row*28)
			ui.draw_line(at,at+offset+Vector2.LEFT*43,FERRY,1.3,true)
		elif spot.kind=="ticket":
			offset.x=-14
		elif spot.kind=="check":
			offset.x=14
		_marina_link(spot.label,at+offset,dest,taken)

func _stair_footprint(path: PackedVector2Array) -> void:
	ui.draw_colored_polygon(path,GOLD)
	path.append(path[0])
	ui.draw_polyline(path,TRIM,1.2,true)
	if path.size()==5:
		for i in range(1,5):
			ui.draw_line(path[0].lerp(path[1],i*.2),path[3].lerp(path[2],i*.2),TRIM,.85,true)

# The bridge sends a new room only when the floor plan changes. Keep runs
# in floor coordinates so the HUD and the full plan can share them.
func _index_room_grid() -> void:
	room_spans.clear()
	if not room:
		return
	var apron_start=atlas.airport.building.d if room.get("airport",false) else room.grid.size()
	const COLORS={".":WHITE," ":Color("#D9E2D6"),"#":TRIM,"~":Layer.SEA}
	for j in room.grid.size():
		var line: String=room.grid[j]
		var i=0
		while i<line.length():
			var start=i
			var id=line[i]
			i+=1
			while i<line.length() and line[i]==id:
				i+=1
			if id=="_" or (id=="." and j<apron_start):
				continue
			var tint=COLORS.get(id,Color("#D9C9A2"))
			room_spans.append([Vector2(start,j),Vector2(i-start,1),tint])

func _room(rect: Rect2,mini: bool) -> void:
	if not mini:
		room_links.clear()
	var hub=room.get("marina")
	var extra=room.z-atlas.marina.north if hub and hub.wing else 0.
	if hub and hub.garden:
		extra=room.z-atlas.marina.gardenNorth
	var bounds=Vector2(room.w,room.h+extra)
	var factor=minf((rect.size.x-12)/bounds.x,(rect.size.y-12)/bounds.y)
	var origin=Vector2(room.x,room.z-extra)
	plane_rect(Rect2(rect.get_center()-bounds*factor*.5,bounds*factor),origin+bounds*.5,factor)
	room_origin=project(Vector2(room.x,room.z))
	water_grid(rect,Color("#B6C8AE"),mini)
	if hub:
		_room_outline(hub.hull,MINT if room.level==3 else WHITE)
		if not hub.office.is_empty():
			_room_outline(hub.office,WHITE)
	else:
		ui.draw_rect(region,WHITE)
	var apron=room.get("airport",false) and room.h>atlas.airport.building.d
	if apron:
		# Present the cabin and boarding paths in plan coordinates. Solid apron
		# is the background, with the walkable aisle cut through the aircraft.
		var t=atlas.airport.building
		ui.draw_rect(plan_box([0,t.d,t.w,room.h-t.d]),Color("#CDC5A1"))
		for gate in t.gates:
			if gate[1] in t.get("empty_stands",[]):
				continue
			var at=room_origin+Vector2(gate[1],69)*ratio
			ui.draw_colored_polygon(Transform2D(0.,at).scaled_local(Vector2.ONE*ratio)*jet_shape,Color("#9CA695"))
	for span in room_spans:
		ui.draw_rect(Rect2(room_origin+span[0]*ratio,span[1]*ratio+Vector2.ONE*.24),span[2])
	var concourse=room.get("concourse")
	if concourse:
		for pad in concourse.pads:
			ui.draw_rect(plan_box(pad),Color("#C7E1D7") if concourse.green else Color("#EFD3BF"))
		for seam in concourse.seams:
			ui.draw_rect(plan_box(seam),Color("#187555") if concourse.green else RED)
	for flight in room.get("galleryFlights",[]):
		var path=map_view.get_child(0).line_coords(flight.path)
		_stair_footprint(Transform2D(0.,Vector2.ONE*ratio,0.,project(Vector2.ZERO))*path)
	for section in room.get("damage",[]):
		var scar=plan_box(section)
		if scar.has_area():
			ui.draw_rect(scar,Color("#512F2B") if section[4] else Color("#DE9F74"))
			ui.draw_line(scar.position,scar.end,RED,1.3,true)
	for o in room.fixtures:
		var r=plan_box(o)
		if r.has_area():
			ui.draw_rect(r,Color("#D9C9A2"))
	if room.get("airport",false):
		var route=[Vector2(12.5,40.06),Vector2(44.5,40.06),Vector2(39.24,40.06),Vector2(39.24,36)] if room.level else [Vector2(37.76,36),Vector2(37.76,37.14),Vector2(41.1,37.14),Vector2(41.1,20.5),Vector2(0,20.5)]
		for i in range(1,route.size()):
			var a=room_origin+route[i-1]*ratio
			var b=room_origin+route[i]*ratio
			var segment=Rect2(a.min(b),(b-a).abs()).grow(1.35).intersection(region)
			if segment.has_area():
				ui.draw_rect(segment,GOLD)
		var airport_data=atlas.airport.building
		if not apron:
			var belt_x=airport_data.cargo[0][0]
			ui.draw_rect(plan_box([belt_x-.14,airport_data.feeds[0],.28,airport_data.d-airport_data.feeds[0]]),MINT)
			for z in airport_data.feeds:
				ui.draw_rect(plan_box([belt_x-1,z-.43,2,.86]),MINT)
			ui.draw_rect(plan_box([belt_x-1.1,airport_data.d-1,2.2,1]),MINT)
		else:
			for gate in airport_data.gates:
				if gate[1] in airport_data.get("empty_stands",[]) or gate[1] in airport_data.get("missing_bridges",[]):
					continue
				var ramp=airport_data.ramp
				var rx=gate[0]-ramp.offset
				ui.draw_rect(plan_box([rx-.18,ramp.toe,.36,60.68-ramp.toe]),MINT)
				ui.draw_rect(plan_box([rx,60.32,ramp.offset,.36]),MINT)
		var curb=plan_box([0,19,1,3])
		ui.draw_rect(curb,MINT)
		if apron:
			var t=atlas.airport.building
			var path=plan_box([t.w-17,t.stationV-1.5,17,3])
			ui.draw_rect(path,Color("#E1D5E4"))
			ui.draw_rect(plan_box([t.w-1.,t.stationV-1.5,1,3]),Color("#72439A") if station_door else RED)
		if not mini:
			for service in room.amenities:
				var dot=room_origin+Vector2(service[0],service[1])*ratio
				ui.draw_circle(dot,2.3,GOLD if service[2] in ["board","checkin","bag","claim"] else MINT,true,-1,true)
	for door in room.doors:
		var r=plan_box(door)
		if r.has_area():
			ui.draw_rect(r,Color("#ECCC76"))
	if room.atrium:
		var r=plan_box(room.atrium)
		if r.has_area():
			ui.draw_rect(r,MINT)
			ui.draw_rect(r,TRIM,false,2.)
			if not mini:
				ui.center("中庭" if room.level>0 else "水景",r,18,TRIM)
	var taken=[]
	if hub:
		if not mini:
			taken.append(Rect2(project(floor_player)-Vector2(20,20),Vector2(40,40)))
			if room.atrium:
				taken.append(plan_box(room.atrium).grow(-3.))
		_marina_gates(taken,mini)
	var side_name="公交东门" if room.id==atlas.get("jinghu",{}).get("id") else "侧门"
	for mark in [[room.lift,"电梯",GOLD],[room.stairs,"楼梯",GOLD],[null if hub else room.exit,"出口",MINT],[room.get("arrivalStairs"),"到达楼梯",GOLD],[null if hub else room.get("sideExit"),side_name,MINT]]:
		var r=plan_box(mark[0])
		if r.has_area():
			ui.draw_rect(r,mark[2])
			ui.draw_rect(r,TRIM,false,2)
			if not mini:
				var pt=r.get_center().clamp(region.position+Vector2(24,13),region.end-Vector2(24,13))
				_tag(mark[1],pt,TRIM,18,taken)
	if not mini:
		if room.get("airport",false):
			if apron:
				var t=atlas.airport.building
				_tag("A 线站台 →" if station_door else "站台口关闭",room_origin+Vector2(t.w-8.,t.stationV)*ratio,Color("#523466"),16,taken)
			else:
				_tag("行李通道  ↓  机坪",room_origin+Vector2(atlas.airport.building.cargo[0][0],38)*ratio,TRIM,16,taken)
			_tag("出发车道" if room.level else "到达车道",room_origin+Vector2(4.5,20.5)*ratio,TRIM,16,taken)
		if concourse:
			var label="G02  南北线站厅" if concourse.green else "R02 ↓"
			_tag(label,plan_box(concourse.pads[0]).get_center(),TRIM,16,taken)
		for store in room.stores:
			_tag(store[2],room_origin+(Vector2(store[0],store[1])+Vector2(.5,.5))*ratio,TRIM,16,taken)
		for area in room.areas:
			var center=plan_box(area).get_center()
			if concourse:
				var tag_size=Vector2(ui.tw(area[4],17,1)+18.,27.)
				ui.draw_rect(Rect2(center-tag_size*.5,tag_size),WHITE)
				_tag(area[4],center,TRIM,17,taken)
			else:
				_tag(area[4],center,TRIM,18,taken)
	_waypoint(mini)

# 路网和出口来自实际通行数据。小图跟随角色，大图固定北向。
func _sewer(rect: Rect2, mini: bool, net: Dictionary) -> void:
	var here=Vector2(net.player[0],net.player[1])
	var scale_m=2.35 if mini else minf((rect.size.x-156.)/252.,(rect.size.y-116.)/124.)
	var centre=here if mini else Vector2(76,32)
	var at=func(v): return rect.get_center()+(Vector2(v[0],v[1])-centre)*scale_m
	var points: Array=net.nodes.map(at)
	var metro: Vector2=at.call(net.metro)
	ui.box(rect,Color("#102f33"),4)
	var bounds=rect.grow(-7.)
	var routes: Array=net.links.duplicate()
	routes.append([0,points.size()])
	points.append(at.call([0,11.2]))
	routes.append([3,points.size()])
	points.append(metro)
	for i in routes.size():
		var link=routes[i]
		var a: Vector2=points[link[0]]
		var b: Vector2=points[link[1]]
		if mini:
			var clipped=Geometry2D.intersect_polyline_with_polygon(
				PackedVector2Array([a,b]),PackedVector2Array([bounds.position,Vector2(bounds.end.x,bounds.position.y),bounds.end,Vector2(bounds.position.x,bounds.end.y)]))
			if clipped.is_empty():
				continue
			a=clipped[0][0]
			b=clipped[0][1]
		var tint=GOLD if i==routes.size()-1 else Color("#7ccdc2")
		ui.draw_line(a,b,Color("#255961"),8 if mini else 16,true)
		ui.draw_line(a,b,tint,2 if mini else 4,true)
	for i in points.size():
		var pt: Vector2=points[i]
		if not bounds.has_point(pt):
			continue
		var tint=GOLD if i==net.entry or i==points.size()-1 else MINT
		ui.draw_circle(pt,6 if mini else 13,tint,true,-1,true)
		ui.draw_circle(pt,3 if mini else 8,BASE,true,-1,true)
		if mini:
			continue
		var title=net.nodes[i][2] if i<net.nodes.size() else ("轨道洞口" if i==points.size()-1 else "鼠窝")
		var width=ui.tw(title,19,1)+16.
		var label=Rect2(pt.x-width*.5,pt.y+15.,width,29.)
		if i==0 or i==3 or i==2:
			label.position.y=pt.y-44.
		ui.box(label,BASE,4)
		ui.center(title,label,19,WHITE)
	for marker in net.marks:
		var pin: Vector2=at.call(marker)
		if bounds.has_point(pin):
			ui.draw_rect(Rect2(pin-Vector2(3,3),Vector2(6,6)),GOLD)
	for task in net.tasks:
		var pin: Vector2=at.call(task)
		if bounds.has_point(pin):
			ui.draw_circle(pin,4 if mini else 9,RED,true,-1,true)
	_marker(at.call(net.player),aim,8 if mini else 12)
	if mini:
		ui.center("北 ↑",Rect2(rect.position,Vector2(47,25)),14,WHITE)
	else:
		ui.center("北 ↑     黄色方块  出口     红点  水阀与补给     黄线  排水洞通轨道",Rect2(rect.position+Vector2(20,12),Vector2(610,32)),18,WHITE)

# These interiors share street coordinates. Keep their HUD projection separate
# from the building selected for full-map navigation.
const MINI_COLORS={
	"floor":WHITE,"wall":TRIM,"fixture":Color("#CEB892"),"track":Color("#637570"),
	"exit":MINT,"stairs":GOLD,"lift":Color("#49AC9B")
}

func _mini_floor(rect: Rect2) -> void:
	water_grid(rect,Color("#B6C8AE"),true)
	var area=Rect2(rect.position+Vector2(13,32),rect.size-Vector2(26,45))
	var bounds: Rect2=mini_plan.bounds.expand(floor_player)
	var scale=minf(area.size.x/bounds.size.x,area.size.y/bounds.size.y)
	plane_rect(area.grow(10),bounds.get_center(),scale)
	var view=Transform2D(0.,Vector2.ONE*scale,0.,project(Vector2.ZERO))
	for shape in mini_plan.shapes:
		var kind=shape[0]
		var path: PackedVector2Array=view*shape[1]
		if kind=="stairs":
			_stair_footprint(path)
			continue
		ui.draw_colored_polygon(path,MINI_COLORS[kind])
		if kind in ["floor","track","lift"]:
			path.append(path[0])
			ui.draw_polyline(path,TRIM,1.2,true)
	var title: String=mini_plan.label
	var tag=Rect2(rect.position+Vector2(6,6),Vector2(clampf(ui.tw(title,12,1)+16,45,rect.size.x-52),22))
	ui.box(tag,PARCHMENT,5)
	ui.center(title,tag,12,GOLD)
	_waypoint(true,7.)

func local(rect: Rect2) -> void:
	if ui.data.hud.get("sewer"):
		_sewer(rect,true,ui.data.hud.sewer)
	elif room:
		_room(rect,true)
	elif mini_plan:
		_mini_floor(rect)
	else:
		plane_rect(rect,player,rect.size.x/42.)
		_city(true)
	ui.box(rect,Color("#0113211e"),5,Color("#72939d8a"))
	var key: String=ui.pad_map_key()
	var key_width=maxf(27.,ceilf(ui.tw(key,12,3))+12.)
	var pin=Rect2(rect.end.x-key_width-7,rect.position.y+7,key_width,24)
	ui.box(pin,PARCHMENT,5)
	ui.center(key,pin,12,WHITE,3)
	ui.register(rect,["map"])
	if room:
		var label=Rect2(rect.position.x+6,rect.position.y+6,45,22)
		ui.box(label,PARCHMENT,5)
		ui.center(room.displayFloor,label,12,GOLD)

func water_grid(r: Rect2,tint: Color,mini: bool) -> void:
	ui.draw_rect(r,tint)
	if mini:
		return
	var grid_color=Color("#29685C0E")
	for x in range(roundi(r.position.x)+24,roundi(r.end.x),54):
		ui.draw_line(Vector2(x,r.position.y),Vector2(x,r.end.y),grid_color,1.)
	for y in range(roundi(r.position.y)+23,roundi(r.end.y),54):
		ui.draw_line(Vector2(r.position.x,y),Vector2(r.end.x,y),grid_color,1.)

# Keep the transit ink at screen size when the street layer is zoomed.
func dotted(path: PackedVector2Array,col: Color,width: float,spacing: float=1.25) -> void:
	var dash=width*spacing
	var todo=dash
	var lit=true
	var stroke=PackedVector2Array()
	for i in range(1,path.size()):
		var a=path[i-1]
		var b=path[i]
		var remaining=a.distance_to(b)
		var dir=a.direction_to(b)
		while remaining>.001:
			var length=minf(todo,remaining)
			var p=a+dir*length
			if lit:
				# A dash often spans many survey points. Round its two ends only.
				if stroke.is_empty():
					stroke.append(a)
				stroke.append(p)
				if todo-length<.001:
					_draw_dash(stroke,col,width)
					stroke.clear()
			todo-=length
			remaining-=length
			a=p
			if todo<.001:
				lit=not lit
				todo=dash if lit else width*(spacing+.125)
	if not stroke.is_empty():
		_draw_dash(stroke,col,width)

func _draw_dash(stroke: PackedVector2Array,col: Color,width: float) -> void:
	ui.draw_polyline(stroke,col,width,true)
	ui.draw_circle(stroke[0],width*.5,col,true,-1,true)
	ui.draw_circle(stroke[-1],width*.5,col,true,-1,true)

const STOP_SIDE={
	"海角站":Vector2.LEFT,"西关站":Vector2(-1,1),"海湾中央站":Vector2(1,1),
	"东埠港站":Vector2.UP,"白帆西站":Vector2.UP,"白帆站":Vector2.RIGHT,
	"帆影码头站":Vector2(-1,1),"青岬站":Vector2(1,1),"骑楼站":Vector2.LEFT,
	"榕荫里站":Vector2.LEFT,"南港站":Vector2.LEFT,"鹭湾站":Vector2(-1,-1),
	"望潮街站":Vector2(1,-1)
}

# On the full map nearby circles merge into a single outlined symbol.
# Zooming in preserves the surveyed distance between the entrances to each line.
func interchange(stop: Array,taken: Array,mini: bool,polygon: PackedVector2Array) -> void:
	var main=project(Vector2(stop[0],stop[1]))
	var nodes=[]
	var links=[]
	var radius=6. if mini else 9.6
	var width=5.6 if mini else 10.
	var border=1.8 if mini else 2.6
	for site in stop[6]:
		var pos=project(Vector2(site[0],site[1]))
		if region.grow(-11).has_point(pos):
			nodes.append([pos,site[2]])
			taken.append(Rect2(pos-Vector2(11,11),Vector2(22,22)))
		if pos!=main:
			links.append_array(Geometry2D.intersect_polyline_with_polygon(PackedVector2Array([main,pos]),polygon))
	for inner in [false,true]:
		var tint=WHITE if inner else TRIM
		for path in links:
			if path.size()>1:
				ui.draw_polyline(path,tint,width-border*2 if inner else width,true)
		for node in nodes:
			ui.draw_circle(node[0],radius-border if inner else radius,tint,true,-1,true)
	for node in nodes:
		var ids=node[1]
		for i in ids.size():
			var col=ui.QUIET if ids[i] in ui.data.city.down else lines[ids[i]]
			if ids.size()==1 and not mini and ratio>=STATION_DETAIL and stop[2] in ["帆影码头站","海湾中央站","西关站"]:
				ui.draw_circle(node[0],radius-.7,col,true,-1,true)
				ui.center(line_codes[ids[i]],Rect2(node[0]-Vector2(9,9),Vector2(18,18)),13,WHITE,3)
			elif ids.size()==1:
				ui.draw_circle(node[0],radius*.39,col,true,-1,true)
			else:
				# The red and green services share a single platform location.
				var arc=TAU/ids.size()
				var start=i*arc-PI*.5
				ui.draw_arc(node[0],radius*.195,start,start+arc,12,col,radius*.39,true)

# 只圆整地图笔画，行走数据和两端的落点不变。梯井折返到同一侧的街口时，
# 省去平面投影里多出来的一小段回头线。
func _passage_curve(path: PackedVector2Array) -> PackedVector2Array:
	if path.size()<3:
		return path
	if (path[-1]-path[-2]).dot(path[-2]-path[-3])<0.:
		path.remove_at(path.size()-2)
	var curve=PackedVector2Array([path[0]])
	for i in range(1,path.size()-1):
		var p=path[i]
		var r=minf(4.,.45*minf(p.distance_to(path[i-1]),p.distance_to(path[i+1])))
		var a=p+p.direction_to(path[i-1])*r
		var b=p+p.direction_to(path[i+1])*r
		for j in 7:
			var t=j/6.
			curve.append(a.lerp(p,t).lerp(p.lerp(b,t),t))
	curve.append(path[-1])
	return curve

# 圆角处理后按站房外墙裁线，只保留通往街口的一段，方向始终从外墙到街口。
func _outside_station(curve: PackedVector2Array) -> PackedVector2Array:
	for stop in atlas.stations:
		if Vector2(stop[0],stop[1])!=curve[0]:
			continue
		for site in stop[6]:
			if not Geometry2D.is_point_in_polygon(curve[0],site[3]):
				continue
			for part in Geometry2D.clip_polyline_with_polygon(curve,site[3]):
				if part[0].is_equal_approx(curve[-1]):
					part.reverse()
				if part[-1].is_equal_approx(curve[-1]):
					return part
	return curve

func _passage(path: PackedVector2Array,col: Color,mini: bool) -> void:
	var w=3.2 if mini else 5.4
	ui.draw_polyline(path,Color(TRIM,.39),w+4.8,true)
	ui.draw_polyline(path,WHITE,w+3.5,true)
	ui.draw_polyline(path,col,w,true)
	if mini:
		return
	# 步行点按弧长等距排列，经过折角时不重新起算。
	var step=16.
	for i in range(1,path.size()):
		var length=path[i-1].distance_to(path[i])
		while step<length:
			ui.draw_circle(path[i-1].lerp(path[i],step/length),1.08,WHITE,true,-1,true)
			step+=14.
		step-=length

func _passage_marker(pos: Vector2,r: float,col: Color,taken: Array) -> bool:
	if not region.grow(-r-1).has_point(pos):
		return false
	ui.draw_circle(pos,r+1,TRIM,true,-1,true)
	ui.draw_circle(pos,r,WHITE,true,-1,true)
	ui.draw_circle(pos,r-1.8,col.lerp(TRIM,.23),true,-1,true)
	taken.append(Rect2(pos,Vector2.ZERO).grow(r+1))
	return true

func _passage_link_radius() -> float:
	# 刚进入站房细节层时，给蓝线上的车站圆标留出间隙。
	return minf(12.,ratio*3.5)

func _passage_link(gate: Dictionary,taken: Array,mini: bool) -> void:
	var pos=project(gate.path[0])
	var r=7. if mini else _passage_link_radius()
	if not _passage_marker(pos,r,Color(gate.color),taken):
		return
	# 站房端只画门框和向外的箭头，街口端保留楼梯和名称。
	var facing=-1. if gate.x<gate.path[0].x else 1.
	var s=r/12.
	var icon=Transform2D(0.,Vector2(facing,1.)*s,0.,pos)
	var door=PackedVector2Array([Vector2(.5,-3.1),Vector2(.5,-5.6),Vector2(-5.4,-5.6),
		Vector2(-5.4,5.6),Vector2(.5,5.6),Vector2(.5,3.1)])
	var arrow=PackedVector2Array([Vector2(3,-3.4),Vector2(6.5,0),Vector2(3,3.4)])
	ui.draw_polyline(icon*door,WHITE,1.85*s,true)
	ui.draw_line(icon*Vector2(-2.5,0),icon*Vector2(6.5,0),WHITE,2.*s,true)
	ui.draw_polyline(icon*arrow,WHITE,2.*s,true)

func _passage_exit(gate: Dictionary,taken: Array,mini: bool) -> void:
	var entry=Vector2(gate.x,gate.z)
	var pos=project(entry)
	var r=6. if mini else 12.
	if not _passage_marker(pos,r,Color(gate.color),taken) or mini:
		return
	var stairs=PackedVector2Array()
	for i in 3:
		var p=pos+Vector2(i*3.7-5.6,5.1-i*3.5)
		stairs.append(p)
		stairs.append(p+Vector2(3.7,0))
	stairs.append(pos+Vector2(5.5,-5.4))
	ui.draw_polyline(stairs,WHITE,2.1,true)
	var dx=(ui.tw(gate.label,16,1)*.5+21.)*signf(gate.path[0].x-entry.x)
	for offset in [Vector2(dx,-19),Vector2.UP*30.,Vector2(-dx,-19),Vector2.DOWN*30.]:
		var before=taken.size()
		_tag(gate.label,pos+offset,TRIM,16,taken)
		if taken.size()>before:
			station_exit_hits.append([taken[-1],entry,gate.name])
			break

func rail_overlay(taken: Array,mini: bool) -> void:
	var w=3.4 if mini else 8.*MAP_UNIT
	var cut=region.grow(-w)
	var polygon=PackedVector2Array([cut.position,Vector2(cut.end.x,cut.position.y),cut.end,Vector2(cut.position.x,cut.end.y)])
	var origin=project(Vector2.ZERO)
	var xform=Transform2D(0.,Vector2.ONE*ratio,0.,origin)
	if not mini:
		taken.append(Rect2(region.position.x+15,region.end.y-68,712,51))
		taken.append(Rect2(region.end.x-85,region.position.y+26,59,193))
		var here=project(player)
		taken.append(Rect2(here-Vector2(20,20),Vector2(40,40)))
	# At street scale show the full station beneath the tracks. The centre
	# symbol alone can be a carriage away from a player at the front.
	if ratio>=STATION_DETAIL:
		for gate in atlas.get("stationExits",[]):
			var col=Color(gate.color)
			for path in Geometry2D.intersect_polyline_with_polygon(xform*gate.path,polygon):
				if path.size()>1:
					_passage(path,col,mini)
		for stop in atlas.stations:
			# The interchange is already drawn as one integrated TOD footprint.
			if stop[2]=="海湾中央站" and atlas.has("newBay"):
				continue
			for site in stop[6]:
				if not cut.intersects(xform*site[4]):
					continue
				var outline=xform*site[3]
				for shape in Geometry2D.intersect_polygons(outline,polygon):
					if shape.size()<3:
						continue
					ui.draw_colored_polygon(shape,Color("#fff6dad9"))
				outline.append(outline[0])
				for edge in Geometry2D.intersect_polyline_with_polygon(outline,polygon):
					if edge.size()>1:
						ui.draw_polyline(edge,TRIM,1.5,true)
		for gate in atlas.get("stationExits",[]):
			_passage_link(gate,taken,mini)
			_passage_exit(gate,taken,mini)
	for track in tracks:
		var down=track[0] in ui.data.city.down
		var col=ui.QUIET if down else lines[track[0]]
		for segment in Geometry2D.intersect_polyline_with_polygon(xform*track[1],polygon):
			if segment.size()<2:
				continue
			ui.draw_polyline(segment,WHITE,w*13./8.,true)
			if track[2] or down:
				dotted(segment,col,w)
			else:
				ui.draw_polyline(segment,col,w,true)
	for stop in atlas.stations:
		if ratio>=STATION_DETAIL and not (stop[2]=="海湾中央站" and atlas.has("newBay")):
			var entry=project(Vector2(stop[4],stop[5]))
			if region.grow(-7).has_point(entry):
				var box=Rect2(entry-Vector2(5,5),Vector2(10,10))
				ui.draw_rect(box,TRIM)
				ui.draw_rect(box.grow(-2),MINT)
				taken.append(box.grow(2))
		if stop[3].size()>1:
			interchange(stop,taken,mini,polygon)
			continue
		var pos=project(Vector2(stop[0],stop[1]))
		if not region.grow(-11).has_point(pos):
			continue
		var rad=4.6 if mini else 10.*MAP_UNIT
		var stroke=2. if mini else 4.*MAP_UNIT
		ui.draw_circle(pos,rad+stroke*.5,TRIM,true,-1,true)
		ui.draw_circle(pos,rad-stroke*.5,WHITE,true,-1,true)
		taken.append(Rect2(pos-Vector2(10,10),Vector2(20,20)))
	if mini:
		return
	for stop in atlas.stations:
		var pos=project(Vector2(stop[0],stop[1]))
		if not region.grow(-11).has_point(pos):
			for site in stop[6]:
				pos=project(Vector2(site[0],site[1]))
				if region.grow(-11).has_point(pos):
					break
		if not region.grow(-11).has_point(pos):
			continue
		if stop[2]=="海湾中央站" and atlas.has("newBay"):
			var plate=project(bay_frame*Layer.BayPlan.STATION_LABEL)
			var shift=Vector2(maxf(68.,pos.x-plate.x),maxf(24.,pos.y-plate.y))
			for offset in [-shift,Vector2(shift.x+10.*ratio,-shift.y),Vector2(-shift.x,-shift.y-32.)]:
				var count=taken.size()
				_tag(stop[2],pos+offset,TRIM,19,taken)
				if taken.size()>count:
					bay_station_hit=taken[-1]
					break
			continue
		var dx=ui.tw(stop[2],19,1)*.5+18
		for side in [STOP_SIDE.get(stop[2],Vector2.RIGHT),Vector2.RIGHT,Vector2.LEFT,Vector2.DOWN,Vector2.UP]:
			var before=taken.size()
			var delta=Vector2(side.x*dx,side.y*28.)
			_tag(stop[2],pos+delta,TRIM,19,taken)
			if taken.size()>before:
				if atlas.has("wanxinli") and stop[2]==atlas.wanxinli.station:
					west_station_hit=taken[-1]
				break

func map_control(r: Rect2,cmd: Array,symbol: String,title: String="") -> void:
	ui.box(r,GOLD if ui.hovered(r) else WHITE,3,TRIM,2)
	if title:
		ui.icon(symbol,r.position.x+18,r.get_center().y-13,26)
		ui.ink(title,r.position.x+56,r.get_center().y+8,21,TRIM,1,r.size.x-65)
	else:
		ui.icon(symbol,r.get_center().x-15,r.get_center().y-15,30)
	ui.register(r,cmd)

func full() -> void:
	ui.desktop()
	prepare_type()
	var extra=clampf(ui.ui_origin.y/ui.factor,0.,70.)
	var frame=Rect2(51,41-extra,1498,815+extra*2)
	ui.box(Rect2(frame.position+Vector2(6,10),frame.size),Color("#0C231F"),5)
	ui.paper(frame)
	if indoor and ui.data.hud.get("sewer"):
		map_control(Rect2(1000,66-extra,248,57),["map_view"],"map","全城地图")
		ui.ink("潮湾地下管网",90,111-extra,41,TRIM,2,850)
		map_control(Rect2(1264,66-extra,242,56),["map"],"x","关闭  "+ui.pad.label("B") if ui.pad_active() else "关闭  M / Esc")
		_sewer(Rect2(87,145-extra,1422,679+extra*2),false,ui.data.hud.sewer)
		return
	if indoor:
		var title=room.name+" · "+room.displayFloor+" "+room.program
		ui.ink(title,90,111-extra,41,TRIM,2,850)
	else:
		print_at("heading",Vector2(86,63-extra))
		modes.tabs(self,66-extra)
	if ui.data.hud.get("sewer"):
		map_control(Rect2(1000,66-extra,248,57),["map_view"],"map","地下管网")
	elif room:
		map_control(Rect2(1000,66-extra,248,57),["map_view"],"map","全城地图" if indoor else "本层平面图")
	var close_rect=Rect2(1264,66-extra,242,56)
	if ui.pad_active() or ui.hovered(close_rect):
		map_control(close_rect,["map"],"x","关闭  "+ui.pad.label("B") if ui.pad_active() else "关闭  M / Esc")
	else:
		print_at("close",close_rect.grow(3).position)
		ui.register(close_rect,["map"])
	var content=Rect2(87,145-extra,1422,679+extra*2)
	if not indoor and map_layer==2:
		bus.panel(self,Rect2(content.position,Vector2(351,content.size.y)))
		content.position.x+=361
		content.size.x-=361
	if indoor:
		_room(content,false)
	else:
		var total=Vector2(atlas.cols,atlas.rows)+Layer.OFFSET
		var base=minf((content.size.x-140)/total.x,(content.size.y-42)/total.y)
		plane_rect(content,focus,base*zoom)
		_city(false)
	ui.draw_rect(content,TRIM,false,3.)
	ui.register(region,["pan"])
	if indoor:
		return
	for i in 3:
		map_control(Rect2(1424,171-extra+i*68,59,57),[["zoom",1.35],["zoom",.74],["locate"]][i],["add","minus","target"][i])
	modes.legend(self)
