# Save Garage - Copyright (C) 2026 NotHGM - GNU GPL v3 with the additional terms in NOTICE; see LICENSE.
"""1.56.0: a download decrypts one more save in the background (app.request_decrypt). A test that ends while one still
runs would have it finish during the next test, so each test waits for it to end."""
import os
import sys

import pytest

# 1.57.0: no test asks savegarage.dev for the 3D models' grant (engine/assetgrant.py), even in a checkout that has a
# relay.token; tests/test_assetgate_157.py gives the engine its own asker.
os.environ.setdefault('SAVEGARAGE_ASSET_GRANT_URL', 'off')


@pytest.fixture(autouse=True)
def _no_save_left_decrypting():
    yield
    app = sys.modules.get('app')
    if app is not None and hasattr(app, 'decrypts_idle'):
        app.decrypts_idle(10)


# FreeGarage: upstream tests of behaviour this modified version changes on purpose. Each entry is a node-id prefix.
CHANGED_ON_PURPOSE = {
    'the README is FreeGarage\'s own': (
        'test_garage_police_section.py::ThePage::test_readme', 'test_range_rewards_152.py::RangeRewards::test_readme_credits',
        'test_xbox_cloud.py::WayBackText::test_readme', 'test_garage_police_variants.py::TheWords::test_readme_and_credits',
        'test_nopaws.py::TheWords::test_readme'),
    'no third-party 3D model server by default': (
        'test_assetgate_157.py::Index::', 'test_models3d.py::Addresses::test_assets_address',
        'test_models3d.py::Endpoints::test_index', 'test_models3d.py::Endpoints::test_page_policy',
        'test_wardrobe3d_data.py::Engine::test_models3d_names_the_split',
        'test_garage_police_section.py::ThePolicy::test_no_wasm_or_eval_even_with_the_assets'),
    'no support, VIP or Discord buttons': ('test_supportvip_160.py::',),
    'no game art or unused pack folders in the repository': ('test_garage_glitchlab_157.py::Wiring::test_no_pack_data',),
    'needs string lists that exist only on the upstream author\'s machine': (
        'test_saveline.py::Page::test_translated_in_every_language',),
    'map generator tool (not part of the app) fails with current Pillow': ('test_mapbuildings_157.py::Raster::',),
}


def pytest_collection_modifyitems(config, items):
    for item in items:
        name = item.nodeid.split('tests/')[-1]
        for why, prefixes in CHANGED_ON_PURPOSE.items():
            if name.startswith(prefixes):
                item.add_marker(pytest.mark.skip(reason='FreeGarage: ' + why))
