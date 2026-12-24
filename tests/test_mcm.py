import io
import json
import os
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest.mock import patch

from tribody.server import TriBodyApp, ThreadingHTTPServer, make_handler


class StudioTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        env = patch.dict(os.environ, MCM_PROBLEMS_FILE="", DEEPSEEK_API_KEY="unit-test-only",
                         OPENAI_API_KEY="mock-openai", GEMINI_API_KEY="mock-google",
                         ANTHROPIC_API_KEY="mock-anthropic")
        env.start()
        transport = patch("tribody.providers.urllib.request.urlopen", side_effect=self.reply)
        self.requests = []
        self.transport = transport.start()
        self.addCleanup(transport.stop)
        self.addCleanup(env.stop)
        self.app = TriBodyApp(Path(temp.name))
        self.addCleanup(self.app.close)
        server = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(self.app))
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.base = f"http://127.0.0.1:{server.server_port}/api/mcm/"
        self.open = urllib.request.build_opener(urllib.request.ProxyHandler({})).open

    def reply(self, req, **kwargs):
        self.requests.append(req)
        if "deepseek.com/" in req.full_url:
            data = {"choices":[{"message":{"content":json.dumps(dict(ids=["2023E"],brief="research"))}}]}
        elif "anthropic.com/" in req.full_url:
            data = {"content":[dict(type="text",text=json.dumps(dict(model="Claude plan")))]}
        elif "openai.com/" in req.full_url:
            result = dict(python="def main(): return 42") if "Implement" in json.loads(req.data)["instructions"] else dict(score=91,review_items=[])
            data = dict(output=[dict(type="message",content=[dict(type="output_text",text=json.dumps(result))])])
        else:
            data = dict(candidates=[dict(content=dict(parts=[dict(text=json.dumps(dict(suggestion="Draft")))]))])
        return io.BytesIO(json.dumps(data).encode())

    def call(self, route, expected=200, **fields):
        req = urllib.request.Request(self.base + route, method="PUT" if route == "paper" else None,
                                     headers={"Content-Type": "application/json"},
                                     data=json.dumps(fields).encode() if fields or route == "reset" else None)
        try:
            response = self.open(req, timeout=5)
        except urllib.error.HTTPError as exc:
            response = exc
        with response:
            data = json.load(response)
            self.assertEqual(response.status, expected, data)
            self.assertEqual(data["ok"], expected == 200)
            return data

    def lock(self):
        self.call("problem/select", problem_id="C")
        self.call("method/select", problem_id="C", method_index=1)
        decision = self.call("state")["decision"]
        args = dict(problem_id="C", decision_id=decision["decision_id"], chosen=decision["options"][1])
        self.call("decision/resolve", **args)
        self.call("decision/resolve", 409, **args)
        tasks = self.call("state")["tasks"]
        self.assertEqual(sorted(t["owner"] for t in tasks), ["coder", "executor"])
        return tasks

    def finish(self, task):
        for status in ("in_progress", "review"):
            self.call("task/advance", problem_id="C", task_id=task["task_id"], status=status)

    def build(self):
        for t in self.lock():
            self.finish(t)
        return self.call("state")["paper"]

    def test_topics_dispatch_and_legacy_store(self):
        self.assertIsNone(self.call("state")["selected_problem_id"])
        self.call("paper", 409, problem_id="C")
        self.call("problem/select", 400, problem_id="Z")
        self.call("problem/select", problem_id="C")
        self.call("method/select", 400, problem_id="C", method_index=True)
        self.call("review", 409, problem_id="C")
        store = self.app.store
        legacy = store.create_task("unrelated")
        other = store.create_decision("other", ["one", "two"])
        config = store.get_config()
        a,b = self.lock()
        self.call("task/advance",404,problem_id="C",task_id=legacy["task_id"],status="in_progress")
        self.finish(a)
        self.assertIsNone(self.call("state")["deliverable"])
        self.call("paper", 409, problem_id="C")
        self.finish(b)
        state = self.call("state")
        self.assertEqual(state["deliverable"]["method_index"], 1)
        self.assertIn("advisor", [t["owner"] for t in state["tasks"]])
        self.call("method/select", problem_id="C", method_index=0)
        state = self.call("state")
        self.assertIsNone(state["deliverable"])
        self.assertEqual(state["tasks"], [])
        self.assertEqual(state["decision"]["status"], "pending")
        self.call("reset")
        self.assertIsNone(self.call("state")["selected_problem_id"])
        self.assertEqual(store.get_tasks(), [legacy])
        self.assertEqual(store.get_decisions(), [other])
        self.assertEqual(store.get_config(), config)

    def test_failure_retry(self):
        a,b = self.lock()
        self.finish(a)
        self.call("task/advance", problem_id="C", task_id=b["task_id"], status="in_progress")
        with patch("tribody.mcm.experiment", side_effect=ValueError):
            self.call("task/advance",500,problem_id="C",task_id=b["task_id"],status="review")
        state = self.call("state")
        self.assertEqual(state["generation"],"failed")
        self.assertIsNone(state["deliverable"])
        self.call("retry",problem_id="C",decision_id=state["decision"]["decision_id"])
        self.assertEqual(self.call("state")["generation"],"ready")

    def test_scenarios(self):
        from tribody.experiments import experiment
        rows = self.call("state")["problems"]
        self.assertEqual("".join(r["id"] for r in rows), "ABCDEF")
        for row in rows:
            for idx in range(3):
                d = experiment(row, idx)
                self.assertEqual(d["method"], row["methods"][idx]["name"])
                with patch("builtins.print") as output:
                    exec(chr(10).join(d["code"]["lines"]), {})
                self.assertEqual([c.args[1] for c in output.call_args_list],d["chart"]["values"])

    def test_version_and_review(self):
        paper = self.build()
        body = dict(problem_id="C", base_updated_at=paper["updated_at"], resolved_review_ids=[], page_size="a4",
                    font_size=17, html=paper["html"].replace("<br>", 'Text<img onerror="x"><script>x</script>', 1))
        version = self.call("paper", **body)["updated_at"]
        self.call("paper", 409, **body)
        self.call("review", 409, problem_id="C")
        clean = self.call("state")["paper"]["html"]
        self.assertNotIn("onerror", clean)
        self.assertNotIn("<script", clean)
        with patch("tribody.mcm.ask", return_value=dict(score=80, review_items=[
                dict(section="summary", severity="major", title="title", detail="detail", fix_text="edit")])):
            review = self.call("review", problem_id="C", base_updated_at=version)
        item = review["review_items"][0]
        body.update(resolved_review_ids=[item["id"]], base_updated_at=review["updated_at"],
                    html=clean.replace("Text", 'Text<p data-review-fix="%s">edit</p>' % item["id"]))
        self.call("paper", **body)
        self.assertEqual(self.call("state")["paper"]["resolved_review_ids"], body["resolved_review_ids"])
        self.call("method/select", problem_id="C", method_index=2)
        self.assertFalse(self.call("state")["paper"]["review_items"])

    def test_assist_transport(self):
        args = dict(problem_id="C", section_id="intro", text="sample", base_updated_at=self.build()["updated_at"])
        with patch("tribody.providers.urllib.request.urlopen") as send:
            for action in ("polish", "expand", "condense", "continue"):
                message = dict(content=dict(parts=[dict(text=json.dumps({"suggestion": action}))]))
                send.return_value = io.BytesIO(json.dumps({"candidates": [message]}).encode())
                result = self.call("assist", action=action, **args)
                self.assertEqual(result, dict(ok=True, mode="llm", suggestion=action))
                req = send.call_args.args[0]
                self.assertIn("generativelanguage.googleapis.com/", req.full_url)
                self.assertNotIn(b"unit-test-only", req.data)
                payload = json.loads(json.loads(req.data)["contents"][0]["parts"][0]["text"])
                self.assertEqual([x["id"] for x in payload["historical_notes"]], ["2018D","2025D","2023E"])
                self.assertEqual(payload["historical_notes"][2]["abstract_notes"][0]["team"],"2314354")
                self.assertNotIn("papers",payload["historical_notes"][0])
            send.return_value = io.BytesIO(b"{}")
            self.call("assist", 502, action="condense", **args)

    def test_five_roles(self):
        paper = self.build()
        s = self.call("state")
        self.assertEqual(s["artifacts"]["executor"], "Claude plan")
        self.assertIn("def main", s["artifacts"]["coder"])
        self.assertEqual(len(self.requests), 3)
        a,b,c = self.requests
        self.assertEqual(a.full_url, "https://api.deepseek.com/chat/completions")
        self.assertEqual(b.full_url, "https://api.anthropic.com/v1/messages")
        self.assertIn(b"research", b.data)
        self.assertIn(b"Claude plan", c.data)
        self.call("assist", problem_id="C", action="continue", text="", section_id="summary",
                  base_updated_at=paper["updated_at"])
        ver = self.call("paper", problem_id="C", base_updated_at=paper["updated_at"], resolved_review_ids=[],
                        page_size="a4",font_size=17,html=paper["html"].replace("<br>", "Draft", 1))
        self.call("review",problem_id="C",base_updated_at=ver["updated_at"])
        d,e = self.requests[3:]
        self.assertIn("googleapis.com/",d.full_url)
        self.assertIn(b"Draft", e.data)
        for req,role in ((c,"coder"),(e,"advisor")):
            self.assertEqual(req.full_url,"https://api.openai.com/v1/responses")
            self.assertEqual(json.loads(req.data)["model"],s["models"][role])
        for key in ("unit-test-only","mock-google","mock-anthropic","mock-openai"):
            self.assertNotIn(key,json.dumps(s))
            for req in self.requests:
                self.assertNotIn(key.encode(),req.data)

    def test_failed_provider_keeps_task(self):
        task = self.lock()[0]
        self.transport.side_effect = TimeoutError()
        self.call("task/advance",502, problem_id="C",task_id=task["task_id"],status="in_progress")
        self.assertTrue(all(t["status"]=="in_progress" for t in self.call("state")["tasks"]))

    def test_knowledge(self):
        with patch.dict(os.environ, DEEPSEEK_API_KEY=""):
            data = self.call("knowledge")
        topics = {t["id"]: t for t in data["topics"]}
        self.assertEqual(set(topics), {str(y)+l for y in range(2018, 2027) for l in "ABCDEF"})
        self.assertTrue(all(len(set(ids)) == 3 and set(ids) <= topics.keys()
                            for ids in data["related"].values()))
        teams = [p for t in topics.values() for p in t["papers"]]
        self.assertEqual(len(set(p["url"] for p in teams)), 220)
        self.assertEqual(sum(p["verified"] for p in teams), 96)
        self.assertTrue(all(p["url"].startswith("https://github.com/dick20/MCM-ICM/blob/") for p in teams))
        self.assertEqual(sum(len(t["files"]) for t in topics.values()), 18)
        self.assertEqual(sum("problem" in t for t in topics.values()), 42)
        self.assertTrue(any(p.get("summary") and p["verified"] for p in topics["2024A"]["papers"]))
        self.call("reset")
        self.assertEqual(self.call("knowledge"), data)

    def test_demo_and_origin(self):
        with patch.dict(os.environ, DEEPSEEK_API_KEY=""):
            self.assertTrue(self.call("state")["is_demo"])
            self.call("reset",403)
        self.app.demo_mode = True
        self.assertTrue(self.call("state")["is_demo"])
        self.call("problem/select", 403, problem_id="C")
        with self.assertRaises(urllib.error.HTTPError) as denied:
            self.open(urllib.request.Request(self.base + "state", headers={"Origin": "https://example.org"}))
        self.assertEqual(denied.exception.code, 403)

        denied.exception.close()
