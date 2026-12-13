"""Pictures the player supplies, kept in <data folder>/pictures and never shipped with FreeGarage (most show GTA VI,
(c) Rockstar Games). import_zip copies the car and weapon pictures out of a Save Garage zip the player
downloaded; hair and clothes pictures are files the player drops in hair/<lucia|jason>/ and clothes/<lucia|jason>/,
named <item id>.webp, .png or .jpg."""
import io
import json
import re
import zipfile

KINDS = ('vehicles', 'weapons')       # the two the pages draw
EXT = r'\.(?:webp|png|jpe?g)'
# only these exact shapes are ever written or served, so a zip entry or a URL cannot reach outside the folder
SAFE = re.compile(r'(?:(?:%s)|(?:hair|clothes)/(?:lucia|jason))/[\w-]+%s\Z' % ('|'.join(KINDS), EXT), re.A)
IN_ZIP = re.compile(r'(?:\A|/)ui/art/((?:%s)/[\w-]+\.webp)\Z' % '|'.join(KINDS), re.A)
MAX_ZIP = 200 * 1024 * 1024
MAX_ONE = 2 * 1024 * 1024


def import_zip(data, root):
    """-> how many pictures were copied into root. Raises ValueError when the file holds none."""
    n = 0
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise ValueError('not a zip file') from None
    with z:
        for i in z.infolist():
            m = IN_ZIP.search(i.filename)
            if m and i.file_size <= MAX_ONE:
                dest = root / m.group(1)
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(z.read(i))
                n += 1
            elif re.search(r'(?:\A|/)ui/art/pictures\.js\Z', i.filename) and i.file_size <= MAX_ONE:
                text = z.read(i).decode('utf-8')
                art = json.loads(text[text.index('{', text.index('SG_ART')):text.rindex('}') + 1])
                root.mkdir(parents=True, exist_ok=True)
                (root / 'art.json').write_text(json.dumps(art))
    if not n:
        raise ValueError('no pictures in this zip')
    return n


def index(root):
    """{kind: {key: url}} for what is on disk; hair and clothes are {who: {item id: url}}."""
    out = {k: {} for k in KINDS}
    out.update({k: {'lucia': {}, 'jason': {}} for k in ('hair', 'clothes')})
    if not root.is_dir():
        return out
    for f in root.rglob('*'):
        rel = f.relative_to(root).as_posix()
        if SAFE.match(rel):
            parts = rel.split('/')
            if len(parts) == 2:
                out[parts[0]][f.stem] = '/pictures/' + rel
            else:
                out[parts[0]][parts[1]][f.stem] = '/pictures/' + rel
    try:                                    # the zip's own map: model hash or weapon name -> file
        art = json.loads((root / 'art.json').read_text())
    except (OSError, ValueError):
        art = {}
    for kind in ('vehicles', 'weapons'):
        for key, row in art.get(kind, {}).items():
            rel = '%s/%s' % (kind, row[1])
            if SAFE.match(rel) and (root / rel).is_file():
                out[kind][key] = '/pictures/' + rel
    return out
