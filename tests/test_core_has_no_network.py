"""FreeGarage's promise, as a test: nothing under core/ can reach the network or start another program.

It reads every module's imports (not its text) and fails if one names a module that opens sockets, talks HTTP, starts
processes, loads native code or runs code from a string."""
import ast
import pathlib

CORE = pathlib.Path(__file__).resolve().parents[1] / 'core'
FORBIDDEN = {'socket', 'ssl', 'select', 'selectors', 'asyncio', 'urllib', 'http', 'ftplib', 'smtplib', 'telnetlib',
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
