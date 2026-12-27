"""Routing, retries, cancellation and integrity for isolated RTL simulations."""
import json
import os
import sys
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import Mock,patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools/azure'))
import ihp_service as service
import rtl_server
from contract import clean,job_key
from runtime import fixture


class Direct(unittest.TestCase):
    def setUp(self):
        self.uid='a'*32
        self.host='wafermind-rtl.internal.localtest.eastasia.azurecontainerapps.io'
        self.enterContext(patch.dict(os.environ,RTL_TOOLS_SHA256='2'*64,IHP_WORKER='kit',
                                     ACCOUNT='localtest',RTL_HOST=self.host))
        self.store=Mock()
        self.store.sign.side_effect=lambda path,mode,seconds:mode+':'+path

    def spec(self,target):
        p=clean(dict(fixture(),target=target))
        self.store.get.return_value=p,None
        run=dict(id=self.uid,key=job_key(p,service.worker_version()),target=target)
        return service.spec(self.store,run,'release')

    def test_direct_scope(self):
        for target in service.PLAN:
            spec=self.spec(target)
            payload=json.loads(self.store.put.call_args.args[1])
            if target in ('simulate','validate'):
                self.assertEqual(set(spec['rtl']),{'id','url','sha'})
                self.assertEqual(payload['claim'],'cw:runs/'+self.uid+'/claim')
                self.assertEqual(payload['stop'],'r:runs/'+self.uid+'/stop')
                self.assertEqual(spec['rtl']['url'],'r:runs/'+self.uid+'/request.json')
            else:
                self.assertNotIn('rtl',spec)
                self.assertNotIn('claim',payload)
                self.assertEqual(spec['containers'][0]['image'],service.IMAGE)

    def test_sidecar_is_loopback_only_and_retries_refused_connections(self):
        from urllib.error import URLError
        ticket=self.spec('simulate')['rtl']
        with patch.dict(os.environ,RTL_HOST='sidecar',LOCAL_RTL='1'), \
             patch('urllib.request.urlopen',side_effect=[URLError(ConnectionRefusedError()),BytesIO(b'finished')]) as send, \
             patch('time.sleep') as pause,patch('threading.Thread') as wake:
            self.assertEqual(rtl_server.listen_address(),('127.0.0.1',8091))
            self.assertEqual(service.internal_request(ticket),b'finished')
            self.assertEqual(send.call_count,2)
            self.assertEqual(send.call_args.args[0].full_url,'http://127.0.0.1:8091/run')
            pause.assert_called_once_with(.1)
            service.warm_editor('https://wafermind.site')
            wake.assert_not_called()
        for host in ('127.0.0.1:8091','sidecar.invalid','localhost','sidecar/'):
            with patch.dict(os.environ,RTL_HOST=host),self.assertRaises(ValueError):
                service.worker_url()

    def test_sidecar_no_retry_after_ambiguous_response_or_deadline(self):
        from urllib.error import URLError
        with patch.dict(os.environ,RTL_HOST='sidecar'), \
             patch('urllib.request.urlopen',side_effect=URLError(ConnectionResetError())) as send:
            with self.assertRaises(URLError):service.internal_request({})
            send.assert_called_once()
        with patch.dict(os.environ,RTL_HOST='sidecar'),patch('time.monotonic',side_effect=[0,9]), \
             patch('urllib.request.urlopen',side_effect=URLError(ConnectionRefusedError())) as send:
            self.assertEqual(service.internal_request({}),b'failed')
            send.assert_called_once()

    def test_closed_endpoint(self):
        ticket=self.spec('simulate')['rtl']
        with patch('urllib.request.urlopen',return_value=BytesIO(b'finished')) as send:
            self.assertEqual(service.internal_request(ticket),b'finished')
            self.assertEqual(send.call_args.args[0].full_url,'https://'+self.host+'/run')
            os.environ['RTL_HOST']='invalid.example'
            with self.assertRaises(ValueError):service.internal_request(ticket)
            send.assert_called_once()

    def test_no_replay_after_lost_ack_and_no_overwrite_of_finished_results(self):
        ticket=self.spec('simulate')['rtl']
        change=Mock()
        ledger=lambda:{self.uid:dict(status='running')}
        with patch.object(service,'internal_request',side_effect=[TimeoutError(),b'duplicate',b'finished']) as send:
            for attempt in range(3):
                service.deliver(ticket,change,ledger,lambda job:dict(status='completed'))
                self.assertEqual(send.call_count,attempt+1)
            change.assert_not_called()

    def test_cancel_while_running(self):
        ticket=self.spec('simulate')['rtl']
        job=dict(id=self.uid,status='stopping')
        change=Mock()
        self.store.put.reset_mock()
        service.follow_direct(self.store,job,8,change)
        self.store.put.assert_called_once_with('runs/'+self.uid+'/stop',b'1')
        change.assert_called_once_with(self.uid,stopSent=True)
        with patch.object(service,'internal_request',return_value=b'cancelled'):
            service.deliver(ticket,change,lambda:{self.uid:job},lambda j:j)
        self.assertEqual(change.call_args.kwargs['status'],'cancelled')

    def test_lost_stop_response_waits_for_single_worker_cleanup(self):
        job=dict(id=self.uid,status='stopping',stopSent=True)
        change=Mock()
        with patch.object(service,'ready',side_effect=[False,True]):
            service.follow_direct(self.store,job,10,change)
            change.assert_not_called()
            service.follow_direct(self.store,job,16,change)
        self.assertEqual(change.call_args.kwargs['status'],'cancelled')

    def test_only_editor_health_coalesces_a_wake(self):
        with patch.object(service,'_wake_after',0),patch('threading.Thread') as spawn:
            for origin in (None,'https://other.invalid','http://localhost:8765'):
                service.warm_editor(origin)
            spawn.assert_not_called()
            service.warm_editor('https://wafermind.site')
            service.warm_editor('https://www.wafermind.site')
            spawn.assert_called_once_with(target=service.ready,args=(60,),daemon=True)
            spawn.return_value.start.assert_called_once()

    def test_worker_reaps_orphans_on_cancel(self):
        with patch('os.waitpid',side_effect=[(123,9),ChildProcessError()]) as reap, \
             patch.object(Path,'glob',return_value=[]),patch.object(Path,'iterdir',return_value=[]), \
             patch.object(Path,'is_dir',return_value=False),patch.object(Path,'unlink'):
            rtl_server.purge()
        self.assertEqual(reap.call_count,2)

    def test_only_the_exact_storage_object_is_allowed(self):
        path='runs/'+self.uid+'/request.json'
        url='https://localtest.blob.core.windows.net/'+path+'?test'
        self.assertEqual(rtl_server.scoped(url,path),url)
        for invalid in (url.replace('https:','http:'),url.replace('localtest','foreign'),
                        url.replace('runs/','releases/'),url.split('?')[0],url+'#fragment'):
            with self.assertRaises(ValueError):rtl_server.scoped(invalid,path)

    def test_replayed_and_cancelled_requests_never_start(self):
        from urllib.error import HTTPError
        obj=lambda name:'https://localtest.blob.core.windows.net/runs/'+self.uid+'/'+name+'?test'
        raw=json.dumps(dict(id=self.uid,project=dict(target='simulate'),claim=obj('claim'),stop=obj('stop'))).encode()
        msg=dict(id=self.uid,url=obj('request.json'),sha='test')
        with patch.object(rtl_server,'fetch',return_value=raw),patch.object(rtl_server,'prepare') as prepare, \
             patch('urllib.request.urlopen',side_effect=[HTTPError('',412,'',{},None),BytesIO(),BytesIO()]):
            self.assertEqual(rtl_server.execute(msg),'duplicate')
            self.assertEqual(rtl_server.execute(msg),'cancelled')
            prepare.assert_not_called()


if __name__=='__main__':unittest.main()
