extends "res://gameplay_checks.gd"
# The parent provides the editor-only native runtime, UI and physics fixture.
# All inputs use the public command queue and settings stay in memory.

func inspect(op: String, arg=null, frames: int=1):
	tick([["inspect",op,arg]],frames)

func press_interact(where: String):
	print("[ACTION] ",where,"  ",info.check.live,"  focus=",info.check.get("focus"))
	tick([["interact"]])

func photo(label: String, clean=false):
	if not capture:
		return
	ui.visible=not clean
	ui.queue_redraw()
	for i in 4:
		await RenderingServer.frame_post_draw
	var img=root.get_texture().get_image()
	expect(img.save_png(capture.path_join(label+".png"))==OK,label+" image")
	img.resize(1024,roundi(1024.*img.get_height()/img.get_width()),Image.INTERPOLATE_LANCZOS)
	img.save_png(capture.path_join(label+"-preview.png"))
	ui.visible=true

func check_journal(done: bool):
	ui._key(KEY_J,true)
	tick()
	ui._dispatch(["book_tab",2])
	tick()
	expect(ui.panel=="journal" and ui.journal_tab==2,"J opens task book with challenge controls")
	var rows=info.book.challenges
	expect(rows.size()==20 and rows[6][0]=="plant" and rows[6][1].contains("毁掉整个城市") and rows[7][0]=="shipwreck","seventh regional challenge")
	expect(rows[6][3]==done,"correct regional progress")
	if not done:
		ui._key(KEY_7,true)
		tick()
		var point=info.city.waypoint
		expect(point and point.name.contains("核电站") and point.name.contains("冷却线"),"pin the cooling cable with 7")
	await photo("journal-complete" if done else "journal")
	ui._key(KEY_ESCAPE,true)
	tick()
	if info.mode=="pause":
		tick([["pause",false]])

var film=false
var frames_written={}
var sound: FileAccess
var sound_clip=""

func film_frame(clip: String):
	if not film:
		return
	if sound_clip!=clip:
		if sound:
			sound.close()
		sound_clip=clip
		sound=FileAccess.open(capture.path_join(clip+".mix"),FileAccess.WRITE)
	for command in info.check.get("audio",[]):
		sound.store_line(command)
	sound.store_line("frame")
	# A held frame on a report has no new audio commands.
	info.check["audio"]=[]
	ui.queue_redraw()
	await RenderingServer.frame_post_draw
	var img=root.get_texture().get_image()
	var idx=int(frames_written.get(clip,0))
	var file=capture.path_join("%s-%04d.jpg"%[clip,idx])
	img.resize(1600,1000,Image.INTERPOLATE_BILINEAR)
	if img.save_jpg(file,.94)!=OK:
		expect(false,"record "+file)
		film=false
	frames_written[clip]=idx+1

func mischief():
	# The action commits from the player's animation, not at key-up.
	var before=info.check.drops
	tick([["pad_poop",true],["pad_poop",false]])
	for i in 16:
		if info.check.drops>before:
			break
		tick()
	expect(info.check.drops==before+1,"one successful drop per tap")

func pilot_frame(_label: String=""):
	await film_frame("flight")

func restart():
	if info.mode!="over":
		inspect("quitRound")
	tick([["again",false],["clock",11.5]],5)
	inspect("nextRound")

# Use ordinary held keys both on land and in the local deck frame.
func deck_walk(key:String,axis:String,goal:float,limit:int=180):
	var direction=signf(goal-float(info.check.sea[axis]))
	var used=0
	for i in limit:
		if (goal-float(info.check.sea[axis]))*direction<=.083:
			break
		tick([["key",key,true]] if i==0 else [])
		used+=1
		if halted or info.mode!="play":
			break
	tick([["key",key,false]],4)
	if absf(goal-float(info.check.sea[axis]))>.26:
		print("[DECK] ",key," ",axis," ",goal," after ",used," ",info.check.sea)

func ashore():
	tick([["key","KeyS",true]])
	for i in 80:
		if not info.check.sea.riding:
			break
		tick()
	tick([["key","KeyS",false]],4)
	inspect("disembark",0)

func sea_clip(view: String, count: int):
	if not film:
		return
	ui.visible=false
	for i in count:
		if view:
			inspect("onboardView",view)
		else:
			tick()
		await film_frame("ocean")
	ui.visible=true

func ocean():
	inspect("time",3.)
	inspect("dock",0,4)
	inspect("passengerShip")
	await photo("ocean_pier",true)
	inspect("onboardView","side")
	await photo("ocean_ferry",true)
	for view in ["far","clear","bank","close","rain","sunset","night"]:
		inspect("bayView",view,6)
		inspect("oceanCheck",view)
		await photo("ocean_"+view,true)
		if view=="clear" or view=="close":
			await sea_clip("",96)
	inspect("bayView","clear",4)
	inspect("manual")
	await deck_walk("KeyW","v",0.)
	expect(info.check.sea.riding,"board to check wake")
	inspect("time",39.,2)
	inspect("onboardView","wake",2)
	inspect("oceanCheck","sailing")
	await photo("ocean_wake",true)
	await sea_clip("wake",128)
	inspect("onboardView","waterline",2)
	await photo("ocean_waterline",true)
	await sea_clip("waterline",96)
	inspect("time",102.,2)
	inspect("onboardView","reverse",2)
	inspect("oceanCheck","return")
	await photo("ocean_return",true)
	inspect("manual")
	restart()

func crossing():
	inspect("time",3.)
	inspect("dock",0,4)
	inspect("passengerShip")
	await photo("pier",true)
	inspect("onboardView","side")
	await photo("ferry",true)
	inspect("manual")
	await photo("dock")
	var start_v=info.check.sea.v
	press_interact("E at the pier")
	tick([],21)
	expect(not info.city.ferry.aboard and absf(start_v-info.check.sea.v)<.05,"E cannot queue or board")
	await deck_walk("KeyW","v",4.95)
	expect(info.check.sea.riding and info.check.sea.v>4.6,"stop partway along the boarding plate")
	var held=info.check.sea.v
	tick([],19)
	expect(absf(held-info.check.sea.v)<.03,"neutral input holds a position on the ramp")
	tick([["pause",true]])
	var frozen=info.time
	tick([],2)
	expect(info.time==frozen,"pause freezes departure clock")
	tick([["pause",false]])
	await ashore()
	await deck_walk("KeyW","v",0.)
	expect(info.check.sea.riding and absf(info.check.sea.v)<.23,"walk onto the lower deck")
	press_interact("E inside vessel")
	tick([],12)
	expect(info.check.sea.riding and absf(info.check.sea.v)<.23,"no assisted departure")
	inspect("onboardView","salon")
	await photo("lounge",true)
	inspect("manual")
	await deck_walk("KeyD","u",4.15)
	expect(absf(info.check.sea.u-4.15)<.25,"walk between seated travelers")
	await photo("inside_lounge")
	await deck_walk("KeyA","u",0.)
	await deck_walk("KeyW","v",-2.72)
	await deck_walk("KeyD","u",6.99)
	expect(info.check.sea.upper and info.check.sea.h>3.78,"walk up to the open deck")
	inspect("onboardView","roof")
	await photo("promenade",true)
	inspect("manual")
	await deck_walk("KeyA","u",0.)
	expect(not info.check.sea.upper and info.check.sea.h<1.,"walk back down the incline")
	await deck_walk("KeyS","v",4.94)
	expect(info.check.sea.riding and info.check.sea.v>4.6,"return to ramp")
	for i in 760:
		if info.time>23.: break
		tick()
	expect(info.city.ferry.berth==0 and info.check.sea.riding and info.check.sea.held<-.25 and absf(info.check.sea.v-4.94)<.21,"occupied ramp waits without moving the player")
	await ashore()
	inspect("emptyShip")
	inspect("time",116.)
	inspect("dock",0,3)
	inspect("manual")
	press_interact("no boarding a vessel at sea")
	tick([],196)
	expect(not info.check.sea.riding and info.city.ferry.berth==0,"no automatic queueing or boarding on return")
	# From this point on no clock jumps, camera replacements or player warps.
	inspect("time",138.6)
	inspect("monitor")
	var off=false
	var parked=false
	var land=-1
	var orbit=0.
	var ramps={}
	for i in 1700:
		var events=[]
		if i==13:
			events.append(["key","KeyW",true])
		if not parked and info.check.sea.riding and info.check.sea.v<=.091:
			parked=true
			events.append(["key","KeyW",false])
		var t=info.time-144.
		if t>0. and not off:
			var angle=1.05*smoothstep(1.,6.,t)-1.86*smoothstep(12.,20.,t)-(PI-.81)*smoothstep(26.,35.,t)
			events.append(["inspect","orbit",angle-orbit])
			orbit=angle
		if i==202:
			events.append(["inspect","cruise"])
		if info.time>181.32 and not off:
			expect(info.city.ferry.aboard and int(info.city.ferry.berth)==1,"passenger still aboard after mooring")
			off=true
			events.append(["key","KeyW",true])
		tick(events)
		if info.check.sea.riding and info.check.sea.v>=4.51 and info.check.sea.v<=4.77 and not ramps.has(off):
			ramps[off]=true
			await photo("step_off" if off else "step_on",true)
		if i==336:
			await photo("sailing")
		if i==1231:
			await photo("turning")
		if i==1259:
			await photo("offshore",true)
		if info.check.sea.swarm:
			land+=1
			if land==0:
				tick([["key","KeyW",false],["inspect","landed"],["inspect","census"]])
				await photo("landfall",true)
			if land==88:
				inspect("encircled")
				await photo("encircled",true)
			if land==115:
				inspect("contacts")
				await photo("pounce",true)
		await film_frame("coast")
		if info.mode=="over" or (i==232 and not info.city.ferry.aboard):
			break
	expect(parked and ramps.size()==2,"both inclines traversed with normal input")
	expect(land>=115 and info.mode=="over" and info.result.entry.k=="swarm" and info.result.title.contains("猫群"),"swarm death on foot")
	await photo("claim")
	for i in 27:
		await film_frame("coast")
	restart()

func ferry_accident():
	inspect("time",15.6)
	inspect("dock",0,4)
	inspect("manual")
	await deck_walk("KeyW","v",0.)
	if not info.city.ferry.aboard:
		expect(false,"cross ramp for accident check")
		restart()
		return
	await deck_walk("KeyA","u",-9.3,62)
	tick([["interact"]])
	expect(info.check.sea.u>=-6.85 and info.check.sea.u< -5.85 and not info.city.ferry.wreck,"guard stops early helm entry")
	inspect("orbit",PI*.5)
	tick([],6)
	await photo("guard")
	inspect("orbit",-PI*.5)
	# Let the guard finish one clean-up and return to his post.
	await deck_walk("KeyD","u",9.59)
	tick([["interact"]])
	expect(info.check.sea.guard=="watch","accident impossible at berth")
	for i in 180:
		if info.check.sea.move: break
		tick()
	tick([["interact"]],77)
	expect(info.check.sea.away and not info.city.ferry.wreck,"unattended helm alone is harmless")
	await deck_walk("KeyA","u",-5.51)
	for i in 500:
		if info.check.sea.guard=="watch": break
		tick()
	tick([["key","KeyA",true]],22)
	tick([["key","KeyA",false],["interact"]],4)
	expect(info.check.sea.guard=="watch" and not info.check.sea.away and info.check.sea.u>=-6.85 and info.check.sea.u< -5.85 and not info.city.ferry.wreck,"returning crew guards the wheel again")
	var phase=0
	var drowned=false
	var rose=false
	inspect("startLens")
	inspect("orbit",PI*.5)
	var orbit=PI*.5
	var turn_at=0
	for i in 790:
		var r=info.check.sea
		var events=[]
		if phase==0 and i<32:
			var angle=PI*.5-PI*smoothstep(0.,31.,i)
			events.append(["inspect","orbit",angle-orbit])
			orbit=angle
		elif phase==0:
			events.append(["key","KeyW",true])
			if r.u>9.57:
				events=[["key","KeyW",false],["interact"]]
				phase=1
				turn_at=i
		elif phase==1:
			var angle=-PI*.5+PI*smoothstep(14.,46.,i-turn_at)
			events.append(["inspect","orbit",angle-orbit])
			orbit=angle
			if r.away and i>=turn_at+46:
				await photo("distraction")
				phase=2
		elif phase==2:
			events.append(["key","KeyW",true])
			if r.helm:
				events=[["key","KeyW",false]]
				phase=3
		elif phase==3:
			expect(r.away and not info.city.ferry.wreck,"walking to the wheel does not sink the boat")
			await photo("helm")
			events=[["interact"]]
			phase=4
		tick(events)
		if phase==4:
			if info.check.sea.dead:
				drowned=true
				expect(info.hud.lives==0,"submerged player is dead")
			elif info.check.sea.sunk:
				expect(false,"no early claim")
			if not rose and info.check.sea.h<.29:
				rose=true
				await photo("capsize")
		await film_frame("wreck")
		if info.mode=="over" or phase==0 and i>=215:
			break
	expect(drowned and info.mode=="over" and info.result.entry.k=="shipwreck","lost at sea")
	inspect("wreck")
	await photo("shipwreck")
	for i in 32:
		await film_frame("wreck")
	restart()
	expect(not info.city.ferry.wreck and not info.check.sea.away and not info.check.sea.dead,"crew and ship restored")

func t1_move(key:String,axis:String,goal:float,record:bool):
	var direction=signf(goal-float(info.check.foot[axis]))
	var still=0
	var stride=0.
	for i in 230:
		var previous=float(info.check.foot[axis])
		# Let go roughly one stride before the goal. Tired players coast less.
		if (goal-previous)*direction<=stride*1.15:
			break
		tick([["key",key,true]] if i==0 else [])
		if record: await film_frame("boarding")
		if not info.check.has("foot") or halted or info.mode!="play":
			break
		stride=absf(previous-float(info.check.foot[axis]))
		still=still+1 if stride<.001 else 0
		if still>12: break
	for j in 5:
		tick([["key",key,false]] if j==0 else [])
		if record: await film_frame("boarding")
	var ok=absf(float(info.check.foot[axis])-goal)<.24
	expect(ok, "ordinary T1 movement "+key+" "+axis+" "+str(goal)+" "+str(info.check.foot))
	return ok

func t1_turn(angle:float):
	var prior=0.
	for i in 20:
		var r=angle*smoothstep(0.,20.,i+1)
		inspect("orbit",r-prior)
		await film_frame("boarding")
		prior=r

func traveler_picture(which:String):
	inspect("travelerView",which)
	await photo("passengers_"+which,true)
	inspect("travelerView","")

# Both views cover one queue in the same visit. No staged door changes,
# passenger moves or skips to a later point in the airport simulation.
func traveler_crossings():
	inspect("travelerView","screen")
	await photo("passengers_screen",true)
	var at_reader=false
	var captured={}
	for i in 1120:
		if halted or info.mode!="play" or info.check.queue.rows.size()!=6:
			break
		var last_z=100.
		var crossing=false
		var reading=false
		for row in info.check.queue.rows:
			if row[0]!="02":
				continue
			var z=float(row[3])
			last_z=minf(last_z,z)
			if absf(z-(41.415 if at_reader else 22.5))<.06:
				crossing=true
			if at_reader and int(row[1])==9 and float(row[6])>.35:
				reading=true
		if not at_reader and last_z>24.18:
			at_reader=true
			inspect("travelerView","reader")
			continue
		if at_reader and last_z>44.5:
			break
		var mark="reader_open" if at_reader else "screen_open"
		if crossing and not captured.has(mark):
			captured[mark]=true
			await photo("passengers_"+mark,true)
		if reading and not captured.has("reader"):
			captured["reader"]=true
			await photo("passengers_reader",true)
		ui.visible=false
		await film_frame("passengers")
		tick()
	ui.visible=true
	inspect("travelerView","")
	expect(captured.has("reader") and captured.has("screen_open") and captured.has("reader_open"),"saw travelers walk through both open doors")

func boarding():
	for n in 2:
		inspect("walkSetup",n,7)
		if not info.check.has("foot"):
			expect(false,"initialize T1 walking test")
			return
		var gate="01" if n==0 else "02"
		var x=12.5 if n==0 else 44.5
		var lane=18.5 if n==0 else 34.5
		var record=n==0
		if record:
			await traveler_picture("desk")
			await photo("security")
			expect(info.check.queue.rows.size()==6,"passengers line up at both check-in desks")
			for i in 15:
				tick()
				await film_frame("boarding")
		else:
			await traveler_crossings()
		var through=await t1_move("KeyW","z",26.61,record)
		if through: through=await t1_move("KeyD" if n==0 else "KeyA","x",x,record)
		if through: through=await t1_move("KeyW","z",39.73,record)
		if record and through:
			await photo("at_gate")
		expect(info.check.foot.gate=="" and info.check.foot.cabin=="","no check-in when approaching reader")
		if through: through=await t1_move("KeyW","z",49.52,record)
		expect(info.check.foot.gate==gate and info.check.foot.cabin=="","entered only the connected jet bridge")
		if record and through:
			await photo("bridge")
		if through: through=await t1_move("KeyW","z",60.5,record)
		if record and through: await t1_turn(PI*.5)
		if through: through=await t1_move("KeyW" if record else "KeyA","x",x+6,record)
		if record and through: await t1_turn(-PI*.5)
		if through: through=await t1_move("KeyW","z",65.36,record)
		expect(through and info.check.foot.cabin==gate,"entered aircraft "+gate+" entirely on foot")
		if record and through:
			await photo("aboard")
			for i in 32:
				tick()
				await film_frame("boarding")
		if n==1 and info.check.queue.rows.size()==6:
			# Let both queues run in the same visit, while standing in the cabin.
			for i in 510:
				if info.check.queue.ready: break
				tick([],5)
				if i in [0,100,260,490]:
					print("[QUEUE] ",info.check.queue.rows)
				if halted or info.mode!="play": break
			if info.check.queue.ready:
				await traveler_picture("seats")
			expect(info.check.queue.ready,"all six seated")
		if through: through=await t1_move("KeyS","z",60.5,false)
		if through: through=await t1_move("KeyD","x",x,false)
		if through: through=await t1_move("KeyS","z",26.61,false)
		if through: through=await t1_move("KeyA" if n==0 else "KeyD","x",lane,false)
		if through: through=await t1_move("KeyS","z",18.47,false)
		expect(through and info.check.foot.cabin=="" and info.check.foot.gate=="","reverse trip "+gate)
		inspect("walkDone")
	inspect("queueDone")
	restart()

func run_checks():
	var args=OS.get_cmdline_user_args()
	capture=args[0] if args.size() and DisplayServer.get_name()!="headless" else ""
	root.title="潮湾市 · 外海检查"
	film=not capture.is_empty() and args.has("--film")
	frame_time=1./32.
	stage=Stage.new()
	if capture:
		root.add_child(stage)
	world=World.new()
	root.add_child(world)
	var overlay=CanvasLayer.new()
	overlay.layer=6
	root.add_child(overlay)
	ui=UI.new()
	overlay.add_child(ui)
	ui.setup(self)
	ui.set_process_input(false)
	boot({})
	if halted:
		return
	tick([["start","home"],["clock",11.5]],4)
	if halted:
		return
	var parts=Array(args)
	var all=not parts.has("--parts")
	if all or parts.has("shore"):
		inspect("paths")
		tick([["map"]],2)
		await photo("map")
		var atlas=ui.atlas
		var pois=atlas.atlas.isles
		var gate=pois.plant.gate
		var remote=pois.offshore
		var yard=pois.yard
		expect(atlas.visible and not atlas.indoor,"full map")
		expect(atlas.atlas.piers.size()==4 and atlas.atlas.lights.size()==2,"coastal landmarks on map")
		for light in atlas.atlas.lights:
			var pin=atlas._island_target(Vector2(light[0],light[1]))
			expect(pin.size()==2 and pin[1]==light[2] and absf(pin[0].y-light[1])>=2.,"pin on lighthouse apron")
		for deck in atlas.atlas.piers:
			var pin=atlas._island_target(Vector2(deck[0]+deck[2]*.5,deck[1]+deck[3]*.5))
			expect(pin.size()==2 and pin[1]==deck[4],"pier selectable by name")
		expect(atlas._island_target(Vector2(gate[0],125))[1].contains("核电站"),"plant map selection")
		expect(atlas._island_target(Vector2(remote.x,remote.z))[1].contains("帆影"),"map sends player to ferry")
		expect(atlas._island_target(Vector2(yard[0]+15,yard[1]+10))[1].contains("工地"),"worksite map selection")
		atlas.focus=Vector2((gate[0]+remote.x)*.5,100)
		atlas.zoom=3.75
		await photo("northeast")
		tick([["map"]])
		await check_journal(false)
		tick([["waypoint",null]])
		inspect("yardVisit",null,4)
		await photo("yard",true)
		inspect("loader")
		outcome("shore, footprint, plant entry, all piers, rotated crane and machinery")
	if all or parts.has("soles"):
		for location in ["road_curb","market_bend","bridge_walk","road_underpass","road_ramp","t1_threshold","wash","stripe","slope","plant_walk","pier_arrow"]:
			inspect("footing",location,18)
			inspect("clearance",location)
			await photo(location,true)
		inspect("traverse")
		inspect("manual")
		outcome("grounding on kerbs, inclines, steel bars and painted pier")
	if parts.has("ocean"):
		await ocean()
		outcome("sea state, waterline, camera range, outgoing and returning wakes")
	if all or parts.has("coast"):
		await crossing()
		outcome("scheduled return, walkable deck, continuous voyage, swarm")
	if all or parts.has("wreck"):
		await ferry_accident()
		outcome("wheelhouse access, distraction, sinking and settlement")
	if all or parts.has("wave"):
		inspect("factory",null,6)
		await photo("plant",true)
		inspect("approach",null,4)
		await photo("front",true)
		tick([["clock",19.7]],3)
		await photo("evening",true)
		tick([["clock",11.5]])
		mischief()
		expect(info.city.challenge.phase=="ready","an outdoor drop does not start the challenge")
		tick([],26)
		inspect("enter",0,3)
		await photo("office",true)
		expect(info.city.challenge.phase=="ready","walking through the room does not count")
		mischief()
		expect(info.city.challenge.phase=="ready" and not info.city.challenge.consoleDirty,"drop in office does not work while guard is on duty")
		tick([],27)
		inspect("enter",1,3)
		await photo("hall",true)
		mischief()
		expect(info.city.challenge.phase=="ready" and info.city.challenge.rotors==[false,false],"turbine drop does not work before cooling valves are shut")
		tick([],27)
		inspect("valve",0,3)
		press_interact("chew cable 01")
		expect(info.city.challenge.phase=="cooling" and info.city.challenge.valves==[true,false],"chew cooling cable 01")
		inspect("valve",1,3)
		press_interact("bite hose 02")
		expect(info.city.challenge.phase=="turbines" and info.city.challenge.valves==[true,true],"bite cooling hose 02")
		inspect("enter",1,3)
		mischief()
		expect(info.city.challenge.rotors==[false,false],"drop away from rotors does not count")
		tick([],27)
		inspect("rotor",0,3)
		mischief()
		expect(info.city.challenge.rotors==[true,false],"first rotor jammed")
		tick([],27)
		inspect("rotor",1,3)
		mischief()
		expect(info.city.challenge.phase=="console" and info.city.challenge.rotors==[true,true],"both rotors jammed and guard dispatched")
		for step in 90:
			tick()
			if info.city.challenge.guardAway:
				break
		expect(info.city.challenge.guardAway,"duty officer leaves control room to inspect turbines")
		inspect("panelSpot",null,3)
		press_interact("override before short")
		expect(info.city.challenge.phase=="console" and not info.city.challenge.overridePulled,"override requires short-circuited console")
		tick([],14)
		mischief()
		expect(info.city.challenge.phase=="console" and info.city.challenge.consoleDirty,"console short-circuited while officer is away")
		tick([],8)
		press_interact("stomp override button")
		expect(info.city.challenge.phase=="escape" and info.city.challenge.overridePulled,"stomp floor override button to arm escape")
		tick([],8)
		inspect("depart",null,2)
		expect(info.city.challenge.phase=="escape","wave waits for a physical crossing")
		tick([["key","KeyW",true]])
		for step in 43:
			tick()
			if info.city.challenge.phase=="wave":
				break
		tick([["key","KeyW",false]])
		var started=info.city.challenge.phase=="wave"
		expect(started,"exit through gate with regular movement")
		if started:
			var partial=false
			var moments={9:"onset",23:"ignition",37:"fireball",50:"plant-collapse",66:"west-impact",
				89:"west-fire",109:"rising",141:"mushroom",177:"crown",193:"west-ruins",
				236:"city-intact",271:"first-towers",308:"city-sweep",354:"district",398:"city-ruins",
				430:"west-intact",472:"west-sweep",504:"chain",556:"arcades",605:"after",660:"firestorm"}
			for step in 980:
				tick()
				if step==9:
					inspect("west","before")
				if step==89:
					inspect("west","during")
					if capture:
						expect(stage.cascade.crown.visible and stage.cascade.shock.visible,"volume and wave coexist")
						expect(stage.cascade.count>0 and stage.cascade.lamps>0,"live debris and firelight")
				if step==193:
					inspect("west","after")
					if capture:
						expect(stage.cascade.crown.visible,"mushroom stays on screen through the opening")
				if moments.has(step):
					if step in [236,308,430,472,504]:
						inspect("skyline",moments[step])
					await photo(moments[step])
				if not partial and info.city.challenge.completed>=7:
					partial=true
					tick([["map"]])
					await photo("wave-map")
					tick([["map"]])
				await film_frame("collapse")
				if info.mode=="over":
					break
			expect(info.mode=="over" and info.result.title.contains("核爆"),"nuclear death leads directly to claim")
			inspect("wave")
			await photo("nuclear-claim")
			for i in 45:
				await film_frame("collapse")
			ui._dispatch(["panel","aftermath"])
			tick()
			expect(ui.panel=="aftermath","inspect the final waterfront from the claim")
			await photo("ruins")
			ui._key(KEY_ESCAPE,true)
			tick()
			await check_journal(true)
			tick([["again",false]],2)
			inspect("reset")
			if capture:
				expect(not stage.cascade.visible,"no gas, light or dust on restart")
			tick([["map"]])
			expect(ui.atlas.ruins.is_empty(),"no stale ruined lots on next map")
		outcome("frontage visibility, district wave, death, accounting and reset")
		if info.city.map:
			tick([["map"]])
	if all or parts.has("boarding"):
		await boarding()
		outcome("walk both bridges both ways, individual passenger checks and seats")
	if all or parts.has("return"):
		await fly_plane(1,true,false)
		outcome("controlled takeoff, aborted roll, return flight")
		restart()
	if all or parts.has("flight"):
		await fly_plane(0,false,false)
		await photo("air-claim")
		for i in 36:
			await film_frame("flight")
		restart()
		expect(not info.city.get("emptyStands") and not info.city.get("missingBridges"),"stands restored after aircraft incident")
		outcome("distributed flight notes, manual takeoff and fatal crash")
	if sound:
		sound.close()
	var result={"film":frames_written,"logic":info.check.count,"native":assertions,"failures":failures,"samples":info.check.samples}
	print("[ISLANDS] ",JSON.stringify(result))
	if capture:
		var stream=FileAccess.open(capture.path_join("report.json"),FileAccess.WRITE)
		stream.store_string(JSON.stringify(result,"  "))
		stream.close()
	await finish_checks(info.check.count)
