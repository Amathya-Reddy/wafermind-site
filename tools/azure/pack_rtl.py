"""Offline packaging step, run once in the pinned LibreLane image, never per job.

Extract the actual tools used by validate and simulate and the shared libraries
resolved by their Nix loader. Keep their original paths, including Icarus VPI.
The output is a private release artifact, not a customer build artifact.
"""
import gzip
import hashlib
import os
from pathlib import Path
import re
import subprocess
import tarfile

STORE = Path('/nix/store')
IVERILOG = STORE / '7rgq5ypf8s7lv7x7y0j4v6v341wvzx4b-iverilog-13.0'
YOSYS = STORE / 'sb5jl6i95l4g1wzv91ykhyyqmj7604gy-yosys-0.71'
LOADER = STORE / '754mnxiiif3q5jm5qvczm0a0d50bp9zf-glibc-2.44-57/lib/ld-linux-x86-64.so.2'


def sources():
    files = {LOADER}
    # Yosys initializes its embedded interpreter even for Verilog-only work.
    stdlib = STORE / 'b27pfnr0b9d0xqjfasrh6nr0lwpfp4zl-python3-3.14.10/lib/python3.14'
    files.update(p for p in stdlib.rglob('*.py') if 'site-packages' not in p.parts)
    for root in (IVERILOG, YOSYS, STORE / '2pp4p392iwkl3aqn11mkp19924giiw41-tcl-8.6.16',
                 STORE / '1cyiaq51190ixf0i9zs3rk4wqrfcxsvl-bash-5.3p20'):
        if not root.is_dir():
            raise ValueError('Check the pinned Nix build')
        for path in root.rglob('*'):
            if not path.is_file() or path.name in ('yosys-abc', 'abc'):
                continue
            files.add(path)
            with path.open('rb') as src:
                if src.read(4) != b'\x7fELF':
                    continue
            result = subprocess.run([LOADER, '--list', path], capture_output=True, text=True)
            if result.returncode and 'statically linked' not in result.stdout:
                raise RuntimeError(f'Unresolved dependencies for {path.name}')
            files.update(Path(p) for p in re.findall(r'/nix/store/[^\s]+', result.stdout))
    return sorted(files)


def package(output):
    with open(output, 'wb') as raw, gzip.GzipFile(filename='',fileobj=raw,mode='wb',mtime=0,compresslevel=5) as stream:
        with tarfile.open(fileobj=stream,mode='w|',dereference=True) as archive:
            for path in sources():
                if not path.resolve().is_relative_to(STORE) or not path.is_file():
                    raise ValueError('Only Nix files belong in the simulation release')
                info = archive.gettarinfo(str(path), arcname=str(path.relative_to(STORE)))
                info.uid = info.gid = info.mtime = 0
                info.uname = info.gname = ''
                info.mode = 0o755 if os.access(path, os.X_OK) else 0o644
                with path.open('rb') as data:
                    archive.addfile(info, data)
    with open(output, 'rb') as src:
        return hashlib.file_digest(src,'sha256').hexdigest()


if __name__ == '__main__':
    print(package('/tmp/rtl.tar.gz'))
