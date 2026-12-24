"""Dispatch one private Azure request to the pinned Tiny Tapeout toolchain."""
import hashlib
import json
import os

PDK='ihp-sg13cmos5l'
IMAGE='ghcr.io/librelane/librelane@sha256:95c84e53d1859d0c2a1a766038679845b0cfd215d317785880c909d949818e07'
PYTHON='/nix/store/c71pi327p8z322294z4kv2bj3pcrdaj2-python3-3.14.10-env/bin/python3'
BOOT="""import base64,hashlib,io,json,os,sys,urllib.request,zipfile
url=os.environ.pop('JOB_SOURCE')
with urllib.request.urlopen(url,timeout=45) as f:raw=f.read()
if hashlib.sha256(raw).hexdigest()!=os.environ.pop('SOURCE_HASH'):raise RuntimeError('Job integrity failure')
req=json.loads(raw)
with zipfile.ZipFile(io.BytesIO(base64.b64decode(req.pop('kit')))) as z:z.extractall('/opt/wm')
sys.path.insert(0,'/opt/wm')
import worker
raise SystemExit(0 if worker.run(req)=='completed' else 1)
"""

def worker_version():
    return hashlib.sha256((IMAGE+os.environ['IHP_WORKER']).encode()).hexdigest()

def spec(store,run,release):
    base='runs/'+run['id']+'/'
    project=store.get(base+'input.json')[0]
    if project['platform']!=PDK or project['target']!='gds':
        raise ValueError('Expected an IHP GDSII project.')
    links={name:store.sign(base+name,'cw',1500) for name in ['state.json','bundle.zip']}
    data=json.dumps(dict(project=project,version=release,id=run['id'],key=run['key'],
                         kit=os.environ['IHP_WORKER'],links=links),separators=(',',':')).encode()
    store.put(base+'request.json',data)
    env=[dict(name='JOB_SOURCE',value=store.sign(base+'request.json','r',1200)),
         dict(name='SOURCE_HASH',value=hashlib.sha256(data).hexdigest())]
    return dict(containers=[dict(name='eda',image=IMAGE,command=[PYTHON],args=['-B','-u','-c',BOOT],
                                 env=env,resources={'cpu':2,'memory':'4Gi'})])
