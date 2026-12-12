"""A small made-up save for trying the app without a console. Nothing in it comes from a real save or from the game.

It has the two protagonists' inventories (cash, a checking account) and the money statistics the editor keeps in step."""
import json
import struct

import freegarage  # noqa: F401  (puts core/ on the import path)
import money as M


def container(sections):
    """JSAV bytes from [(section hash, section text)], in that order, padded to 16 bytes."""
    head = bytearray(b'JSAV' + struct.pack('<III', 3, len(sections), 0) + b'\0' * (20 * len(sections)))
    entries = []
    for h, text in sections:
        entries.append([h, 1, 0, len(head), len(text)])
        head += text
    out = bytearray(head)
    for i, e in enumerate(entries):
        struct.pack_into('<IIIII', out, 16 + 20 * i, *e)
    out += b'\0' * ((-len(out)) % 16)
    return bytes(out)


def _col(kind, vals):
    return {'$content': kind, '$data': list(vals)}


def _inventory(cash, bank):
    rows = [(100, 0, M.joaat('sp_player'), M.joaat('slotid_none'), 1)]
    parents = [100]
    box, slot, _ = M.CHECKING_BOXES[1]                        # the 85,000 box
    rows += [(101, 0, M.joaat('bank_checking'), M.joaat('slotid_banks'), 1), (102, 1, box, M.BOX_SLOT, 1),
             (200, 2, M.MONEY_CAT, slot, bank)]
    parents += [101, 102]
    rows.append((201, 0, M.MONEY_CAT, M.CASH_SLOT, cash))
    return {M.K_MAIN: {M.K_GUID: _col('int64_array', [r[0] for r in rows]), M.K_PARENT: _col('int_array', [r[1] for r in rows]),
                       M.K_ITEM: _col('int_array', [r[2] for r in rows]), M.K_SLOT: _col('int_array', [r[3] for r in rows]),
                       M.K_QTY: _col('int64_array', [r[4] for r in rows]), M.K_FLAG: [False] * len(rows)},
            M.K_ITEMS: _col('int_array', [(k << 4) | 1 for k in range(len(rows))]), M.K_PARENTS: _col('int64_array', parents)}


def build(lucia=(12000, 60000), jason=(8000, 40000)):
    """(cash, bank) for each protagonist -> JSAV bytes."""
    invs = [_inventory(*lucia), _inventory(*jason)]
    inv_txt = json.dumps({'$0x7a47cb05': {'$0xd3f59a5e': {'$0x789bdd41': invs}}}, separators=(',', ':')).encode()
    rows = 600
    table = [(0, 0, 0)] * rows
    for r, (base, owner, value) in zip((10, 11, 12, 20, 21, 22), [
            (M.STAT_CHECKING, 1, lucia[1]), (M.STAT_CASH, 1, lucia[0]), (M.STAT_CASH_PLUS_CHECKING, 1, lucia[0] + lucia[1]),
            (M.STAT_CHECKING, 2, jason[1]), (M.STAT_CASH, 2, jason[0]), (M.STAT_CASH_PLUS_CHECKING, 2, jason[0] + jason[1])]):
        table[r] = (base, owner, value)
    group = {'$0x92f37a48': _col('int_array', [s[0] for s in table]), '$0x4d20ff5b': _col('int_array', [0] * rows),
             '$0x46be9d78': _col('int_array', [s[1] for s in table]), '$0x450ce2f0': _col('int64_array', [s[2] for s in table])}
    root = {'$0x97232209': group}
    st_txt = json.dumps({'$0x7a47cb05': {'$0x0635cbd9': root}}, separators=(',', ':')).encode()
    return container([(M.SEC_INV, inv_txt), (M.SEC_STAT, st_txt)])
