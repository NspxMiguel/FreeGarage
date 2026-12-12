"""FreeGarage's promise, as a test: nothing under core/ can reach the network or start another program.

It reads every module's imports (not its text) and fails if one names a module that opens sockets, talks HTTP, starts
processes, loads native code or runs code from a string."""
import ast
import pathlib

CORE = pathlib.Path(__file__).resolve().parents[1] / 'core'
FORBIDDEN = {'webbrowser', 'socket', 'ssl', 'select', 'selectors', 'asyncio', 'urllib', 'http', 'ftplib', 'smtplib', 'telnetlib',
             'xmlrpc', 'socketserver', 'webbrowser', 'subprocess', 'multiprocessing', 'ctypes', 'cffi', 'pty',
             'requests', 'httpx', 'aiohttp', 'importlib', 'runpy', 'marshal', 'pickle', 'shelve'}
FORBIDDEN_CALLS = {'eval', 'exec', 'compile', 'system', 'popen'}


def test_no_forbidden_imports_or_calls():
    bad = []
    for path in sorted(CORE.glob('*.py')):
        tree = ast.parse(path.read_text('utf-8'))
        for n in ast.walk(tree):
            if isinstance(n, ast.Import):
                bad += [(path.name, a.name) for a in n.names if a.name.split('.')[0] in FORBIDDEN]
            elif isinstance(n, ast.ImportFrom) and n.module and n.module.split('.')[0] in FORBIDDEN:
                bad.append((path.name, n.module))
            elif isinstance(n, ast.Call):
                f = n.func
                name = f.id if isinstance(f, ast.Name) else f.attr if isinstance(f, ast.Attribute) else ''
                if name in FORBIDDEN_CALLS and not (isinstance(f, ast.Attribute) and isinstance(f.value, ast.Name) and f.value.id == 're'):
                    bad.append((path.name, name + '()'))
    assert not bad, bad


def test_freegarage_package_has_no_outbound_network_or_process_code():
    """The server may listen (http.server) but nothing in freegarage/ may connect out or start another program."""
    pkg = pathlib.Path(__file__).resolve().parents[1] / 'freegarage'
    banned = (FORBIDDEN - {'select', 'selectors', 'asyncio'}) | {'urllib.request', 'http.client'}
    fine = {('server.py', 'webbrowser'), ('__main__.py', 'webbrowser')}       # opens the user's own browser at 127.0.0.1
    bad = []
    for path in sorted(pkg.glob('*.py')):
        for n in ast.walk(ast.parse(path.read_text('utf-8'))):
            names = []
            if isinstance(n, ast.Import):
                names = [a.name for a in n.names]
            elif isinstance(n, ast.ImportFrom) and n.module:
                names = [n.module] + [n.module + '.' + a.name for a in n.names]
            for nm in names:
                top = nm.split('.')[0]
                if nm.startswith('urllib.parse') or (path.name, nm) in fine:    # string parsing only
                    continue
                if nm in banned or (top in banned and top != 'http'):
                    bad.append((path.name, nm))
    assert not bad, bad
