"""FreeGarage may only reach this computer, the home network and garlicsaves.com."""
import pathlib
import sys

import pytest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'engine'))
import netguard  # noqa: E402


@pytest.mark.parametrize('host', ['127.0.0.1', '192.168.1.20', '10.0.0.5', '169.254.1.1', '255.255.255.255',
                                  '::1', 'fe80::1%en0', 'garlicsaves.com', 'localhost'])
def test_allowed(host):
    netguard.check_address((host, 443))


@pytest.mark.parametrize('host', ['8.8.8.8', '::ffff:8.8.8.8', 'savegarage.dev', 'pool.savegarage.dev',
                                  'api.github.com', 'discord.com', 'evilgarlicsaves.com', 'garlicsaves.com.evil.net'])
def test_blocked(host):
    with pytest.raises(netguard.Blocked):
        netguard.check_address((host, 443))


def test_installed_guard_stops_real_sockets(monkeypatch):
    import socket
    for owner, name in ((socket, 'getaddrinfo'), (socket.socket, 'connect'), (socket.socket, 'connect_ex'),
                        (socket.socket, 'sendto')):
        monkeypatch.setattr(owner, name, getattr(owner, name))     # the patches end with this test
    monkeypatch.setattr(netguard, '_real', {})
    netguard.install()
    with pytest.raises(netguard.Blocked):
        socket.getaddrinfo('savegarage.dev', 443)
    with socket.socket() as s, pytest.raises(netguard.Blocked):
        s.connect(('93.184.216.34', 80))
