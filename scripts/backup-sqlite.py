"""Create a new private verified SQLite snapshot; never overwrite a backup."""
import argparse
import hashlib
import os
import sqlite3
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", type=Path)
parser.add_argument("destination", type=Path)
args = parser.parse_args()
source = sqlite3.connect(args.source.resolve().as_uri() + "?mode=ro", uri=True)
target = args.destination.resolve()
fd = os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
os.close(fd)
try:
    dest = sqlite3.connect(target)
    source.execute("BEGIN")
    tables = source.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
    source.backup(dest)
    assert dest.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
    assert not dest.execute("PRAGMA foreign_key_check").fetchall()
    for (name,) in tables:
        query = 'SELECT COUNT(*) FROM "' + name.replace('"', '""') + '"'
        assert source.execute(query).fetchone() == dest.execute(query).fetchone()
    dest.close()
    with target.open("rb") as f:
        print("Verified tables:", len(tables), "SHA256:", hashlib.file_digest(f, "sha256").hexdigest())
except BaseException:
    target.unlink(missing_ok=True)
    raise
finally:
    source.close()
