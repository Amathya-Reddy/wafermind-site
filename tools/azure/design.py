"""Isolated worker entry point. Run only through the requested stage."""
from pathlib import Path as P
from contextlib import chdir
import gzip, hashlib, json, os, re, shutil, subprocess as sp, sys, time
from contract import clean, key, PLAN, REV, IMAGE, stage_keys
from pins import SAMPLES, interface, bench_adapter, check_trace, stimulus
from physical import execute


def put(path, text):
    path=P(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(text)
    return path


def report(stage, message):
    print(json.dumps([stage,message],allow_nan=False),file=sys.__stdout__,flush=True)


def command(args,log,limit=65):
    with open(log,'w') as out:
        result=sp.run(args,stdout=out,stderr=sp.STDOUT,stdin=sp.DEVNULL,timeout=limit)
    if result.returncode:
        end=P(log).read_bytes()[-4000:].decode(errors='replace')
        raise RuntimeError(log+' · '+end[-1150:])


def check_parameters(compiled, top, parameters):
    # Inspect Icarus's elaborated instances, including an unmodified user bench.
    # -P only overrides root modules, so a nested DUT must agree explicitly.
    if not parameters:return
    instances=[]
    current=None
    with P(compiled).open(errors='replace') as stream:
        for line in stream:
            if ' .scope ' in line:
                current=None
                if re.search(r' \.scope module, "[^"]+" "'+re.escape(top)+'" ',line):
                    current={}
                    instances.append(current)
            elif current is not None and ' .param/' in line:
                match=re.search(r' \.param/\w+ "(\w+)".*?, (\+?)C4<([01]+)>;',line)
                if match:
                    bits=match[3]
                    current[match[1]]=int(bits,2)-(1<<len(bits) if match[2] and bits[0]=='1' else 0)
    if not instances or any(any(row.get(k)!=v for k,v in parameters.items()) for row in instances):
        raise RuntimeError('The testbench must instantiate '+top+' using the selected parameter values.')


def simulate(files,bench,name,wave=False,gate=False,project=None,powered=False):
    args=['iverilog','-g2012','-s',bench,'-o',name+'.out']
    if not gate and name=='reference':args.append('-DWM_RTL')
    if gate:
        lib=P(os.environ['PDK_ROOT'])/os.environ['PDK']/'libs.ref/sg13cmos5l_stdcell/verilog'
        if powered:args.append('-DUSE_POWER_PINS')
        args+=['-DFUNCTIONAL','-DSIM']+[str(x) for x in lib.glob('*_udp.v')]+[str(lib/'sg13cmos5l_stdcell.v')]
    if wave:
        put('capture.sv','module wm_capture; initial begin $dumpfile("wave.vcd"); $dumpvars(0,'+bench+'); end endmodule\n')
        args+=['-s','wm_capture','capture.sv']
    command(args+files,name+'.compile.log')
    if project:check_parameters(name+'.out',project['top'],project['parameters'])
    if gate and re.search(r'warning: (?:parameter .* not found|ignoring .*extra parameter override)',
                          P(name+'.compile.log').read_text(errors='replace'),re.I):
        raise RuntimeError('A gate-level bench cannot override parameters of the synthesized chip.')
    # Treat $stop as a failure. Gate replay must not overwrite the RTL waveform.
    if not gate and name in ('simulation','reference'):
        report('simulation-command','Starting vvp · '+name+'.log')
    command(['vvp','-N',name+'.out']+(['-none'] if gate else []),name+'.log',limit=15)
    out=P(name+'.log').read_text(errors='replace')
    error=re.search(r'^(?:FATAL|ERROR):.*',out,re.M)
    if error:raise RuntimeError(name+'.log · '+error[0][:550])
    return [s for s in out.splitlines() if s.startswith('sample ')]

# One small manifest and independently downloadable geometry pages. Keep boxes
# flat (four DBU coordinates per box) since contacts dominate dense layouts.
PAGE_SHAPES = 32768
PAGE_COORDS = 160000

def geometry_pages(root, idx):
    shapes = root.begin_shapes_rec(idx)
    boxes, polygons, lines, labels = [], [], [], []
    count = coords = 0
    while not shapes.at_end():
        shape, trans = shapes.shape(), shapes.itrans()
        if shape.is_box() and trans.is_ortho():
            b = shape.box.transformed(trans)
            boxes.extend((b.left, b.bottom, b.right, b.top))
            coords += 4
        elif shape.is_text():
            text = shape.text.transformed(trans)
            labels.append([text.x, text.y, text.string])
            coords += 2 + len(text.string)
        elif shape.is_path() and shape.path.width == 0:
            points = [v for p in shape.path.transformed(trans).each_point() for v in (p.x, p.y)]
            lines.append(points)
            coords += len(points)
        else:
            # KLayout handles path widths, ends and non-orthogonal references.
            polygon = shape.polygon.transformed(trans)
            points = [v for p in polygon.each_point_hull() for v in (p.x, p.y)]
            polygons.append(points)
            coords += len(points)
        shapes.next()
        count += 1
        if count >= PAGE_SHAPES or coords >= PAGE_COORDS or shapes.at_end():
            yield count, dict(boxes=boxes, polygons=polygons, lines=lines, labels=labels)
            boxes, polygons, lines, labels = [], [], [], []
            count = coords = 0

def preview(gds, top):
    import klayout.db as kdb
    layout = kdb.Layout()
    layout.read(str(gds))
    root = layout.top_cell()
    if not root or root.name != top:
        raise RuntimeError('GDSII top cell mismatch')
    box = root.bbox()
    layers = {}
    # The worker already packages layout.* as GDS artifacts. A page stays
    # below the single-file preview limit even for a highly repeated cell.
    for idx in sorted(layout.layer_indexes(), key=lambda i: layout.get_info(i).layer):
        info = layout.get_info(idx)
        key = f'{info.layer}/{info.datatype}'
        pages = []
        for n, (count, page) in enumerate(geometry_pages(root, idx)):
            name = f'layout.{info.layer}.{info.datatype}.{n}.gz'
            data = json.dumps(page, separators=(',', ':')).encode()
            P(name).write_bytes(gzip.compress(data, compresslevel=1, mtime=0))
            pages.append(dict(path=name, count=count))
        if pages:
            layers[key] = pages
    if not layers:
        raise RuntimeError('Empty GDSII preview')
    bounds = [box.left, box.bottom, box.right, box.top]
    put('layout.json', json.dumps(dict(version=2, bounds=bounds, dbu=layout.dbu, layers=layers),
                                  separators=(',', ':')))

def validate(p, rtl):
    params = p['parameters']
    top = p['top']
    root = P('run/validate')
    command(['iverilog','-g2012','-s',top,'-tnull']+[f'-P{top}.{n}={v}' for n,v in params.items()]+rtl,str(root/'validate.log'))
    overrides = ''.join(f' -chparam {n} {v}' for n,v in params.items())
    cmd = f'read_verilog -sv {" ".join(rtl)}; hierarchy -check -top {top}{overrides}; proc; flatten; opt_clean; check -assert; write_json {root}/ports.json'
    command(['yosys','-p',cmd],str(root/'ports.log'))
    module = json.loads((root/'ports.json').read_text())['modules'][top]
    missing = params.keys()-module.get('parameter_default_values',{}).keys()
    if missing:
        raise ValueError('Unknown top parameter '+', '.join(sorted(missing)))
    io = interface(module,p.get('clock',''))
    put(root/'interface.json',json.dumps(io,indent=2))
    return dict(interface=io)


def run_sim(p, io, rtl, tb):
    with chdir('run/simulate'):
        vectors=stimulus(p['top'],io,p['parameters'])
        wave=p.get('waveform',True)
        if tb:
            simulate(rtl+tb,p['bench'],'simulation',wave and not any('$dump' in P(t).read_text() for t in tb),project=p)
        reason=''
        if vectors:
            put('vectors.sv',vectors)
            reference=simulate(rtl+['vectors.sv'],'wm_check','reference',not tb and wave)
            try:
                check_trace(reference,io['ports'])
            except RuntimeError as error:
                reason=str(error)
        else:
            reason='No driven outputs for automatic comparison.'
        coverage=(reason or f'{SAMPLES} deterministic input samples. Bidirectional pins float. No proof of equivalence.')
        if len(io['clocks'])>1:
            coverage+=' Generated vectors pulse clocks in sequence. Use a bench for real frequencies and crossings.'
        if not tb:
            put('simulation.log','Generated smoke test · '+coverage+'\n'+(P('reference.log').read_text() if vectors else ''))
        for line in P('simulation.log').read_text(errors='replace').splitlines()[:35]:
            report('simulation-output',line[:330])
        return dict(coverage=coverage,bench=p['bench'] if tb else None,
                    reason=reason,status='skipped' if not tb and not vectors else ('warning' if vectors and reason else 'completed'))


def replay_files(p, io, netlist, powered):
    # The pinned unpowered IHP ebuf model passes high impedance through
    # a Verilog buf, producing X. The stock power-aware model preserves Z.
    if powered:
        netlist = view('verify','pnl')
    top = p['top']
    cell = top+'_wm_routed'
    source,n=re.subn(r'(?m)^(\s*module\s+)'+re.escape(top)+r'(?=\s*\()',r'\g<1>'+cell,P(netlist).read_text())
    if n!=1:
        raise RuntimeError('Cannot identify the routed module for testbench replay.')
    put('run/verify/gates.routed.v',source)
    supplies = p['config']['power'] if powered else None
    put('run/verify/gates.adapter.sv','\x60undef FUNCTIONAL\n\x60undef SIM\n\x60undef USE_POWER_PINS\n'+
        bench_adapter(top,cell,io['ports'],p['parameters'],supplies))
    return ['gates.routed.v','gates.adapter.sv']


def prove_combinational(p,io,rtl,checks):
    if not p['config']['verify']['formal']:
        return
    if io['clock'] or io['counts']['inout'] or not io['counts']['output']:
        checks['formal']='skipped · select combinational logic with driven outputs and no inouts'
        return
    top=p['top']
    lib=P(os.environ['PDK_ROOT'])/os.environ['PDK']/'libs.ref/sg13cmos5l_stdcell/lib/sg13cmos5l_stdcell_typ_1p20V_25C.lib'
    params=''.join(f' -chparam {n} {v}' for n,v in p['parameters'].items())
    log='run/verify/equivalence.log'
    script=put('run/verify/equivalence.ys',f"""read_verilog -sv {' '.join(rtl)}
hierarchy -check -top {top}{params}
prep -top {top} -flatten
rename {top} wm_original
design -stash original
read_liberty -ignore_miss_func -ignore_miss_dir -ignore_miss_data_latch {lib}
read_verilog {view('verify','nl')}
prep -top {top} -flatten
rename {top} wm_layout
design -copy-from original wm_original
miter -equiv -flatten wm_original wm_layout wm_proof
hierarchy -check -top wm_proof
opt_clean
check -assert
sat -verify -prove trigger 0 -show-inputs -show-outputs -timeout 20 wm_proof
""")
    report('verify','Yosys SAT · comparing RTL with the routed netlist for all binary inputs')
    try:
        command(['yosys','-s',str(script)],log,limit=40)
    except (RuntimeError,sp.TimeoutExpired):
        data=P(log).read_text(errors='replace')
        checks['formal']=('failed · counterexample found' if 'model found: FAIL' in data or 'proof did fail' in data
                          else 'unavailable · proof incomplete, inspect equivalence.log')
    else:
        checks['formal']=('passed · all binary input combinations' if 'SAT proof finished - no model found: SUCCESS!' in P(log).read_text()
                          else 'unavailable · missing proof result')


def verify_netlist(p,io,tb,checks):
    ports = io['ports']
    if not p['config']['verify']['functional']:
        checks['gates']='skipped by configuration'
        return
    netlist = view('verify','nl')
    powered = bool(io['counts']['inout'] or re.search(r'\bsg13cmos5l_e(?:buf|inv)n_\d+\b',P(netlist).read_text()))
    if powered or tb:
        models = replay_files(p,io,netlist,powered)
    vectors = P('run/simulate/vectors.sv').resolve()
    result = dict(samples=0,gateBench=None,powerAware=powered)
    if vectors.exists():
        ref=[s for s in vectors.with_name('reference.log').read_text().splitlines() if s.startswith('sample ')]
        try:
            check_trace(ref,ports)
        except RuntimeError as e:
            checks['gates']='unavailable · '+str(e)
        else:
            report('verify',f'Comparing {SAMPLES} routed and RTL output samples')
            with chdir('run/verify'):
                files=models if powered else [netlist]
                actual=simulate(files+[str(vectors)],'wm_check','gates',gate=True,powered=powered)
                check_trace(actual,ports,ref)
            checks['gates']=f'passed · {SAMPLES} matching samples'
            result['samples']=len(actual)
    else:
        checks['gates']='unavailable · no generated trace'
    if tb:
        report('verify','Replaying post-layout testbench '+p['bench'])
        with chdir('run/verify'):
            simulate(models+tb,p['bench'],'gates.bench',gate=True,project=p,powered=powered)
            if not re.search(r'^WM_GATE_DUT ',P('gates.bench.log').read_text(),re.M):
                raise RuntimeError('Testbench did not instantiate the routed design.')
        checks['bench']='passed · '+p['bench']+' executed with functional cell models'
        result['gateBench']=p['bench']
    return result


def view(stage,fmt):
    raw=json.loads(P('run',stage,'state.json').read_text())
    return raw[fmt].replace('@WORK@/',str(P.cwd())+'/')


def export(p):
    name=p['config']['gds']['name'] or p['top']
    out=P('export')
    out.mkdir()
    for fmt,ext in [('nl','v'),('def','def'),('gds','gds'),('sdc','sdc'),('lef','lef')]:
        if fmt=='lef' and not p['config']['gds']['lef']:
            continue
        target=out/(name+'.'+ext)
        # The routed database carries the optimization SDC. Deliver final I/O
        # delays and grouping from the actual extracted analysis as well.
        shutil.copyfile('run/timing/analysis.sdc' if fmt=='sdc' else view('gds',fmt),target)
        if not target.stat().st_size:
            raise RuntimeError('Empty '+ext+' output.')
    gds=out/(name+'.gds')
    report('gds','Reopening the original stream in KLayout and indexing all layers')
    preview(gds,p['top'])
    return dict(gdsBytes=gds.stat().st_size,file=str(gds),layers=len(json.loads(P('layout.json').read_text())['layers']))


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def identity(root, config, parents):
    """Hash real handoff files. State paths are relocatable within the archive."""
    files=[]
    if (root/'state.json').exists():
        files.append(root/'state.json')
        def collect(value):
            if isinstance(value,dict):
                for k,v in value.items():
                    if k!='metrics':
                        collect(v)
            elif isinstance(value,list):
                for v in value:
                    collect(v)
            elif isinstance(value,str) and value.startswith('@WORK@/'):
                files.append(P(value[len('@WORK@/'):]))
        collect(json.loads(files[0].read_text()))
    else:
        files.extend(x for x in root.iterdir() if x.is_file() and x.stat().st_size and x.suffix in ('.log','.sv','.json','.vcd') and x.name!='checkpoint.json')
    hashes={str(path):sha(path) for path in sorted(files)}
    return dict(config=config,parents=parents,files=hashes,identity=key([config,parents,hashes]))


def main():
    request=json.loads(P('input.json').read_text())
    p=clean(request['project'])
    keys=stage_keys(p,request['version'])
    rtl,tb=[],[]
    for f in p['files']:
        is_rtl=f['kind']=='rtl'
        path=put(('src/' if is_rtl else 'test/')+f['name'],f['text'])
        (rtl if is_rtl else tb).append(str(path.resolve()))
    put('technology.json',json.dumps(dict(pdk=p['platform'],revision=REV,toolchain=IMAGE,version=request['version'],
        rtlHash=key([f for f in p['files'] if f['kind']=='rtl']),config=p['config'],parameters=p['parameters'],
        top=p['top'],period=p['period'],clock=p.get('clock','')),indent=2))
    ids={}
    prev=None
    for i,stage in enumerate(PLAN[:PLAN.index(p['target'])+1]):
        root=P('run',stage)
        parents=[] if i==0 else [ids['validate' if stage=='synth' else PLAN[i-1]]]
        if stage=='verify':
            parents.append(ids['simulate'])
        checkpoint=root/'checkpoint.json'
        if checkpoint.exists():
            old=json.loads(checkpoint.read_text())
            new=identity(root,keys[stage],parents)
            if new['identity']!=old['identity']:
                raise RuntimeError('Checkpoint data or prerequisite identity mismatch for '+stage)
            result=old['result']
            report(stage,'Restored hash-verified '+stage+' checkpoint')
            result={**result,'status':result.get('status') if result.get('status') in ('skipped','warning') else 'reused','reusedFrom':request['resumeId']}
            ids[stage]=old['identity']
        else:
            root.mkdir(parents=True,exist_ok=True)
            report(stage,'Starting '+stage)
            if stage=='validate':
                result=validate(p,rtl)
            elif stage=='simulate':
                result=run_sim(p,io,rtl,tb)
            else:
                result=execute(stage,p,io,prev,report)
                if stage=='verify':
                    try:
                        gates=verify_netlist(p,io,tb,result['checks'])
                    except RuntimeError as e:
                        check='bench' if tb and 'gates' in result['checks'] else 'gates'
                        result['checks'][check]='failed · '+str(e)[:420]
                        put(root/'verification.json',json.dumps(result,indent=2))
                        report('result',dict(result,status='failed'))
                        raise
                    result.update(gates or {})
                    prove_combinational(p,io,rtl,result['checks'])
                    if any(not s.startswith('passed') for s in result['checks'].values()):
                        result.update(status='warning',reason='Review disabled, unavailable or failed verification checks.')
                    put(root/'verification.json',json.dumps(result,indent=2))
                    if any(s.startswith('failed') for s in result['checks'].values()):
                        report('result',dict(result,status='failed'))
                        raise RuntimeError('Verification failed. Inspect the individual checks and reports.')
                if stage=='gds':
                    result.update(export(p))
            if stage=='timing' and result['timing']!='reported paths met':
                result.update(status='warning',reason=result['timing'])
            meta=identity(root,keys[stage],parents)
            ids[stage]=meta['identity']
            put(checkpoint,json.dumps(dict(**meta,result=result),indent=2))
        if stage=='validate':
            io=result['interface']
        if i>=2:
            prev=root/'state.json'
        report('result',dict(result,identity=ids[stage]))
    put('validated.json',json.dumps(dict(top=p['top'],target=p['target'],identities=ids,pdk=p['platform'])))


if __name__=='__main__':
    try:
        main()
    except Exception as err:
        import traceback
        traceback.print_exc()
        report('failure',str(err)[:1400])
        sys.exit(1)
