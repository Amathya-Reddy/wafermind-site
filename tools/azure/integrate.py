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


def scheduler(text):
    """Upgrade only the known scheduler. Never guess about changed authorization code."""
    if '# wm-stage-cache-v1' in text:
        return text
    edits=[
        ('def submit(owner,p):','import ihp_service as _ihp\\ndef submit(owner,p):\\n    # wm-stage-cache-v1\\n    ihp=p["platform"]==_ihp.PDK'),
        ("and a['key']==key", "and (_ihp.compatible(a,p)>0 if ihp else a['key']==key)"),
        ("and STAGES.index(a['target'])<=STAGES.index(p['target'])", "and (ihp or STAGES.index(a['target'])<=STAGES.index(p['target']))"),
        ("key=lambda a:STAGES.index(a['target'])", "key=lambda a:(_ihp.compatible(a,p),a['created']) if ihp else STAGES.index(a['target'])"),
        ("prev.get('fingerprint')==key", "prev.get('fingerprint')==cache['key']"),
        ("if cache and cache['target']==p['target']:", "if cache and cache['target']==p['target'] and cache['key']==key and p.get('action')!='stage':"),
        ("cacheHash=cacheHash,cache=cache['id'] if cache else None)", "cacheHash=cacheHash,cache=cache['id'] if cache else None,\\n            stageKeys=_ihp.stage_keys(p,_ihp.worker_version()) if ihp else {})")
    ]
    if "a['owner']==owner and a['project']==p['project']" not in text or "verified_archive(cache['id'],prev)" not in text:
        raise ValueError('Review the changed service authorization and archive checks.')
    for old,new in edits:
        if text.count(old)!=1:
            raise ValueError('Review scheduler compatibility at '+old)
        text=text.replace(old,new.replace('\\n','\n'))
    return text


def integrate(source):
    with zipfile.ZipFile(source) as z:
        service={n:z.read(n) for n in z.namelist()}
    for name,marker,body in [('model.py',b'\nimport ihp_service as _ihp',MODEL),
                            ('dispatch.py',b'\n_other_template=template',DISPATCH)]:
        previous,found,_=service[name].partition(marker)
        if 'ihp_service.py' in service and not found:
            raise ValueError('Cannot safely replace existing extension in '+name)
        service[name]=previous.rstrip()+b'\n'+body.encode()
    service['api.py']=scheduler(service['api.py'].decode()).encode()
    for name in SHARED+['ihp_service.py']:
        service[name]=(HERE/name).read_bytes()
    pack('updated.zip',service)
    pack('kit.zip',{name:(HERE/name).read_bytes() for name in KIT})


if __name__=='__main__':
    integrate(sys.argv[1])
