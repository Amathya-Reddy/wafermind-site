"""Elaborated core terminals and deterministic, width-independent smoke tests."""
import random
import re

SAMPLES = 64
NAME = r'[A-Za-z_][A-Za-z_0-9]*'


def interface(module, requested=''):
    ports = {}
    counts = dict(input=0, output=0, inout=0)
    clocks = set()
    for cell in module['cells'].values():
        if re.fullmatch(r'\$[a-z]*dff[a-z]*', cell['type']):
            clocks.update(cell['connections']['CLK'])
        if cell['type'].startswith(('$memwr', '$memrd')) and '1' in cell['parameters'].get('CLK_ENABLE', ''):
            clocks.update(cell['connections']['CLK'])
    direct = {}
    for name, data in module['ports'].items():
        if not re.fullmatch(NAME, name):
            raise ValueError(f'Escaped port {name} is unsupported. Use a simple Verilog identifier.')
        direction, width = data['direction'], len(data['bits'])
        counts[direction] += width
        role = 'data'
        if direction == 'input' and width == 1:
            if data['bits'][0] in clocks:
                direct[data['bits'][0]] = name
                role = 'clock'
            elif re.search(r'(rst|reset)', name, re.I):
                role = 'reset'
        ports[name] = dict(direction=direction, width=width, offset=data.get('offset', 0),
                           ascending=bool(data.get('upto')), signed=bool(data.get('signed')), role=role)
    if clocks-direct.keys():
        raise ValueError('Multiple or internally generated clock nets could not be traced to direct scalar inputs. Use a clock enable instead of gating or dividing a clock.')
    names=list(direct.values())
    selected=requested or next(iter(names),'')
    if requested and requested not in names:
        raise ValueError('The clock must match a register clock input. Detected '+(', '.join(names) or 'no clocked registers')+'.')
    return dict(ports=ports, counts=counts, total=sum(counts.values()), clock=selected, clocks=names)


def terminals(name, port):
    lo, width = port['offset'], port['width']
    if width == 1 and not lo:
        return [name]
    return [f'{name}[{i}]' for i in range(lo, lo+width)]


def assignment(interface, settings):
    """One row per port or bit. Expand buses and reject gaps and overlaps."""
    ports = interface['ports']
    all_bits = {name: terminals(name, port) for name, port in ports.items()}
    wanted = {bit for bits in all_bits.values() for bit in bits}
    rows = settings['pins']
    if settings['mode'] == 'auto':
        return []
    result, seen = [], set()
    for row in rows:
        key = row['port']
        bits = all_bits.get(key, [key])
        if row['order'] == 'msb':
            bits = list(reversed(bits))
        for i, bit in enumerate(bits):
            if bit not in wanted or bit in seen:
                raise ValueError('Unknown or duplicate physical terminal '+bit)
            seen.add(bit)
            at = row.get('at')
            result.append(dict(pin=bit, side=row['side'], at=None if at is None else at+i*settings['spacing']))
    if wanted != seen:
        raise ValueError('Missing physical terminals including '+', '.join(sorted(wanted-seen)[:8]))
    return result


def declarations(ports):
    for name, p in ports.items():
        lo, width = p['offset'], p['width']
        hi = lo + width - 1
        a, b = (lo, hi) if p['ascending'] else (hi, lo)
        yield name, ('signed ' if p['signed'] else '') + (f'[{a}:{b}] ' if width > 1 or lo else '') + name


def bench_adapter(top, cell, ports, parameters=None, supplies=None):
    # The post-route writer may reorder ports. Keep original positional order
    # for replay only, without changing the synthesized design or interface.
    args = ', '.join(ports[n]['direction']+' wire '+d for n, d in declarations(ports))
    params = ' #('+', '.join(f'parameter {k}={v}' for k,v in parameters.items())+')' if parameters else ''
    rails = '' if not supplies else f" supply1 {supplies['vdd']};\n supply0 {supplies['gnd']};\n"
    return (f'module {top}{params}({args});\n{rails} {cell} wm_routed_dut(.*);\n'
            ' initial $display("WM_GATE_DUT %m");\nendmodule\n')


def stimulus(top, interface, params):
    ports, clock = interface['ports'], interface['clock']
    clocks = interface.get('clocks', [clock] if clock else [])
    rng = random.Random(51913)
    lines = ['\x60timescale 1ns/1ps', 'module wm_check;']
    inputs, outputs = [], []
    for name, decl in declarations(ports):
        direction = ports[name]['direction']
        if direction == 'input':
            inputs.append(name)
            lines.append(f'reg {decl}=0;')
        else:
            lines.append(f'wire {decl};')
            if direction == 'output':
                outputs.append(name)
    if not outputs:
        return ''
    if params:
        pairs = ', '.join(f'.{k}({v})' for k,v in params.items())
        lines.extend(['\x60ifdef WM_RTL', f'{top} #({pairs}) dut(.*);','\x60else'])
    lines.append(f'{top} dut(.*);')
    if params:
        lines.append('\x60endif')
    lines.append('initial begin')
    for i in range(-2, SAMPLES):
        for name in inputs:
            if name in clocks:
                continue
            p = ports[name]
            w = p['width']
            if p['role'] == 'reset':
                value = int((i <= 0 or i in [52,53]) != bool(re.search('n$|^n|_ni$|_b$',name,re.I)))
            elif name.lower() in ('en','ena','enable','ce') and w == 1:
                value = int(i not in (49,50,52))
            elif i <= 0 or i == 63:
                value = 0
            elif i == 55:
                value = (1 << w)-1
            elif i >= 56:
                value = ((1 << w)-1 if (inputs.index(name)+i)%2 else 0) ^ (1 if i > 59 else 0)
            else:
                value = rng.getrandbits(w)
            lines.append(f"{name} = {w}'h{value:x};")
        # Exercise every register bank while the data pins are stable. This
        # is deterministic functional stimulus, independent of SDC periods.
        if not clocks:
            lines.append('#10;')
        for name in clocks:
            lines.append(f'#5; {name}=1; #5; {name}=0; #1;')
        if i >= 0:
            lines.append(f'$display("sample {i} '+' '.join(['%b']*len(outputs))+'", '+', '.join(outputs)+');')
    return '\n'.join(lines+['$finish;', 'end', 'endmodule', ''])


def check_trace(lines, ports, reference=None):
    tag = 'RTL' if reference is None else 'Gate'
    if len(lines) != SAMPLES:
        raise RuntimeError(f'{tag} trace has {len(lines)} samples, expected {SAMPLES}.')
    outputs = [(k,p['width']) for k,p in ports.items() if p['direction'] == 'output']
    if not outputs:
        raise RuntimeError('No driven output available to compare.')
    for i, line in enumerate(lines):
        fields = line.split()
        if len(fields) != 2 + len(outputs) or fields[:2] != ['sample',str(i)]:
            raise RuntimeError(f'{tag} sample {i} malformed or out of order.')
        for j,(name,width) in enumerate(outputs,2):
            if len(fields[j]) != width or not re.fullmatch('[01]+', fields[j]):
                raise RuntimeError(f'{tag} sample {i} unknown or invalid {name}={fields[j][:64]}.')
            if reference is not None and fields[j] != reference[i].split()[j]:
                raise RuntimeError(f'Gate sample {i} {name}={fields[j][:64]}, RTL expected {reference[i].split()[j][:64]}.')
