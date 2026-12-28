import json
import os
import re
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from tribody import simulation, topics
from tribody.mcm import Studio
from tribody.providers import Failure
from tribody.store import TriBodyStore

try:
    from tribody.team import create_app
except ModuleNotFoundError as exc:
    if exc.name != "flask":
        raise
    create_app = None


def llm_topic_case():
    one = dict(
        title="极端天气下的绿色港口调度", sub="由两道历史题启发的原创赛题",
        paperShort="Green Port Scheduling", paperTitle="Green Port Scheduling under Extreme Weather",
        enName="green port scheduling", enTension="weather shocks and emission limits interact",
        type="优化型", typeEn="OPTIMIZATION", tension="极端天气与减排目标的冲突",
        assumptionBrief="只考虑一个港区", solveBrief="两阶段优化", robustBrief="扰动气象情景",
        risks=["气象数据偏差", "作业效率假设"], background="设计一道港口调度题。",
        tasks=["建立指标", "两阶段优化", "稳健性检验"], dataNeeds="泊位与气象数据",
        case="B",
        methods=[dict(name=f"方法{i}", desc="说明", formula="min <i>E</i>[c<sup>2</sup>]", formulaNote="注释",
                      tags=["优化", "情景"], bars=[80, 80, 80]) for i in range(3)],
    )
    return {"topics": [one, json.loads(json.dumps(one)) | {"title": "洪涝下的应急物资储备"}]}


class TopicGenerationTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.store = TriBodyStore(Path(tmp.name))

    def test_simulation_generation_flows_into_workflow(self):
        studio = Studio(self.store, simulation=simulation)
        result = studio.handle("POST", "topics/generate", {"topic_ids": ["2024C", "2023C"]}, False)
        self.assertTrue(result["ok"])
        self.assertEqual(result["mode"], "simulation")
        self.assertEqual(len(result["topics"]), 2)
        ids = [t["id"] for t in result["topics"]]
        self.assertEqual(ids, ["N1", "N2"])
        for row in result["topics"]:
            self.assertEqual(row["source_ids"], ["2024C", "2023C"])
            self.assertEqual(len(row["methods"]), 3)
            self.assertIn(row["case"], "ABCDEF")
        state = studio.handle("GET", "state", {}, False)
        self.assertEqual(len(state["problems"]), 8)
        studio.handle("POST", "problem/select", {"problem_id": "N1"}, False)
        state = studio.handle("GET", "state", {}, False)
        self.assertEqual(state["selected_problem_id"], "N1")
        dec = state["decision"]
        studio.handle("POST", "decision/resolve",
                      {"problem_id": "N1", "decision_id": dec["decision_id"], "chosen": dec["options"][0]}, False)
        state = studio.handle("GET", "state", {}, False)
        for task in state["tasks"]:
            for status in ("in_progress", "review"):
                studio.handle("POST", "task/advance",
                              {"problem_id": "N1", "task_id": task["task_id"], "status": status}, False)
        state = studio.handle("GET", "state", {}, False)
        self.assertIsNotNone(state["deliverable"])
        self.assertTrue(state["deliverable"]["chart"]["values"])
        self.assertIn("Summary", state["paper"]["html"])
        reviewed = studio.handle("POST", "review",
                                 {"problem_id": "N1", "base_updated_at": state["paper"]["updated_at"]}, False)
        self.assertTrue(reviewed["ok"])
        self.assertIn("score", reviewed)

    def test_recommendations_depend_on_selection(self):
        kb = {t["id"]: t for t in json.loads(
            (Path(__file__).resolve().parents[1] / "tribody" / "knowledge.json").read_text(encoding="utf-8"))}
        pred = topics.local([kb["2024C"], kb["2023C"]])
        eco = topics.local([kb["2023A"], kb["2023B"], kb["2023E"]])
        self.assertNotEqual([p["title"] for p in pred], [p["title"] for p in eco])
        self.assertIn("预测", pred[0]["title"])
        self.assertIn("生态", eco[0]["title"])
        for row in pred:
            self.assertEqual(row["source_ids"], ["2024C", "2023C"])
            self.assertIn("2024C", row["sub"])
            self.assertIn("2023C", row["sub"])
        pred_methods = " ".join(m["name"] for m in pred[0]["methods"])
        eco_methods = " ".join(m["name"] for m in eco[0]["methods"])
        self.assertIn("时间序列", pred_methods)
        self.assertIn("特征工程", pred_methods)
        self.assertIn("生态", eco_methods)
        self.assertNotEqual(pred_methods, eco_methods)
        self.assertIn("网球比赛势头", pred[0]["background"])
        self.assertIn("Wordle", pred[0]["background"])
        self.assertEqual(pred[1]["case"], "A")
        self.assertEqual(eco[1]["case"], "E")

    def test_single_topic_derivatives_are_distinct_and_labelled(self):
        kb = json.loads((Path(__file__).resolve().parents[1] / "tribody" / "knowledge.json").read_text(encoding="utf-8"))
        one = kb[0]
        rows = topics.local([one])
        self.assertEqual(len(rows), 2)
        self.assertNotEqual(rows[0]["title"], rows[1]["title"])
        self.assertNotIn(" × ", rows[1]["title"])
        self.assertNotIn(one["title"], rows[0]["title"] + rows[1]["title"])
        self.assertNotIn("原创赛题", rows[0]["sub"] + rows[1]["sub"])
        self.assertIn("衍生练习", rows[0]["sub"])
        self.assertIn(one["title"], rows[0]["background"])

    def test_hint_steers_recommendation(self):
        studio = Studio(self.store, simulation=simulation)
        base = studio.handle("POST", "topics/generate", {"topic_ids": ["2024C", "2023C"]}, False)
        hint = "我更想要优化调度和路径规划方向，方法简单可复算"
        hinted = studio.handle("POST", "topics/generate",
                               {"topic_ids": ["2024C", "2023C"], "hint": hint}, False)
        self.assertEqual([t["id"] for t in hinted["topics"]], ["N3", "N4"])
        first = hinted["topics"][0]
        self.assertEqual(first["user_hint"], hint)
        self.assertIn("优化", first["title"])
        self.assertIn("思路", first["background"])
        method_names = " ".join(m["name"] for m in first["methods"])
        self.assertTrue(any(word in method_names for word in ("优化", "调度", "网络流", "启发式")))
        self.assertNotEqual(first["title"], base["topics"][0]["title"])
        with self.assertRaises(Failure) as ctx:
            studio.handle("POST", "topics/generate",
                          {"topic_ids": ["2024C"], "hint": "x" * 301}, False)
        self.assertEqual(ctx.exception.status, 400)

    def test_edit_and_remove_generated_topic(self):
        studio = Studio(self.store, simulation=simulation)
        result = studio.handle("POST", "topics/generate", {"topic_ids": ["2024C"]}, False)
        pid = result["topics"][0]["id"]
        fields = {
            "title": "我的新标题", "sub": "我的新简介", "background": "我的新背景",
            "tasks": ["任务一", "任务二"], "risks": ["风险一"],
            "methods": [{"name": "方法甲", "desc": "说明甲", "formulaNote": "注释甲"},
                        {"name": "方法乙", "desc": "说明乙"},
                        {"name": "方法丙", "desc": "说明丙"}],
        }
        res = studio.handle("POST", "topics/update", {"problem_id": pid, "fields": fields}, False)
        self.assertTrue(res["ok"])
        topic = res["topic"]
        self.assertEqual(topic["title"], "我的新标题")
        self.assertEqual(topic["tasks"], ["任务一", "任务二"])
        self.assertEqual([m["name"] for m in topic["methods"]], ["方法甲", "方法乙", "方法丙"])
        self.assertEqual(topic["methods"][0]["formula"], result["topics"][0]["methods"][0]["formula"])
        self.assertEqual(topic["methods"][1]["formulaNote"], result["topics"][0]["methods"][1]["formulaNote"])
        state = studio.handle("GET", "state", {}, False)
        saved = next(p for p in state["problems"] if p["id"] == pid)
        self.assertEqual(saved["title"], "我的新标题")
        for bad in ({"problem_id": pid, "fields": {"title": ""}},
                    {"problem_id": pid, "fields": {"tasks": []}},
                    {"problem_id": pid, "fields": {"methods": fields["methods"][:2]}},
                    {"problem_id": pid, "fields": {}}):
            with self.assertRaises(Failure) as ctx:
                studio.handle("POST", "topics/update", bad, False)
            self.assertEqual(ctx.exception.status, 400)
        with self.assertRaises(Failure) as ctx:
            studio.handle("POST", "topics/update", {"problem_id": "N99", "fields": {"title": "x"}}, False)
        self.assertEqual(ctx.exception.status, 404)
        studio.handle("POST", "problem/select", {"problem_id": pid}, False)
        with self.assertRaises(Failure) as ctx:
            studio.handle("POST", "topics/update", {"problem_id": pid, "fields": {"methods": fields["methods"]}}, False)
        self.assertEqual(ctx.exception.status, 409)
        studio.handle("POST", "topics/update", {"problem_id": pid, "fields": {"title": "采用后改名"}}, False)
        with self.assertRaises(Failure) as ctx:
            studio.handle("POST", "topics/remove", {"problem_id": pid}, False)
        self.assertEqual(ctx.exception.status, 409)
        studio.handle("POST", "problem/select", {"problem_id": "A"}, False)
        self.assertTrue(studio.handle("POST", "topics/remove", {"problem_id": pid}, False)["ok"])
        state = studio.handle("GET", "state", {}, False)
        self.assertNotIn(pid, [p["id"] for p in state["problems"]])

    def test_edit_artifacts(self):
        studio = Studio(self.store, simulation=simulation)
        studio.handle("POST", "problem/select", {"problem_id": "A"}, False)
        state = studio.handle("GET", "state", {}, False)
        with self.assertRaises(Failure) as ctx:
            studio.handle("POST", "artifacts/update",
                          {"problem_id": "A", "role": "coder", "text": "x"}, False)
        self.assertEqual(ctx.exception.status, 409)
        dec = state["decision"]
        studio.handle("POST", "decision/resolve",
                      {"problem_id": "A", "decision_id": dec["decision_id"], "chosen": dec["options"][0]}, False)
        state = studio.handle("GET", "state", {}, False)
        for task in state["tasks"]:
            for status in ("in_progress", "review"):
                studio.handle("POST", "task/advance",
                              {"problem_id": "A", "task_id": task["task_id"], "status": status}, False)
        state = studio.handle("GET", "state", {}, False)
        self.assertIn("hub", state["artifacts"])
        studio.handle("POST", "artifacts/update",
                      {"problem_id": "A", "role": "coder", "text": "print('edited by me')\n"}, False)
        studio.handle("POST", "artifacts/update",
                      {"problem_id": "A", "role": "hub", "text": "我改过的资料简报"}, False)
        state = studio.handle("GET", "state", {}, False)
        self.assertEqual(state["artifacts"]["coder"], "print('edited by me')")
        self.assertEqual(state["deliverable"]["artifacts"]["coder"], "print('edited by me')")
        self.assertEqual(state["artifacts"]["hub"]["brief"], "我改过的资料简报")
        self.assertEqual(state["deliverable"]["artifacts"]["hub"]["brief"], "我改过的资料简报")
        for bad in ({"problem_id": "A", "role": "coder", "text": "   "},
                    {"problem_id": "A", "role": "nope", "text": "x"}):
            with self.assertRaises(Failure) as ctx:
                studio.handle("POST", "artifacts/update", bad, False)
            self.assertEqual(ctx.exception.status, 400)

    def test_generation_validates_selection(self):
        studio = Studio(self.store, simulation=simulation)
        for body in ({}, {"topic_ids": []}, {"topic_ids": "2024C"}, {"topic_ids": ["2099Z"]},
                     {"topic_ids": ["2024C", "2024C"]}):
            with self.assertRaises(Failure) as ctx:
                studio.handle("POST", "topics/generate", body, False)
            self.assertEqual(ctx.exception.status, 400)

    def test_reset_clears_generated_topics(self):
        studio = Studio(self.store, simulation=simulation)
        studio.handle("POST", "topics/generate", {"topic_ids": ["2024C"]}, False)
        studio.handle("POST", "reset", {}, False)
        state = studio.handle("GET", "state", {}, False)
        self.assertEqual(len(state["problems"]), 6)

    def test_live_generation_uses_model_and_validates(self):
        env = {"DEEPSEEK_API_KEY": "x", "ANTHROPIC_API_KEY": "x", "OPENAI_API_KEY": "x", "GEMINI_API_KEY": "x"}
        studio = Studio(self.store)
        with mock.patch.dict(os.environ, env, clear=False), \
                mock.patch("tribody.mcm.ask", return_value=llm_topic_case()) as ask:
            result = studio.handle("POST", "topics/generate", {"topic_ids": ["2024C", "2023B"]}, False)
            self.assertEqual(result["mode"], "llm")
            self.assertEqual([t["id"] for t in result["topics"]], ["N1", "N2"])
            self.assertTrue(result["topics"][0]["methods"][0]["formula"])
            call = ask.call_args
            self.assertEqual(call.args[0], "hub")
            self.assertEqual([x["id"] for x in call.args[2]["selected_history"]], ["2024C", "2023B"])
        with mock.patch.dict(os.environ, env, clear=False), \
                mock.patch("tribody.mcm.ask", return_value={"topics": [{"title": "bad"}]}):
            with self.assertRaises(Failure) as ctx:
                studio.handle("POST", "topics/generate", {"topic_ids": ["2024C"]}, False)
            self.assertEqual(ctx.exception.status, 502)
        with mock.patch.dict(os.environ, env, clear=False), \
                mock.patch("tribody.mcm.ask", return_value=llm_topic_case()):
            state = studio.handle("GET", "state", {}, False)
            self.assertEqual(len(state["problems"]), 8)

    def test_formula_markup_is_sanitized(self):
        value = topics.safe_formula("a<sub>1</sub><script>alert(1)</script><sup>2</sup>")
        self.assertNotIn("<script>", value)
        self.assertIn("<sub>1</sub>", value)
        self.assertIn("<sup>2</sup>", value)

    def test_local_library_ships_pdfs_and_statements(self):
        kb = json.loads((Path(__file__).resolve().parents[1] / "tribody" / "knowledge.json").read_text(encoding="utf-8"))
        with_pdf = [t for t in kb if t.get("pdf")]
        self.assertGreaterEqual(len(with_pdf), 36)
        self.assertTrue(any(t.get("statement") for t in kb))
        lib = Path(__file__).resolve().parents[1] / "library"
        missing = [t["pdf"] for t in with_pdf if not (lib / t["pdf"]).is_file()]
        if missing:
            self.skipTest("题库 PDF 不随代码仓库分发，按需单独拷贝 library/：" + ", ".join(missing[:3]))
        for t in with_pdf:
            self.assertTrue((lib / t["pdf"]).is_file(), t["pdf"])


@unittest.skipUnless(create_app, "install deploy/requirements.txt")
class TeamRoleTests(unittest.TestCase):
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
        resp = c.post("/login", data=dict(csrf=self.csrf(c), action="register", name=name,
                                          password="pass-for-tests", code=code))
        self.assertEqual(resp.status_code, 302)
        c.get("/")

    def rooms(self, c):
        return re.findall(r'href="/w/([a-f0-9]+)/"', c.get("/").text)

    def manage(self, c, action, **args):
        return c.post("/manage", data=dict(csrf=self.csrf(c), action=action, **args))

    def api(self, c, rid, route="state", body=None, status=200):
        resp = c.open(f"/w/{rid}/api/mcm/{route}", json=body,
                      method="GET" if body is None else "PUT" if route == "paper" else "POST",
                      headers={"X-MCM-CSRF": self.csrf(c)})
        self.assertEqual(resp.status_code, status, resp.text[:300])
        return resp.get_json()

    def make_team(self):
        self.manage(self.owner, "create", title="Team")
        team = self.rooms(self.owner)[1]
        code = re.search("<code>(.+?)</code>", self.manage(self.owner, "invite", room=team).text)[1]
        self.register(self.peer, "peer", code)
        return team

    def prepare_problem(self, team):
        self.api(self.owner, team, "problem/select", {"problem_id": "A"})
        state = self.api(self.owner, team)
        self.api(self.owner, team, "decision/resolve",
                 {"problem_id": "A", "decision_id": state["decision"]["decision_id"],
                  "chosen": state["decision"]["options"][0]})
        return self.api(self.owner, team)

    def test_roles_restrict_task_advance_and_share_results(self):
        team = self.make_team()
        state = self.prepare_problem(team)
        tasks = {t["owner"]: t for t in state["tasks"]}
        self.assertEqual(set(tasks), {"executor", "coder"})
        self.assertIn("team", state)
        self.assertEqual(len(state["team"]["members"]), 2)
        # personal workspace cannot use team roles
        self.api(self.owner, self.home, "team/roles", {"uid": 1, "roles": ["executor"]}, 403)
        # peer cannot assign roles to the owner, but can claim a role for themselves
        self.api(self.peer, team, "team/roles", {"uid": 1, "roles": ["coder"]}, 403)
        self.api(self.peer, team, "team/roles", {"uid": 2, "roles": ["executor"]})
        state = self.api(self.owner, team)
        exec_task = next(t for t in state["tasks"] if t["owner"] == "executor")
        self.assertEqual(exec_task["assignees"], ["peer"])
        self.assertFalse(exec_task["can_advance"])
        peer_state = self.api(self.peer, team)
        peer_exec = next(t for t in peer_state["tasks"] if t["owner"] == "executor")
        self.assertTrue(peer_exec["can_advance"])
        self.assertEqual(peer_state["team"]["me"]["roles"], ["executor"])
        # owner is blocked from advancing the executor task, peer can
        self.api(self.owner, team, "task/advance",
                 {"problem_id": "A", "task_id": exec_task["task_id"], "status": "in_progress"}, 403)
        self.api(self.peer, team, "task/advance",
                 {"problem_id": "A", "task_id": exec_task["task_id"], "status": "in_progress"})
        self.api(self.peer, team, "task/advance",
                 {"problem_id": "A", "task_id": exec_task["task_id"], "status": "review"})
        # unassigned coder task can be advanced by anyone; once peer claims coder, owner is blocked
        coder_task = next(t for t in self.api(self.owner, team)["tasks"] if t["owner"] == "coder")
        self.api(self.peer, team, "team/roles", {"uid": 2, "roles": ["executor", "coder"]})
        self.api(self.owner, team, "task/advance",
                 {"problem_id": "A", "task_id": coder_task["task_id"], "status": "in_progress"}, 403)
        self.api(self.peer, team, "task/advance",
                 {"problem_id": "A", "task_id": coder_task["task_id"], "status": "in_progress"})
        self.api(self.peer, team, "task/advance",
                 {"problem_id": "A", "task_id": coder_task["task_id"], "status": "review"})
        # completed results (artifacts, deliverable, paper) are shared with both members
        for client in (self.owner, self.peer):
            data = self.api(client, team)
            self.assertIsNotNone(data["deliverable"])
            self.assertIn("executor", data["artifacts"])
            self.assertIn("coder", data["artifacts"])
            self.assertIn("Summary", data["paper"]["html"])
            self.assertEqual(data["deliverable"]["problem_id"], "A")
        # role members can edit their own artifact; others are blocked
        self.api(self.owner, team, "artifacts/update",
                 {"problem_id": "A", "role": "coder", "text": "print('x')"}, 403)
        self.api(self.peer, team, "artifacts/update",
                 {"problem_id": "A", "role": "coder", "text": "print('edited')"})
        self.assertEqual(self.api(self.owner, team)["artifacts"]["coder"], "print('edited')")
        # once the peer claims advisor, only that member can submit the review
        self.api(self.peer, team, "team/roles", {"uid": 2, "roles": ["executor", "coder", "advisor"]})
        self.api(self.owner, team, "review", {"problem_id": "A", "base_updated_at": data["paper"]["updated_at"]}, 403)
        reviewed = self.api(self.peer, team, "review",
                            {"problem_id": "A", "base_updated_at": data["paper"]["updated_at"]})
        self.assertTrue(reviewed["ok"])
        # portal lists role labels
        portal = self.owner.get("/").text
        self.assertIn("建模师", portal)

    def test_roles_reject_bad_input(self):
        team = self.make_team()
        self.api(self.owner, team, "team/roles", {"uid": 2, "roles": ["hacker"]}, 400)
        self.api(self.owner, team, "team/roles", {"uid": 999, "roles": ["coder"]}, 400)
        self.api(self.owner, team, "team/roles", {"uid": "2", "roles": ["coder"]}, 400)
        self.api(self.owner, team, "team/roles", {"uid": 2, "roles": "coder"}, 400)

    def test_library_pdfs_available_without_github(self):
        if not (Path(__file__).resolve().parents[1] / "library" / "2024C.pdf").is_file():
            self.skipTest("题库 PDF 不随代码仓库分发，按需单独拷贝 library/")
        anon = self.app.test_client()
        resp = anon.get("/library/2024C.pdf")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.mimetype, "application/pdf")
        self.assertEqual(anon.get("/library/nope.pdf").status_code, 404)
        self.assertEqual(anon.get("/library/..%2Ftribody%2Fteam.py").status_code, 404)
        self.owner.get("/try/")
        kb = self.owner.get("/w/%s/api/mcm/knowledge" % self.home,
                            headers={"X-MCM-CSRF": self.csrf(self.owner)}).get_json()
        topic = next(t for t in kb["topics"] if t["id"] == "2024C")
        self.assertTrue(topic["statement"])
        self.assertEqual(topic["pdf"], "2024C.pdf")
        pdf = anon.get("/library/2024C.pdf", buffered=True)
        self.assertGreater(len(pdf.data), 50000)
        self.assertTrue(pdf.data.startswith(b"%PDF"))


if __name__ == "__main__":
    unittest.main()
