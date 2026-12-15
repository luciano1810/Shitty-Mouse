extends Node3D
# Wall display on the south face of the downtown office tower. The viewport is
# sized for a close look. Only refresh it when there is a new animation frame.
const NewsArt=preload("res://ui/news_art.gd")
var feed: SubViewport
var canvas
var last_headline=""
var last_frame=-1
var last_clock=""

func bracket(at: Vector3,dimensions: Vector3,color: Color) -> void:
	var piece=MeshInstance3D.new()
	var box=BoxMesh.new()
	box.size=dimensions
	var finish=StandardMaterial3D.new()
	finish.albedo_color=color
	finish.metallic=.56
	finish.roughness=.33
	box.material=finish
	piece.mesh=box
	piece.position=at
	add_child(piece)

func _ready() -> void:
	name="潮湾新闻大屏"
	var casing=Color("#182334")
	var edge=Color("#586578")
	bracket(Vector3(0,0,-.20),Vector3(12.44,7.19,.36),casing)
	for side in [-1.,1.]:
		bracket(Vector3(0,side*3.54,-.02),Vector3(12.38,.08,.09),edge)
		bracket(Vector3(side*6.14,0,-.02),Vector3(.09,7.09,.09),edge)
		bracket(Vector3(side*4.46,0,-.45),Vector3(.31,7.0,.42),casing)
		bracket(Vector3(side*4.46,-3.59,-.27),Vector3(.46,.14,.64),edge)
	feed=SubViewport.new()
	feed.size=Vector2i(1280,720)
	feed.disable_3d=true
	feed.gui_disable_input=true
	feed.render_target_update_mode=SubViewport.UPDATE_DISABLED
	add_child(feed)
	canvas=NewsArt.new()
	feed.add_child(canvas)
	var screen=MeshInstance3D.new()
	var quad=QuadMesh.new()
	quad.size=Vector2(12.,6.75)
	var display=StandardMaterial3D.new()
	display.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	display.albedo_texture=feed.get_texture()
	display.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR
	quad.material=display
	screen.mesh=quad
	screen.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(screen)

func present(info: Dictionary,camera: Camera3D,reduced: bool) -> void:
	position=Vector3(info.x,info.y,info.z)
	var story: Dictionary=info.story
	var d=camera.position.distance_to(position)
	var frames=1 if reduced else (60 if d<38. else 12)
	var frame=floori(story.progress*frames)
	if visible and story.headline==last_headline and frame==last_frame and last_clock==info.clock and canvas.story.tag==story.tag:
		return
	visible=true
	last_headline=story.headline
	last_clock=info.clock
	last_frame=frame
	canvas.story=story
	canvas.clock=last_clock
	canvas.reduced=reduced
	canvas.queue_redraw()
	feed.render_target_update_mode=SubViewport.UPDATE_ONCE

