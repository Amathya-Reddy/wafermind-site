"""Prepare an isolated Tiny Tapeout working tree from a Wafermind dispatch."""
import base64
import json
import os
import pathlib
import re
import shutil
import subprocess
import zlib

ROOT = pathlib.Path('.')
MAX = 262144

def require(valid, message):
    if not valid:
        raise ValueError(message)

def unpack(encoded):
    require(0 < len(encoded) <= 60000, 'Request is too large for dispatch')
    stream = zlib.decompressobj(wbits=31)
    raw = stream.decompress(base64.b64decode(encoded, validate=True), MAX + 32769)
    require(stream.eof and not stream.unused_data and len(raw) <= MAX + 32768, 'Bad request size')
    data = json.loads(raw)
    top = data['top']
    require(re.fullmatch('tt_um_[a-zA-Z0-9_]{1,54}', top), 'Expected a Tiny Tapeout top')
    tiles = data['tiles']
    require(tiles in ('1x1', '1x2', '2x2', '3x2', '4x2', '4x4'), 'Invalid tile size')
    hz = data['hz']
    require(type(hz) is int and 10000 <= hz <= 200000000, 'Invalid clock')
    files = data['files']
    require(type(files) is list and 1 <= len(files) <= 16, 'Expected 1 to 16 RTL files')
    names = set()
    total = 0
    for f in files:
        name, source = f['name'], f['text']
        require(re.fullmatch(r'[a-zA-Z_][a-zA-Z0-9_.-]{0,70}\.s?v',name)
                and '..' not in name and name.lower() not in names, 'Invalid or duplicate filename')
        names.add(name.lower())
        require(source.strip() and '\0' not in source and not re.search(
            r'\x60include\b|\$(?:system|fopen|readmem[hb]|writemem[hb]|shell|load|sdf_annotate|dump\w*)\b',source,re.I),
            'Only self-contained synthesizable RTL is supported')
        total += len(source.encode())
    require(total <= MAX, 'RTL exceeds 256 KiB')
    require(any(re.search(r'\bmodule\s+'+top+r'\b',f['text']) for f in files), 'Missing top module')
    return top, tiles, hz, files

def prepare(request):
    if request == 'serial':
        print('Using the pinned UART, I2C and SPI design with its original test suite.')
        return
    top, tiles, hz, files = unpack(request)
    src = ROOT / 'src'
    config = json.loads((src / 'config.json').read_text())
    config.pop('//',None)
    config['CLOCK_PERIOD'] = round(1e9/hz, 6)
    shutil.rmtree(src)
    src.mkdir()
    (src/'config.json').write_text(json.dumps(config, indent=2))
    for f in files:
        (src/f['name']).write_text(f['text'])
    project = dict(title=top[6:].replace('_',' ')[:40], author='Wafermind user',
        discord='', description='Wafermind Tiny Tapeout RTL build', language='Verilog',
        clock_hz=hz, tiles=tiles, top_module=top, source_files=[f['name'] for f in files])
    pins = {f'{port}[{i}]': f'{port.upper()}{i}' for port in ('ui','uo','uio') for i in range(8)}
    (ROOT / 'info.yaml').write_text(json.dumps(dict(project=project,pinout=pins,yaml_version=6),indent=2))
    (ROOT / 'docs/info.md').write_text('## How it works\n\nCustom RTL from Wafermind. Review the source for interface behavior.\n\n## How to test\n\nUse a design-specific testbench.\n\n## External hardware\n\nCheck the pin assignments before connecting external devices.\n')
    shutil.rmtree('test',ignore_errors=True)
    print('Prepared',top,tiles,hz,'Hz,',len(files),'sources. No functional testbench for this custom build.')

if __name__ == '__main__':
    event = json.loads(pathlib.Path(os.environ['GITHUB_EVENT_PATH']).read_text())
    request = event['inputs']['project'] if os.environ['GITHUB_EVENT_NAME']=='workflow_dispatch' else pathlib.Path('wm-bridge/tests/ihp-counter.txt').read_text().strip()
    prepare(request)
