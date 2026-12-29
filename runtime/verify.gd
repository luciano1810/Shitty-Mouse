extends Node
## Only loaded by editor runs with an explicit --verify or --benchmark.
const PLACES=["home","oldstreet","downtown","qilou","mall","airport","terminal","runway","nightRain","nightRain6","harbour","harbourMall"]
const REALISTIC_SCENARIOS=["traverse_oldtown","traverse_downtown","streaming_load","explosion_chain","night_rain_pursuit","harbour_coast"]
var game
var bench=false
var realistic_bench=false
var city_route=false
var blast_route=false
var blast_visual=false
var blast_all_frames=false
var blast_start_usec=0
var blast_ready_ms=0
var bench_frames=180
var bench_all_measurements=[]
var bench_peak_fires=0
var bench_peak_debris=0
var bench_peak_cards=0
var visual_review=false
var runway_review=false
var streets_only=false
var harbour_only=false
var transfer_only=false
var services_only=false
var profile_places=PLACES
var destruction=false
var blast_frames=[]
var peak_fires=0
var peak_debris=0
var peak_rigid=0
var peak_flecks=0
var peak_new_rigid=0
var previous_rigid={}
var peak_cards=0
var observed_effects={}
# Destruction route keeps a per-frame cost breakdown for remeasurement.
var frame_log=[]
var frame_measure=false
var ui_review=false
var map_review=false
var award={}
var elapsed=0
var previous=0
var measurements=[]
var metric_names=["frame","runtime","update","submit","render_js","submit_js","bridge_cpp","cold_upload","snapshot_json","JoltSceneSync","stage","interface","draw_calls","primitives","residentGpuMiB","gpuMs","renderCpuMs"]
var scenarios=[]
var out_dir="res://verification/"
var snaps=[]
var failures=[]
var requests=[]
var checks=[]
var captured={}
var warmup=18
var samples=52
var previous_scene=-1
var overhead=0.
var diag_size=Vector2i(1280,800)

func setup(source,profiling: bool) -> void:
	game=source
	bench=profiling
	transfer_only=not bench and OS.get_cmdline_user_args().has("--harbour-return")
	services_only=not bench and OS.get_cmdline_user_args().has("--harbour-services")
	harbour_only=transfer_only or services_only or (not bench and OS.get_cmdline_user_args().has("--harbour-only"))
	if services_only:
		out_dir+="harbour/services/"
	elif transfer_only:
		out_dir+="harbour/return/"
	elif harbour_only:
		out_dir+="harbour/"
	streets_only=not bench and OS.get_cmdline_user_args().has("--streets-only")
	if streets_only:
		out_dir+="streets/"
	destruction=not bench and OS.get_cmdline_user_args().has("--destruction")
	if destruction:
		out_dir+="destruction/"
	ui_review=not bench and OS.get_cmdline_user_args().has("--ui")
	if ui_review:
		out_dir+="ui-r4/"
		map_review=OS.get_cmdline_user_args().has("--map-only")
	if OS.get_cmdline_user_args().has("--detailed"):
		warmup=48
		samples=240
		bench_frames=240
	if bench:
		visual_review=OS.get_cmdline_user_args().has("--visual-review")
		if visual_review:
			profile_places=["home","stairs","oldstreet","downtown","mall","seafront","airport","terminal","station","runway","nightRain","nightRain6"]
		runway_review=not visual_review and OS.get_cmdline_user_args().has("--runway-only")
		var harbour_bench=OS.get_cmdline_user_args().has("--harbour-only")
		var legacy_bench=OS.get_cmdline_user_args().has("--legacy-bench")
		if harbour_bench:
			profile_places=["harbour","harbourMall","skyGarden"]
			out_dir+="harbour/profile/"
		elif runway_review:
			profile_places=["runway"]
			out_dir+="runway-review/"
		elif not visual_review and not legacy_bench:
			realistic_bench=true
			blast_route=OS.get_cmdline_user_args().has("--blast-route")
			blast_visual=blast_route and OS.get_cmdline_user_args().has("--blast-visual")
			blast_all_frames=blast_visual and OS.get_cmdline_user_args().has("--blast-all-frames")
			city_route=blast_route or OS.get_cmdline_user_args().has("--city-route")
			if city_route:
				bench_frames=300
				profile_places=["traverse_oldtown","traverse_downtown","newbay_transfer","marina","streaming_load",
					"partial","revisit","explosion_chain","night_rain_pursuit"]
				if blast_route:
					bench_frames=360
					profile_places=["city_blast"]
				metric_names.append_array(["bodies","awake_rigid","static_parts","physics_process_ms","submitted_triangles","surface_compilations"])
			else:
				profile_places=REALISTIC_SCENARIOS
			out_dir+="profile/"
		else:
			out_dir+= "realism/" if visual_review else "profile/"
		if not visual_review and OS.get_cmdline_user_args().has("--uncapped") and DisplayServer.get_name()!="headless":
			DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
			Engine.max_fps = 0
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(out_dir))

func sample(label: String) -> void:
	if transfer_only or DisplayServer.get_name()=="headless":
		return
	if OS.get_environment("TIDE_SKIP_CAPTURE")=="1":
		return
	snaps.append(label)
	if destruction and not frame_log.is_empty() and frame_log[-1][0]==elapsed:
		frame_log[-1][18]=1
	await RenderingServer.frame_post_draw
	var err=get_viewport().get_texture().get_image().save_png(out_dir+label+".png")
	if err!=OK:
		failures.append("snapshot "+label)

func run_cmd(list: Array) -> void:
	for entry in list:
		game.enqueue(entry)

# Exercise the input path against the zones from the previous draw. Work
# with a draft so the capture run never writes to the player's preferences.
func review_graphics() -> void:
	var ui=game.interface
	var center=ui.ui_origin+Vector2(950,550)*ui.factor
	match elapsed:
		3,4,5: ui._key([KEY_2,KEY_3,KEY_1][elapsed-3],true)
		6:
			ui.open_notebook("settings")
			ui.queue_redraw()
		7:
			ui._wheel(3.5,center)
			expect(is_equal_approx(ui.video_scroll,3.5*ui.VIDEO_ROW_HEIGHT),"Wheel over quality settings")
		8:
			ui._key(KEY_PAGEDOWN,true)
			expect(ui.video_scroll>7.*ui.VIDEO_ROW_HEIGHT,"Keyboard page down")
		9:
			var start=ui.ui_origin+ui.video_thumb().get_center()*ui.factor
			var finish=start+Vector2(0,300)*ui.factor
			ui._down(start,0,-1)
			ui._motion(finish,finish-start,-1)
			ui._up(finish,0,-1)
			expect(is_equal_approx(ui.video_scroll,ui.video_limit()),"Drag scrollbar to bottom")
		10:
			var pos=ui.ui_origin+Vector2(825,682)*ui.factor
			ui._down(pos,0,-1)
			ui._up(pos,0,-1)
			expect(is_equal_approx(ui.draft.contrast,.8),"Edit scrolled row")
			ui._key(KEY_HOME,true)
			expect(is_zero_approx(ui.video_scroll),"Keyboard home")
		11:
			ui._down(center,0,2)
			ui._motion(center-Vector2(0,200),Vector2(0,-200),2)
			ui._up(center-Vector2(0,200),0,2)
			expect(ui.video_scroll>0 and ui.draft.fx==ui.before.fx,"Swipe without editing")
			ui._dispatch(["display_tab",1])
			expect(is_zero_approx(ui.video_scroll),"Scroll position reset on tab change")
		12:
			ui._key(KEY_ESCAPE,true)
			expect(ui.video.contrast==ui.before.contrast,"Discard graphics draft")

# Use the same edit and apply handlers as the notebook. In review mode
# apply_display skips host window changes and never writes user settings.
func apply_review_options(place: String) -> void:
	var ui=game.interface
	ui.open_notebook("settings")
	ui._dispatch(["reset_video"])
	var edits={"dynamic":false}
	match place:
		"home":
			edits.merge({"mode":1,"res":2,"limit":1,"sync":false,"fur":2})
		"stairs":
			edits.merge({"aa":2,"shadow":1,"bloom":false,"ssao":false,"ssr":false,"lens":false,"motion_blur":0,"fog":false,"fur":0})
		"oldstreet":
			edits.merge({"fx":0,"shadow_range":3,"ssr_quality":3,"ssao_quality":3})
		"mall":
			edits.merge({"color_saturation":1.05,"contrast":1.05,"exposure":.95})
		"airport":
			edits.scale=80
		"terminal":
			edits.merge({"aa":3,"scale":75,"ssil":true,"sharpness":.72})
		"runway":
			edits.merge({"aa":1,"scale":85,"ssr":false,"outline":false,"shadow_range":1})
	for k in edits:
		ui._dispatch(["edit",k,edits[k]])
	ui._dispatch(["apply"])
	expect(edits.keys().all(func(k):return k=="dynamic" or game.stage.graphics.get(k)==edits[k]),"Menu applied in "+place)

func before_frame() -> void:
	elapsed+=1
	if (streets_only or harbour_only) and elapsed<=12:
		match elapsed:
			1: game.enqueue(["hero","rat"])
			3: game.enqueue(["start","home"])
			5:
				game.interface.visible=false
				game.enqueue(["inspect","safe"])
			12:
				elapsed=HUB_START if harbour_only else road_start
				if services_only:
					elapsed=hub_tail+24
					game.enqueue(["inspect","weather","clear",15.4])
		if elapsed<(HUB_START if harbour_only else road_start):
			return
	if destruction:
		demolition_command()
		return
	if ui_review:
		ui_command()
		return
	if not bench:
		exercise()
		return
	if visual_review and elapsed<=12:
		review_graphics()
		return
	var begin=13 if visual_review else 4
	if elapsed<begin:
		return
	if elapsed==begin:
		if realistic_bench:
			run_cmd([["inspect","bench","init"],["start"]])
		else:
			game.enqueue(["start"])
		return
	var i=elapsed-begin-1
	if i<0:
		return
	if realistic_bench:
		var cycle=bench_frames+2
		var index=int(i/cycle)
		var t=i%cycle
		if index>=profile_places.size():
			return
		var name: String=profile_places[index]
		if blast_route and t<=bench_frames:
			# Include this step's simulation and draw in the same interval.
			# Close the last interval before issuing any commands for the next step.
			var now=Time.get_ticks_usec()
			if t>0:
				measurements[-1][0]=(now-blast_start_usec)*.001
			else:
				blast_ready_ms=Time.get_ticks_msec()-game.cold_start
			blast_start_usec=now
			if t==bench_frames:
				stats(name)
		if t==0:
			previous_scene=index
			bench_peak_fires=0
			bench_peak_debris=0
			bench_peak_cards=0
			run_cmd([["key","KeyW",false],["key","ShiftLeft",false],["inspect","bench","start",name]])
			if name=="traverse_oldtown":
				run_cmd([["key","ShiftLeft",true],["key","KeyW",true]])
		elif t<bench_frames:
			game.enqueue(["inspect","bench","step",name,t,bench_frames])
		elif t==bench_frames:
			run_cmd([["key","KeyW",false],["key","ShiftLeft",false]])
		return
	var cycle=warmup+samples
	var index=int(i/cycle)
	var t=i%cycle
	if index>=profile_places.size():
		# Use a separate shot after the measured frames. The overhead view
		# must never change the azimuth or timing in the runway profile.
		if runway_review and t==0:
			game.interface.visible=false
			run_cmd([["inspect","quay",933,397],["inspect","lens","marina"]])
		return
	if t==0:
		previous_scene=index
		run_cmd([["key","KeyW",false],["inspect","scene",profile_places[index]]])
		if visual_review:
			var place=profile_places[index]
			if place=="downtown" or place.begins_with("nightRain"):
				# scene() already placed the camera at the relocated tower's frontage.
				game.enqueue(["inspect","view",3.48,.18])
			if place=="runway":
				game.enqueue(["inspect","view",.59,.195])
			apply_review_options(place)
	if visual_review and t==warmup-1 and profile_places[index] in ["stairs","seafront","station"]:
		game.enqueue(["inspect","lens","off"])
	if t==warmup:
		game.enqueue(["key","KeyW",true])
	if t==warmup+int(samples/2):
		game.enqueue(["key","KeyW",false])
	if t>=warmup:
		game.enqueue(["inspect","turn",TAU*(t-warmup)/samples])

func _summarize_rows(rows: Array) -> Dictionary:
	var report: Dictionary={}
	var n: int=rows.size()
	report["frames"]=n
	if n==0:
		return report
	for i in metric_names.size():
		var values=rows.map(func(item):return float(item[i]))
		values.sort()
		var mean: float=values.reduce(func(total,value):return total+value,0.)/float(n)
		var entry: Dictionary={"mean":snappedf(mean,.01),
			"p50":snappedf(values[floori(n*.50)],.01),
			"p95":snappedf(values[mini(n-1,floori(n*.95))],.01),
			"p99":snappedf(values[mini(n-1,floori(n*.99))],.01),
			"max":snappedf(values[-1],.01)}
		if i==0:
			var variance: float=0.0
			for v in values:
				variance+=(v-mean)*(v-mean)
			entry["std"]=snappedf(sqrt(variance/float(n)),.01)
		report[metric_names[i]]=entry
	var fvals: Array=rows.map(func(item):return float(item[0]))
	fvals.sort()
	var mean_ms: float=report.frame.mean
	report["fps"]=snappedf(1000./maxf(.001,mean_ms),.1)
	report["fps_p95"]=snappedf(1000./maxf(.001,float(report.frame.p95)),.1)
	var low1_start: int=maxi(0,floori(n*.99))
	var low1_sum: float=0.0
	for k in range(low1_start,n): low1_sum+=fvals[k]
	var low1_ms: float=low1_sum/float(maxi(1,n-low1_start))
	report["fps_1pct_low"]=snappedf(1000./maxf(.001,low1_ms),.1)
	report["fps_0_1pct_low"]=snappedf(1000./maxf(.001,float(fvals[-1])),.1)
	var over16: int=0
	var over25: int=0
	var over33: int=0
	var over50: int=0
	var over100: int=0
	for v in fvals:
		if v>16.67: over16+=1
		if v>25.0: over25+=1
		if v>33.33: over33+=1
		if v>50.0: over50+=1
		if v>100.0: over100+=1
	report["hitches"]={
		"over_16_7ms":over16,"over_25ms":over25,"over_33_3ms":over33,"over_50ms":over50,"over_100ms":over100,
		"pct_over_16_7ms":snappedf(100.*float(over16)/float(n),.1),
		"pct_over_33_3ms":snappedf(100.*float(over33)/float(n),.1)
	}
	return report

func stats(place: String) -> void:
	var report=_summarize_rows(measurements)
	report["place"]=place
	report["entryNativeMs"]=snappedf(overhead,.01)
	report["counters"]=game.runtime.metrics()
	report["where"]=game.snapshot.hud.player
	report["quality"]=game.snapshot.quality
	report["scale"]=game.snapshot.scale
	report["render_scale"]=get_viewport().scaling_3d_scale
	report["scaling_mode"]=get_viewport().scaling_3d_mode
	report["ssr"]=game.stage.env.ssr_enabled
	report["ssil"]=game.stage.env.ssil_enabled
	if realistic_bench:
		report["distance_m"]=game.snapshot.check.get("benchDist",0.0)
		report["peak_fires"]=bench_peak_fires
		report["peak_debris"]=bench_peak_debris
		report["peak_cards"]=bench_peak_cards
		report["sub_prof"]=game.snapshot.check.get("prof",{})
		report["tri_sample"]=game.snapshot.check.get("triSample",{})
		if city_route:
			report["fields"]=metric_names
			report["samples"]=measurements.duplicate()
			report["graphics"]=game.stage.graphics.duplicate(true)
			report["msaa"]=get_viewport().msaa_3d
			report["screen_aa"]=get_viewport().screen_space_aa
			report["ssao"]=game.stage.env.ssao_enabled
			report["glow"]=game.stage.env.glow_enabled
			var state={}
			for field in ["building","level","damage","loss","ruined","fires","blasts","seed","counts"]:
				if game.snapshot.check.has(field):
					state[field]=game.snapshot.check[field]
			report["state"]=state
			if blast_route:
				report["blast_frames"]=blast_frames
				report["ready_ms"]=blast_ready_ms
			report["mode"]=game.snapshot.mode
			report["time"]=game.snapshot.time
		bench_all_measurements.append_array(measurements)
	if visual_review and game.stage.forward_plus:
		var mode=report.scaling_mode
		var detail=game.snapshot.check.graphics
		var env=game.stage.env
		report["graphics"]=detail
		if place=="home":
			expect(detail.fur==2 and detail.finishes.has("18"),"High fur strands submitted")
			expect(detail.finishes.has("24"),"Mixed material geometry submitted")
			expect(not detail.dynamic and game.stage.ink_edges.visible,"Fixed resolution and outlines")
		elif place=="stairs":
			expect(get_viewport().msaa_3d==Viewport.MSAA_4X and not env.ssao_enabled and not env.glow_enabled,"MSAA, SSAO and glow")
			expect(not env.fog_enabled and not game.stage.lens.visible and not detail.finishes.has("18"),"Fog, lens and fur disabled")
			expect(game.stage.sunlight.directional_shadow_mode==DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS,"Shadow quality")
		elif place=="oldstreet":
			expect(detail.fx==0 and game.physics_world.particle_quality==0 and is_equal_approx(detail.weather,.5),"Particle setting reaches weather and physics")
			expect(detail.range==3 and game.stage.sunlight.directional_shadow_max_distance==64.,"Shadow caster and camera ranges")
			expect(env.ssr_max_steps==56 and env.ssao_enabled and env.glow_enabled,"Reflection steps and lighting restored")
		elif place=="mall":
			var baseline=1.075+.075*game.last_world.room+.055*game.last_world.dusk
			expect(is_equal_approx(env.adjustment_saturation,1.22*1.05) and is_equal_approx(env.adjustment_contrast,1.05*1.05) and is_equal_approx(env.tonemap_exposure,baseline*.95),"Color and exposure")
		if place=="terminal":
			expect(mode==Viewport.SCALING_3D_MODE_FSR2 and is_equal_approx(report.render_scale,.75) and report.ssil,"FSR 2.2 / SSIL")
			expect(is_equal_approx(get_viewport().fsr_sharpness,.28),"FSR sharpness")
		elif place=="runway":
			expect(mode==Viewport.SCALING_3D_MODE_BILINEAR and get_viewport().screen_space_aa==Viewport.SCREEN_SPACE_AA_FXAA and not report.ssr,"FXAA fallback")
			expect(not game.stage.ink_edges.visible and game.stage.sunlight.directional_shadow_max_distance==32.,"Outline and shadow distance")
		elif place=="airport":
			expect(mode==Viewport.SCALING_3D_MODE_BILINEAR and get_viewport().screen_space_aa==Viewport.SCREEN_SPACE_AA_FXAA and report.render_scale<1. and not report.ssr,"Crisp cartoon FXAA scaling")
	report["weather"]=game.snapshot.weather
	report["mobility"]=game.snapshot.check.physics
	report["physics"]=game.physics_world.metrics()
	report["pursuit"]=game.snapshot.hud.level
	scenarios.append(report)
	measurements.clear()
	print("[Tide] perf ",place," ",report.fps," FPS (1%low ",report.fps_1pct_low,") frame ",report.frame," rt ",report.runtime.mean," upd ",report.update.mean," rjs ",report.render_js.mean," sjs ",report.submit_js.mean," cpp ",report.bridge_cpp.mean," gpu ",report.gpuMs.mean," draws ",report.draw_calls.mean," tris ",report.primitives.mean," >16.7ms ",report.hitches.over_16_7ms," >33ms ",report.hitches.over_33_3ms)

func _awake_bodies() -> int:
	var active := 0
	for id in game.physics_world.bodies:
		var actor = game.physics_world.bodies[id]
		if not actor.freeze and not actor.sleeping:
			active += 1
	for part in game.physics_world.fx.debris:
		if not part.node.freeze and not part.node.sleeping:
			active += 1
	return active

func _collect_measurement(ms: float) -> Array:
	var times=game.snapshot.check.get("times",[])
	var t_upd: float=float(times[0]) if times.size()>0 else 0.0
	var t_sub: float=float(times[1]) if times.size()>1 else 0.0
	var t_rjs: float=float(times[2]) if times.size()>2 else 0.0
	var t_sjs: float=float(times[3]) if times.size()>3 else 0.0
	var t_cpp: float=float(times[4]) if times.size()>4 else 0.0
	var t_cold: float=float(times[5]) if times.size()>5 else 0.0
	var t_snap: float=float(times[6]) if times.size()>6 else 0.0
	var row=[ms,game.render_ms,t_upd,t_sub,t_rjs,t_sjs,t_cpp,t_cold,t_snap,game.dynamics_ms,game.environment_ms,game.ui_ms,
		RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME),
		RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME),
		RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)/1048576.,
		RenderingServer.viewport_get_measured_render_time_gpu(get_viewport().get_viewport_rid()),
		RenderingServer.viewport_get_measured_render_time_cpu(get_viewport().get_viewport_rid())+RenderingServer.get_frame_setup_time_cpu()]
	if city_route:
		row.append_array([game.physics_world.bodies.size(),_awake_bodies(),
			game.physics_world.shapes.size(),1000.0*Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS),
			game.snapshot.check.get("triangles",0),
			RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_SURFACE)])
	return row

func after_frame() -> void:
	if (streets_only and elapsed<road_start) or (harbour_only and elapsed<HUB_START):
		return
	if destruction:
		profile_destruction()
		demolition_observe()
		return
	var now=Time.get_ticks_usec()
	var ms=(now-previous)*.001
	previous=now
	if ui_review:
		ui_observe()
		return
	if visual_review and elapsed<=12:
		var labels={2:"title",3:"capybara",4:"hamster",6:"settings",7:"settings-mid",9:"settings-bottom",11:"display"}
		if labels.has(elapsed):
			sample(labels[elapsed])
		return
	if elapsed==2 and not realistic_bench:
		sample("title")
	if not bench:
		observation()
		return
	var i=elapsed-(14 if visual_review else 5)
	if i<0:
		return
	if realistic_bench:
		var span=bench_frames+2
		var index=int(i/span)
		var t=i%span
		if index>=profile_places.size():
			finish()
			return
		if t==0:
			overhead=game.render_ms
			RenderingServer.viewport_set_measure_render_time(get_viewport().get_viewport_rid(),true)
		if t<bench_frames:
			measurements.append(_collect_measurement(ms))
			if blast_route:
				for event in game.snapshot.physics.effects:
					if event[0]=="blast":
						blast_frames.append(t)
				if blast_visual and (blast_all_frames or t in [40,60,66,85,165,171,190,270,276,295,359]):
					sample("city_blast_%03d"%t)
			var fx=game.physics_world.fx if game.physics_world else null
			if fx:
				bench_peak_fires=maxi(bench_peak_fires,fx.fires.size())
				bench_peak_debris=maxi(bench_peak_debris,fx.debris.size()+fx.flecks.size())
				bench_peak_cards=maxi(bench_peak_cards,fx.cards.visible_instance_count)
		if not blast_route and t==bench_frames-1:
			stats(profile_places[index])
		if t==bench_frames and not blast_route:
			sample(profile_places[index])
		return
	var span=warmup+samples
	var index=int(i/span)
	var t=i%span
	if index>=profile_places.size():
		if runway_review and t<16:
			if t==11:
				sample("marina_aerial")
			return
		finish()
		return
	if t==0:
		overhead=game.render_ms
		RenderingServer.viewport_set_measure_render_time(get_viewport().get_viewport_rid(),true)
	if t==warmup-6:
		sample(profile_places[index])
	if visual_review and t==warmup+int(samples*.75):
		sample(profile_places[index]+"-turn")
	if t>=warmup:
		measurements.append(_collect_measurement(ms))
	if t==span-1:
		stats(profile_places[index])

func finish() -> void:
	game.halted=true
	var root={"captures":snaps,"checks":checks,"observations":captured,"failures":failures,"profiles":scenarios,"warnings":game.reported_warnings,"display":DisplayServer.get_name(),"resolution":str(game.input_size),"physics":game.physics_world.metrics() if game.physics_world else {},"elapsed_ms":Time.get_ticks_msec()-game.cold_start,"engine":Engine.get_version_info().string}
	if city_route:
		var device=RenderingServer.get_rendering_device()
		root["device"]={"cpu":OS.get_processor_name(),"gpu":device.get_device_name() if device else "",
			"driver":RenderingServer.get_current_rendering_driver_name() if device else "",
			"method":RenderingServer.get_current_rendering_method() if device else "headless"}
	if realistic_bench and not bench_all_measurements.is_empty():
		var summary=_summarize_rows(bench_all_measurements)
		root["summary"]=summary
		print("[Tide] SUMMARY ",summary.fps," FPS (1%low ",summary.fps_1pct_low,", 0.1%low ",summary.fps_0_1pct_low,") frame ",summary.frame," gpu ",summary.gpuMs," rt ",summary.runtime," hitches ",summary.hitches)
	if destruction:
		root["frame_profile"]=profile_summary()
		root["frame_log"]=frame_log
	var f=FileAccess.open(out_dir+("map-report.json" if map_review else "report.json"),FileAccess.WRITE)
	f.store_string(JSON.stringify(root,"\t")+"\n")
	f.close()
	# The mixer still owns the current buffer when the last frame is submitted.
	# Stop while the audio server is running, then let it consume the stop
	# request. A weak reference must not keep the playback alive itself.
	if game.playback and game.sound_player:
		var pending: WeakRef = weakref(game.playback)
		game._stop_sound()
		var deadline=Time.get_ticks_msec()+500
		while pending.get_ref()!=null and Time.get_ticks_msec()<deadline:
			await get_tree().process_frame
	print("[Tide] RESULT  ",failures.size()," issues / ",checks.size()," checks, ",snaps.size()," captures, ",game.reported_warnings.size()," warnings")
	get_tree().quit(1 if failures else 0)



# Click between frames so this also exercises the host's map-only redraw.
func check_map_switch(indoor: bool) -> void:
	var ui=game.interface
	await RenderingServer.frame_post_draw
	var buttons=ui.hit_zones.filter(func(hit): return hit.action[0]=="map_view")
	check_ui(buttons.size()==1 and ui.atlas.indoor!=indoor,"map switch available to indoor=%s"%indoor)
	if buttons.is_empty():
		return
	var pixel=ui.ui_origin+buttons[0].rect.get_center()*ui.factor
	var tick=game.script_frame
	ui._down(pixel,0,-1)
	ui._up(pixel,0,-1)
	await RenderingServer.frame_post_draw
	var tabs=ui.hit_zones.any(func(hit): return hit.action[0]=="map_layer")
	check_ui(game.script_frame==tick and ui.atlas.indoor==indoor and tabs!=indoor,
		"map switched before next world tick to indoor=%s"%indoor)

# --verify --ui runs without user preferences, input capture or disk saves.
func ui_command() -> void:
	var ui=game.interface
	if map_review:
		match elapsed:
			2: game.enqueue(["start","home"])
			3: game.enqueue(["inspect","street",634,195])
			5: run_cmd([["map"],["waypoint",380,159,"海湾中央站"]])
			8: ui.atlas.magnify(2.,ui.atlas.project(Vector2(380,159)))
			10: ui.atlas.choose(ui.atlas.project(Vector2(380,159)))
			11:
				ui.atlas.magnify(10.,ui.atlas.region.get_center())
				ui.atlas.focus=Vector2(258,149)
				ui.queue_redraw()
			13: ui.atlas.pan(Vector2(-320,110))
			15,25: game.enqueue(["map"])
			17: game.enqueue(["inspect","enter","marina-tod",2])
			19: game.enqueue(["map"])
		return
	match elapsed:
		3: ui._key(KEY_2,true)
		4: ui._key(KEY_3,true)
		5: ui._key(KEY_1,true)
		6: ui._dispatch(["panel","settings"])
		7: ui._dispatch(["display_tab",1])
		8: ui._dispatch(["category",1])
		9: ui._dispatch(["category",2])
		10: ui._dispatch(["category",3])
		11:
			ui._dispatch(["edit","shadow",1])
			ui._dispatch(["edit","cycle",12])
			ui._dispatch(["apply"])
		12: ui._dispatch(["panel","manual"])
		13: ui._key(KEY_ESCAPE,true)
		14: ui._dispatch(["start"])
		16: game.enqueue(["inspect","uiLedger"])
		19: run_cmd([["map"],["waypoint",380,159,"海湾中央站"]])
		21: run_cmd([["map"],["waypoint",null]])
		22: game.enqueue(["pause",true])
		23:
			ui._key(KEY_2,true)
			game.enqueue(["hero","hamster"])
		24: ui._dispatch(["panel","settings"])
		25: ui._key(KEY_ESCAPE,true)
		26: ui._key(KEY_ESCAPE,true)
		27: game.enqueue(["inspect","close","cat"])
		28: ui._dispatch(["scroll",1])
		29,30,31,32: ui._dispatch(["report_tab",elapsed-28])
		33: ui._dispatch(["clear"])
		34: ui._key(KEY_ESCAPE,true)
		35: ui._dispatch(["again",false])
		37: game.enqueue(["inspect","uiLedger","large"])
		38: game.enqueue(["inspect","close","owner"])
		39: ui._dispatch(["report_tab",4])
		40: ui._dispatch(["again",true])

func check_ui(ok: bool,label: String) -> void:
	checks.append(label)
	if not ok:
		failures.append(label)
		print("[UI] FAILED ",label)

func check_map_resolution(label: String) -> void:
	var ui=game.interface
	var atlas=ui.atlas
	var scale=Vector2(get_window().size)/ui.PAGE
	var px=minf(scale.x,scale.y)
	check_ui(is_equal_approx(get_viewport().get_oversampling(),maxf(1.,px)),label+" text density")
	# Count only the portion sampled for the visible area, excluding cache margins.
	var view=atlas.detail_view
	var density=atlas.Layer.SCALE*(view.canvas_transform.get_scale() if view else Vector2.ONE)
	var texels=atlas.region.size/atlas.ratio*density
	var delta=(texels-atlas.region.size*px).abs()
	check_ui(atlas.region.has_area() and maxf(delta.x,delta.y)<1.,label+" pixel density")

func ui_observe() -> void:
	var snap=game.snapshot
	var ui=game.interface
	if map_review:
		match elapsed:
			4:
				check_map_resolution("outdoor minimap")
				sample("minimap")
			7:
				check_ui(ui.modal=="map" and ui.atlas.lettering.has_all(["stations","heading","close"]),"map text")
				sample("map")
			9:
				check_ui(ui.atlas.zoom==2.,"map magnify")
				sample("map-zoom")
			10: check_ui(not snap.city.waypoint,"remove waypoint")
			12:
				check_ui(ui.atlas.zoom==20. and ui.atlas.detail_view!=null,"street detail")
				check_map_resolution("street detail")
				check_ui(ui.atlas.streets.size()==ui.atlas.atlas.road.size()+ui.atlas.atlas.deck.size(),"street names")
				sample("map-detail")
			14: sample("map-pan")
			16:
				check_ui(ui.modal=="play","back to game")
				check_map_resolution("minimap after zoom")
			21: check_map_switch(false)
			23: check_map_switch(true)
			26:
				check_ui(ui.modal=="play" and not get_viewport().disable_3d,"world visible after floor plan")
				finish()
		return
	var shots={2:"title",3:"capybara",4:"hamster",6:"video",7:"display",8:"time",9:"camera",10:"audio",12:"manual",18:"play",20:"map",23:"pause",27:"paid",28:"items2",29:"stats",30:"observe",31:"incidents",32:"history",33:"confirm",38:"denied",39:"cases"}
	if shots.has(elapsed):
		sample(shots[elapsed])
	match elapsed:
		2: 
			for kind in ["cat","car","train","owner","npc","lightning","explosion","vacuum","agent","army","time","broom","thrower"]:
				check_ui(ResourceLoader.exists("res://ui/art/end_"+kind+".svg"),"icon "+kind)
		3: check_ui(snap.hero=="capybara","hero 2")
		4: check_ui(snap.hero=="hamster","hero 3")
		11: check_ui(snap.settings.visual.cycle==12 and game.stage.graphics.get("shadow")==1,"settings applied")
		13: check_ui(ui.panel=="" and snap.mode=="title","close manual")
		18: check_ui(snap.mode=="play" and snap.hud.loss>0,"real ledger")
		20: check_ui(ui.modal=="map","city map")
		23: check_ui(snap.mode=="pause" and snap.hero=="rat" and snap.progress.recent.size()==4,"fixed hero and recent events")
		25: check_ui(snap.mode=="pause" and ui.panel=="","return to pause")
		27:
			award=snap.result.entry.duplicate()
			check_ui(award.rate>=2 and award.rate<=20 and award.k=="cat" and award.payout==roundi(award.s*award.rate*.01),"payout")
		28: check_ui(ui.claim_offset==1,"second page")
		32: check_ui(snap.result.entry==award and snap.result.result.list[0]==award,"payout retained")
		34: check_ui(not ui.confirming and snap.mode=="over","cancel clearing")
		38: check_ui(snap.result.entry.k=="owner" and snap.result.entry.s>=150000 and snap.result.entry.payout==0,"denied")
		39: check_ui(award in snap.result.result.list,"history")
		41: check_ui(snap.mode=="title","new selection")
		42: finish()
const PAD_ID=1001
const T1="sail-airport"
var start_at=Vector2.ZERO
var first_yaw=0.
var dropped=0
var last_error=""
var frames_max=0.
var noted=[]

func pad(key: int) -> void:
	game.interface.pad.button(PAD_ID,key,true)
	game.interface.pad.button(PAD_ID,key,false)

func axis(key: int,amount: float) -> void:
	game.interface.pad.axis(PAD_ID,key,amount)

func at_airport(u: float,v: float,angle: float=-PI*.5) -> void:
	game.enqueue(["inspect","airport",u,v,angle])

func t1walk(u: float,v: float) -> void:
	game.enqueue(["inspect","walk",u,v])

func service(action: String,id: String="") -> void:
	game.enqueue(["inspect","service",action,id])

func expect(ok: bool,description: String,actual=null) -> void:
	checks.append({"frame":elapsed,"action":description,"ok":ok})
	if not ok:
		var msg=description+" "+JSON.stringify(actual).left(560)
		failures.append(msg)
		print("[Tide] FAIL ",elapsed," ",msg)

func quay_point(u: float,v: float) -> Vector2:
	var t=game.interface.atlas.atlas.airport.building
	return Vector2(t.x0+u,t.y0+v)

# Real floor transitions and a sightline inside each property. These are
# editor-only tour points, never waypoints or fast travel in the release.
const WALKTHROUGH=[
	["north-quay-7",1,"bed","quay_bedroom"],
	["bld-residential-west-077",0,"sofa","west_living"],
	["bld-sail-north-182",1,"bed","sail_bedroom"],
	["bld-cape-village-246",0,"fridge","village_kitchen"],
	["bld-waterfront-174",3,"bed","hotel_suite"],
	["bld-downtown-003",1,"workstation","downtown_office"],
	["bld-industrial-151",0,"crate","bonded_warehouse"],
	["arcade-001",0,"table","market_tea"],
	["arcade-002",0,"shelf","market_shop"],
	["arcade-001",2,"sofa","market_home"]
]
const HUB_START=986
const HUB_VIEWS=[
	"harbour_air","harbour_front","harbour_sea","harbour_platform",
	"harbour_kiosks","harbour_info","harbour_sidewalk",
	"harbour_entry","harbour_ship","harbour_pier","harbour_lobby",
	"harbour_court","harbour_ticket","harbour_lounge","harbour_hall",
	"harbour_atrium","harbour_shops","harbour_dining","harbour_concourse",
	"harbour_dining_seats","harbour_bookshop","harbour_gable","harbour_rain",
	"harbour_r_platform","harbour_a_platform","harbour_r_upper","harbour_a_upper",
	"harbour_terrace","harbour_garden","harbour_glass","harbour_garden_air",
	"harbour_office","harbour_meeting"
]
const HUB_FRAME=14
var hub_tail=HUB_START+HUB_VIEWS.size()*HUB_FRAME
var visit_start=hub_tail+150
const VISIT_LENGTH=12
const ROAD_VIEWS=["road_curb","market_bend","bridge_walk","road_underpass","road_ramp","t1_paving","t1_threshold"]
const ROAD_LENGTH=24
var road_start=visit_start+WALKTHROUGH.size()*VISIT_LENGTH

func harbour_command() -> void:
	var dt=elapsed-HUB_START
	if elapsed<hub_tail:
		if dt==0:
			game.interface.visible=false
			run_cmd([["inspect","safe"],["inspect","weather","clear",15.4]])
		if dt%HUB_FRAME==0:
			game.enqueue(["inspect","harbour",HUB_VIEWS[floori(float(dt)/HUB_FRAME)]])
		return
	match elapsed-hub_tail:
		0:
			game.interface.visible=true
			run_cmd([["inspect","lens","off"],["inspect","enter","marina-tod",2],["map"]])
		3: game.interface.atlas.indoor=true
		8:
			var atlas=game.interface.atlas
			atlas.indoor=false
			atlas.zoom=7.5
			atlas.focus=Vector2(1291,633)
			atlas.ui.queue_redraw()
		14: game.enqueue(["map"])
		16:
			game.interface.visible=false
			run_cmd([["inspect","street",1294,590],["inspect","safe"]])
		18: game.enqueue(["inspect","rail","marina"])
		21: game.enqueue(["inspect","harbour","walk"])
		24: game.enqueue(["inspect","harbour","service"])
		26: game.enqueue(["inspect","harbour","gardenTest"])
		29:
			game.interface.visible=true
			run_cmd([["inspect","harbour","openGardenMap"],["map"]])
		32: game.interface.atlas.indoor=true
		38: game.enqueue(["map"])
		40: game.interface.visible=false
		42: run_cmd([["inspect","weather","clear",19.54],["inspect","harbour","harbour_sea"]])
		55: game.enqueue(["inspect","harbour","damage"])
		58: run_cmd([["inspect","lens","off"],["inspect","safe"]])
		60,121:
			run_cmd([["inspect","weather","clear",15.4],["inspect","harbour","liveStart" if elapsed-hub_tail==60 else "liveRed"]])
		68,83,129,144: pad(JOY_BUTTON_X)
		87:
			game.interface.visible=true
			game.enqueue(["inspect","harbour","foyer"])
		91: game.enqueue(["map"])
		94: game.interface.atlas.indoor=true
		99: game.enqueue(["map"])
		101:
			game.interface.visible=false
			game.enqueue(["inspect","harbour","arcadeTest"])
		108: run_cmd([["inspect","weather","clear",21.4],["inspect","harbour","harbour_platform"]])
		120: run_cmd([["inspect","lens","off"],["inspect","safe"]])

func harbour_observe(d: Dictionary) -> void:
	var dt=elapsed-HUB_START
	if elapsed<hub_tail:
		if dt%HUB_FRAME==HUB_FRAME-2:
			var name=HUB_VIEWS[floori(float(dt)/HUB_FRAME)]
			var view=d.get("harbourView",{})
			captured[name]=view
			if name=="harbour_court" or name=="harbour_garden":
				var section="hall" if name=="harbour_court" else "garden"
				var pop=game.snapshot.check.harbourCrowd[section]
				captured[name+"_people"]=pop
				expect(pop.visible==pop.total and pop.seated>0,"Customers in "+section,pop)
			if name=="harbour_platform":
				var envelope=d.get("harbourEnclosure",{})
				captured.harbourEnclosure=envelope
				expect(envelope.get("ok",false),"Both rail halls enclosed, vehicle portals clear",envelope)
			if name=="harbour_rain":
				var wx=game.snapshot.get("check",{})
				var weather=[wx.get("weather"),wx.get("marinaInside"),wx.get("climateInside")]
				captured.harbourWeather=weather
				var shelter=wx.get("hallRain",{})
				captured.harbourRainCover=shelter
				expect(shelter.get("umbrellas",[])==[true,false,true] and shelter.get("openInside",-1)==0,"Pedestrians fold umbrellas indoors and reopen on exit",shelter)
				expect(weather==["rain",true,true],"North lobby sheltered from rain before the shop threshold",weather)
			expect(view.get("id")==name and view.get("actual")==view.get("level") and view.get("shell",{}).get("open",false) and (view.actual<0 or view.objects>0),"Built "+name,view)
			sample(name)
		return
	match elapsed-hub_tail:
		6: sample("harbour_floor")
		12: sample("harbour_map")
		19:
			captured.harbourRail=d.get("marina",{})
			expect(captured.harbourRail.get("ok",false),"A train to 3F concourse, shops, stairs and R",captured.harbourRail)
		22:
			var path=d.get("harbourWalk",{})
			captured.harbourWalk=path
			expect(path.get("ok",false) and path.get("atStation",false) and path.get("counter",false) and path.get("ferry",false),"Shared lift to indoor ticket counter, quay and back",path)
			expect(path.get("aisleSamples",0)==366 and path.get("blocked",[1]).is_empty(),"North lobby central strip and both marked lanes are clear in both directions",path.get("blocked",[]))
			expect(path.get("boarded",false) and path.get("returned",false),"Walk onto ferry and back across its moving ramp",path)
			expect(path.get("step",1)<.098,"Transfer surfaces meet within normal stride",path)
			if transfer_only:
				finish()
		25:
			var service=d.get("harbourService",{})
			captured.harbourService=service
			expect(service.get("ok",false) and service.screens==1 and service.seats==40 and service.staff==2,"Ticket desk, ferry display, seating and three rail kiosks",service)
			expect(service.get("waiting",0)>=4 and service.get("diners",0)>=4,"Waiting passengers and seated diners",service)
		27:
			var garden=d.get("harbourGarden",{})
			captured.harbourGarden=garden
			expect(garden.get("ok",false),"Walk from office through 4F garden, view both services and return",garden)
		36: sample("harbour_garden_map")
		53: sample("harbour_night")
		56:
			var wall=d.get("harbourDamage",{})
			captured.harbourDamage=wall
			expect(wall.get("broken",false) and wall.open and wall.holes==1 and wall.claim>0,"Individual marina glazing and claim",wall)
		77,138:
			var line="A" if elapsed-hub_tail==77 else "R"
			var monitor=game.snapshot.check.get("watching","")
			expect(monitor==line,"Controller X selects the live "+line+" platform",monitor)
			sample("harbour_live" if line=="A" else "harbour_live_r")
		85,146: expect(game.snapshot.check.get("watching","-")=="","Controller X returns to the garden")
		97: sample("harbour_north_map")
		102:
			var arcade=d.get("harbourArcade",{})
			captured.harbourArcade=arcade
			expect(arcade.get("ok",false),"Public desks, departure boards, food and seating in north hall",arcade)
		106:
			var vacated=game.snapshot.check.harbourCrowd.hall
			captured.harbourSeatDamage=vacated
			expect(vacated.seated==0 and vacated.waiting>=1,"Passenger steps off damaged bench",vacated)
		118: sample("harbour_lights")
		148:
			if harbour_only:
				expect(last_error.is_empty() and game.reported_warnings.is_empty(),"No harbour runtime warnings",game.reported_warnings)
				finish()

func exercise() -> void:
	if elapsed>=HUB_START and elapsed<visit_start:
		harbour_command()
		return
	var controller=game.interface.pad
	var road_frame=elapsed-road_start
	if road_frame==ROAD_VIEWS.size()*ROAD_LENGTH:
		game.enqueue(["inspect","crossings"])
		return
	if road_frame>=0 and road_frame<ROAD_VIEWS.size()*ROAD_LENGTH:
		if road_frame%ROAD_LENGTH==0:
			game.enqueue(["inspect","pavement",ROAD_VIEWS[floori(float(road_frame)/ROAD_LENGTH)]])
		elif road_frame%ROAD_LENGTH==21:
			game.enqueue(["inspect","soles"])
		return
	var visit=elapsed-visit_start
	if visit>=0 and visit<WALKTHROUGH.size()*VISIT_LENGTH and visit%VISIT_LENGTH==0:
		var dest=WALKTHROUGH[floori(float(visit)/VISIT_LENGTH)]
		game.enqueue(["inspect","room",dest[0],dest[1],dest[2]])
		return
	match elapsed:
		1: game.enqueue(["hero","rat"])
		3,5,7: pad(JOY_BUTTON_RIGHT_SHOULDER)
		11: pad(JOY_BUTTON_START)
		12: run_cmd([["inspect","safe"],["inspect","audit"]])
		16:
			axis(JOY_AXIS_LEFT_Y,-1.)
			axis(JOY_AXIS_RIGHT_X,.78)
		37:
			axis(JOY_AXIS_LEFT_Y,0.)
			axis(JOY_AXIS_RIGHT_X,0.)
		38: axis(JOY_AXIS_TRIGGER_RIGHT,1.)
		60: axis(JOY_AXIS_TRIGGER_RIGHT,0.)
		71: pad(JOY_BUTTON_BACK)
		75: axis(JOY_AXIS_LEFT_X,1.)
		77: pad(JOY_BUTTON_RIGHT_SHOULDER)
		80: axis(JOY_AXIS_LEFT_X,0.)
		81: pad(JOY_BUTTON_A)
		84: pad(JOY_BUTTON_Y)
		88: pad(JOY_BUTTON_B)
		91: controller.connection(PAD_ID,false)
		99: pad(JOY_BUTTON_START)
		101:
			controller.mouse_or_keyboard()
			run_cmd([["inspect","scene","home"],["inspect","ball"]])
		104: game.enqueue(["inspect","kick"])
		124: game.enqueue(["inspect","smash"])
		132: game.enqueue(["inspect","scene","airport"])
		142: game.enqueue(["map"])
		145:
			var a=game.interface.atlas
			var marker=a.project(quay_point(30,19))
			a.magnify(3.85,marker)
			a.focus=quay_point(28,8)
			a.ui.queue_redraw()
		150: game.enqueue(["map"])
		152: at_airport(26.5,-.64,PI*.5)
		156: pad(JOY_BUTTON_X)
		194: game.enqueue(["key","KeyW",true])
		225: game.enqueue(["key","KeyW",false])
		229:
			if game.snapshot.check.building!=T1:
				game.enqueue(["inspect","enter",T1,0])
		233: at_airport(29.1,18.5,.48)
		239: at_airport(42.5,21.3,-.34)
		246: at_airport(21.5,12.54)
		248: pad(JOY_BUTTON_X)
		287: t1walk(21.5,10.578)
		290: controller.button(PAD_ID,JOY_BUTTON_X,true)
		291,292,293:
			controller.button(PAD_ID,JOY_BUTTON_X,true)
			game.interface._key(KEY_E,true,true)
			game.interface._key(KEY_ENTER,true,true)
		294: controller.button(PAD_ID,JOY_BUTTON_X,false)
		295: game.interface._key(KEY_UP,true,true)
		296: game.interface._key(KEY_UP,false)
		298: pad(JOY_BUTTON_X)
		433:
			if game.snapshot.check.level!=1:
				game.enqueue(["inspect","enter",T1,1])
		435: at_airport(11.1,15.8)
		443: at_airport(18.5,21.36,PI*.5)
		445: service("screen")
		447: t1walk(18.5,24.42)
		458: at_airport(9.5,16.226)
		461: pad(JOY_BUTTON_X)
		475: at_airport(14.9,8.7)
		478: service("bag")
		491: at_airport(18.5,20.99,PI*.5)
		493: pad(JOY_BUTTON_X)
		518: t1walk(18.5,27.)
		521: at_airport(12.5,33.8,PI*.5)
		529: at_airport(12.5,40.445,PI*.5)
		530: pad(JOY_BUTTON_X)
		558: t1walk(12.5,50.36)
		562: game.enqueue(["inspect","view",PI,.165])
		568: game.enqueue(["inspect","travel",1,false])
		573: at_airport(18.5,71.5,-PI*.5)
		581: service("seat","01")
		595: game.enqueue(["inspect","travel",1,true])
		600: at_airport(41.5,16.31)
		601: service("checkin")
		615: at_airport(44.5,40.119,PI*.5)
		617: service("board","02")
		641: game.enqueue(["inspect","travel",2,false])
		645: game.enqueue(["map"])
		649:
			var a=game.interface.atlas
			a.choose(a.project(quay_point(31.5,13.5)))
		654: game.enqueue(["map"])
		656: game.enqueue(["inspect","travel",2,true])
		658: game.enqueue(["waypoint",null])
		661: at_airport(.82,20.5,PI)
		664: pad(JOY_BUTTON_X)
		692: t1walk(-2.65,20.5)
		697: game.enqueue(["inspect","view",.47,.265])
		703:
			if game.snapshot.check.building!=T1 and game.snapshot.check.doorways[1]>.87:
				t1walk(1.3,20.5)
		708:
			if game.snapshot.check.building!=T1:
				game.enqueue(["inspect","enter",T1,1])
		711: game.enqueue(["inspect","stair"])
		717:
			if game.snapshot.check.level!=0:
				game.enqueue(["inspect","enter",T1,0])
		720: at_airport(50.8,18.86)
		723: service("claim")
		736: at_airport(5.38,5.612)
		738: service("cart")
		743: game.enqueue(["inspect","damage"])
		752: at_airport(.761,20.5,PI)
		754: service("curb")
		781: t1walk(-1.95,20.5)
		784: game.enqueue(["inspect","forecourt"])
		786: game.enqueue(["inspect","rail","transfer"])
		788: game.enqueue(["inspect","rail","return"])
		790: game.enqueue(["inspect","rail","green"])
		792: game.enqueue(["inspect","rail","blue"])
		794: game.enqueue(["inspect","rail","terminal"])
		796: game.enqueue(["inspect","scene","runway"])
		798: game.enqueue(["inspect","view",.59,.195])
		804: game.enqueue(["inspect","weather","clear",20.5])
		810: game.enqueue(["inspect","terminalDamage"])
		811: game.enqueue(["inspect","scene","downtown"])
		818: game.enqueue(["inspect","frontage"])
		821: game.enqueue(["inspect","scene","mall"])
		831: game.enqueue(["inspect","scene","nightRain6"])
		840: game.enqueue(["inspect","close"])
		847: game.enqueue(["again",true])
		851:
			game.interface.pad.mouse_or_keyboard()
			game.enqueue(["start","airport"])
		855: game.enqueue(["inspect","safe"])
		862: game.enqueue(["map"])
		864,869,872:
			var a=game.interface.atlas
			match elapsed:
				864:
					a.zoom=2.16
					a.focus=Vector2(746,786)
				869:
					a.zoom=5.1
					a.focus=quay_point(-63,-49)
				872:
					a.zoom=1.76
					a.focus=quay_point(65,98)
			a.ui.queue_redraw()
		877: game.enqueue(["map"])
		879: game.enqueue(["inspect","enter",T1,1])
		880: at_airport(61.5,18.45,0.)
		884: game.enqueue(["map"])
		886:
			var a=game.interface.atlas
			a.indoor=false
			a.zoom=7.45
			a.focus=quay_point(40,16)
			a.ui.queue_redraw()
		890: game.enqueue(["map"])
		892:
			game.interface.visible=false
			game.enqueue(["inspect","lens","toTrain"])
		897: game.enqueue(["inspect","lens","toDepartures"])
		902: game.enqueue(["inspect","lens","mainHall"])
		907: run_cmd([["inspect","lens","off"],["inspect","forecourt"]])
		908: game.enqueue(["inspect","lens","stationRoof"])
		914: game.enqueue(["inspect","lens","apron"])
		920: run_cmd([["inspect","quay",949,402],["inspect","lens","marina"]])
		928: run_cmd([["inspect","lens","off"],["inspect","safe"],["inspect","market","high"]])
		936: game.enqueue(["inspect","market","front"])
		944: game.enqueue(["inspect","market","counter"])
		953:
			game.interface.visible=true
			run_cmd([["inspect","lens","off"],["map"]])
		955,961:
			var atlas=game.interface.atlas
			atlas.indoor=false
			atlas.zoom=3.01 if elapsed==955 else 5.65
			atlas.focus=Vector2(258,149) if elapsed==955 else Vector2(280,69)
			atlas.ui.queue_redraw()
		968: game.enqueue(["map"])
		973:
			game.interface.visible=false
			game.enqueue(["inspect","market","promenade"])

func observation() -> void:
	var q=game.snapshot
	var c=q.get("check",{})
	var h=q.get("hud",{})
	var d=c.get("indicators",{})
	var a=c.get("pass",{})
	var city=q.get("city",{})
	var screen=game.interface
	if d.get("error","")!=last_error:
		last_error=d.get("error","")
		if not last_error.is_empty():
			expect(false,"Diagnostic exception",last_error)
	if elapsed>=HUB_START and elapsed<visit_start:
		harbour_observe(d)
		return
	if game.render_ms>frames_max:
		frames_max=game.render_ms
	if game.render_ms>55. and noted.size()<40:
		noted.append([elapsed,snappedf(game.render_ms,.1)])
	match elapsed:
		1: expect(q.mode=="title","Cold start reaches title",q.mode)
		4: expect(q.hero=="capybara","Shoulder selects capybara",q.hero)
		6: expect(q.hero=="hamster","Shoulder selects hamster",q.hero)
		8:
			expect(q.hero=="rat","Shoulder cycles back to rat",q.hero)
			sample("title_rat")
		12:
			expect(q.mode=="play" and h.player[0]<40 and h.player[1]<35,"Default NW home start",h.get("player"))
			var net=d.get("network",{})
			captured.network=net
			expect(net.get("width")==1920 and net.get("lines")==4 and net.get("stations")==17,"Expanded shoreline, roads, four lines",net)
			expect(net.get("boats",false)==true,"Harbour boats in water",net)
			expect(net.get("paths",0)>800,"Door paths rendered",net)
			expect(net.get("quays",0)==8,"Finished pier heads",net)
			expect(net.get("arcadeCounters",0)>0,"Stocked market stalls drawn",net)
			captured.start=game.runtime.metrics()
			captured.jolt=game.physics_world.metrics()
			expect(captured.jolt.rigid>=3,"Home rigid bodies",captured.jolt)
		14:
			first_yaw=h.player[3]
			start_at=Vector2(h.player[0],h.player[1])
			sample("home")
		36:
			expect(Vector2(h.player[0],h.player[1]).distance_to(start_at)>.045,"Left stick movement",h.player)
			expect(absf(h.player[3]-first_yaw)>.035,"Right stick orbit",h.player)
			dropped=int(c.poops)
		57: expect(h.charge>.02,"Held gamepad action charges",h.charge)
		70: expect(h.charge<0 and c.poops>dropped,"Gamepad release fires action",[c.poops,c.dash])
		74:
			expect(screen.modal=="map","Gamepad opens atlas",screen.modal)
			sample("city")
		78: expect(screen.atlas.zoom>1.,"Gamepad zoom",screen.atlas.zoom)
		82: expect(city.get("waypoint")!=null,"Gamepad sets navigation",city.get("waypoint"))
		86: expect(city.get("waypoint")==null,"Gamepad clears navigation")
		93:
			expect(q.mode=="pause","Disconnect pauses and drops input",q.mode)
			sample("pause")
		100: expect(q.mode=="play","Resume from gamepad",q.mode)
		123:
			var from=d.get("kick")
			var to=c.get("thrown")
			expect(from!=null and to!=null and Vector3(from[0],from[1],from[2]).distance_to(Vector3(to[0],to[1],to[2]))>.01,"Rigid body impulse and feedback",[from,to])
		129:
			captured.debris=game.physics_world.metrics()
			expect(captured.debris.fragments>0 or captured.debris.fractures>0,"Glass debris",captured.debris)
		139:
			expect(c.field.ready and c.field.bridges==0 and c.field.links==2 and c.field.aircraft.size()==2,"Runway operations",c.field)
			captured.airfield=c.field
			sample("forecourt")
		148: sample("airport_map")
		186:
			expect(c.doorways[2]>.84 and c.building=="","Open door stays outside",c.doorways)
			sample("door")
		227: expect(c.building==T1 and c.level==0,"Walk into arrivals",[h.player,c.door])
		236: sample("arrival")
		244: sample("luggage")
		285: expect(c.get("lift")!=null and c.lift.open>.99,"Open elevator by X",c.get("lift"))
		289: expect(c.get("lift")!=null and c.lift.inside,"Cross lift sill",c.get("lift"))
		294:
			expect(screen.modal=="choose" and city.picker.floors.size()==2,"In-car floor menu",screen.modal)
			sample("floors")
		297: expect(screen.modal=="choose" and city.picker.index==0,"Held direction moves one floor, held confirm does not select",screen.modal)
		431: expect(c.level==1 and absf(c.worldY-4.8)<.09 and c.flight==4.8,"Ride reaches departures",[c.level,c.worldY,c.get("lift")])
		440: sample("departure")
		449: expect(not d.action.found and d.walk.reached and d.walk.at[1]>24.3,"Mouse passes under security leaves without screening",d.walk)
		464: expect(not a.has("ticket") and not a.has("screened"),"No mouse boarding pass or security state",a)
		481: expect(a.bag,"Bag tagged at desk",a)
		513:
			expect(a.walkGate=="","Security area is not a flight",a)
			sample("security")
		519: expect(d.walk.reached,"Open screening lane traversable",d.walk)
		525: sample("waiting")
		555: expect(a.walkGate=="" and a.cabin=="","Gate reader cannot board player",a)
		564:
			expect(d.walk.reached and c.worldY<4.6 and c.worldY>3.3,"Sloped bridge",[d.walk,c.worldY])
			sample("jetbridge")
		571:
			captured.bridge_1=d.travel
			expect(d.travel.ok and a.cabin=="01" and absf(c.worldY-3.22)<.05,"Aircraft 01 aisle and floor",[d.travel,a,c.worldY])
		577: sample("cabin")
		588:
			expect(a.seat!="","Cabin seat available",a)
			sample("seat")
		598: expect(d.travel.ok and a.cabin=="","Leave aircraft 01",d.travel)
		608: expect(not d.action.found and not a.has("ticket"),"Desk is for passengers only",a)
		643:
			captured.bridge_2=d.travel
			expect(d.travel.ok and a.visits==2 and a.cabin=="02","Second bridge and aircraft",[d.travel,a])
		648: sample("terminal_map")
		651: expect(city.get("waypoint")!=null and city.waypoint.building==T1 and city.waypoint.level==1,"Local waypoint scoped to floor",city.get("waypoint"))
		657: expect(d.travel.ok,"Leave aircraft 02",d.travel)
		695:
			expect(c.deck=="fy-dep" and c.building=="" and d.walk.reached,"Departures door to elevated curb",[d.walk,c.deck,c.doorways])
			sample("dropoff")
		706: expect(c.building==T1 and c.level==1,"Walk back through elevated curb",[c.building,c.deck,h.player])
		715: expect(d.get("stairs",{}).get("ok",false),"Descend switchback stairs",d.get("stairs"))
		729: expect(not a.bag and 1.0 in a.claimed,"Bag claim into Jolt",a)
		741: expect(d.action.ok and d.action.kind=="cart" and c.physics.visible>0,"Release a movable trolley",[d.action,c.physics])
		745: expect(d.get("damage",{}).get("ok",false),"Fixture damage persists on room reload",d.get("damage"))
		782: expect(c.building=="" and c.deck=="" and d.walk.reached,"Exit ground curb",d.walk)
		787,789,791,793,795:
			var mode=["transfer","return","green","blue","terminal"][int((elapsed-787)/2)]
			var route=d.get(mode,{})
			captured[mode]=route
			expect(route.get("ok",false),"Rail interchange "+mode,route)
		801: sample("runway")
		809: sample("runway_blue_hour")
		812:
			var loss=d.get("structure",{})
			captured.destruction=loss
			expect(loss.get("reader",false) and loss.get("stop",false),"Damaged station control shuts only the T1 entrance",loss)
			expect(loss.get("panel",false) and loss.get("door",false) and loss.get("opening",false) and loss.get("loss",0)>0,"Break a surveyed T1 glass cell",loss)
			expect(loss.get("closed",false) and loss.get("other",false),"Jet bridge loss isolates one gate",loss)
		816: sample("downtown")
		820: expect(d.get("breach",false),"Façade breach",c.get("damage"))
		828:
			expect(c.building=="bld-downtown-016","Mall visit",c.building)
			sample("mall")
		837:
			expect(h.level==6 and q.weather=="rain","Rain and pursuit level six",[h.level,q.weather])
			sample("rain")
		844:
			expect(q.mode=="over" and q.get("result")!=null,"Claim summary",q.mode)
			sample("claim")
		849: expect(q.mode=="title","Return to title",q.mode)
		857:
			expect(q.mode=="play" and absf(h.player[0]-c.spawn[0])<1 and absf(h.player[1]-c.spawn[1])<1,"Airport launch origin",h.get("player"))
			expect(a.walkGate=="" and a.cabin=="" and c.damage.ruins==0 and c.damage.holes==0,"New game clears location and destruction",[a,c.damage])
		860: sample("terminal_front")
		867: sample("south_rail")
		871: sample("marina_roads")
		875: sample("airport_layout")
		883:
			expect(city.get("stationDoor",false) and c.level==1,"T1 platform door restored on restart",[city.get("stationDoor"),c.level])
			sample("station_link")
		889: sample("station_map")
		895: sample("departure_to_platform")
		900: sample("platform_to_departure")
		905: sample("check_in")
		912: sample("station_exterior")
		918: sample("apron")
		925: sample("marina_aerial")
		934: sample("market_court")
		942: sample("market_arcade")
		951:
			sample("market_counter")
			var vendor=d.get("counter",{})
			captured.market=vendor
			expect(vendor.get("visible",0)>0 and vendor.get("inFrame",false),"Market inventory has visible stall geometry",vendor)
			expect(vendor.get("total",0)>0 and vendor.get("reach",99)<1.8 and not vendor.get("targets",[]).is_empty(),"Reachable Qilou market stand",vendor)
		959: sample("market_map")
		966: sample("market_north")
		982: sample("market_promenade")
	var visit=elapsed-visit_start
	if visit>=0 and visit<WALKTHROUGH.size()*VISIT_LENGTH and visit%VISIT_LENGTH==9:
		var dest=WALKTHROUGH[floori(float(visit)/VISIT_LENGTH)]
		var info=d.get("visit",{})
		captured[dest[3]]=info
		expect(c.get("building")==dest[0] and c.get("level")==dest[1] and info.get("objects",0)>0,"Walkable "+dest[3],info)
		sample(dest[3])
	var road_frame=elapsed-road_start
	if road_frame==3:
		var paving=d.get("paving",{})
		captured.paving=paving
		expect(paving.get("street",0)>1000 and paving.get("deck",0)>100 and paving.get("bridges",0)>100 and paving.get("overpasses",0)>100,"Ground and elevated surfaces sampled",paving)
		expect(paving.get("bad",-1)==0 and paving.get("missing",-1)==0,"Surface query follows rendered road and T1 geometry",paving)
	if road_frame>=0 and road_frame<ROAD_VIEWS.size()*ROAD_LENGTH and road_frame%ROAD_LENGTH==21:
		var label=ROAD_VIEWS[floori(float(road_frame)/ROAD_LENGTH)]
		var ground=d.get("ground",{})
		captured[label]=ground
		expect(ground.get("id","")==label and ground.get("visible",false) and ground.get("gaps",[]).size()==4 and ground.get("displaced",1)<.3,"Player on "+label,ground)
		expect(ground.get("worst",1)<.005 and ground.get("tail",1)<.005 and ground.get("coat",1)<.005,"Paws, coat and tail clear "+label,ground)
		sample(label)
	if elapsed==road_start+ROAD_VIEWS.size()*ROAD_LENGTH+2:
		captured.crossings=d.get("crossings",[])
		expect(captured.crossings.size()==3,"Three playable rigs cross the kerb",captured.crossings)
		for actor in captured.crossings:
			expect(actor.poses==30 and actor.vertices>10000 and actor.worst<.005,"Uphill and downhill clearance for "+str(actor.id),actor)
		captured.maxTickMs=frames_max
		captured.slowTicks=noted
		expect(last_error.is_empty() and game.reported_warnings.is_empty(),"No runtime warnings",game.reported_warnings)
		finish()

# Per-frame cost breakdown for the destruction route: whole frame, the JS tick,
# the two halves inside it (update / submit), Godot physics sync, scene present,
# UI, draw calls, GPU and render-thread time. Frames that also save a capture
# are excluded from the summary; raw rows stay in the report for inspection.
func profile_destruction() -> void:
	if elapsed<4 or game.snapshot.mode!="play":
		return
	var now=Time.get_ticks_usec()
	if not frame_measure:
		previous=now
		RenderingServer.viewport_set_measure_render_time(get_viewport().get_viewport_rid(),true)
		frame_measure=true
	var ms=(now-previous)*.001
	previous=now
	var q=game.snapshot
	var times=q.get("check",{}).get("times",[])
	var fx=game.physics_world.fx if game.physics_world else null
	var row=[elapsed,snappedf(ms,.01),snappedf(game.render_ms,.01),snappedf(game.dynamics_ms,.01),
		snappedf(game.environment_ms,.01),snappedf(game.ui_ms,.01),
		snappedf(times[0],.01) if times.size()>1 else -1.,snappedf(times[1],.01) if times.size()>1 else -1.,
		RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME),
		RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME),
		snappedf(RenderingServer.viewport_get_measured_render_time_gpu(get_viewport().get_viewport_rid()),.01),
		snappedf(RenderingServer.viewport_get_measured_render_time_cpu(get_viewport().get_viewport_rid())+RenderingServer.get_frame_setup_time_cpu(),.01)]
	if fx:
		row.append(fx.active.size());row.append(fx.debris.size());row.append(fx.fires.size());row.append(fx.blasts.size())
		row.append(fx.cards.visible_instance_count);row.append(fx.fire_lights.filter(func(l):return l.visible).size())
	else:
		for i in 6: row.append(0)
	row.append(0)
	frame_log.append(row)

func profile_summary() -> Dictionary:
	var keys=["elapsed","frame","tick","dynamics","stage","ui","jsUpdate","jsSubmit","draws","primitives","gpu","rcpu"]
	var clean=[]
	for row in frame_log:
		if row[18]==0 and row[0]>=8:
			clean.append(row)
	var out={"frames":clean.size()}
	for i in range(1,keys.size()):
		var values=clean.map(func(r):return r[i])
		if values.is_empty():
			continue
		var sorted=values.duplicate()
		sorted.sort()
		out[keys[i]]={"mean":snappedf(values.reduce(func(a,b):return a+b,0.)/values.size(),.01),
			"p50":snappedf(sorted[int(sorted.size()*.5)],.01),
			"p95":snappedf(sorted[mini(sorted.size()-1,int(sorted.size()*.95))],.01),
			"p99":snappedf(sorted[mini(sorted.size()-1,int(sorted.size()*.99))],.01),
			"max":snappedf(sorted[-1],.01)}
	for key in ["effects_active","debris","fires","blasts","cards","fire_lights"]:
		var idx=12+["effects_active","debris","fires","blasts","cards","fire_lights"].find(key)
		out[key]=clean.map(func(r):return r[idx]).max() if not clean.is_empty() else 0
	return out

# Focused editor route. The release package excludes all inspection commands.
func demolition_command() -> void:
	var order={5:"yard",21:"ignite",322:"fire",330:"lot",553:"wall",593:"fall",
		681:"ruin",688:"boat",709:"plane",836:"parts",851:"clean"}
	if order.has(elapsed):
		game.enqueue(["inspect","demolition",order[elapsed]])
	match elapsed:
		2: game.enqueue(["start"])
		4:
			game.interface.visible=false
			game.enqueue(["inspect","safe"])
		846: game.enqueue(["inspect","close"])
		848: game.enqueue(["again",false])

func demolition_observe() -> void:
	if elapsed<4 or game.snapshot.mode!="play":
		return
	var q=game.snapshot
	var fx=game.physics_world.fx
	var info=q.check.indicators.get("demolition",{})
	var error=q.check.indicators.get("error","")
	if error and error!=last_error:
		last_error=error
		expect(false,"Inspection exception",error)
	for event in q.physics.effects:
		var kind=event[0]
		observed_effects[kind]=observed_effects.get(kind,0)+1
		if kind=="blast":
			blast_frames.append(elapsed)
	peak_fires=maxi(peak_fires,fx.fires.size())
	peak_debris=maxi(peak_debris,fx.debris.size()+fx.flecks.size())
	peak_flecks=maxi(peak_flecks,fx.flecks.size())
	peak_rigid=maxi(peak_rigid,fx.debris.size())
	# 同帧退场的旧碎块不能抵消新建刚体数。
	var bodies={}
	var added=0
	for part in fx.debris:
		var id=part.node.get_instance_id()
		bodies[id]=true
		if not previous_rigid.has(id):
			added+=1
	peak_new_rigid=maxi(peak_new_rigid,added)
	previous_rigid=bodies
	peak_cards=maxi(peak_cards,fx.cards.visible_instance_count)
	if blast_frames.size()==1 and elapsed==blast_frames[0]+13:
		sample("first_blast")
	if blast_frames.size()>=2 and elapsed==blast_frames[1]+15:
		sample("chain")
	match elapsed:
		18:
			expect(info.get("noAccident",false),"Ambient damage cannot destroy a parked car",info)
			expect(info.get("water",false),"Water extinguishes and suppresses only its own deck",info)
			expect(info.get("drums")==2,"Two movable drums in the yard",info)
			sample("yard")
		29:
			expect(info.get("chipped",false) and info.get("fractured",false) and info.get("paidOnce",false),"Two strikes break the barrel and pay once",info)
			expect(q.check.damage.waiting>0 and blast_frames.is_empty(),"Visible delay before first blast")
		291: sample("fire")
		324:
			expect(info.get("chained",[]).size()>=2 and blast_frames.size()>=2 and blast_frames[1]>blast_frames[0]+6,"Secondary blast on a separate simulation tick",info)
			expect(info.get("fronts",0)>=6 and peak_fires>=6 and peak_cards>20,"Spreading persistent flames and smoke",info)
			expect(info.get("propagated",false),"Secondary fire reached fuel beyond the original ignition",info)
			expect(peak_debris>18 and fx.total_shards>30 and info.get("walls",0)>0,"Jolt shards and breached house walls",info)
			expect(info.get("sum",-1)==info.get("loss") and info.get("broken",0)>2,"Debris and chain damage reconcile with ledger",info)
		438: sample("car")
		496: sample("parking_lot")
		528:
			expect(info.get("parked",false) and observed_effects.has("wreck_car") and fx.fragment_meshes.has("door"),"Wheels and body panels from parked car",info)
		566:
			expect(info.get("localHole",0)>0,"Pressure opens actual façade panels",info)
			sample("breach")
		662: sample("collapse")
		684:
			expect(info.get("delayed",false) and info.get("ruin",false) and info.get("noRepeat",false) and observed_effects.has("collapse"),"Unstable building falls, clears passage and pays once",info)
		705:
			expect(info.get("boat",false) and observed_effects.has("wreck_boat") and fx.fragment_meshes.has("hull"),"Moored boat hull fragments",info)
		729:
			expect(info.get("plane",false) and q.check.damage.waiting>0 and not observed_effects.has("wreck_aircraft"),"Aircraft stays on stand until ignition",info)
		829:
			expect(observed_effects.has("wreck_aircraft") and fx.fragment_meshes.has("cabin"),"Aircraft skin fragments",info)
		842:
			expect(observed_effects.has("wreck_train") and fx.fragment_meshes.has("carriage"),"Train panel renderer")
		854:
			expect(info.get("clean",false) and fx.fires.is_empty() and fx.blasts.is_empty(),"New round restores props, walls and fire state",info)
			expect(peak_fires<=24 and peak_cards<=fx.cards.instance_count,"Fire and card pools",[peak_fires,peak_cards])
			expect(peak_rigid<=fx.RIGID_LIMITS[fx.level] and peak_flecks<=fx.FLECK_LIMITS[fx.level] and peak_new_rigid<=14,
				"Separate Jolt and instanced debris budgets",[peak_rigid,peak_flecks,peak_new_rigid])
			expect(game.reported_warnings.is_empty(),"No runtime warnings",game.reported_warnings)
			captured={ "scene":info, "effects":observed_effects, "blasts":blast_frames,
				"peak_fires":peak_fires, "peak_debris":peak_debris, "peak_cards":peak_cards,
				"peak_rigid":peak_rigid, "peak_flecks":peak_flecks, "peak_new_rigid":peak_new_rigid }
			finish()
