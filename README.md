# Nowhere & Back Again

An orthographic 3D exploration, digging, crafting, and boss-hunting adventure game built with **Three.js + TypeScript + Vite**.

Explore procedurally generated stepped-tile worlds, dig up buried ore, gems, and 64 treasures, craft better weapons, tools, potions, and gear at your cozy island home, climb the 40-floor Skyscraper to discover the Secret Store, light the Strange Candle with a Shard of Saturn's Ring, and defeat **Kaiwan** on the Prison Planet of Saturn.

## Play in the Browser

- **Offline Single-File Build:** Open [`docs/index.html`](./docs/index.html) directly in any modern desktop or mobile browser (Three.js, styles, and all game logic are bundled inline, with offline Service Worker caching and JSON save export/load).
- **GitHub Pages Ready:** Enable GitHub Pages from `main` → `/docs` to play at `https://dezboi.github.io/NaBA/`.

## Controls

| Action | Touch (Upright Two-Thumb) | Keyboard & Mouse |
| --- | --- | --- |
| Walk | Left thumb, anywhere | `W` `A` `S` `D` or Arrow keys |
| Turn view a quarter turn | `⟲` and `⟳` buttons | `Q` and `E` |
| Zoom in or out | Pinch / spread two fingers | Mouse wheel, or `+` and `-` |
| Jump | `↑` Jump button | `Space` |
| Attack (hold to keep swinging) | `⚔️` Weapon button | `J` or Left click |
| Dig (hold to keep digging) | `⛏️` Digging tool button | `F`, `K` or Right click |
| Pick, climb, chop, break rock, fish, or use | Green contextual button | `C` |
| Go home, or back again | `📡` Remote button | `H` |
| Drink a root tonic | `🧪` Bottle button | `R` |
| Pack, Make and Treasure | `🎒` Pack button | `Tab`, `I` or `B` |
| Pause, save, export, load | `☰` Menu button | `Esc` or `P` |

## Worlds & Features

- **Character Creator & Wardrobe:** Customize Morgan's body, skin, hair style/color, eyes, facial hair, and 12 plain clothes colors (changeable anytime at the Mirror at Home), plus 27 collectible outfit pieces across stores and moon-base suit racks.
- **Your Home Island:** Fireplace healing, Kitchen Stove & Pantry, Garden Vegetable Patch, Upstairs Bedroom (Bed, Wardrobe, Mirror), Basement Workroom (Workbench with Weapon Gem/Upgrade socketing, unlimited Storage Chest, Alchemy Table), Front-Door Mailbox (20 deliveries, treasure trading, spare material selling), and up to 24 placeable Home Furniture items.
- **10 Portal Worlds + Two-Kept-Worlds System:** The Plain, The Mountains, The Desert, The Volcanic Lands, The Moon, The Alien Worlds (*Giant Caps*, *Crystal Spires*, *Old Machines*), The City, The Suburbs, The Moon-Base, and the 40-floor Skyscraper (with the Secret Store above Floor 40).
- **50 Monsters, 55 Peaceful Animals & Kaiwan Boss:** Five distinct monster combat archetypes, five tougher wild creatures, the Moon-Base Security Robot, and Kaiwan's 480-HP three-phase arena battle among Saturn's rings.

## Local Development

```bash
npm install
npm run dev
```

Build the standalone single-file HTML export:

```bash
npm run build:standalone -- docs/index.html
```
