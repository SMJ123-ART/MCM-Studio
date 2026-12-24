"""Offline five-role walkthrough. No provider credentials or network inference."""
import html
import inspect
import json
import re
import sys
from pathlib import Path

from .experiments import CASES
from .mcm import Studio, references, SECTIONS

MODELS = dict(hub="DeepSeek 模拟", executor="Claude 模拟", coder="Codex 模拟",
              scribe="Gemini 模拟", advisor="GPT 模拟")


def catalog():
    rows = json.loads(Path(__file__).with_name("catalog.json").read_text(encoding="utf8"))
    return {p["id"]: p for p in rows}


def research(p, chosen):
    sources = references(p["id"], p.get("source_ids"))
    notes = " ".join(t["id"] + " " + t["note"] for t in sources[:2])
    return dict(brief=f"模拟检索 · {chosen}。{notes} 本题还需核实{p['risks'][0]}。", sources=sources)


def implement(p, index, work, role):
    out = dict(work["artifacts"])
    method = p["methods"][index]
    fn, factor, labels = CASES[p.get("case", p["id"])]
    equation = html.unescape(re.sub(r"<[^>]+>", "", method["formula"]))
    out["executor"] = (f"候选方法：{method['name']}\n{method['desc']}\n{equation}\n"
                       f"假设：{p['assumptionBrief']}\n简化实验：改变{factor}，观察{labels[index]}。"
                       f"\n待验证：{p['robustBrief']}。下方脚本仅实现简化情景。")
    if role == "coder":
        out["coder"] = inspect.getsource(fn) + f"\nfor x in [.25, .5, .75, 1.0]:\n    print(x, round({fn.__name__}(x, {index}), 4))"
    return out


# Each entry describes the small, executable proxy, not the full proposed model.
SCENARIOS = {
    "A": ("heat intensity", ["overload probability (%)", "minimum expected cost", "95th percentile load"],
          "We draw 2,000 loads at each level using seed 19. Demand has a Gaussian component and occasional Pareto shocks. Capacity is 100 load units."),
    "B": ("headwind strength", ["penalized route length", "greedy route length", "best multi-start length"],
          "Four delivery sites and one depot have fixed coordinates. Northbound travel incurs a larger wind penalty."),
    "C": ("suburban allocation", ["entropy-weighted closeness", "spatial score", "grey relation score"],
          "We assume suburban allocation raises access while lowering utilization. Three fixed allocations serve as comparators."),
    "D": ("carbon price index", ["weighted cost", "transition cost", "option value"],
          "We compare costs over ten periods using a five percent discount rate."),
    "E": ("restoration intensity", ["wetland cover (%)", "service value", "obstacle index"],
          "Restoration effort is normalized. Habitat response and service values are illustrative."),
    "F": ("regulatory intensity", ["risk share (%)", "incident rate (%)", "expected loss"],
          "The policy index is normalized. Risk and compliance parameters are hypothetical."),
}


def paragraphs(e):
    p = catalog().get(e["problem_id"]) or e.get("meta") or {}
    case = e.get("case", e.get("problem_id"))
    x, metrics, assumption = SCENARIOS[case]
    y = metrics[e["method_index"]]
    values = e["chart"]["values"]
    table = ", ".join(f"{a} → {b}" for a,b in e["table"]["rows"])
    refs = e["artifacts"]["hub"]["sources"]
    extra = (" For each load L, we record whether L exceeds 100. The estimated probability is the number of exceedances divided by 2,000."
             if case == "A" and e["method_index"] == 0 else "")
    return dict(summary=f"This simulation explores {p['enName']}. As {x} rises from 0.25 to 1.0, {y} changes from {values[0]} to {values[-1]}.",
                intro=f"The planning problem arises because {p['enTension']}. We examine how the output responds to changes in {x}.",
                assumptions=assumption,
                model=f"We use a simplified proxy with four levels of {x}. The response variable is {y}."+extra,
                results=f"Scenario pairs ({x} → {y}): {table}.",
                sensitivity=f"The observed range across the four scenarios is {min(values)} to {max(values)}. The spread is {max(values)-min(values):.4g}.",
                conclusion=f"The scenario with the largest {y} occurs at {x} = {e['chart']['labels'][values.index(max(values))]}.",
                references="Background only: " + " | ".join(f"COMAP {t['id']} {t['official']}" for t in refs))


def draft(paper, p, e):
    body = paper["html"].replace(html.escape(paper["title"]), "[Simulation] " + html.escape(paper["title"]), 1)
    for paragraph in paragraphs(e).values():
        body = body.replace("<p><br></p>", "<p>" + html.escape(paragraph) + "</p>", 1)
    paper["html"] = body
    paper["title"] = "[Simulation] " + paper["title"]


def respond(role, instruction, inputs):
    e = inputs["evidence"]
    sections = paragraphs(e)
    if role == "scribe":
        text = inputs["text"].strip()
        sid = inputs["section_id"]
        tip = sections[sid]
        if tip in text:
            tip = ("These are synthetic scenarios, not measured observations. "
                   "A comparison with independent data is needed before deployment.")
        action = inputs["action"]
        if action == "condense":
            tip = re.split(r"(?<=[.!?])\s+|(?<=。)", text)[0]
        elif action == "polish":
            tip = " ".join(text.split()).replace("in order to", "to").replace("a lot of", "many")
        elif action == "expand":
            tip = text + " " + tip
        return {"suggestion": tip}
    content = inputs["sections"]
    rows = []
    score = 100
    for sid in SECTIONS:
        if sid in content and not content[sid].strip():
            rows.append(dict(section=sid, severity="major", title="章节为空",
                             detail="本节未填写，模拟扣 8 分。", fix_text=sections[sid]))
            score -= 8
    checks = [
        ("results", all(str(v) in content.get("results","") for v in e["chart"]["values"]),
         10, "补全四组实验值", sections["results"]),
        ("conclusion", r"synthetic|hypothetical|模拟|假设数据", 6, "说明结论的适用边界",
         "These synthetic inputs illustrate a scenario response and cannot establish real-world performance."),
        ("sensitivity", r"independent|hold.out|独立验证|留出", 5, "补充独立验证计划",
         "A follow-up study should compare predictions with independent observations and report errors by scenario."),
        ("model", r"fixed|constant|保持不变", 4, "交代控制变量",
         "We keep all other input parameters fixed while varying the scenario index.")]
    for sid, test, cost, title, fix in checks:
        if not content.get(sid):
            continue
        if test is True or (isinstance(test, str) and re.search(test, content[sid], re.I)):
            continue
        rows.append(dict(section=sid, severity="major" if cost >= 6 else "minor", title=title,
                         detail=f"检查 {SECTIONS[sid]} 时未找到对应说明或数值，模拟扣 {cost} 分。", fix_text=fix))
        score -= cost
    return dict(score=max(0,score), review_items=rows)


def seed(studio):
    if studio.path.exists():
        return
    def post(route, **payload):
        studio.handle("POST", route, dict(problem_id="A", **payload), False)
    def state():
        return studio.handle("GET", "state", {}, False)
    post("problem/select")
    dec = state()["decision"]
    post("decision/resolve", decision_id=dec["decision_id"], chosen=dec["options"][0])
    for task in sorted(state()["tasks"], key=lambda t:t["owner"]=="coder"):
        for status in ("in_progress","review"):
            post("task/advance", task_id=task["task_id"], status=status)
    post("review", base_updated_at=state()["paper"]["updated_at"])


def run():
    from .server import TriBodyApp, ThreadingHTTPServer, make_handler
    app = TriBodyApp(Path(__file__).resolve().parent.parent / "data" / "simulation", demo_mode=True)
    app.studio = Studio(app.store, simulation=sys.modules[__name__])
    try:
        with ThreadingHTTPServer(("127.0.0.1", 8876), make_handler(app)) as server:
            seed(app.studio)
            print("MCM Studio local simulation: http://127.0.0.1:8876/#paper", flush=True)
            server.serve_forever()
    finally:
        app.close()


if __name__ == "__main__":
    run()
