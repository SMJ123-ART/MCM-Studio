"""Small, reproducible sensitivity experiments. Inputs are assumptions, never observations."""
import inspect
import json
from pathlib import Path


def grid(x, route):
    import random
    rng = random.Random(19)
    # x = heat exposure, capacity = 100
    loads = [80 + 22*x + rng.gauss(0, 5) + (rng.paretovariate(3)*9 if rng.random() < .2*x else 0)
             for _ in range(2000)]
    if route == 0:
        return 100*sum(v > 100 for v in loads)/len(loads)
    if route == 1:
        return min(.4*r + sum(3*max(0, v-100-r) for v in loads)/len(loads) for r in range(31))
    return sorted(loads)[1899]


def drone(x, route):
    from itertools import permutations
    sites = [(0, 0), (1, 3), (4, 2), (2, 5), (5, 4)]
    def distance(i, j):
        return sum((a-b)**2 for a,b in zip(sites[i],sites[j]))**.5
    def cost(order):
        path = (0,) + order + (0,)
        return sum(distance(i,j)*(1+x*(.5 if sites[j][1] > sites[i][1] else .1))
                   for i,j in zip(path,path[1:]))
    if route == 0:
        return min(cost(p) + 4*max(0,cost(p)-20) for p in permutations(range(1,5)))
    def greedy(first):
        path = (first,)
        while len(path)<4:
            path += (min(sorted(set(range(1,5))-set(path)), key=lambda j: distance(path[-1],j)),)
        return cost(path)
    if route == 1:
        return greedy(1)
    return min(greedy(i) for i in range(1,5))


def charging(x, route):
    import math
    # Equity increases with suburban allocation while utilization decreases.
    rows = [(.3+.6*t, .95-.45*t) for t in (0,.5,1,x)]
    a,b = rows[-1]
    if route == 0:
        def entropy_gap(col):
            return 1+sum(v/sum(col)*math.log(v/sum(col)) for v in col)/math.log(len(col))
        weights = list(map(entropy_gap, zip(*rows)))
        def dist(fn):
            return math.hypot(*(w*(v-fn(c)) for w,v,c in zip(weights,(a,b),zip(*rows))))
        return dist(min)/(dist(min)+dist(max))
    if route == 1:
        return .5*a + .3*b + .2*(rows[1][0]+rows[2][0])/2
    return .6*.5/(1-a+.5) + .4*.5/(1-b+.5)


def port(x, route):
    # x = normalized carbon price, discount rate 5%
    def cost(start):
        return sum((3+9*x if t<start else 4)/(1.05**t) for t in range(10)) + (24/1.05**start if start<10 else 0)
    if route == 0:
        return min(cost(t)+.5*t for t in range(11))
    if route == 1:
        return sum((4+(9*x-1)*.75**t)/1.05**t for t in range(10))+24
    return cost(0)-min(cost(t) for t in (0,3,6,10))


def wetland(x, route):
    if route == 0:
        area = .2
        for _ in range(10):
            area += .4*x*area*(1-area)
        return area*100
    if route == 1:
        import random
        rng = random.Random(13)
        cells = [i%5==0 for i in range(100)]
        for _ in range(5):
            cells = [v or ((cells[i-1] or cells[(i+1)%100]) and rng.random()<x)
                     for i,v in enumerate(cells)]
        return sum(cells)*1.2
    return 100*(.5*(1-x)+.3*.4+.2*.2)


def governance(x, route):
    if route == 0:
        risk, compliance = .1, .3
        for _ in range(12):
            risk += .6*risk*(1-risk)*(1-compliance)-.25*x*risk
            compliance += compliance*(1-compliance)*(x-.4)
        return risk*100
    if route == 1:
        import random
        rng = random.Random(17)
        agents = [rng.random() for _ in range(1000)]
        return 100*sum(cost>x and rng.random()<.35 for cost in agents)/len(agents)
    return sum(prob*(1-x)*impact for prob,impact in ((.3,50),(.1,90),(.6,20)))


CASES = {
    "A": (grid, "热浪强度", ["过载概率 %", "最小期望成本", "95% 分位负荷"]),
    "B": (drone, "逆风强度", ["含超程罚项的航程", "逐点调度航程", "多起点最短航程"]),
    "C": (charging, "郊区投放占比", ["熵权贴近度", "邻区加权得分", "灰色关联度"]),
    "D": (port, "碳价水平", ["成本与排放加权值", "渐进替代成本", "延迟投资价值"]),
    "E": (wetland, "修复强度", ["湿地覆盖率 %", "生态服务价值", "综合障碍指数"]),
    "F": (governance, "监管强度", ["风险占比 %", "违规事件率 %", "期望损失"]),
}


def experiment(problem, index):
    pid = problem["id"]
    name = problem["methods"][index]["name"]
    if problem.get("generated"):
        case = problem.get("case")
        if case not in CASES:
            raise ValueError("unsupported scenario")
    else:
        reference = json.loads(Path(__file__).with_name("catalog.json").read_text(encoding="utf-8"))
        if not any(p["id"] == pid and p["sub"] == problem["sub"] and p["methods"][index]["name"] == name for p in reference):
            raise ValueError("unsupported scenario")
        case = pid
    fn, factor, labels = CASES[case]
    metric = labels[index]
    levels = [.25, .5, .75, 1.]
    values = [round(fn(x, index), 4) for x in levels]
    code = inspect.getsource(fn).splitlines() + [
        f"for x in {levels}:", f"    print(x, round({fn.__name__}(x, {index}), 4))"]
    if problem.get("generated"):
        finding = (f"简化情景代理（沿用 {case} 类情景设定、假设输入，未用实测数据拟合完整模型）。"
                   f"{factor}由 0.25 升至 1 时，{metric}由 {values[0]} 变为 {values[-1]}。")
    else:
        finding = f"简化情景计算（假设输入，未用实测数据拟合完整模型）。{factor}由 0.25 升至 1 时，{metric}由 {values[0]} 变为 {values[-1]}。"
    return dict(problem_id=pid, method=name, method_index=index, case=case,
                meta=dict(enName=problem.get("enName", ""), enTension=problem.get("enTension", ""), sub=problem["sub"]),
                finding=finding,
                metrics=[[k, v, metric] for k,v in zip(["起点", "最低", "最高", "终点"],
                         [values[0], min(values), max(values), values[-1]])],
                table=dict(title=problem["sub"], columns=[factor,metric], rows=list(zip(levels,values))),
                chart=dict(title=factor+" · "+metric, labels=list(map(str,levels)), values=values),
                code=dict(file=f"{pid}_{index+1}.py", lines=code))
