# FreeGarage

A story-save editor for GTA VI that runs on your own computer: pull the save from your PS5, edit it, send it back.

**FreeGarage is a modified version of Save Garage. It is not the official one, and NotHGM does not make, check or
support it.** Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage)

## What is different

- The program can only reach this computer, your home network (the PS5) and `garlicsaves.com`
  (`engine/netguard.py`, tested in `tests/test_netguard.py`).
- No self-update, no community queue or shared workers, no 3D model server, no support buttons.
- HTTPS stays inside Python, so no `curl` process goes around the guard.
- No game artwork in the repository. Pictures placed in `~/.freegarage/art` and `~/.freegarage/map` are used.

## Run

Python 3.10 or newer.

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt          # Windows: .venv\Scripts\pip install -r requirements.txt
.venv/bin/python engine/main.py --open             # Windows: .venv\Scripts\python engine\main.py --open
```

The game's map and pictures are not in this repository. To fetch them from the upstream project into
`~/.freegarage` (the Teleport tab and the pictures need them):

```sh
scripts/fetch_game_art.sh
```

You sign in to your GarlicSaves account once, on their website; the computer stays signed in. Your password is never
typed into FreeGarage. Keep the original save: FreeGarage is experimental and comes with no warranty.

## Licence

GNU GPL v3 with the additional terms in [NOTICE](NOTICE); see [LICENSE](LICENSE) and [CREDITS.md](CREDITS.md).
