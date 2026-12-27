"""Dispatch one private Azure request to the independent IHP worker."""
from datetime import datetime
import hashlib
import json
import os
import re
import threading

from contract import PDK, IMAGE, PLAN, clean, job_key, stage_keys

PYTHON='/nix/store/c71pi327p8z322294z4kv2bj3pcrdaj2-python3-3.14.10-env/bin/python3'
# Use a pinned Azure Linux runtime for RTL. Each execution is still
# a separate manual Azure job, including the normal UID and network sandbox.
RTL_IMAGE='mcr.microsoft.com/azurelinux/base/python@sha256:8c6133f05d3247d5a6ae893737dc5a442c56c8315d5e6bdc2a05882696ef7545'
BOOT="""import base64,hashlib,io,json,os,sys,urllib.request,zipfile
url=os.environ.pop('JOB_SOURCE')
with urllib.request.urlopen(url,timeout=45) as f:raw=f.read()
if hashlib.sha256(raw).hexdigest()!=os.environ.pop('SOURCE_HASH'):raise RuntimeError('Job integrity failure')
req=json.loads(raw)
if 'rtlTools' in req:
    import tarfile
    tools=req.pop('rtlTools')
    if req['project']['target'] not in ('validate','simulate'):raise ValueError('Invalid RTL target')
    with urllib.request.urlopen(tools['url'],timeout=25) as f:data=f.read(96*1024**2+1)
    if hashlib.sha256(data).hexdigest()!=tools['sha256']:raise RuntimeError('RTL release integrity failure')
    with tarfile.open(fileobj=io.BytesIO(data),mode='r:gz') as t:t.extractall('/nix/store',filter='data')
    del data,tools
    os.environ['PATH']='/nix/store/7rgq5ypf8s7lv7x7y0j4v6v341wvzx4b-iverilog-13.0/bin:/nix/store/sb5jl6i95l4g1wzv91ykhyyqmj7604gy-yosys-0.71/bin:'+os.environ['PATH']
with zipfile.ZipFile(io.BytesIO(base64.b64decode(req.pop('kit')))) as z:z.extractall('/opt/wm')
sys.path.insert(0,'/opt/wm')
import worker
raise SystemExit(0 if worker.run(req)=='completed' else 1)
"""

# Bound the full JSON envelope to the existing worker file ceiling.
# Serialize payload ingestion to avoid concurrent large decoded requests
# exhausting the control plane. The worker retains its own process limits.
REQUEST_BYTES=96*1024**2
_upload_gate=threading.BoundedSemaphore(1)


def submit_project(handler,owner,validate,submit):
    size=int(handler.headers.get('Content-Length','0'))
    if size<=0:
        raise ValueError('Missing upload length.')
    if size>REQUEST_BYTES:
        raise ValueError('Upload exceeds the worker request envelope of 96 MiB. Split the project into blocks.')
    if not _upload_gate.acquire(False):
        raise ValueError('Another project upload is being saved. Please retry shortly.')
    try:
        raw=handler.rfile.read(size)
        if len(raw)!=size:raise ValueError('The request ended before all source files arrived.')
        project=validate(json.loads(raw))
        del raw
        return submit(owner,project)
    finally:
        _upload_gate.release()


def worker_version():
    return hashlib.sha256((IMAGE+os.environ['IHP_WORKER']).encode()).hexdigest()

def stop_pending(job, report):
    """A terminated worker may publish an error while Azure is stopping it."""
    if (job.get('platform')!=PDK or job.get('status')!='stopping'
            or report.get('status')!='failed' or 'stopRequestedAt' not in job):
        return False
    try:
        end=datetime.fromisoformat(report['end'])
        return end.tzinfo is not None and end.timestamp()>=job['stopRequestedAt']
    except (KeyError, ValueError, TypeError, OverflowError, OSError):
        return False


def stopped(job, provider):
    if job['status']!='stopping':
        return False
    return job.get('platform')!=PDK or provider.lower() in ('cancelled','canceled','stopped')


def compatible(run, project):
    if run.get('platform')!=PDK:
        return 0
    old=run.get('stageKeys',{})
    new=stage_keys(project,worker_version())
    through=min(PLAN.index(run['target']),PLAN.index(project['target']))
    return sum(1 for k in PLAN[:through+1] if old.get(k)==new[k])


def validate(original, raw):
    if not isinstance(raw,dict) or raw.get('platform')!=PDK:
        if isinstance(raw,dict) and raw.get('target')=='power':
            raise ValueError('The separate PDN stage requires IHP.')
        return original(raw)
    target=raw.get('target')
    if target not in PLAN:
        raise ValueError('Invalid IHP target.')
    # Keep the service's existing filename, role and project validation.
    # Its legacy simulate target required a testbench, now generated if absent.
    base=original(dict(raw,target='validate'))
    for field in ('parameters','config','action'):
        if field in raw:base[field]=raw[field]
    base['target']=target
    return clean(base)


def spec(store,run,release):
    base='runs/'+run['id']+'/'
    project=clean(store.get(base+'input.json')[0])
    engine=worker_version()
    if project['platform']!=PDK or project['target']!=run['target'] or run['key']!=job_key(project,engine):
        raise ValueError('Queued project or worker changed. Resubmit this request.')
    links={name:store.sign(base+name,'cw',1500) for name in ['state.json','bundle.zip']}
    req=dict(project=project,version=release,id=run['id'],key=run['key'],engine=engine,
             kit=os.environ['IHP_WORKER'],links=links)
    image,python=IMAGE,PYTHON
    digest=os.environ.get('RTL_TOOLS_SHA256','')
    if project['target'] in ('validate','simulate') and digest:
        if not re.fullmatch('[0-9a-f]{64}',digest):
            raise ValueError('Invalid RTL release digest.')
        image,python=RTL_IMAGE,'/usr/bin/python3'
        req['rtlTools']=dict(url=store.sign('releases/rtl-'+digest+'.tar.gz','r',1200),sha256=digest)
    if run.get('cache') and run.get('cacheHash'):
        req.update(resume=store.sign('runs/'+run['cache']+'/bundle.zip','r',1200),
                   resumeHash=run['cacheHash'],resumeId=run['cache'])
    data=json.dumps(req,separators=(',',':')).encode()
    store.put(base+'request.json',data)
    env=[dict(name='JOB_SOURCE',value=store.sign(base+'request.json','r',1200)),
         dict(name='SOURCE_HASH',value=hashlib.sha256(data).hexdigest())]
    return dict(containers=[dict(name='eda',image=image,command=[python],args=['-B','-u','-c',BOOT],
                                 env=env,resources={'cpu':2,'memory':'4Gi'})])
