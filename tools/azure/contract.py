"""Shared API and worker contract. No raw Tcl, command arguments or user paths."""
import hashlib
import json
import math
import re
from pathlib import Path

PDK = 'ihp-sg13cmos5l'
REV = 'e73adb4045731ddec21634146d536380057f6a26'
IMAGE = 'ghcr.io/librelane/librelane@sha256:95c84e53d1859d0c2a1a766038679845b0cfd215d317785880c909d949818e07'
_file = Path(__file__).with_name('settings.json')
DEFAULTS = json.loads(_file.read_bytes() if _file.is_file() else __loader__.get_data(str(_file)))
PLAN = ['validate','simulate','synth','floorplan','power','place','cts','route','timing','verify','gds']
NAME = r'[A-Za-z_][A-Za-z_0-9]*'
TECH = {PDK:dict(library='sg13cmos5l_stdcell', revision=REV,
                 layers=['Metal1','Metal2','Metal3','Metal4','TopMetal1'])}


def key(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',',':'), allow_nan=False).encode()).hexdigest()


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def clean(project):
    require(isinstance(project,dict), 'Expected a project object.')
    p = dict(project)
    require(isinstance(p.get('files'),list) and all(isinstance(f,dict) and
            all(isinstance(f.get(k),str) for k in ('name','kind','text')) for f in p['files']),
            'Each source needs a filename, content and role.')
    require(any(f['kind']=='rtl' for f in p['files']) and len({f['name'].lower() for f in p['files']})==len(p['files']),
            'Include RTL and use distinct filenames.')
    require(all(isinstance(p.get(k,''),str) for k in ('platform','top','bench','clock')) and p.get('top'),
            'Invalid module or technology name.')
    require(not any(f['kind']=='tb' for f in p['files']) or p.get('bench'), 'Select a testbench top.')
    require(type(p.get('waveform', True)) is bool, 'Invalid waveform flag.')
    tech = TECH.get(p.get('platform'))
    require(tech and p.get('target') in PLAN, 'Unknown fabrication process or target.')
    require(p.get('action','until') in ('stage','until','complete'), 'Invalid execution action.')
    require(p.get('action') != 'complete' or p['target'] == 'gds', 'Complete flow must end at GDSII.')
    require(not any(p.get(k) for k in ['clocks','ioClocks','clockGroups']), 'Use synth.domains to configure additional clocks.')
    require(re.fullmatch(NAME,p['top']) and (not p.get('clock') or re.fullmatch(NAME,p['clock'])), 'Invalid top or clock.')
    require(not p.get('bench') or re.fullmatch(NAME,p['bench']), 'Invalid testbench.')
    require(type(p.get('period')) in (int,float) and .01 <= p['period'] <= 100000, 'Invalid period in ns.')
    for f in p['files']:
        require(re.fullmatch(r'[a-zA-Z_][a-zA-Z0-9_.-]*\.s?v', f['name']) and '..' not in f['name'], 'Invalid source filename.')
        require(f['kind'] in ('rtl','tb') and not re.search(r'\x60include\b|\$(?:system|fopen|readmem[hb]|writemem[hb]|shell|load|sdf_annotate)\b',f['text'],re.I), 'Use self-contained RTL and tests without external file or system access.')
        for call in re.finditer(r'\$dumpfile\b',f['text']):
            require(re.match(r'\s*\(\s*"[A-Za-z0-9_-]+\.vcd"\s*\)',f['text'][call.end():]),
                    'Use a local VCD basename such as wave.vcd.')
    params = p.get('parameters',{})
    require(isinstance(params,dict) and all(re.fullmatch(NAME,k) and type(v) is int and -(2**53-1)<=v<2**53 for k,v in params.items()), 'Use integer elaboration parameters with valid names.')
    p['parameters'] = params
    raw = p.get('config',{})
    require(isinstance(raw,dict) and not raw.keys()-DEFAULTS.keys(), 'Unknown stage configuration.')
    cfg = p['config'] = {}
    for stage, defaults in DEFAULTS.items():
        data = raw.get(stage,{})
        require(isinstance(data,dict) and not data.keys()-defaults.keys(), 'Unknown setting for '+stage)
        cfg[stage] = {**defaults, **data}
        for k,v in cfg[stage].items():
            d = defaults[k]
            if type(d) in (float,int):
                require(type(v) in (float,int) and math.isfinite(v) and v>=0 and (v or k in ('inputDelay','outputDelay','uncertainty','adjustment')), 'Invalid '+k+' in '+stage)
            else:
                require(type(v) is type(d), 'Invalid '+k+' in '+stage)
    s,f,power,pl,c,r,t,v,g = cfg.values()
    require(s['library']==tech['library'] and s['strategy'] in ['DEFAULT','DELAY 4','AREA 0'], 'Unsupported technology library or strategy.')
    if s['domains']:
        require(p.get('clock'), 'Name the primary clock before adding other clock domains.')
    clocks, assigned = {p.get('clock')}, set()
    for row in s['domains']:
        require(isinstance(row, dict) and set(row)=={'clock','period','group','ports'} and
                all(isinstance(row[k],str) and re.fullmatch(NAME,row[k]) for k in ('clock','group')) and
                type(row['period']) in (float,int) and .01<=row['period']<=100000 and
                isinstance(row['ports'],list) and all(isinstance(x,str) and re.fullmatch(NAME,x) for x in row['ports']),
                'Use a clock name, period in ns, group name and list of whole data ports.')
        require(row['clock'] not in clocks,'Duplicate clock '+row['clock'])
        clocks.add(row['clock'])
        for name in row['ports']:
            require(name not in assigned,'Duplicate I/O clock assignment for '+name)
            assigned.add(name)
    require(not clocks.intersection(assigned), 'A clock cannot be a data port.')
    require(f['sizing'] in ('auto','manual') and f['mode'] in ('auto','manual'), 'Choose automatic or manual sizing and pins.')
    require(0<f['utilization']<100 and 0<pl['density']<100, 'Utilization and density must be between 0 and 100%.')
    require(f['sizing']=='auto' or min(f['width'],f['height'])>2*f['margin'], 'Core margins consume the entire die.')
    for row in f['pins']:
        require(isinstance(row,dict) and not row.keys()-{'port','side','order','at'} and
                isinstance(row.get('port'),str) and re.fullmatch(NAME+r'(?:\[-?\d+\])?',row['port']) and
                row.get('side') in ('left','right','top','bottom') and row.get('order') in ('msb','lsb') and
                (row.get('at') is None or type(row['at']) in (float,int) and math.isfinite(row['at']) and row['at']>0),
                'Invalid pin assignment, order or edge coordinate.')
    require(all(re.fullmatch(NAME,power[k]) for k in ('vdd','gnd')) and power['vdd']!=power['gnd'], 'Set distinct power and ground nets.')
    require(power['pitch'] >= 2*(power['width']+power['spacing']), 'Grid pitch must fit two stripes and spaces.')
    layers = tech['layers']
    for item in [f,power]:
        require(item['horizontal'] in layers[2::2] and item['vertical'] in layers[1::2], 'Select valid horizontal and vertical IHP layers.')
    require(f['horizontal']=='Metal3','Use Metal3 for horizontal signal terminals.')
    require(r['min'] in layers and r['max'] in layers and layers.index(r['min'])<layers.index(r['max']), 'Invalid routing layer range.')
    require(r['diodes'] in ('none','in','out','both') and type(r['repairs']) is int and r['repairs']<=32, 'Invalid diode setting or repair budget.')
    require(r['adjustment'] < 1 and type(r['iterations']) is int and r['iterations']<=64, 'Invalid routing capacity reduction or iteration budget.')
    require(type(c['cluster']) is int, 'Clock sink count must be an integer.')
    require(t['corner'] in ('all','typical') and t['extraction'] in ('merge','separate'), 'Invalid timing or extraction mode.')
    require(g['name']=='' or re.fullmatch(NAME,g['name']), 'Use a simple export basename.')
    return p


def stage_keys(p, version):
    """Key each stage independently. Simulation is a side input to verification."""
    rtl = [f for f in p['files'] if f['kind']=='rtl']
    bench = [f for f in p['files'] if f['kind']=='tb']
    keys = {}
    for stage in PLAN:
        if stage == 'validate':
            material = [version,IMAGE,REV,p['platform'],key(rtl),p['top'],p['parameters'],p['clock']]
        elif stage == 'simulate':
            material = [keys['validate'],bench,p.get('bench'),p.get('waveform')]
        elif stage == 'synth':
            material = [keys['validate'],p['period'],p['config'][stage]]
        else:
            material = [keys[PLAN[PLAN.index(stage)-1]],p['config'][stage]]
            if stage == 'floorplan':
                material.extend(p['config']['power'][k] for k in ('vdd','gnd'))
            if stage == 'verify':
                material.append(keys['simulate'])
        keys[stage] = key(material)
    return keys


def job_key(p, version):
    """A cached job must match every result it contains, including the bench."""
    keys = stage_keys(p, version)
    return key([p['target'], [keys[k] for k in PLAN[:PLAN.index(p['target'])+1]]])
