"""Dispatch one private Azure request to the independent IHP worker."""
from datetime import datetime
import hashlib
import json
import os
import re
import threading
import time
import urllib.error
import urllib.request

from contract import PDK, IMAGE, PLAN, clean, job_key, stage_keys

PYTHON='/nix/store/c71pi327p8z322294z4kv2bj3pcrdaj2-python3-3.14.10-env/bin/python3'
# The same pinned image works as a private service or a single-use job.
RTL_IMAGE='mcr.microsoft.com/azurelinux/base/python@sha256:8c6133f05d3247d5a6ae893737dc5a442c56c8315d5e6bdc2a05882696ef7545'
REQUEST="""import base64,hashlib,io,json,os,sys,urllib.request,zipfile
url=os.environ.pop('JOB_SOURCE')
with urllib.request.urlopen(url,timeout=45) as f:raw=f.read()
if hashlib.sha256(raw).hexdigest()!=os.environ.pop('SOURCE_HASH'):raise RuntimeError('Job integrity failure')
req=json.loads(raw)
del raw
"""
BOOT=REQUEST+"""if 'rtlTools' in req:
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
    image,python,boot=IMAGE,PYTHON,BOOT
    physical=os.environ.get('PHYSICAL_TOOLS_SHA256')
    if project['target'] not in ('validate','simulate') and physical:
        if not re.fullmatch('[0-9a-f]{64}',physical):
            raise ValueError('Invalid physical release digest')
        req['physicalTools']=dict(url=store.sign('releases/physical-'+physical+'.zip','r',1200),sha256=physical)
        source=__loader__.get_data(os.path.join(os.path.dirname(__file__),'physical_boot.py')).decode()
        boot=REQUEST+source+f'\nstart(req,{IMAGE!r},{PYTHON!r})\n'
        image,python=RTL_IMAGE,'/usr/bin/python3'
    digest=os.environ.get('RTL_TOOLS_SHA256','')
    if project['target'] in ('validate','simulate') and digest:
        if not re.fullmatch('[0-9a-f]{64}',digest):
            raise ValueError('Invalid RTL release digest.')
        image,python=RTL_IMAGE,'/usr/bin/python3'
        req['rtlTools']=dict(url=store.sign('releases/rtl-'+digest+'.tar.gz','r',1200),sha256=digest)
        if os.getenv('RTL_HOST'):
            req.update(claim=store.sign(base+'claim','cw',1200),stop=store.sign(base+'stop','r',1500))
    if run.get('cache') and run.get('cacheHash'):
        req.update(resume=store.sign('runs/'+run['cache']+'/bundle.zip','r',1200),
                   resumeHash=run['cacheHash'],resumeId=run['cache'])
    data=json.dumps(req,separators=(',',':')).encode()
    store.put(base+'request.json',data)
    if 'claim' in req:
        return dict(rtl=dict(id=run['id'],url=store.sign(base+'request.json','r',180),
                             sha=hashlib.sha256(data).hexdigest()))
    env=[dict(name='JOB_SOURCE',value=store.sign(base+'request.json','r',1200)),
         dict(name='SOURCE_HASH',value=hashlib.sha256(data).hexdigest())]
    return dict(containers=[dict(name='eda',image=image,command=[python],args=['-B','-u','-c',boot],
                                 env=env,resources={'cpu':2,'memory':'4Gi'})])


def worker_url():
    host=os.environ['RTL_HOST']
    if host=='sidecar':return 'http://127.0.0.1:8091'
    if not re.fullmatch(r'wafermind-rtl\.internal\.[a-z0-9-]+\.[a-z0-9-]+\.azurecontainerapps\.io',host):
        raise ValueError('Invalid internal worker host')
    return 'https://'+host


def ready(timeout=4):
    try:
        with urllib.request.urlopen(worker_url()+'/health',timeout=timeout) as r:
            return r.status==204
    except (KeyError,OSError,ValueError):return False


_wake_lock=threading.Lock()
_wake_after=0


def warm_editor(origin):
    """Only the editor's cross-origin health request wakes the private worker."""
    global _wake_after
    if os.getenv('RTL_HOST') in (None,'','sidecar') or origin not in ('https://wafermind.site','https://www.wafermind.site'):
        return
    with _wake_lock:
        if time.monotonic()<_wake_after:return
        _wake_after=time.monotonic()+120
    threading.Thread(target=ready,args=(60,),daemon=True).start()


def internal_request(ticket):
    request=urllib.request.Request(worker_url()+'/run',json.dumps(ticket).encode(),
                                   {'Content-Type':'application/json'})
    # Azure can start the API before the sidecar has opened its socket.
    # Only a refused connection proves that no request was delivered.
    local=os.getenv('RTL_HOST')=='sidecar'
    deadline=time.monotonic()+8
    while True:
        try:
            response=urllib.request.urlopen(request,timeout=235)
            break
        except urllib.error.URLError as exc:
            if not local or not isinstance(exc.reason,ConnectionRefusedError):raise
            if time.monotonic()>=deadline:return b'failed'
            time.sleep(.1)
    with response:
        return response.read(32)


def deliver(ticket,change,ledger,inspect):
    """Send once. On a lost acknowledgement keep following the stored state."""
    uid=ticket['id']
    try:
        result=internal_request(ticket)
    except (OSError,ValueError):
        # No second launch. The worker may have accepted the first request.
        return
    if result==b'duplicate':return
    current=ledger()[uid]
    if inspect(current)['status'] in ('completed','failed','cancelled'):return
    cancelled=current['status']=='stopping' and result in (b'cancelled',b'finished')
    change(uid,status='cancelled' if cancelled else 'failed',ended=time.time(),
           error='Run cancelled.' if cancelled else 'The simulation worker ended without a result. Retry the run.')


def follow_direct(db,j,age,change):
    uid=j['id']
    base='runs/'+uid+'/'
    if j['status']=='stopping':
        if not j.get('stopSent'):
            db.put(base+'stop',b'1')
            change(uid,stopSent=True)
        elif ready():
            # The single, synchronous worker only serves health after cleanup.
            # A delayed delivery will see the durable stop marker before launch.
            change(uid,status='cancelled',ended=time.time(),error='Run cancelled.')
            return
    if age>900 or (age>80 and not db.get(base+'state.json',{})[0]):
        db.put(base+'stop',b'1')
        cancelled=j['status']=='stopping'
        change(uid,status='cancelled' if cancelled else 'failed',ended=time.time(),
               error='Run cancelled.' if cancelled else 'Simulation worker timed out. Retry the run.')
