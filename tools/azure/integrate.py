"""Extend the existing Wafermind server archive locally in Azure. Never publish its contents."""
import sys
import zipfile
from pathlib import Path

MODEL='''
import ihp_service as _ihp
PLATFORMS.append(_ihp.PDK)
_original_validate=validate
_original_fp=fingerprint
def validate(p):
    clean=_original_validate(p)
    if clean['platform']==_ihp.PDK:
        require(clean['target']=='gds','Choose the full IHP flow.')
        tiles=p.get('tiles','2x2')
        require(tiles in ['1x1','1x2','2x2','3x2','4x2','4x4'],'Select an available IHP tile size.')
        clean['tiles']=tiles
    return clean

def fingerprint(p,version):
    return _original_fp(p,_ihp.worker_version() if p['platform']==_ihp.PDK else version)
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

def integrate(source):
    with zipfile.ZipFile(source) as z:
        service={n:z.read(n) for n in z.namelist()}
    if 'ihp_service.py' not in service:
        service['model.py']+=MODEL.encode()
        service['dispatch.py']+=DISPATCH.encode()
    service['ihp_service.py']=Path('ihp_service.py').read_bytes()
    pack('updated.zip',service)
    names=['runtime.py','design.py','pins.py','settings.json','isolate.py','worker.py']
    pack('kit.zip',{name:Path(name).read_bytes() for name in names})

if __name__=='__main__':
    integrate(sys.argv[1])
