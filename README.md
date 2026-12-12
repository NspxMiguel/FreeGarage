# FreeGarage

A small, local-only save editor core for GTA VI story saves. Early work in progress: there is no app window yet, only the
editing engine and its tests.

Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage)

**This is a modified version of Save Garage, not the official one.** It is not made, checked or supported by NotHGM. For
the official app, use the link above. See `NOTICE` for the licence terms that apply (GNU GPL v3 plus the additional terms).

## What is different

- `core/` is the save-editing engine taken from Save Garage at commit `e6cd34b` (tag `base-e6cd34b` in the audit fork), with
  nothing else: no web server, no updater, no relay, no pool, no queue, no telemetry, no bundled game artwork.
- It cannot reach the network or start another program. `tests/test_core_has_no_network.py` reads every module's imports
  and fails if one names a socket, HTTP, process or native-code module.
- Everything runs on your own computer. The one outside service a PS5 save needs (decryption by GarlicSaves) is not part
  of this repository yet; when it is added it will be the only network address, behind an allow-list.

## Run the tests

```
python3 -m venv .venv && .venv/bin/python -m pip install pytest
.venv/bin/python -m pytest tests -q
```

`docs/removed-tests.md` lists the upstream tests left out because they tested the old web page.

## Back up first

Always keep a copy of the original save before editing. A wrongly edited save can be refused by the game.

## Licence

GNU GPL v3 with the additional terms in `NOTICE`. Game names and artwork belong to their owners; this project is not
endorsed by Rockstar Games or Take-Two Interactive.
