"""Run after npm run build. Requires Python 3.11+, klayout.db and Playwright Chromium."""
from contextlib import chdir
import gzip
import io
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile

import klayout.db as kdb

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools/azure'))
import design
import worker


def synthetic(file):
    layout = kdb.Layout()
    top = layout.create_cell(file.stem)
    cell = layout.create_cell('grid')
    boxes = cell.shapes(layout.layer(134, 0))
    for row in range(250):
        for col in range(400):
            x, y = col * 1000, row * 1000
            boxes.insert(kdb.Box(x, y, x + 400, y + 400))
    top.insert(kdb.CellInstArray(cell.cell_index(), kdb.Trans(-400000, -250000),
                                 kdb.Vector(400000, 0), kdb.Vector(0, 250000), 4, 3))
    # A sparse layer, a second datatype and a transformed label behind 1.2M contacts.
    marker = layout.create_cell('marker')
    marker.shapes(layout.layer(1, 0)).insert(kdb.Box(0, 0, 20000, 30000))
    marker.shapes(layout.layer(1, 7)).insert(kdb.Path([kdb.Point(0, 0), kdb.Point(0, 50000)], 2000))
    marker.shapes(layout.layer(201, 3)).insert(kdb.Text('CHECK', kdb.Trans(500, 900)))
    marker.shapes(layout.layer(201, 4)).insert(kdb.Path([kdb.Point(0, 0), kdb.Point(100, 200)], 0))
    top.insert(kdb.CellInstArray(marker.cell_index(), kdb.Trans(1, False, 400000, 100000)))
    layout.write(str(file))


def check(file, name, directory):
    out = directory / name
    out.mkdir()
    worker.WORK = out
    with chdir(out):
        dest = Path('tt_submission') / file.name
        dest.parent.mkdir()
        shutil.copyfile(file, dest)
        start = time.monotonic()
        design.preview(dest, file.stem)
        elapsed = time.monotonic() - start
        manifest = json.loads(Path('layout.json').read_text())
        layout = kdb.Layout()
        layout.read(str(file))
        root = layout.top_cell()
        b = root.bbox()
        assert manifest['bounds'] == [b.left, b.bottom, b.right, b.top]
        expected = {str(layout.get_info(i)): sum(1 for _ in root.begin_shapes_rec(i))
                    for i in layout.layer_indexes()}
        assert sum(expected.values()) == (578912 if name == 'serial' else 1200004)
        assert manifest['version'] == 2 and expected.keys() == manifest['layers'].keys()
        state = dict(stages={'gds': {}}, stage='gds')
        bundle = worker.archive(state, [])
        with zipfile.ZipFile(io.BytesIO(bundle)) as archive:
            assert archive.read(dest.as_posix()) == file.read_bytes()
            assert archive.read('layout.json') == Path('layout.json').read_bytes()
            size = 0
            for key, pages in manifest['layers'].items():
                count = 0
                for item in pages:
                    data = archive.read(item['path'])
                    size += len(data)
                    page = json.loads(gzip.decompress(data))
                    n = len(page['boxes']) // 4 + sum(len(page[k]) for k in ('labels', 'lines', 'polygons'))
                    assert 0 < n == item['count'] <= design.PAGE_SHAPES
                    count += n
                    if name == 'synthetic':
                        if key == '1/0':
                            assert page['boxes'] == [370000, 100000, 400000, 120000]
                        if key == '201/3':
                            assert page['labels'] == [[399100, 100500, 'CHECK']]
                        if key == '201/4':
                            assert page['lines'] == [[400000, 100000, 399800, 100100]]
                assert expected[key] == count, key
        print(name, expected, f'extracted in {elapsed:.2f}s, {size} compressed bytes', flush=True)
        Path('artifacts.json').write_text(json.dumps(state['artifacts']))


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp).resolve()
        check(ROOT / 'assets/build/tt_um_amathya_reddy_serial_bridge.gds', 'serial', directory)
        fixture = directory / 'stress.gds'
        synthetic(fixture)
        check(fixture, 'synthetic', directory)
        subprocess.run(['node', 'tools/test-layout.mjs', tmp], check=True, cwd=ROOT)
