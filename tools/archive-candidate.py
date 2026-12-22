"""Assemble the browser-tested public files in a private temporary directory."""
from hashlib import sha256
import json
from pathlib import Path
import sys
from tempfile import mkdtemp
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED


def digest(data):
    return sha256(data).hexdigest()


def package(manifest):
    output = Path(mkdtemp(prefix='wafermind-review-'))
    pending = output / 'candidate.partial'
    names = sorted(manifest)
    with ZipFile(pending, 'x') as archive:
        for name in names:
            path = Path(name)
            if path.is_absolute() or '..' in path.parts or path.as_posix() != name:
                raise ValueError(f'Unexpected path {name}')
            data = path.read_bytes()
            if digest(data) != manifest[name]:
                raise ValueError(f'File changed during testing: {name}')
            archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
    with ZipFile(pending) as archive:
        if archive.namelist() != names or any(digest(archive.read(n)) != manifest[n] for n in names):
            raise ValueError('Archive did not match the tested files')
    result = output / 'WaferMind-Branch-Candidate.zip'
    pending.rename(result)
    print(f'Checked {len(names)} files in {result}')
    print('ZIP SHA-256', digest(result.read_bytes()))


if __name__ == '__main__':
    package(json.load(sys.stdin))
