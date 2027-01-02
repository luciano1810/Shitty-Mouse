extends SceneTree
# A narrow editor harness using the real native bridge, Jolt and the regular UI.
const UI=preload("res://ui/game_ui.gd")
const BayPlan=preload("res://ui/new_bay_map.gd")
const World=preload("res://runtime/physics.gd")
const Stage=preload("res://runtime/stage.gd")
var runtime
var ui
var stage
var world
var no_pointer=true
var rt_waiting=false
var rt_notice_until=0
var verify_mode=true
var active_fingers={}
var halted=false
var loading=false
var requested_start=false
var load_progress=100
var commands=[]
var info={}
var prefs={}
var failures=0
var assertions=0
var capture=""
var frame_time=1./60.

func _initialize():
	call_deferred("run_checks")

func enqueue(command: Array):
	commands.append(command)

func expect(ok,label):
	assertions+=1
	if not ok:
		failures+=1
		print("[FAIL] ",label)

func read_state(raw):
	if raw.is_empty():
		expect(false,runtime.last_error())
		halted=true
		quit(1)
		return
	info=JSON.parse_string(raw)
	if info.has("prefs"):
		prefs=info.prefs.duplicate(true)
	for fault in info.get("warnings",[]):
		expect(false,str(fault).left(400))
	for fault in info.get("check",{}).get("errors",[]):
		expect(false,fault)
	if info.has("env") and capture:
		stage.present(info.env,int(info.quality),info.scale,frame_time)
	elif info.has("env"):
		stage.present_news(info.env.get("screen"))
	if info.has("physics"):
		world.sync(info.physics,info.quality,frame_time)
	else:
		world.suspend(true)
	ui.present(info)

func boot(settings: Dictionary):
	runtime=ClassDB.instantiate("TideRuntime")
	root.add_child(runtime)
	read_state(runtime.boot(JSON.stringify(settings),1360,850,false,false))

func tick(extra=[],frames=1):
	for i in frames:
		if halted:
			return
		var events=commands+extra if i==0 else []
		commands=[]
		var feedback=world.feedback()
		if feedback and info.mode=="play":
			events.push_front(feedback)
		read_state(runtime.tick(frame_time,JSON.stringify(events)))

func save_frame(label: String, frames:=1):
	if capture:
		for _i in frames:
			await RenderingServer.frame_post_draw
		var img=root.get_texture().get_image()
		expect(img.save_png(capture.path_join(label+".png"))==OK,"capture "+label)

func sample(label: String):
	ui.queue_redraw()
	await process_frame
	await process_frame
	await save_frame(label)
	expect(not ui.hit_zones.is_empty() or info.mode=="play","interactive "+label)
	if ui.panel=="badges":
		expect(not ui.hit_zones.any(func(z):return z.action[0] in ["book_tab","task_pin","map"]),"no journal or map controls in "+label)

func outcome(label):
	print("[CHECK] ",label,"  ",info.check.count," game assertions, ",assertions," engine assertions, ",failures," failed")

func tap(at: Vector2,expected: Array) -> void:
	var p=ui.ui_origin+at*ui.factor
	expect(ui._hit(p).get("action",[])==expected,"click target "+str(expected))
	ui._down(p,0,-1)
	ui._up(p,0,-1)

func check_badge_title() -> void:
	await sample("title")
	var links=ui.hit_zones.filter(func(z):return z.action[0]=="panel" or z.action==["confirm","quit"])
	expect(links.map(func(z):return z.action[1])==["manual","settings","badges","quit"],"separate title actions including quit")
	for i in links.size():
		var r=links[i].rect
		expect(Rect2(60,668,700,84).encloses(r) and r.size==links[0].rect.size,"equal columns in title footer")
		if i:
			expect(not links[i-1].rect.intersects(r),"separate hit targets")
	for link in links:
		var entry=link.action
		if entry[0]!="panel":
			continue
		tap(link.rect.get_center(),entry)
		await sample("badges_empty" if entry[1]=="badges" else entry[1])
		expect(ui.panel==entry[1],"open "+entry[1])
		if ui.panel=="badges":
			tap(Vector2(1291,748),["panel",""])
		else:
			ui._key(KEY_ESCAPE,true)
		await sample("return_"+entry[1])
		expect(not ui.panel and info.mode=="title","return to title")
	expect(info.book.badges.size()==57 and info.book.badges.all(func(b):return not b.unlocked and not b.value),"empty achievement book")
	ui.pad._menu_button(JOY_BUTTON_Y)
	expect(ui.panel=="badges" and ui.badge_page==0,"controller opens standalone book")
	ui.pad._menu_button(JOY_BUTTON_RIGHT_SHOULDER)
	await sample("badges_challenges")
	expect(ui.badge_page==1 and ui.badge_sheets.size()==8,"controller switches award pages")
	ui._key(KEY_RIGHT,true)
	ui._key(KEY_RIGHT,true)
	await sample("badges_challenges_3")
	expect(ui.badge_page==3 and ui.badge_sheets[3].rows.back().id=="districts","last district milestone")
	ui._key(KEY_RIGHT,true)
	await sample("badges_link")
	expect(ui.badge_page==4 and ui.badge_sheets[4].rows[0].id=="link.old","keyboard switches award pages")
	ui._wheel(1,Vector2.ZERO)
	await sample("badges_skills")
	expect(ui.badge_page==5 and ui.badge_sheets[5].rows[0].id=="triple","wheel switches award pages")
	ui.pad._menu_button(JOY_BUTTON_X)
	expect(ui.badge_page==4,"controller previous")
	ui.pad._menu_button(JOY_BUTTON_Y)
	expect(ui.badge_page==5,"controller next")
	ui._dispatch(["badge_group",6])
	await sample("badges_anecdotes")
	var tabs=ui.hit_zones.filter(func(z):return z.action[0]=="badge_group")
	expect(tabs.size()==5 and ui.badge_sheets[6].rows.size()==8,"fifth category has a dedicated tab")
	for i in range(1,tabs.size()):
		expect(not tabs[i].rect.intersects(tabs[i-1].rect),"award category tabs do not overlap")
	ui._key(KEY_RIGHT,true)
	await sample("badges_anecdotes_2")
	expect(ui.badge_page==7 and ui.badge_sheets[7].rows.size()==4,"remaining anecdotes on second page")
	ui.pad._menu_button(JOY_BUTTON_B)
	expect(not ui.panel and commands.is_empty(),"no hero changes or queued gameplay input")
	expect(not ui.JOURNAL_TABS.has("成就册") and ui.JOURNAL_TABS.size()==6 and ui.JOURNAL_TABS[0]=="主线任务","achievement book removed from task journal")

func recent_awards() -> bool:
	return not info.book.newBadges.is_empty() and ui.badge_page==ui.badge_sheets.back().first and ui.badge_sheets[ui.badge_page].rows.all(func(b):return b.fresh)

func check_badge_return() -> void:
	ui._dispatch(["panel","badges"])
	await sample("badges_batch")
	expect(ui.panel=="badges" and recent_awards(),"first page of new awards")
	ui._key(KEY_DOWN,true)
	await sample("badges_batch_2")
	expect(ui.badge_page==ui.badge_sheets.back().first+1 and ui.badge_sheets[ui.badge_page].rows.all(func(row):return row.fresh),"more than eight awards are accessible")
	ui._key(KEY_ESCAPE,true)
	expect(not ui.panel and info.mode=="over","back to the same report")

func check_badge_pause() -> void:
	tick([["pause",true],["task","hide"]])
	await sample("pause")
	expect(ui.hit_zones.any(func(z):return z.action==["panel","journal"]),"pause retains the task journal")
	ui.pad._menu_button(JOY_BUTTON_Y)
	ui._dispatch(["book_tab",2])
	await sample("page_2")
	expect(ui.panel=="journal" and ui.hit_zones.any(func(z):return z.action==["task_pin","old"]),"map marking remains on challenges")
	ui._key(KEY_1,true)
	tick()
	expect(info.city.waypoint!=null,"regional shortcut still sets waypoint")
	ui._key(KEY_ESCAPE,true)
	tick([["pause",false],["inspect","catalog"]])
	ui._dispatch(["panel","badges"])
	tick()
	await sample("badges_live")
	ui._dispatch(["badge_group",0])
	await sample("badges_tasks")
	ui._key(KEY_ESCAPE,true)
	tick()
	expect(info.mode=="play" and not ui.panel,"closing the HUD book resumes play")
	tick([["inspect","finish"]])
	await sample("claims")
	await check_badge_return()
	var archive=info.book.history.duplicate(true)
	var total=info.check.count
	runtime.shutdown()
	runtime.queue_free()
	await process_frame
	boot(prefs)
	ui._dispatch(["panel","badges"])
	await sample("badges_saved")
	expect(info.book.history==archive and ui.badge_sheets.size()==8 and ui.badge_page==0,"saved awards return without recent-only pages")
	outcome("title, standalone achievements, controls, map isolation, report and saved progress")
	await finish_checks(total)

func check_spray():
	var down=["pad_poop",true]
	var up=["pad_poop",false]
	tick([["start","home"]])
	tick([["inspect","sprayStart",95],down],53)
	expect(info.hud.charge==1 and info.hud.budget.remaining>.4,"full preview shows remaining gut")
	await sample("charge")
	tick([up])
	expect(info.check.drops==1 and info.check.spray,"launch on release frame")
	tick([],27)
	tick([["inspect","sprayVerify",false]])
	await sample("trail")
	tick([["inspect","sprayStart",12],down],98)
	expect(info.hud.charge>.37 and info.hud.charge<.4 and info.hud.budget.remaining==0,"affordable limit during extended hold")
	tick([up])
	expect(info.check.drops==2 and not info.check.spray and info.check.gut==0,"limited release cannot propel")
	tick([["inspect","sprayStart",20.8],down],97)
	expect(info.check.drops==3 and info.check.spray,"auto-release with exactly enough gut")
	tick([up],26)
	expect(info.check.drops==3,"no duplicate on release after auto-fire")
	tick([["inspect","sprayWall"],down],53)
	tick([up],28)
	tick([["inspect","sprayVerify",true]])
	tick([["inspect","sprayStart",95],down,up],9)
	expect(info.check.drops==5 and info.check.cd>0 and info.check.cd<=.12,"tap near cooldown end")
	tick([down,up],13)
	expect(info.check.drops==6,"buffered tap fires once")
	var jump=[["key","Space",true],["key","Space",false]]
	tick([["inspect","sprayStart",95],down,up],3)
	tick(jump,14)
	expect(info.check.aim and info.check.jumpVy>0,"jump identifies the fresh pile below")
	await sample("slam_aim")
	tick(jump,10)
	expect(info.check.slam==1 and info.check.jumpVy>0 and info.check.drops==7,"slam rebounds without another drop")
	await sample("slam_bounce")
	tick([],65)
	expect(info.check.slam==0 and info.check.correct,"landing ends the streak and balances the ledger")
	tick([["inspect","caught",.01]],5)
	tick([["rebel"]])
	expect(not info.check.caught and info.check.escapes==1 and info.check.gut==0,"last fraction permits escape")
	tick([["inspect","caught",0]],5)
	tick([["rebel"]])
	expect(info.check.caught and info.check.escapes==1,"empty gut blocks escape")

func check_screen():
	ui._dispatch(["panel","badges"])
	ui._dispatch(["badge_group",6])
	await sample("rumors")
	var anecdotes=ui.badge_sheets[6].rows+ui.badge_sheets[7].rows
	expect(anecdotes.size()==12 and anecdotes.all(func(b):return not b.unlocked and ui.RUMORS.has(b.id)),"all twelve secrets have a clue")
	ui._dispatch(["panel",""])
	tick([["start","home"]],3)
	expect(not info.env.get("screen"),"sign does not render in the old house")
	tick([["inspect","downtown",false]],22)
	var b=ui.atlas.atlas.screen
	expect(stage.news_screen and stage.news_screen.visible,"display exists at the station")
	if not stage.news_screen:
		return
	var screen=stage.news_screen
	expect(screen.position.distance_to(Vector3(b.x,b.y,b.z))<.001,"TV mounted on real map anchor")
	expect(not info.env.screen.story.breaking,"normal programming before the incident")
	await sample("central_station")
	tick([["inspect","downtown",true]],82)
	var story=info.env.screen.story
	expect(story.kind=="car" and story.breaking,"major destruction reaches live news")
	expect("定损" in story.detail and screen.canvas.story.headline==story.headline,"physical screen has the verified bulletin")
	expect(info.check.correct,"broadcast cannot change ledger")
	await sample("news_flash")
	tick([["map"]])
	ui.atlas.zoom=10.
	ui.atlas.focus=Vector2(b.x,b.z)
	await sample("news_map")
	ui.atlas.choose(ui.atlas.project(Vector2(b.x,b.z)))
	tick()
	var pin=info.city.waypoint
	expect(pin and pin.name==b.name and pin.x==b.watchX and pin.y==b.watchZ,"sign leads to the viewing spot")
	tick([["map"]])
	await sample("news_pin")
	outcome("downtown screen, live claim and viewing spot")
	for venue in ["arcade","shopping","offices","lobby","restaurant","gym","bags"]:
		tick([["inspect","venue",venue]],24 if venue=="lobby" else 74 if venue=="offices" else 6)
		expect(not stage.news_screen.visible,"screen leaves indoor scene")
		await sample(venue)
	tick([],229)
	tick([["inspect","delivered"]])
	outcome("usable room placements and T1 transfer")

func check_story():
	boot({"shittyMouse.hero.v1":"hamster","sm3.cam":'{"sens":1.5}',"sm.audio.music":"0.3",
		"sm3.visual.v1":'{"level":0,"start":13.75,"cycle":24}'})
	if halted:
		return
	expect(info.hero=="hamster" and info.settings.camera.sens==1.5,"hero and camera before first frame")
	expect(info.settings.audio.music==.3 and info.settings.visual.start==13.75,"audio and city time before first frame")
	frame_time=.033
	tick([["start","home"]],4)
	var total=0
	for round_index in 2:
		for i in 2100:
			tick([["inspect","story"]])
			if failures or halted or info.check.finished:
				break
			if info.check.shot:
				print("[STORY] ",info.check.chapter," ",info.check.shot," @ ",info.time)
				await save_frame(("alternate-" if round_index else "")+info.check.shot,3)
			elif i%15==0:
				await process_frame
		if halted:
			return
		expect(info.check.finished and info.mode=="over" and info.check.chapter==11,"complete campaign and settle")
		total=info.check.count
		if not failures:
			var archive=JSON.parse_string(prefs["sm3.story.archive.v1"])
			expect(archive.bestChapter==11 and archive.pressReveals==round_index+1,"archive after settlement")
			tick([["again",false]],3)
			expect(info.mode=="play" and info.check.chapter==1 and info.hud.loss==0,"restart from home, empty ledger")
			expect(JSON.parse_string(prefs["sm3.story.archive.v1"])==archive,"restart preserves historical chapter")
		else:
			break
	await finish_checks(total)

func render_steps(count):
	for i in count:
		tick()
		await RenderingServer.frame_post_draw

func restart_scene():
	tick([["inspect","settle"]])
	expect(info.mode=="over","accident settlement")
	tick([["again",false]],5)

func await_recovery(phase):
	for i in 360:
		if info.check.recovery==phase:
			return true
		if info.check.recovery=="premature":
			break
		await render_steps(1)
	expect(false,"expected "+phase+", got "+info.check.recovery)
	return false

func check_accidents():
	ui.visible=false
	await render_steps(6)
	await save_frame("loaded")
	if await await_recovery("sliding"):
		await save_frame("skid")
		tick([["inspect","slipping"]])
		if await await_recovery("burning"):
			tick([["inspect","struck"]])
			await save_frame("collision")
			if await await_recovery("blast"):
				await render_steps(2)
				tick([["inspect","clearance","release"]])
				await render_steps(16)
				tick([["inspect","clearance","bounce"]])
				await save_frame("secondary_blast")
				await render_steps(22)
				tick([["inspect","clearance","landing"]])
				await render_steps(196)
				await save_frame("released_overhead")
				tick([["inspect","dropped"]])
				await save_frame("released")
	restart_scene()
	tick([["inspect","breakSpan"]])
	await render_steps(62)
	await save_frame("gap")
	await render_steps(300)
	tick([["inspect","landed"]])
	await save_frame("derailed")
	tick([["inspect","inside"]])
	await render_steps(30)
	tick([["inspect","outside"]])
	await render_steps(40)
	tick([["inspect","landed"]])
	await save_frame("revisit")
	tick([["inspect","streetView"]])
	await render_steps(10)
	await save_frame("bridge_street")
	restart_scene()
	tick([["inspect","reopened"]])
	ui.visible=true

func check_tower_map():
	tick([["start","home"]],5)
	if halted:
		return
	tick([["map"]])
	var chart=ui.atlas
	var site=chart.atlas.tvTower
	var tower=chart.atlas.venues[site.id]
	var centre=tower.bounds.get_center()
	var gate=tower.door
	var target=["waypoint",gate.x,gate.y,site.name,null,null]
	expect(centre==Vector2(727,196) and gate==Vector2(737.5,195.5),"tower centre and east door")
	expect(tower.symbol=="tower" and site.name=="中央电视塔","dedicated tower mark")
	var tower_hit=func(hit):return hit[1].id==site.id
	for view in [["district",0,5.,false],["street",0,20.,false],["rail",1,12.,false],
			["bus",2,20.,false],["roof",3,16.,false],["landmarks",3,16.,true]]:
		chart.set_layer(view[1])
		tick()
		chart.indoor=false
		chart.focus=centre
		chart.zoom=view[2]
		chart.details=view[3]
		await sample("tower_map_"+view[0])
		var labels=chart.venue_hits.filter(tower_hit)
		var named=view[1] in [0,1] or view[3]
		expect(labels.size()==(1 if named else 0),"one visible landmark or unlabelled base on "+view[0])
		var points=[chart.project(centre),chart.project(gate)]
		if labels.size()==1:
			var tag=labels[0][0]
			points.append(tag.position+Vector2(14,14))
			points.append(tag.get_center())
		for point in points:
			chart.choose(point)
			expect(commands==[target],"tower picks east entrance on "+view[0]+" "+str(commands))
			commands.clear()
		if view[1]==2:
			expect(chart.bus.names[site.name].size()==2,"both directions serve the tower")
			for stop in chart.bus.names[site.name]:
				chart.choose(chart.project(stop.point))
				expect(chart.bus.platform==stop.id and commands.is_empty(),"independent tower bus platform "+stop.id)
				chart.focus=centre
			chart.bus.platform=""
		if view[0] in ["street","bus"]:
			var image=root.get_texture().get_image()
			var draw_centre=ui.ui_origin+chart.project(centre)*ui.factor
			var span=Vector2(54,40)*ui.factor*chart.ratio
			var block=image.get_region(Rect2i(Rect2(draw_centre-span*.5,span)))
			expect(block.save_png(capture.path_join("tower_block_"+view[0]+".png"))==OK,"capture tower block")
	chart.set_layer(0)
	chart.zoom=5.
	chart.focus=Vector2(691,436)
	await sample("tower_map_venues")
	for symbol in ["football","music"]:
		expect(chart.venue_hits.any(func(hit):return hit[1].symbol==symbol),"retain "+symbol+" venue")
	chart.focus=centre
	chart.zoom=3.
	ui.data.hud.storyMap={"spot":[gate.x,gate.y,"中央电视塔东门 · 劫持 12 米大屏"]}
	await sample("tower_map_task")
	var hits=chart.venue_hits.filter(tower_hit)
	expect(hits.size()==1 and hits[0][0].position.y>chart.project(centre).y,"tag below active mission")
	chart.zoom=12.
	chart.choose(chart.project(centre))
	tick()
	await sample("tower_map_pin")
	var pin=info.city.waypoint
	expect(pin and Vector2(pin.x,pin.y)==gate and pin.name==site.name,"native waypoint for tower")
	tick([["waypoint",null]])
	var city=info.city.duplicate()
	city.ruins=[site.id]
	chart.receive(city,info.hud)
	await sample("tower_map_ruins")
	chart.choose(chart.project(centre))
	expect(not chart.venue_hits.any(tower_hit) and commands!=[target],"no marker or navigation to lost tower")
	city.ruins=[]
	chart.receive(city,info.hud)
	await sample("tower_map_restored")
	expect(chart.venue_hits.any(tower_hit),"restore tower after clearing ruins")

# Keep the real simulation, UI and renderer ticking between camera stops.
# Measure wall time between draws, excluding camera cuts and PNG readback.
func measure_tower_view(label: String):
	var viewport=root.get_viewport_rid()
	var previous_step=frame_time
	frame_time=1./60.
	var elapsed=[]
	var gpu=[]
	var calls=[]
	var primitives=[]
	var total=0.
	var last=Time.get_ticks_usec()
	for i in 100:
		tick()
		if halted:
			return
		await RenderingServer.frame_post_draw
		var now=Time.get_ticks_usec()
		if i>=20:
			var ms=(now-last)*.001
			total+=ms
			elapsed.append(ms)
			gpu.append(RenderingServer.viewport_get_measured_render_time_gpu(viewport))
			calls.append(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME))
			primitives.append(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))
		last=now
	frame_time=previous_step
	expect(info.check.roofView and info.check.shot==label,"panorama held during "+label)
	for series in [elapsed,gpu,calls,primitives]:
		series.sort()
	var mid=elapsed.size() >> 1
	print("[TOWER PERF] ",label," ",JSON.stringify({
		"frames":elapsed.size(),"fps":1000.*elapsed.size()/total,"median_ms":elapsed[mid],
		"p95_ms":elapsed[ceili(.95*elapsed.size())-1],"gpu_ms":gpu[mid],
		"draws":calls[mid],"primitives":primitives[mid]}))

# Freeze simulation and camera so only the renderer changes between samples.
func lighting_sample(label: String):
	var gpu=[]
	var elapsed=[]
	var last=Time.get_ticks_usec()
	for i in 72:
		await RenderingServer.frame_post_draw
		var now=Time.get_ticks_usec()
		if i>=32:
			elapsed.append((now-last)*.001)
			gpu.append(RenderingServer.viewport_get_measured_render_time_gpu(root.get_viewport_rid()))
		last=now
	gpu.sort()
	elapsed.sort()
	print("[LIGHT] ",label," median GPU ms=",gpu[20]," draw interval ms=",elapsed[20])
	await save_frame(label)

func check_lighting():
	expect(stage.forward_plus,"Forward+ required for lighting checks")
	var original=ui.video.duplicate()
	for level in 4:
		ui.video=ui.video_defaults(level)
		ui.video.ssao=level>=2
		ui.video.ssil=false
		ui.video.erase("volumetric")
		ui.upgrade_lighting(level)
		expect(ui.video==ui.video_defaults(level),"Upgrade old preset "+str(level))
	ui.video=ui.video_defaults(2)
	ui.video.ssao=false
	ui.video.ssil=false
	ui.upgrade_lighting(2)
	expect(not ui.video.ssao and not ui.video.ssil and not ui.video.volumetric,"Keep custom lighting")
	ui.video=original
	ui.visible=false
	RenderingServer.viewport_set_measure_render_time(root.get_viewport_rid(),true)
	tick([["start","home"],["inspect","safe"]],3)
	tick([["inspect","scene","oldstreet"],["inspect","weather","clear",8.5]],10)
	var env=stage.env
	for level in [0,1,3,2]:
		tick([["pause",true]])
		ui.open_notebook("settings")
		ui._dispatch(["preset",level])
		expect(ui.graphics_tier()==level,"Recognize preset "+str(level))
		if level==2:
			expect(ui.video_row_entries().any(func(row):return ["edit","volumetric"] in row.items),"Volume controller focus")
			ui.visible=true
			ui.scroll_video_to_row(ui.GRAPHICS_ROWS.find(["volumetric","体积光"]))
			ui.queue_redraw()
			await save_frame("lighting-settings",3)
			ui.visible=false
		ui._dispatch(["apply"])
		tick([["pause",false]],4)
		expect(info.quality==level and env.ssao_enabled==(level>=1) and env.ssil_enabled==(level>=2)
			and env.volumetric_fog_enabled==(level>=2),"Apply lighting preset "+str(level))
		if level>=2:
			expect(env.volumetric_fog_length==(32. if level==3 else 24.),"Bounded volume")
		await lighting_sample("street-"+str(level))
	# Re-render the same native scene with each additional pass removed.
	for key in ["volumetric","ssil"]:
		stage.graphics[key]=false
		stage.last_quality=-1
		stage.present(info.env,2,info.scale,0.)
		expect(not env.volumetric_fog_enabled and env.ssil_enabled==(key=="volumetric"),"Override "+key)
		await lighting_sample("street-2-no-volume" if key=="volumetric" else "street-2-ao-only")
	# At the default 12-minute cycle, each frame moves the sun by only ~0.008 degrees.
	var previous: Vector3=stage.sunlight.global_basis.z
	for i in 30:
		tick([["visual","cycle",12]] if i==0 else [])
		var current: Vector3=stage.sunlight.global_basis.z
		expect(current!=previous and current.is_equal_approx(stage.vector(info.env.dir).normalized()),
			"Street shadows follow the sun on frame "+str(i))
		previous=current
		await RenderingServer.frame_post_draw
	tick([["visual","cycle",0]],2)
	expect(stage.sunlight.global_basis.z==previous,"Fixed time keeps street shadows still")
	stage.graphics=ui.video.duplicate()
	stage.graphics.fog=false
	stage.last_quality=-1
	tick([["inspect","scene","nightRain"]],12)
	expect(not env.fog_enabled and env.volumetric_fog_enabled and env.volumetric_fog_density>.0024,"Independent night scattering")
	expect(stage.points.all(func(l):return l.light_volumetric_fog_energy==0.),"No point light trails")
	expect(stage.spots.all(func(l):return not l.visible or (l.light_volumetric_fog_energy>0.)==l.shadow_enabled),"Only shadowed spots scatter")
	await save_frame("rain-night",16)
	stage.update_volume({"underground":true},false)
	expect(not env.volumetric_fog_enabled,"Skip underground")
	stage.update_volume(info.env,true)
	expect(not env.volumetric_fog_enabled,"Skip cinematic")
	stage.set_quality(2,1.,true)
	stage.update_volume(info.env,false)
	expect(not env.volumetric_fog_enabled,"Skip aerial")
	tick([["inspect","scene","home"]],10)
	expect(env.volumetric_fog_enabled,"Resume near ground")
	await save_frame("home",16)
	await finish_checks(0)

func run_checks():
	var args=OS.get_cmdline_user_args()
	if args.size() and not args[0].begins_with("--") and DisplayServer.get_name()!="headless":
		capture=args[0]
		root.title="Tide Bay · Gameplay checks"
	stage=Stage.new()
	# _ready parents the camera, lights and overlay so they are freed in headless runs too.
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
	if args.has("--story"):
		await check_story()
		return
	boot({})
	if halted:
		return
	if args.has("--lighting"):
		await check_lighting()
		return
	if args.has("--soak"):
		await load("res://native_soak.gd").new().run(self,1800)
		return
	if args.has("--frontages"):
		tick([["start","home"]],3)
		ui.visible=false
		for subject in ["parkade","arcade","works","bureau","stepback","retail"]:
			var views=["near","mid","far","night","rain"]
			if subject in ["parkade","arcade","stepback"]:
				views.append("deck")
			for view in views:
				var label="proof-"+subject+"-"+view
				tick([["inspect",label]],4)
				await save_frame(label,3)
		await finish_checks(info.check.count)
		return
	if args.has("--assets"):
		tick([["start","home"]],3)
		ui.visible=false
		for shot in ["shelf-old","shelf","shelf-night","detail","detail-again","detail-no-color","detail-no-normal","detail-no-roughness","detail-no-ao","detail-cel"]:
			tick([["inspect",shot]],2)
			await save_frame(shot,12)
		tick([["inspect","slots"]])
		for shot in ["groceries","store-old","store-inside","store","vitrine","dining","office","chair",
				"rat-idle","rat-old","rat-close","rat-run","rat-leap","rat-duck","rat-lookAround","rat-slip",
				"outfit","helmet","tea-door","pavement","axles-direct","axles-batch","sprinkler",
				"scooter","scooter-fallen","sash","sash-open"]:
			tick([["inspect",shot]],2)
			await save_frame(shot,12)
		if capture:
			for subject in ["vignettenight_stall","vignetteproduce_stall","vignettealley_clutter","vignettecargo_bay",
					"vignettefish_stand","vignettecbd_corner","vignetteplaza_node","bedroom","bath","dining","groceries","store","pavement","outfit","rat","capybara","hamster","pets","dogs","snacks","fan","auto","truck","tank","wreck","steamer","coffee","chess","countdown",
					"scooter","train","salon","jet","cabin","ship","sash","rack","locker","gym","breakfast","booth","plaza",
					"airport","rail","marina","coast","bay","plant","yard","viaduct","patrol","house"]:
				var views=["near","mid","far","night","rain"]
				if subject=="house":
					views.append_array(["roof","terrace","front","jamb","broken","settled","inside","roomcorner"])
				if subject=="patrol":
					views.append("firing")
				if subject=="tank":
					views.append_array(["links","turret","rear","firing"])
				if subject=="countdown":
					views.append("broken")
				if subject=="booth":
					views.append_array(["low","toppled"])
				for view in views:
					var label="proof-"+subject+"-"+view
					tick([["inspect",label]],125 if view=="settled" else 25 if view=="toppled" else 3)
					await save_frame(label,3)
		await finish_checks(info.check.count)
		return
	if args.has("--tower-map"):
		await check_tower_map()
		await finish_checks(0)
		return
	if args.has("--jinghu"):
		frame_time=.033
		tick([["start","home"]],5)
		tick([["map"]])
		ui.atlas.zoom=5.
		ui.atlas.focus=Vector2(691,436)
		await sample("jinghu_map")
		tick([["map"]])
		overlay.visible=false
		for i in 840:
			tick([["inspect","jinghu"]])
			if halted:
				return
			if info.check.finished:
				break
			if info.check.shot:
				print("[JINGHU] ",info.check.shot," people=",info.check.people)
				await save_frame("jinghu_"+info.check.shot,5)
			elif i%8==0:
				await process_frame
		expect(info.check.finished and info.mode=="play","complete Jinghu visits")
		outcome("Jinghu venues")
		await finish_checks(info.check.count)
		return
	if args.has("--police"):
		frame_time=.033
		tick([["start","home"]],5)
		if halted:
			return
		tick([["map"]])
		var chart=ui.atlas
		var site=chart.atlas.policeStation
		var station=chart.atlas.venues[site.id]
		expect(station.symbol=="police" and station.door==Vector2(512,740.5),"shield and south gate")
		chart.set_layer(0)
		tick()
		chart.focus=station.bounds.get_center()
		chart.zoom=10.
		await sample("police_map")
		chart.choose(chart.project(chart.focus))
		expect(commands==[["waypoint",512.,740.5,site.name,null,null]],"police station waypoint "+str(commands))
		commands.clear()
		tick([["map"]])
		overlay.visible=false
		for i in 4200:
			tick([["inspect","police"]])
			if halted:
				return
			if info.check.finished:
				break
			if info.check.shot:
				print("[POLICE] ",info.check.shot)
				await save_frame("police_"+info.check.shot,5)
			elif i%10==0:
				await process_frame
		expect(info.check.finished and info.mode=="play","complete police station visit")
		await finish_checks(info.check.count)
		return
	if args.has("--tvtower"):
		frame_time=.033
		var panorama_only = args.has("--panorama")
		if panorama_only and capture:
			root.content_scale_factor=2.
			if args.has("--tower-profile"):
				RenderingServer.viewport_set_measure_render_time(root.get_viewport_rid(),true)
		tick([["start","home"]],5)
		overlay.visible=false
		var props = {}
		var gaps = 0
		var checked_frames = 0
		var survey = not panorama_only
		for i in 2300:
			tick([["inspect","tvtower",panorama_only]])
			if halted:
				return
			if survey and info.has("physics"):
				for row in info.physics.get("cargoViews",[]):
					if row[3] > 4.0 and row[1] == "carton":
						props[int(row[0])] = true
				if not props.is_empty():
					checked_frames += 1
					for id in props:
						var preview = world.cargo_views.get(id)
						var live = world.bodies.get(id)
						if (preview != null) == (live != null) or not (preview if preview else live).visible:
							gaps += 1
				if info.check.shot == "panorama":
					survey = false
			if info.check.finished:
				break
			if info.check.shot:
				print("[TVTOWER] ",info.check.shot," @ ",info.time)
				if capture and info.check.shot in ["play_city_view","play_lake_view","play_lake_down","play_view"]:
					if args.has("--tower-profile"):
						overlay.visible=true
						await measure_tower_view(info.check.shot)
					var stats=runtime.metrics()
					print("[TVTOWER] ",root.size," scale ",root.scaling_3d_scale,", MSAA ",root.msaa_3d,
						", submitted ",stats.submitted,", drawn instances ",stats.drawn_instances)
					expect(is_equal_approx(root.scaling_3d_scale,1.),"native aerial render scale")
					expect(root.msaa_3d==Viewport.MSAA_4X and root.screen_space_aa==Viewport.SCREEN_SPACE_AA_FXAA,
						"aerial geometry and shader antialiasing")
				overlay.visible=info.check.shot.begins_with("play_")
				await save_frame(info.check.shot,5)
				overlay.visible=false
			elif i%15==0:
				await process_frame
		if panorama_only:
			expect(info.check.finished and info.mode=="play","complete the playable panorama route")
		else:
			print("[TVTOWER] tracked ",props.size()," parcels for ",checked_frames," frames, missing or duplicated ",gaps)
			expect(checked_frames>400 and props.size()>=4 and gaps==0,"one visible model per parcel throughout tower traversal")
			expect(info.check.finished and info.mode=="over","complete the television tower route and settle the fall")
		await finish_checks(info.check.count)
		return
	if args.has("--wanxinli"):
		frame_time=.033
		tick([["start","home"]],5)
		tick([["inspect","wanxinli",args.has("--workshop")]])
		tick([["map"]])
		ui.atlas.zoom=15.
		ui.atlas.focus=Vector2(218,92)
		await sample("wanxinli_map")
		var west=ui.atlas._wanxinli_target(Vector2(203.5,85))
		expect(not west.is_empty() and west[1]=="湾心里","map routes to the west arcade")
		var streets=ui.atlas.streets.map(func(road): return road[2])
		expect("油坊街" in streets and "中街" in streets and "南门街" in streets,"signed west approaches use the city road names")
		expect(ui.atlas._wanxinli_target(Vector2(223.5,91)).is_empty(),"tower keeps the metro entrance separate")
		tick([["map"]])
		overlay.visible=false
		for i in 1400:
			tick([["inspect","wanxinli"]])
			if halted:
				return
			if info.check.finished:
				break
			if info.check.shot:
				var shot_name=info.check.shot
				print("[WANXINLI] ",shot_name," @ ",info.time," people=",info.check.people)
				var plan_view=info.check.shot.begins_with("plan_")
				overlay.visible=plan_view or info.check.shot.begins_with("play_")
				if plan_view:
					tick([["map"]])
				await save_frame("wanxinli_"+shot_name,5)
				if plan_view:
					tick([["map"]])
				overlay.visible=false
			elif i%15==0 or (capture and info.check.repairing):
				# 维修现场的碎片由 Jolt 模拟，拍摄时同步推进引擎物理帧。
				await process_frame
		expect(info.check.finished and info.mode=="play","complete the Wanxinli route")
		print("[WANXINLI] camera and fare lanes ",info.check.survey)
		outcome("Wanxinli floors, Xiguan station and clock damage")
		await finish_checks(info.check.count)
		return
	if args.has("--newbay"):
		tick([["start","home"]],5)
		tick([["inspect","newBay"]])
		await sample("newbay")
		tick([["map"]])
		ui.atlas.zoom=11.
		ui.atlas.focus=Vector2(617,219)
		await sample("newbay_map")
		ui.atlas.set_layer(1)
		ui.atlas.zoom=18.
		await sample("newbay_detail")
		var atlas=ui.atlas
		expect(atlas._new_bay_target(Vector2(593,205)).is_empty(),"bare northwest corner stays outside mall")
		for door in [[BayPlan.NORTH,"北门"],[BayPlan.SOUTH,"南门"]]:
			var dest=atlas._new_bay_target(atlas.bay_frame*door[0])
			expect(not dest.is_empty() and dest[1]=="新湾城 · "+door[1],"map entry "+door[1])
		if capture:
			expect(atlas.bay_station_hit.has_area(),"station name visible on detailed map")
			atlas.choose(atlas.bay_station_hit.get_center())
			tick()
			expect(info.city.waypoint and info.city.waypoint.name=="海湾中央站","station label routes to rail entrance")
			tick([["waypoint",null]])
		ui.atlas.zoom=11.
		tick()
		ui.atlas.choose(ui.atlas.project(Vector2(641,227)))
		tick()
		expect(info.city.waypoint and info.city.waypoint.name=="新湾城 · 南门","map routes to south arcade")
		tick([["waypoint",null],["map"]])
		if capture:
			tick([["inspect","bayHallView"]],18)
			await sample("newbay_hall")
			for view in ["lift","platform","towardMall","officeBefore","officeAfter","towardHall","fare"]:
				tick([["inspect","bayHallView",view]],18)
				await sample("newbay_"+view)
			overlay.visible=false
			for view in ["insideNorth","rear","atriumSteps","southWall","southTea","marketLobby","marketSteps","stairsDown","stairsUp","centralTurn","upperDoor","officeStair","officeEdge","lounge","reading","lineBoard","bench","produce","books","lobby","shops","gallery","studio","dining","kitchen","office","dispatch","aerial","forecourt","entryNorth","entrySouth","market","basementSide","front","angle","atrium","parking","liftLobby","basement","north","exterior","city","south","westRamp","eastRamp","northRamp","southRamp","tunnel","bend","exit","railRedOut","railRedIn","railBlueOut","railBlueIn","board","northGarden","southWalk","eastWalk","busWalk","restaurant","cafe","garden","sculpture","foyer","copyBay"]:
				tick([["inspect","bayOverview",view]],12)
				await sample("newbay_"+view)
		tick([["inspect","bayDamage"]],65)
		tick([["inspect","bayDamage","wing"]],65)
		tick([["inspect","bayDamage",true]])
		await finish_checks(info.check.count)
		return
	if args.has("--screen"):
		await check_screen()
		await finish_checks(info.check.count)
		return
	if args.has("--response"):
		tick([["start","home"]],5)
		tick([["inspect","response",not capture.is_empty()]])
		if capture and not failures:
			await check_accidents()
		tick([["inspect","roadDamage"]])
		# 爆炸停帧期间碎片保留在物理队列里。等首个实际模拟帧再检查碰撞形状。
		tick([],9)
		var detached = {}
		for part in world.fx.debris:
			if part.visual.mesh == world.fx.fragment_meshes.get("wheel"):
				detached.wheel = part.node.get_child(0).shape is CylinderShape3D
			if part.visual.mesh == world.fx.fragment_meshes.get("door"):
				detached.door = part.node.get_child(0).shape is BoxShape3D
		expect(detached.get("wheel",false) and detached.get("door",false),"detached wheels and doors use their own rigid shapes")
		if capture:
			await sample("road_blast")
			tick([["inspect","clearRoadFire"]],196)
		await sample("road_damage")
		tick([["inspect","section"]])
		tick([],72)
		await sample("section")
		tick([["inspect","collapse"]])
		tick([["inspect","ruins"]],8)
		await sample("ruins")
		if capture:
			ui.visible=false
			for close in [false,true]:
				tick([["inspect","cutWall",close]],4)
				await sample("cuts_reset" if close else "cuts_dense")
				var image=root.get_texture().get_image()
				var pixel=image.get_pixelv(image.get_size()/2)
				expect(pixel.r>pixel.g if close else pixel.g>pixel.r, "restore facade" if close else "77th cut exposes backing")
		await finish_checks(info.check.count)
		return
	if args.has("--spray"):
		await check_spray()
		await finish_checks(info.check.count)
		return
	if args.has("--impact"):
		tick([["start","airport"]],10)
		await check_boarding(0)
		await check_impact(0)
		tick([["again",false]])
		tick([["inspect","verifyRestart"]])
		if capture:
			await compare_effects()
		await finish_checks(info.check.count)
		return
	expect(info.mode=="title" and info.book.total==34,"title and task catalog")
	await check_badge_title()
	ui._key(KEY_J,true)
	ui._dispatch(["book_tab",1])
	await sample("catalog")
	ui._key(KEY_DOWN,true)
	expect(ui.journal_page==1,"paged catalog")
	ui._key(KEY_ESCAPE,true)
	tick([["start","home"]])
	expect(info.mode=="play" and info.check.quest=="taste","home start")
	await sample("home")
	tick([["inspect","food"],["pad_poop",true],["pad_poop",false]],10)
	tick([["inspect","chain"]])
	expect(info.hud.effect and info.hud.effect.show,"active effect")
	await sample("completed")
	expect(info.hud.medal and info.hud.task.done,"unlock and completed task shown together")
	expect(ui.hit_zones.any(func(z):return z.action==["panel","badges"]),"achievement notice is actionable")
	ui._dispatch(["panel","badges"])
	tick()
	await sample("badges_first")
	expect(info.mode=="pause" and ui.panel=="badges" and recent_awards(),"new achievements from play")
	ui._dispatch(["badge_group",1])
	await sample("badges_districts_live")
	var old_waypoint=info.city.waypoint
	ui._key(KEY_1,true)
	ui._dispatch(["task_pin","old"])
	tick()
	expect(info.city.waypoint==old_waypoint,"award book cannot mark a map location")
	var first_archive=info.book.history.duplicate(true)
	ui._dispatch(["badge_group",4])
	await sample("badges_pick")
	expect(ui.hit_zones.any(func(z):return z.action==["badge_task","link.old"]),"available linked task offered")
	expect(not ui.hit_zones.any(func(z):return z.action==["badge_task","link.crash"]),"no remote airport task")
	tick([["badge_task","link.crash"]])
	expect(info.check.quest=="taste","unavailable task cannot replace current task")
	ui._dispatch(["badge_task","link.old"])
	tick()
	expect(ui.journal_tab==1 and info.check.quest=="slip" and info.book.history==first_archive,"select eligible task without changing awards")
	ui._key(KEY_H,true)
	tick()
	ui._key(KEY_J,true)
	tick()
	expect(info.mode=="play" and not info.hud.medal,"quiet mode suppresses notices")
	if args.has("--book"):
		await check_badge_pause()
		return
	tick([["inspect","senses"]],10)
	expect(not info.check.hide,"dwell requires a quiet stop")
	await sample("entrance")
	tick([],28)
	tick([["inspect","hidden"]])
	expect(not world.player.collision_layer,"under the ground in Jolt")
	expect(not info.hud.medal and not info.hud.banner,"muted achievement still collected")
	tick([["pause",true],["task","hide"],["pause",false]])
	await sample("hidden")
	var fullness=info.check.gut
	tick([],8)
	expect(info.check.gut==fullness,"rest preserves last portion")
	tick([["key","KeyE",true],["key","KeyE",false]],28)
	expect(not info.check.hide and info.check.entries==1,"no immediate re-entry")
	tick([["key","KeyW",true],["interact"]],20)
	expect(info.check.hide and info.check.entries==2,"enter on the move and hold")
	tick([["key","KeyW",false]])
	tick([["key","KeyD",true]],4)
	expect(not info.check.hide and world.player.collision_layer==4,"move out of burrow")
	tick([["key","KeyD",false],["inspect","catalog"]])
	tick([["inspect","flavors"]])
	outcome("tasks, food, burrow, pursuit and causal accounting")
	ui._key(KEY_J,true)
	tick()
	expect(info.mode=="pause" and ui.panel=="journal" and ui.journal_quick,"pause to journal")
	ui._dispatch(["book_tab",1])
	var prev=info.check.quest
	var pre_swap=info.book.history.duplicate(true)
	ui._key(KEY_R,true)
	ui._key(KEY_H,true)
	tick()
	expect(info.check.quest!=prev and info.book.task.hidden,"swap and hide while paused")
	expect(pre_swap==info.book.history,"swap is not a task completion")
	ui._key(KEY_H,true)
	tick()
	for i in ui.JOURNAL_TABS.size():
		ui._dispatch(["book_tab",i])
		await sample("page_"+str(i))
		expect(ui.hit_zones.any(func(z):return z.action==["panel",""]),"return action "+str(i))
		if i==5:
			ui._key(KEY_DOWN,true)
			await sample("food_2")
			expect(ui.journal_page==1 and info.book.food.size()==17,"17 matching recipes")
			ui._key(KEY_DOWN,true)
			await sample("food_3")
			expect(ui.journal_page==2 and ui.journal_limit==2,"third food page")
		if i==2:
			for id in ["old","rail","mall","airport","site","crash"]:
				ui._dispatch(["task_pin",id])
				tick()
				expect(info.city.waypoint!=null,"pin "+id)
				tick([["waypoint",null]])
	ui._key(KEY_J,true)
	tick()
	expect(info.mode=="play" and not ui.panel,"journal resumes")
	tick([["inspect","caught",12.0]],47)
	expect(info.check.caught and is_equal_approx(info.check.gut,12.0),"last portion preserved during catch")
	tick([["rebel"]])
	expect(not info.check.caught and info.check.escapes==1,"successful near-boundary struggle")
	tick([["inspect","finish",149950]])
	await sample("claims")
	await check_badge_return()
	var record_drop=info.book.report.bestDrop.total
	expect(record_drop>0 and info.book.history.best.drop.value==record_drop,"actual loss becomes the record")
	ui._dispatch(["report_tab",3])
	await sample("claims_incidents")
	ui._dispatch(["chain_page",info.book.report.bestDrop.id])
	await sample("claims_chain")
	ui._key(KEY_ESCAPE,true)
	expect(ui.claim_tab==3 and ui.panel=="","return to incidents")
	outcome("journal, controller-independent input and low claim")
	tick([["again",true]])
	tick([["hero","hamster"],["start","airport"]])
	expect(info.check.hero=="hamster","hero selection")
	tick([["inspect","airport"],["inspect","stash"],["inspect","caught",12.45]],25)
	expect(info.check.caught and info.check.gut>=12.44,"fractional portion")
	tick([["rebel"]])
	expect(info.check.escapes==1,"reserve rescue")
	tick([["inspect","finish",150000]])
	await sample("claims_high")
	expect(info.book.history.best.drop.value==record_drop,"personal record retained")
	tick([["again",false]])
	tick([["inspect","airport"]])
	expect(info.check.hero=="hamster" and info.check.loss==0 and not info.check.pouch,"retry clears run only")
	tick([["inspect","caught",0.01]],10)
	tick([["rebel"]])
	expect(not info.check.caught and info.check.escapes==1 and info.check.gut==0,"last fraction rescues the player")
	tick([["inspect","caught",0.0]],10)
	tick([["rebel"]])
	expect(info.check.caught and info.check.escapes==1,"empty gut cannot rescue the player")
	tick([["inspect","finish"]])
	tick([["again",true]])
	tick([["hero","capybara"],["start","home"]])
	expect(info.check.hero=="capybara","heavy hero")
	outcome("QTE, insurance and airport retry")
	tick([["inspect","mall"]])
	expect(info.physics.dynamic.any(func(a):return a[1]=="shopping"),"shopping cart in Jolt")
	await sample("mall")
	tick([["inspect","mallExit"]])
	tick([["inspect","site"]])
	await sample("site")
	tick([["inspect","response"]])
	tick([["inspect","section"]])
	await sample("section")
	tick([["inspect","collapse"]])
	tick([["inspect","rail"]])
	outcome("mall, worksite, municipal response and metro")
	tick([["inspect","releaseCart"]])
	var trolley_id=int(info.check.cart_id)
	expect(world.bodies.has(trolley_id),"selected luggage trolley exported")
	var position=world.bodies[trolley_id].position if world.bodies.has(trolley_id) else Vector3.ZERO
	var displacement=0.
	for i in 93:
		await physics_frame
		# A cart can be destroyed by the very collision we want to verify.
		# Observe the selected body before syncing the contact back to JS.
		if world.bodies.has(trolley_id):
			var delta=world.bodies[trolley_id].position-position
			displacement=maxf(displacement,Vector2(delta.x,delta.z).length())
		tick()
	expect(displacement>.18,"physical impulse moves trolley in the floor plane, %s m"%displacement)
	tick([["inspect","impact"]])
	outcome("Jolt carts and fixture damage")
	for i in 2:
		await check_boarding(i)
	outcome("boarding, seats")
	await check_impact(1)
	for id in ["old","rail","mall","airport","site","crash"]:
		expect(info.book.history.districts.has(id),"saved district badge "+id)
	var archive=info.book.history.duplicate(true)
	expect(archive.rounds==4 and archive.known.size()==34,"profile saved")
	tick([["again",false]])
	tick([["inspect","verifyRestart"]])
	frame_time=.032
	tick([["inspect","drum",0]],125)
	tick([["inspect","drum",1]])
	outcome("oil drum chain")
	frame_time=1./60.
	if capture:
		await compare_effects()
	var total=info.check.count
	runtime.shutdown()
	runtime.queue_free()
	await process_frame
	boot(prefs)
	expect(info.mode=="title" and info.book.history==archive,"reload profile in a fresh runtime")
	expect(info.book.newBadges.is_empty() and info.book.badges.all(func(a):return not a.fresh),"no repeat awards after relaunch")
	ui._dispatch(["panel","badges"])
	ui._dispatch(["badge_group",4])
	await sample("badges_saved")
	ui._key(KEY_ESCAPE,true)
	total+=info.check.count
	runtime.shutdown()
	runtime.queue_free()
	await process_frame
	var legacy={"stamps":58,"tasks":10,"known":["slip","checkin","checkin","missing"],
		"districts":["old","crash","old","missing"],"unlocked":["menu","menu","missing"]}
	boot({"tide.casebook.v1":JSON.stringify(legacy)})
	var migrated=info.book.history
	expect(migrated.stamps==58 and migrated.tasks==10 and migrated.known.size()==2 and migrated.districts.size()==2,"legacy history sanitized without stamp rewards")
	expect(migrated.unlocked.size()==5 and ["menu","first","ten","district.old","district.crash"].all(func(id):return migrated.unlocked.has(id)),"restore supported legacy milestones only")
	expect(info.book.newBadges.is_empty() and JSON.parse_string(prefs["tide.casebook.v1"])==migrated,"migration persisted without a notification")
	outcome("achievements, relaunch and legacy casebook")
	await finish_checks(total)

func check_boarding(i):
	tick([["inspect","board",i]],24)
	await sample("cabin_"+str(i))
	tick([["key","KeyE",true],["key","KeyE",false]],27)
	tick([["inspect","unseat"]])

func pilot_frame(_label: String=""):
	pass

func choose_key(index: int) -> Array:
	var result=[]
	var steps=(index-int(info.check.air.chosen)+4)%4
	for n in steps:
		result.append(["key","ArrowRight",true])
		result.append(["key","ArrowRight",false])
	result.append(["interact"])
	return result

func fly_plane(gate: int, safe: bool, archive: bool):
	var before=frame_time
	frame_time=1./32.
	tick([["inspect","pilotSetup",gate]],10)
	if not info.check.has("air"):
		expect(false,"prepare flight")
		frame_time=before
		return
	await sample("deck_door")
	tick([["interact"]],22)
	tick([["inspect","cab"]],8)
	tick([["interact"]],12)
	expect(info.check.air.missing and not info.check.air.stage,"no operation without pages")
	await sample("missing_pages")
	for i in 4:
		tick([["inspect","paper",i]],11)
		var focus=info.check.air.focus
		tick([["key","KeyE",true],["key","KeyE",false]],11)
		expect(info.check.air.pages.size()==i+1,"read distinct page %d via E, focus %s"%[i+1,focus])
		if not safe:
			await sample("note_"+str(i))
	tick([["key","ArrowUp",true],["key","ArrowUp",false]])
	expect(info.check.air.reading=="R5","review first collected sheet")
	tick([["key","ArrowDown",true],["key","ArrowDown",false]])
	expect(not info.check.air.reading,"close notes without leaving")
	tick([["inspect","cab"]],11)
	await sample("cockpit")
	if archive:
		tick([["inspect","trackFlight"]])
	ui._key(KEY_E,true)
	tick([],12)
	for hold in 12:
		ui._key(KEY_E,true,true)
		tick()
	ui._key(KEY_E,false)
	expect(info.check.air.stage=="panel","held interact opens the dashboard once")
	if info.check.air.stage!="panel":
		frame_time=before
		return
	tick(choose_key(0),11)
	expect(info.check.air.stage=="panel" and info.check.air.available,"wrong order leaves aircraft in place")
	tick([["key","Enter",true],["key","Enter",false]],10)
	expect(not info.check.air.stage,"leave panel to search for notes")
	tick([["interact"]],10)
	var captured={}
	var wrong_takeoff=false
	var held_turn=false
	var hold_for=0
	var early=false
	var duplicate=false
	var bad_press=-99.
	var log_tag="safe" if safe else "crash"
	var stalled=0
	# Reserve time for the preceding service to clear the runway and for
	# the normal approach to the gate after an aborted first roll.
	for i in (4352 if safe else 3400):
		if halted or info.mode=="over" or not info.check.air.stage:
			break
		var a=info.check.air
		var phase=a.stage
		var events=[]
		var label=""
		if phase not in captured and (phase!="air" or a.y>10.) and (phase!="bridge" or a.age>.72):
			captured[phase]=true
			label="aircraft_"+phase
			if not safe:
				await sample(label)
			if phase=="taxi":
				tick([["pause",true]])
				var frozen=info.time
				tick([],4)
				expect(info.mode=="pause" and info.time==frozen,"taxi pauses")
				tick([["pause",false]])
			if phase=="burning" and archive:
				var flames=info.physics.fires.filter(func(row):return row[0]<0)
				expect(flames.size()==5 and flames.all(func(row):return row[2]>=.03 and row[2]<15.),"wreck fires anchored to airframe")
		match phase:
			"panel":
				if a.age>.92:
					events=choose_key(1)
			"bridge":
				if not early and a.age>.41:
					early=true
					events=choose_key(3)
			"stand":
				if a.age>.61:
					events=choose_key(3)
			"idle":
				if a.age>.54:
					events=choose_key(0)
			"taxi":
				if a.age<.71:
					expect(a.go==0.,"stationary until given throttle")
				else:
					events.append(["key","KeyW",true])
					if a.steer and a.speed<.01 and not a.waiting and not held_turn:
						hold_for+=1
						held_turn=hold_for>=11
					events.append(["key","KeyD",held_turn and a.steer])
			"runway":
				events.append(["key","KeyD",false])
				events.append(["key","KeyW",true])
				if not wrong_takeoff and a.speed<20.:
					wrong_takeoff=true
					events.append_array(choose_key(2))
				if a.speed>23.5 and (not safe or "retry" in captured):
					events.append_array(choose_key(2))
			"lift":
				events.append(["key","KeyW",false])
			"air":
				if safe and a.age>1.36 and a.y>10. and bad_press<0.:
					bad_press=a.time
					events=choose_key((int(a.chosen)+1)%4)
				elif not safe and a.age>1.36 and a.y>10. and a.time-bad_press>.65:
					bad_press=a.time
					if a.pranks==1 and not duplicate:
						events=choose_key(int(a.chosen))
						duplicate=true
					else:
						events=choose_key((int(a.chosen)+1)%4)
		if a.waiting:
			stalled+=1
		if not safe:
			await pilot_frame(label)
		tick(events)
		if early and phase=="bridge" and info.check.air.stage not in ["bridge","stand"]:
			expect(false,"cannot start before detachment")
		if phase=="air" and duplicate and absf(a.time-bad_press)<.001 and int(a.pranks)==1 and events.size()==1:
			expect(info.check.air.pranks==1,"same button is not repeated mischief")
		if phase in ["panel","pull","bridge","stand","power","idle","taxi","runway","retry","lift"]:
			if info.check.air.pranks!=0 or info.hud.lives==0:
				expect(false,"no accident from ground inputs")
				break
	print("[FLIGHT] ",log_tag," ",captured.keys()," waited ",stalled," last ",info.check.air)
	expect(held_turn and wrong_takeoff and captured.has_all(["pull","bridge","stand","power","idle","taxi","runway","lift","air"]),"ordered ground controls and liftoff")
	if safe:
		expect(bad_press>0. and "home" in captured,"one accidental airborne press still returns safely")
		expect(captured.has_all(["retry","landed","home","park","docking"]),"missed window retried and normal landing returns to gate")
	else:
		expect(duplicate and captured.has_all(["fall","crash","burning"]),"deliberate airborne mischief and full impact")
	tick([["inspect","finishFlight",safe]])
	frame_time=before

func check_impact(gate):
	await fly_plane(gate,false,true)
	tick([["inspect","land"]])
	expect(info.mode=="over" and info.result.entry.k=="airCrash" and info.hud.lives==0,"fatal impact closes the round")
	await sample("crash_result")
	expect(ui.hit_zones.any(func(z):return z.action==["panel","badges"]),"new badge shortcut on final report")
	var claim=info.result.entry.duplicate(true)
	ui.pad._menu_button(JOY_BUTTON_Y)
	await sample("badges_crash")
	expect(ui.panel=="badges" and recent_awards() and info.book.newBadges.has("单程票") and ui.badge_sheets[ui.badge_page].rows.any(func(b):return b.id=="link.crash"),"fatal challenge visible in recent awards")
	ui._key(KEY_ESCAPE,true)
	await sample("crash_return")
	expect(not ui.panel and info.result.entry==claim,"viewing awards leaves claim unchanged")
	expect(ui.hit_zones.any(func(z):return z.action==["panel","aftermath"]),"view crash site from report")
	ui._dispatch(["panel","aftermath"])
	await sample("aftermath")
	var back=ui.hit_zones[0].rect
	expect(Rect2(Vector2.ZERO,ui.size).encloses(Rect2(ui.ui_origin+back.position*ui.factor,back.size*ui.factor)),"back button fully on screen")
	ui._key(KEY_ESCAPE,true)
	expect(ui.panel=="" and info.mode=="over","return without a second settlement")
	outcome("cockpit, takeoff, fatal explosion and records")

func finish_checks(total):
	runtime.shutdown()
	runtime.queue_free()
	ui.queue_free()
	world.queue_free()
	stage.queue_free()
	await process_frame
	if failures:
		print("[FAIL] ",failures," failures")
	else:
		print("[PASS] gameplay checks, ",total+assertions," assertions")
	quit(1 if failures else 0)

func compare_effects():
	for sample_name in ["pile","wreck","road","engine"]:
		tick([["inspect","inspectFX",sample_name]],6)
		await sample(sample_name+"_start")
		tick([],13)
		await sample(sample_name+"_flash")
		tick([],21)
		await sample(sample_name+"_smoke")
		tick([],29)
		await sample(sample_name+"_fade")
		if sample_name=="engine":
			frame_time=.032
			tick([],185)
			tick([["inspect","revisit",0]],3)
			tick([["inspect","revisit",1]],8)
			tick([["inspect","revisit",2]])
			await sample("engine_ground")
			frame_time=1./60.
