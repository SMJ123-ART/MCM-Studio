import re
import tempfile
import unittest
from pathlib import Path

try:
    from tribody.team import create_app
except ModuleNotFoundError as exc:
    if exc.name != "flask":
        raise
    create_app = None


@unittest.skipUnless(create_app, "install deploy/requirements.txt")
class TeamTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.app = create_app(self.root, local=True)
        self.app.testing = True
        self.owner, self.peer = self.app.test_client(), self.app.test_client()
        code = self.app.test_cli_runner().invoke(args=["invite"]).output.strip()
        self.register(self.owner, "owner", code)
        self.home = self.rooms(self.owner)[0]

    def csrf(self, client):
        with client.session_transaction() as s:
            return s["csrf"]

    def register(self, c, name, code):
        c.get("/login")
        resp = c.post("/login",data=dict(csrf=self.csrf(c),action="register",name=name,
                       password="pass-for-tests",code=code))
        self.assertEqual(resp.status_code,302)
        c.get("/")

    def rooms(self, c):
        return re.findall(r'href="/w/([a-f0-9]+)/"',c.get("/").text)

    def manage(self,c,action,**args):
        return c.post("/manage",data=dict(csrf=self.csrf(c),action=action,**args))

    def api(self,c,rid,route="state",body=None,status=200):
        resp=c.open(f"/w/{rid}/api/mcm/{route}",json=body,
                    method="GET" if body is None else "PUT" if route=="paper" else "POST",
                    headers={"X-MCM-CSRF":self.csrf(c)})
        self.assertEqual(resp.status_code,status,resp.text[:200])
        return resp.get_json()

    def test_sharing(self):
        from tribody import simulation
        from tribody.store import TriBodyStore
        from tribody.mcm import Studio
        simulation.seed(Studio(TriBodyStore(self.root/"rooms"/self.home),simulation))
        self.manage(self.owner,"create",title="Team",copy="1",room=self.home)
        team=self.rooms(self.owner)[1]
        code=re.search("<code>(.+?)</code>",self.manage(self.owner,"invite",room=team).text)[1]
        self.register(self.peer,"peer",code)
        self.assertEqual(self.manage(self.peer,"join",code=code).status_code,400)
        self.assertIsNone(self.api(self.peer,self.rooms(self.peer)[0])["selected_problem_id"])
        self.api(self.peer,self.home,status=403)
        self.api(self.peer,team,"reset",{},403)
        self.assertEqual(self.manage(self.peer,"invite",room=team).status_code,403)
        paper=self.api(self.peer,team)["paper"]
        body=dict(problem_id="A",html=paper["html"].replace("Summary","COLLAB"),
                  resolved_review_ids=[],base_updated_at=paper["updated_at"],font_size=17,page_size="a4")
        self.api(self.peer,team,"paper",body)
        self.api(self.owner,team,"paper",body,409)
        self.assertIn("COLLAB",self.api(self.owner,team)["paper"]["html"])
        self.assertNotIn("COLLAB",self.api(self.owner,self.home)["paper"]["html"])
        self.manage(self.owner,"remove",room=team,uid="2")
        self.api(self.peer,team,status=403)
        self.api(self.peer,team,"paper",body,403)
        self.assertEqual(self.peer.get(f"/w/{team}/").status_code,403)

    def test_guest_isolation(self):
        a,b = self.peer,self.app.test_client()
        for c in (a,b):
            self.assertEqual(c.get("/").location,"/try/")
            self.assertIn("访客体验", c.get("/try/").text)
        def state(c):
            return c.get("/try/api/mcm/state",headers={"X-MCM-CSRF":self.csrf(c)}).get_json()
        def post(c, route, body):
            return c.post("/try/api/mcm/" + route, headers={"X-MCM-CSRF": self.csrf(c)}, json=body)
        sa = state(a)
        self.assertIsNone(sa["selected_problem_id"])
        self.assertIsNone(sa["paper"])
        self.assertEqual(sa["tasks"], [])
        self.assertEqual(len(sa["problems"]), 6)
        self.assertIsNone(state(b)["selected_problem_id"])
        # a guest can start from scratch: select a problem and get a fresh decision
        self.assertTrue(post(a, "problem/select", {"problem_id": "A"}).get_json()["ok"])
        sa = state(a)
        self.assertEqual(sa["selected_problem_id"], "A")
        self.assertEqual(sa["decision"]["status"], "pending")
        self.assertEqual(sa["tasks"], [])
        self.assertIsNone(state(b)["selected_problem_id"])
        self.assertEqual(a.post("/try/api/mcm/reset",json={}).status_code,403)
        self.assertTrue(post(a, "reset", {}).get_json()["ok"])
        sa = state(a)
        self.assertIsNone(sa["selected_problem_id"])
        self.assertIsNone(sa["paper"])
        self.api(a,self.home,status=401)
        self.assertEqual(self.manage(a,"create",title="guest").status_code,401)

    def test_team_api_settings_owner_only(self):
        self.manage(self.owner, "create", title="Team")
        team = self.rooms(self.owner)[1]
        code = re.search("<code>(.+?)</code>", self.manage(self.owner, "invite", room=team).text)[1]
        self.register(self.peer, "peer", code)
        conn = self.api(self.owner, team, "connections")
        self.assertTrue(conn["ok"])
        self.assertTrue(conn["canAll"])
        self.assertEqual(set(conn["editable"]), {"hub", "executor", "coder", "advisor"})
        self.api(self.peer, team, "connections", {"action": "clear", "version": "x"}, 403)

    def test_member_configures_own_role_api(self):
        self.manage(self.owner, "create", title="Team")
        team = self.rooms(self.owner)[1]
        code = re.search("<code>(.+?)</code>", self.manage(self.owner, "invite", room=team).text)[1]
        self.register(self.peer, "peer", code)
        conn = self.api(self.peer, team, "connections")
        self.assertEqual(conn["editable"], [])
        self.assertFalse(conn["canAll"])
        self.api(self.peer, team, "connections",
                 {"action": "test", "role": "executor", "provider": "deepseek",
                  "key": "k", "model": "m", "version": conn["version"]}, 403)
        self.api(self.owner, team, "team/roles", {"uid": 2, "roles": ["executor"]})
        conn = self.api(self.peer, team, "connections")
        self.assertEqual(conn["editable"], ["executor"])
        self.api(self.peer, team, "connections",
                 {"action": "apply", "all": True, "role": "executor", "provider": "deepseek",
                  "key": "k", "model": "m", "version": conn["version"]}, 403)
        self.api(self.peer, team, "connections",
                 {"action": "connect", "scope": "missing", "role": "executor", "provider": "deepseek",
                  "key": "k", "version": conn["version"]}, 403)
        self.api(self.peer, team, "connections", {"action": "clear", "version": conn["version"]}, 403)
        cleared = self.api(self.peer, team, "connections",
                           {"action": "clear", "role": "executor", "version": conn["version"]})
        self.assertFalse(cleared["roles"]["executor"]["configured"])
        self.api(self.peer, team, "connections",
                 {"action": "clear", "role": "coder", "version": cleared["version"]}, 403)

    def test_boundaries(self):
        for path in ["/cockpit","/api/state","/api/mcm/state","/data/config.json","/tribody/team.py"]:
            self.assertEqual(self.owner.get(path).status_code,404)
        self.assertEqual(self.peer.get(f"/w/{self.home}/api/mcm/state").status_code,401)
        self.assertEqual(self.owner.post(f"/w/{self.home}/api/mcm/reset",json={}).status_code,403)
        self.assertEqual(self.manage(self.owner,"invite",room=self.home).status_code,403)
        self.manage(self.owner,"create",title="Empty team")
        self.assertEqual(len(self.rooms(self.owner)),2)
        self.owner.post("/logout",data={"csrf":self.csrf(self.owner)})
        self.assertEqual(self.owner.get("/").status_code,302)
        self.owner.get("/login")
        response=self.owner.post("/login",data=dict(name="owner",password="pass-for-tests",csrf=self.csrf(self.owner)))
        self.assertEqual(response.status_code,302)
        self.assertEqual(self.rooms(self.owner)[0],self.home)
