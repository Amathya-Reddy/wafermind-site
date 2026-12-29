"""Stream stage changes and publish a verified archive for a single Azure job."""
import datetime, hashlib, io, json, math, os, re, resource, stat, time, urllib.request, zipfile
from contract import clean, stage_keys, PLAN
import signal, threading
from runtime import PDK, REV, WORK, fixture, prepare, launch

TOOLS=dict(validate='Icarus + Yosys',simulate='Icarus Verilog',synth='Yosys + ABC',
           floorplan='OpenROAD',power='OpenROAD PDNGen',place='OpenROAD',cts='TritonCTS',route='OpenROAD',
           timing='OpenSTA',verify='Magic + Netgen + KLayout',gds='KLayout')
assert PLAN==list(TOOLS)

def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()

def encode(data):
    return json.dumps(data,separators=(',',':'),allow_nan=False).encode()

def digest(data):
    return hashlib.sha256(data).hexdigest()

def upload(url,data,mime):
    req=urllib.request.Request(url,data,{'x-ms-blob-type':'BlockBlob','Content-Type':mime},method='PUT')
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=25) as reply:
                if reply.status==201:return
        except OSError:
            pass
        time.sleep(1+attempt)
    raise RuntimeError('Could not publish the build to storage.')

def filedata(path,limit=100663296):
    p=WORK/path
    if not p.exists() or p.resolve()!=p or not p.is_file():return b''
    s=p.lstat()
    if not stat.S_ISREG(s.st_mode) or s.st_nlink!=1 or s.st_size>limit:return b''
    return p.read_bytes()

def classify(name):
    if name.startswith(('layout.','export/','validated.')):return 'gds'
    if name.startswith(('src/','technology.json')):return 'validate'
    if name.startswith(('test/','transcript/')):return 'simulate'
    parts=name.split('/')
    if len(parts)>=3 and parts[0]=='run' and parts[1] in PLAN:
        return parts[1]


def members(stage):
    # Only archive the actual handoff databases at boundaries. Intermediate
    # commands, diagnostics and engineering reports remain available.
    path='run/'+stage+'/checkpoint.json'
    data=filedata(path)
    return set(json.loads(data)['files']) if data else set()


def archive(state,events):
    buf=io.BytesIO()
    files=state['artifacts']=[]
    total=0
    required=set().union(*(members(k) for k in state['stages']))
    with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED,compresslevel=3) as z:
        def add(path,data,k):
            z.writestr(path,data)
            files.append(dict(path=path,stage=k,tool=TOOLS[k],size=len(data),created=now(),
                              sha256=digest(data),platform=PDK,handoff=path in required or path.startswith("export/"),validation='SHA-256'))
        for p in sorted(WORK.rglob('*')):
            name=p.relative_to(WORK).as_posix()
            k=classify(name)
            if k not in state['stages'] or not re.fullmatch(r'[A-Za-z0-9_./+@()=,:* -]+',name):continue
            if name not in required and name.startswith('run/') and (p.name.startswith('_env') or p.suffix not in {
                '.log','.rpt','.check','.txt','.lyrdb','.csv','.html','.xml','.json','.vcd','.v','.sv','.sdc','.tcl'
            } or p.name in {'state_in.json','state_out.json','config.json','or_metrics_out.json','_env.tcl'}):continue
            data=filedata(name)
            if not data:continue
            total+=len(data)
            if total>512*1024**2 or len(files)>5000:raise RuntimeError('Report archive exceeds 512 MiB or 5,000 entries.')
            add(name,data,k)
            if name=='run/simulate/simulation.log':
                add('transcript/simulation.log',data,k)
        missing=required-{f['path'] for f in files}
        if missing:raise RuntimeError('Missing or oversized checkpoint artifact '+sorted(missing)[0])
        add('events.jsonl',b''.join(encode(e)+b'\n' for e in events),state['stage'])
        for k,item in state['stages'].items():
            item['outputs']=[a['path'] for a in files if a['stage']==k and a['handoff']]
        z.writestr('execution.json',encode({k:v for k,v in state.items() if k not in ['events','artifacts']}))
        z.writestr('artifacts.json',encode(files))
    return buf.getvalue()


def restore(data, expected, project, version):
    """Called by the controller before UID drop, using an owner-scoped signed read."""
    if digest(data)!=expected:raise ValueError('Checkpoint archive integrity failure.')
    keys=stage_keys(project,version)
    accepted={}
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        names=set(z.namelist())
        if len(names)!=len(z.infolist()) or sum(i.file_size for i in z.infolist())>550*1024**2:
            raise ValueError('Ambiguous or oversized checkpoint archive.')
        for i,k in enumerate(PLAN[:PLAN.index(project['target'])+1]):
            if k=='gds' or (k==project['target'] and project.get('action')=='stage'):break
            path='run/'+k+'/checkpoint.json'
            if path not in names:continue
            meta=json.loads(z.read(path))
            parent='validate' if k=='synth' else PLAN[i-1]
            parents=[accepted.get(parent)] if i else []
            if k=='verify':parents.append(accepted.get('simulate'))
            if None in parents or meta['config']!=keys[k] or meta['parents']!=parents:continue
            accepted[k]=meta['identity']
        for a in json.loads(z.read('artifacts.json')):
            path=a['path']
            if not path.startswith('run/') or classify(path) not in accepted:continue
            if not re.fullmatch(r'[A-Za-z0-9_./+@()=,:* -]+',path) or any(x in ('','.','..') for x in path.split('/')):
                raise ValueError('Invalid checkpoint path.')
            dest=WORK/path
            payload=z.read(path)
            if digest(payload)!=a['sha256']:raise ValueError('Checkpoint artifact integrity failure.')
            dest.parent.mkdir(parents=True,exist_ok=True)
            with dest.open('xb') as out:out.write(payload)
    return list(accepted)


def run(req):
    links=req.get('links',{})
    start=time.monotonic()
    events=[]
    times={}
    project=clean(req['project'])
    target=project['target']
    plan=PLAN[:PLAN.index(target)+1]
    version=req.get('engine',req['version'])
    state=dict(id=req['id'],version=req['version'],fingerprint=req['key'],status='running',
               target=target,platform=PDK,plan=plan,stage='validate',stages={},events=[],artifacts=[],
               packaged=False,start=now(),cores=2,memoryGiB=4,kitRevision=REV,engine=version)
    last=0
    proc=None
    deadline=None

    def sync():
        nonlocal last
        state.update(events=events[-60:],seconds=round(time.monotonic()-start,2))
        if links:upload(links['state.json'],encode(state),'application/json')
        last=time.monotonic()

    def note(k,message,kind='status',severity='info'):
        changed=k not in times
        if changed:
            times[k]=time.monotonic()
            state.update(stage=k)
            state['stages'][k]=dict(tool=TOOLS[k],status='running',start=now(),warnings=0,errors=0,outputs=[])
        if severity=='warning':
            state['stages'][k]['warnings']+=1
        events.append(dict(stage=k,time=now(),tool=TOOLS[k],type=kind,severity=severity,message=message))
        if not links:print(k,message[:350],flush=True)
        if changed or time.monotonic()-last>3:sync()

    def finish(status,extra=None):
        k=state['stage']
        item=state['stages'][k]
        item.update(status=status,end=now(),seconds=round(time.monotonic()-times[k],2))
        if extra:item.update(extra)

    def kill():
        if proc and proc.poll() is None:
            try:os.killpg(proc.pid,signal.SIGKILL)
            except ProcessLookupError:pass

    try:
        note('validate','Preparing isolated tools' if target in PLAN[:2] else 'Preparing the pinned IHP standard cells and rule decks')
        prepare(target)
        if req.get('resume'):
            with urllib.request.urlopen(req['resume'],timeout=90) as response:
                reused=restore(response.read(550*1024**2),req['resumeHash'],project,version)
            note('validate',f'Validated {len(reused)} compatible checkpoints')
        proc=launch(dict(project=project,version=version,resumeId=req.get('resumeId')))
        deadline=threading.Timer(max(1,835-(time.monotonic()-start)),kill)
        deadline.start()
        failure=''
        for line in proc.stdout:
            try:
                stage,msg=json.loads(line)
            except (ValueError,TypeError):
                if not links:print(line.rstrip()[:400])
                continue
            if stage=='result' and isinstance(msg,dict):
                finish('completed',msg)
                sync()
            elif isinstance(msg,str):
                if stage=='warning':
                    note(state['stage'],msg,'raw','warning')
                elif stage=='failure':failure=msg
                elif stage in ('simulation-command','simulation-output') and state['stage']=='simulate':
                    note('simulate',msg,'command' if stage=='simulation-command' else 'raw')
                elif stage in plan:
                    note(stage,msg,'status')
        if proc.wait()!=0:
            raise RuntimeError(failure or ('The 835 s processing deadline expired.' if not deadline.is_alive() else 'The isolated process ended without a result.'))
        if list(state['stages'])!=plan or any(x.get('status') not in ('reused','completed','skipped','warning') for x in state['stages'].values()):
            raise RuntimeError('Incomplete stage execution.')
        proof=json.loads(filedata('validated.json'))
        if proof['target']!=target or proof['identities']!={k:v['identity'] for k,v in state['stages'].items()}:
            raise RuntimeError('Stage receipt mismatch.')
        if target=='gds' and not filedata(state['stages']['gds']['file']).startswith(b'\x00\x06\x00\x02'):
            raise RuntimeError('Missing GDSII stream.')
        state.update(status='completed')
    except Exception as exc:
        kill()
        k=state['stage']
        message=str(exc)[:1400] if isinstance(exc,(ValueError,RuntimeError)) else 'Build failed during '+k+' ('+type(exc).__name__+').'
        note(k,message,'status','error')
        finish('failed')
        state['stages'][k]['errors']=1
        state.update(status='failed',error=message)
        if not links:
            import traceback
            traceback.print_exc()
    finally:
        if deadline:deadline.cancel()
    usage=resource.getrusage(resource.RUSAGE_CHILDREN)
    state.update(end=now(),seconds=round(time.monotonic()-start,2),cpuSeconds=round(usage.ru_utime+usage.ru_stime,2),peakBytes=usage.ru_maxrss*1024)
    try:
        data=archive(state,events)
        if links:upload(links['bundle.zip'],data,'application/zip')
        else:
            with open('/tmp/bundle.zip','wb') as out:out.write(data)
            print(state['stages'].get('verify',{}).get('checks'),len(data),'bytes',len(state['artifacts']),'files')
        state.update(packaged=True,bundleSHA256=digest(data),bytes=len(data))
    except Exception as e:
        if not links:raise
        state.update(status='failed',artifacts=[],error=str(e)[:300] if isinstance(e,RuntimeError) else 'Unable to package or upload reports.')
    sync()
    return state['status']


if __name__=='__main__':
    raise SystemExit(0 if run(dict(id='test',version='local',key='local',project=fixture()))=='completed' else 1)
