"""Stream stage changes and publish a verified archive for a single Azure job."""
import datetime, hashlib, io, json, math, os, re, resource, stat, time, urllib.request, zipfile
from pins import SAMPLES
from runtime import PDK, REV, TT, WORK, fixture, prepare, launch

TOOLS=dict(validate='Icarus + Yosys',simulate='Icarus Verilog',synth='Yosys + ABC',
           floorplan='OpenROAD',place='OpenROAD',cts='TritonCTS',route='OpenROAD',
           timing='OpenSTA',verify='Magic + Netgen + KLayout',gds='KLayout')
PLAN=list(TOOLS)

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
    if name=='gates.bench.out':return None
    if name.startswith(('src/','validate.','ports.','pin-map.','info.')):return 'validate'
    if name.startswith(('test/','simulation.','reference.','vectors.','capture.')) or name.endswith('.vcd'):return 'simulate'
    if name.startswith(('gates.','precheck.','tt/precheck/reports/')):return 'verify'
    if name.startswith('librelane.'):return 'synth'
    if name.startswith(('tt_submission/','layout.','validated.')):return 'gds'
    if name.startswith('runs/wokwi/final/'):
        if name.endswith(('.spef','.sdf','.lib')):return 'timing'
        if name.endswith(('.gds','.mag','.maglef','.spice','.odb')):return None
        return 'gds'
    m=re.match(r'runs/wokwi/(\d+)-',name)
    if m and name.endswith(('.log','.txt','.rpt','.xml','.lyrdb','.csv','.rdb','.def','.nl.v','.sdc','.check','.summary','.html','.json')):
        if name.endswith(('/state_in.json','/state_out.json','/config.json')):return None
        return next(s for i,s in [(57,'verify'),(54,'timing'),(39,'route'),(35,'cts'),(28,'place'),(13,'floorplan'),(0,'synth')] if int(m[1])>=i)
    return None

def checks(state,bench=None):
    proof=json.loads(filedata('validated.json'))
    metrics=json.loads(filedata('runs/wokwi/final/metrics.json'))
    if proof['samples']!=SAMPLES or proof['prechecks']<10 or proof['gateBench']!=bench:
        raise ValueError('Incomplete verification')
    gates=f'passed · {SAMPLES} matching samples'
    if bench:gates+=' · '+bench+' replayed'
    for key in ['magic__drc_error__count','design__lvs_error__count']:
        if metrics.get(key)!=0:raise ValueError('Missing or failing verification metric '+key)
    state['stages']['verify']['checks']=dict(drc='passed · 0 Magic errors',lvs='passed · 0 Netgen errors',
        precheck='passed · %d checks'%proof['prechecks'],gates=gates)
    t=state['stages']['timing']
    for key,dest in [('setup__ws','worstSlack'),('hold__ws','holdSlack'),('setup__tns','tns')]:
        v=metrics.get('timing__'+key)
        if isinstance(v,(int,float)) and math.isfinite(v):t[dest]=v
    if 'worstSlack' in t:t['wns']=min(0,t['worstSlack'])
    t['timing']=('negative slack' if min(t.get('worstSlack',0),t.get('holdSlack',0))<0 else
                 'reported paths met' if 'worstSlack' in t else 'see timing reports')
    name='tt_submission/'+proof['top']+'.gds'
    if not filedata(name).startswith(b'\x00\x06\x00\x02'):raise ValueError('Invalid GDSII stream')

def archive(state,events):
    buf=io.BytesIO()
    files=state['artifacts']=[]
    total=0
    with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED,compresslevel=4) as z:
        def add(path,data,k):
            z.writestr(path,data)
            files.append(dict(path=path,stage=k,tool=TOOLS[k],size=len(data),created=now(),
                              sha256=digest(data),platform=PDK,handoff=True,validation='SHA-256'))
        for p in sorted(WORK.rglob('*')):
            name=p.relative_to(WORK).as_posix()
            k=classify(name)
            if not k or not re.fullmatch(r'[A-Za-z0-9_./+@()=, -]+',name):continue
            data=filedata(name)
            if not data:continue
            total+=len(data)
            if total>512*1024**2 or len(files)>5000:raise RuntimeError('Report archive too large')
            if name=='simulation.log':name='transcript/'+name
            add(name,data,k)
        add('events.jsonl',b''.join(encode(e)+b'\n' for e in events),state['stage'])
        for k,item in state['stages'].items():
            item['outputs']=[a['path'] for a in files if a['stage']==k]
        z.writestr('execution.json',encode({k:v for k,v in state.items() if k not in ['events','artifacts']}))
        z.writestr('artifacts.json',encode(files))
    return buf.getvalue()

def run(req):
    links=req.get('links',{})
    start=time.monotonic()
    events=[]
    times={}
    state=dict(id=req['id'],version=req['version'],fingerprint=req['key'],status='running',
               target='gds',platform=PDK,plan=PLAN,stage='validate',stages={},events=[],artifacts=[],
               packaged=False,start=now(),cores=2,memoryGiB=4,kitRevision=REV,supportTools=TT)
    last=0
    def sync():
        nonlocal last
        state.update(events=events[-60:],seconds=round(time.monotonic()-start,2))
        if links:upload(links['state.json'],encode(state),'application/json')
        last=time.monotonic()
    def finish(k,status):
        item=state['stages'][k]
        item.update(status=status,end=now(),seconds=round(time.monotonic()-times[k],2))
    def note(k,message,kind='status',severity='info'):
        old=state['stage']
        changed=k not in times
        if changed:
            if old in times:finish(old,'completed')
            times[k]=time.monotonic()
            state.update(stage=k)
            state['stages'][k]=dict(tool=TOOLS[k],status='running',start=now(),warnings=0,errors=0,outputs=[])
        events.append(dict(stage=k,time=now(),tool=TOOLS[k],type=kind,severity=severity,message=message))
        if not links:print(k,message,flush=True)
        if changed or time.monotonic()-last>3:sync()
    try:
        note('validate','Preparing pinned IHP technology and Tiny Tapeout tools')
        prepare()
        proc=launch(req['project'])
        failure=''
        for line in proc.stdout:
            try:
                stage,msg=json.loads(line)
                if not isinstance(msg,str):continue
            except (ValueError,TypeError):
                if not links:print(line.rstrip()[:400])
                continue
            if stage=='failure':failure=msg
            elif stage in TOOLS:
                if stage=='simulate' and stage not in times:note(stage,'Starting vvp · simulation.log','command')
                note(stage,msg,'raw' if stage=='simulate' else 'status')
        if proc.wait()!=0:raise RuntimeError(failure or 'The isolated process exited before completing this stage.')
        project=req['project']
        checks(state,project['bench'] if any(f['kind']=='tb' for f in project['files']) else None)
        finish(state['stage'],'completed')
        state.update(status='completed')
    except Exception as exc:
        k=state['stage']
        message=str(exc)[:1400] if isinstance(exc,(ValueError,RuntimeError)) else 'Build failed during '+k+' ('+type(exc).__name__+').'
        note(k,message,'status','error')
        finish(k,'failed')
        state['stages'][k]['errors']=1
        state.update(status='failed',error=message)
        if not links:
            import traceback
            traceback.print_exc()
    usage=resource.getrusage(resource.RUSAGE_CHILDREN)
    state.update(end=now(),seconds=round(time.monotonic()-start,2),cpuSeconds=round(usage.ru_utime+usage.ru_stime,2),peakBytes=usage.ru_maxrss*1024)
    try:
        data=archive(state,events)
        if links:upload(links['bundle.zip'],data,'application/zip')
        else:
            with open('/tmp/bundle.zip','wb') as out:out.write(data)
            print(state['stages'].get('verify',{}).get('checks'),len(data),'bytes',len(state['artifacts']),'files')
        state.update(packaged=True,bundleSHA256=digest(data),bytes=len(data))
    except Exception:
        if not links:raise
        state.update(status='failed',artifacts=[],error='Unable to package or upload reports.')
    sync()
    return state['status']

if __name__=='__main__':
    raise SystemExit(0 if run(dict(id='test',version='local',key='local',project=fixture()))=='completed' else 1)
