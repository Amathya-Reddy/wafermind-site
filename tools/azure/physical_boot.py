"""Bootstrap a disposable physical job. Only the API embeds this file in its command."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
import posixpath
import shutil
import tempfile
import time
import urllib.request
import zipfile

BLOCK = 16 * 1024**2
LIMIT = 1536 * 1024**2


def download(url, dest):
    # A bounded number of independent reads from the same versioned blob.
    with urllib.request.urlopen(urllib.request.Request(url, method='HEAD'), timeout=20) as head:
        size = int(head.headers['Content-Length'])
    if not 0 < size <= LIMIT:
        raise ValueError('Invalid runtime size')
    dest.truncate(size)

    def part(start):
        end = min(start + BLOCK, size) - 1
        req = urllib.request.Request(url, headers={'Range': f'bytes={start}-{end}'})
        for attempt in range(3):
            try:
                with urllib.request.urlopen(req, timeout=30) as response:
                    if response.status != 206 or response.headers.get('Content-Range') != f'bytes {start}-{end}/{size}':
                        raise ValueError('Invalid runtime range')
                    data = response.read(end-start+2)
                if len(data) != end-start+1:
                    raise OSError('Short runtime read')
                if os.pwrite(dest.fileno(), data, start) != len(data):
                    raise OSError('Short runtime write')
                return
            except OSError:
                if attempt == 2:
                    raise
                time.sleep(attempt+1)

    with ThreadPoolExecutor(6) as pool:
        list(pool.map(part, range(0,size,BLOCK)))


def install(src, digest, image, root='/nix/store'):
    src.seek(0)
    if hashlib.file_digest(src, 'sha256').hexdigest() != digest:
        raise ValueError('Physical release integrity failure')

    def path(name):
        if not name or any(p in ('', '.', '..') for p in name.split('/')):
            raise ValueError('Invalid runtime path')
        return os.path.join(root, name)

    # The destination is always new. No link is created until regular files
    # are in place. Nothing outside this release is writable by the installer.
    os.makedirs(root)
    with zipfile.ZipFile(src) as z:
        if sum(m.file_size for m in z.infolist()) > 4*1024**3:
            raise ValueError('Physical runtime exceeds the storage budget')
        meta = json.loads(z.read('runtime.json'))
        if meta['image'] != image:
            raise ValueError('Wrong physical toolchain')
        directories = set()
        for item in z.infolist():
            if item.filename == 'runtime.json':
                continue
            filename = path(item.filename)
            directory = os.path.dirname(filename)
            if directory not in directories:
                os.makedirs(directory, exist_ok=True)
                directories.add(directory)
            with z.open(item) as source, open(filename, 'xb') as out:
                shutil.copyfileobj(source, out, 1024**2)
            os.chmod(filename, 0o755 if (item.external_attr >> 16) & 0o111 else 0o644)
        links = []
        for name, target in meta['links'].items():
            parent = os.path.dirname(path(name))
            if not posixpath.normpath(posixpath.join(parent, target)).startswith(root+'/'):
                raise ValueError('External runtime link')
            os.makedirs(parent, exist_ok=True)
            links.append((target, path(name)))
        for target, filename in links:
            os.symlink(target, filename)
    return meta


def start(req, image, python):
    tools = req.pop('physicalTools')
    with tempfile.TemporaryFile() as release:
        download(tools['url'], release)
        meta = install(release, tools['sha256'], image)

    # Replace the bootstrap process with the original Nix Python. No second
    # job, extra credentials, or network access for the design subprocess.
    env = dict(os.environ, PATH=meta['path'], NIX_PYTHONPATH=meta['pythonpath'],
               LANG='C.UTF-8', LC_ALL='C.UTF-8')
    # The Nix Python uses its own OpenSSL build. Use the CA bundle from
    # that same verified image even when the OS stores trust elsewhere.
    cert = '/nix/store/59xjwn1gim9ig7vq4fsad01rkmz31ry2-nss-cacert-3.131.1/etc/ssl/certs/ca-bundle.crt'
    if not os.path.isfile(cert):
        raise ValueError('Missing physical runtime CA bundle')
    env.update(SSL_CERT_FILE=cert, NIX_SSL_CERT_FILE=cert, GIT_SSL_CAINFO=cert)
    with tempfile.TemporaryFile() as payload:
        payload.write(json.dumps(req,separators=(',',':')).encode())
        payload.seek(0)
        os.dup2(payload.fileno(), 0)
        os.execve(python, [python, '-B', '-u', '-c',
            "import base64,io,json,sys,zipfile\n"
            "req=json.load(sys.stdin)\n"
            "with zipfile.ZipFile(io.BytesIO(base64.b64decode(req.pop('kit')))) as z:z.extractall('/opt/wm')\n"
            "sys.path.insert(0,'/opt/wm')\n"
            "import worker\n"
            "raise SystemExit(0 if worker.run(req)=='completed' else 1)"], env)
