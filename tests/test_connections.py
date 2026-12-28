import unittest
import json
import io
import os
import tempfile
from pathlib import Path
from unittest.mock import patch
from tribody.connections import Connections, Failure, lookup, AGENT_ROLES


class ConnectionTests(unittest.TestCase):
    def setUp(self):
        self.links = Connections()

    def send(self, action, model="demo", key="sample-key", base="", role="hub",
             provider="deepseek", **extra):
        body = dict(action=action, model=model, key=key, base=base,
                    provider=provider, version=self.links.version)
        if role is not None:
            body["role"] = role
        body.update(extra)
        return self.links.handle("POST", body)

    @patch("tribody.connections.ask", return_value={"suggestion": "ok"})
    def test_four_roles_use_their_own_connection(self, ask):
        self.send("test", role="hub", provider="deepseek", model="ds")
        status = self.send("apply", role="hub", provider="deepseek", model="ds")
        self.assertEqual(status["roles"]["hub"]["provider"], "deepseek")
        self.assertEqual(status["roles"]["hub"]["model"], "ds")
        self.send("test", role="executor", provider="kimi", model="kimi-k", key="kimi-key")
        status = self.send("apply", role="executor", provider="kimi", model="kimi-k", key="kimi-key")
        self.assertEqual(status["roles"]["executor"]["provider"], "kimi")
        self.assertFalse(status["roles"]["coder"]["configured"])
        self.assertNotIn("kimi-key", json.dumps(status))
        self.assertNotIn("sample-key", json.dumps(status))
        self.links.coach("hub", "p", "c", {}, status["version"])
        self.assertEqual(ask.call_args.args[0], "deepseek")
        self.assertEqual(ask.call_args.kwargs["connection"], ("ds", "sample-key", ""))
        self.links.coach("executor", "p", "c", {}, status["version"])
        self.assertEqual(ask.call_args.args[0], "kimi")
        self.assertEqual(ask.call_args.kwargs["connection"], ("kimi-k", "kimi-key", ""))
        usage = self.links.status()["usage"]
        self.assertEqual(usage["hub"]["calls"], 2)
        self.assertEqual(usage["executor"]["calls"], 2)
        with self.assertRaises(Failure):
            self.links.coach("coder", "p", "c", {}, status["version"])
        with self.assertRaises(Failure):
            self.links.coach("hub", "p", "c", {}, "stale-version")
        self.send("test", role="coder", provider="deepseek", model="all-model", key="all-key")
        status = self.send("apply", role="coder", provider="deepseek", model="all-model",
                           key="all-key", all=True)
        self.assertTrue(all(status["roles"][r]["configured"] and
                            status["roles"][r]["model"] == "all-model" for r in AGENT_ROLES))

    @patch("tribody.connections.ask", return_value={"suggestion": "ok"})
    def test_switch_and_clear(self, ask):
        self.send("test")
        self.assertFalse(self.links.status()["roles"]["hub"]["configured"])
        with self.assertRaises(Failure):
            self.send("apply", key="different")
        status = self.send("apply")
        self.assertNotIn("sample-key", json.dumps(status))
        self.links.coach("hub", "prompt", "user", {}, status["version"])
        self.assertEqual(ask.call_args.kwargs["connection"], ("demo", "sample-key", ""))
        self.send("test", "another", "")
        self.send("apply", "another", "")
        with self.assertRaises(Failure):
            self.links.coach("hub", "prompt", "user", {}, status["version"])
        cleared = self.send("clear", role="hub")
        self.assertFalse(cleared["roles"]["hub"]["configured"])
        with self.assertRaises(Failure):
            self.send("test", key="")
        self.send("test", role="executor", provider="kimi", key="kimi-key")
        self.send("apply", role="executor", provider="kimi", key="kimi-key")
        all_clear = self.send("clear", role=None)
        self.assertTrue(all(not v["configured"] for v in all_clear["roles"].values()))

    @patch("tribody.connections.ask")
    def test_failed_test_preserves_working_model(self, ask):
        ask.return_value = {"suggestion": "ok"}
        self.send("test")
        self.send("apply")
        ask.return_value = {}
        with self.assertRaises(Failure):
            self.send("test", "unavailable")
        self.assertEqual(self.links.status()["roles"]["hub"]["model"], "demo")
        with self.assertRaises(Failure):
            self.send("apply", "unavailable")

    @patch("tribody.connections.ask", return_value={"suggestion": "ok"})
    def test_quick_connect_uses_default_and_only_fills_missing_roles(self, ask):
        previous = self.send("connect", model="existing", key="existing-key", provider="kimi")
        fresh = self.send("connect", model="", role="executor", scope="missing")
        self.assertEqual(fresh["connected"], ["executor", "coder", "advisor"])
        self.assertEqual(fresh["roles"]["hub"], previous["roles"]["hub"])
        self.assertEqual(fresh["roles"]["coder"]["model"], fresh["defaults"]["deepseek"])
        self.assertEqual(ask.call_count, 2)
        self.assertNotIn("sample-key", json.dumps(fresh))
        with self.assertRaisesRegex(Failure, "所有角色都已配置"):
            self.send("connect", role="executor", scope="missing")

    @patch("tribody.connections.ask", return_value={"suggestion": "ok"})
    def test_quick_connect_can_reuse_an_existing_key_at_the_same_endpoint(self, ask):
        self.send("connect", model="existing", key="existing-key")
        filled = self.send("connect", model="existing", key="", scope="missing")
        self.assertEqual(ask.call_args.kwargs["connection"], ("existing", "existing-key", ""))
        self.assertTrue(all(v["configured"] for v in filled["roles"].values()))
        with patch("tribody.connections.normalize_base", return_value="https://relay.example/v1"):
            with self.assertRaisesRegex(Failure, "API Key"):
                self.send("connect", model="existing", key="", base="https://relay.example/v1")
        self.assertEqual(ask.call_count, 2)

    @patch("tribody.connections.ask", return_value={"suggestion": "no"})
    def test_quick_connect_does_not_save_on_failure_or_concurrent_change(self, ask):
        version = self.links.version
        with self.assertRaisesRegex(Failure, "返回 JSON"):
            self.send("connect", model="", scope="missing")
        self.assertEqual(self.links.version, version)
        self.assertFalse(self.links.roles)

        def change_during_test(*args, **kwargs):
            self.send("clear", role=None)
            return {"suggestion": "ok"}

        ask.side_effect = change_during_test
        with self.assertRaisesRegex(Failure, "配置已变更"):
            self.send("connect", model="", scope="missing")
        self.assertFalse(self.links.roles)

    @patch("urllib.request.urlopen")
    def test_quota_and_models(self, get):
        get.return_value = io.BytesIO(b'{"balance_infos":[{"currency":"CNY","total_balance":"2.00"}],"is_available":true}')
        self.assertEqual(self.send("balance")["balance"], "2.00 CNY")
        with self.assertRaises(Failure):
            lookup("kimi", "test", True)
        get.return_value = io.BytesIO(b'{"data":[{"id":"beta"}]}')
        self.assertEqual(lookup("kimi", "test", False)["models"], ["beta"])
        self.assertEqual(get.call_args.args[0].get_header("Authorization"), "Bearer test")

    @patch("tribody.connections.ask", return_value={"suggestion": "ok"})
    def test_custom_base_rules(self, ask):
        with self.assertRaisesRegex(Failure, "https"):
            self.send("test", base="http://example.com/v1")
        with self.assertRaisesRegex(Failure, "内网"):
            self.send("test", base="https://127.0.0.1/v1")
        with self.assertRaisesRegex(Failure, "内网"):
            self.send("test", base="https://localhost/v1")
        with patch("tribody.providers.socket.getaddrinfo",
                   return_value=[(2, 1, 6, "", ("93.184.216.34", 443))]):
            self.send("test", base="https://relay.example/v1/")
            status = self.send("apply", base="https://relay.example/v1/")
            self.assertEqual(status["roles"]["hub"]["base"], "https://relay.example/v1")
            self.assertNotIn("sample-key", json.dumps(status))
            accepted = ask.call_args.kwargs["connection"]
            self.assertEqual(accepted[2], "https://relay.example/v1")

    @patch("tribody.providers.urllib.request.urlopen")
    def test_ask_uses_custom_base(self, send):
        from tribody.providers import ask
        send.return_value.__enter__.return_value.read.return_value = (
            b'{"choices":[{"message":{"content":"{\\"suggestion\\":\\"ok\\"}"}}]}')
        with patch("tribody.providers.socket.getaddrinfo",
                   return_value=[(2, 1, 6, "", ("93.184.216.34", 443))]):
            ask("claude", "hi", {}, connection=("claude-demo", "k", "https://relay.example/v1/chat/completions"))
        self.assertEqual(send.call_args.args[0].full_url, "https://relay.example/v1/chat/completions")

    @patch("tribody.providers.urllib.request.urlopen")
    def test_compatible_provider_request(self, send):
        from tribody.providers import ask
        send.return_value.__enter__.return_value.read.return_value = (
            b'{"choices":[{"message":{"content":"{\\"suggestion\\":\\"ok\\"}"}}],'
            b'"usage":{"prompt_tokens":7,"completion_tokens":5}}')
        usage = {}
        result = ask("kimi", "hi", {"a": 1}, usage=usage, connection=("moonshot-v1-8k", "k"))
        self.assertEqual(result, {"suggestion": "ok"})
        self.assertEqual(usage, {"model": "moonshot-v1-8k", "tokens": 12})
        req = send.call_args.args[0]
        self.assertEqual(req.full_url, "https://api.moonshot.cn/v1/chat/completions")
        self.assertEqual(req.get_header("Authorization"), "Bearer k")
        body = json.loads(req.data)
        self.assertNotIn("response_format", body)
        self.assertEqual(body["messages"][0]["role"], "system")

    @patch("urllib.request.urlopen")
    def test_pasted_header_and_auth_failure(self, get):
        from urllib.error import HTTPError
        get.side_effect = HTTPError("https://api.deepseek.com/models", 401, "unauthorized", {}, None)
        with self.assertRaisesRegex(Failure, "认证失败") as caught:
            self.send("models", key='Authorization: Bearer "sample-key"')
        self.assertEqual(get.call_args.args[0].get_header("Authorization"), "Bearer sample-key")
        self.assertNotIn("sample-key", str(caught.exception))
        with self.assertRaises(Failure):
            self.send("balance", key="sk-****")
        self.assertEqual(get.call_count, 1)

    @patch("tribody.connections.ask", return_value={"suggestion": "ok"})
    def test_connections_persist_across_restart(self, ask):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "connections" / "room.json"
            links = Connections(storage=path)
            body = dict(action="connect", role="hub", provider="deepseek", model="ds",
                        key="secret-key", base="", version=links.version, scope="role")
            links.handle("POST", body)
            self.assertTrue(path.exists())
            if os.name != "nt":
                self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            restored = Connections(storage=path)
            status = restored.status()
            self.assertTrue(status["roles"]["hub"]["configured"])
            self.assertEqual(status["roles"]["hub"]["model"], "ds")
            self.assertNotIn("secret-key", json.dumps(status))
            restored.coach("hub", "p", "c", {}, status["version"])
            self.assertEqual(ask.call_args.kwargs["connection"], ("ds", "secret-key", ""))
            restored.handle("POST", dict(action="clear", role=None, version=restored.version))
            self.assertFalse(Connections(storage=path).status()["roles"]["hub"]["configured"])
            self.assertNotIn("secret-key", path.read_text(encoding="utf-8"))
