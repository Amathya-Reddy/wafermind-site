"""Inspect the two browser downloads in memory without extracting the archive."""
import sys,hashlib,json,zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent/'azure'))
from contract import PLAN
from pins import check_trace
path=Path(sys.argv[1])
def sha(data):return hashlib.sha256(data).hexdigest()
data=path.with_suffix('.gds').read_bytes()
assert data.startswith(b'\x00\x06\x00\x02')
# Parse record lengths through ENDLIB, including the expected structure name.
i=0
names=[]
normalized=bytearray(data)
records=0
while i+4<=len(data):
    size=int.from_bytes(data[i:i+2],'big')
    typ=data[i+2:i+4]
    assert 4<=size<=len(data)-i and size%2==0
    records+=1
    if typ in [bytes.fromhex('0102'),bytes.fromhex('0502')]:
        assert size==28
        normalized[i+4:i+28]=bytes(24)
    if typ==b'\x06\x06':names.append(data[i+4:i+size].rstrip(b'\0'))
    i+=size
    if typ==b'\x04\x00':break
assert typ==b'\x04\x00' and not any(data[i:]) and b'counter' in names
with zipfile.ZipFile(path.with_suffix('.zip')) as z:
    assert sum(x.file_size for x in z.infolist())<700*1024**2
    assert z.testzip() is None
    info=lambda p:json.loads(z.read(p))
    files=info('artifacts.json')
    for item in files:
        buf=z.read(item['path'])
        assert len(buf)==item['size'] and sha(buf)==item['sha256']
    job=info('execution.json')
    stages=job['stages']
    from datetime import datetime
    base=int(sys.argv[2])/1000
    elapsed=lambda d:round(datetime.fromisoformat(d).timestamp()-base,2)
    print('Worker start s',elapsed(job['start']),'validation finished s',elapsed(stages['validate']['end']),'worker duration',job['seconds'])
    print('Normalized GDS records',records,'SHA-256',sha(normalized),'identical to prior release',sha(normalized)=='a6e992ce6b03dd0c1a209c69a0ba34b6adbcdeecacdee924d639b37b5033673c')
    assert bool(stages['simulate'].get('reusedFrom'))==(path.name=='mobile')
    proof=info('validated.json')
    assert proof['top']=='counter' and proof['target']=='gds' and job['status']=='completed'
    assert job['plan']==PLAN and set(stages)==set(PLAN)
    assert proof['identities']=={k:stages[k]['identity'] for k in PLAN}
    assert data==z.read(stages['gds']['file'])
    assert job.get('engine')=='8f5a9195fa2cffce3fb41add9a6394d0f3b4c0772b71acf6d078edff67031a0f'
    print('Worker fingerprint matches candidate')
    print('GDSII bytes',len(data),'sha256',sha(data),'cells',len(names),'checked artifacts',len(files))
    print('Stage results',[(k,stages[k]['status']) for k in PLAN])
    sim=[json.loads(line) for line in z.read('events.jsonl').splitlines() if line]
    sim=[e for e in sim if e['stage']=='simulate']
    if stages['simulate'].get('reusedFrom'):
        assert not any(e['type'] in ('command','raw') for e in sim)
        print('Checkpoint reused with no duplicate simulator start or raw output')
    else:
        assert any(e['type']=='command' and e['message'].startswith('Starting vvp') for e in sim)
        print('Fresh simulator start verified')
    assert all(stages[k]['status'] in ('completed','reused') for k in PLAN)
    timing=stages['timing']
    print('Timing',timing['timing'],'WNS',timing['wns'],'TNS',timing['tns'])
    assert timing['timing']=='reported paths met'
    for key in ['magic','klayout','lvs','antenna','gates','bench']:
        value=stages['verify']['checks'][key]
        assert value.startswith('passed')
        print(key,'passed')
    ports=info('run/validate/interface.json')['ports']
    lines=lambda p:[l for l in z.read(p).decode().splitlines() if l.startswith('sample ')]
    ref=lines('run/simulate/reference.log')
    check_trace(ref,ports)
    check_trace(lines('run/verify/gates.log'),ports,ref)
    for j,row in enumerate(ref):
        count=0 if j in (0,52,53) else (count+1)&255
        assert row.split()[2]==f'{count:08b}'
    for filename in ['transcript/simulation.log','run/verify/gates.bench.log']:
        assert b'PASS: reset and 16 increments' in z.read(filename)
    assert len(info('layout.json')['layers'])==stages['gds']['layers']>0
    print('All',len(ref),'samples match RTL, routed outputs and expected counter sequence')
