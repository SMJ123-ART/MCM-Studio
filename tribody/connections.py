"""Per-workspace model connections, one independent provider/model per agent role.
Credentials never enter notebooks or status responses."""
import json
import os
import re
import threading
import uuid
import urllib.request
import urllib.error
from hashlib import sha256
from pathlib import Path
from .providers import PROVIDERS, Failure, ask, normalize_base, provider_error

ENDPOINTS = {key: value["base"].rstrip("/") + "/models" for key, value in PROVIDERS.items()}
AGENT_ROLES = {
    "hub": "选题拆题官",
    "executor": "建模师",
    "coder": "程序员",
    "advisor": "审稿官",
}


def lookup(provider, key, balance, base=""):
    cfg = PROVIDERS[provider]
    if balance and provider != "deepseek":
        raise Failure(400, "此服务请前往官方控制台查看余额")
    custom = normalize_base(base) if base else ""
    if balance:
        url = cfg["balance"]
        headers = {"Authorization": "Bearer " + key}
    elif custom:
        url = custom + "/models"
        headers = {"Authorization": "Bearer " + key}
    elif provider == "claude":
        url = cfg["base"].rstrip("/") + "/models"
        headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
    elif provider == "gemini":
        url = "https://generativelanguage.googleapis.com/v1beta/models"
        headers = {"x-goog-api-key": key}
    else:
        url = cfg["base"].rstrip("/") + "/models"
        headers = {"Authorization": "Bearer " + key}
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=18) as response:
            data = json.load(response)
        if balance:
            lines = [str(x["total_balance"]) + " " + x["currency"] for x in data["balance_infos"]]
            if not lines:
                raise ValueError
            return dict(ok=True, balance=" · ".join(lines), available=data["is_available"])
        raw = data.get("data") or data.get("models") or []
        ids = []
        for item in raw:
            if not isinstance(item, dict):
                continue
            model_id = item.get("id") or item.get("name") or ""
            if isinstance(model_id, str) and model_id.startswith("models/"):
                model_id = model_id[7:]
            ids.append(model_id)
        return dict(ok=True, models=sorted({x for x in ids
                                            if isinstance(x, str) and re.fullmatch(r"[a-zA-Z0-9._-]{1,100}", x)}))
    except urllib.error.HTTPError as e:
        e.close()
        if not balance and e.code in (404, 405):
            raise Failure(400, "该服务商暂不支持自动获取模型列表，请手动填写模型 ID") from None
        raise Failure(400, provider_error(provider, e.code)) from None
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        raise Failure(400, "服务商查询失败，请检查网络或稍后重试") from None


class Connections:
    def __init__(self, online=False, storage=None):
        self.lock = threading.RLock()
        self.roles = {}
        self.verified = None
        self.stats = {r: dict(calls=0, tokens=0, unknown=0) for r in AGENT_ROLES}
        self.version = uuid.uuid4().hex
        self.storage = Path(storage) if storage else None
        parsed = False
        if self.storage:
            try:
                data = json.loads(self.storage.read_text(encoding="utf-8"))
                roles = data.get("roles") if isinstance(data, dict) else None
                if isinstance(roles, dict):
                    clean = {}
                    for role, conf in roles.items():
                        if role not in AGENT_ROLES or not isinstance(conf, dict):
                            continue
                        provider, model, key = conf.get("provider"), conf.get("model"), conf.get("key")
                        base = conf.get("base", "")
                        if (provider not in PROVIDERS or not isinstance(model, str) or not model
                                or not isinstance(key, str) or not key or not isinstance(base, str)):
                            continue
                        clean[role] = dict(provider=provider, model=model, key=key, base=base)
                    self.roles = clean
                    parsed = True
            except (OSError, ValueError, TypeError):
                pass
        if online and not parsed:
            for provider, cfg in PROVIDERS.items():
                key = os.getenv(cfg["env"], "").strip()
                if key:
                    model = os.getenv(cfg["model_env"]) or cfg["default_model"]
                    for role in AGENT_ROLES:
                        self.roles[role] = dict(provider=provider, model=model, key=key, base="")
                    break

    def _save(self):
        if not self.storage:
            return
        with self.lock:
            try:
                self.storage.parent.mkdir(parents=True, exist_ok=True)
                tmp = self.storage.with_name(self.storage.name + ".tmp")
                fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
                try:
                    with os.fdopen(fd, "w", encoding="utf-8") as handle:
                        json.dump({"roles": self.roles}, handle, ensure_ascii=False)
                except Exception:
                    try:
                        os.unlink(tmp)
                    except OSError:
                        pass
                    raise
                os.replace(tmp, self.storage)
                try:
                    os.chmod(self.storage, 0o600)
                except OSError:
                    pass
            except OSError:
                pass

    def status(self):
        with self.lock:
            roles = {}
            for role in AGENT_ROLES:
                conf = self.roles.get(role)
                if conf:
                    roles[role] = dict(configured=True, provider=conf["provider"],
                                       providerLabel=PROVIDERS[conf["provider"]]["label"],
                                       model=conf["model"], base=conf["base"])
                else:
                    roles[role] = dict(configured=False, provider="", providerLabel="", model="", base="")
            return dict(ok=True, version=self.version, roles=roles,
                        defaults={p: cfg["default_model"] for p, cfg in PROVIDERS.items()},
                        usage={r: totals.copy() for r, totals in self.stats.items()})

    def invoke(self, role, provider, connection, prompt, context, usage):
        try:
            return ask(provider, prompt, context, usage=usage, connection=connection)
        except Failure as exc:
            # Keep the detailed provider message readable through reverse proxies
            # that replace upstream 502 responses with a generic error page.
            if exc.status in (502, 503, 504):
                raise Failure(400, str(exc)) from None
            raise
        finally:
            with self.lock:
                totals = self.stats[role]
                totals["calls"] += 1
                totals["tokens"] += usage.get("tokens") or 0
                totals["unknown"] += int(usage.get("tokens") is None)

    def coach(self, role, prompt, context, usage, version):
        if role not in AGENT_ROLES:
            raise Failure(400, "未知智能体角色")
        with self.lock:
            if version != self.version:
                raise Failure(409, "API 配置已变更，请重新打开 API 设置确认当前模型")
            conf = self.roles.get(role)
            if not conf:
                raise Failure(409, AGENT_ROLES[role] + " 尚未配置 API 模型，请在 API 设置中配置")
            provider = conf["provider"]
            connection = (conf["model"], conf["key"], conf["base"])
        return self.invoke(role, provider, connection, prompt, context, usage)

    def handle(self, method, body):
        if method == "GET":
            return self.status()
        if method != "POST":
            raise Failure(405, "请求方式错误")
        action, role, provider = body.get("action"), body.get("role"), body.get("provider")
        with self.lock:
            if body.get("version") != self.version:
                raise Failure(409, "配置已变更，请重新打开设置")
            if action == "clear":
                if role in AGENT_ROLES:
                    self.roles.pop(role, None)
                else:
                    self.roles.clear()
                self.verified = None
                self.version = uuid.uuid4().hex
                self._save()
                return self.status()
            if provider not in ENDPOINTS:
                raise Failure(400, "请选择服务商")
            if action in ("test", "apply", "connect") and role not in AGENT_ROLES:
                raise Failure(400, "请选择智能体角色")
            if action == "connect":
                scope = body.get("scope", "role")
                if scope not in ("role", "missing"):
                    raise Failure(400, "请选择配置范围")
                targets = [r for r in AGENT_ROLES if r not in self.roles] if scope == "missing" else [role]
                if not targets:
                    raise Failure(409, "所有角色都已配置，请选择要修改的角色")
            base = normalize_base(body.get("base", ""))
            key = body.get("key", "").strip()
            if key:
                key = re.sub(r"^(?:authorization\s*:\s*)?bearer\s+", "", key, flags=re.I)
                if len(key) >= 2 and key[0] == key[-1] and key[0] in ("'", '"', chr(96)):
                    key = key[1:-1].strip()
                if "*" in key or "..." in key:
                    raise Failure(400, "请粘贴完整密钥，不能使用带省略号或星号的脱敏值")
            else:
                previous = self.roles.get(role) if role in AGENT_ROLES else None
                if previous and previous["provider"] == provider and previous["base"] == base:
                    key = previous["key"]
            if not re.fullmatch(r"[!-~]{1,1024}", key):
                raise Failure(400, "请填写有效的 API Key，不含空格或换行")
            if action in ("test", "apply", "connect"):
                model = body.get("model", "").strip()
                if action == "connect" and not model and not base:
                    model = PROVIDERS[provider]["default_model"]
                if not re.fullmatch(r"[a-zA-Z0-9._-]{1,100}", model):
                    raise Failure(400, "请选择或输入有效的模型 ID")
                signature = (provider, model, sha256(key.encode()).digest(), base)
                if action == "apply":
                    if self.verified != signature:
                        raise Failure(409, "请先测试当前密钥和模型")
                    targets = list(AGENT_ROLES) if body.get("all") else [role]
                    for target in targets:
                        self.roles[target] = dict(provider=provider, model=model, key=key, base=base)
                    self.verified = None
                    self.version = uuid.uuid4().hex
                    self._save()
                    return self.status()
        if action in ("balance", "models"):
            return lookup(provider, key, action == "balance", base)
        if action not in ("test", "connect"):
            raise Failure(400, "未知设置操作")
        usage = {}
        result = self.invoke(role, provider, (model, key, base), 'Return exactly {"suggestion":"ok"}.', "ping", usage)
        if str(result.get("suggestion", "")).strip().lower() != "ok":
            raise Failure(400, "模型未按要求返回 JSON，请更换模型后重试")
        with self.lock:
            if self.version != body["version"]:
                raise Failure(409, "配置已变更，请重新打开设置")
            if action == "connect":
                for target in targets:
                    self.roles[target] = dict(provider=provider, model=model, key=key, base=base)
                self.version = uuid.uuid4().hex
                self.verified = None
                self._save()
                return dict(self.status(), test=usage, connected=targets)
            self.verified = signature
            return dict(self.status(), test=usage)
