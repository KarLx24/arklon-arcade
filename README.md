# Arklon Arcade

Our own games and tribute remakes of the classic Facebook games, all in one game center. An Arklon Labs project.

**Live:** https://games.arklonlabs.com (GitHub Pages)

## How it's laid out

| Folder | What's in it |
|---|---|
| `index.html`, `hub/` | The game center: the featured game, filters and one card per game. Every card comes from `hub/games.js`. |
| `hub/art/` | Card art: screenshots of the real games, and concept pictures for the ideas. |
| `games/arcade/` | The Godot web build. Every game runs from it: `games/arcade/index.html?game=<game>`. |
| `hub/previews/` | Real gameplay clips (5 s) that play on each card on hover. |
| `godot/` | One Godot 4.7 project shared by all the games. `shared/` holds the account, coins and save system every game uses; `games/<game>/` holds each game's own scenes. |
| `tools/` | Helper scripts (for example, the card art generator). |

## The games

| Game | Tribute to | Status |
|---|---|---|
| Tides of the Moonpearl | Our own original | Playable on arklonlabs.com |
| Wriggle Down | Our own original | Playable on arklonlabs.com |
| Halvenstar | Our own original | Playable on arklonlabs.com |
| Odd Sock | Our own original | Prototype, on hold |
| Space Maintenance Station | the Foundation: Galactic Frontier ad | Playable on arklonlabs.com (separate commercial app, not in this repo) |
| Hue Wash | Our own original | Playable on arklonlabs.com |
| Untitled card game | Our own original | Idea |
| Lintlings (was Pocket Pets) | Pet Society | Idea, up next |
| Weatherwick (was Harvest Hollow) | FarmVille | Playable prototype (farm basics, still in the code as Harvest Hollow) |
| Nine Floor Supper (was Bistro Block) | Restaurant City | Idea |
| Parcel Derby (was Turbo Karts) | Krazy Kart | Idea |
| The Pear War (was Critter Clash) | Wild Ones (with GunBound touches) | Idea |
| Quiet Upstairs (was Frost Climb) | Icy Tower | Idea |
| Word Got Out (was Bubble Bay) | Bubble Safari and Bubble Witch Saga | Idea |
| Long Shadow Club (was Club Neon) | Nightclub City | Idea |
| Owe Me One (was Street Syndicate) | Mafia Wars | Idea |
| Halfbuilts (was Yard Beasts) | Backyard Monsters | Idea |
| Misprint (was Skyline Town) | CityVille | Idea |
| Tunefin (was Reef Tank) | Happy Aquarium | Idea |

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
