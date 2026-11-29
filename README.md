# Arklon Arcade

Tribute remakes of the classic Facebook games, all in one game center. An Arklon Labs project.

**Live:** https://games.arklonlabs.com (GitHub Pages)

## How it's laid out

| Folder | What's in it |
|---|---|
| `index.html`, `hub/` | The game center: the featured game, filters and one card per game. Every card comes from `hub/games.js`. |
| `hub/art/` | Card art. These are placeholders; swap any of them for painted art and update the path in `hub/games.js`. |
| `games/arcade/` | The Godot web build. Every game runs from it: `games/arcade/index.html?game=<game>`. |
| `hub/previews/` | Real gameplay clips (5 s) that play on each card on hover. |
| `godot/` | One Godot 4.7 project shared by all the games. `shared/` holds the account, coins and save system every game uses; `games/<game>/` holds each game's own scenes. |
| `tools/` | Helper scripts (for example, the card art generator). |

## The games

| Game | Tribute to | Status |
|---|---|---|
| Space Maintenance Station | the Foundation: Galactic Frontier ad | Coming to iOS and Android (separate commercial app, not in this repo) |
| Pocket Pets | Pet Society | Up next |
| Harvest Hollow | FarmVille | Playable prototype (farm basics) |
| Bistro Block | Restaurant City | Planned |
| Turbo Karts | Krazy Kart | Planned |
| Critter Clash | Wild Ones, with GunBound-style wind | Planned |
| Frost Climb | Icy Tower | Planned |
| Bubble Bay | Bubble Safari / Bubble Witch Saga | Planned |
| Club Neon | Nightclub City | Planned |
| Street Syndicate | Mafia Wars | Planned |
| Yard Beasts | Backyard Monsters | Planned |
| Skyline Town | CityVille | Planned |
| Reef Tank | Happy Aquarium | Planned |

Names are working titles.

## Adding a game

1. Build it in `godot/games/<game>/` using the shared `Account` and `SaveSystem`.
2. Export it for the web into `games/<game>/`.
3. In `hub/games.js`, set its `status` to `"playable"`, `stage` to `3`, and add its `path`.

## Domain

`games.arklonlabs.com` points here with one DNS record at Namecheap:
**CNAME** · host `games` · value `karlx24.github.io`

## Coming later

Accounts, friends, gifting and leaderboards run on a Nakama server (open source), with the Godot client talking to it through `shared/account.gd`.

## Credits and licence

Concept and creative direction: **Karl Salvador**. Built with Claude.
Code in this repo is MIT licensed. Game art is © Arklon Labs.
Space Maintenance Station is a separate commercial app by Arklon Labs. Its code and art are not part of this repo and are not open source.
These are fan tributes made with original art and code. They aren't affiliated with or endorsed by the makers of the original games.
