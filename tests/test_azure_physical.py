"""Offline checks for the optional region-local physical toolchain."""
import hashlib
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch, Mock
import zipfile

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools/azure'))
import ihp_service as service
import physical_boot
import runtime
from contract import clean, job_key


class Physical(unittest.TestCase):
    def spec(self, target, digest='d'*64):
        project = clean(dict(runtime.fixture(),target=target))
        store = Mock()
        store.get.return_value = project,None
        store.sign.side_effect = lambda path,mode,expiry: mode+':'+path
        with patch.dict(os.environ, IHP_WORKER='fixture', RTL_TOOLS_SHA256='e'*64,
                        RTL_HOST='sidecar', PHYSICAL_TOOLS_SHA256=digest):
            key = job_key(project,service.worker_version())
            result = service.spec(store,dict(id='one',target=target,key=key),'test')
        return result,json.loads(store.put.call_args.args[1])

    def test_routing_and_reuse(self):
        for stage in service.PLAN:
            spec,req = self.spec(stage)
            if stage in ('validate','simulate'):
                self.assertIn('rtl',spec)
                self.assertNotIn('physicalTools',req)
                continue
            c = spec['containers'][0]
            self.assertEqual(c['image'],service.RTL_IMAGE)
            self.assertEqual(c['command'],['/usr/bin/python3'])
            self.assertNotIn('rtlTools',req)
            self.assertEqual(req['physicalTools']['url'],'r:releases/physical-'+'d'*64+'.zip')
            self.assertNotIn('releases/physical-',c['args'][-1])
            compile(c['args'][-1],'<bootstrap>','exec')
            original,base = self.spec(stage,'')
            self.assertEqual(original['containers'][0]['image'],service.IMAGE)
            self.assertEqual(req['engine'],base['engine'])
            self.assertEqual(req['key'],base['key'])

    def test_bad_digest_rejected(self):
        with self.assertRaises(ValueError):
            self.spec('gds','../other')
        with patch('physical_boot.zipfile.ZipFile') as parse:
            with self.assertRaisesRegex(ValueError,'integrity'):
                physical_boot.install(io.BytesIO(b'partial'),'0'*64,service.IMAGE)
            parse.assert_not_called()

    def install(self,root,filename='runtime/bin',dest='bin',source=service.IMAGE):
        data = io.BytesIO()
        with zipfile.ZipFile(data,'w') as z:
            z.writestr('runtime.json',json.dumps(dict(image=source,links={'runtime/tool':dest})))
            z.writestr(filename,b'example')
        return physical_boot.install(data,hashlib.sha256(data.getvalue()).hexdigest(),service.IMAGE,str(root))

    def test_pinned_runtime_and_internal_symlink(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)/'store'
            self.install(root)
            self.assertEqual((root/'runtime/tool').read_bytes(),b'example')
            with self.assertRaises(FileExistsError):
                self.install(root)

    def test_paths_and_image_checked(self):
        for case in [dict(filename='../outside'),dict(filename='/bad'),dict(dest='../../bad'),dict(source='other')]:
            with tempfile.TemporaryDirectory() as d, self.assertRaises(ValueError):
                self.install(Path(d)/'store',**case)

    def test_out_of_order_range_download(self):
        data = b'one-two-three'
        def fetch(req,timeout):
            if req.get_method()=='HEAD':
                result=io.BytesIO()
                result.headers={'Content-Length':str(len(data))}
                return result
            lo,hi=map(int,req.headers['Range'][6:].split('-'))
            result=io.BytesIO(data[lo:hi+1])
            result.headers={'Content-Range':f'bytes {lo}-{hi}/{len(data)}'}
            result.status=206
            return result
        with patch.object(physical_boot,'BLOCK',4),patch('urllib.request.urlopen',side_effect=fetch),tempfile.TemporaryFile() as out:
            physical_boot.download('https://example.invalid/runtime',out)
            out.seek(0)
            self.assertEqual(out.read(),data)

    def test_unbounded_or_wrong_ranges_rejected(self):
        for length in (physical_boot.LIMIT+1,8):
            head=io.BytesIO()
            head.headers={'Content-Length':str(length)}
            body=io.BytesIO(b'bad')
            body.status=200
            with patch('urllib.request.urlopen',side_effect=[head,body]),tempfile.TemporaryFile() as out,self.assertRaises(ValueError):
                physical_boot.download('https://example.invalid/runtime',out)
