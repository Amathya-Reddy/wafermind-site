"""Build private service and isolated worker archives without publishing either."""
import sys
import zipfile
from pathlib import Path

HERE=Path(__file__).resolve().parent
SHARED=['settings.json','contract.py']
KIT=SHARED+['runtime.py','design.py','physical.py','pins.py','isolate.py','worker.py']
MODEL='''
import ihp_service as _ihp
PLATFORMS.append(_ihp.PDK)
STAGES.insert(STAGES.index('place'),'power')
_original_validate=validate
_original_fp=fingerprint
_original_plan=plan
def validate(p):
    return _ihp.validate(_original_validate,p)
def plan(p):
    if p['platform']==_ihp.PDK:
        return STAGES[:STAGES.index(p['target'])+1]
    return [k for k in _original_plan(p) if k!='power']
def fingerprint(p,version):
    if p['platform']==_ihp.PDK:
        return _ihp.job_key(p,_ihp.worker_version())
    return _original_fp(p,version)
'''
DISPATCH='''
_other_template=template
def template(store,run,release,tools):
    import ihp_service as ihp
    if run.get('platform')==ihp.PDK:
        return ihp.spec(store,run,release)
    return _other_template(store,run,release,tools)
'''

def pack(path,files):
    with zipfile.ZipFile(path,'w') as z:
        for name,data in sorted(files.items()):
            if name.endswith('.py'):compile(data,name,'exec')
            z.writestr(zipfile.ZipInfo(name),data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    print(path,Path(path).stat().st_size,'bytes')


def connect_rtl(text):
    """Keep the original admission, cancellation, state and archive checks."""
    if '# wm-rtl-wake-v1' not in text:
        health="        if path.path=='/health': return self.send("
        if text.count(health)!=1:raise ValueError('Review the health endpoint before updating.')
        text=text.replace(health,"        if path.path=='/health':  # wm-rtl-wake-v1\n"
                                 "            _ihp.warm_editor(self.headers.get('Origin'))\n"
                                 "            return self.send(")
    if '# wm-direct-rtl-v1' in text:return text
    start="            res=arm('/start',spec)"
    poll="        if j.get('execution'):\n            if j['status']=='stopping'"
    if text.count(start)!=1 or text.count(poll)!=1 or 'import ihp_service as _ihp' not in text:
        raise ValueError('Review RTL dispatch compatibility.')
    branch="""            if 'rtl' in spec:  # wm-direct-rtl-v1
                change(run['id'],execution='rtl-'+run['id'],status='running')
                threading.Thread(target=_ihp.deliver,args=(spec['rtl'],change,ledger,inspect_run),daemon=True).start()
                return
"""
    observe="""        if j.get('execution')=='rtl-'+j['id']:
            _ihp.follow_direct(db,j,age,change)
            continue
"""
    return text.replace(start,branch+start).replace(poll,observe+poll)


def scheduler(text):
    """Upgrade only the known scheduler. Never guess about changed authorization code."""
    edits=[] if '# wm-stage-cache-v1' in text else [
        ('def submit(owner,p):','import ihp_service as _ihp\\ndef submit(owner,p):\\n    # wm-stage-cache-v1\\n    ihp=p["platform"]==_ihp.PDK'),
        ("and a['key']==key", "and (_ihp.compatible(a,p)>0 if ihp else a['key']==key)"),
        ("and STAGES.index(a['target'])<=STAGES.index(p['target'])", "and (ihp or STAGES.index(a['target'])<=STAGES.index(p['target']))"),
        ("key=lambda a:STAGES.index(a['target'])", "key=lambda a:(_ihp.compatible(a,p),a['created']) if ihp else STAGES.index(a['target'])"),
        ("prev.get('fingerprint')==key", "prev.get('fingerprint')==cache['key']"),
        ("if cache and cache['target']==p['target']:", "if cache and cache['target']==p['target'] and cache['key']==key and p.get('action')!='stage':"),
        ("cacheHash=cacheHash,cache=cache['id'] if cache else None)", "cacheHash=cacheHash,cache=cache['id'] if cache else None,\\n            stageKeys=_ihp.stage_keys(p,_ihp.worker_version()) if ihp else {})")
    ]
    if '# wm-upload-v2' not in text:
        edits.append((
            "            size=int(self.headers.get('Content-Length','0'))\n"
            "            require(0<size<600000,'Invalid upload length.')\n"
            "            p=validate(json.loads(self.rfile.read(size)))\n"
            "            uid=submit(owner,p)",
            "            # wm-upload-v2\n"
            "            uid=_ihp.submit_project(self,owner,validate,submit)"
        ))
    # Compare against the current ledger row inside its conditional update.
    # A status poll may have started before the user asked Azure to stop.
    if '# wm-stop-v1' not in text:
        edits.extend([
            ("def change(uid,**fields):", "def change(uid,*,worker_report=None,**fields):  # wm-stop-v1"),
            ("if job['status'] in END: return job['status']",
             "if job['status'] in END: return job['status']\n"
             "        if worker_report and _ihp.stop_pending(job,worker_report): return 'stopping'"),
            ("elif j['status'] in ACTIVE: j['status']='stopping'",
             "elif j['status'] in ACTIVE:\n"
             "            if j.get('platform')==_ihp.PDK: j.setdefault('stopRequestedAt',time.time())\n"
             "            j['status']='stopping'"),
            ("if state.get('status') in END:\n        if state.get('status')=='completed':",
             "if state.get('status') in END:\n"
             "        report=state if state['status']=='failed' else None\n"
             "        if state.get('status')=='completed':"),
            ("final=change(uid,status=state['status']", "final=change(uid,worker_report=report,status=state['status']"),
            ("if final!=state['status']:", "if final=='stopping':\n"
             "            return {**base,'status':'stopping','stage':state.get('stage'),'packaged':False}\n"
             "        if final!=state['status']:"),
            ("change(j['id'],status='cancelled' if j['status']=='stopping' else 'failed',ended=time.time(),",
             "stopped=_ihp.stopped(ledger()[j['id']],execution['properties']['status'])\n"
             "                        change(j['id'],status='cancelled' if stopped else 'failed',ended=time.time(),"),
            ("error='Run cancelled.' if j['status']=='stopping'", "error='Run cancelled.' if stopped")
        ])
    if "a['owner']==owner and a['project']==p['project']" not in text or "verified_archive(cache['id'],prev)" not in text:
        raise ValueError('Review the changed service authorization and archive checks.')
    for old,new in edits:
        if text.count(old)!=1:
            raise ValueError('Review scheduler compatibility at '+old)
        text=text.replace(old,new.replace('\\n','\n'))
    return connect_rtl(text)


def source_validation(text):
    """Remove the legacy source quotas for IHP; preserve the other validation."""
    changes=[
        ("require(isinstance(files,list) and 1<=len(files)<=16,'Select 1 to 16 files.')",
         "require(isinstance(files,list) and len(files)>=1,'Select at least one file.')\n"
         "    if platform!='ihp-sg13cmos5l': require(len(files)<=16,'Select 1 to 16 files.')"),
        ("require(sum(len(f['text'].encode()) for f in clean)<=262144,'Source limit is 256 KiB.')",
         "if platform!='ihp-sg13cmos5l': require(sum(len(f['text'].encode()) for f in clean)<=262144,'Source limit is 256 KiB.')")
    ]
    for old,new in changes:
        if new in text:continue
        if text.count(old)!=1:raise ValueError('Review source validation compatibility at '+old)
        text=text.replace(old,new)
    return text


def integrate(source):
    with zipfile.ZipFile(source) as z:
        service={n:z.read(n) for n in z.namelist()}
    for name,marker,body in [('model.py',b'\nimport ihp_service as _ihp',MODEL),
                            ('dispatch.py',b'\n_other_template=template',DISPATCH)]:
        previous,found,_=service[name].partition(marker)
        if 'ihp_service.py' in service and not found:
            raise ValueError('Cannot safely replace existing extension in '+name)
        if name=='model.py':previous=source_validation(previous.decode()).encode()
        service[name]=previous.rstrip()+b'\n'+body.encode()
    service['api.py']=scheduler(service['api.py'].decode()).encode()
    for name in SHARED+['ihp_service.py','physical_boot.py']:
        service[name]=(HERE/name).read_bytes()
    pack('updated.zip',service)
    pack('kit.zip',{name:(HERE/name).read_bytes() for name in KIT})


if __name__=='__main__':
    integrate(sys.argv[1])
