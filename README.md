# FreeGarage

A local-only save editor for GTA VI story saves, with a Liquid Glass web page that runs on your own computer.

Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage)

**This is a modified version of Save Garage, not the official one.** It is not made, checked or supported by NotHGM. For
the official app, use the link above. See `NOTICE` for the licence terms that apply (GNU GPL v3 plus the additional terms).

| First run | Money | Garage |
| --- | --- | --- |
| ![First run](docs/screens/desktop-dark-1-setup-console.png) | ![Money](docs/screens/desktop-dark-5-money.png) | ![Garage, made-up cars](docs/screens/garage-desktop-dark.png) |

| Wardrobe | Gear | Progress | Share |
| --- | --- | --- | --- |
| ![Wardrobe](docs/screens/wardrobe-desktop-dark.png) | ![Gear](docs/screens/gear-desktop-dark.png) | ![Progress](docs/screens/progress-desktop-dark.png) | ![Share](docs/screens/share-desktop-dark.png) |

The Garage, Wardrobe, Gear, Progress and Share screenshots are made with made-up data shaped like what the engine reads from a
full save (`scripts/page_fixtures.py`). No real GTA VI save was available to this project.

## What is in it

- **Home, Money, Settings:** setup wizard, open a decrypted save, cash and bank, automatic backups and restore.
- **Garage:** cars, plates, upgrades, condition, owner, tracker and red-tag removal, add, remove, replace, move, renumber, garages you do not own.
- **Wardrobe:** saved outfits, barber, nail salon, tattoos, story hairstyles, other characters' looks and body sliders, model swap.
- **Gear:** consumables, guns, finishes, extra parts and standout weapons, missing ammo, an item catalogue, inventory repair.
- **Progress:** the 100% checklist and every completion part, health, armour, time, levels and capacity, fog, radio, contacts, news, where you load in, story fixes.
- **Share:** vehicle share codes and `.sgvehicle.json` files, out and in.

With no save of your own open, the pages work as a catalogue: every car, outfit, hair, weapon and checklist line is listed, and only the made-up demo save's money can be changed.

## Pictures

FreeGarage ships no game artwork. In **Settings, Pictures** you can pick a Save Garage zip that you downloaded yourself; its car and weapon pictures are copied into `~/.freegarage/pictures` and shown in the Garage and Gear pages. They are (c) Rockstar Games and stay on your computer.

Save Garage draws hair and clothes previews from models on its author's server, so they are not in that zip. To see them here, add your own pictures as `pictures/hair/lucia/<item id>.png` (or `.webp`, `.jpg`), the same for `jason` and for `pictures/clothes/`.

## Run it

You need Python 3.10 or newer. No other packages, no install step, nothing is downloaded.

```
python3 -m freegarage          # macOS and Linux
py -m freegarage               # Windows
```

It prints an address like `http://127.0.0.1:8765/` and opens it. Press Ctrl+C to stop. `--port`, `--home` (data folder,
default `~/.freegarage`) and `--no-open` are available. Try the "demo save" button first: it is made up, not from the game.

## What stays on your computer

- The server listens on `127.0.0.1` only and refuses any request whose Host or Origin is not itself.
- No telemetry, no updater, no relay, no third-party script, font or image. The page's policy is `default-src 'self'`.
- Your saves and backups live in the data folder. Backups are timestamped, never overwritten and never deleted by the app.
- Every write backs up the original first, refuses to write if the backup fails, re-reads the written file, and puts the
  old one back if it does not check out. Restoring also makes a backup of what you had.
- The one outside address FreeGarage may ever contact is `garlicsaves.com`, only if you pick GarlicSaves in the first-run
  box and press Agree. That client is not written yet, so right now nothing makes any connection. The rule lives in
  `freegarage/netguard.py` and is tested; `tests/test_core_has_no_network.py` fails if any module imports socket, HTTP
  client or process code.

## Tests and screenshots

```
python3 -m venv .venv && .venv/bin/python -m pip install pytest
.venv/bin/python -m pytest tests -q
bun scripts/screens.mjs        # needs a Playwright install, writes docs/screens/
```

`docs/removed-tests.md` lists the upstream tests left out because they tested the old web page.

## What this does not do

- It does not bundle game artwork. The original ships Rockstar/Take-Two pictures that are not under the GPL; they are left
  out here.
- It does not encrypt or decrypt PS5 saves. A PS5 save is bound to your console and account; something else has to
  decrypt it first.
- Teleport has no ground map here, so it cannot check that a spot is on solid ground.
- Editing a save can make the game refuse it. Keep the backups.

## Licence

GNU GPL v3 with the additional terms in `NOTICE`. Game names and artwork belong to their owners; this project is not
endorsed by Rockstar Games or Take-Two Interactive.
