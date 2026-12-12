"""FreeGarage: a local-only save editor for GTA VI story saves.

Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage). This is a modified, unofficial version.
"""
import pathlib
import sys

__version__ = '0.1.0.dev0'
ROOT = pathlib.Path(__file__).resolve().parents[1]
CORE = ROOT / 'core'
if str(CORE) not in sys.path:             # the engine modules in core/ import each other by bare name
    sys.path.insert(0, str(CORE))
