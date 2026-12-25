"""Provision only the pinned IHP kit needed by this disposable core build."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path as P
import hashlib, json, os, shutil, subprocess, tarfile, time, urllib.request
from contract import PDK, REV

WORK=P('/tmp/design')
KIT=P('/tmp/kit')
UID=10001
ASSETS={
    'common':'9177061a82d202320b2f6b8859473a713beabfd720512fc04940820874db0808',
    'sg13cmos5l_stdcell':'cffbfe344ea3fe918407f55e3f437045d3485af24657ef30c6e75b0176842844',
    'sg13cmos5l_io':'ea468669884463c8a8ddc4d9c4e1df0aae127f05a62a66d3944530f1fd390f89'
}


def unpack(fn):
    # The SG13CMOS5L DRC deck reads a shared default rule table from SG13G2.
    keep=(PDK+'/libs.tech/',PDK+'/libs.ref/','ihp-sg13g2/libs.tech/klayout/tech/drc/')
    with tarfile.open(fn,'r:zst') as stream:
        for member in stream:
            if member.isfile() and member.name.startswith(keep) and '..' not in P(member.name).parts:
                dest=KIT/member.name
                dest.parent.mkdir(parents=True,exist_ok=True)
                with dest.open('wb') as out:
                    shutil.copyfileobj(stream.extractfile(member),out)


def install(asset):
    fn=P('/tmp/'+asset+'.tar.zst')
    url='https://github.com/fossi-foundation/ciel-releases/releases/download/ihp-sg13-'+REV+'/'+fn.name
    for n in range(3):
        try:
            with urllib.request.urlopen(url,timeout=90) as req,fn.open('wb') as out:
                shutil.copyfileobj(req,out)
            with fn.open('rb') as f:
                if hashlib.file_digest(f,'sha256').hexdigest()!=ASSETS[asset]:
                    raise RuntimeError('IHP kit integrity check failed for '+asset)
            break
        except OSError:
            if n==2:raise
            time.sleep(n+1)
    unpack(fn)
    fn.unlink()


def prepare(target):
    WORK.mkdir()
    if target not in ('validate','simulate'):
        KIT.mkdir()
        with ThreadPoolExecutor(3) as pool:
            list(pool.map(install,ASSETS))
    # Restored stage directories stay controller-owned. The isolated process
    # needs write access to the parent to create any missing stages.
    (WORK/'run').mkdir()
    os.chown(WORK/'run',UID,UID)
    os.chown(WORK,UID,UID)


def launch(request):
    (WORK/'input.json').write_text(json.dumps(request))
    env={k:os.environ[k] for k in ['PATH','NIX_PYTHONPATH','LANG','LC_ALL'] if k in os.environ}
    env.update(HOME=str(WORK),TMPDIR='/tmp',USER='build',LOGNAME='build',CI='1',PDK_ROOT=str(KIT),PDK=PDK,
               OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='2',QT_QPA_PLATFORM='offscreen',PYTHONDONTWRITEBYTECODE='1')
    return subprocess.Popen(['python3','-B','/opt/wm/isolate.py'],user=UID,group=UID,extra_groups=[],
            cwd=WORK,env=env,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
            text=True,errors='replace',start_new_session=True)


def fixture():
    return dict(name='Counter',project='counter-test',platform=PDK,target='gds',top='x',clock='',period=100,bench='',waveform=True,
        files=[dict(name='x.v',kind='rtl',text="module x(input wire clk, input wire reset, output reg [7:0] count); always @(posedge clk) if(reset) count<=0; else count<=count+1'b1; endmodule\n")])
