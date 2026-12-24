"""2024 A–F index. Chinese summaries and candidate methods are editorial notes."""
from math import cos, sin, pi

ARCHIVE = "https://github.com/dick20/MCM-ICM/blob/master/2024美赛特等奖/problems/"
ROWS = [
    ("Resource Availability and Sex Ratios", "七鳃鳗种群", "资源变化如何影响性别比例与生态稳定性？",
     "区分幼体与繁殖期个体", "对比不同资源情景下的种群轨迹", "扰动生长率和死亡率",
     [("阶段矩阵", "按生命周期追踪存活和繁殖", "n(t+1) = A(t)n(t)"),
      ("性别比例回归", "估计资源丰度与雄性概率的关系", "logit(p) = a + bR"),
      ("种间动力学", "考察物种交互对平衡点的影响", "dxᵢ/dt = xᵢ(rᵢ + Σⱼ aᵢⱼxⱼ)")]),
    ("Searching for Submersibles", "失联潜水器搜救", "如何推断潜水器位置并部署搜救设备？",
     "区分漂移、下沉和触底状态", "按搜索覆盖率比较部署计划", "扰动海流和探测半径",
     [("粒子滤波", "传播候选位置并用观测更新权重", "wᵢ ∝ wᵢ′ p(y|xᵢ)"),
      ("蒙特卡洛漂移", "抽样海流与下沉速度生成搜索区域", "x(t+Δt) = x(t) + vΔt"),
      ("覆盖优化", "在航程约束内优先搜索高概率网格", "max Σᵢ pᵢ zᵢ")]),
    ("Momentum in Tennis", "网球比赛势头", "逐分数据中的优势变化能否预测比赛转折？",
     "分离发球优势与选手实力", "按比赛划分训练集与验证集", "改变时间窗口并进行置换检验",
     [("动态逻辑回归", "用发球方和近期表现估计下一分胜率", "logit(pₜ) = β₀ + β₁Sₜ + β₂Mₜ"),
      ("隐马尔可夫模型", "以隐状态描述双方相对优势的转移", "Pᵢⱼ = Pr(Zₜ₊₁=j | Zₜ=i)"),
      ("累积偏差检测", "跟踪实际得分与基准胜率的偏差", "Cₜ = Σᵢ≤ₜ (yᵢ − pᵢ)")]),
    ("Great Lakes Water Problem", "五大湖水位调控", "如何平衡上下游水位与多方用水需求？",
     "按湖泊建立水量收支", "检验调度策略的水位偏差", "模拟极端降水与枯水期",
     [("水量平衡", "从流量和净降水估计蓄水变化", "ΔV = (Qin − Qout)Δt + A(P − E)"),
      ("滚动优化", "逐期重算出流以跟踪目标水位", "min Σₜ (hₜ − h*ₜ)²"),
      ("多目标规划", "比较航运、生态与防洪目标的权衡", "min Σᵢ wᵢ Lᵢ")]),
    ("Sustainability of Property Insurance", "财产保险可持续性", "极端天气下哪些地区仍有条件承保？",
     "分离出险频率与损失规模", "比较不同地区的保费和尾部损失", "改变灾害频率与资本约束",
     [("复合损失模型", "聚合年度索赔次数和单次损失", "L = Σᵢ₌₁ᴺ Xᵢ"),
      ("尾部风险分析", "量化极端损失下的资金需求", "VaRα = F⁻¹(α)"),
      ("情景决策", "按预期盈余比较承保方案", "E[U] = P − E[L] − C")]),
    ("Reducing Illegal Wildlife Trade", "打击非法野生动物贸易", "如何设计并评估五年干预项目？",
     "区分查获规模与实际贸易量", "按执行主体和预算比较干预计划", "检验漏报与路线转移的影响",
     [("网络流分析", "识别贸易网络的关键运输通道", "Σ fᵢₙ = Σ fₒᵤₜ"),
      ("双重差分", "在平行趋势成立时估计政策效果", "τ = ΔY处理 − ΔY对照"),
      ("预算规划", "在预算内最大化预期干预收益", "max Σᵢ bᵢxᵢ")]),
]


def problems():
    result = {}
    for i, (title, short, question, assumption, solve, robust, methods) in enumerate(ROWS):
        pid = "ABCDEF"[i]
        kind = "MCM" if i < 3 else "ICM"
        angle = i * pi / 3
        result[pid] = dict(
            id=pid, type="2024 真题", typeEn=kind, title=short, sub=question, paperShort=title,
            paperTitle=title, enName=title, enTension="", score=None, radar=[cos(angle), sin(angle)],
            metrics=[], risks=[], tension=question, assumptionBrief=assumption, solveBrief=solve,
            robustBrief=robust, progress=0, year=2024, source=ARCHIVE + f"2024_{kind}_Problem_{pid}_FINAL.pdf",
            methods=[dict(name=n, desc=d, formula=f, formulaNote="候选表达式 · 需结合题面验证",
                          bars=[], tags=[kind, "方法建议"]) for n, d, f in methods])
    return result

