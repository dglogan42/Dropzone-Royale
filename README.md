# Dropzone Royale

**Linux-native battle royale** — drop from the plane, loot the map, survive the blue zone, be the last standing.

Original open-source game inspired by the **battle-royale** genre (including design patterns popularized by titles such as [PUBG: BATTLEGROUNDS](https://store.steampowered.com/app/578080/PUBG_BATTLEGROUNDS/) on Steam).

> **Not affiliated with** PUBG Corporation, Krafton, Bluehole, or Valve.  
> **Not** a reverse-engineered or asset-copied port of PUBG.  
> No proprietary game files are included or required.

| | |
|--|--|
| **Platform** | Linux (also any modern browser) |
| **Engine** | HTML5 Canvas · no install deps |
| **Players** | You + AI rivals (~48) |
| **License** | MIT (code) — see [LICENSE](LICENSE) |

## Features

- **Plane drop** — ride the flight path, **Space** to jump  
- **Loot** — weapons (pistol, SMG, AR, marksman, shotgun), ammo, armor, medkits  
- **Shrinking zone** — white safe ring, blue damage outside  
- **Combat** — mouse aim, LMB fire, reload, weapon slots 1–3  
- **Minimap** · kill count · alive count · HP / armor bars  
- **Offline** — no account, no anti-cheat, no network required  

## Run on Linux

```bash
cd dropzone-royale-linux
./scripts/run-linux.sh
# opens http://127.0.0.1:8765
```

Or:

```bash
cd www
python3 -m http.server 8765 --bind 127.0.0.1
xdg-open http://127.0.0.1:8765
```

Optional desktop launcher (user install):

```bash
./scripts/install-desktop.sh
# then: applications menu → Dropzone Royale
```

### Real PUBG on Linux (Steam)

This project does **not** replace official PUBG. To play the real game:

1. Install [Steam for Linux](https://store.steampowered.com/about/)  
2. Library → PUBG → Properties → Compatibility → **Proton** (Experimental / latest GE as needed)  
3. App ID: **578080**  

ProtonDB: community reports vary by GPU/driver.

## Controls

| Action | Key |
|--------|-----|
| Move | WASD / arrows |
| Aim | Mouse |
| Fire | LMB |
| Jump from plane | Space |
| Pick up | E |
| Reload | R |
| Weapon slots | 1 / 2 / 3 |
| Medkit | F or Q |

## Project layout

```
dropzone-royale-linux/
├── www/                 # game (index + css + js)
├── scripts/run-linux.sh
├── scripts/install-desktop.sh
├── linux/dropzone-royale.desktop
├── README.md
├── LICENSE
└── .gitignore
```

## Disclaimer

Battle royale gameplay ideas are a genre, not a copyrightable monopoly.  
Names, logos, maps, models, audio, and netcode of **PUBG: BATTLEGROUNDS** remain property of their owners. Do not redistribute PUBG binaries with this repository.
