# FreeGarage (a modified version of FreeGarage) - GNU GPL v3; see LICENSE and NOTICE.
"""The only door to the network: this computer, the home network (the PS5) and garlicsaves.com.

install() patches the socket module, so it covers every library in the process. main.py calls it before anything else,
in the app and in every tool it starts, and keeps HTTPS inside Python (engine/curlshim.py) so no curl goes around it."""
import ipaddress
import socket

ALLOWED_HOSTS = frozenset({'garlicsaves.com'})
_resolved = set()          # public addresses an allowed host resolved to
_real = {}


class Blocked(OSError):
    pass


def _ip(text):
    try:
        return ipaddress.ip_address(str(text).split('%')[0])
    except ValueError:
        return None


def _local(ip):
    ip = getattr(ip, 'ipv4_mapped', None) or ip
    return ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_unspecified \
        or str(ip) == '255.255.255.255'


def _name_ok(host):
    h = host.lower().rstrip('.')
    return h in ALLOWED_HOSTS or h == 'localhost' or h.endswith(('.localhost', '.local')) \
        or h == socket.gethostname().lower().rstrip('.')


def check_address(address):
    """Raise Blocked unless a connect()/sendto() address is allowed. Non-IP sockets (paths) pass."""
    if not isinstance(address, tuple) or not address:
        return
    host = str(address[0])
    ip = _ip(host)
    if ip is not None:
        if not (_local(ip) or str(ip) in _resolved):
            raise Blocked('FreeGarage blocked a connection to %s' % host)
    elif host and host != '<broadcast>' and not _name_ok(host):
        raise Blocked('FreeGarage blocked a connection to %s' % host)


def _getaddrinfo(host, *args, **kw):
    name = host.decode('ascii', 'replace') if isinstance(host, bytes) else host
    if name and _ip(name) is None and not _name_ok(name):
        raise Blocked('FreeGarage blocked a connection to %s' % name)
    found = _real['getaddrinfo'](host, *args, **kw)
    if name and name.lower().rstrip('.') in ALLOWED_HOSTS:
        _resolved.update(str(_ip(entry[4][0])) for entry in found)
    return found


def _guarded(method, address_of):
    real = _real[method]

    def call(self, *args):
        check_address(address_of(args))
        return real(self, *args)
    return call


def install():
    if _real:
        return
    _real['getaddrinfo'] = socket.getaddrinfo
    socket.getaddrinfo = _getaddrinfo
    for method, address_of in (('connect', lambda a: a[0]), ('connect_ex', lambda a: a[0]),
                               ('sendto', lambda a: a[-1])):
        _real[method] = getattr(socket.socket, method)
        setattr(socket.socket, method, _guarded(method, address_of))
