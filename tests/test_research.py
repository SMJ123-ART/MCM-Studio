import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from tribody.mcm import Studio,Failure
from tribody.store import TriBodyStore
from tribody import providers

class ResearchTests(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.studio=Studio(TriBodyStore(Path(tmp.name)))

    def test_reopen_and_conflict(self):
        book=dict(projects=[],events=[])
        body=dict(book=book,version=0)
        self.assertEqual(self.studio.handle('POST','notebook',body,True)['version'],1)
        self.assertEqual(self.studio.handle('GET','notebook',{},True)['book'],book)
        with self.assertRaises(Failure) as ctx:
            self.studio.handle('POST','notebook',body,True)
        self.assertEqual(ctx.exception.status,409)

    def test_demo_has_no_remote_calls(self):
        with patch('tribody.mcm.ask') as ask,self.assertRaises(Failure):
            self.studio.handle('POST','coach',dict(role='hub',context='demo'),True)
        ask.assert_not_called()

    def test_discussion_single_provider_and_usage(self):
        with patch.dict('os.environ',{'DEEPSEEK_API_KEY':'mock','DEEPSEEK_MODEL':'mock-model'},clear=True),patch('urllib.request.urlopen') as send:
            send.return_value.__enter__.return_value.read.return_value=json.dumps({
                'choices':[{'message':{'content':'{"suggestion":"check units"}'}}],
                'usage':{'total_tokens':179}}).encode()
            r=self.studio.handle('POST','coach',dict(role='executor',context='example'),False)
            self.assertEqual(r['text'],'check units')
            self.assertEqual(r['usage'],dict(model='mock-model',tokens=179))
            self.assertIn('example',send.call_args.args[0].data.decode())

    def test_bad_role(self):
        with self.assertRaises(Failure):
            self.studio.handle('POST','coach',dict(role='unknown',context='test'),False)

    def test_guest_serves_research(self):
        from tribody.team import create_app
        with tempfile.TemporaryDirectory() as folder:
            app=create_app(Path(folder),local=True)
            client=app.test_client()
            page=client.get('/try/').get_data(as_text=True)
            self.assertIn('window.Research=',page)
            self.assertIn('id="desk"',page)
            self.assertNotIn('src="/research.js',page)
            with client.session_transaction() as session:
                headers={'X-MCM-CSRF':session['csrf']}
            self.assertFalse(client.get('/try/api/mcm/notebook',headers=headers).json['coach'])
            self.assertEqual(client.post('/try/api/mcm/notebook',headers=headers,json={'version':0,'book':{'projects':[],'events':[]}}).json['version'],1)


    def test_proposal_fields(self):
        with patch.dict('os.environ',{'DEEPSEEK_API_KEY':'mock'},clear=True),patch('tribody.mcm.ask') as ask:
            ask.return_value=dict(suggestion='建议',draft=dict(name='加权',why=12,body='错误章节',formula='S=x'))
            body=dict(role='executor',stage='method',context='比较')
            result=self.studio.handle('POST','coach',body,False)
            self.assertEqual(result['draft'],dict(name='加权',formula='S=x'))
            with self.assertRaises(Failure):
                self.studio.handle('POST','coach',dict(body,stage='invalid'),False)
            ask.assert_called_once()


    def test_reference_lookup(self):
        with patch('urllib.request.urlopen') as client:
            client.return_value.__enter__.return_value.read.return_value=b'{"message":{"items":[{"DOI":"10.1234/id"}]}}'
            result=self.studio.handle('POST','literature',dict(query='regression'),True)
            self.assertEqual(result['items'][0]['DOI'],'10.1234/id')
            self.assertTrue(client.call_args.args[0].full_url.startswith('https://api.crossref.org/works?'))
            client.side_effect=OSError('offline')
            with self.assertRaises(Failure) as err:
                self.studio.handle('POST','literature',dict(query='test'),True)
            self.assertEqual(err.exception.status,502)

    def test_workbench_tasks(self):
        with patch.dict('os.environ',{'DEEPSEEK_API_KEY':'mock'},clear=True),patch('tribody.mcm.ask') as ask:
            for stage,key in [('coding','code'),('keywords','query'),('review','body'),('advisor','body'),('method','formula')]:
                ask.return_value=dict(suggestion='ok',draft={key:'output','unknown':'bad'})
                reply=self.studio.handle('POST','coach',dict(stage=stage,role='coder',context='test'),False)
                self.assertEqual(reply['draft'],{key:'output'})


    def test_generated_python_checked_before_delivery(self):
        with patch.dict('os.environ',{'DEEPSEEK_API_KEY':'mock'},clear=True),patch('tribody.mcm.ask') as ask:
            req=dict(stage='coding',role='coder',context='test')
            ask.return_value=dict(suggestion='ok',draft=dict(code='def broken('))
            with self.assertRaises(Failure) as err:
                self.studio.handle('POST','coach',req,False)
            self.assertEqual(err.exception.status,502)
            fence=chr(96)*3
            ask.return_value=dict(suggestion='ok',draft=dict(code=fence+'python\nraise RuntimeError()\n'+fence))
            self.assertEqual(self.studio.handle('POST','coach',req,False)['draft']['code'],'raise RuntimeError()')

    def test_team_guest_connections_and_coach(self):
        from tribody.team import create_app

        class FakeConnections:
            def __init__(self, online=False):
                self.version = "v1"

            def status(self):
                roles = {r: dict(configured=True, provider="deepseek", providerLabel="DeepSeek",
                                 model="demo", base="")
                         for r in ("hub", "executor", "coder", "advisor")}
                return dict(ok=True, version=self.version, roles=roles,
                            usage={r: dict(calls=0, tokens=0, unknown=0) for r in roles})

            def handle(self, method, body):
                return self.status()

            def coach(self, role, prompt, context, usage, version):
                usage.update(model="demo", tokens=11)
                return {"suggestion": "ok"}

        with tempfile.TemporaryDirectory() as folder, patch("tribody.team.Connections", FakeConnections):
            app = create_app(Path(folder), local=True)
            client = app.test_client()
            self.assertEqual(client.get("/try/").status_code, 200)
            with client.session_transaction() as s:
                headers = {"X-MCM-CSRF": s["csrf"]}
            conn = client.get("/try/api/mcm/connections", headers=headers)
            self.assertEqual(conn.status_code, 200, conn.text)
            self.assertEqual(conn.get_json()["roles"]["hub"]["provider"], "deepseek")
            nb = client.get("/try/api/mcm/notebook", headers=headers).get_json()
            self.assertTrue(nb["coach"])
            reply = client.post("/try/api/mcm/coach", headers=headers,
                                json={"role": "hub", "context": "hello", "connectionVersion": "v1"})
            self.assertEqual(reply.status_code, 200, reply.text)
            data = reply.get_json()
            self.assertEqual(data["text"], "ok")
            self.assertEqual(data["usage"], {"model": "demo", "tokens": 11})

