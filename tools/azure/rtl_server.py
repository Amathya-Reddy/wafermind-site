"""Internal HTTP scaler for one RTL execution at a time. No account keys.

Only a signed, one-use Azure request in the configured account can start work.
The actual controller runs in a fresh process with the original worker sandbox.
"""
import base64
import hashlib
import http.server
import io
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import tarfile
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile

ROOT=Path('/tmp/design')
TOOLS=Path('/nix/store')
CODE=Path('/opt/wm')
PATH='/nix/store/7rgq5ypf8s7lv7x7y0j4v6v341wvzx4b-iverilog-13.0/bin:/nix/store/sb5jl6i95l4g1wzv91ykhyyqmj7604gy-yosys-0.71/bin:/usr/bin:/bin'
CHILD="""import json,sys
sys.path.insert(0,'/opt/wm')
import worker
raise SystemExit(0 if worker.run(json.load(sys.stdin))=='completed' else 1)
"""


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None


def scoped(url,path):
    parsed=urllib.parse.urlsplit(url)
    if (parsed.scheme!='https' or parsed.netloc!=os.environ['ACCOUNT']+'.blob.core.windows.net'
            or parsed.path!='/'+path or not parsed.query or parsed.fragment):
        raise ValueError('Invalid capability')
    return url


def fetch(url,path,limit,sha):
    with urllib.request.build_opener(NoRedirect).open(scoped(url,path),timeout=25) as response:
        data=response.read(limit+1)
    if len(data)>limit or hashlib.sha256(data).hexdigest()!=sha:
        raise ValueError('Invalid release')
    return data


def prepare(req):
    tools=req.pop('rtlTools')
    digest=os.environ['RTL_TOOLS_SHA256']
    kit=base64.b64decode(req.pop('kit'),validate=True)
    if tools['sha256']!=digest or hashlib.sha256(kit).hexdigest()!=os.environ['KIT_SHA256']:
        raise ValueError('Worker version mismatch')
    if not TOOLS.exists():
        data=fetch(tools['url'],'releases/rtl-'+digest+'.tar.gz',96*1024**2,digest)
        tmp=TOOLS.with_name('install')
        shutil.rmtree(tmp,ignore_errors=True)
        with tarfile.open(fileobj=io.BytesIO(data),mode='r:gz') as archive:
            archive.extractall(tmp,filter='data')
        tmp.rename(TOOLS)
    if not CODE.exists():
        tmp=CODE.with_name('install')
        shutil.rmtree(tmp,ignore_errors=True)
        with zipfile.ZipFile(io.BytesIO(kit)) as archive:
            archive.extractall(tmp)
        tmp.rename(CODE)


def cancelled(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url,method='HEAD'),timeout=3):
            return True
    except urllib.error.HTTPError as exc:
        if exc.code!=404:raise
    return False


def purge():
    # The existing worker changes session before dropping to UID 10001.
    # Never let a cancelled simulator or its files reach a subsequent run.
    for _ in range(20):
        # As PID 1 we adopt grandchildren if the controller is cancelled.
        # Reap them before scanning, since SIGKILL cannot remove a zombie.
        try:
            while os.waitpid(-1,os.WNOHANG)[0]:pass
        except ChildProcessError:pass
        live=False
        for entry in Path('/proc').glob('[0-9]*'):
            try:
                if entry.stat().st_uid==10001:
                    live=True
                    os.kill(int(entry.name),signal.SIGKILL)
            except ProcessLookupError:pass
            except FileNotFoundError:pass
        if not live:break
        time.sleep(.05)
    else:os._exit(1)
    for path in (ROOT,*Path('/tmp').iterdir(),*Path('/dev/shm').glob('*')):
        try:
            if path!=ROOT and path.lstat().st_uid!=10001:continue
            if path.is_symlink() or not path.is_dir():path.unlink()
            else:shutil.rmtree(path)
        except FileNotFoundError:pass


def execute(msg):
    uid=msg['id']
    if not re.fullmatch('[a-f0-9]{32}',uid):raise ValueError('Bad job ID')
    base='runs/'+uid+'/'
    raw=fetch(msg['url'],base+'request.json',150*1024**2,msg['sha'])
    req=json.loads(raw)
    del raw
    if req['id']!=uid or req['project']['target'] not in ('validate','simulate'):
        raise ValueError('Invalid execution')
    claim=scoped(req.pop('claim'),base+'claim')
    stop=scoped(req.pop('stop'),base+'stop')
    # A repeated HTTP delivery cannot run a second simulator.
    headers={'x-ms-blob-type':'BlockBlob','If-None-Match':'*'}
    try:
        with urllib.request.urlopen(urllib.request.Request(claim,b'1',headers,method='PUT'),timeout=8):pass
    except urllib.error.HTTPError as exc:
        if exc.code in (409,412):return 'duplicate'
        raise
    if cancelled(stop):return 'cancelled'
    prepare(req)
    purge()
    if cancelled(stop):return 'cancelled'
    child=None
    try:
        # Use a root-owned temporary input file without a directory entry.
        import tempfile
        with tempfile.TemporaryFile() as body:
            body.write(json.dumps(req,separators=(',',':')).encode())
            body.seek(0)
            child=subprocess.Popen([sys.executable,'-IB','-c',CHILD],stdin=body,
                stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True,
                env=dict(PATH=PATH,LANG='C.UTF-8'))
        deadline=time.monotonic()+835
        while time.monotonic()<deadline:
            try:
                code=child.wait(timeout=1.0)
                return 'finished' if code in (0,1) else 'failed'
            except subprocess.TimeoutExpired:
                if cancelled(stop):return 'cancelled'
        return 'failed'
    finally:
        if child and child.poll() is None:
            child.kill()
            child.wait()
        try:purge()
        except Exception:os._exit(1)


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self,*args):pass

    def do_GET(self):
        self.send_response(204 if self.path=='/health' else 404)
        self.end_headers()

    def do_POST(self):
        self.connection.settimeout(10)
        try:
            n=int(self.headers['Content-Length'])
            if self.path!='/run' or not 0<n<=4096:raise ValueError('Invalid request')
            result=execute(json.loads(self.rfile.read(n)))
        except Exception as exc:
            print('Controller error',type(exc).__name__,flush=True)
            result='failed'
        data=result.encode()
        self.send_response(200)
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def listen_address():
    if os.getenv('LOCAL_RTL')=='1':return ('127.0.0.1',8091)
    return ('0.0.0.0',8080)


if __name__=='__main__':
    http.server.HTTPServer(listen_address(),Handler).serve_forever()
