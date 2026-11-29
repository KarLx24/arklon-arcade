extends Node
## Opens the game named in the page address (for example ?game=pocket_pets),
## so the hub can launch any game from the same build.

const DEFAULT_GAME := "pocket_pets"

func _ready() -> void:
	var slug := DEFAULT_GAME
	if OS.has_feature("web"):
		var from_url = JavaScriptBridge.eval("new URLSearchParams(location.search).get('game') || ''")
		if from_url is String and from_url != "":
			slug = from_url
	var scene_path := "res://games/%s/main.tscn" % slug
	if not ResourceLoader.exists(scene_path):
		push_warning("No game called '%s', opening %s" % [slug, DEFAULT_GAME])
		scene_path = "res://games/%s/main.tscn" % DEFAULT_GAME
	get_tree().change_scene_to_file.call_deferred(scene_path)
