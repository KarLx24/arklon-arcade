extends Control
## Pocket Pets (tribute to Pet Society). Placeholder until the prototype lands.

func _ready() -> void:
	$Center/Box/Coins.text = "%s · %d coins" % [Account.display_name, Account.coins]
