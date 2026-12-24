"""Submit a small real build using the same guest API as the editor."""
import hashlib,io,json,secrets,sys,time,urllib.error,urllib.parse,urllib.request,uuid,zipfile
from runtime import fixture,PDK
ENDPOINT='https://wafermind-api.whitecoast-4c11959e.eastasia.azurecontainerapps.io'
guest=secrets.token_hex(32)
def call(path,body=None,binary=False):
    req=urllib.request.Request(ENDPOINT+path,None if body is None else json.dumps(body).encode(),
        {'Authorization':'Guest '+guest,'Content-Type':'application/json','Origin':'https://wafermind.site'})
    try:
        with urllib.request.urlopen(req,timeout=75) as r:return r.read() if binary else json.load(r)
    except urllib.error.HTTPError as e:
        print('HTTP',e.code,'at',path.split('?')[0])
        try:print(json.loads(e.read()).get('error','')[:230])
        except ValueError:pass
        raise SystemExit(1) from None
def main():
    p=fixture()
    p.update(project=uuid.uuid4().hex,target='gds',platform=PDK)
    if '--default' in sys.argv:
        p.update(top='counter',clock='clk',bench='counter_tb',tiles='2x2')
        p['files'][0].update(name='counter.v',text=p['files'][0]['text'].replace('module x','module counter'))
        p['files'].append(dict(name='counter_tb.v',kind='tb',text='module counter_tb; reg clk=0,reset=1; wire [7:0] count; counter dut(.*); always #5 clk=~clk; initial begin repeat(2) @(negedge clk); reset=0; repeat(16) @(negedge clk); if(count!==16) $fatal(1,"Count"); $display("PASS"); $finish; end endmodule\n'))
    start=time.monotonic()
    path='/jobs/'+call('/jobs',p)['id']
    prev=None
    while time.monotonic()-start<1050:
        result=call(path)
        status=result['status']
        tag=(status,result.get('stage',''))
        if tag!=prev:
            print(round(time.monotonic()-start,1),'s',*tag,flush=True)
            prev=tag
        if status in ('failed','cancelled','completed'):break
        time.sleep(5)
    if status!='completed':
        print(result.get('error','Unknown error')[:400],result.get('packaged'))
        for e in result.get('events',[])[-3:]:print(e.get('message','')[:160])
        raise SystemExit(1)
    b=call(path+'/bundle')
    with urllib.request.urlopen(b['url'],timeout=90) as r:data=r.read()
    assert hashlib.sha256(data).hexdigest()==b['sha256']
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert z.testzip() is None
        proof=json.loads(z.read('validated.json'))
        print(proof)
        assert proof['prechecks']>=10 and proof['samples']==48
        for name in ['tt_submission/'+proof['top']+'.gds','layout.json','events.jsonl','transcript/simulation.log','tt/precheck/reports/results.xml']:
            f=call(path+'/file?path='+urllib.parse.quote(name),binary=True)
            assert f and f==z.read(name),name
            print(name,len(f))
            if name.endswith('.gds'):assert f[:4]==bytes.fromhex('00060002')
        print('Verified',len(z.namelist()),'files,',len(data),'bytes.')
if __name__=='__main__':main()
