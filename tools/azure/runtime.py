"""Provision pinned dependencies before entering an isolated, disposable build."""
from pathlib import Path as P
import concurrent.futures,hashlib,json,os,shutil,subprocess,sys,tarfile,time,urllib.request,zipfile
PDK='ihp-sg13cmos5l'
REV='e73adb4045731ddec21634146d536380057f6a26'
TT='a329b99ef7e38e8c7953c06e2a02fb94bf67dbdd'
WORK=P('/tmp/design')
KIT=P('/tmp/kit')
DEPS=P('/opt/deps')
UID=10001
def get(url,sha,file):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url,timeout=75) as req,file.open('wb') as stream:
                shutil.copyfileobj(req,stream)
            with file.open('rb') as f:
                if hashlib.file_digest(f,'sha256').hexdigest()!=sha:raise RuntimeError('Unexpected dependency digest')
            return
        except Exception:
            if attempt==2:raise
            time.sleep(1)
def wheel(name,version,digest):
    url='https://pypi.org/pypi/'+name+'/'+version+'/json'
    with urllib.request.urlopen(url,timeout=30) as source:
        item=next(i for i in json.load(source)['urls'] if i['digests']['sha256']==digest)
    if not item['url'].startswith('https://files.pythonhosted.org/'):raise RuntimeError('Unknown package source')
    fn=P('/tmp/'+name+'.whl')
    get(item['url'],digest,fn)
    with zipfile.ZipFile(fn) as z:z.extractall(DEPS)
    fn.unlink()
def tools():
    fn=P('/tmp/tools.tgz')
    get('https://codeload.github.com/TinyTapeout/tt-support-tools/tar.gz/'+TT,
        '3f85cc9ded6c82c47b7e072cbb869d2d93f94cf1c3ab7446061be6bc3f17d945',fn)
    with tarfile.open(fn,'r:gz') as tf:
        for entry in tf:
            path=entry.name.partition('/')[2]
            if entry.isfile() and path.startswith(('precheck/','tech/'+PDK+'/')) and '..' not in P(path).parts:
                dest=WORK/'tt'/path
                dest.parent.mkdir(parents=True,exist_ok=True)
                dest.write_bytes(tf.extractfile(entry).read())
    fn.unlink()
    (WORK/'tt/precheck/reports').mkdir(exist_ok=True)
    # Use the image's native Yosys for the identical read_verilog command.
    (DEPS/'yowasp-yosys').symlink_to(shutil.which('yosys'))
def install():
    KIT.mkdir()
    subprocess.run(['ciel','enable','--pdk-root',str(KIT),'--pdk',PDK,REV],check=True,timeout=200)
    if not (KIT/PDK/'libs.tech').is_dir():raise RuntimeError('PDK not enabled')
def prepare():
    DEPS.mkdir(parents=True)
    WORK.mkdir()
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        tasks=[pool.submit(f,*a) for f,*a in [
            (install,),(tools,),
            (wheel,'numpy','2.5.5','c48960d420e90cf305cb1fde0d4e6082cc90512cda87a9acf0b6e04e91cf4abe'),
            (wheel,'gdstk','1.0.3','882366d5ddea210d5dff72985649831da64e568356bbb8acaf6af9bee1bf0d88')]]
        for task in tasks:task.result()
    for path in [WORK,WORK/'tt/precheck/reports',WORK/'tt/precheck']:
        os.chown(path,UID,UID)
def launch(project):
    (WORK/'input.json').write_text(json.dumps(project))
    ld=':'.join(str(next(P('/nix/store').glob(p)).parent) for p in ['*-gcc-*-lib/lib/libstdc++.so.6','*-zlib-*/lib/libz.so.1'])
    env={k:os.environ[k] for k in ['NIX_PYTHONPATH','SSL_CERT_FILE','LANG','LC_ALL'] if k in os.environ}
    env.update(PATH=str(DEPS)+':'+os.environ['PATH'],PYTHONPATH=str(DEPS),HOME=str(WORK),TMPDIR='/tmp',
               USER='build',LOGNAME='build',CI='1',PDK_ROOT=str(KIT),PDK=PDK,LD_LIBRARY_PATH=ld,
               OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='2',QT_QPA_PLATFORM='offscreen',PYTHONDONTWRITEBYTECODE='1')
    return subprocess.Popen(['python3','-B','/opt/wm/isolate.py'],user=UID,group=UID,extra_groups=[],
            cwd=WORK,env=env,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
            text=True,errors='replace',start_new_session=True)
def fixture():
    return dict(name='Counter',top='x',clock='',period=100,tiles='1x1',bench='',waveform=True,
        files=[dict(name='x.v',kind='rtl',text="module x(input wire clk, input wire reset, output reg [7:0] count); always @(posedge clk) if(reset) count<=0; else count<=count+1'b1; endmodule\n")])
if __name__=='__main__':
    prepare()
    proc=launch(fixture())
    for line in proc.stdout:print(line.rstrip(),flush=True)
    result=proc.wait()
    if result:
        for log in WORK.glob('*.log'):
            print(log,log.read_text(errors='replace')[-1200:])
        sys.exit(result)
    print((WORK/'validated.json').read_text())
