"""Studio extension. Legacy cockpit roles and task files keep their original schema."""
import html
import json
import os
import re
import threading
import ast
import uuid
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from functools import lru_cache

from .config import _atomic_write_json
from .store import utc_now
from .experiments import experiment


from .providers import Failure, ask, missing, models, ROLES
from . import topics as topic_gen
from .research_drafts import PROMPTS, structured


def check(condition, message="请求字段无效", status=400):
    if not condition:
        raise Failure(status, message)


def version():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


SECTIONS = dict(summary="Summary", intro="Introduction", assumptions="Assumptions",
                model="Model", results="Results", sensitivity="Sensitivity Analysis",
                conclusion="Conclusion", references="References")


def new_paper(p):
    body = '<h1 class="paper-title" contenteditable="true">' + html.escape(p["paperTitle"]) + '</h1>'
    for sid, title in SECTIONS.items():
        body += (f'<section class="paper-section" data-section="{sid}" data-title="{title}">'
                 f'<h2 class="paper-h2">{title}</h2>'
                 '<div class="paper-body" contenteditable="true"><p><br></p></div></section>')
    return dict(problem_id=p["id"], title=p["paperTitle"], html=body, review_items=[],
                resolved_review_ids=[], score=None, updated_at=None, font_size=15.5, page_size="letter")


class CleanHTML(HTMLParser):
    tags = set("section p div h1 h2 h3 h4 h5 h6 span br b i u em strong sup sub ul ol li blockquote table tbody tr td th thead figure figcaption font".split())
    attrs = set("class contenteditable data-section data-title data-review-fix data-scribe-insert data-edit data-figure".split())

    def __init__(self, markup):
        super().__init__()
        self.parts = []
        self.feed(markup)
        self.close()
        self.html = "".join(self.parts)

    def handle_starttag(self, tag, attrs):
        if tag in self.tags:
            safe = "".join(f' {k}="{html.escape(v)}"' for k, v in dict(attrs).items()
                           if k in self.attrs and v is not None)
            self.parts.append(f"<{tag}{safe}>")

    def handle_endtag(self, tag):
        if tag in self.tags and tag != "br":
            self.parts.append(f"</{tag}>")

    def handle_data(self, data):
        self.parts.append(html.escape(data, quote=False))


class Manuscript(HTMLParser):
    def __init__(self, markup):
        super().__init__()
        self.sections = {}
        self.title = []
        self.heading = False
        self.current = None
        self.feed(markup)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag == "h1":
            self.heading = True
        if tag == "section":
            self.current = dict(attrs).get("data-section")
            if self.current in SECTIONS:
                self.sections[self.current] = []

    def handle_endtag(self, tag):
        if tag == "h1":
            self.heading = False
        if tag == "section":
            self.current = None

    def handle_data(self, data):
        if self.heading:
            self.title.append(data)
        if self.current in self.sections and data.strip() != SECTIONS[self.current]:
            self.sections[self.current].append(data)


@lru_cache(maxsize=1)
def library():
    return json.loads(Path(__file__).with_name("knowledge.json").read_text(encoding="utf-8"))


RELATED = {
    "A": ["2024E", "2022B", "2018C"],
    "B": ["2019B", "2021B", "2024B"],
    "C": ["2018D", "2025D", "2023E"],
    "D": ["2023F", "2022E", "2019E"],
    "E": ["2019E", "2025E", "2023A"],
    "F": ["2025F", "2018F", "2023D"],
}


def references(pid, ids=None):
    index = {item["id"]: item for item in library()}
    notes = []
    for key in ids or RELATED.get(pid, ()):
        topic = index[key]
        note = {k: topic[k] for k in ("id", "title", "tags", "note", "official")}
        note["abstract_notes"] = [{k: paper[k] for k in ("team", "summary", "url")}
                                  for paper in topic["papers"] if paper.get("summary") and paper["verified"]]
        notes.append(note)
    return notes


REFERENCE_RULE = (" The historical notes are editorial analogies, not observations, citations or "
                  "claims about winning papers. Use only relevant modeling ideas. Never transfer "
                  "past results to this problem or claim that you read a linked paper.")


def research(p, chosen):
    source_ids = p.get("source_ids") or []
    candidates = [{k: t[k] for k in ("id", "title", "tags", "note")} for t in library()
                  if not source_ids or t["id"] in source_ids]
    reply = ask("hub", 'Select 1-3 relevant cases ONLY from this archive. Return '
                '{"ids":["2019B"],"brief":"中文概括可借鉴的方法、局限与待收集数据，标注题号"}. '
                'Do not claim web access or quote papers.',
                dict(topic=p["sub"], method=chosen, cases=candidates))
    ids = reply.get("ids")
    check(isinstance(ids, list) and 1 <= len(ids) <= 3 and
          all(isinstance(k, str) and k in {t["id"] for t in candidates} for k in ids)
          and len(set(ids)) == len(ids), "模型返回的题号无效", 502)
    return dict(brief=field(reply, "brief", "资料检索模型"), sources=references(p["id"], ids))


def field(obj, name, label):
    value = obj.get(name)
    check(isinstance(value, str) and value.strip() and len(value) <= 32000,
          label + " 输出缺少有效的 " + name, 502)
    return value.strip()


def implement(p, index, work, role):
    out = dict(work.get("artifacts", {}))
    if "hub" not in out:
        out["hub"] = research(p, p["methods"][index]["name"])
    inputs = dict(problem=p["sub"], method=p["methods"][index], research=out["hub"])
    if "executor" not in out:
        reply = ask("executor", 'Build a mathematical model for the locked method. Return '
                    '{"model":"中文说明变量与单位、假设、方程、约束、求解步骤、数据要求和验证办法"}. '
                    'Use plain text equations. No fabricated results.', inputs)
        out["executor"] = field(reply, "model", "建模模型")
    if role == "coder":
        reply = ask("coder", 'Implement the provided model in Python 3. Return {"python":"complete source"}. '
                    'Include inputs, validation, a main function and usage comments. No shell, network or '
                    'installation. Do not invent observations or claim execution.',
                    dict(inputs, model=out["executor"]))
        code = field(reply, "python", "编程模型")
        try:
            tree = ast.parse(code)
            check(any(isinstance(n, ast.FunctionDef) for n in tree.body), "程序缺少函数定义", 502)
        except (SyntaxError, ValueError, RecursionError):
            raise Failure(502, "程序语法检查失败，请重试") from None
        out["coder"] = code
    return out


def paper_context(evidence):
    return dict(evidence, provenance="Only local Python scenario code generated metrics; "
                "the Claude model is proposed and the Codex source has NOT been executed.")


def review(p, paper, evidence, provider=None):
    sections = {k: " ".join(v).strip() for k, v in Manuscript(paper["html"]).sections.items()}
    check(any(sections.values()), "请先填写正文")
    answer = (provider or ask)("advisor",
        'Assess assumptions, math, consistency with executed results, uncertainty, citations and reproducibility. Cite section evidence in detail; avoid unsupported fixes. Return {"score":0,"review_items":[{"section":"model",'
        '"severity":"major","title":"...","detail":"...","fix_text":"..."}]}. Score 0-100, '
        'use supplied section IDs and critical/major/minor. Explain in Chinese. '
        'fix_text is a paragraph to append in manuscript language.' + REFERENCE_RULE, dict(problem=p["title"], sections=sections, evidence=paper_context(evidence), historical_notes=references(p["id"], p.get("source_ids"))))
    score, rows = answer.get("score"), answer.get("review_items")
    valid = "审稿结果格式无效"
    check(type(score) is int and 0 <= score <= 100 and isinstance(rows, list), valid, 502)
    labels = {"critical": "严重", "major": "重要", "minor": "一般"}
    items = []
    for row in rows:
        check(isinstance(row, dict) and all(isinstance(row.get(k), str) and row[k].strip()
              for k in ("severity", "section", "title", "detail", "fix_text")), valid, 502)
        sid, severity = row["section"], row["severity"]
        check(sid in sections and severity in labels, valid, 502)
        items.append(dict(id=uuid.uuid4().hex, severity=severity, sevLabel=labels[severity],
                          section=sid, sectionLabel=SECTIONS[sid], title=row["title"],
                          detail=row["detail"], fix_text=row["fix_text"]))
    return dict(score=score, review_items=items)


def catalog(store):
    path = Path(os.getenv("MCM_PROBLEMS_FILE") or store.data_dir / "mcm-problems.json")
    if not path.exists():
        if os.getenv("MCM_PROBLEMS_FILE"):
            return {}
        path = Path(__file__).with_name("catalog.json")
    rows = json.loads(path.read_text(encoding="utf-8-sig"))
    check(isinstance(rows, list), "题库应为数组")
    result = {}
    for p in rows:
        check(isinstance(p, dict) and re.fullmatch(r"[A-Za-z0-9_-]{1,40}", p["id"])
              and p["id"] not in result and p["id"] not in ("__proto__", "constructor", "prototype"), "题号无效或重复")
        check(all(isinstance(p[k], str) for k in ("title", "paperTitle", "paperShort", "type", "typeEn", "sub",
              "tension", "assumptionBrief", "solveBrief", "robustBrief")), "题库缺少描述")
        check(len(p["radar"]) == 2 and all(isinstance(x, (int, float)) and -1 <= x <= 1 for x in p["radar"]))
        check(isinstance(p["methods"], list) and 1 <= len(p["methods"]) <= 3)
        numbers = [p["score"], *(v for _, v in p["metrics"])]
        for m in p["methods"]:
            check(all(isinstance(m[k], str) for k in ("name", "desc", "formula", "formulaNote"))
                  and m["name"].strip() == m["name"] and m["name"] and isinstance(m["tags"], list) and len(m["bars"]) == 3)
            numbers.extend(m["bars"])
        check(len({m["name"] for m in p["methods"]}) == len(p["methods"]))
        check(all(isinstance(x, (int, float)) and 0 <= x <= 100 for x in numbers))
        result[p["id"]] = p
    return result


class Studio:
    def __init__(self, store, simulation=None):
        self.connections = None
        self.sim = simulation
        self.store = store
        self.path = store.data_dir / "mcm.json"
        self.lock = threading.RLock()
        self.pending = set()

    def read(self):
        if self.path.exists():
            return json.loads(self.path.read_text(encoding="utf-8"))
        return {"work": {}}

    def commit(self, db, work, agent, text):
        if text:
            logs = work.setdefault("logs", [])
            logs.insert(0, dict(time=utc_now()[11:16], agent=agent, text=text))
            del logs[30:]
        _atomic_write_json(self.path, db)

    def clear_projects(self, work):
        ids = {w["decision_id"] for w in work.values() if w.get("decision_id")}
        # Older Studio saved only the newest ID, even after repeated dispatches.
        decisions = self.store.get_decisions()
        legacy = {(d["question"], tuple(d["options"])) for d in decisions
                  if d["decision_id"] in ids and d["question"] in
                  {f"Problem {k} 采用哪种方案？" for k, w in work.items() if "tasks" not in w}}
        ids.update(d["decision_id"] for d in decisions if not d.get("task_id")
                   and (d["question"], tuple(d["options"])) in legacy)
        self.store.clear_studio({"mcm:" + k for k in work}, ids)

    def handle(self, method, route, body, demo):
        links = self.connections
        if route == "connections":
            check(links is not None, "当前版本未启用 API 设置", 403)
            return links.handle(method, body)
        if route == "notebook":
            with self.lock:
                path = self.path.with_name("research.json")
                old = json.loads(path.read_text(encoding="utf8")) if path.exists() else {"version":0,"book":None}
                if method == "GET":
                    enabled = not demo and not self.sim and any(os.getenv(r[1],"").strip() for r in ROLES.values())
                    meta = {}
                    if links:
                        state = links.status()
                        configured = [v for v in state["roles"].values() if v.get("configured")]
                        enabled = len(configured) == len(state["roles"])
                        models = sorted({v["model"] for v in configured if v.get("model")})
                        meta = dict(connectionVersion=state["version"],
                                    activeModel=" / ".join(models) if enabled else "")
                    if str(old["version"])==body.get("since"):
                        return dict(ok=True, version=old["version"], coach=enabled, **meta)
                    return dict(ok=True, coach=enabled, **meta, **old)
                check(method == "POST" and isinstance(body.get("book"),dict))
                check(body.get("version")==old["version"], "团队已有新版本，请点击「重试同步」核对修改",409)
                book = body["book"]
                check(isinstance(book.get("projects"),list) and isinstance(book.get("events"),list))
                check(len(json.dumps(book,ensure_ascii=False).encode())<900000,"项目较大，请先导出备份并精简数据",413)
                fresh = dict(book=book,version=old["version"]+1)
                _atomic_write_json(path,fresh)
                return dict(ok=True,version=fresh["version"])
        if route == "datasets":
            from urllib.parse import urlencode
            from urllib.request import Request, urlopen
            query=body.get("query")
            check(method=="POST" and isinstance(query,str) and 1<=len(query.strip())<=240,"请输入检索词")
            params=urlencode({"query":query,"resource-type-id":"dataset","page[size]":6})
            try:
                with urlopen(Request("https://api.datacite.org/dois?"+params,headers={"User-Agent":"MCM-Studio/1.0"}),timeout=18) as stream:
                    records=json.loads(stream.read(2500000))["data"]
                items=[]
                for record in records:
                    a=record["attributes"]
                    if a.get("types",{}).get("resourceTypeGeneral")=="Dataset" and a.get("titles"):
                        items.append(dict(title=a["titles"][0]["title"],doi=record["id"],publisher=a.get("publisher") or ""))
            except (OSError,ValueError,KeyError,IndexError,AttributeError,TypeError):
                raise Failure(502,"DataCite 暂不可用，请稍后重试")
            return dict(ok=True,items=items)
        if route == "literature":
            from urllib.parse import urlencode
            from urllib.request import Request, urlopen
            query=body.get("query")
            check(method=="POST" and isinstance(query,str) and 1<=len(query.strip())<=240,"请输入检索词")
            url="https://api.crossref.org/works?"+urlencode({"query.bibliographic":query,"rows":8,"select":"title,author,DOI,published,container-title"})
            try:
                with urlopen(Request(url,headers={"User-Agent":"MCM-Studio/1.0 (literature search)"}),timeout=12) as stream:
                    items=json.loads(stream.read(800000))["message"]["items"]
            except (OSError,ValueError,KeyError,TypeError):
                raise Failure(502,"Crossref 暂不可用，请稍后重试")
            return dict(ok=True,items=items)
        if route == "coach":
            if links is None:
                check(method=="POST" and not demo and not self.sim,"当前为本地辅助模式",403)
            else:
                check(method=="POST","请求方式错误",405)
            role=body.get("role")
            check(role in ("hub","executor","coder","advisor"))
            check(isinstance(body.get("context"),str) and len(body["context"])<=12000)
            usage={}
            provider=next((r for r in [role,*ROLES] if os.getenv(ROLES[r][1],"").strip()),None)
            check(links or provider,"请先为讨论配置 API",503)
            stage=body.get("stage")
            fields={
                "solve":dict(way="proof、param、table、sim 中的英文键",derivation="分步推导",conclusion="解析结论",validation="独立检验",expression="四则表达式",bindings="参数",basis="依据和单位",sweep="变化范围",query="英文检索词"),
                "outline":{},
                "keywords":dict(query="从用户检索意图、题目和方法中提取 3 至 7 个英文检索词，组合成一条 Crossref 查询，不含解释"),
                "coding":dict(code="按需求写完整、可独立运行的 Python 3 数值计算脚本，不含 Markdown。有数据列才读取用户指定 CSV 路径，无需观测时用题面参数或符号，核对单位，报告验证指标，不联网、不修改原文件。"),
                "plan":dict(engine="只返回 solvers 中最适合且可运行的英文键名，不可行时填 unsupported",why="结合现有输入解释适用范围与局限",assume="需要核验的假设"),
                "program":dict(xExpr="生成 X 的可执行表达式，只能用 c0,c1 等从零开始的列号、十进制数字、括号和加减乘除",yExpr="同样语法生成 Y。不得泄漏目标到 X",label="标签列号数字字符串",weight="0到100的整数字符串",dx="min 或 max",dy="min 或 max",units="量纲与清洗说明"),
                "critic":dict(interpret="只解释 output 真实结果，指出是否回答任务",limitations="验证局限和反例",reason="质疑假设、数据泄露和证据缺口"),
                "topic":dict(title="本问问题",target="可验证的交付标准",depends="依赖和约束"),
                "method":dict(name="方法名",why="选型依据",assume="假设和依据",vars="符号、单位",formula="纯文本公式",limit="约束与求解",test="基线与验证"),
                "build":dict(interpret="仅解释有效实验",limitations="局限及下轮实验步骤"),
                "review":dict(body="仅当前章节英文正文，保留用户有效内容，缺证据用方括号标明"),
                "advisor":dict(body="针对用户指定片段的修改稿；保留原文语言、数字、单位和引用，只改需要改的地方，缺证据处用方括号标明")
            }
            fields.update(dict.fromkeys(PROMPTS, {}))
            check(stage is None or isinstance(stage,str) and stage in fields,"未知提案阶段")
            prompt=("你是美赛队伍的辅助顾问。按角色职责用中文回答，结合用户限制指出可行路径和未验证假设，"
                    "不得编造实验、数据和引用。仅返回 JSON 对象，suggestion 为中文回复字符串。")
            if stage in PROMPTS:
                prompt+=PROMPTS[stage]
            elif stage=="outline":
                prompt+=('请将完整题面拆为1至12个任务，优先按原题明确编号拆分，背景和数据说明不要独立成问。'
                         '只输出 {"suggestion":"一句话说明拆分依据及待确定事项","items":[{"title":"具体问题","target":"需交付的可核对结果","depends":"题目限制或空字符串"}]}。'
                         '每项简短，避免术语，不虚构数值或阈值。hints 为现有各问。keepOrder 为真时严格保持各问数量、顺序和含义。优先遵守 ask 给出的拆分要求。')
            elif stage:
                prompt+=("根据 ask 和所选轮次的用户修改，提出具体可行的改进，说明取舍并反问一个关键问题。"
                         "只讨论时可返回空 draft。要求方案或草稿时必须返回 draft 对象，按需填写下列键，值均为可直接编辑的字符串。"
                         "模型方案需涵盖所有字段，公式不用 HTML。无有效实验时省略 interpret。"
                         +json.dumps(fields[stage],ensure_ascii=False))
            if stage=="solve":
                prompt+=("本次必须返回 draft。mode=auto 时根据主模型自主选择，其他情况 way 必须等于 mode。"
                         "suggestion 解释选择和局限。proof 是纯解析推导，仅填 derivation、conclusion、validation。"
                         "param 只提取题目明确提供的参数，缺失时留空并指出，不得猜测。sim 是单参数情景扫描，可提出明确标记为假设的参数。"
                         "param、sim 仅填 expression 如 v*t、bindings 如 v=20,t=3、basis 写明出处及单位。"
                         "sim 另填 sweep 如 v,10,30,21 表示变量、下限、上限、点数。只支持英文变量、括号和四则运算，必须等价于模型，不能等价表示就留空说明。"
                         "table 适用于需要观测数据的模型，只填 query。所有路径均返回 way，不虚构执行结果。")
            if stage in ("plan","program","critic") or stage=="topic" and "solvers" in body["context"]:
                prompt+="本次是自动试解流程，必须完整返回 draft 字段，所有值用字符串，按当前职责执行。若为critic，只解释给出的实际输出，reason 需明确对应假设和任务，不能声称团队已确认。遵循 plan 选定的算法。若有 error，修复 previous 的映射。"
            if stage in ("keywords","coding"):
                prompt+="本任务必须输出完整 draft，并在 suggestion 中说明选择和局限。不要声称执行过代码或查阅过全文。"
            if stage=="review":
                prompt+="只使用上下文真实结果，引用只可使用提供的 DOI，不可仅凭标题虚构文献观点。区分未核验实验和已核验实验。"
            if stage=="advisor":
                prompt+=("你现在是论文审稿官，只针对用户指定的论文片段回答其问题，不要重写整节，也不要反问。"
                         "suggestion 用中文给出：1) 具体需要改的地方和原因；2) 是否影响结论、证据是否充分；3) 可直接照着改的建议。"
                         "draft.body 给出修改稿：context 中 excerpt 不为空时只重写该片段，excerpt 为空时重写整节；"
                         "必须保留原文语言、数字、单位和引用，不改事实；不得编造实验、数据或文献，缺证据处用方括号标明。"
                         "context 可能包含预算覆盖对比和权重敏感性结果，若与用户问题相关，请据此核对结论是否说得太满。")
            result=(links.coach(role, prompt, body["context"], usage, body.get("connectionVersion")) if links else
                    ask(provider,prompt,body["context"],usage=usage))
            check(isinstance(result.get("suggestion"),str),"未取得建议",502)
            response=dict(ok=True,text=result["suggestion"][:3500],usage=usage)
            if stage in PROMPTS:
                return dict(response, **structured(stage,result))
            if stage=="outline":
                items=result.get("items")
                check(isinstance(items,list) and 1<=len(items)<=12,"未得到有效的拆题清单，请重试",502)
                response["items"]=[]
                for item in items:
                    check(isinstance(item,dict) and all(isinstance(item.get(k),str) and item[k].strip()
                          for k in ("title","target")),"拆题结果缺少问题或交付内容，请重试",502)
                    response["items"].append({k:item[k].strip()[:1200] if isinstance(item.get(k),str) else ""
                                              for k in ("title","target","depends")})
                return response
            if stage:
                draft=result.get("draft")
                response["draft"]={k:draft[k].strip()[:14000 if stage=="coding" else 4000] for k in fields[stage]
                                   if isinstance(draft,dict) and isinstance(draft.get(k),str) and draft[k].strip()}
            if stage=="coding":
                code=response["draft"].get("code","")
                code=re.sub(r"^```(?:python|py)?\s*|\s*```$","",code,flags=re.I).strip()
                check(code and len(draft["code"].strip())<=14000,"代码为空或过长，请缩小任务后重试",502)
                try:
                    compile(code,"model.py","exec")
                except (SyntaxError,ValueError,RecursionError) as exc:
                    raise Failure(502,f"生成脚本语法错误（第 {getattr(exc,'lineno','?')} 行），请修改要求后重试") from None
                response["draft"]["code"]=code
            return response
        # Validate before spending tokens. Recheck the decision and task after the network call.
        if method != "POST" or route not in ("decision/resolve", "task/advance"):
            return self._handle(method, route, body, demo)
        key = str(body.get("problem_id"))
        with self.lock:
            check(key not in self.pending, "当前题目正在处理，请稍候", 409)
            self.pending.add(key)
        try:
            job = self._handle(method, route, body, demo)
            if not callable(job):
                return job
            return self._handle(method, route, body, demo, job())
        finally:
            with self.lock:
                self.pending.discard(key)

    def _generate_topics(self, body, base_problems):
        ids = body.get("topic_ids")
        check(isinstance(ids, list) and 1 <= len(ids) <= 6 and all(isinstance(x, str) for x in ids)
              and len(set(ids)) == len(ids), "请选择 1–6 道感兴趣的历年题")
        rows = {t["id"]: t for t in library()}
        check(all(x in rows for x in ids), "历年题号无效")
        selected = [rows[x] for x in ids]
        hint = body.get("hint") or ""
        check(isinstance(hint, str) and len(hint.strip()) <= 300, "思路说明请控制在 300 字以内")
        hint = hint.strip()
        if self.sim:
            generated, mode = topic_gen.local(selected, hint), "simulation"
        else:
            try:
                generated = topic_gen.ask_llm(selected, ask, hint)
            except ValueError as exc:
                raise Failure(502, "生成结果格式无效：" + str(exc)) from None
            mode = "llm"
        with self.lock:
            db = self.read()
            custom = db.get("custom")
            if not isinstance(custom, dict):
                custom = {}
            generated = topic_gen.assign_ids(generated, [*base_problems, *custom])
            custom.update({p["id"]: p for p in generated})
            db["custom"] = custom
            self.commit(db, {}, "hub", None)
        return {"ok": True, "mode": mode, "topics": generated}

    def _update_topic(self, body):
        pid = body.get("problem_id")
        fields = body.get("fields")
        check(isinstance(pid, str) and isinstance(fields, dict), "修改参数无效")

        def text_value(value, limit, label):
            check(isinstance(value, str) and value.strip() and len(value.strip()) <= limit,
                  label + "不能为空且不超过 " + str(limit) + " 字")
            return value.strip()

        with self.lock:
            db = self.read()
            custom = db.get("custom")
            check(isinstance(custom, dict) and isinstance(custom.get(pid), dict), "新选题不存在", 404)
            p = dict(custom[pid])
            updates = {}
            if "title" in fields:
                updates["title"] = text_value(fields["title"], 60, "标题")
            if "sub" in fields:
                updates["sub"] = text_value(fields["sub"], 120, "一句话简介")
            if "background" in fields:
                updates["background"] = text_value(fields["background"], 1200, "背景与任务描述")
            if "tension" in fields:
                updates["tension"] = text_value(fields["tension"], 300, "核心矛盾")
            if "tasks" in fields:
                tasks = fields["tasks"]
                check(isinstance(tasks, list) and 1 <= len(tasks) <= 4, "任务清单需要 1–4 条")
                updates["tasks"] = [text_value(x, 200, "任务描述") for x in tasks]
            if "risks" in fields:
                risks = fields["risks"]
                check(isinstance(risks, list) and 1 <= len(risks) <= 3, "风险点需要 1–3 条")
                updates["risks"] = [text_value(x, 80, "风险点") for x in risks]
            if "methods" in fields:
                check(db.get("selected") != pid, "该新题已被采用，暂时不能修改候选方法", 409)
                methods = fields["methods"]
                check(isinstance(methods, list) and len(methods) == len(p["methods"]), "需要提供全部候选方法")
                merged = []
                for old, row in zip(p["methods"], methods):
                    check(isinstance(row, dict), "方法格式无效")
                    name = text_value(row.get("name"), 60, "方法名称")
                    desc = text_value(row.get("desc"), 600, "方法说明")
                    note = row.get("formulaNote")
                    if note is not None:
                        note = text_value(note, 200, "公式说明")
                    else:
                        note = old["formulaNote"]
                    merged.append(dict(old, name=name, desc=desc, formulaNote=note))
                check(len({m["name"] for m in merged}) == len(merged), "候选方法名称不能重复")
                updates["methods"] = merged
            check(updates, "没有可保存的修改")
            p.update(updates)
            custom[pid] = p
            self.commit(db, {}, "hub", None)
        return {"ok": True, "topic": p}

    def _remove_topic(self, body):
        pid = body.get("problem_id")
        check(isinstance(pid, str), "新选题编号无效")
        with self.lock:
            db = self.read()
            custom = db.get("custom")
            check(isinstance(custom, dict) and pid in custom, "新选题不存在", 404)
            check(db.get("selected") != pid, "当前正在使用这道新题，不能移除", 409)
            if pid in db.get("work", {}):
                self.clear_projects({pid: db["work"][pid]})
                db["work"].pop(pid, None)
            del custom[pid]
            self.commit(db, {}, "hub", None)
        return {"ok": True}

    def _handle(self, method, route, body, demo, prepared=None):
        if method == "GET" and route == "knowledge":
            return dict(ok=True, topics=library(), related=RELATED)
        absent = [] if self.sim else missing()
        problems = self.sim.catalog() if self.sim else ({} if demo or absent else catalog(self.store))
        if method == "GET" and route == "health":
            return dict(ok=True, demo=not problems, missing=absent, simulation=bool(self.sim), version="2")
        if not problems and method == "GET" and route == "state":
            return dict(ok=True, is_demo=True, missing=absent, simulation=bool(self.sim), problems=[], tasks=[], logs=[], decision=None,
                        selected_problem_id=None, paper=None)
        check(problems, "演示模式未开放实盘写入", 403)
        if method == "POST" and route == "topics/generate":
            return self._generate_topics(body, problems)
        if method == "POST" and route == "topics/update":
            return self._update_topic(body)
        if method == "POST" and route == "topics/remove":
            return self._remove_topic(body)
        with self.lock:
            db = self.read()
            if method == "POST" and route == "reset":
                check(not body)
                self.clear_projects(db["work"])
                self.commit({"work": {}}, {}, "hub", None)
                return {"ok": True}
            custom = db.get("custom")
            if isinstance(custom, dict):
                for key, value in custom.items():
                    if isinstance(value, dict) and value.get("generated") and value.get("id") == key:
                        problems[key] = value
            pid = body.get("problem_id", db.get("selected") if method == "GET" else None)
            if method == "GET" and route == "state" and pid is None:
                return dict(ok=True, is_demo=False, selected_problem_id=None, problems=list(problems.values()),
                            method_index=0, decision=None, tasks=[], logs=[], paper=None, simulation=bool(self.sim), models=self.sim.MODELS if self.sim else models(), ai_ready=not self.sim)
            check(isinstance(pid, str) and pid in problems, "题号无效")
            if route != "problem/select":
                check(pid == db.get("selected"), "当前选题已变化", 409)
            p = problems[pid]
            w = db["work"].setdefault(pid, {"index": 0, "logs": []})
            paper = w.get("paper") or new_paper(p)
            names = [m["name"] for m in p["methods"]]
            dec = next((d for d in self.store.get_decisions() if d["decision_id"] == w.get("decision_id")), None)
            if w["index"] >= len(names):
                w["index"] = 0
            if dec and dec["options"] != names:
                dec = None
            if dec and dec["status"] == "resolved" and dec["chosen"] in names:
                w["index"] = names.index(dec["chosen"])
            project = "mcm:" + pid
            tasks = [t for t in self.store.get_tasks() if t["project"] == project
                     and t["task_id"] in w.get("tasks", [])]
            locked = dec and dec["status"] == "resolved" and w.get("locked") == dec["chosen"]
            done = {t["owner"] for t in tasks if t["status"] == "done"}
            built = locked and {"executor", "coder"} <= done
            evidence = w.get("result") if built else None
            advisor = next((t for t in tasks if t["owner"] == "advisor"), None)
            if method == "GET" and route == "state":
                if not evidence:
                    paper = new_paper(p)
                paper["html"] = CleanHTML(paper["html"]).html
                return dict(ok=True, is_demo=False, problems=list(problems.values()), selected_problem_id=pid,
                            method_index=w["index"], decision=dec, logs=w["logs"], paper=paper,
                            tasks=tasks, deliverable=evidence, generation=w.get("generation", "waiting"),
                            simulation=bool(self.sim), models=self.sim.MODELS if self.sim else models(), artifacts=w.get("artifacts", {}),
                            ai_ready=not self.sim)
            if route in ("paper", "assist", "review"):
                check(evidence and advisor, "请先拍板并完成建模和编程实验", 409)
                check("base_updated_at" in body and body["base_updated_at"] == paper["updated_at"],
                      "草稿版本冲突，请导出副本并刷新", 409)
            if method == "POST" and route == "artifacts/update":
                role, text = body.get("role"), body.get("text")
                check(role in ("hub", "executor", "coder"), "未知成果类型")
                check(isinstance(text, str) and text.strip() and len(text) <= 120000,
                      "内容不能为空且不超过 120000 字")
                arts = w.get("artifacts")
                check(isinstance(arts, dict) and role in arts, "尚未生成该成果，请先推进任务", 409)
                text = text.strip()
                if role == "hub":
                    check(isinstance(arts["hub"], dict), "资料简报格式无效")
                    arts["hub"]["brief"] = text
                else:
                    arts[role] = text
                if isinstance(w.get("result"), dict):
                    res_arts = w["result"].setdefault("artifacts", {})
                    if role == "hub" and isinstance(res_arts.get("hub"), dict):
                        res_arts["hub"]["brief"] = text
                    else:
                        res_arts[role] = text
                self.commit(db, w, role, "手动修改了" + {"hub": "资料简报", "executor": "建模方案", "coder": "Python 源码"}[role])
                return {"ok": True}
            if method == "PUT" and route == "paper":
                ids = body.get("resolved_review_ids")
                check(isinstance(ids, list) and all(isinstance(i, str) for i in ids) and set(ids) <= {r["id"] for r in paper["review_items"]})
                check(body["font_size"] in (14, 15.5, 17) and body["page_size"] in ("letter", "a4"))
                check(isinstance(body["html"], str) and body["html"].strip())
                body["html"] = CleanHTML(body["html"]).html
                manuscript = Manuscript(body["html"])
                check(manuscript.sections, "草稿缺少可编辑章节")
                paper.update({k: body[k] for k in ("html", "resolved_review_ids", "font_size", "page_size")})
                paper["title"] = "".join(manuscript.title).strip() or p["paperTitle"]
                paper["updated_at"] = version()
                w["paper"] = paper
                self.commit(db, w, "hub", None)
                return dict(ok=True, updated_at=paper["updated_at"])
            check(method == "POST", "未知接口", 404)
            if route in ("problem/select", "method/select"):
                check(body.get("problem_id"))
                if route == "problem/select":
                    db["selected"] = pid
                else:
                    idx = body.get("method_index")
                    check(type(idx) is int and 0 <= idx < len(names))
                    w["index"] = idx
                if not dec or (dec["status"] == "resolved" and (not locked or
                        (route == "method/select" and (idx != names.index(dec["chosen"]) or body.get("reopen") is True)))):
                    self.clear_projects({pid: w})
                    w = db["work"][pid] = dict(index=w["index"], logs=[], tasks=[])
                    dec = self.store.create_decision(f"Problem {pid} 采用哪种方案？", names)
                    w["decision_id"] = dec["decision_id"]
                self.commit(db, w, "hub", f"选题 {pid} · {names[w['index']]}")
            elif route == "decision/resolve":
                check(isinstance(body.get("decision_id"), str))
                check(dec and dec["decision_id"] == body["decision_id"] and dec["status"] == "pending",
                      "决策已处理，请刷新", 409)
                chosen = body["chosen"]
                check(chosen in names and chosen in dec["options"])
                if prepared is None:
                    return lambda: (dec["decision_id"], w["index"], {"hub": (self.sim.research if self.sim else research)(p, chosen)})
                check(prepared[:2] == (dec["decision_id"], w["index"]), "路线已变化", 409)
                w["artifacts"] = prepared[2]
                self.store.resolve_decision(dec["decision_id"], chosen)
                w["index"] = names.index(chosen)
                w.update(locked=chosen, tasks=[])
                for role, label in (("executor", "建模"), ("coder", "编程")):
                    task = self.store.create_task(f"{pid} · {label} · {chosen}", role, project, p["methods"][w["index"]]["desc"])
                    w["tasks"].append(task["task_id"])
                self.commit(db, w, "hub", "已整理资料并派单 · " + chosen)
            elif route in ("task/advance", "retry"):
                check(locked, "方案尚未锁定", 409)
                if route == "task/advance":
                    task = next((t for t in tasks if t["task_id"] == body.get("task_id")), None)
                    check(task, "任务不存在", 404)
                    check(task["owner"] in ("executor", "coder"), "请在论文阁提交审稿", 409)
                    status = {"in_progress": "review", "review": "done"}.get(task["status"])
                    check(status and body.get("status") == task["status"], "任务状态已变化", 409)
                    role = task["owner"]
                    if role not in w.get("artifacts", {}):
                        if prepared is None:
                            return lambda: (dec["decision_id"], w["index"], (self.sim.implement if self.sim else implement)(p, w["index"], w, role))
                        check(prepared[:2] == (dec["decision_id"], w["index"]), "路线已变化", 409)
                        w["artifacts"] = prepared[2]
                    self.store.update_task(task["task_id"], status=status)
                    if status == "done":
                        done.add(task["owner"])
                    self.commit(db, w, task["owner"], task["task_id"] + " → " + status)
                else:
                    check(built and not evidence and body.get("decision_id") == dec["decision_id"], "无需重试", 409)
                if {"executor", "coder"} <= done:
                    w["generation"] = "running"
                    self.commit(db, w, "coder", "正在计算")
                    try:
                        w["result"] = experiment(p, w["index"])
                        w["result"]["artifacts"] = w.get("artifacts", {})
                    except Exception:
                        w["generation"] = "failed"
                        self.commit(db, w, "coder", "计算失败，请检查题库与计算方法")
                        raise Failure(500, "计算失败，请重试") from None
                    w["generation"] = "ready"
                    task = self.store.create_task(f"{pid} · 审稿 · {w['locked']}", "advisor", project)
                    w["tasks"].append(task["task_id"])
                    paper = new_paper(dict(p, paperTitle=p["paperShort"]))
                    if self.sim:
                        self.sim.draft(paper, p, w["result"])
                    paper["updated_at"] = version()
                    w["paper"] = paper
                    self.commit(db, w, "coder", "情景实验完成")
            elif route not in ("assist", "review"):
                raise Failure(404, "未知接口")
            if route not in ("assist", "review"):
                return {"ok": True}

        # Never hold the workspace lock while the provider is running.
        if route == "assist":
            action = body.get("action")
            check(action in ("polish", "expand", "condense", "continue"))
            check(body["section_id"] in SECTIONS and isinstance(body["text"], str))
            check(body["text"].strip() or action == "continue", "请先选中文字")
            result = (self.sim.respond if self.sim else ask)("scribe",
                'Write a modeling paper. Explicitly distinguish scenario assumptions from observations. Return {"suggestion":"..."}. '
                'For continue write one new paragraph only. Otherwise return the complete replacement '
                'of the selected text only. Preserve language, numbers and math, no Markdown.' + REFERENCE_RULE,
                dict(problem=p["sub"], evidence=paper_context(evidence), historical_notes=references(pid), manuscript=Manuscript(paper["html"]).sections, **{k: body.get(k) for k in ("action", "section_id", "text", "selection", "context")}))
            text = result.get("suggestion")
            check(isinstance(text, str) and text.strip(), "模型未返回有效文本", 502)
            result = dict(suggestion=text)
        else:
            result = review(p, paper, evidence, self.sim.respond if self.sim else None)
        with self.lock:
            db = self.read()
            w = db["work"].get(pid, {})
            check(db.get("selected") == pid and w.get("decision_id") == dec["decision_id"]
                  and w.get("paper", {}).get("updated_at") == paper["updated_at"], "工作区已变化", 409)
            if route == "review":
                accepted = [i for i in paper["review_items"] if i["id"] in paper["resolved_review_ids"]]
                result["review_items"] = accepted + result["review_items"]
                result["updated_at"] = version()
                self.store.update_task(advisor["task_id"], status="done")
                paper.update(result)
                w["paper"] = paper
            self.commit(db, w, "advisor" if route == "review" else "scribe", ("已处理 " + body["action"] if route == "assist" else "完成审稿"))
        return dict(ok=True, mode="simulation" if self.sim else "llm", **(paper if route == "review" else result))
