extends Node
## The player's account, shared by every game.
## For now it's a local guest profile. Later this talks to the Nakama server
## (sign-in, friends, gifts) and the rest of the games won't need to change.

signal coins_changed(total: int)

var display_name := "Guest"
var coins := 0
var signed_in := false

func _ready() -> void:
	var data := SaveSystem.load_data("account")
	display_name = data.get("display_name", display_name)
	coins = int(data.get("coins", coins))

func add_coins(amount: int) -> void:
	coins = max(0, coins + amount)
	coins_changed.emit(coins)
	SaveSystem.save_data("account", {"display_name": display_name, "coins": coins})
