# FreeGarage

A local-only save editor for GTA VI story saves, with a Liquid Glass web page that runs on your own computer.

Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage)

**This is a modified version of Save Garage, not the official one.** It is not made, checked or supported by NotHGM. For
the official app, use the link above. See `NOTICE` for the licence terms that apply (GNU GPL v3 plus the additional terms).

![First run](docs/screens/desktop-light-1-setup-console.png)
![Garage (made-up cars)](docs/screens/desktop-dark-6-garage.png)
![Money](docs/screens/desktop-dark-5-money.png)

## Status: early (0.1)

| Works and is tested | Present but only checked on empty or made-up saves | Not built yet |
| --- | --- | --- |
| Setup wizard (PS5 regular, PS5 unlocked, Xbox), open a decrypted save, edit cash and bank (cut back to the game's own limits), automatic backup, restore, read-back check | The whole Garage page (cars, plates, parts, condition, owner, tracker, add a car, properties; screenshots use made-up cars) and the engine parts for items, outfits, barber, looks, levels, model glitches (see the Features page; each says if it fits your save) | Getting a save off a PS5 (GarlicSaves client, own-console worker), Xbox, share codes, teleport, the 100% helpers' page, car pictures |

"Experimental" is the original author's label: those parts were written without a console to test on. Nothing but money
has been run against a real save by this project yet.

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
- Editing a save can make the game refuse it. Keep the backups.

## Licence

GNU GPL v3 with the additional terms in `NOTICE`. Game names and artwork belong to their owners; this project is not
endorsed by Rockstar Games or Take-Two Interactive.
