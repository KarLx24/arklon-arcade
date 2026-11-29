extends Node
## Saves each game's progress as its own JSON file in user://saves/.
## In a browser build, user:// is kept in the browser's storage.

const SAVE_DIR := "user://saves"

func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(SAVE_DIR)

func save_data(key: String, data: Dictionary) -> void:
	var f := FileAccess.open("%s/%s.json" % [SAVE_DIR, key], FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(data))

func load_data(key: String) -> Dictionary:
	var path := "%s/%s.json" % [SAVE_DIR, key]
	if not FileAccess.file_exists(path):
		return {}
	var parsed = JSON.parse_string(FileAccess.get_file_as_string(path))
	return parsed if parsed is Dictionary else {}
