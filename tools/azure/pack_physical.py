"""Create a private runtime ZIP from the pinned linux/amd64 LibreLane image.

Run once per toolchain release, outside any user job. The two inputs are
content-addressed OCI objects. Never pack a mutable host /nix/store.
"""
import argparse
import hashlib
import json
from pathlib import Path
import posixpath
import shutil
import tarfile
import urllib.request
import zipfile

from contract import IMAGE

SOURCE = 'ghcr.io/librelane/librelane@sha256:95c84e53d1859d0c2a1a766038679845b0cfd215d317785880c909d949818e07'
LAYER = 'f8a162874268c7f860c5f716586883f69f257916ec8e9417c955c0df52a29764'
CONFIG = '262e41929dc9146ea00a05c6131d33195e2e52416b29c0867fd1114bbc926190'
PROFILE = '/nix/store/rrdm7gmypmyj0pdmjlvrckwj8c4zzw76-user-environment'
# No compilation of the tools, Nix evaluation or local documentation in a job.
OMIT = ('460wz94qcqn38ba14jmkvsfc88lzg49v-source', 'clang-21.1.8',
        'clang-21.1.8-lib', 'llvm-21.1.8-lib', 'llvm-18.1.8-lib', 'gcc-16.2.0',
        'verilator-5.054', 'compiler-rt-libc-21.1.8')


def keep(path):
    parts = path.split('/')
    return (parts[0][33:] not in OMIT and
            not path.endswith(('.a', '.pyc', '.pyo')) and
            not any(p in parts for p in ('__pycache__', 'include', 'tests', 'test', 'man', 'doc', 'locale')))


def acquire(path, digest):
    if not path.exists():
        token_url = 'https://ghcr.io/token?service=ghcr.io&scope=repository:librelane/librelane:pull'
        with urllib.request.urlopen(token_url, timeout=30) as response:
            token = json.load(response)['token']
        url = 'https://ghcr.io/v2/librelane/librelane/blobs/sha256:' + digest
        request = urllib.request.Request(url)
        request.add_unredirected_header('Authorization', 'Bearer ' + token)
        with urllib.request.urlopen(request, timeout=120) as response, path.open('xb') as out:
            shutil.copyfileobj(response, out, 1024**2)
    with path.open('rb') as src:
        if hashlib.file_digest(src, 'sha256').hexdigest() != digest:
            raise ValueError('OCI object mismatch')


def package(directory):
    if IMAGE != SOURCE:
        raise ValueError('Review the new toolchain and its Nix inputs first')
    cfg, layer = directory/'config.oci', directory/'layer1805095925'
    acquire(cfg, CONFIG)
    acquire(layer, LAYER)
    env = dict(v.split('=', 1) for v in json.loads(cfg.read_bytes())['config']['Env'])
    search = [p for p in env['PATH'].split(':') if p.startswith('/nix/store/')]
    search += [PROFILE + '/bin', '/usr/bin', '/bin']
    meta = dict(image=IMAGE, path=':'.join(search), pythonpath=env['NIX_PYTHONPATH'], links={})
    output = directory/'physical.zip'
    with zipfile.ZipFile(output, 'x', zipfile.ZIP_DEFLATED, compresslevel=3) as z, \
            tarfile.open(layer, 'r:gz') as tar:
        for member in tar:
            if member.isdir():
                continue
            name = member.name.removeprefix('/nix/store/')
            if name == member.name or '..' in name.split('/') or name.startswith('/'):
                raise ValueError('Unexpected Nix layer path')
            if not keep(name):
                continue
            if member.issym():
                dest = posixpath.normpath(posixpath.join('/nix/store/', posixpath.dirname(name),member.linkname))
                if dest.startswith('/nix/store/'):
                    meta['links'][name] = member.linkname
                continue
            if not member.isfile():
                raise ValueError('Unexpected Nix entry')
            info = zipfile.ZipInfo(name)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = (0o755 if member.mode & 0o111 else 0o644) << 16
            with tar.extractfile(member) as data, z.open(info,'w') as out:
                shutil.copyfileobj(data, out, 1024**2)
        z.writestr(zipfile.ZipInfo('runtime.json'),json.dumps(meta,sort_keys=True,separators=(',', ':')))
    with output.open('rb') as src:
        print('Physical release', output.stat().st_size, hashlib.file_digest(src,'sha256').hexdigest())


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('directory', type=Path)
    package(parser.parse_args().directory)
