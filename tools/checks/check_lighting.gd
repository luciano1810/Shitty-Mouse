# Exercise the JS lighting path without requiring an NVIDIA device.
extends SceneTree

var runtime
var failed := false
var strips: Array = []
var bars: Array = []
var shadow_count := 0

func _initialize() -> void:
	run.call_deferred()

func frame(commands: Array) -> Array:
	var raw = runtime.tick(.03,JSON.stringify(commands))
	if raw.is_empty():
		push_error(runtime.last_error())
		failed = true
		return []
	var snapshot = JSON.parse_string(raw)
	if not snapshot.has("env") or snapshot.check.indicators.has("error"):
		push_error(str(snapshot.get("check",{}).get("indicators",{})))
		failed = true
		return []
	strips = snapshot.env.get("strips",[])
	bars = snapshot.env.get("bars",[])
	if bars.size()>16 or bars.any(func(b):return b.size()!=8 or b[7]<=0 or b[3]<=0 or b[6]<=0 or not is_equal_approx(b[4]*b[4]+b[5]*b[5],1.)):
		failed = true
		push_error("Invalid line lights")
	var colors: Array = snapshot.env.get("barColors",[])
	if colors.size()!=bars.size() or colors.any(func(c):return c.size()!=3 or c.min()<0 or c.max()>1.0001):
		failed = true
		push_error("Invalid line light tint")
	if not strips.is_empty() and snapshot.env.get("stripTint",[]).size()!=3:
		failed = true
		push_error("Missing terminal light tint")
	var lamps: Array = snapshot.env.lights
	shadow_count = int(snapshot.env.shadowCount)
	if shadow_count>2 or shadow_count>lamps.size() or lamps.slice(0,shadow_count).any(func(l):return l[11]<=0):
		failed = true
		push_error("Invalid spot shadow pool")
	if snapshot.env.underground and (snapshot.env.light!=0 or snapshot.env.skyMix!=0 or snapshot.env.flash!=0):
		failed = true
		push_error("Outdoor light leaked underground")
	for lamp in lamps:
		if lamp.size()!=12 or lamp[6]<=0 or lamp[7]<=0:
			failed = true
			push_error(str(lamp))
	return lamps

func run() -> void:
	for path in ["runtime/main.gd","runtime/effects.gd","runtime/stage.gd","runtime/cascade.gd"]:
		var script: Script = load("res://"+path)
		if not script or not script.can_instantiate():
			quit(1)
			return
	runtime = ClassDB.instantiate(&"TideRuntime")
	root.add_child(runtime)
	if runtime.boot("{}",1360,850,false,true).is_empty():
		push_error(runtime.last_error())
		quit(1)
		return
	frame([["init"],["start"],["inspect","safe"]])
	for place in ["home","stairs"]:
		frame([["inspect","scene",place],["inspect","weather","clear",21.4]])
		if not bars.any(func(b):return is_equal_approx(b[1],2.645) and is_equal_approx(b[6],.52)):
			failed = true
			push_error("Missing visible home ceiling panel at "+place)
	# Clear the stairs inspection camera before entering another building.
	frame([["inspect","scene","home"]])
	for room in [["sail-airport",0],["sail-airport",1],["marina-tod",2],["marina-tod",3],["bld-downtown-001",15]]:
		frame([["inspect","enter",room[0],room[1]]])
		var counts := []
		var limits := [8,12,16,24]
		for quality in 4:
			var lamps = frame([["visual","level",quality]])
			counts.append(lamps.size())
			if lamps.any(func(l):return is_equal_approx(l[11],1.36)):
				failed = true
				push_error("Unexpected player-following light")
			if (lamps.is_empty() and bars.is_empty() and strips.is_empty()) or lamps.size()>limits[quality]:
				failed = true
				push_error("Invalid local light count "+str(counts))
		var airport = room[0]=="sail-airport"
		var layout = strips
		var room_bars = bars
		var rt = frame([["rt_lighting",true]])
		if not strips.is_empty() or not bars.is_empty() or shadow_count>0:
			failed = true
			push_error("Raster illumination leaked into traced mode")
		var restored = frame([["rt_lighting",false],["visual","level",0]])
		# Stationary shared fixtures have identical world positions and ranges.
		var shared := 0
		for lamp in restored:
			if lamp[7]<5.2:
				continue
			for candidate in rt:
				if lamp.slice(0,3)==candidate.slice(0,3) and lamp[7]==candidate[7]:
					shared += 1
					break
		print(room," raster ",counts," traced ",rt.size()," restored ",restored.size()," shared ",shared)
		if airport:
			# The same rows are represented by a line integral or RT samples.
			var beams = rt.filter(func(l): return is_equal_approx(l[11],1.26))
			if layout.size()!=12 or strips.size()!=12 or beams.size()<3 or layout.slice(0,3)!=strips.slice(0,3):
				failed = true
				push_error("Missing terminal strips or RT samples")
		elif room[0]=="marina-tod":
			if room_bars.is_empty() or bars!=room_bars or not rt.any(func(l):return is_equal_approx(l[11],1.24)):
				failed = true
				push_error("Missing mall or office line lights")
		elif (not shared and room_bars.is_empty()) or not strips.is_empty():
			failed = true
			push_error("Unexpected room light layout")
		if restored.size()>limits[0]:
			failed = true
			push_error("Lighting transition failed "+str(room))
		if failed:
			break
	if not failed:
		# Reproduce the check-in view. Both adjacent strips must survive culling.
		frame([["inspect","scene","terminal"],["inspect","lens","mainHall"],["inspect","weather","clear",21.4]])
		for quality in 4:
			var raster = frame([["visual","level",quality]])
			if strips.size()!=12 or strips.slice(4,9)!=[3.,14.,19.,27.,39.] or strips[3]<=0 or strips[9]<67 or raster.any(func(l):return is_equal_approx(l[11],1.26)):
				failed = true
				push_error("Missing or double-lit strips at quality %d" % quality)
		var samples = frame([["rt_lighting",true]])
		var near_beams = samples.filter(func(l):return is_equal_approx(l[11],1.26) and l[9]<l[1])
		var spaced := false
		for a in near_beams:
			for b in near_beams:
				if a[2]==b[2] and is_equal_approx(b[0]-a[0],7.731/3.0):
					spaced = true
		if not spaced:
			failed = true
			push_error("Missing distributed RT emitters")
		frame([["rt_lighting",false]])
		frame([["inspect","scene","runway"]])
		frame([["inspect","airport",134,34],["inspect","weather","clear",21.4]])
		var hangar = bars.filter(func(b):return is_equal_approx(b[7],8.1))
		if hangar.size()!=3 or hangar.any(func(b):return not is_equal_approx(b[6],6.82)):
			failed = true
			push_error("Maintenance hall diffuser geometry mismatch")
		var rays = frame([["rt_lighting",true]])
		if not bars.is_empty() or not rays.any(func(l):return is_equal_approx(l[11],1.24) and l[7]>12):
			failed = true
			push_error("Missing high-bay RT samples")
		frame([["rt_lighting",false]])
		var floods = frame([["inspect","airport",34,59],["inspect","weather","clear",21.4]])
		if shadow_count==0 or not floods.any(func(l):return is_equal_approx(l[11],.93) and l[1]>12 and l[9]<.1 and Vector2(l[0]-l[8],l[2]-l[10]).length()>6):
			failed = true
			push_error("Apron floodlight has incorrect aim")
		var daytime = frame([["inspect","weather","clear",14.]])
		if daytime.any(func(l):return is_equal_approx(l[11],.93)):
			failed = true
			push_error("Floodlight left on in daylight")
		frame([["inspect","rail","marina"]])
		frame([["inspect","rail","green"]])
		frame([["inspect","rail","blue"]])
	runtime.shutdown()
	quit(1 if failed else 0)
