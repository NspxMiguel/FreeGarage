"""Puts core/ on the import path, because the engine modules import each other by bare name."""
import pathlib
import sys

CORE = pathlib.Path(__file__).resolve().parents[1] / 'core'
sys.path.insert(0, str(CORE))
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
