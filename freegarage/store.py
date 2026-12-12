"""The workspace: working saves, timestamped backups, undo. Pure file handling, no network.

Layout under the data folder (default ~/.freegarage, or $FREEGARAGE_HOME):
  saves/<name>                     the save being edited
  backups/<name>/<stamp>-<sha8>.bak  every earlier version, never overwritten or deleted by the program
  settings.json                    the user's first-run choice
Rule: nothing is written to a save unless its previous bytes were first copied to backups/ and that copy was read back."""
import hashlib
import json
import os
import re
import tempfile
import time
from pathlib import Path

NAME_RE = re.compile(r'[A-Za-z0-9][A-Za-z0-9._-]{0,63}\Z')
MAX_SAVE = 16 * 1024 * 1024


class StoreError(Exception):
    def __init__(self, code, detail=''):
        super().__init__(code + (': ' + detail if detail else ''))
        self.code, self.detail = code, detail


def default_home():
    return Path(os.environ.get('FREEGARAGE_HOME') or Path.home() / '.freegarage')


class Store:
    def __init__(self, home=None):
        self.home = Path(home) if home else default_home()
        self.saves, self.backups = self.home / 'saves', self.home / 'backups'
        for d in (self.saves, self.backups):
            d.mkdir(parents=True, exist_ok=True)

    # ---- names and paths
    def _name(self, name):
        if not isinstance(name, str) or not NAME_RE.match(name) or name in ('.', '..'):
            raise StoreError('bad_name', 'use letters, digits, dot, dash or underscore (at most 64)')
        return name

    def path(self, name):
        return self.saves / self._name(name)

    def names(self):
        return sorted(p.name for p in self.saves.iterdir() if p.is_file() and NAME_RE.match(p.name))

    def read(self, name):
        p = self.path(name)
        if not p.is_file():
            raise StoreError('not_found', name)
        return p.read_bytes()

    # ---- writing
    def _atomic(self, path, data):
        fd, tmp = tempfile.mkstemp(dir=str(path.parent), prefix='.tmp-')
        try:
            with os.fdopen(fd, 'wb') as f:
                f.write(data)
                f.flush()
                os.fsync(f.fileno())
            os.replace(tmp, path)
        except BaseException:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise

    def backup(self, name, data):
        """Copy data into backups/<name>/ and read it back; returns the backup id. Raises StoreError if it can't."""
        d = self.backups / self._name(name)
        d.mkdir(parents=True, exist_ok=True)
        sha = hashlib.sha256(data).hexdigest()
        stamp = time.strftime('%Y%m%dT%H%M%S', time.gmtime())
        n = 0
        while True:
            bid = '%s-%s%s' % (stamp, sha[:8], '' if n == 0 else '-%d' % n)
            target = d / (bid + '.bak')
            try:
                with open(target, 'xb') as f:                 # 'x': never overwrite an existing backup
                    f.write(data)
                    f.flush()
                    os.fsync(f.fileno())
                break
            except FileExistsError:
                n += 1
            except OSError as e:
                raise StoreError('backup_failed', str(e)) from e
        if hashlib.sha256(target.read_bytes()).hexdigest() != sha:
            raise StoreError('backup_failed', 'the copy did not read back the same')
        return bid

    def import_save(self, name, data):
        if not isinstance(data, (bytes, bytearray)) or not data:
            raise StoreError('empty')
        if len(data) > MAX_SAVE:
            raise StoreError('too_big')
        p = self.path(name)
        if p.is_file():
            self.backup(name, p.read_bytes())
        self._atomic(p, bytes(data))
        return name

    def write_edit(self, name, new, verify):
        """Replace the save with new: back up the old bytes first (refuse if that fails), write, read back, check with
        verify(bytes) -> None (raises on a bad save). If the check fails the old bytes are put back."""
        old = self.read(name)
        bid = self.backup(name, old)                          # refuse to go on when this raises
        p = self.path(name)
        self._atomic(p, new)
        try:
            back = p.read_bytes()
            if back != new:
                raise StoreError('verify_failed', 'the file on disk is not what was written')
            verify(back)
        except Exception as e:
            self._atomic(p, old)
            if isinstance(e, StoreError):
                raise
            raise StoreError('verify_failed', str(e)) from e
        return bid

    # ---- backups and undo
    def list_backups(self, name):
        d = self.backups / self._name(name)
        if not d.is_dir():
            return []
        out = []
        for p in sorted(d.glob('*.bak'), reverse=True):
            out.append({'id': p.stem, 'size': p.stat().st_size, 'time': p.stat().st_mtime})
        return out

    def restore(self, name, bid):
        """Put a backup back. The current bytes are backed up first, so a restore can itself be undone."""
        if not isinstance(bid, str) or not re.fullmatch(r'[0-9TZ]+-[0-9a-f]{8}(-\d+)?', bid):
            raise StoreError('bad_backup')
        src = self.backups / self._name(name) / (bid + '.bak')
        if not src.is_file():
            raise StoreError('not_found', bid)
        data = src.read_bytes()
        cur = self.path(name)
        if cur.is_file():
            self.backup(name, cur.read_bytes())
        self._atomic(cur, data)
        return len(data)

    # ---- settings
    def settings(self):
        try:
            v = json.loads((self.home / 'settings.json').read_text('utf-8'))
            return v if isinstance(v, dict) else {}
        except (OSError, ValueError):
            return {}

    def set_settings(self, value):
        self._atomic(self.home / 'settings.json', json.dumps(value, indent=1).encode())
